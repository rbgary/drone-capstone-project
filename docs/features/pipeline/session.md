<!--
This file was modified on 11/26/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It re-dates the doc after PR #9 and PR #10; nothing in it changed.
-->

# Session processing

Last verified: 2026-12-24

A session runs from Start session to End session, and records one reading a second
the whole time. Each flight has its own detailed result. This part of the
[data pipeline](data-pipeline.md) covers the rest: the times when the drone was
sitting on the ground before, between and after flights.

## Status

Finished and in use, in both Auto and Manual. The website shows a session's
result, and its database tables are in place on the hosted project.

**Not built:** the desktop app doesn't show whether a session's own processing has
finished. The state is saved in the session's `meta.json`, under `processing`.

The limits are **provisional**, for the same reason as
[the flight limits](classify.md#status).

## How it works

Processing starts when the operator ends the session, after the file of readings is
closed. If the app closes before it finishes, it runs again the next time the app
starts.

The readings go through the same stages as a flight, except that a different
classifier is used:

| Stage | Used for sessions |
|---|---|
| Clean | The same [cleaner](clean.md), set for one reading a second |
| Classify | `GroundClassifier`, saved in results as `ground@1` |
| Interpret | The same [interpreter](interpret.md), with wording such as "on the ground" |

You can also run it by hand:

```bash
dronedeck process --session <session id>
dronedeck process --all    # every flight and session without an up-to-date result
```

Results are saved in DroneDeck's data folder as
`results/sessions/<session id>/result.json`, then uploaded.

### How the ground classifier differs

It finds events the same way as [the flight classifier](classify.md), with these
differences:

| | Flight | Ground |
|---|---|---|
| Readings per second | 10 | 1 |
| Smallest temperature event | 0.8 °C | 1.0 °C |
| Smallest pressure event | 0.2 hPa | 0.2 hPa |
| Shortest block | 2 seconds | 10 seconds |
| Pressure corrected for height | Yes | No, the drone isn't moving |

Each stretch on the ground is compared with its own expected curve. Stretches
shorter than 30 seconds are skipped. So is anything during a flight or within 10
seconds of one.

### Main files

All paths are in `backend/agent/dronedeck/` unless they say otherwise.

| File | What it does |
|---|---|
| `pipeline/stages/classify/ground.py` | The ground classifier and its limits |
| `pipeline/sources.py` | Loads a session's readings and marks each as on the ground or flying (`LocalSessionSource`) |
| `pipeline/runner.py` | Runs the stages (`run_session`) |
| `session.py` | Queues the work when a session ends |
| `sync/results.py`, `sync/syncer.py` | Upload the result |
| `backend/agent/tests/pipeline/test_session.py` | Tests |
| `backend/supabase/checks/session_results_check.py` | Checks the database tables |
| `ml/session-eval/MEASUREMENTS.txt` | The measurement behind every limit |

## Why it's built this way

- **All data is processed, not only flights.** This was a project requirement: once
  a session starts, whatever it records should be checked.
- **Flights are left out.** They already have results with ten times as many
  readings. The cooling during a flight would also look unusual here.
- **The ground needs its own expected curve.** In flight the propellers cool the
  circuit board. On the ground the electronics warm it up.
- **The ground temperature limit is higher.** Normal ground readings vary by up to
  0.93 °C. With the flight limit of 0.8 °C, one normal session produced a false
  event.
- **Sessions have their own table, `pipeline_session_results`.** Their findings are
  marked with the scope `session` and don't belong to a flight. Deleting a session
  deletes them too.

## Things to watch out for

- **Don't assume 10 readings a second.** Any limit in seconds must use the
  `period_s` value passed to the stage. A fixed limit once marked every session
  reading as a gap, and described 14 seconds as 1.4.
- **A reading's number is its row in `samples.csv`, starting from 1.** The website
  uses it to highlight the right rows.
- **Height means something different on the ground.** It is the floor's position as
  measured by the positioning system, not a height above the floor. Findings don't
  mention it.
- **If the app closes during a flight, the flight has no end time.** The motors'
  thrust is then used to tell when the drone was flying.

## Testing a change

```bash
cd backend/agent && source .venv/bin/activate
pytest tests/pipeline/test_session.py
python ../../ml/session-eval/evaluate.py "<data folder>"    # add --grid to compare settings
```

The second command needs recorded sessions, which stay on the lab laptop. The last
results were no false events in 179 sessions. Every temperature change of 2 °C or
more, and every pressure step of 0.3 hPa or more, was found in the 31 sessions
they were added to.

## Related

- [Data pipeline](data-pipeline.md): the stages, and when processing runs.
- [Clean](clean.md), [classify](classify.md) and [interpret](interpret.md): the
  stages this reuses.
- [Stage rules](stage-rules.md): the rules every stage follows.
- [Results on the website](results.md): uploads and shows the session's result.
- [Session history](../backend/session-history.md): creates `samples.csv` and
  `meta.json`.
- [Sessions and modes](../backend/sessions-and-modes.md): starts and ends sessions.
- [Offline sync](../backend/offline-sync.md): uploads the result after the
  session's own record.
- [Data model](../supabase/data-model.md): the database tables.
