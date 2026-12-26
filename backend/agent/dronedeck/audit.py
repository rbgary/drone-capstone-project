# This file was modified on 12/1/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). Audit events carry a write-order counter, so two in the
# same clock tick upload in the order they happened.
# This file was modified on 11/29/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). Two actions: a flight's gauge photos uploaded,
# and an operator declining them with a reason.

"""Who did what, with which drone, and what happened.

Every operator action and every automatic safety decision is recorded here, so
the web's audit page can answer "who flew this, and why did it end?" for all
time. Events are written to the outbox first and uploaded by the sync, which
means a flight with no internet is still fully accounted for.

Events are **append-only**: the database has no update or delete policy for
them, operators included.
"""

from __future__ import annotations

import itertools
from datetime import UTC, datetime
from enum import StrEnum
from typing import Any

from dronedeck.sync.outbox import Kind, Outbox, new_id

#: The order events were recorded in, within this run of the agent. Two events
#: in one clock tick share a timestamp (Windows' clock is coarse enough for it),
#: and the outbox breaks that tie with this, not with the random id. Stored as
#: "_seq": underscore fields stay on this laptop (syncer._send_audit).
_SEQUENCE = itertools.count()


class Action(StrEnum):
    SIGN_IN = "sign_in"
    SIGN_OUT = "sign_out"
    SESSION_START = "session_start"
    SESSION_END = "session_end"
    CHECKS = "checks"
    AREA_CONFIRMED = "area_confirmed"
    PROP_TEST = "prop_test"
    HEALTH_TEST = "health_test"
    SESSION_RETRY = "session_retry"
    DRONE_RESET = "drone_reset"             # motors off, restart, checks again
    MODE_CHANGED = "mode_changed"
    PROGRAM_RUN = "program_run"
    MISSION_RUN = "mission_run"
    MANUAL_ARM = "manual_arm"
    MANUAL_FLIGHT = "manual_flight"
    LAND = "land"
    EMERGENCY_STOP = "emergency_stop"
    GUARD_ABORT = "guard_abort"
    PROCESSING_SET = "processing_set"       # processing on or off, through the API
    PROCESSING_RUN = "processing_run"       # a flight asked for by hand
    GAUGE_PHOTOS_UPLOADED = "gauge_photos_uploaded"   # a landed flight's gauge photos
    GAUGE_PHOTOS_DECLINED = "gauge_photos_declined"   # "No photos for this flight", with why


class Result(StrEnum):
    OK = "ok"
    REFUSED = "refused"        # the system declined: checks failed, wrong role
    FAILED = "failed"          # it was attempted and went wrong
    ABORTED = "aborted"        # a guard or the operator ended it early


class AuditLog:
    """Records events for one signed-in operator."""

    def __init__(
        self, outbox: Outbox, *, actor_id: str, actor_email: str, source: str = "desktop"
    ) -> None:
        self._outbox = outbox
        self._actor_id = actor_id
        self._actor_email = actor_email
        self._source = source

    def record(
        self,
        action: Action,
        result: Result = Result.OK,
        *,
        session_id: str | None = None,
        flight_id: str | None = None,
        drone_hardware_id: str | None = None,
        mission_id: str | None = None,
        detail: dict[str, Any] | None = None,
    ) -> str:
        event_id = new_id()
        self._outbox.put(Kind.AUDIT, event_id, {
            "id": event_id,
            "occurred_at": datetime.now(UTC).isoformat(),
            "actor_id": self._actor_id,
            "actor_email": self._actor_email,
            "source": self._source,
            "action": str(action),
            "result": str(result),
            "session_id": session_id,
            "flight_id": flight_id,
            "drone_hardware_id": drone_hardware_id,
            "mission_id": mission_id,
            "detail": detail or {},
            "_seq": next(_SEQUENCE),
        })
        return event_id
