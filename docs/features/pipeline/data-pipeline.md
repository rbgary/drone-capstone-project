<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.

This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the DPP switch removed from the app (every flight processed), no heat-source flights,
and PIPELINE_VERSION 5 (a finding's peak and sentence_template).

This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
(Claude Opus 5.5, Anthropic, 2026). It re-dates the doc against redesign v3 and records the DPP switch's move to Settings.

This file was modified on 11/26/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It re-dates the doc after PR #9 and PR #10; nothing in it changed.
-->

# Data pipeline

Last verified: 2026-12-24

The data pipeline turns a recorded flight into an answer: is anything unusual at
each inspection point, and what was it? It runs on the operator's laptop after
the drone has landed. The results appear in the desktop app and, once uploaded,
on the website.

This page explains the pipeline as a whole. Each part has its own doc:

| Doc | What it covers |
|---|---|
| [Clean](clean.md) | Stage 1: marks readings that can't be trusted |
| [Classify](classify.txt) | Stage 2: finds stretches that differ from what was expected |
| [Interpret](interpret.txt) | Stage 3: judges those stretches and describes them in words |
| [Session](session.txt) | Runs the same steps on the readings taken around the flights |
| [Results](results.txt) | Uploads the results and shows them on the website |
| [Fault verdict](health.txt) | Combines the results with the gauges and lights into one verdict |
| [Calibrate](calibrate.txt) | A command for measuring the limits with a real heat source |
| [Stage rules](stage-rules.md) | The rules for every stage, and how to add one |
| [Gauge photos](gauge.txt) | A separate pipeline that reads gauges from uploaded photos |

## Status

All three stages are finished and run automatically. What is missing:

- **The severity levels are provisional.** They are based on how much normal
  flights vary, not on a real heat source. The team decided on 2026-12-05 not to
  fly the heat-source tests, so there are no plans to confirm them.
- **Photos of equipment aren't classified as normal or faulty.** An unfinished
  classifier is on the branch `feat/image-model-stage`. It would judge each photo
  on its own, outside this pipeline. Reading gauges and lights from photos
  already works.
- **A job can't be cancelled from the app.** A waiting or running job stops only
  when the agent shuts down.

## How it works

```
recorded flight → clean → classify → interpret → result.json → website
```

1. **The flight lands.** The agent finishes writing the recording, then adds the
   flight to a queue.
2. **The agent processes it in the background,** one flight at a time. It loads
   the readings and the mission that was flown, and runs each stage once over the
   whole flight.
3. **The result is saved on the laptop.** Every inspection point gets a verdict:
   normal, anomaly, or insufficient data. Each unusual stretch becomes a
   "finding" that says what happened, when, where and how serious it is. A flight
   without a mission gets one verdict for the whole flight.
4. **The result is queued for upload** and appears on the website once it has
   been sent.

When a session ends, the agent also processes the readings taken between flights.

The desktop app shows results on the flight's page and after a flight on the
Control page. If a flight wasn't processed, or processing failed, you can start
it again from there.

### Where results are saved

These are inside the app's data folder, which
`backend/agent/dronedeck/paths.py` defines:

| Result | File |
|---|---|
| A flight | `results/<flight id>/result.json` |
| A session | `results/sessions/<session id>/result.json` |

### Running it yourself

From `backend/agent/`, with its virtual environment active:

| Command | What it does |
|---|---|
| `dronedeck process --flight <id>` | Processes one flight |
| `dronedeck process --session <id>` | Processes the readings around a session's flights |
| `dronedeck process --all` | Processes every flight and session that has no result, or one from an older version of the pipeline |
| `dronedeck process --fixture` | Processes the sample flight used in the tests |

Processing a flight again replaces its earlier result, both on the laptop and on
the website. `--all` skips flights with no readings, and can safely be run more
than once.

### If the app closes early

The next time the app starts, it finishes any processing that was interrupted. It
doesn't retry a flight that failed, because it would probably fail again for the
same reason. Each laptop processes only the flights it recorded, since only it
has all of their readings.

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/pipeline/contracts.py` | Defines the data passed between stages |
| `backend/agent/dronedeck/pipeline/sources.py` | Loads a recorded flight or session |
| `backend/agent/dronedeck/pipeline/runner.py` | Runs the stages in order and handles failures |
| `backend/agent/dronedeck/pipeline/compose.py` | Chooses which version of each stage to use |
| `backend/agent/dronedeck/pipeline/sinks.py` | Saves the result |
| `backend/agent/dronedeck/processing.py` | The queue that processes flights in the background |
| `backend/agent/dronedeck/session.py` | Adds flights and sessions to the queue, and resumes unfinished ones |
| `backend/agent/dronedeck/history.py` | Remembers which flights and sessions still need processing |
| `backend/agent/dronedeck/cli.py` | The `dronedeck process` commands; also queues results for upload |
| `backend/agent/dronedeck/api/rest.py` | Lets the desktop app fetch a result or start processing |
| `desktop/src/pages/control/DataPipeline.tsx` | Shows the results in the desktop app |

The tests and the sample flight are in `backend/agent/tests/pipeline/`.

## Why it's built this way

- **It runs on the laptop, not in the cloud.** The laptop has every reading as
  soon as the drone lands and doesn't need an internet connection. Supabase's
  cloud functions also allow only 2 seconds of processing time. Loading and
  saving are kept separate from the stages, so it could move to the cloud later
  without rewriting them.
- **It runs only after landing.** Judging results during a flight was tried and
  removed in November 2026, when the team decided to process only complete
  recordings.
- **It runs as a separate, low-priority process.** Flying the drone needs an
  update 50 times a second, and heavy work in the same program could delay one. A
  stage that crashes or freezes also can't affect the radio. Anything that takes
  longer than 15 minutes is stopped.
- **Each stage sees the whole flight, not one point at a time.** Something unusual
  can start while the drone is moving and end at an inspection point. Looking at
  each point alone would miss it.
- **Every flight is processed.** There used to be a switch to turn this off, known
  as the DPP switch. It was removed from the app on 2026-12-05 because results are
  always wanted. The agent's API can still turn it off for one session
  (`POST /session/processing`), but nothing in the app does.
- **Only the sensor readings decide a finding.** The drone has no camera, and a
  photo taken by hand never creates or changes one.
- **Limits are measured, not guessed.** Each one refers to a measurement file:
  `ml/sensor-faults/MEASUREMENTS.txt` for cleaning and
  `ml/anomaly-eval/MEASUREMENTS.txt` for classifying.
- **Findings work in either temperature unit.** Each one includes a version of its
  sentence with the temperatures left blank, so that the apps can fill them in as
  Celsius or Fahrenheit.

## Things to watch out for

- **A failed stage doesn't lose the flight.** The result is still saved, with the
  reason, and anything that couldn't be judged is marked "insufficient data" or
  "unknown". [Stage rules](stage-rules.md) lists what happens for each stage.
- **Take care when converting temperatures.** An actual temperature needs × 9/5
  + 32, but a *difference* between two temperatures needs only × 9/5.
- **Increase `PIPELINE_VERSION` when the result's format changes.** It is in
  `backend/agent/dronedeck/pipeline/__init__.py`. `dronedeck process --all` uses
  it to find older results that need processing again.
- **Nothing may start once the queue is closing.** A job started while the agent
  shuts down would keep running without it. Its result would never be recorded,
  so the flight would be processed again next time. This was a real bug, and
  `test_processing.py` now checks for it.
- **Tests must not process real flights.** Unfinished work resumes only when the
  agent actually starts, not when its code is imported. Setting
  `DRONEDECK_RESUME=0` turns this off, and the tests do so.
- **Only NumPy is needed to run the three stages.** OpenCV and Pillow are included
  for reading gauge photos. Don't use SciPy, ruptures or scikit-learn in a stage:
  they are only for testing and training.

## Related

The docs for each part are listed at the top of this page. Outside the pipeline:

- [Mission controller](../missions/mission-controller.txt): labels each reading
  with the inspection point where it was taken.
- [Telemetry stream](../backend/telemetry-stream.txt): defines the columns in a
  flight's recording.
- [Session history](../backend/session-history.txt): stores each flight's
  processing state, which is how unfinished work is found.
- [Sessions and modes](../backend/sessions-and-modes.txt): starts and ends the
  flights and sessions that are processed.
- [Agent API](../backend/agent-api.txt): the routes for results and processing.
- [Auto control](../desktop/auto-control.txt): shows the results after a mission.
- [Mission playback](../desktop/mission-playback.txt): finds and reads the same
  recordings to replay a flight.
- [Architecture](../architecture.txt): explains why the drone has no camera.
- [The original plan](../../plans/2026-10-09-data-pipeline-v2.txt): a record of
  how the pipeline was designed. Parts of it are out of date.
