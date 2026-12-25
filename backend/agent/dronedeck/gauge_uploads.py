# This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). A batch not yet sent records plain words, not the cloud
# error's text (v3 page 8).

# This file was modified on 11/29/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). Every mission or Manual flight that lands now OWES
# its gauge photos until they are submitted or declined with a reason (owed/).

# This file was created on 11/24/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). It keeps the gauge photos uploaded on the Control
# page on this laptop first, then sends them to Supabase for the gauge worker to read.

"""Gauge photos uploaded from the Control page.

After a mission lands, the operator photographs the gauges they inspected and
uploads the photos on Control (docs/features/pipeline/gauge.md, "Photos
are required after a flight"). The desktop has no Supabase client; it hands each photo to the
agent, and this module does the rest:

    desktop ─ create ─▶ add each photo ─▶ release ─▶ agent (this module)
    this module ─ saves every photo on this laptop FIRST
                ─ then, on the gauge worker's pass, sends the batch to
                  Supabase in the order in gauge.md, "Uploading
                  from somewhere else"
    gauge worker ─ reads the photos, writes the readings back (gauge_worker.py)

SAVED FIRST, THEN SENT — the rule flights follow (CLAUDE.md invariant 6): a
local write cannot fail, and a gauge cannot be photographed again once the
operator has walked away. Supabase is best-effort and retried: a batch that
could not be sent stays 'saved', with the reason, and every worker pass tries
it again until it goes. Sending resumes where it stopped — each photo is
marked sent as it goes, and every write to Supabase ignores a row that is
already there.

ON DISK, under <data dir>/gauge/<batch id>/:

    batch.json            the batch, its photos, and how far sending has got
    original/<id><ext>    each photo as uploaded
    annotated/<id>.png    the worker's picture, cached once fetched

A batch is 'collecting' while photos are added, 'saved' once released (and
waiting to be sent), and 'sent' once Supabase has it, queued for reading.

PHOTOS ARE AN OPERATOR REQUIREMENT. Every mission and Manual flight that
lands OWES its gauge photos (a Hover test does not: it inspects nothing). The
agent writes owed/<flight id>.json as the flight lands (Session.on_flight_
landed); the app asks for the photos until a batch for that flight is
submitted, or the operator declines with a reason ("No photos for this
flight", audited). It survives ending the session and restarting the app.
"""

from __future__ import annotations

import json
import logging
import os
import threading
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Literal, Protocol

from dronedeck.sync.cloud import CloudError, operator_words

log = logging.getLogger(__name__)

#: What a phone or the drone camera produces, and what the gauge-photos
#: bucket accepts (migration 20261123000022, allowed_mime_types).
CONTENT_TYPES: dict[str, str] = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".heic": "image/heic",
    ".heif": "image/heif",
}
#: The bucket's own limit (file_size_limit, 25 MB).
MAX_BYTES = 25 * 1024 * 1024
#: Photos in one batch: a mission's inspection points, with room to spare.
MAX_PHOTOS = 100
MAX_NAME = 120
#: Why no photos were taken: required, so declining is a deliberate act.
MIN_REASON, MAX_REASON = 5, 500

State = Literal["collecting", "saved", "sent"]


class UploadError(Exception):
    """A refusal in words the page shows as it is."""


class UploadStore(Protocol):
    """The part of the cloud client sending needs. Faked in tests."""

    def gauge_create_batch(self, row: dict[str, Any]) -> None: ...
    def gauge_upload_original(self, object_path: str, data: bytes, content_type: str) -> None: ...
    def gauge_add_image(self, row: dict[str, Any]) -> None: ...
    def gauge_update_batch(self, batch_id: str, values: dict[str, Any]) -> None: ...


def _now() -> str:
    return datetime.now(UTC).isoformat()


def as_uuid(value: str | None) -> str | None:
    """The id as Supabase's uuid columns take it, or None when it is not one."""
    if not value:
        return None
    try:
        return str(uuid.UUID(str(value)))
    except ValueError:
        return None


def photos_owed(program: str | None) -> bool:
    """A mission or a Manual flight inspects equipment; a test program does not."""
    return program is None or program.startswith("mission:")


def original_path(batch_id: str, photo_id: str, ext: str) -> str:
    """Where a photo goes in the gauge-photos bucket — the layout in gauge.md."""
    return f"{batch_id}/original/{photo_id}{ext}"


class GaugeUploads:
    def __init__(self, root: Path) -> None:
        self._root = root
        self._lock = threading.Lock()

    # ── on this laptop ───────────────────────────────────────────────────

    def _folder(self, batch_id: str) -> Path:
        checked = as_uuid(batch_id)
        if checked is None or checked != batch_id:
            raise UploadError("That is not a photo batch.")
        return self._root / batch_id

    def _read(self, batch_id: str) -> dict[str, Any] | None:
        path = self._folder(batch_id) / "batch.json"
        try:
            batch: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
        except FileNotFoundError:
            return None
        except (OSError, ValueError):
            log.exception("gauge batch %s could not be read", batch_id)
            return None
        return batch

    def _write(self, batch: dict[str, Any]) -> None:
        folder = self._folder(batch["id"])
        folder.mkdir(parents=True, exist_ok=True)
        tmp = folder / "batch.json.tmp"
        tmp.write_text(json.dumps(batch, indent=2), encoding="utf-8")
        os.replace(tmp, folder / "batch.json")      # never half-written

    def create(self, *, name: str | None, session_id: str | None,
               flight_id: str | None) -> dict[str, Any]:
        batch: dict[str, Any] = {
            "id": str(uuid.uuid4()),
            "name": (name or "").strip()[:MAX_NAME] or None,
            "session_id": as_uuid(session_id),
            "flight_id": as_uuid(flight_id),
            "created_at": _now(),
            "state": "collecting",
            "photos": [],
            "last_error": None,
            "sent_at": None,
        }
        with self._lock:
            self._write(batch)
        return batch

    def add_photo(self, batch_id: str, filename: str, data: bytes) -> dict[str, Any]:
        ext = Path(filename).suffix.lower()
        if ext not in CONTENT_TYPES:
            raise UploadError(
                f"{filename} is not a photo this can read. Use HEIC, JPG or PNG.")
        if not data:
            raise UploadError(f"{filename} is empty.")
        if len(data) > MAX_BYTES:
            raise UploadError(f"{filename} is larger than 25 MB.")
        with self._lock:
            batch = self._read(batch_id)
            if batch is None:
                raise UploadError("That photo batch is not on this computer.")
            if batch["state"] != "collecting":
                raise UploadError("These photos have already been submitted. Start a new upload.")
            if len(batch["photos"]) >= MAX_PHOTOS:
                raise UploadError(f"One upload takes at most {MAX_PHOTOS} photos.")
            photo = {"id": str(uuid.uuid4()), "filename": Path(filename).name[:200],
                     "ext": ext, "sent": False}
            originals = self._folder(batch_id) / "original"
            originals.mkdir(parents=True, exist_ok=True)
            (originals / f"{photo['id']}{ext}").write_bytes(data)
            batch["photos"].append(photo)
            self._write(batch)
        return photo

    def release(self, batch_id: str) -> dict[str, Any]:
        """Every photo is in: the batch waits to be sent."""
        with self._lock:
            batch = self._read(batch_id)
            if batch is None:
                raise UploadError("That photo batch is not on this computer.")
            if not batch["photos"]:
                raise UploadError("Add at least one photo first.")
            if batch["state"] == "collecting":
                batch["state"] = "saved"
                self._write(batch)
        return batch

    def get(self, batch_id: str) -> dict[str, Any] | None:
        with self._lock:
            return self._read(batch_id)

    def batches(self, *, flight_id: str | None = None,
                session_id: str | None = None) -> list[dict[str, Any]]:
        """This laptop's batches, newest first, for one flight or session.
        A batch still 'collecting' is an upload the page abandoned: left out."""
        flight, session = as_uuid(flight_id), as_uuid(session_id)
        found: list[dict[str, Any]] = []
        with self._lock:
            if not self._root.is_dir():
                return []
            for folder in self._root.iterdir():
                if as_uuid(folder.name) != folder.name:
                    continue
                batch = self._read(folder.name)
                if batch is None or batch["state"] == "collecting":
                    continue
                if flight is not None and batch.get("flight_id") != flight:
                    continue
                if session is not None and batch.get("session_id") != session:
                    continue
                found.append(batch)
        found.sort(key=lambda b: str(b.get("created_at")), reverse=True)
        return found

    def annotated_file(self, batch_id: str, photo_id: str) -> Path:
        """Where the worker's picture of one photo is cached."""
        if as_uuid(photo_id) != photo_id:
            raise UploadError("That is not a photo.")
        return self._folder(batch_id) / "annotated" / f"{photo_id}.png"

    # ── photos owed by landed flights ────────────────────────────────────

    def _owed_file(self, flight_id: str) -> Path:
        if as_uuid(flight_id) != flight_id:
            raise UploadError("That is not a flight.")
        return self._root / "owed" / f"{flight_id}.json"

    def expect(self, *, flight_id: str, label: str, session_id: str | None,
               landed_at: str) -> None:
        """This flight landed: its gauge photos are owed from now on."""
        record = {"flight_id": flight_id, "label": label, "session_id": as_uuid(session_id),
                  "landed_at": landed_at, "declined": None}
        with self._lock:
            path = self._owed_file(flight_id)
            path.parent.mkdir(parents=True, exist_ok=True)
            tmp = path.with_suffix(".tmp")
            tmp.write_text(json.dumps(record, indent=2), encoding="utf-8")
            os.replace(tmp, path)

    def owed(self) -> list[dict[str, Any]]:
        """Flights still owing their photos, the oldest first: no batch
        submitted for them, and not declined."""
        folder = self._root / "owed"
        if not folder.is_dir():
            return []
        submitted = {b.get("flight_id") for b in self.batches()}
        found: list[dict[str, Any]] = []
        with self._lock:
            for path in folder.glob("*.json"):
                try:
                    record = json.loads(path.read_text(encoding="utf-8"))
                except (OSError, ValueError):
                    log.exception("owed photos record %s could not be read", path.name)
                    continue
                if record.get("declined") or record.get("flight_id") in submitted:
                    continue
                found.append(record)
        found.sort(key=lambda r: str(r.get("landed_at")))
        return found

    def decline(self, flight_id: str, *, reason: str, by: str) -> dict[str, Any]:
        """No photos for this flight — deliberately, with why."""
        why = " ".join(reason.split())
        if len(why) < MIN_REASON:
            raise UploadError("Say why there are no photos for this flight.")
        with self._lock:
            path = self._owed_file(flight_id)
            try:
                record: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
            except FileNotFoundError:
                raise UploadError("This flight is not waiting for photos.") from None
            record["declined"] = {"at": _now(), "by": by, "reason": why[:MAX_REASON]}
            tmp = path.with_suffix(".tmp")
            tmp.write_text(json.dumps(record, indent=2), encoding="utf-8")
            os.replace(tmp, path)
        return record

    # ── to Supabase ──────────────────────────────────────────────────────

    def waiting(self) -> list[str]:
        """Batches released and not yet in Supabase, oldest first."""
        return [b["id"] for b in reversed(self.batches()) if b["state"] == "saved"]

    def push(self, store: UploadStore | None) -> int:
        """Send every batch waiting. Returns how many went. Stops at the first
        lost connection — the rest wait for the next pass, nothing is lost."""
        if store is None:
            return 0
        sent = 0
        for batch_id in self.waiting():
            try:
                self._send(store, batch_id)
            except CloudError as e:
                with self._lock:
                    batch = self._read(batch_id)
                    if batch is not None:
                        # Words for the operator (operator_words); the code is in the log.
                        batch["last_error"] = operator_words(e)
                        self._write(batch)
                log.info("gauge batch %s not sent yet: %s", batch_id, e)
                break
            sent += 1
        return sent

    def _send(self, store: UploadStore, batch_id: str) -> None:
        batch = self.get(batch_id)
        if batch is None or batch["state"] != "saved":
            return
        store.gauge_create_batch({
            "id": batch_id, "name": batch["name"], "status": "uploading",
            "session_id": batch["session_id"], "flight_id": batch["flight_id"],
        })
        for photo in batch["photos"]:
            if photo["sent"]:
                continue
            path = original_path(batch_id, photo["id"], photo["ext"])
            original = self._folder(batch_id) / "original" / f"{photo['id']}{photo['ext']}"
            data = original.read_bytes()
            store.gauge_upload_original(path, data, CONTENT_TYPES[photo["ext"]])
            store.gauge_add_image({"id": photo["id"], "batch_id": batch_id,
                                   "filename": photo["filename"], "original_path": path})
            with self._lock:
                current = self._read(batch_id) or batch
                for p in current["photos"]:
                    if p["id"] == photo["id"]:
                        p["sent"] = True
                self._write(current)
        # Last, and only now: releasing it is what lets the worker read it.
        store.gauge_update_batch(batch_id, {"status": "queued",
                                            "image_count": len(batch["photos"])})
        with self._lock:
            current = self._read(batch_id) or batch
            current.update(state="sent", sent_at=_now(), last_error=None)
            self._write(current)
