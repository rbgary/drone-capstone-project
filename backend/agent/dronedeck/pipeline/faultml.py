# This file was created on 12/02/2026 with the assistance of Claude Code in VS Code
# (Claude Sonnet 5.5, Anthropic, 2026). The learned fault model, run with numpy alone.

"""The LEARNED fault model, beside the rules (docs/features/pipeline/health.md).

A gradient-boosted decision-tree classifier, trained in ml/fault-demo/ and exported as
plain arrays (a JSON file under pipeline/models/, listed in MODELS.json), so the agent
runs it with numpy alone: no scikit-learn in the installer. ml/fault-demo/fault_demo.py
--export checks this file's `probability` against scikit-learn's own, to 1e-9.

*** THE SHIPPED MODEL WAS TRAINED ON SYNTHETIC DATA. *** The project has no labelled
fault flights, so the model learned a generator's idea of a fault, not the machine's.
Its output is stored beside the rules' verdict, labelled with the model and what it was
trained on, and NEVER overrides it. Replace the file when real labelled flights exist.

Five numbers per flight, the same readings the rules judge (features_of):

    temp_dev_c          the largest temperature event's departure from expected, C
                        (0 when the flight had no event; None when it was not analysed)
    pressure_dev_hpa    the same for pressure, hPa
    pressure_gauge_kpa  the highest readable pressure gauge needle, 0-600 (None: unreadable)
    system_gauge        the highest readable system status needle, 0-100 (None: unreadable)
    lights_off          how many lights a photo shows RED, the most over the photos, 0-2
                        (None: no photo showed the lights). The name is from the old
                        white lights, where off was the fault; the trained model uses it

A missing reading (None) is something the model learned to handle, not an error.
"""

from __future__ import annotations

import json
import logging
import math
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

import numpy as np
from numpy.typing import NDArray

log = logging.getLogger(__name__)

MODELS_DIR = Path(__file__).parent / "models"
#: The MODELS.json entry this module runs: the first whose name starts with this.
MODEL_NAME = "fault-ml"
FEATURES = ("temp_dev_c", "pressure_dev_hpa", "pressure_gauge_kpa", "system_gauge", "lights_off")
_F_TO_C = 5.0 / 9.0


@dataclass(frozen=True)
class _Tree:
    feature: NDArray[np.int64]
    threshold: NDArray[np.float64]
    left: NDArray[np.int64]
    right: NDArray[np.int64]
    value: NDArray[np.float64]
    missing_left: NDArray[np.bool_]
    leaf: NDArray[np.bool_]

    def raw(self, x: Sequence[float]) -> float:
        node = 0
        while not self.leaf[node]:
            v = x[int(self.feature[node])]
            go_left = bool(self.missing_left[node]) if math.isnan(v) else v <= self.threshold[node]
            node = int(self.left[node] if go_left else self.right[node])
        return float(self.value[node])


@dataclass(frozen=True)
class Model:
    name: str
    version: str
    trained_on: str
    features: tuple[str, ...]
    baseline: float
    threshold: float
    trees: tuple[_Tree, ...]


@dataclass(frozen=True)
class MlVerdict:
    """What the learned model says about a flight. Never the verdict: the rules' is."""

    probability: float                     # of a fault
    state: str                             # "faulty" | "healthy", at the model's threshold
    model: str                             # name@version
    trained_on: str                        # "synthetic" for the shipped model
    features: dict[str, float | None]


def probability(model: Model, x: Sequence[float | None]) -> float:
    """The model's probability of a fault for one row of FEATURES (None = missing)."""
    row = [math.nan if v is None else float(v) for v in x]
    raw = model.baseline + sum(tree.raw(row) for tree in model.trees)
    return 1.0 / (1.0 + math.exp(-raw))


def _model_from(data: Mapping[str, Any]) -> Model:
    trees = tuple(
        _Tree(np.asarray(t["feature"], dtype=np.int64), np.asarray(t["threshold"], dtype=float),
              np.asarray(t["left"], dtype=np.int64), np.asarray(t["right"], dtype=np.int64),
              np.asarray(t["value"], dtype=float), np.asarray(t["missing_left"], dtype=bool),
              np.asarray(t["leaf"], dtype=bool))
        for t in data["trees"])
    return Model(str(data["name"]), str(data["version"]), str(data["trained_on"]),
                 tuple(data["features"]), float(data["baseline"]), float(data["threshold"]), trees)


@lru_cache(maxsize=1)
def load_model() -> Model | None:
    """The shipped model, or None when it is missing or unreadable (the rules go on without it)."""
    try:
        listed = json.loads((MODELS_DIR / "MODELS.json").read_text(encoding="utf-8"))
        entry = next(e for e in listed if str(e.get("name", "")).startswith(MODEL_NAME))
        model = _model_from(json.loads((MODELS_DIR / entry["file"]).read_text(encoding="utf-8")))
    except (OSError, ValueError, KeyError, StopIteration, TypeError):
        log.exception("the learned fault model could not be loaded")
        return None
    if model.features != FEATURES:
        log.error("the learned fault model expects %s, not %s", model.features, FEATURES)
        return None
    return model


# ── a flight's readings as the model's five numbers ──────────────────────

def _departure(findings: Sequence[Any], signal: str) -> float:
    """The largest |delta| of a signal's events, in C or hPa; 0 when it had none."""
    worst = 0.0
    for f in findings:
        delta = getattr(f, "delta", None)
        if f.signal != signal or delta is None:
            continue
        unit = getattr(f, "unit", "C")
        worst = max(worst, abs(float(delta)) * (_F_TO_C if signal == "temperature"
                                                and unit == "F" else 1.0))
    return worst


def features_of(findings: Sequence[Any], photos: Sequence[Mapping[str, Any]],
                analysed: bool) -> list[float | None]:
    """The five numbers for one flight: its findings and its read photos (gauge_images rows)."""
    temp = _departure(findings, "temperature") if analysed else None
    pres = _departure(findings, "pressure") if analysed else None
    kpa = [float(r["kpa"]) for r in photos
           if r.get("kpa") is not None and r.get("state") in ("ok", "warning", "danger")]
    sysv = [float(r["system_value"]) for r in photos
            if r.get("system_value") is not None
            and r.get("system_state") in ("ok", "warning", "danger")]
    off: list[float] = []
    for r in photos:
        sides = [((r.get("detail") or {}).get("lights") or {}).get(s) or {}
                 for s in ("left", "right")]
        ons = [side.get("on") for side in sides]
        if False in ons:
            off.append(float(sum(1 for v in ons if v is False)))
        elif ons == [True, True]:
            off.append(0.0)
    return [temp, pres, max(kpa) if kpa else None, max(sysv) if sysv else None,
            max(off) if off else None]


def predict(findings: Sequence[Any], photos: Sequence[Mapping[str, Any]],
            analysed: bool) -> MlVerdict | None:
    """The learned model's view of a flight; None when the model cannot be loaded."""
    model = load_model()
    if model is None:
        return None
    row = features_of(findings, photos, analysed)
    p = probability(model, row)
    return MlVerdict(p, "faulty" if p >= model.threshold else "healthy",
                     f"{model.name}@{model.version}", model.trained_on,
                     dict(zip(FEATURES, row, strict=True)))
