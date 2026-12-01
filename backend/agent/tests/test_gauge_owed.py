# This file was created on 11/29/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). It tests that every mission or Manual flight that
# lands owes its gauge photos until submitted or declined, and the sign-in renewal.

"""Gauge photos owed by landed flights (gauge_uploads.py, GET /gauge/owed),
and the sign-in renewed before every Supabase call (cloud.py).

A Hover test owes no photos; a mission and a Manual flight do, until a batch
for that flight is submitted or the operator declines with a reason.
"""

from __future__ import annotations

import uuid
from types import SimpleNamespace

import pytest

from dronedeck.api import rest
from dronedeck.gauge_uploads import GaugeUploads, UploadError, photos_owed
from dronedeck.session import Mode
from dronedeck.sync.cloud import CloudError, Operator, SupabaseCloud
from dronedeck.sync.outbox import Kind
from tests.test_api import auth, client  # noqa: F401 — the API fixture
from tests.test_processing import fly_manual_and_land, rig  # noqa: F401 — the session rig
from tests.test_session import start_and_confirm


@pytest.fixture
def uploads(tmp_path) -> GaugeUploads:
    return GaugeUploads(tmp_path / "gauge")


def landed(uploads: GaugeUploads, at: str = "2026-11-29T21:01:08+00:00") -> str:
    flight = str(uuid.uuid4())
    uploads.expect(flight_id=flight, label="Mission: Pump room", session_id=None, landed_at=at)
    return flight


@pytest.mark.parametrize(("program", "owed"), [
    (None, True),                                   # a Manual flight
    ("mission:3a637f34@r4", True),
    ("hover-test", False),                          # a test inspects nothing
])
def test_missions_and_manual_flights_owe_photos_and_a_hover_test_does_not(program, owed):
    assert photos_owed(program) is owed


def test_a_landed_flight_is_owed_until_a_batch_for_it_is_submitted(uploads):
    flight = landed(uploads)
    assert [o["flight_id"] for o in uploads.owed()] == [flight]
    batch = uploads.create(name="x", session_id=None, flight_id=flight)
    uploads.add_photo(batch["id"], "a.jpg", b"1")
    assert uploads.owed() != []                      # still collecting: not submitted yet
    uploads.release(batch["id"])
    assert uploads.owed() == []


def test_declining_needs_a_reason_and_ends_the_ask(uploads):
    flight = landed(uploads)
    with pytest.raises(UploadError, match="Say why"):
        uploads.decline(flight, reason="  ", by="ada@example.com")
    record = uploads.decline(flight, reason="Gauge room locked today", by="ada@example.com")
    assert record["declined"]["reason"] == "Gauge room locked today"
    assert uploads.owed() == []


def test_owed_flights_come_oldest_first(uploads):
    late = landed(uploads, "2026-11-29T22:00:00+00:00")
    early = landed(uploads, "2026-11-29T20:00:00+00:00")
    assert [o["flight_id"] for o in uploads.owed()] == [early, late]


def test_a_flight_id_that_is_not_a_uuid_never_reaches_the_disk(uploads):
    with pytest.raises(UploadError):
        uploads.decline("../../etc", reason="because", by="x")


# ── the landing tells the agent ─────────────────────────────────────────


def test_a_manual_flight_that_lands_is_reported_with_no_program(rig):  # noqa: F811
    told: list[dict] = []
    rig.session.on_flight_landed = told.append
    start_and_confirm(rig, Mode.MANUAL)
    flight_id = fly_manual_and_land(rig)
    assert len(told) == 1
    assert told[0]["flight_id"] == flight_id and told[0]["program"] is None
    assert told[0]["session_id"] == rig.session.snapshot().session_id


def test_a_broken_listener_never_stops_the_landing_being_recorded(rig):  # noqa: F811
    def broken(_flight: dict) -> None:
        raise RuntimeError("bug")

    rig.session.on_flight_landed = broken
    start_and_confirm(rig, Mode.MANUAL)
    flight_id = fly_manual_and_land(rig)
    assert rig.session.snapshot().processing["last_flight_id"] == flight_id


def test_the_agent_records_owed_photos_for_a_mission_and_not_a_hover_test(tmp_path, monkeypatch):
    monkeypatch.setattr(rest.agent, "gauge_uploads", GaugeUploads(tmp_path / "gauge"))
    mission, hover = str(uuid.uuid4()), str(uuid.uuid4())
    base = {"session_id": None, "landed_at": "2026-11-29T21:01:08+00:00"}
    rest.agent.flight_landed({**base, "flight_id": mission, "program": "mission:m1@r4",
                              "mission_name": "Pump room"})
    rest.agent.flight_landed({**base, "flight_id": hover, "program": "hover-test",
                              "mission_name": None})
    owed = rest.agent.gauge_uploads.owed()
    assert [(o["flight_id"], o["label"]) for o in owed] == [(mission, "Mission: Pump room")]


# ── the API ─────────────────────────────────────────────────────────────


@pytest.fixture
def api(client, tmp_path, monkeypatch):  # noqa: F811 — the imported fixture
    monkeypatch.setattr(rest.agent, "gauge_uploads", GaugeUploads(tmp_path / "gauge"))
    monkeypatch.setattr(rest.agent.gauge, "trigger", lambda: None)
    return client


def test_owed_photos_are_listed_and_a_decline_is_audited(api):
    assert api.post("/auth/sign-in", json={"email": "a@b.c", "password": "x"},
                    headers=auth(api)).status_code == 200
    flight = landed(rest.agent.gauge_uploads)
    owed = api.get("/gauge/owed", headers=auth(api)).json()["owed"]
    assert [o["flight_id"] for o in owed] == [flight]

    refused = api.post(f"/gauge/owed/{flight}/decline", json={"reason": "no"}, headers=auth(api))
    assert refused.status_code == 400 and "Say why" in refused.json()["detail"]

    done = api.post(f"/gauge/owed/{flight}/decline",
                    json={"reason": "Gauge room locked today"}, headers=auth(api))
    assert done.status_code == 200 and done.json()["owed"] == []
    events = [e for e in (r.payload for r in rest.agent.session._outbox.pending(Kind.AUDIT))
              if e["action"] == "gauge_photos_declined"]
    assert len(events) == 1 and events[0]["flight_id"] == flight
    assert events[0]["detail"]["reason"] == "Gauge room locked today"


def test_declining_needs_someone_signed_in(api):
    flight = landed(rest.agent.gauge_uploads)
    response = api.post(f"/gauge/owed/{flight}/decline", json={"reason": "a reason"},
                        headers=auth(api))
    assert response.status_code == 409


def test_the_owed_routes_need_the_control_token(api):
    assert api.get("/gauge/owed").status_code == 401
    assert api.post(f"/gauge/owed/{uuid.uuid4()}/decline", json={"reason": "x"}).status_code == 401


# ── the sign-in is renewed before every call ────────────────────────────


class RenewingAuth:
    def __init__(self, fail: Exception | None = None) -> None:
        self.renewals = 0
        self.fail = fail

    def get_session(self):
        self.renewals += 1
        if self.fail:
            raise self.fail
        return SimpleNamespace(access_token="fresh", refresh_token="r")


class Table:
    def upsert(self, *_args, **_kwargs):
        return self

    def execute(self):
        return SimpleNamespace(data=[])


def cloud_with(auth_: RenewingAuth, signed_in: bool = True) -> SupabaseCloud:
    fake = SimpleNamespace(auth=auth_, table=lambda _name: Table())
    cloud = SupabaseCloud("https://x.supabase.co", "key", client=fake)
    if signed_in:
        cloud.operator = Operator("user-1", "ada@example.com", "Ada", "operator")
    return cloud


def test_every_write_renews_the_sign_in_first():
    renewing = RenewingAuth()
    cloud = cloud_with(renewing)
    cloud.upsert_session({"id": "s1"})
    cloud.upsert_flight({"id": "f1"})
    assert renewing.renewals == 2


def test_a_renewal_that_fails_is_a_cloud_error_in_words_and_retried_next_time():
    renewing = RenewingAuth(fail=RuntimeError("network down"))
    cloud = cloud_with(renewing)
    with pytest.raises(CloudError, match="could not renew the sign-in"):
        cloud.upsert_session({"id": "s1"})
    renewing.fail = None
    cloud.upsert_session({"id": "s1"})                   # the next pass recovers by itself


def test_signed_out_nothing_is_renewed():
    renewing = RenewingAuth()
    cloud_with(renewing, signed_in=False).upsert_session({"id": "s1"})
    assert renewing.renewals == 0
