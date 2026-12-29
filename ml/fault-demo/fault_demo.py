# This file was created on 12/02/2026 with the assistance of Claude Code in VS Code
# (Claude Sonnet 5.5, Anthropic, 2026). A demo of a learned fault model on SYNTHETIC data.

"""A DEMO of a machine-learning fault model, trained on SYNTHETIC flights.

    python ml/fault-demo/fault_demo.py            # from the repo root; ~20 s
    python ml/fault-demo/fault_demo.py --export   # also write the model the agent runs

--export writes backend/agent/dronedeck/pipeline/models/fault-ml-*.json and its
MODELS.json entry, after checking the agent's numpy predictor (pipeline/faultml.py)
against scikit-learn's own predict_proba on every flight. Retrain = run it again.

*** THE DATA IS MADE UP. *** The project has no labelled fault flights, so this
script invents 3000 of them. A flight is "faulty" because the generator planted a
fault in it, so any score printed here shows that the METHOD works, NOT how well it
would do on the real machine. It is a demonstration, not a result.

What the model sees (one row per flight) are the five readings of the product's
fault verdict (backend/agent/dronedeck/pipeline/health.py):

    temp_dev_c         the largest temperature EVENT's average departure from expected, C
    pressure_dev_hpa   the same for pressure, hPa
                       (0 when there was no event: the pipeline only reports a departure
                       past 0.8 C / 0.2 hPa, so a normal flight reads exactly 0)
    pressure_gauge_kpa the pressure gauge's needle, 0-600        (NaN: unreadable)
    system_gauge       the system status gauge's needle, 0-100   (NaN: unreadable)
    lights_off         how many of the two lights show RED, 0-2  (NaN: unknown or not seen)
                       (the name is from the old white lights, where off was the fault)

A reading can be missing; the model handles that natively (it is a histogram
gradient-boosted tree, which learns what to do with a NaN).

The made-up numbers are anchored to the project's own measurements:
  * a normal flight's temperature blocks wander up to 0.78 C and its pressure up to
    0.17 hPa (docs/features/pipeline/classify.md);
  * the gauge bands (pressure ok <=200, warning <=400, danger above; system status
    ok <=30, warning <70, danger above);
and one that is an assumption, not a measurement: the lights are unknown in about a
third of flights (P_LIGHTS_UNKNOWN);
and there are HARD cases on purpose: healthy flights with a mildly high reading, and
faults that are only mild, so the two classes overlap and the task is not trivial.

The rules baseline is the product's own fault verdict, imported, not rewritten.
"""

from __future__ import annotations

import csv
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
from sklearn.ensemble import HistGradientBoostingClassifier  # noqa: E402
from sklearn.inspection import permutation_importance  # noqa: E402
from sklearn.metrics import confusion_matrix, f1_score, precision_score, recall_score  # noqa: E402
from sklearn.model_selection import StratifiedKFold, cross_val_predict, train_test_split  # noqa: E402

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "backend" / "agent"))
from dronedeck.pipeline import faultml  # noqa: E402
from dronedeck.pipeline.health import FindingSummary, assess  # noqa: E402

OUT = Path(__file__).parent / "output"
SEED = 7
N_FLIGHTS = 3000
FEATURES = ["temp_dev_c", "pressure_dev_hpa", "pressure_gauge_kpa", "system_gauge", "lights_off"]
SOURCES = ["temperature", "pressure", "pressure_gauge", "system_gauge", "lights"]
BANNER = "SYNTHETIC DATA: made up, so these scores show the method, not the real machine"

P_GAUGE_UNREADABLE = 0.15       # a needle the reader cannot find
P_LIGHTS_UNKNOWN = 0.35         # a dome only partly in view, or too far away
P_SENSOR_MISSING = 0.05         # the flight was not analysed


def make_flights(n: int, rng: np.random.Generator):
    """n synthetic flights: features (with NaN for missing), faulty 0/1, which sources failed."""
    X = np.zeros((n, 5))
    faulty = np.zeros(n, dtype=int)
    planted = np.zeros((n, 5), dtype=int)           # which source had a planted fault
    for i in range(n):
        is_faulty = rng.random() < 0.4
        sources = []
        if is_faulty:
            k = rng.choice([1, 2, 3], p=[0.5, 0.35, 0.15])
            sources = list(rng.choice(5, size=k, replace=False))
            faulty[i] = 1
        mild = rng.random() < 0.3                    # a fault that is only mild
        # healthy baselines (with a tail of mildly-high-but-fine values: hard negatives)
        # no event on a normal flight (its wander stays under the minimum); now and then a
        # healthy flight does show a small one, which is a hard negative
        temp = rng.uniform(0.8, 1.4) if rng.random() < 0.03 else 0.0
        pres = rng.uniform(0.2, 0.35) if rng.random() < 0.03 else 0.0
        kpa = rng.uniform(20, 200) if rng.random() < 0.85 else rng.uniform(200, 280)
        sysv = rng.uniform(0, 30) if rng.random() < 0.85 else rng.uniform(30, 42)
        off = 0
        for s in sources:
            planted[i, s] = 1
            if s == 0:
                temp = rng.uniform(0.8, 1.8) if mild else rng.uniform(1.6, 6.0)
            elif s == 1:
                pres = rng.uniform(0.2, 0.5) if mild else rng.uniform(0.4, 1.6)
            elif s == 2:
                kpa = rng.uniform(280, 380) if mild else rng.uniform(380, 600)
            elif s == 3:
                sysv = rng.uniform(45, 68) if mild else rng.uniform(68, 100)
            else:
                off = 1 if (mild or rng.random() < 0.6) else 2
        X[i] = [temp, pres, kpa, sysv, off]
        # readings that go missing, whatever the truth
        if rng.random() < P_SENSOR_MISSING:
            X[i, 0] = X[i, 1] = np.nan
        if rng.random() < P_GAUGE_UNREADABLE:
            X[i, 2] = np.nan
        if rng.random() < P_GAUGE_UNREADABLE:
            X[i, 3] = np.nan
        if rng.random() < P_LIGHTS_UNKNOWN:
            X[i, 4] = np.nan
    return X, faulty, planted


# ── the rules baseline: the product's own verdict ────────────────────────

def rules_verdict(row: np.ndarray) -> str:
    """The row through dronedeck.pipeline.health.assess, with the stages' own bands."""
    temp, pres, kpa, sysv, off = row
    findings = []
    if not np.isnan(temp):
        sev = "critical" if temp >= 4.0 else "warning" if temp >= 1.6 else "info"
        findings.append(FindingSummary("temperature", sev, "temperature event"))
        sev = "critical" if pres >= 1.0 else "warning" if pres >= 0.4 else "info"
        findings.append(FindingSummary("pressure", sev, "pressure event"))
    photo: dict = {"state": "unreadable", "system_state": "unreadable", "detail": {}}
    if not np.isnan(kpa):
        photo["kpa"] = kpa
        photo["state"] = "danger" if kpa > 400 else "warning" if kpa > 200 else "ok"
    if not np.isnan(sysv):
        photo["system_value"] = sysv
        photo["system_state"] = "danger" if sysv >= 70 else "warning" if sysv > 30 else "ok"
    if not np.isnan(off):
        photo["detail"] = {"lights": {"left": {"on": off < 1}, "right": {"on": off < 2}}}
    return assess(findings, [photo], analysed=not np.isnan(temp)).state


def metrics(y, pred):
    return {"precision": precision_score(y, pred, zero_division=0),
            "recall": recall_score(y, pred, zero_division=0), "f1": f1_score(y, pred, zero_division=0),
            "accuracy": float((y == pred).mean())}


MODELS = REPO / "backend" / "agent" / "dronedeck" / "pipeline" / "models"
MODEL_VERSION = "2026-12-02-synthetic"


def export_model(model: HistGradientBoostingClassifier, X: np.ndarray) -> Path:
    """Write the trained trees as plain arrays for the agent (numpy only), after checking
    the agent's predictor gives scikit-learn's probabilities on every flight."""
    import hashlib
    import json

    trees = []
    for per_class in model._predictors:
        nodes = per_class[0].nodes
        trees.append({
            "feature": nodes["feature_idx"].astype(int).tolist(),
            "threshold": [float(v) for v in nodes["num_threshold"]],
            "left": nodes["left"].astype(int).tolist(),
            "right": nodes["right"].astype(int).tolist(),
            "value": [float(v) for v in nodes["value"]],
            "missing_left": [bool(v) for v in nodes["missing_go_to_left"]],
            "leaf": [bool(v) for v in nodes["is_leaf"]]})
    data = {"name": "fault-ml", "version": MODEL_VERSION, "trained_on": "synthetic",
            "features": list(FEATURES), "baseline": float(model._baseline_prediction[0, 0]),
            "threshold": 0.5, "trees": trees}
    ours = faultml._model_from(data)
    theirs = model.predict_proba(X)[:, 1]
    mine = np.array([faultml.probability(ours, [None if np.isnan(v) else v for v in row])
                     for row in X])
    gap = float(np.abs(mine - theirs).max())
    if gap > 1e-9:
        raise SystemExit(f"the agent's predictor differs from scikit-learn by {gap:.2e}")
    # sklearn's own answers on rounded rows: the agent's tests check the numpy predictor
    # against these without scikit-learn installed
    rows = [[None if np.isnan(v) else round(float(v), 4) for v in X[i]]
            for i in range(0, len(X), 75)]
    sk = model.predict_proba(np.array([[np.nan if v is None else v for v in r] for r in rows]))
    golden = [{"x": r, "p": float(p)} for r, p in zip(rows, sk[:, 1], strict=True)]
    data["golden"] = golden
    for old in MODELS.glob("fault-ml-*.json"):
        old.unlink()
    path = MODELS / f"fault-ml-{MODEL_VERSION}.json"
    path.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    listed = [e for e in json.loads((MODELS / "MODELS.json").read_text(encoding="utf-8"))
              if not str(e.get("name", "")).startswith("fault-ml")]
    listed.append({
        "name": "fault-ml", "version": MODEL_VERSION, "file": path.name,
        "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "source": "trained by ml/fault-demo/fault_demo.py (scikit-learn "
                  "HistGradientBoostingClassifier), exported as arrays for numpy",
        "trained_on": "SYNTHETIC flights made up by that script: not the real machine",
        "license": "project code",
        "input": "5 floats: " + ", ".join(FEATURES) + "; null = missing",
        "output": "probability of a fault; faulty at >= threshold", "threshold": 0.5})
    (MODELS / "MODELS.json").write_text(json.dumps(listed, indent=2) + "\n", encoding="utf-8")
    print(f"\n  exported {path.name}: {len(trees)} trees, agent predictor matches scikit-learn "
          f"to {gap:.1e} on {len(X)} flights")
    return path


def main() -> int:
    export = "--export" in sys.argv
    rng = np.random.default_rng(SEED)
    X, y, planted = make_flights(N_FLIGHTS, rng)
    OUT.mkdir(exist_ok=True)
    with open(OUT / "synthetic_flights.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["SYNTHETIC", *FEATURES, "faulty"])
        for row, label in zip(X, y, strict=True):
            w.writerow(["synthetic", *["" if np.isnan(v) else f"{v:.3f}" for v in row], label])

    print(f"\n  *** {BANNER} ***\n")
    print(f"  {N_FLIGHTS} flights, {int(y.sum())} faulty ({y.mean():.0%}); "
          f"missing readings: gauge {P_GAUGE_UNREADABLE:.0%}, lights {P_LIGHTS_UNKNOWN:.0%}")

    idx = np.arange(N_FLIGHTS)
    train, test = train_test_split(idx, test_size=0.3, stratify=y, random_state=SEED)
    model = HistGradientBoostingClassifier(max_depth=4, learning_rate=0.1, max_iter=100,
                                           random_state=SEED)
    model.fit(X[train], y[train])
    prob = model.predict_proba(X[test])[:, 1]
    ml_pred = (prob >= 0.5).astype(int)

    rules = np.array([rules_verdict(r) for r in X[test]])
    rules_fault = (rules == "fault").astype(int)
    rules_flag = np.isin(rules, ["fault", "suspect"]).astype(int)

    folds = cross_val_predict(
        HistGradientBoostingClassifier(max_depth=4, learning_rate=0.1, max_iter=100,
                                       random_state=SEED),
        X, y, cv=StratifiedKFold(5, shuffle=True, random_state=SEED))
    results = {"Rules: fault only": metrics(y[test], rules_fault),
               "Rules: suspect or fault": metrics(y[test], rules_flag),
               "ML model (held-out 30%)": metrics(y[test], ml_pred)}
    print(f"\n  {'':26}{'precision':>10}{'recall':>9}{'F1':>7}{'accuracy':>10}")
    for name, m in results.items():
        print(f"  {name:26}{m['precision']:>10.2f}{m['recall']:>9.2f}{m['f1']:>7.2f}"
              f"{m['accuracy']:>10.2f}")
    print(f"  ML, 5-fold cross-validated, all flights:  F1 {f1_score(y, folds):.2f}, "
          f"accuracy {(folds == y).mean():.2f}")

    print("\n  Recall by which source was faulty (held-out; how often each method catches it):")
    print(f"  {'faulty source':16}{'flights':>8}{'rules':>8}{'ML':>8}")
    for s, name in enumerate(SOURCES):
        only = planted[test][:, s] == 1
        if only.sum():
            print(f"  {name:16}{int(only.sum()):>8}{rules_flag[only].mean():>8.2f}"
                  f"{ml_pred[only].mean():>8.2f}")

    imp = permutation_importance(model, X[test], y[test], n_repeats=15, random_state=SEED,
                                 scoring="f1")
    order = np.argsort(imp.importances_mean)[::-1]
    print("\n  What the model relies on (permutation importance on held-out flights):")
    for j in order:
        print(f"    {FEATURES[j]:20}{imp.importances_mean[j]:>7.3f}")

    print("\n  Example flights (held-out), the model's probability of a fault vs the rules:")
    for k in range(6):
        i = k * 37
        row = X[test][i]
        text = ", ".join(f"{n}={'?' if np.isnan(v) else f'{v:.1f}'}" for n, v in zip(
            ["temp", "pres", "kPa", "sys", "off"], row, strict=True))
        print(f"    {text:48} ML {prob[i]:.2f}  rules {rules[i]:<17} truth "
              f"{'FAULT' if y[test][i] else 'ok'}")

    # one picture for the slide
    fig, ax = plt.subplots(1, 3, figsize=(15, 4.6))
    names = list(results)
    ax[0].bar(range(3), [results[n]["f1"] for n in names], color=["#8896a5", "#8896a5", "#2f6fdd"])
    ax[0].set_xticks(range(3), ["Rules\n(fault)", "Rules\n(suspect+fault)", "ML model"])
    ax[0].set_ylim(0, 1)
    ax[0].set_title("F1 score, held-out flights")
    for pos, n in enumerate(names):
        ax[0].text(pos, results[n]["f1"] + 0.02, f"{results[n]['f1']:.2f}", ha="center")
    cm = confusion_matrix(y[test], ml_pred)
    ax[1].imshow(cm, cmap="Blues")
    ax[1].set_xticks([0, 1], ["healthy", "faulty"])
    ax[1].set_yticks([0, 1], ["healthy", "faulty"])
    ax[1].set_xlabel("model says")
    ax[1].set_ylabel("truth")
    ax[1].set_title("ML model, held-out flights")
    for (r, c), v in np.ndenumerate(cm):
        ax[1].text(c, r, str(v), ha="center", va="center",
                   color="white" if v > cm.max() / 2 else "black", fontsize=14)
    ax[2].barh([FEATURES[j] for j in order][::-1], imp.importances_mean[order][::-1],
               color="#2f6fdd")
    ax[2].set_title("What the model relies on")
    ax[2].set_xlabel("drop in F1 when shuffled")
    fig.suptitle(BANNER, color="#b3261e", fontsize=12, fontweight="bold")
    fig.tight_layout(rect=(0, 0, 1, 0.94))
    fig.savefig(OUT / "report.png", dpi=140)
    if export:
        # the product's model is trained on ALL the flights, after the held-out check above
        final = HistGradientBoostingClassifier(max_depth=4, learning_rate=0.1, max_iter=100,
                                               random_state=SEED).fit(X, y)
        export_model(final, X)
    print(f"\n  wrote {OUT / 'report.png'} and {OUT / 'synthetic_flights.csv'}")
    print(f"  *** {BANNER} ***\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
