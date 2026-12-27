# This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). Both red lights are named as both, across photos.

# This file was created on 12/01/2026 with the assistance of Claude Code in VS Code
# (Claude Sonnet 5.5, Anthropic, 2026). Tests for the fault verdict.

"""The fault verdict (pipeline/health.py): five readings in, one verdict out."""

from __future__ import annotations

import json
import subprocess
import sys

import pytest

from dronedeck.pipeline.contracts import Finding
from dronedeck.pipeline.health import FAULT_WARNING_SOURCES, SOURCES, assess
from tests.pipeline.test_conformance import FORBIDDEN


def finding(signal: str, severity: str) -> Finding:
    return Finding(id=f"{signal}-{severity}", signal=signal, severity=severity,  # type: ignore[arg-type]
                   title="t", sentence=f"a {severity} {signal} event", start_index=0, end_index=9,
                   t_start_s=5.0, t_end_s=9.0, unit="C", observed=1.0, expected=0.0, delta=1.0,
                   z=9.0, point_ids=(), x_m=None, y_m=None, z_m=None)


def photo(kpa_state="ok", system_state="ok", left=True, right=True, kpa=150.0, system=20.0):
    """A gauge_images-shaped row; left/right None = the dome is unknown."""
    return {
        "state": kpa_state, "kpa": None if kpa_state == "unreadable" else kpa,
        "system_state": system_state,
        "system_value": None if system_state == "unreadable" else system,
        "detail": {"lights": {"state": "on", "left": {"on": left}, "right": {"on": right}}},
    }


def healthy():
    return assess([], [photo()])


def test_everything_read_and_fine_is_ok():
    verdict = healthy()
    assert verdict.state == "ok" and verdict.faulty is False and verdict.reasons == []
    assert tuple(e.source for e in verdict.evidence) == SOURCES


@pytest.mark.parametrize("rows,findings", [
    ([photo(kpa_state="danger", kpa=450)], []),
    ([photo(system_state="danger", system=85)], []),
    ([photo(left=False)], []),
    ([photo(right=False)], []),
    ([photo()], [finding("temperature", "critical")]),
    ([photo()], [finding("pressure", "critical")]),
])
def test_any_one_critical_is_a_fault(rows, findings):
    verdict = assess(findings, rows)
    assert verdict.state == "fault" and verdict.faulty is True
    assert verdict.reasons[0]                              # and it says why


def test_a_dark_light_is_the_fault_not_a_lit_one():
    assert assess([], [photo(left=True, right=True)]).state == "ok"
    verdict = assess([], [photo(left=True, right=False)])
    assert verdict.state == "fault" and "right light is red" in verdict.reasons[0]


def test_both_red_lights_are_named_as_both():
    verdict = assess([], [photo(left=False, right=False)])
    assert "both lights are red" in verdict.reasons[0]


def test_red_lights_add_up_across_the_photos():
    """One photo shows the left red, another both: in the end both are red."""
    verdict = assess([], [photo(left=False, right=True), photo(left=False, right=False)])
    assert "both lights are red" in verdict.reasons[0]
    verdict = assess([], [photo(left=False, right=True), photo(left=True, right=False)])
    assert "both lights are red" in verdict.reasons[0]
    verdict = assess([], [photo(left=False, right=True), photo(left=True, right=True)])
    assert "left light is red" in verdict.reasons[0]


def test_one_warning_is_a_suspect():
    verdict = assess([], [photo(kpa_state="warning", kpa=300)])
    assert verdict.state == "suspect" and verdict.faulty is None
    assert "300 kPa is warning" in verdict.reasons[0]


def test_warnings_from_two_different_sources_are_a_fault():
    assert FAULT_WARNING_SOURCES == 2
    verdict = assess([finding("temperature", "warning")], [photo(kpa_state="warning")])
    assert verdict.state == "fault"


def test_two_warnings_from_one_source_are_still_a_suspect():
    """A second photo with the same gauge in warning is the same evidence, not new."""
    rows = [photo(kpa_state="warning"), photo(kpa_state="warning")]
    findings = [finding("temperature", "warning"), finding("temperature", "warning")]
    assert assess([], rows).state == "suspect"
    assert assess(findings, [photo()]).state == "suspect"


def test_an_info_finding_is_not_a_warning():
    assert assess([finding("pressure", "info")], [photo()]).state == "ok"


def test_the_worst_photo_stands():
    rows = [photo(), photo(kpa_state="danger", kpa=500), photo()]
    assert assess([], rows).state == "fault"


@pytest.mark.parametrize("bad", [
    {"left": None, "right": None},      # only the domes' bottoms show: unknown
    {"left": True, "right": None},      # one dome unknown: cannot say both are green
])
def test_unknown_lights_are_missing_not_fine(bad):
    verdict = assess([], [photo(**bad)])
    assert verdict.state == "insufficient_data"
    assert any(e.source == "lights" and e.level == "missing" for e in verdict.evidence)


def test_a_photo_without_lights_is_missing_evidence():
    row = photo()
    row["detail"] = {"lights": {"state": "not_visible", "left": None, "right": None}}
    verdict = assess([], [row])
    assert verdict.state == "insufficient_data"
    assert "lights: no photo showed both lights" in verdict.reasons


def test_no_photos_at_all_is_insufficient_not_ok():
    verdict = assess([], [])
    assert verdict.state == "insufficient_data" and verdict.faulty is None
    missing = {e.source for e in verdict.evidence if e.level == "missing"}
    assert missing == {"pressure_gauge", "system_gauge", "lights"}


def test_an_unprocessed_flight_has_no_sensor_evidence():
    verdict = assess([], [photo()], analysed=False)
    assert verdict.state == "insufficient_data"
    missing = {e.source for e in verdict.evidence if e.level == "missing"}
    assert missing == {"temperature", "pressure"}


def test_unreadable_gauges_are_missing_not_fine():
    verdict = assess([], [photo(kpa_state="unreadable", system_state="unreadable")])
    assert verdict.state == "insufficient_data"


def test_a_fault_stands_even_when_other_sources_are_missing():
    verdict = assess([], [photo(left=False, kpa_state="unreadable")])
    assert verdict.state == "fault"


def test_reasons_list_the_worst_first():
    verdict = assess([], [photo(kpa_state="warning", left=False, system_state="unreadable")])
    assert verdict.reasons[0].startswith("lights")
    assert verdict.reasons[1].startswith("pressure_gauge")


def test_rows_without_detail_or_columns_do_not_break_it():
    verdict = assess([], [{"state": "ok"}, {}])
    assert verdict.state == "insufficient_data"


def test_health_imports_nothing_from_flight_session_api_or_sync():
    code = ("import sys, dronedeck.pipeline.health; bad = [m for m in sys.modules if "
            f"any(m == p or m.startswith(p + '.') for p in {FORBIDDEN!r})]; "
            "print(','.join(bad))")
    out = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, check=True)
    assert out.stdout.strip() == ""


# ── the command: dronedeck health ───────────────────────────────────────────

def run_health(capsys, *argv: str) -> tuple[int, str]:
    from dronedeck import cli
    code = cli.main(["health", *argv])
    return code, capsys.readouterr().out


def test_the_command_with_nothing_says_what_is_missing(capsys):
    code, out = run_health(capsys)
    assert code == 0 and "INSUFFICIENT DATA" in out
    assert "temperature     missing" in out and "lights          missing" in out


def test_the_command_simulates_findings_and_exits_1_on_a_fault(capsys):
    code, out = run_health(capsys, "--temperature", "critical", "--pressure", "ok")
    assert code == 1 and "VERDICT  FAULT" in out
    assert "a critical temperature event (simulated)" in out


def test_the_command_two_simulated_warnings_are_a_fault(capsys):
    code, out = run_health(capsys, "--temperature", "warning", "--pressure", "warning")
    assert code == 1 and "FAULT" in out


def test_the_command_reads_a_saved_flight_result(tmp_path, capsys):
    result = tmp_path / "result.json"
    result.write_text(json.dumps({"findings": [
        {"signal": "pressure", "severity": "warning", "sentence": "pressure rose 0.5 hPa"},
        {"signal": "temperature", "severity": "info", "sentence": "x"}]}), encoding="utf-8")
    code, out = run_health(capsys, "--result", str(result))
    assert code == 0 and "SUSPECT" in out and "pressure rose 0.5 hPa" in out


def test_a_simulated_level_overrides_the_result(tmp_path, capsys):
    result = tmp_path / "result.json"
    result.write_text(json.dumps({"findings": [
        {"signal": "pressure", "severity": "critical", "sentence": "bad"}]}), encoding="utf-8")
    code, out = run_health(capsys, "--result", str(result), "--pressure", "ok")
    assert "pressure        ok" in out and code == 0


def test_an_unreadable_result_is_a_usage_error_not_a_verdict(tmp_path, capsys):
    code, out = run_health(capsys, "--result", str(tmp_path / "nope.json"))
    assert code == 2 and "cannot read the flight's result" in out


def test_the_command_json(capsys):
    code, out = run_health(capsys, "--temperature", "ok", "--pressure", "ok", "--json")
    data = json.loads(out)
    assert code == 0 and data["state"] == "insufficient_data" and data["faulty"] is None
    assert [e["source"] for e in data["evidence"]] == list(SOURCES)


def test_the_command_shows_the_learned_model_beside_the_rules(capsys):
    code, out = run_health(capsys, "--temperature", "critical", "--pressure", "ok")
    assert code == 1 and "VERDICT  FAULT" in out
    assert "LEARNED MODEL" in out and "SYNTHETIC data" in out
    assert "never instead of them" in out


def test_the_command_json_carries_the_learned_model(capsys):
    code, out = run_health(capsys, "--temperature", "critical", "--pressure", "ok", "--json")
    data = json.loads(out)
    assert data["learned"]["trained_on"] == "synthetic"
    assert data["learned"]["features"]["temp_dev_c"] == 5.0       # a critical event's size
    assert data["learned"]["state"] in ("faulty", "healthy")
