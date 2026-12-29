# This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). Failure text the operator sees is plain words; class names
# and exit codes go to the log (v3 page 8).

# This file was modified on 11/24/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). Each pass first sends the photo batches uploaded on
# Control (before_pass), and a lost connection while recording a failed photo releases it.

"""Reads the inspection photos operators upload: both gauges and the two lights.

THE FLOW (docs/features/pipeline/gauge.md)

    desktop app ─ uploads through the agent (gauge_uploads.py) ─▶ Supabase
    this worker ─ polls ─▶ claims a photo ─▶ downloads it ─▶ reads it ─▶ uploads the
                                  annotated picture and writes the reading ─▶ Supabase
    desktop app ─ asks the agent for the batch ─▶ shows each photo and its readings

It runs inside the agent, signed in as the operator, exactly like the syncer. It
reads every released batch in Supabase, wherever it was uploaded from: a website
page could upload one without talking to the agent (none does yet). A photo is
read by the gauge pipeline (pipeline/gauge/photo.py) in a CHILD PROCESS —
`dronedeck gauge FILE --json` — at a lower priority, one at a time, for the
same reasons the flight pipeline is (processing.py): OpenCV beside the 50 Hz
flight loop competes for the interpreter lock, and a photo that crashes or
hangs the reader must never take the radio with it.

CLAIMING. A photo is claimed by an atomic update that only matches while it is
still 'pending', so two laptops never read the same one. A photo claimed and
never finished (the app closed mid-read) is put back to 'pending' after
STALE_AFTER_S and read again.

FAILING. A photo with no readable gauge is a RESULT (state 'unreadable', with
the reason), not a failure. A file that is not an image, or a reader that
crashes or times out, marks that photo 'failed' and the batch carries on.
Losing the network does neither: the photo goes back to 'pending'.
"""

from __future__ import annotations

import contextlib
import json
import logging
import subprocess
import tempfile
import threading
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any, Protocol

from dronedeck.processing import _cli, _lower_priority
from dronedeck.sync.cloud import CloudError

log = logging.getLogger(__name__)

POLL_INTERVAL_S = 15.0
#: Most photos taken from the queue in one pass.
PASS_LIMIT = 25
#: A claim older than this is an agent that went away.
STALE_AFTER_S = 15 * 60
#: Longest one photo may take. A full-resolution phone photo reads in seconds.
READ_TIMEOUT_S = 120


class PhotoFailed(Exception):
    """This photo cannot be processed (not an image, reader crashed or timed out)."""


@dataclass
class Outcome:
    """What reading one photo produced: public.gauge_images' reading columns,
    and the annotated picture."""

    values: dict[str, Any]
    annotated_png: bytes | None


Reader = Callable[[bytes, str], Outcome]


class GaugeStore(Protocol):
    """The part of the cloud client this worker needs. Faked in tests."""

    def gauge_requeue_stale(self, claimed_before: str) -> None: ...
    def gauge_pending(self, limit: int) -> list[dict[str, Any]]: ...
    def gauge_claim(self, image_id: str, claimed_at: str) -> bool: ...
    def gauge_download(self, object_path: str) -> bytes: ...
    def gauge_upload(self, object_path: str, data: bytes, content_type: str) -> None: ...
    def gauge_save_image(self, image_id: str, values: dict[str, Any]) -> None: ...
    def gauge_image_statuses(self, batch_id: str) -> list[str]: ...
    def gauge_update_batch(self, batch_id: str, values: dict[str, Any]) -> None: ...


def _now() -> str:
    return datetime.now(UTC).isoformat()


def annotated_path(batch_id: str, image_id: str) -> str:
    return f"{batch_id}/annotated/{image_id}.png"


def read_in_child(data: bytes, filename: str) -> Outcome:
    """The default reader: `dronedeck gauge` on a temporary copy of the photo."""
    with tempfile.TemporaryDirectory(prefix="dronedeck-gauge-") as tmp:
        folder = Path(tmp)
        source = folder / "photo"
        source.write_bytes(data)
        out = folder / "out"
        command = _cli("gauge", str(source), "--out", str(out), "--json",
                       "--label", Path(filename).stem[:60] or "photo")
        try:
            process = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        except OSError as e:
            log.warning("gauge reader would not start: %s: %s", type(e).__name__, e)
            raise PhotoFailed("the photo reader could not start") from e
        _lower_priority(process)
        try:
            stdout, _ = process.communicate(timeout=READ_TIMEOUT_S)
        except subprocess.TimeoutExpired:
            process.kill()
            process.communicate()
            raise PhotoFailed(f"the reader took longer than {READ_TIMEOUT_S} s") from None
        lines = stdout.decode("utf-8", "replace").splitlines()
        line = next((ln for ln in reversed(lines) if ln.startswith("{")), None)
        if line is None:
            log.warning("gauge reader stopped without an answer (exit %s)", process.returncode)
            raise PhotoFailed("the photo reader stopped without an answer")
        answer = json.loads(line)
        if "failed" in answer:
            # Never blank: an empty reason still fails, in words.
            raise PhotoFailed(str(answer["failed"] or "").strip() or "the photo could not be read")
        picture = out / "photo_read.png"
        values = {k: v for k, v in answer.items() if k not in ("file", "annotated")}
        return Outcome(values, picture.read_bytes() if picture.is_file() else None)


class GaugeWorker:
    def __init__(
        self,
        store_for: Callable[[], GaugeStore | None],
        *,
        reader: Reader = read_in_child,
        interval_s: float = POLL_INTERVAL_S,
        before_pass: Callable[[], object] | None = None,
        on_batch_done: Callable[[Any, str], object] | None = None,
    ) -> None:
        """`store_for` returns the signed-in cloud client, or None when signed out.
        `before_pass` runs at the start of every pass: the agent sends the
        batches uploaded on Control (gauge_uploads.py) so this pass reads them.
        `on_batch_done(store, batch_id)` is called once a batch has been read in full:
        the agent runs the fault model there (flight_health.py)."""
        self._store_for = store_for
        self._before_pass = before_pass
        self._on_batch_done = on_batch_done
        self._reader = reader
        self._interval = interval_s
        self._wake = threading.Event()
        self._lock = threading.Lock()
        self._thread: threading.Thread | None = None
        self._running = False

    # ── loop ─────────────────────────────────────────────────────────────

    def start(self) -> None:
        if self._thread is None:
            self._running = True
            self._thread = threading.Thread(target=self._run, daemon=True, name="gauge-worker")
            self._thread.start()

    def stop(self) -> None:
        self._running = False
        self._wake.set()
        if self._thread is not None:
            self._thread.join(timeout=5.0)
            self._thread = None

    def trigger(self) -> None:
        """Look for work now, not at the next poll: a batch was just released."""
        self._wake.set()

    def _run(self) -> None:
        while self._running:
            try:
                self.run_once()
            except Exception:
                log.exception("gauge pass failed; will retry")
            self._wake.wait(self._interval)
            self._wake.clear()

    # ── one pass ─────────────────────────────────────────────────────────

    def run_once(self) -> int:
        """Read what is waiting, oldest first. Returns how many photos were read."""
        with self._lock:
            if self._before_pass is not None:
                try:
                    self._before_pass()
                except Exception:                           # sending must never stop reading
                    log.exception("sending gauge photo batches failed; will retry")
            store = self._store_for()
            if store is None:
                return 0
            try:
                stale = datetime.now(UTC) - timedelta(seconds=STALE_AFTER_S)
                store.gauge_requeue_stale(stale.isoformat())
                waiting = store.gauge_pending(PASS_LIMIT)
            except CloudError as e:
                log.info("gauge queue unavailable: %s", e)
                return 0
            read = 0
            for row in waiting:
                if not self._running and self._thread is not None:
                    break                                   # stopping: leave the rest
                try:
                    if self._read_one(store, row):
                        read += 1
                    if self._refresh_batch(store, row["batch_id"]) and self._on_batch_done:
                        self._batch_done(store, row["batch_id"])
                except CloudError as e:
                    log.info("gauge pass stopped: %s", e)    # offline: try again next pass
                    break
            return read

    def _read_one(self, store: GaugeStore, row: dict[str, Any]) -> bool:
        image_id, batch_id = str(row["id"]), str(row["batch_id"])
        if not store.gauge_claim(image_id, _now()):
            return False                                    # another agent has it
        try:
            data = store.gauge_download(row["original_path"])
        except CloudError:
            self._release(store, image_id)
            raise
        try:
            outcome = self._reader(data, str(row.get("filename") or ""))
        except PhotoFailed as e:
            log.info("gauge photo %s failed: %s", image_id, e)
            self._save_failed(store, image_id, str(e))
            return False
        except Exception:                                   # a reader bug must not stop the batch
            log.exception("gauge photo %s: the reader broke", image_id)
            self._save_failed(store, image_id, "the photo reader failed")
            return False
        values = dict(outcome.values)
        try:
            if outcome.annotated_png:
                path = annotated_path(batch_id, image_id)
                store.gauge_upload(path, outcome.annotated_png, "image/png")
                values["annotated_path"] = path
            store.gauge_save_image(image_id, {**values, "status": "done", "processed_at": _now()})
        except CloudError:
            self._release(store, image_id)
            raise
        return True

    @classmethod
    def _save_failed(cls, store: GaugeStore, image_id: str, error: str) -> None:
        """Offline while recording the failure: release the photo rather than
        leave it 'processing' until the stale requeue, then stop the pass."""
        try:
            store.gauge_save_image(image_id, {
                "status": "failed", "state": "unreadable", "error": error,
                "processed_at": _now()})
        except CloudError:
            cls._release(store, image_id)
            raise

    @staticmethod
    def _release(store: GaugeStore, image_id: str) -> None:
        """Offline mid-photo: put it back so the next pass reads it."""
        with contextlib.suppress(CloudError):
            store.gauge_save_image(image_id, {"status": "pending", "claimed_at": None})

    def _batch_done(self, store: GaugeStore, batch_id: str) -> None:
        """Tell the agent a batch is read. Whatever it does with that must never stop reading."""
        try:
            if self._on_batch_done is not None:
                self._on_batch_done(store, str(batch_id))
        except Exception:
            log.exception("after batch %s: the follow-up failed", batch_id)

    @staticmethod
    def _refresh_batch(store: GaugeStore, batch_id: str) -> bool:
        """The batch's counters, and 'done' once nothing in it is waiting. True when it is done."""
        statuses = store.gauge_image_statuses(batch_id)
        waiting = sum(1 for s in statuses if s in ("pending", "processing"))
        values: dict[str, Any] = {
            "done_count": sum(1 for s in statuses if s in ("done", "failed")),
            "failed_count": sum(1 for s in statuses if s == "failed"),
            "status": "processing" if waiting else "done",
        }
        if not waiting:
            values["finished_at"] = _now()
        store.gauge_update_batch(batch_id, values)
        return not waiting

