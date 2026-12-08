# This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). A batch's last_error and cloud_error are asserted as plain
# words.

# This file was created on 11/24/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). It tests the gauge photos uploaded on Control:
# saved on this laptop first, sent to Supabase in order and resumed, read, and the API.

"""Gauge photos uploaded on Control (gauge_uploads.py, the /gauge routes).

The worker's fake store (test_gauge_worker.FakeStore) plays Supabase, extended
with the calls an upload makes; its rows ignore a duplicate, as the real
upserts do.
"""

from __future__ import annotations

import json
import uuid
from typing import Any

import pytest

from dronedeck.api import rest
from dronedeck.gauge_uploads import MAX_BYTES, GaugeUploads, UploadError, original_path
from dronedeck.gauge_worker import GaugeWorker
from dronedeck.sync.cloud import CloudError
from tests.test_api import auth, client  # noqa: F401 — the API fixture
from tests.test_gauge_worker import FakeStore, fake_reader

SESSION = str(uuid.uuid4())
FLIGHT = str(uuid.uuid4())


class UploadFakeStore(FakeStore):
    def __init__(self) -> None:
        super().__init__()
        self.calls: list[str] = []
        #: Go offline after this many successful upload calls (None: never).
        self.fail_after: int | None = None

    def _count(self, what: str) -> None:
        self._online()
        if self.fail_after is not None and len(self.calls) >= self.fail_after:
            raise CloudError("offline")
        self.calls.append(what)

    def gauge_create_batch(self, row: dict[str, Any]) -> None:
        self._count("batch")
        self.batches.setdefault(row["id"], {**row, "image_count": 0,
                                            "done_count": 0, "failed_count": 0})

    def gauge_upload_original(self, object_path: str, data: bytes, content_type: str) -> None:
        self._count(f"upload {object_path}")
        self.objects[object_path] = data

    def gauge_add_image(self, row: dict[str, Any]) -> None:
        self._count(f"image {row['id']}")
        self.images.setdefault(row["id"], {**row, "status": "pending"})

    def gauge_update_batch(self, batch_id: str, values: dict[str, Any]) -> None:
        if values.get("status") == "queued":
            self._count("release")
        super().gauge_update_batch(batch_id, values)

    def gauge_batch(self, batch_id: str) -> dict[str, Any] | None:
        self._online()
        return self.batches.get(batch_id)

    def gauge_images_of(self, batch_id: str) -> list[dict[str, Any]]:
        self._online()
        return [dict(i) for i in self.images.values() if i["batch_id"] == batch_id]


@pytest.fixture
def uploads(tmp_path) -> GaugeUploads:
    return GaugeUploads(tmp_path / "gauge")


def saved_batch(uploads: GaugeUploads, photos: dict[str, bytes]) -> dict[str, Any]:
    batch = uploads.create(name="Mission A", session_id=SESSION, flight_id=FLIGHT)
    for name, data in photos.items():
        uploads.add_photo(batch["id"], name, data)
    return uploads.release(batch["id"])


# ── on this laptop ───────────────────────────────────────────────────────


def test_photos_are_saved_on_this_laptop_before_anything_is_sent(uploads, tmp_path):
    batch = saved_batch(uploads, {"IMG_0001.HEIC": b"heic-bytes", "gauge.jpg": b"jpg"})
    assert batch["state"] == "saved" and batch["session_id"] == SESSION
    first = batch["photos"][0]
    assert first["ext"] == ".heic" and first["sent"] is False
    on_disk = tmp_path / "gauge" / batch["id"] / "original" / f"{first['id']}.heic"
    assert on_disk.read_bytes() == b"heic-bytes"
    record = json.loads((tmp_path / "gauge" / batch["id"] / "batch.json").read_text())
    assert record["state"] == "saved"


@pytest.mark.parametrize(("name", "data", "words"), [
    ("notes.txt", b"x", "is not a photo"),
    ("empty.jpg", b"", "is empty"),
    ("huge.jpg", b"x" * (MAX_BYTES + 1), "larger than 25 MB"),
])
def test_a_file_that_is_not_a_usable_photo_is_refused_in_words(uploads, name, data, words):
    batch = uploads.create(name=None, session_id=None, flight_id=None)
    with pytest.raises(UploadError, match=words):
        uploads.add_photo(batch["id"], name, data)


def test_a_released_batch_takes_no_more_photos(uploads):
    batch = saved_batch(uploads, {"a.jpg": b"1"})
    with pytest.raises(UploadError, match="already been submitted"):
        uploads.add_photo(batch["id"], "b.jpg", b"2")


def test_a_batch_with_no_photos_cannot_be_released(uploads):
    batch = uploads.create(name=None, session_id=None, flight_id=None)
    with pytest.raises(UploadError, match="at least one photo"):
        uploads.release(batch["id"])


@pytest.mark.parametrize("bad", ["../etc", "not-a-uuid", str(uuid.uuid4()).upper()])
def test_an_id_that_is_not_a_batch_never_reaches_the_disk(uploads, bad):
    with pytest.raises(UploadError):
        uploads.get(bad)


def test_ids_that_are_not_uuids_are_not_sent_as_links(uploads):
    batch = uploads.create(name="x", session_id="local-session", flight_id=None)
    assert batch["session_id"] is None and batch["flight_id"] is None


def test_batches_are_listed_per_flight_and_an_abandoned_one_is_left_out(uploads):
    kept = saved_batch(uploads, {"a.jpg": b"1"})
    uploads.create(name="abandoned", session_id=SESSION, flight_id=FLIGHT)
    other = uploads.create(name="other", session_id=None, flight_id=str(uuid.uuid4()))
    uploads.add_photo(other["id"], "b.jpg", b"2")
    uploads.release(other["id"])
    assert [b["id"] for b in uploads.batches(flight_id=FLIGHT)] == [kept["id"]]


# ── to Supabase ──────────────────────────────────────────────────────────


def test_a_batch_is_sent_in_the_webs_order_and_released_last(uploads):
    batch = saved_batch(uploads, {"a.jpg": b"1", "b.png": b"2"})
    store = UploadFakeStore()
    assert uploads.push(store) == 1
    a, b = batch["photos"]
    assert store.calls == [
        "batch",
        f"upload {original_path(batch['id'], a['id'], '.jpg')}", f"image {a['id']}",
        f"upload {original_path(batch['id'], b['id'], '.png')}", f"image {b['id']}",
        "release",
    ]
    row = store.batches[batch["id"]]
    assert (row["status"], row["image_count"]) == ("queued", 2)
    assert (row["session_id"], row["flight_id"]) == (SESSION, FLIGHT)
    sent = uploads.get(batch["id"])
    assert sent is not None and sent["state"] == "sent" and sent["last_error"] is None


def test_a_lost_connection_keeps_the_batch_and_the_next_pass_resumes_it(uploads):
    batch = saved_batch(uploads, {"a.jpg": b"1", "b.jpg": b"2"})
    store = UploadFakeStore()
    store.fail_after = 3                          # batch, upload a, image a — then offline
    assert uploads.push(store) == 0
    kept = uploads.get(batch["id"])
    # Plain words for the operator; the cloud error's own text goes to the log.
    assert kept is not None and kept["state"] == "saved"
    assert kept["last_error"] == "Supabase could not be reached"
    assert [p["sent"] for p in kept["photos"]] == [True, False]
    assert store.batches[batch["id"]]["status"] == "uploading"    # not released half-sent

    store.fail_after, store.calls = None, []
    assert uploads.push(store) == 1
    b = batch["photos"][1]
    assert store.calls == ["batch", f"upload {original_path(batch['id'], b['id'], '.jpg')}",
                           f"image {b['id']}", "release"]
    assert store.batches[batch["id"]]["status"] == "queued"


def test_signed_out_sends_nothing_and_keeps_the_batch(uploads):
    batch = saved_batch(uploads, {"a.jpg": b"1"})
    assert uploads.push(None) == 0
    kept = uploads.get(batch["id"])
    assert kept is not None and kept["state"] == "saved"


def test_the_worker_sends_waiting_batches_then_reads_them_in_the_same_pass(uploads):
    batch = saved_batch(uploads, {"a.jpg": b"150", "b.jpg": b"450"})
    store = UploadFakeStore()
    worker = GaugeWorker(lambda: store, reader=fake_reader,
                         before_pass=lambda: uploads.push(store))
    assert worker.run_once() == 2
    row = store.batches[batch["id"]]
    assert (row["status"], row["done_count"]) == ("done", 2)
    states = sorted(i["state"] for i in store.images.values())
    assert states == ["danger", "ok"]


def test_a_sending_bug_never_stops_the_worker_reading(uploads):
    store = UploadFakeStore()
    store.add_batch("web", {"a.png": b"150"})

    def broken() -> None:
        raise RuntimeError("bug")

    worker = GaugeWorker(lambda: store, reader=fake_reader, before_pass=broken)
    assert worker.run_once() == 1


def test_offline_while_recording_a_failed_photo_releases_it():
    store = UploadFakeStore()
    store.add_batch("b1", {"a.png": b"broken"})
    original = store.gauge_save_image

    def offline_on_failure(image_id: str, values: dict[str, Any]) -> None:
        if values.get("status") == "failed":
            raise CloudError("offline")
        original(image_id, values)

    store.gauge_save_image = offline_on_failure   # type: ignore[method-assign]
    GaugeWorker(lambda: store, reader=fake_reader).run_once()
    assert store.images["b1-a.png"]["status"] == "pending"


# ── the API ──────────────────────────────────────────────────────────────


@pytest.fixture
def api(client, tmp_path, monkeypatch):  # noqa: F811 — the imported fixture
    monkeypatch.setattr(rest.agent, "gauge_uploads", GaugeUploads(tmp_path / "gauge"))
    triggered: list[bool] = []
    monkeypatch.setattr(rest.agent.gauge, "trigger", lambda: triggered.append(True))
    client.triggered = triggered                    # type: ignore[attr-defined]
    return client


def sign_in(api) -> None:
    assert api.post("/auth/sign-in", json={"email": "a@b.c", "password": "x"},
                    headers=auth(api)).status_code == 200


def test_every_gauge_route_needs_the_control_token(api):
    batch = str(uuid.uuid4())
    for method, path in [("post", "/gauge/batches"), ("get", "/gauge/batches"),
                         ("get", f"/gauge/batches/{batch}"),
                         ("post", f"/gauge/batches/{batch}/release")]:
        assert getattr(api, method)(path).status_code == 401, path


def test_an_upload_needs_someone_signed_in(api):
    response = api.post("/gauge/batches", json={}, headers=auth(api))
    assert response.status_code == 409 and "Sign in" in response.json()["detail"]


def test_upload_release_and_read_back_through_the_api(api, monkeypatch):
    sign_in(api)
    created = api.post("/gauge/batches", headers=auth(api), json={
        "name": "Mission A", "session_id": SESSION, "flight_id": FLIGHT}).json()
    assert created["state"] == "collecting" and created["cloud"] == "not_sent"
    bid = created["id"]
    added = api.post(f"/gauge/batches/{bid}/photos", params={"filename": "IMG_1.HEIC"},
                     content=b"150", headers=auth(api))
    assert added.status_code == 200 and added.json()["filename"] == "IMG_1.HEIC"
    refused = api.post(f"/gauge/batches/{bid}/photos", params={"filename": "a.txt"},
                       content=b"x", headers=auth(api))
    assert refused.status_code == 400 and "HEIC, JPG or PNG" in refused.json()["detail"]

    released = api.post(f"/gauge/batches/{bid}/release", headers=auth(api)).json()
    assert released["state"] == "saved" and api.triggered == [True]   # type: ignore[attr-defined]

    store = UploadFakeStore()
    monkeypatch.setattr(rest, "_signed_in_cloud", lambda: store)
    GaugeWorker(lambda: store, reader=fake_reader,
                before_pass=lambda: rest.agent.gauge_uploads.push(store)).run_once()

    view = api.get(f"/gauge/batches/{bid}", headers=auth(api)).json()
    assert (view["cloud"], view["status"], view["done_count"], view["image_count"]) == (
        "ok", "done", 1, 1)
    photo = view["photos"][0]
    assert (photo["status"], photo["kpa"], photo["state"], photo["annotated"]) == (
        "done", 150.0, "ok", True)
    listed = api.get("/gauge/batches", params={"flight_id": FLIGHT}, headers=auth(api)).json()
    assert [b["id"] for b in listed["batches"]] == [bid]

    picture = api.get(f"/gauge/batches/{bid}/photos/{photo['id']}/annotated", headers=auth(api))
    assert picture.status_code == 200 and picture.headers["content-type"] == "image/png"
    store.offline = True                            # cached: served without Supabase
    again = api.get(f"/gauge/batches/{bid}/photos/{photo['id']}/annotated", headers=auth(api))
    assert again.status_code == 200 and again.content == picture.content


def test_a_sent_batch_says_when_supabase_cannot_be_reached(api, monkeypatch):
    sign_in(api)
    bid = api.post("/gauge/batches", headers=auth(api), json={}).json()["id"]
    api.post(f"/gauge/batches/{bid}/photos", params={"filename": "a.jpg"},
             content=b"1", headers=auth(api))
    api.post(f"/gauge/batches/{bid}/release", headers=auth(api))
    store = UploadFakeStore()
    rest.agent.gauge_uploads.push(store)
    store.offline = True
    monkeypatch.setattr(rest, "_signed_in_cloud", lambda: store)
    view = api.get(f"/gauge/batches/{bid}", headers=auth(api)).json()
    assert view["state"] == "sent" and view["cloud"] == "error"
    assert view["cloud_error"] == "Supabase could not be reached"


def test_an_unknown_or_malformed_batch_is_refused(api):
    assert api.get(f"/gauge/batches/{uuid.uuid4()}", headers=auth(api)).status_code == 404
    assert api.get("/gauge/batches/not-a-batch", headers=auth(api)).status_code == 400
