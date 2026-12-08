# This file was created on 12/01/2026 with the assistance of Claude Code in VS Code
# (Claude Sonnet 5.5, Anthropic, 2026). Runs the fault model when a flight's data is all there.
# Modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5,
# Anthropic, 2026): the verdict is returned even when it cannot be saved (mission report).

"""Is the machine faulty? Runs the model once a flight's data is all in Supabase.

THE FLOW (docs/features/pipeline/health.txt)

    flight lands ─▶ its result is processed and uploaded (syncer)  ─┐ whichever
    photos taken ─▶ uploaded, read by the gauge worker             ─┘ comes LAST
                                                                      │
              this module: gather the flight's findings and photos ◀──┘
                           ─▶ pipeline/health.py (the model) ─▶ public.flight_health

READY means: the flight's pipeline result is up, the flight has at least one
photo batch, and every batch of it has been read. Anything less WAITS, and says
what for. The verdict is derived data: it can always be rebuilt from the tables
it reads, so nothing is queued for it — a trigger that finds the agent offline
is simply made up by the next one, or by running it by hand
(POST /health/flights/{flight_id}/run, which can also be forced early).

It adds to the agent and takes nothing from the radio: the hooks are called
from the syncer and the gauge worker, never raise into them, and an
unapplied migration is a log line, not a failure.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any, Protocol

from dronedeck.pipeline import faultml
from dronedeck.pipeline.health import (
    HEALTH_VERSION,
    FindingSummary,
    HealthInputs,
    HealthVerdict,
    assess,
)
from dronedeck.sync.cloud import CloudError

log = logging.getLogger(__name__)

#: A batch in one of these is not read yet; the model waits for it.
_UNREAD = ("uploading", "queued", "processing")


class HealthStore(Protocol):
    def health_inputs(self, flight_id: str) -> HealthInputs: ...
    def health_save(self, row: dict[str, Any]) -> None: ...
    def health_get(self, flight_id: str) -> dict[str, Any] | None: ...
    def gauge_batch(self, batch_id: str) -> dict[str, Any] | None: ...


@dataclass
class HealthOutcome:
    status: str                                       # "computed" | "waiting"
    waiting_for: list[str] = field(default_factory=list)
    health: dict[str, Any] | None = None              # the flight_health row, when computed
    # False when the verdict was worked out but could not be saved (the table is
    # missing, or Supabase refused the write): the mission report still shows it.
    stored: bool = True
    store_error: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {"status": self.status, "waiting_for": self.waiting_for, "health": self.health,
                "stored": self.stored, "store_error": self.store_error}


def waiting_for(inputs: HealthInputs) -> list[str]:
    """Why the model cannot run yet; empty when it can."""
    missing = []
    if not inputs.has_result:
        missing.append("the flight's data to be processed and uploaded")
    if not inputs.batches:
        missing.append("photos of the flight to be uploaded")
    else:
        unread = sum(1 for b in inputs.batches if b.get("status") in _UNREAD)
        if unread:
            missing.append(f"{unread} photo batch(es) to finish being read")
    return missing


def health_row(flight_id: str, inputs: HealthInputs, verdict: HealthVerdict,
               ml: faultml.MlVerdict | None = None) -> dict[str, Any]:
    return {
        "flight_id": flight_id,
        "session_id": inputs.session_id,
        "state": verdict.state,
        "evidence": [{"source": e.source, "level": e.level, "reason": e.reason}
                     for e in verdict.evidence],
        "reasons": verdict.reasons,
        "photo_count": len(inputs.photos),
        "health_version": HEALTH_VERSION,
        "computed_at": datetime.now(UTC).isoformat(),
        # the learned model, beside the rules and never instead of them; all null without it
        "ml_probability": None if ml is None else round(ml.probability, 4),
        "ml_state": None if ml is None else ml.state,
        "ml_model": None if ml is None else ml.model,
        "ml_trained_on": None if ml is None else ml.trained_on,
        "ml_features": None if ml is None else ml.features,
    }


def _learned(findings: list[FindingSummary], inputs: HealthInputs) -> faultml.MlVerdict | None:
    """The learned model's answer, or None: whatever goes wrong there, the rules' verdict
    is still made and stored."""
    try:
        return faultml.predict(findings, inputs.photos, inputs.has_result)
    except Exception:
        log.exception("the learned fault model failed; the rules' verdict stands alone")
        return None


def compute(store: HealthStore, flight_id: str, *, force: bool = False) -> HealthOutcome:
    """Run the model on a flight if its data is all there (or `force`), and store the
    verdict. Raises CloudError when Supabase cannot be reached or read."""
    inputs = store.health_inputs(flight_id)
    missing = waiting_for(inputs)
    if missing and not force:
        return HealthOutcome("waiting", missing)
    findings = [FindingSummary(str(f["signal"]), str(f["severity"]), str(f.get("sentence") or ""),
                               None if f.get("delta") is None else float(f["delta"]),
                               str(f.get("unit") or "C"))
                for f in inputs.findings]
    verdict = assess(findings, inputs.photos, analysed=inputs.has_result)
    ml = _learned(findings, inputs)
    row = health_row(flight_id, inputs, verdict, ml)
    try:
        store.health_save(row)
    except CloudError as e:
        # The verdict is derived data: not being able to keep it (an unapplied
        # migration) must not hide it from the operator who asked for it.
        log.info("flight %s: verdict %s worked out but not saved: %s",
                 flight_id[:8], verdict.state, e)
        return HealthOutcome("computed", health=row, stored=False, store_error=str(e))
    log.info("flight %s: rules %s, learned %s", flight_id[:8], verdict.state,
             "none" if ml is None else f"{ml.state} ({ml.probability:.2f})")
    return HealthOutcome("computed", health=row)


def refresh_for_flight(store: HealthStore, flight_id: str) -> None:
    """The hook for 'something about this flight changed'. Never raises."""
    try:
        outcome = compute(store, flight_id)
    except CloudError as e:
        log.info("flight health of %s not computed: %s", flight_id[:8], e)
    except Exception:
        log.exception("flight health of %s failed", flight_id[:8])
    else:
        if outcome.status == "waiting":
            log.debug("flight %s waits for %s", flight_id[:8], "; ".join(outcome.waiting_for))


def refresh_for_batch(store: HealthStore, batch_id: str) -> None:
    """The hook for 'a photo batch has been read'. A batch of no flight (uploaded on
    the web by itself) has no verdict to make. Never raises."""
    try:
        batch = store.gauge_batch(batch_id)
    except CloudError as e:
        log.info("flight health: could not read batch %s: %s", batch_id[:8], e)
        return
    except Exception:
        log.exception("flight health: batch %s", batch_id[:8])
        return
    flight_id = (batch or {}).get("flight_id")
    if flight_id:
        refresh_for_flight(store, str(flight_id))
