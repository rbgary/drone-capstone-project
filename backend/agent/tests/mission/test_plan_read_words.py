# This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). New: a plan file that cannot be read says so in plain
# words — never the parser's "'x_m'" or "could not convert string to float" (redesign v3).

"""What a damaged mission, room or plan file reads as on screen."""

from __future__ import annotations

import logging

import pytest

from dronedeck.mission.plan.floorplan import PlanError
from dronedeck.mission.plan.mission import InspectionPoint


@pytest.mark.parametrize("data", [
    {"id": "P1", "y_m": 1.0, "z_m": 0.5},                       # KeyError 'x_m'
    {"id": "P1", "x_m": "abc", "y_m": 1.0, "z_m": 0.5},          # float('abc')
])
def test_a_damaged_point_reads_in_words_and_logs_the_parser(data, caplog):
    caplog.set_level(logging.INFO)
    with pytest.raises(PlanError) as caught:
        InspectionPoint.from_dict(data)
    shown = str(caught.value)
    assert shown == "an inspection point could not be read: a value is missing or not valid"
    assert "x_m" in caplog.text or "abc" in caplog.text
