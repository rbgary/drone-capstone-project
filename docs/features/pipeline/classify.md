<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.
-->

# Finding unusual stretches in a flight

Last verified: 2026-12-24

The second stage of the [data pipeline](data-pipeline.md). It looks for
stretches of a flight where the temperature or pressure was different from what
was expected. Each one is recorded as an *event*: when and where it happened,
how large it was, and how clearly it stood out.

It looks for stretches rather than single readings, because one odd reading is
usually noise. How serious an event is gets decided by the next stage,
[interpret](interpret.md).

## Status

Finished and in use for flights. Sessions use a version adapted for a drone
sitting on the ground, described in [Session processing](session.md).

The smallest change that counts as an event is **provisional**. It was measured
on normal flights only, so we know how much a normal flight varies, but not what
a real heat source looks like. No heat-source flights will be flown (decided
2026-12-05), so this will stay provisional.

## How it works

The classifier is `BlocksClassifier` in
`backend/agent/dronedeck/pipeline/stages/classify/blocks.py`. In saved results it
appears as `blocks@1`. It works on temperature and pressure separately, in three
steps.

### 1. Work out what was expected

| Signal | What is expected | Why |
|---|---|---|
| Temperature | A cooling curve fitted to the flight | The sensor sits on the drone's circuit board, which cools in the air from the propellers. On one normal mission it fell from 34.7 to 29.6 °C in 48 seconds |
| Pressure | A straight line, after correcting for height | Pressure falls by about 0.12 hPa for each metre climbed. What remains is the room's slow drift |

Both fits are designed so that an unusual stretch can't pull the expected line
towards itself.

### 2. Split the difference into blocks

The difference between the measured and expected values is split into blocks, each
with a steady level. This uses a published method called PELT, written with NumPy
in `backend/agent/dronedeck/pipeline/stages/classify/pelt.py`.

### 3. Decide which blocks are events

A block is an event when its average difference passes **both** limits:

| Limit | Temperature | Pressure |
|---|---|---|
| Compared with the flight's own noise | 4 times | 4 times |
| Smallest difference that counts | 0.8 °C | 0.2 hPa |

Neighbouring blocks that differ in the same direction are joined into one event.
The event records both its average difference and its peak.

### What is left out

- The first 3 seconds after takeoff, while the sensor settles.
- Readings that the [clean stage](clean.md) flagged.
- Stretches shorter than 2 seconds between gaps or flagged readings.
- A signal with fewer than 30 usable readings in the air. If neither signal can
  be judged, the result is "unknown", with the reason.

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/pipeline/stages/classify/blocks.py` | The classifier and its limits |
| `backend/agent/dronedeck/pipeline/stages/classify/pelt.py` | Splits the readings into blocks |
| `backend/agent/tests/pipeline/test_classify.py` | Tests |
| `ml/anomaly-eval/evaluate.py` | Measures the limits on recorded flights |
| `ml/anomaly-eval/MEASUREMENTS.txt` | The measurement behind every limit |

## Why it's built this way

- **The limits come from normal flights.** Across 115 normal flights, the largest
  variation was 0.781 °C and 0.173 hPa. The limits sit just above that.
- **It uses the raw temperature, not the corrected one.** The corrected
  temperature jumps whenever the correction changes state, for example at takeoff.
  Those jumps come from the calculation, not the room.
- **Height is corrected with physics, not fitted to each flight.** A fitted
  correction could absorb a real event that happened at one height. If fewer than
  half the readings have a measured height, pressure is used uncorrected and the
  result says so.
- **Noise is measured from one reading to the next.** An earlier version used the
  overall spread of the flight. In a short flight a large event makes up most of
  that spread, so it raised the limit it was judged by. That version found only
  65% of 5 °C test events.
- **There is no trained model for the sensors.** We have no flights labelled as
  faulty to train one on, and blocks like these are easier to explain.

## Things to watch out for

- **"Faulty" here only means that an event was found.** Even a slight event gives
  this label. The verdict for each inspection point comes from
  [interpret](interpret.md).
- **An event that fills most of a short flight can't be detected.** Nothing normal
  is left to compare it with. Testing used only flights with at least a minute in
  the air.
- **Units.** Calculations use °C. Events are reported in the unit chosen for the
  flight, and a *difference* is only multiplied by 9/5, without adding 32.
- **If you change a limit, update `MEASUREMENTS.txt` too**, with the measurement
  that supports it.

## Testing a change

```bash
cd backend/agent && source .venv/bin/activate
pytest tests/pipeline/test_classify.py
python ../../ml/anomaly-eval/evaluate.py "<data folder>"    # add --grid to compare settings
```

The second command needs recorded flights, which stay on the lab laptop because
this repository is public. The last results were:

- 115 normal flights: no events.
- Warm patches added to 30 flights: 97% found at 1 °C, and all found at 2 °C or
  more.
- Pressure steps of 0.3 hPa or more: all found.

## Related

- [Data pipeline](data-pipeline.md): how the stages fit together.
- [Clean](clean.md): the stage before this one, which flags bad readings.
- [Interpret](interpret.md): the stage after, which turns events into findings.
- [Session processing](session.md): uses the same method while the drone is on the
  ground, with its own limits.
- [Calibration](calibrate.md): the command that could check the temperature limit
  against a real heat source.
- [Fault verdict](health.md): combines the findings with the photo readings.
- [Stage rules](stage-rules.md): the rules every stage follows.
