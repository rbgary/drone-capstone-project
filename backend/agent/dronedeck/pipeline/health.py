# This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). Red lights add up across all photos; both red says "both".

# This file was modified on 12/04/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). The lights glow green or red now: a red one is the fault.

# This file was created on 12/01/2026 with the assistance of Claude Code in VS Code
# (Claude Sonnet 5.5, Anthropic, 2026). The fault verdict that combines the five readings.

"""Is the machine faulty? One verdict from five readings (docs/features/pipeline/health.md).

    temperature   ─┐ the flight's findings (blocks@1 → findings@1), by signal
    pressure      ─┤
    pressure gauge ┤ the photos' readings (gauge pipeline), per photo
    system gauge  ─┤
    lights        ─┘ both should glow green; a red one is the fault

Each reading becomes one piece of EVIDENCE with a level: ok, warning, critical,
or missing. The verdict is then, in this order:

    fault              any critical, or warnings from two different sources
    suspect            warnings from one source
    insufficient_data  nothing wrong, but a source is missing: missing is never "ok"
    ok                 every source read, none worse than ok

A pure function: no Supabase, no radio, no flight code. It takes what the two
pipelines already produced, so it adds no threshold of its own for a reading —
the gauges' bands (dial.py, status.py) and the findings' severities
(interpret/findings.py) are the stages' measured ones. The only numbers here
are in how they combine, and they are PROVISIONAL: tried on test flights with
a fault created on the test machine, but their accuracy has not been measured
(docs/features/pipeline/health.md, "Status").
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any, Literal, Protocol

Level = Literal["ok", "warning", "critical", "missing"]
State = Literal["ok", "suspect", "fault", "insufficient_data"]

#: The rules that made a verdict, stored with it: change them, change this.
HEALTH_VERSION = "health@1"
#: The five sources, in the order they are reported.
SOURCES = ("temperature", "pressure", "pressure_gauge", "system_gauge", "lights")
#: Warnings from this many DIFFERENT sources make a fault (one source is a suspect).
FAULT_WARNING_SOURCES = 2

# Worse wins when one source has several readings; any real reading beats a missing one.
_RANK: dict[Level, int] = {"missing": 0, "ok": 1, "warning": 2, "critical": 3}
# A gauge photo's state (dial.py / status.py bands) as a level; "unreadable" is missing.
_GAUGE_LEVEL: dict[str, Level] = {"ok": "ok", "warning": "warning", "danger": "critical"}


class FindingLike(Protocol):
    """What the verdict needs of a finding: contracts.Finding has it, and so does a
    finding read back from a saved result.json (FindingSummary)."""

    @property
    def signal(self) -> str: ...
    @property
    def severity(self) -> str: ...
    @property
    def sentence(self) -> str: ...


@dataclass(frozen=True)
class FindingSummary:
    signal: str
    severity: str
    sentence: str
    # the event's departure from expected, in `unit`: what the learned model reads
    delta: float | None = None
    unit: str = "C"

    @classmethod
    def from_result(cls, result: Mapping[str, Any]) -> list[FindingSummary]:
        """The findings of a saved flight result (result.json, as the sink writes it)."""
        return [cls(str(f["signal"]), str(f["severity"]), str(f.get("sentence", "")),
                    None if f.get("delta") is None else float(f["delta"]),
                    str(f.get("unit") or "C"))
                for f in result.get("findings") or []]


@dataclass(frozen=True)
class Evidence:
    source: str
    level: Level
    reason: str


@dataclass(frozen=True)
class HealthVerdict:
    state: State
    evidence: tuple[Evidence, ...]

    @property
    def faulty(self) -> bool | None:
        """True for a fault, False for ok, None when it cannot be said."""
        if self.state == "fault":
            return True
        return False if self.state == "ok" else None

    @property
    def reasons(self) -> list[str]:
        """What decided it: the evidence that is not simply ok, worst first."""
        shown = [e for e in self.evidence if e.level != "ok"]
        return [f"{e.source}: {e.reason}" for e in sorted(shown, key=lambda e: -_RANK[e.level])]


@dataclass
class HealthInputs:
    """What Supabase holds about one flight, for the model (flight_health.py gathers it)."""

    has_result: bool = False
    session_id: str | None = None
    findings: list[dict[str, Any]] = field(default_factory=list)   # signal, severity, sentence
    batches: list[dict[str, Any]] = field(default_factory=list)    # id, status
    photos: list[dict[str, Any]] = field(default_factory=list)     # gauge_images rows, status done


def _worst(items: Iterable[Evidence], source: str, nothing: str) -> Evidence:
    items = list(items)
    if not items:
        return Evidence(source, "missing", nothing)
    return max(items, key=lambda e: _RANK[e.level])


def _sensor(findings: Sequence[FindingLike], analysed: bool, signal: str) -> Evidence:
    if not analysed:
        return Evidence(signal, "missing", "the flight's readings were not analysed")
    mine = [f for f in findings if f.signal == signal]
    for severity in ("critical", "warning"):
        hit = [f for f in mine if f.severity == severity]
        if hit:
            return Evidence(signal, severity, hit[0].sentence)
    return Evidence(signal, "ok", "no event beyond the normal wander")


def _gauge(rows: Sequence[Mapping[str, Any]], source: str, state_key: str, value_key: str,
           unit: str, nothing: str) -> Evidence:
    seen = []
    for row in rows:
        level = _GAUGE_LEVEL.get(str(row.get(state_key)))
        if level is None:
            continue                       # unreadable (or no such column): not evidence
        value = row.get(value_key)
        reading = "reading" if value is None else f"{value:.0f} {unit}".strip()
        seen.append(Evidence(source, level, f"{reading} is {row[state_key]}"))
    return _worst(seen, source, nothing)


def _lights(rows: Sequence[Mapping[str, Any]]) -> Evidence:
    """Both domes should glow green ("on": True). A red dome ("on": False) is the fault;
    one that is unknown or not in the photo says nothing either way.

    The red ones are gathered across ALL the photos and named together: a photo of
    both red (or of one dome alone, which the reader counts for both) says "both
    lights are red", never just the first side it found."""
    red: set[str] = set()
    green = False
    for row in rows:
        lights = (row.get("detail") or {}).get("lights") or {}
        ons = [(lights.get(side) or {}).get("on") for side in ("left", "right")]
        red |= {side for side, on in zip(("left", "right"), ons, strict=True) if on is False}
        green = green or ons == [True, True]
    if red:
        which = "both lights are red" if len(red) == 2 else f"the {red.pop()} light is red"
        return Evidence("lights", "critical", which)
    if green:
        return Evidence("lights", "ok", "both lights are green")
    return Evidence("lights", "missing", "no photo showed both lights")


def assess(findings: Sequence[FindingLike], gauge_rows: Sequence[Mapping[str, Any]], *,
           analysed: bool = True) -> HealthVerdict:
    """The verdict for one flight.

    `findings`    the flight's findings (FlightResult.findings); with `analysed` False
                  (the flight was never processed) temperature and pressure are missing
    `gauge_rows`  that flight's gauge photos, as PhotoResult.to_row() / gauge_images rows;
                  none at all makes the gauges and lights missing

    Several photos: the worst reading of each source stands, so one photo showing a
    red light or a danger needle is enough."""
    evidence = (
        _sensor(findings, analysed, "temperature"),
        _sensor(findings, analysed, "pressure"),
        _gauge(gauge_rows, "pressure_gauge", "state", "kpa", "kPa", "no readable pressure gauge"),
        _gauge(gauge_rows, "system_gauge", "system_state", "system_value", "",
               "no readable system status gauge"),
        _lights(gauge_rows),
    )
    if any(e.level == "critical" for e in evidence):
        state: State = "fault"
    else:
        warned = {e.source for e in evidence if e.level == "warning"}
        if len(warned) >= FAULT_WARNING_SOURCES:
            state = "fault"
        elif warned:
            state = "suspect"
        elif any(e.level == "missing" for e in evidence):
            state = "insufficient_data"
        else:
            state = "ok"
    return HealthVerdict(state, evidence)
