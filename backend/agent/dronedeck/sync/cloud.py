# This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). Findings are sent without peak/sentence_template to a
# database that does not have them yet (PGRST204).

# This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). operator_words: why Supabase failed, in one of five plain
# reasons for the screen; sign-in messages no longer append the error code (logged instead).

# This file was modified on 11/29/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). Every call renews the sign-in first when it is about
# to expire: the library's own timer gave up, and sync failed with 401 for five days.
# A failed call now says why (_why): its code, not only "APIError".

# This file was modified on 11/24/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). It adds the gauge calls the Control page's photo
# upload needs: create a batch and its photos (idempotent), and read a batch back.

"""Everything the agent says to Supabase.

The agent signs in as a **real operator account** using the anon key and acts as
`authenticated` under RLS. It deliberately does not use the service-role key:
this code ships inside a desktop installer, and a service-role key there would
hand every downloader unrestricted access and bypass every policy. It also makes
actions attributable — a flight traces to a person, not to a superuser.

Every write is **idempotent**, because the same record may be sent again after
a laptop comes back online:

- rows and records upsert on their own ids
- telemetry upserts on ``(flight_id, index)`` and ignores duplicates
- a CSV already in storage is treated as success, not an error
"""

from __future__ import annotations

import gzip
import logging
import threading
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Protocol

from dronedeck.pipeline.health import HealthInputs

log = logging.getLogger(__name__)

TELEMETRY_BUCKET = "flight-logs"
#: Private — migration 20261123000022_gauge_batches.sql. Uploaded photos and their
#: annotated readings (pipeline/gauge).
GAUGE_BUCKET = "gauge-photos"
BACKFILL_FUNCTION = "import-flight-log"


def without_empty_point_id(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Drop the point_id key from a batch in which no row carries one.

    telemetry.point_id arrives with migration 20260928000012. A laptop agent
    can run before that migration reaches the database, and PostgREST refuses a
    whole batch over one unknown column — so a flight with no mission
    uploads exactly as it did
    before. A batch that does carry an inspection point keeps the key on every
    row, since PostgREST also needs one set of keys across a batch.
    """
    if any(row.get("point_id") for row in rows):
        return rows
    return [{k: v for k, v in row.items() if k != "point_id"} for row in rows]


#: Columns of public.pipeline_findings added by migration 20261205000026 (a
#: finding's peak and sentence_template). An agent can run before that
#: migration reaches the database; PostgREST then refuses the whole batch over
#: one unknown column, so the findings are sent again without them — as before.
NEW_FINDING_COLUMNS = ("peak", "sentence_template")


def _unknown_column(e: BaseException, columns: tuple[str, ...]) -> bool:
    """PostgREST's "column not in the schema cache" (PGRST204), for one of these."""
    return getattr(e, "code", None) == "PGRST204" and any(f"'{c}'" in str(e) for c in columns)


class CloudError(RuntimeError):
    """Talking to Supabase failed. Always recoverable: the record stays local."""


def _why(e: BaseException) -> str:
    """Why a call failed, safe to log and show: a CloudError's own words (the
    sign-in renewal, say), else the error's type with its code when it has one
    — "APIError 42501" — never the provider's raw message, which can echo what
    was sent. Until 2026-11-29 only the type was kept, so five days of 401s
    read "could not save the session record: APIError".
    """
    if isinstance(e, CloudError):
        return str(e)
    code = getattr(e, "code", None)
    if isinstance(code, str | int) and code:
        return f"{type(e).__name__} {code}"
    return type(e).__name__


#: Network failures by class name, so this module need not import httpx to
#: recognise them (supabase-py raises httpx's; the OS raises OSError).
_NETWORK_NAMES = frozenset({
    "ConnectError", "ConnectTimeout", "ReadTimeout", "WriteTimeout", "PoolTimeout",
    "TimeoutException", "NetworkError", "TransportError", "RemoteProtocolError",
})
_SIGNED_OUT_CODES = frozenset({"401", "PGRST301", "PGRST303"})
_REFUSED_CODES = frozenset({"403", "42501"})


def _chain(e: BaseException) -> list[BaseException]:
    seen: list[BaseException] = []
    current: BaseException | None = e
    while current is not None and current not in seen:
        seen.append(current)
        current = current.__cause__ or current.__context__
    return seen


def operator_words(e: BaseException) -> str:
    """Why talking to Supabase failed, for the operator to read and act on.

    _why() above is for the LOG: "APIError 42501" is what found five days of
    401s (2026-11-29), and every caller still logs it. The screen gets one of
    five reasons instead (redesign v3) — never a class name or a code.
    """
    # The whole chain first, then the verdict: a sign-in renewal that failed
    # because the Wi-Fi dropped is a network problem, not an expired sign-in.
    chain = _chain(e)
    codes = {str(getattr(x, "code", "") or getattr(x, "status", "") or "") for x in chain}
    if any(isinstance(x, StorageError) and x.full for x in chain):
        return "Supabase's storage is full — ask the project owner"
    if any(isinstance(x, CloudRefused) for x in chain) or codes & _REFUSED_CODES:
        return "Supabase refused this — ask the project owner"
    if any({k.__name__ for k in type(x).__mro__} & _NETWORK_NAMES
           or (isinstance(x, OSError) and not isinstance(x, CloudError)) for x in chain):
        return "No connection to Supabase — check this computer's internet"
    if codes & _SIGNED_OUT_CODES or any("renew the sign-in" in str(x) for x in chain):
        return "Your sign-in has expired — sign out and in again"
    return "Supabase could not be reached"


class CloudRefused(CloudError):
    """Supabase refused this record by policy — it will refuse it every time.
    The syncer gives up on the record rather than stalling every pass behind
    it (e.g. a plan for a flight another account flew)."""


class StorageError(CloudError):
    """A flight log's file upload failed — storage, not the database. The
    syncer skips the rest of that pass's file uploads and lets the database
    rows through: a full bucket used to stall every row behind it (found
    2026-11-08). `full` is True when it looked like the project's storage
    quota rather than the network."""

    def __init__(self, message: str, *, full: bool = False) -> None:
        super().__init__(message)
        self.full = full


def storage_quota_refused(error: Exception) -> bool:
    """Whether a storage refusal looks like the quota being used up.

    Not documented by Supabase and not yet seen on this project (the bucket
    was half full on 2026-11-08): reported refusals name the quota, and a
    restricted project answers 402. A 413 is NOT counted — that is one file
    over the per-file size limit. Only the wording of the message depends on
    this; every storage failure is isolated from the rows either way."""
    status = str(getattr(error, "status", "") or getattr(error, "status_code", ""))
    text = f"{getattr(error, 'code', '')} {getattr(error, 'message', '')} {error}".lower()
    return status == "402" or "quota" in text


class AuthError(RuntimeError):
    """Sign-in failed. Never carries the password or the raw provider error."""


class CloudTimeout(AuthError):
    """Supabase did not answer in time — no verdict on the account.

    A subclass so every caller that already turns AuthError into words for the
    operator keeps working, while the one that must tell the two apart can:
    restoring a saved sign-in deletes it on AuthError, and a slow network must
    not sign anyone out.
    """


#: The longest a sign-in may take, end to end: loading the Supabase library,
#: the auth call, and reading the profile. The window's fetch gives up after
#: about 60 s of silence, and it then says only "did not answer" — so the
#: agent must answer first, with the reason. Measured on an M-series Mac: 1.3 s
#: for a first sign-in, 0.1 s after. The profile read alone could previously
#: wait 120 s (PostgREST's default timeout).
SIGN_IN_DEADLINE_S = 25.0

TIMED_OUT = (
    "Supabase did not answer within {seconds:.0f} seconds. Check this computer's internet "
    "connection, and that no firewall or security software is blocking DroneDeck — "
    "then try again."
)
STILL_WAITING = "The last sign-in is still waiting for Supabase. Try again in a moment."


@dataclass
class _Attempt:
    """One sign-in running on its own thread, and whether anyone still wants it."""

    lock: threading.Lock
    done: bool = False
    abandoned: bool = False
    result: Operator | None = None
    error: BaseException | None = None


@dataclass(frozen=True)
class Operator:
    id: str
    email: str
    full_name: str | None
    role: str

    @property
    def is_operator(self) -> bool:
        return self.role == "operator"


class Cloud(Protocol):
    """What the session and the sync need. Faked in tests."""

    def sign_in(self, email: str, password: str) -> Operator: ...
    def sign_out(self) -> None: ...
    def upsert_drone(self, hardware_id: str, name: str, uri: str) -> str: ...
    def upsert_session(self, row: dict[str, Any]) -> None: ...
    def upsert_flight(self, row: dict[str, Any]) -> None: ...
    def insert_audit(self, rows: list[dict[str, Any]]) -> None: ...
    def max_telemetry_index(self, flight_id: str) -> int | None: ...
    def insert_telemetry(self, rows: list[dict[str, Any]]) -> None: ...
    def insert_session_samples(self, rows: list[dict[str, Any]]) -> None: ...
    def upload_flight_csv(self, object_path: str, csv_path: Path) -> None: ...
    def request_backfill(self, flight_id: str, object_path: str) -> None: ...
    def upsert_result(self, row: dict[str, Any]) -> None: ...
    def upsert_findings(self, rows: list[dict[str, Any]]) -> None: ...
    def delete_findings_except(self, flight_id: str, keep: list[str]) -> None: ...
    def upsert_session_result(self, row: dict[str, Any]) -> None: ...
    def delete_session_findings_except(self, session_id: str, keep: list[str]) -> None: ...
    def insert_flight_plan(self, row: dict[str, Any]) -> None: ...
    def insert_flight_traces(self, rows: list[dict[str, Any]]) -> None: ...


#: PostgREST answers at most this many rows per request (supabase/config.toml
#: max_rows; the hosted default too) — reads page through it.
PAGE = 1000

#: The columns of public.flights the flight list shows. operator_* are stamped
#: by the server from profiles (20261009000015): no profile is read.
FLIGHT_COLUMNS = ("id, session_id, started_at, ended_at, status, mode, program, outcome, "
                  "abort_reason, operator_email, operator_name")

_PLAYBACK_HINT = " — apply migration 20261011000019_flight_playback.sql"


class SupabaseCloud:
    """The real implementation."""

    def __init__(
        self, url: str, anon_key: str, client: Any | None = None,
        *, deadline_s: float = SIGN_IN_DEADLINE_S,
    ) -> None:
        self._url = url
        self._anon_key = anon_key
        self._client = client
        self._deadline_s = deadline_s
        # The warm-up thread and a sign-in can both reach _connect at once.
        self._connect_lock = threading.Lock()
        # A sign-in past its deadline keeps running (a thread cannot be
        # stopped); until it ends, no second one starts, so its late result can
        # be discarded without touching a newer sign-in.
        self._pending: threading.Thread | None = None
        self.operator: Operator | None = None
        self._renew_lock = threading.Lock()

    # ── auth ─────────────────────────────────────────────────────────────

    def _connect(self) -> Any:
        with self._connect_lock:
            if self._client is None:
                try:
                    from supabase import create_client
                except ImportError as e:  # pragma: no cover
                    raise CloudError("the supabase package is not installed") from e
                self._client = create_client(self._url, self._anon_key)
            return self._client

    def warm(self) -> None:
        """Load the Supabase library now, so the first sign-in does not.

        Called on a background thread at startup. On a slow machine the import
        is a large part of the first sign-in (the agent took 14 s to 2 min 25 s
        to start on an Intel Mac, 2026-09-25). No network: create_client only
        builds the clients.
        """
        if not self._url or not self._anon_key:
            return                          # sign-in is not configured; nothing to load
        try:
            self._connect()
        except Exception:
            log.exception("could not prepare the Supabase client; sign-in will try again")

    def _within_deadline(self, work: Callable[[], Operator]) -> Operator:
        """Run a sign-in, answering within the deadline whatever Supabase does."""
        if self._pending is not None and self._pending.is_alive():
            raise CloudTimeout(STILL_WAITING)
        attempt = _Attempt(lock=threading.Lock())

        def run() -> None:
            result: Operator | None = None
            error: BaseException | None = None
            try:
                result = work()
            except BaseException as e:  # handed to the caller, or logged below
                error = e
            with attempt.lock:
                attempt.done, attempt.result, attempt.error = True, result, error
                abandoned = attempt.abandoned
            if abandoned:
                log.warning("a sign-in finished after its deadline (%s); discarding it",
                            "succeeded" if result else type(error).__name__)
                if result is not None:
                    self._discard_session()

        thread = threading.Thread(target=run, daemon=True, name="cloud-sign-in")
        thread.start()
        thread.join(self._deadline_s)
        with attempt.lock:
            if not attempt.done:
                attempt.abandoned = True
                self._pending = thread
                log.warning("sign-in exceeded %.0f s; answering the window without it",
                            self._deadline_s)
                raise CloudTimeout(TIMED_OUT.format(seconds=self._deadline_s))
        if attempt.error is not None:
            raise attempt.error
        assert attempt.result is not None
        return attempt.result

    def _discard_session(self) -> None:
        """Forget a session nobody is waiting for — on this computer only.

        "local" scope: the default revokes the account's sessions everywhere,
        which would sign the operator out of the website too.
        """
        self.operator = None
        if self._client is not None:
            try:
                self._client.auth.sign_out({"scope": "local"})
            except Exception:
                log.debug("discarding a late session failed; it expires by itself")

    def sign_in(self, email: str, password: str) -> Operator:
        return self._within_deadline(lambda: self._sign_in(email, password))

    def _client_for_sign_in(self) -> Any:
        """The Supabase client, or a plain AuthError saying why there is none.

        Building it loads the library and constructs its HTTP clients. That ran
        outside every handler, so a failure here escaped as an unexpected error
        instead of words the operator could act on.
        """
        try:
            return self._connect()
        except Exception:
            log.exception("the Supabase client could not be created")
            raise AuthError(
                "Sign-in could not start on this computer: the Supabase client failed to "
                "load. The agent's log has the details."
            ) from None

    def _sign_in(self, email: str, password: str) -> Operator:
        client = self._client_for_sign_in()
        try:
            response = client.auth.sign_in_with_password({"email": email, "password": password})
        except Exception as e:
            # Never echo the password or the provider's raw error, which can
            # contain the submitted credentials.
            log.info("sign-in failed: %s", _why(e))
            raise AuthError(
                f"Could not sign in as {email}. Check the email and password, and that "
                f"this computer is online."
            ) from None

        user = getattr(response, "user", None)
        if user is None:
            raise AuthError("Sign-in did not return a user.")
        return self._load_operator(client, user, email)

    def restore(self, refresh_token: str) -> Operator:
        """Sign back in from a stored refresh token — no password.

        Fails with AuthError when the token was revoked (signed out elsewhere)
        or expired; the caller then shows the sign-in form. Fails with
        CloudTimeout when Supabase did not answer — the token may be fine.
        """
        return self._within_deadline(lambda: self._restore(refresh_token))

    def _restore(self, refresh_token: str) -> Operator:
        client = self._client_for_sign_in()
        try:
            response = client.auth.refresh_session(refresh_token)
        except Exception as e:
            log.info("the saved sign-in could not be renewed: %s", _why(e))
            raise AuthError("The saved sign-in has expired. Please sign in again.") from None
        user = getattr(response, "user", None)
        if user is None:
            raise AuthError("The saved sign-in has expired. Please sign in again.")
        return self._load_operator(client, user, getattr(user, "email", "") or "")

    @property
    def refresh_token(self) -> str | None:
        if self._client is None:
            return None
        session = self._client.auth.get_session()
        return getattr(session, "refresh_token", None) if session else None

    def _load_operator(self, client: Any, user: Any, email: str) -> Operator:
        try:
            profile = (
                client.table("profiles").select("*").eq("id", user.id).maybe_single().execute()
            )
        except Exception as e:
            # Signed in, but who they are is unknown: do not keep half a
            # session. Before, this escaped as a bare 500 — "That did not work".
            self._discard_session()
            log.info("the profile could not be read: %s", _why(e))
            raise AuthError(
                "Signed in, but your profile could not be read. Check this computer's "
                "internet connection and try again."
            ) from None
        row = getattr(profile, "data", None) or {}
        operator = Operator(
            id=user.id,
            email=str(row.get("email") or getattr(user, "email", None) or email),
            full_name=row.get("full_name"),
            role=row.get("role", "viewer"),
        )
        self.operator = operator
        log.info("signed in as %s (%s)", operator.email, operator.role)
        return operator

    def sign_out(self) -> None:
        if self._client is not None:
            try:
                self._client.auth.sign_out()
            except Exception:
                log.debug("sign-out failed; clearing the local session anyway")
        self.operator = None

    @property
    def access_token(self) -> str | None:
        if self._client is None:
            return None
        session = self._client.auth.get_session()
        return getattr(session, "access_token", None) if session else None

    # ── records ──────────────────────────────────────────────────────────

    def _signed_in_client(self) -> Any:
        """The client, with the sign-in renewed first when it is about to expire.

        THE SIGN-IN EXPIRES ABOUT HOURLY, and the library's own renewal is a
        timer that GIVES UP for good after one error it does not class as
        retryable (supabase_auth _start_auto_refresh_token) — a network blip,
        or the laptop waking from sleep before Wi-Fi is back. Nothing renewed
        it after that, so every write failed with 401 until the app restarted:
        2026-11-24 17:28 to 2026-11-29 15:57, 202 failed session saves
        ("could not save the session record: APIError"). get_session() renews
        only inside its expiry margin (no network otherwise), and the client
        swaps the new token into its table and storage clients itself.
        """
        client = self._connect()
        if self.operator is not None:
            with self._renew_lock:          # one renewal at a time: a refresh token
                try:                        # spent twice is refused
                    client.auth.get_session()
                except Exception as e:
                    log.info("sign-in renewal failed: %s", _why(e))
                    raise CloudError(
                        "could not renew the sign-in; "
                        "if this persists, sign out and in again") from e
        return client

    def _table(self, name: str) -> Any:
        return self._signed_in_client().table(name)

    def upsert_drone(self, hardware_id: str, name: str, uri: str) -> str:
        try:
            found = (
                self._table("drones").select("id").eq("hardware_id", hardware_id).execute()
            )
            rows = getattr(found, "data", None) or []
            if rows:
                return str(rows[0]["id"])
            created = (
                self._table("drones")
                .insert({"hardware_id": hardware_id, "name": name, "uri": uri})
                .execute()
            )
            return str((getattr(created, "data", None) or [{}])[0]["id"])
        except Exception as e:
            raise CloudError(f"could not register the drone: {_why(e)}") from e

    def upsert_session(self, row: dict[str, Any]) -> None:
        self._upsert("sessions", row)

    def upsert_flight(self, row: dict[str, Any]) -> None:
        self._upsert("flights", row)

    def _upsert(self, table: str, row: dict[str, Any]) -> None:
        try:
            self._table(table).upsert(row, on_conflict="id").execute()
        except Exception as e:
            raise CloudError(f"could not save the {table[:-1]} record: {_why(e)}") from e

    def insert_audit(self, rows: list[dict[str, Any]]) -> None:
        if not rows:
            return
        try:
            self._table("audit_events").upsert(
                rows, on_conflict="id", ignore_duplicates=True
            ).execute()
        except Exception as e:
            raise CloudError(f"could not save audit events: {_why(e)}") from e

    # ── telemetry ────────────────────────────────────────────────────────

    def max_telemetry_index(self, flight_id: str) -> int | None:
        """The highest row the server already holds — the resume point.

        Asked of the server rather than tracked locally, so it survives a crash,
        a reinstall, or rows uploaded by the server-side import.
        """
        try:
            response = (
                self._table("telemetry")
                .select("index")
                .eq("flight_id", flight_id)
                .order("index", desc=True)
                .limit(1)
                .execute()
            )
        except Exception as e:
            raise CloudError(f"could not read the upload progress: {_why(e)}") from e
        rows = getattr(response, "data", None) or []
        return int(rows[0]["index"]) if rows else None

    def insert_session_samples(self, rows: list[dict[str, Any]]) -> None:
        """A session's vitals (sync/samples.py); a re-sent batch changes nothing."""
        if not rows:
            return
        try:
            self._table("session_samples").upsert(
                rows, on_conflict="session_id,seq", ignore_duplicates=True
            ).execute()
        except Exception as e:
            hint = (" — apply migration 20261006000013_session_samples.sql"
                    if "session_samples" in str(e) else "")
            raise CloudError(f"could not upload session vitals: {_why(e)}{hint}") from e

    def insert_telemetry(self, rows: list[dict[str, Any]]) -> None:
        if not rows:
            return
        rows = without_empty_point_id(rows)
        try:
            self._table("telemetry").upsert(
                rows, on_conflict="flight_id,index", ignore_duplicates=True
            ).execute()
            return
        except Exception as e:
            # The database has not had migration 20260928000012 yet. A failed
            # batch aborts the whole sync pass (syncer.sync_once), so refusing
            # here would stall every later flight behind this one. Send the
            # readings without the tag instead: the local CSV keeps point_id,
            # and the pipeline reads the CSV.
            if "point_id" not in str(e):
                raise CloudError(f"could not upload telemetry: {_why(e)}") from e
            log.warning("the database has no telemetry.point_id yet (apply migration "
                        "20260928000012); uploading these rows without it")
        try:
            self._table("telemetry").upsert(
                [{k: v for k, v in row.items() if k != "point_id"} for row in rows],
                on_conflict="flight_id,index", ignore_duplicates=True,
            ).execute()
        except Exception as e:
            raise CloudError(f"could not upload telemetry: {_why(e)}") from e

    # ── the flight log file ──────────────────────────────────────────────

    def upload_flight_csv(self, object_path: str, csv_path: Path) -> None:
        """Upload the flight's CSV, compressed. ~250 KB for a full-battery flight."""
        try:
            payload = gzip.compress(csv_path.read_bytes())
            self._signed_in_client().storage.from_(TELEMETRY_BUCKET).upload(
                object_path, payload,
                {"content-type": "text/csv", "content-encoding": "gzip"},
            )
        except Exception as e:
            # Already there: a previous attempt succeeded and the reply was lost.
            if "Duplicate" in str(e) or "already exists" in str(e):
                log.info("flight log %s already uploaded", object_path)
                return
            raise StorageError(f"could not upload the flight log: {_why(e)}",
                               full=storage_quota_refused(e)) from e

    # ── the data pipeline's results ──────────────────────────────────────

    _RESULTS_HINT = " — apply migration 20261009000016_pipeline_results.sql"

    def _results_error(self, what: str, e: Exception) -> CloudError:
        hint = self._RESULTS_HINT if "pipeline_" in str(e) else ""
        return CloudError(f"could not upload {what}: {_why(e)}{hint}")

    def upsert_result(self, row: dict[str, Any]) -> None:
        """A flight's pipeline result; re-processing replaces it."""
        try:
            self._table("pipeline_results").upsert(row, on_conflict="flight_id").execute()
        except Exception as e:
            raise self._results_error("the pipeline result", e) from e

    def upsert_findings(self, rows: list[dict[str, Any]]) -> None:
        """A flight's findings; a stretch keeps its id, so this replaces."""
        if not rows:
            return
        try:
            self._table("pipeline_findings").upsert(rows, on_conflict="id").execute()
            return
        except Exception as e:
            if not _unknown_column(e, NEW_FINDING_COLUMNS):
                raise self._results_error("the findings", e) from e
        # A database before migration 20261205000026: the findings without
        # their peak and template — the web shows the sentence as written.
        log.warning("pipeline_findings has no peak/sentence_template yet — apply migration "
                    "20261205000026; findings sent without them")
        older = [{k: v for k, v in row.items() if k not in NEW_FINDING_COLUMNS} for row in rows]
        try:
            self._table("pipeline_findings").upsert(older, on_conflict="id").execute()
        except Exception as e:
            raise self._results_error("the findings", e) from e

    def delete_findings_except(self, flight_id: str, keep: list[str]) -> None:
        """Retract the findings a re-process no longer makes."""
        try:
            query = self._table("pipeline_findings").delete().eq("flight_id", flight_id)
            if keep:
                query = query.not_.in_("id", keep)
            query.execute()
        except Exception as e:
            raise self._results_error("the findings", e) from e

    _SESSION_RESULTS_HINT = " — apply migration 20261009000018_session_results.sql"

    def upsert_session_result(self, row: dict[str, Any]) -> None:
        """A session's own pipeline result; re-processing replaces it."""
        try:
            self._table("pipeline_session_results").upsert(
                row, on_conflict="session_id").execute()
        except Exception as e:
            hint = self._SESSION_RESULTS_HINT if "pipeline_session" in str(e) else ""
            raise CloudError(f"could not upload the session's result: "
                             f"{_why(e)}{hint}") from e

    def delete_session_findings_except(self, session_id: str, keep: list[str]) -> None:
        """Retract the session findings a re-process no longer makes — never a
        flight's (scope 'flight')."""
        try:
            query = (self._table("pipeline_findings").delete()
                     .eq("session_id", session_id).eq("scope", "session"))
            if keep:
                query = query.not_.in_("id", keep)
            query.execute()
        except Exception as e:
            raise self._results_error("the session's findings", e) from e

    def request_backfill(self, flight_id: str, object_path: str) -> None:
        """Ask the server to fill any missing rows from the uploaded file.

        Best-effort: a failure is only logged, because the laptop finishes the
        upload itself. The function's code is not in this repository
        (docs/features/supabase/storage-and-backfill.md).
        """
        try:
            self._signed_in_client().functions.invoke(
                BACKFILL_FUNCTION,
                {"body": {"flight_id": flight_id, "object_path": object_path}},
            )
        except Exception as e:
            log.info("backfill request failed (%s); the laptop will finish the upload",
                     type(e).__name__)

    # ── playback: plans, traces, and reading flights back ────────────────

    def _playback_error(self, what: str, e: Exception) -> CloudError:
        text = str(e)
        if "row-level security" in text or "42501" in text:
            return CloudRefused(f"Supabase refused {what}: not this account's flight")
        hint = _PLAYBACK_HINT if "flight_plans" in text or "flight_traces" in text else ""
        return CloudError(f"could not upload {what}: {_why(e)}{hint}")

    def insert_flight_plan(self, row: dict[str, Any]) -> None:
        """A flight's plan as flown (sync/flight_playback.py). Append-only:
        a re-send is ignored, never an update."""
        try:
            self._table("flight_plans").upsert(
                row, on_conflict="flight_id", ignore_duplicates=True).execute()
        except Exception as e:
            raise self._playback_error("the plan as flown", e) from e

    def insert_flight_traces(self, rows: list[dict[str, Any]]) -> None:
        """A flight's control trace, a batch at a time; a re-sent batch changes nothing."""
        if not rows:
            return
        try:
            self._table("flight_traces").upsert(
                rows, on_conflict="flight_id,seq", ignore_duplicates=True).execute()
        except Exception as e:
            raise self._playback_error("the control trace", e) from e

    def _read_pages(self, table: str, flight_id: str, order: str, limit: int,
                    what: str) -> list[dict[str, Any]]:
        rows: list[dict[str, Any]] = []
        try:
            while len(rows) < limit:
                start = len(rows)
                end = min(start + PAGE, limit) - 1          # inclusive, as range() takes it
                response = (self._table(table).select("*").eq("flight_id", flight_id)
                            .order(order).range(start, end).execute())
                page = list(getattr(response, "data", None) or [])
                rows += page
                if len(page) < end - start + 1:
                    break                                   # a short page is the last
        except Exception as e:
            hint = _PLAYBACK_HINT if table in ("flight_plans", "flight_traces") else ""
            raise CloudError(f"could not read {what}: {_why(e)}{hint}") from e
        return rows

    def read_telemetry(self, flight_id: str, limit: int) -> list[dict[str, Any]]:
        """A flight's telemetry rows in order, at most `limit`."""
        return self._read_pages("telemetry", flight_id, "index", limit, "the flight's readings")

    def read_flight_traces(self, flight_id: str, limit: int) -> list[dict[str, Any]]:
        """A flight's control trace in order, flattened back to the trace CSV's
        columns (the extra ones were kept in `values`). [] before it is uploaded."""
        rows = self._read_pages("flight_traces", flight_id, "seq", limit, "the control trace")
        return [{**(row.get("values") or {}), **{k: v for k, v in row.items() if k != "values"}}
                for row in rows]

    def read_flight_plan(self, flight_id: str) -> dict[str, Any] | None:
        """The plan as flown, shaped like the file it came from; None if not uploaded."""
        try:
            response = (self._table("flight_plans").select("mission, room, moves")
                        .eq("flight_id", flight_id).limit(1).execute())
        except Exception as e:
            raise CloudError(f"could not read the plan as flown: {_why(e)}"
                             f"{_PLAYBACK_HINT}") from e
        rows = getattr(response, "data", None) or []
        return dict(rows[0]) if rows else None

    def list_flights(self, limit: int, mode: str | None = None) -> list[dict[str, Any]]:
        """Every signed-in person's flights, newest first (RLS: any signed-in
        user reads every flight), each with whether its plan is uploaded."""
        try:
            query = self._table("flights").select(f"{FLIGHT_COLUMNS}, flight_plans(flight_id)")
            if mode:
                query = query.eq("mode", mode)
            response = query.order("started_at", desc=True).limit(min(limit, PAGE)).execute()
        except Exception as e:
            # Before migration 20261011000019 the embed fails: list without it.
            try:
                query = self._table("flights").select(FLIGHT_COLUMNS)
                if mode:
                    query = query.eq("mode", mode)
                response = query.order("started_at", desc=True).limit(min(limit, PAGE)).execute()
            except Exception:
                raise CloudError(f"could not list the flights: {_why(e)}") from e
        out: list[dict[str, Any]] = []
        for row in getattr(response, "data", None) or []:
            plans = row.pop("flight_plans", None)
            row["has_plan"] = bool(plans)
            out.append(row)
        return out

    # ── missions queued on the web ───────────────────────────────────────
    # Nothing calls these three yet (docs/features/frontend/mission-planner.md).

    def queued_missions(self) -> list[dict[str, Any]]:
        try:
            response = (
                self._table("missions")
                .select("*")
                .eq("status", "queued")
                .order("created_at")
                .execute()
            )
            return list(getattr(response, "data", None) or [])
        except Exception as e:
            raise CloudError(f"could not read the mission queue: {_why(e)}") from e

    def claim_mission(self, mission_id: str, agent_id: str) -> dict[str, Any] | None:
        try:
            response = self._signed_in_client().rpc(
                "claim_mission", {"mission_id": mission_id, "agent_id": agent_id}
            ).execute()
        except Exception as e:
            raise CloudError(f"could not claim the mission: {_why(e)}") from e
        data = getattr(response, "data", None)
        if isinstance(data, list):
            data = data[0] if data else None
        return data or None

    def update_mission(self, mission_id: str, values: dict[str, Any]) -> None:
        try:
            self._table("missions").update(values).eq("id", mission_id).execute()
        except Exception as e:
            raise CloudError(f"could not update the mission: {_why(e)}") from e

    # ── gauge photo batches (migration 20261123000022) ───────────────────

    _GAUGE_HINT = " — apply migration 20261123000022_gauge_batches.sql"

    def _gauge_error(self, what: str, e: Exception) -> CloudError:
        hint = self._GAUGE_HINT if "gauge_" in str(e) else ""
        return CloudError(f"could not {what}: {_why(e)}{hint}")

    def gauge_requeue_stale(self, claimed_before: str) -> None:
        """Photos an agent claimed and never finished (it closed mid-read) go
        back to pending, so another run reads them."""
        try:
            (self._table("gauge_images")
             .update({"status": "pending", "claimed_at": None})
             .eq("status", "processing").lt("claimed_at", claimed_before).execute())
        except Exception as e:
            raise self._gauge_error("requeue stale gauge photos", e) from e

    def gauge_pending(self, limit: int) -> list[dict[str, Any]]:
        """The oldest photos waiting to be read, of batches that have been released."""
        try:
            response = (
                self._table("gauge_images")
                .select("id, batch_id, filename, original_path, gauge_batches!inner(status)")
                .eq("status", "pending")
                .in_("gauge_batches.status", ["queued", "processing"])
                .order("created_at").limit(limit).execute()
            )
        except Exception as e:
            raise self._gauge_error("read the gauge photo queue", e) from e
        rows = list(getattr(response, "data", None) or [])
        for row in rows:
            row.pop("gauge_batches", None)
        return rows

    def gauge_claim(self, image_id: str, claimed_at: str) -> bool:
        """Take one pending photo. Atomic: the update only matches while it is
        still pending, so two agents never read the same photo."""
        try:
            response = (self._table("gauge_images")
                        .update({"status": "processing", "claimed_at": claimed_at})
                        .eq("id", image_id).eq("status", "pending").execute())
        except Exception as e:
            raise self._gauge_error("claim a gauge photo", e) from e
        return bool(getattr(response, "data", None))

    def gauge_download(self, object_path: str) -> bytes:
        try:
            data = self._signed_in_client().storage.from_(GAUGE_BUCKET).download(object_path)
        except Exception as e:
            raise CloudError(f"could not download a gauge photo: {_why(e)}") from e
        return bytes(data)

    def gauge_upload(self, object_path: str, data: bytes, content_type: str) -> None:
        """The annotated picture; reading a batch again replaces it."""
        try:
            self._signed_in_client().storage.from_(GAUGE_BUCKET).upload(
                object_path, data, {"content-type": content_type, "upsert": "true"})
        except Exception as e:
            raise CloudError(f"could not upload the annotated photo: {_why(e)}") from e

    def gauge_save_image(self, image_id: str, values: dict[str, Any]) -> None:
        try:
            self._table("gauge_images").update(values).eq("id", image_id).execute()
        except Exception as e:
            raise self._gauge_error("save a gauge reading", e) from e

    def gauge_image_statuses(self, batch_id: str) -> list[str]:
        """The status of every photo in a batch (paged past PostgREST's cap)."""
        statuses: list[str] = []
        try:
            while True:
                page = (self._table("gauge_images").select("status").eq("batch_id", batch_id)
                        .order("created_at").order("id")
                        .range(len(statuses), len(statuses) + PAGE - 1).execute())
                rows = list(getattr(page, "data", None) or [])
                statuses += [str(r["status"]) for r in rows]
                if len(rows) < PAGE:
                    return statuses
        except Exception as e:
            raise self._gauge_error("count a gauge batch", e) from e

    def gauge_update_batch(self, batch_id: str, values: dict[str, Any]) -> None:
        try:
            self._table("gauge_batches").update(values).eq("id", batch_id).execute()
        except Exception as e:
            raise self._gauge_error("update a gauge batch", e) from e

    # ── the fault verdict (migration 20261201000024; flight_health.py) ───

    _HEALTH_HINT = " — apply migration 20261201000024_flight_health.sql"

    def _health_error(self, what: str, e: Exception) -> CloudError:
        hint = self._HEALTH_HINT if "flight_health" in str(e) else ""
        return CloudError(f"could not {what}: {_why(e)}{hint}")

    def health_inputs(self, flight_id: str) -> HealthInputs:
        """What the model reads about a flight: whether its result is up, its flight-scope
        findings, its photo batches, and the photos read so far."""
        try:
            result = (self._table("pipeline_results").select("flight_id, session_id")
                      .eq("flight_id", flight_id).limit(1).execute())
            found = list(getattr(result, "data", None) or [])
            findings = (self._table("pipeline_findings")
                        .select("signal, severity, sentence, delta, unit")
                        .eq("flight_id", flight_id).eq("scope", "flight").limit(1000).execute())
            batches = (self._table("gauge_batches").select("id, status")
                       .eq("flight_id", flight_id).execute())
            batch_rows = list(getattr(batches, "data", None) or [])
            photos: list[dict[str, Any]] = []
            if batch_rows:
                images = (self._table("gauge_images").select("*").eq("status", "done")
                          .in_("batch_id", [b["id"] for b in batch_rows])
                          .order("created_at").order("id").limit(1000).execute())
                photos = list(getattr(images, "data", None) or [])
        except Exception as e:
            raise self._health_error("read a flight's data for its fault verdict", e) from e
        return HealthInputs(
            has_result=bool(found),
            session_id=(str(found[0]["session_id"])
                        if found and found[0].get("session_id") else None),
            findings=list(getattr(findings, "data", None) or []),
            batches=batch_rows, photos=photos)

    def health_save(self, row: dict[str, Any]) -> None:
        """A flight's verdict; computing it again replaces it."""
        try:
            self._table("flight_health").upsert(row, on_conflict="flight_id").execute()
        except Exception as e:
            raise self._health_error("save a flight's fault verdict", e) from e

    def health_get(self, flight_id: str) -> dict[str, Any] | None:
        try:
            response = (self._table("flight_health").select("*")
                        .eq("flight_id", flight_id).limit(1).execute())
        except Exception as e:
            raise self._health_error("read a flight's fault verdict", e) from e
        rows = list(getattr(response, "data", None) or [])
        return rows[0] if rows else None

    # ── photo batches uploaded from Control (gauge_uploads.py) ───────────
    # Sent again after a lost connection, so each write IGNORES a row that is
    # already there: a retry must never move a released batch back to
    # 'uploading', nor reset a photo the worker has already read.

    def gauge_create_batch(self, row: dict[str, Any]) -> None:
        try:
            (self._table("gauge_batches")
             .upsert(row, on_conflict="id", ignore_duplicates=True).execute())
        except Exception as e:
            raise self._gauge_error("create a gauge batch", e) from e

    def gauge_upload_original(self, object_path: str, data: bytes, content_type: str) -> None:
        try:
            self._signed_in_client().storage.from_(GAUGE_BUCKET).upload(
                object_path, data, {"content-type": content_type, "upsert": "true"})
        except Exception as e:
            raise CloudError(f"could not upload a gauge photo: {_why(e)}") from e

    def gauge_add_image(self, row: dict[str, Any]) -> None:
        try:
            (self._table("gauge_images")
             .upsert(row, on_conflict="id", ignore_duplicates=True).execute())
        except Exception as e:
            raise self._gauge_error("record a gauge photo", e) from e

    def gauge_batch(self, batch_id: str) -> dict[str, Any] | None:
        try:
            response = (self._table("gauge_batches").select("*")
                        .eq("id", batch_id).limit(1).execute())
        except Exception as e:
            raise self._gauge_error("read a gauge batch", e) from e
        rows = list(getattr(response, "data", None) or [])
        return rows[0] if rows else None

    def gauge_images_of(self, batch_id: str) -> list[dict[str, Any]]:
        """Every photo in a batch with its readings (a batch from Control is
        at most gauge_uploads.MAX_PHOTOS, well under PostgREST's cap)."""
        try:
            response = (self._table("gauge_images").select("*").eq("batch_id", batch_id)
                        .order("created_at").order("id").execute())
        except Exception as e:
            raise self._gauge_error("read a gauge batch's photos", e) from e
        return list(getattr(response, "data", None) or [])
