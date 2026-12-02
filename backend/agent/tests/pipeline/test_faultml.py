# This file was created on 12/02/2026 with the assistance of Claude Code in VS Code
# (Claude Sonnet 5.5, Anthropic, 2026). Tests the learned fault model and its use.

"""The learned fault model (pipeline/faultml.py), run with numpy alone.

scikit-learn is NOT installed in the agent: the model's trees are exported as arrays,
and the golden cases stored in the model file are scikit-learn's own probabilities."""

from __future__ import annotations

import hashlib
import json
import subprocess
import sys

import pytest

from dronedeck.pipeline import faultml
from dronedeck.pipeline.health import FindingSummary
from tests.pipeline.test_conformance import FORBIDDEN


def photo(kpa=150.0, kpa_state="ok", system=20.0, system_state="ok", left=True, right=True):
    return {"kpa": kpa, "state": kpa_state, "system_value": system,
            "system_state": system_state,
            "detail": {"lights": {"left": {"on": left}, "right": {"on": right}}}}


def temp(delta: float, unit: str = "C") -> FindingSummary:
    return FindingSummary("temperature", "warning", "t", delta, unit)


def pres(delta: float) -> FindingSummary:
    return FindingSummary("pressure", "warning", "p", delta, "hPa")


# ── the model file ───────────────────────────────────────────────────────

def test_the_shipped_model_loads_and_says_what_it_was_trained_on():
    model = faultml.load_model()
    assert model is not None and model.features == faultml.FEATURES
    assert model.trained_on == "synthetic" and len(model.trees) > 0 and model.threshold == 0.5


def test_models_json_lists_the_file_with_its_checksum():
    listed = json.loads((faultml.MODELS_DIR / "MODELS.json").read_text(encoding="utf-8"))
    (entry,) = [e for e in listed if e["name"] == faultml.MODEL_NAME]
    data = (faultml.MODELS_DIR / entry["file"]).read_bytes()
    assert hashlib.sha256(data).hexdigest() == entry["sha256"]
    assert "SYNTHETIC" in entry["trained_on"]


def test_the_numpy_predictor_gives_scikit_learns_probabilities():
    """The golden cases are scikit-learn's own answers, written when the model was exported."""
    model = faultml.load_model()
    entry = json.loads((faultml.MODELS_DIR / "MODELS.json").read_text(encoding="utf-8"))[0]
    golden = json.loads((faultml.MODELS_DIR / entry["file"]).read_text(encoding="utf-8"))["golden"]
    assert len(golden) >= 30
    assert any(None in g["x"] for g in golden)            # missing readings are covered
    for g in golden:
        assert faultml.probability(model, g["x"]) == pytest.approx(g["p"], abs=1e-9)


def test_a_missing_model_is_none_not_a_crash(monkeypatch, tmp_path):
    monkeypatch.setattr(faultml, "MODELS_DIR", tmp_path)
    faultml.load_model.cache_clear()
    try:
        assert faultml.load_model() is None
        assert faultml.predict([], [photo()], True) is None
    finally:
        faultml.load_model.cache_clear()


def test_it_runs_on_numpy_alone():
    code = ("import sys, dronedeck.pipeline.faultml; "
            "print('sklearn' in sys.modules or 'scipy' in sys.modules)")
    out = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, check=True)
    assert out.stdout.strip() == "False"


def test_it_imports_nothing_from_flight_session_api_or_sync():
    code = ("import sys, dronedeck.pipeline.faultml; bad = [m for m in sys.modules if "
            f"any(m == p or m.startswith(p + '.') for p in {FORBIDDEN!r})]; "
            "print(','.join(bad))")
    out = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, check=True)
    assert out.stdout.strip() == ""


# ── a flight's readings as the five numbers ──────────────────────────────

def test_a_flight_with_no_events_reads_zero_departures():
    assert faultml.features_of([], [photo()], True) == [0.0, 0.0, 150.0, 20.0, 0.0]


def test_an_unanalysed_flight_has_no_sensor_numbers():
    row = faultml.features_of([], [photo()], False)
    assert row[0] is None and row[1] is None and row[2] == 150.0


def test_the_largest_event_stands_and_fahrenheit_is_converted():
    row = faultml.features_of([temp(1.0), temp(-3.0), pres(0.3)], [], True)
    assert row[0] == 3.0 and row[1] == 0.3                # |delta|, the largest
    f = faultml.features_of([temp(9.0, "F")], [], True)
    assert f[0] == pytest.approx(5.0)                     # 9 F of difference is 5 C


def test_the_worst_readable_photo_stands_and_unreadable_ones_are_missing():
    photos = [photo(kpa=100), photo(kpa=450, kpa_state="danger"),
              photo(kpa=999, kpa_state="unreadable", system=None, system_state="unreadable")]
    row = faultml.features_of([], photos, True)
    assert row[2] == 450.0 and row[3] == 20.0
    none = faultml.features_of([], [photo(kpa=None, kpa_state="unreadable",
                                          system=None, system_state="unreadable")], True)
    assert none[2] is None and none[3] is None


@pytest.mark.parametrize("left,right,expected", [
    (True, True, 0.0), (True, False, 1.0), (False, False, 2.0), (False, None, 1.0),
    (None, None, None), (True, None, None)])
def test_the_lights_as_a_count_of_dark_ones(left, right, expected):
    assert faultml.features_of([], [photo(left=left, right=right)], True)[4] == expected


# ── what it says ─────────────────────────────────────────────────────────

def test_a_healthy_flight_is_healthy_and_a_plainly_faulty_one_is_faulty():
    healthy = faultml.predict([], [photo()], True)
    assert healthy.state == "healthy" and healthy.probability < 0.2
    faulty = faultml.predict([temp(5.0)], [photo(kpa=500, kpa_state="danger", right=False)], True)
    assert faulty.state == "faulty" and faulty.probability > 0.8


def test_it_says_what_it_is_and_what_it_was_given():
    verdict = faultml.predict([pres(0.6)], [photo(left=False)], True)
    assert verdict.model.startswith("fault-ml@") and verdict.trained_on == "synthetic"
    assert verdict.features["pressure_dev_hpa"] == 0.6 and verdict.features["lights_off"] == 1.0
    assert 0.0 <= verdict.probability <= 1.0


def test_missing_readings_do_not_stop_it():
    verdict = faultml.predict([], [], False)               # nothing at all
    assert verdict is not None and 0.0 <= verdict.probability <= 1.0
    assert set(verdict.features.values()) == {None}
