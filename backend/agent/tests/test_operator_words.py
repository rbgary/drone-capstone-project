# This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). New: why Supabase failed, in one of five plain reasons
# for the screen (cloud.operator_words) — never a class name or a code (redesign v3).

"""cloud.operator_words: the screen's reason; cloud._why stays the log's."""

from __future__ import annotations

import pytest

from dronedeck.sync.cloud import CloudError, CloudRefused, StorageError, _why, operator_words


class APIError(Exception):                 # postgrest's, by shape: a `code`
    def __init__(self, code: str) -> None:
        super().__init__("raw provider text that may echo what was sent")
        self.code = code


class ConnectError(Exception):             # httpx's, by name
    pass


def raised(outer: CloudError, cause: BaseException | None) -> CloudError:
    try:
        raise outer from cause
    except CloudError as e:
        return e


@pytest.mark.parametrize(("error", "shown"), [
    (raised(CloudError("could not save the flight record: APIError 42501"), APIError("42501")),
     "Supabase refused this — ask the project owner"),
    (raised(CloudRefused("plan refused"), None),
     "Supabase refused this — ask the project owner"),
    (raised(CloudError("could not save the session record: APIError 401"), APIError("401")),
     "Your sign-in has expired — sign out and in again"),
    (raised(CloudError("could not renew the sign-in; if this persists, sign out and in again"),
            APIError("400")),
     "Your sign-in has expired — sign out and in again"),
    (raised(CloudError("could not list the flights: ConnectError"), ConnectError("unreachable")),
     "No connection to Supabase — check this computer's internet"),
    (raised(CloudError("could not upload telemetry: OSError"), OSError("no route to host")),
     "No connection to Supabase — check this computer's internet"),
    (raised(StorageError("could not upload a frame", full=True), None),
     "Supabase's storage is full — ask the project owner"),
    (raised(CloudError("offline"), None), "Supabase could not be reached"),
])
def test_each_failure_reads_as_one_plain_reason(error, shown):
    assert operator_words(error) == shown


def test_a_renewal_lost_to_the_network_is_a_network_problem_not_a_sign_in():
    renewal = raised(CloudError("could not renew the sign-in; if this persists, sign out and in "
                                "again"), ConnectError("Wi-Fi still waking"))
    assert operator_words(renewal) == "No connection to Supabase — check this computer's internet"


def test_no_reason_carries_a_class_name_or_a_code_but_the_log_does():
    e = raised(CloudError("could not save the flight record: APIError 42501"), APIError("42501"))
    shown = operator_words(e)
    assert "APIError" not in shown and "42501" not in shown
    assert _why(APIError("42501")) == "APIError 42501"          # the 2026-11-29 log detail kept
