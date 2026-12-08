# This file was created on 12/01/2026 with the assistance of Claude Code in VS Code
# (Claude Sonnet 5.5, Anthropic, 2026). Tests the fault model's trigger, store and routes.
# Modified on 12/05/2026 with the assistance of Claude Code in VS Code (Claude Opus 5.5,
# Anthropic, 2026): a verdict that cannot be saved is still returned.

"""The fault verdict runs by itself once a flight's data and photos are all in
Supabase (flight_health.py): on whichever arrives last, and never before.

A fake store plays Supabase; the gauge worker and the syncer are the real ones."""

from __future__ import annotations

import uuid
from pathlib import Path
from typing import Any

import pytest

from dronedeck import flight_health
from dronedeck.api import rest
from dronedeck.gauge_worker import GaugeWorker, Outcome
from dronedeck.pipeline import faultml
from dronedeck.pipeline.health import HEALTH_VERSION, HealthInputs
from dronedeck.sync.cloud import CloudError
from dronedeck.sync.outbox import Kind, Outbox
from dronedeck.sync.syncer import Syncer
from tests.test_api import auth, client  # noqa: F401 — the API fixture
from tests.test_gauge_worker import FakeStore
from tests.test_results_upload import ResultsCloud, finding, queue, write_result

FLIGHT = str(uuid.uuid4())
SESSION = str(uuid.uuid4())


def lights(left: bool | None, right: bool | None) -> dict[str, Any]:
    return {"lights": {"state": "on", "left": {"on": left}, "right": {"on": right}}}


def reader(data: bytes, filename: str) -> Outcome:
    """The photo's bytes say what it shows: b"ok", b"dark" (a light off) or b"danger"."""
    kind = data.decode()
    values: dict[str, Any] = {
        "kpa": 150.0, "state": "ok", "system_value": 20.0, "system_state": "ok",
        "detail": lights(True, True)}
    if kind == "dark":
        values["detail"] = lights(True, False)
    if kind == "danger":
        values.update(kpa=500.0, state="danger")
    return Outcome(values, b"\x89PNG")


class HealthStore(FakeStore):
    """FakeStore plus the flight's other tables, and the health calls."""

    def __init__(self) -> None:
        super().__init__()
        self.result_up = False
        self.findings: list[dict[str, Any]] = []
        self.health: dict[str, dict[str, Any]] = {}
        self.saves = 0

    def add_flight_batch(self, batch_id: str, photos: dict[str, bytes],
                         flight_id: str | None = FLIGHT, status: str = "queued") -> None:
        self.add_batch(batch_id, photos, status)
        self.batches[batch_id]["flight_id"] = flight_id

    def health_inputs(self, flight_id: str) -> HealthInputs:
        self._online()
        batches = [{"id": b["id"], "status": b["status"]} for b in self.batches.values()
                   if b.get("flight_id") == flight_id]
        ids = {b["id"] for b in batches}
        return HealthInputs(
            has_result=self.result_up, session_id=SESSION if self.result_up else None,
            findings=list(self.findings), batches=batches,
            photos=[i for i in self.images.values()
                    if i["batch_id"] in ids and i["status"] == "done"])

    def health_save(self, row: dict[str, Any]) -> None:
        self._online()
        self.saves += 1
        self.health[row["flight_id"]] = row

    def health_get(self, flight_id: str) -> dict[str, Any] | None:
        self._online()
        return self.health.get(flight_id)

    def gauge_batch(self, batch_id: str) -> dict[str, Any] | None:
        self._online()
        return self.batches.get(batch_id)


def worker(store: HealthStore, **kwargs: Any) -> GaugeWorker:
    return GaugeWorker(lambda: store, reader=reader,
                       on_batch_done=flight_health.refresh_for_batch, **kwargs)


# ── when it is ready ─────────────────────────────────────────────────────

def test_nothing_runs_until_the_flights_data_is_up():
    store = HealthStore()
    store.add_flight_batch("b1", {"a.png": b"ok"})
    worker(store).run_once()                              # photos read, but no result yet
    assert store.health == {} and store.saves == 0
    outcome = flight_health.compute(store, FLIGHT)
    assert outcome.status == "waiting"
    assert outcome.waiting_for == ["the flight's data to be processed and uploaded"]


def test_nothing_runs_without_photos():
    store = HealthStore()
    store.result_up = True
    outcome = flight_health.compute(store, FLIGHT)
    assert outcome.status == "waiting" and outcome.health is None
    assert outcome.waiting_for == ["photos of the flight to be uploaded"]


def test_it_waits_for_every_batch_of_the_flight():
    store = HealthStore()
    store.result_up = True
    store.add_flight_batch("b1", {"a.png": b"ok"})
    store.add_flight_batch("b2", {"c.png": b"ok"}, status="uploading")
    worker(store).run_once()                              # b1 read; b2 is still uploading
    assert store.health == {}
    store.batches["b2"]["status"] = "queued"
    worker(store).run_once()
    assert store.health[FLIGHT]["state"] == "ok" and store.health[FLIGHT]["photo_count"] == 2


def test_the_last_photo_batch_read_runs_the_model():
    store = HealthStore()
    store.result_up = True                                # the flight's data is already up
    store.add_flight_batch("b1", {"a.png": b"ok", "b.png": b"ok"})
    assert worker(store).run_once() == 2
    row = store.health[FLIGHT]
    assert row["state"] == "ok" and row["health_version"] == HEALTH_VERSION
    assert row["session_id"] == SESSION and row["photo_count"] == 2
    assert {e["source"] for e in row["evidence"]} == {
        "temperature", "pressure", "pressure_gauge", "system_gauge", "lights"}


def test_the_last_result_uploaded_runs_the_model(tmp_path: Path):
    """The photos came first; the flight's result arrives later and completes the picture."""
    store = HealthStore()
    store.add_flight_batch("b1", {"a.png": b"ok"})
    worker(store).run_once()
    assert store.health == {}
    store.result_up = True                                # the syncer has just sent it
    flight_health.refresh_for_flight(store, FLIGHT)
    assert store.health[FLIGHT]["state"] == "ok"


def test_the_syncer_runs_it_after_a_result_is_sent(tmp_path: Path):
    outbox = Outbox(tmp_path / "outbox")
    cloud = ResultsCloud()
    called: list[str] = []
    syncer = Syncer(outbox, lambda: cloud, sleep=lambda s: None,
                    on_result_sent=lambda c, fid: called.append(fid))
    write_result(tmp_path / "r", findings=[finding("a")])
    queue(outbox, tmp_path / "r")
    syncer._send_results(cloud)
    assert called == ["flight-1"] and "flight-1" in cloud.results


def test_a_failing_follow_up_never_stops_the_syncer(tmp_path: Path):
    outbox = Outbox(tmp_path / "outbox")
    cloud = ResultsCloud()

    def boom(c: Any, fid: str) -> None:
        raise RuntimeError("boom")

    syncer = Syncer(outbox, lambda: cloud, sleep=lambda s: None, on_result_sent=boom)
    write_result(tmp_path / "r", findings=[finding("a")])
    queue(outbox, tmp_path / "r")
    syncer._send_results(cloud)
    assert "flight-1" in cloud.results and outbox.count_pending(Kind.RESULTS) == 0


# ── what it says ─────────────────────────────────────────────────────────

def test_a_dark_light_in_the_photos_is_a_fault():
    store = HealthStore()
    store.result_up = True
    store.add_flight_batch("b1", {"a.png": b"ok", "b.png": b"dark"})
    worker(store).run_once()
    row = store.health[FLIGHT]
    assert row["state"] == "fault" and "right light is red" in row["reasons"][0]


def test_findings_of_the_flight_count():
    store = HealthStore()
    store.result_up = True
    store.findings = [{"signal": "temperature", "severity": "warning", "sentence": "warmer"}]
    store.add_flight_batch("b1", {"a.png": b"danger"})
    worker(store).run_once()
    row = store.health[FLIGHT]
    assert row["state"] == "fault"                         # temperature warning + gauge danger
    by_source = {e["source"]: e["level"] for e in row["evidence"]}
    assert by_source["temperature"] == "warning" and by_source["pressure_gauge"] == "critical"


def test_a_read_again_replaces_the_row():
    store = HealthStore()
    store.result_up = True
    store.add_flight_batch("b1", {"a.png": b"ok"})
    worker(store).run_once()
    first = store.health[FLIGHT]["computed_at"]
    flight_health.refresh_for_flight(store, FLIGHT)
    assert len(store.health) == 1 and store.saves == 2
    assert store.health[FLIGHT]["computed_at"] >= first


def test_forced_early_it_runs_on_what_is_there():
    store = HealthStore()
    outcome = flight_health.compute(store, FLIGHT, force=True)
    assert outcome.status == "computed" and outcome.health["state"] == "insufficient_data"
    assert store.health[FLIGHT]["photo_count"] == 0


# ── what it must not do ──────────────────────────────────────────────────

def test_a_batch_of_no_flight_has_no_verdict():
    store = HealthStore()
    store.result_up = True
    store.add_flight_batch("b1", {"a.png": b"ok"}, flight_id=None)
    assert worker(store).run_once() == 1
    assert store.health == {}


def test_a_failing_follow_up_never_stops_the_photos_being_read():
    store = HealthStore()
    store.add_flight_batch("b1", {"a.png": b"ok"})

    def boom(s: Any, batch_id: str) -> None:
        raise RuntimeError("boom")

    assert GaugeWorker(lambda: store, reader=reader, on_batch_done=boom).run_once() == 1
    assert store.images["b1-a.png"]["status"] == "done" and store.batches["b1"]["status"] == "done"


def test_an_unreachable_supabase_is_a_log_line_not_a_crash():
    store = HealthStore()
    store.result_up = True
    store.add_flight_batch("b1", {"a.png": b"ok"})
    worker(store).run_once()
    store.health.clear()
    store.offline = True
    flight_health.refresh_for_flight(store, FLIGHT)       # no exception
    flight_health.refresh_for_batch(store, "b1")
    with pytest.raises(CloudError):
        flight_health.compute(store, FLIGHT)
    assert store.health == {}


def test_a_verdict_that_cannot_be_saved_is_still_returned(monkeypatch):
    """flight_health missing (an unapplied migration): the report still gets the verdict."""
    store = HealthStore()
    store.result_up = True
    store.add_flight_batch("b1", {"a.png": b"ok"})
    store.batches["b1"]["status"] = "done"

    def refuse(row: dict[str, Any]) -> None:
        raise CloudError("apply migration 20261201000024")
    monkeypatch.setattr(store, "health_save", refuse)
    outcome = flight_health.compute(store, FLIGHT, force=True)
    assert outcome.status == "computed" and outcome.health is not None
    assert outcome.stored is False and "20261201000024" in (outcome.store_error or "")
    assert outcome.to_dict()["stored"] is False


# ── the routes a page uses ───────────────────────────────────────────────

def sign_in(api) -> None:
    assert api.post("/auth/sign-in", json={"email": "a@b.c", "password": "x"},
                    headers=auth(api)).status_code == 200


def test_the_health_routes_need_the_control_token(client):  # noqa: F811
    for method, path in [("get", f"/health/flights/{FLIGHT}"),
                         ("post", f"/health/flights/{FLIGHT}/run")]:
        assert getattr(client, method)(path).status_code == 401, path


def test_the_health_routes_need_someone_signed_in(client):  # noqa: F811
    response = client.get(f"/health/flights/{FLIGHT}", headers=auth(client))
    assert response.status_code == 409 and "Sign in" in response.json()["detail"]
    assert client.post(f"/health/flights/{FLIGHT}/run",
                       headers=auth(client)).status_code == 409


def test_run_waits_then_computes_and_read_returns_the_row(client, monkeypatch):  # noqa: F811
    sign_in(client)
    store = HealthStore()
    monkeypatch.setattr(rest, "_signed_in_cloud", lambda: store)
    assert client.get(f"/health/flights/{FLIGHT}", headers=auth(client)).json()["health"] is None

    waiting = client.post(f"/health/flights/{FLIGHT}/run", headers=auth(client)).json()
    assert waiting["status"] == "waiting" and waiting["health"] is None
    assert len(waiting["waiting_for"]) == 2

    store.result_up = True
    store.add_flight_batch("b1", {"a.png": b"dark"})
    worker(store).run_once()                                  # computed by the hook already
    read = client.get(f"/health/flights/{FLIGHT}", headers=auth(client)).json()
    assert read["health"]["state"] == "fault"

    again = client.post(f"/health/flights/{FLIGHT}/run", headers=auth(client)).json()
    assert again["status"] == "computed" and again["health"]["state"] == "fault"


def test_run_can_be_forced_early(client, monkeypatch):  # noqa: F811
    sign_in(client)
    monkeypatch.setattr(rest, "_signed_in_cloud", lambda: HealthStore())
    forced = client.post(f"/health/flights/{FLIGHT}/run", params={"force": "true"},
                         headers=auth(client)).json()
    assert forced["status"] == "computed" and forced["health"]["state"] == "insufficient_data"


def test_an_unreachable_supabase_is_a_503(client, monkeypatch):  # noqa: F811
    sign_in(client)
    store = HealthStore()
    store.offline = True
    monkeypatch.setattr(rest, "_signed_in_cloud", lambda: store)
    for call in (lambda: client.get(f"/health/flights/{FLIGHT}", headers=auth(client)),
                 lambda: client.post(f"/health/flights/{FLIGHT}/run", headers=auth(client))):
        response = call()
        assert response.status_code == 503
        assert "Supabase could not be reached" in response.json()["detail"]


# ── the real client's queries, against a fake Supabase ───────────────────

class FakeQuery:
    """Records the chain a SupabaseCloud call makes and answers with canned rows."""

    def __init__(self, tables: dict[str, list[dict[str, Any]]], name: str,
                 log: list[tuple[str, str, tuple]]) -> None:
        self.tables, self.name, self.log = tables, name, log
        self.rows = list(tables.get(name, []))

    def _note(self, op: str, *args: Any) -> FakeQuery:
        self.log.append((self.name, op, args))
        return self

    def select(self, *a: Any) -> FakeQuery:
        return self._note("select", *a)

    def eq(self, col: str, value: Any) -> FakeQuery:
        self.rows = [r for r in self.rows if r.get(col) == value]
        return self._note("eq", col, value)

    def in_(self, col: str, values: list[Any]) -> FakeQuery:
        self.rows = [r for r in self.rows if r.get(col) in values]
        return self._note("in_", col, values)

    def order(self, *a: Any) -> FakeQuery:
        return self._note("order", *a)

    def limit(self, *a: Any) -> FakeQuery:
        return self._note("limit", *a)

    def upsert(self, row: dict[str, Any], on_conflict: str = "") -> FakeQuery:
        self.tables.setdefault(self.name, []).append(row)
        return self._note("upsert", row, on_conflict)

    def execute(self) -> Any:
        return type("R", (), {"data": self.rows})()


def fake_cloud(tables: dict[str, list[dict[str, Any]]]):
    from dronedeck.sync.cloud import SupabaseCloud
    cloud = SupabaseCloud("https://x.supabase.co", "anon")
    log: list[tuple[str, str, tuple]] = []
    cloud._table = lambda name: FakeQuery(tables, name, log)       # type: ignore[method-assign]
    return cloud, log


def test_the_real_client_reads_a_flights_inputs():
    tables = {
        "pipeline_results": [{"flight_id": FLIGHT, "session_id": SESSION}],
        "pipeline_findings": [
            {"flight_id": FLIGHT, "scope": "flight", "signal": "pressure",
             "severity": "warning", "sentence": "s"},
            {"flight_id": FLIGHT, "scope": "session", "signal": "temperature",
             "severity": "critical", "sentence": "ground"}],
        "gauge_batches": [{"id": "b1", "flight_id": FLIGHT, "status": "done"},
                          {"id": "b9", "flight_id": "other", "status": "done"}],
        "gauge_images": [{"id": "i1", "batch_id": "b1", "status": "done"},
                         {"id": "i2", "batch_id": "b1", "status": "failed"},
                         {"id": "i3", "batch_id": "b9", "status": "done"}],
    }
    cloud, _ = fake_cloud(tables)
    inputs = cloud.health_inputs(FLIGHT)
    assert inputs.has_result and inputs.session_id == SESSION
    # the flight's findings, not the ground's; the read photos of its batches only
    assert [f["signal"] for f in inputs.findings] == ["pressure"]
    assert [b["id"] for b in inputs.batches] == ["b1"]
    assert [p["id"] for p in inputs.photos] == ["i1"]


def test_the_real_client_with_no_result_and_no_batches():
    cloud, _ = fake_cloud({})
    inputs = cloud.health_inputs(FLIGHT)
    assert not inputs.has_result and inputs.batches == [] and inputs.photos == []
    assert flight_health.waiting_for(inputs)


def test_the_real_client_saves_and_reads_a_verdict():
    tables: dict[str, list[dict[str, Any]]] = {}
    cloud, log = fake_cloud(tables)
    cloud.health_save({"flight_id": FLIGHT, "state": "ok"})
    assert ("flight_health", "upsert", ({"flight_id": FLIGHT, "state": "ok"}, "flight_id")) in log
    assert cloud.health_get(FLIGHT) == {"flight_id": FLIGHT, "state": "ok"}
    assert cloud.health_get("nope") is None


def test_an_unapplied_migration_says_which_one_to_apply():
    cloud, _ = fake_cloud({})

    def broken(name: str) -> Any:
        raise RuntimeError('relation "public.flight_health" does not exist')

    cloud._table = broken                                              # type: ignore[method-assign]
    with pytest.raises(CloudError, match="20261201000024_flight_health.sql"):
        cloud.health_save({"flight_id": FLIGHT})


# ── the learned model beside the rules ───────────────────────────────────

ML_COLUMNS = ("ml_probability", "ml_state", "ml_model", "ml_trained_on", "ml_features")


def test_both_run_together_and_both_are_stored():
    store = HealthStore()
    store.result_up = True
    store.add_flight_batch("b1", {"a.png": b"dark"})
    worker(store).run_once()
    row = store.health[FLIGHT]
    assert row["state"] == "fault"                                  # the rules
    assert row["ml_state"] in ("faulty", "healthy") and 0 <= row["ml_probability"] <= 1
    assert row["ml_model"].startswith("fault-ml@") and row["ml_trained_on"] == "synthetic"
    assert row["ml_features"]["lights_off"] == 1.0
    assert set(ML_COLUMNS) <= set(row)


def test_the_learned_model_never_changes_the_rules_verdict(monkeypatch):
    """Whatever the model says, `state` is the rules'."""
    store = HealthStore()
    store.result_up = True
    store.add_flight_batch("b1", {"a.png": b"ok"})
    lie = faultml.MlVerdict(0.99, "faulty", "fault-ml@x", "synthetic", {})
    monkeypatch.setattr(faultml, "predict", lambda *a, **k: lie)
    worker(store).run_once()
    assert store.health[FLIGHT]["state"] == "ok"
    assert store.health[FLIGHT]["ml_state"] == "faulty"


@pytest.mark.parametrize("how", ["raises", "none"])
def test_without_the_learned_model_the_rules_still_run(monkeypatch, how):
    store = HealthStore()
    store.result_up = True
    store.add_flight_batch("b1", {"a.png": b"dark"})

    def boom(*a, **k):
        raise RuntimeError("model broke")

    monkeypatch.setattr(faultml, "predict", boom if how == "raises" else lambda *a, **k: None)
    worker(store).run_once()
    row = store.health[FLIGHT]
    assert row["state"] == "fault"
    assert all(row[c] is None for c in ML_COLUMNS)


def test_findings_deltas_reach_the_model_through_the_store():
    store = HealthStore()
    store.result_up = True
    store.findings = [{"signal": "temperature", "severity": "warning", "sentence": "w",
                       "delta": 9.0, "unit": "F"}]
    store.add_flight_batch("b1", {"a.png": b"ok"})
    worker(store).run_once()
    assert store.health[FLIGHT]["ml_features"]["temp_dev_c"] == pytest.approx(5.0)
