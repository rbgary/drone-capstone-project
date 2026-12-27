<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). Records that the website does not show the verdict yet, and the order to add it with more time. Migrations 0024 and 0025 are now applied to the hosted project.

This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the desktop mission report and the unsaved verdict.

This file was created on 12/01/2026 with the assistance of Claude Code in VS Code
(Claude Sonnet 5.5, Anthropic, 2026). It records the fault verdict.
-->

# Fault verdict

Last verified: 2026-12-24

Answers one question for each flight: is the machine faulty? It combines five
readings into one verdict, and gives the reasons.

| Reading | Where it comes from |
|---|---|
| Temperature | The drone's sensor, through the [findings](interpret.md) |
| Air pressure | The drone's sensor, through the findings |
| Pressure gauge | [Photos](gauge.md) |
| System status gauge | Photos |
| Indicator lights | [Photos](lights.md) |

## Status

| Part | State |
|---|---|
| Working out the verdict | Finished. It runs by itself once a flight's data and photos are ready |
| Desktop app | Finished. It is on the **Report** tab of each flight |
| Database table | Finished, and in place on the hosted project. A real flight's verdict was saved there in December 2026 |
| Website | **Not built.** No page reads the verdict |

Still to confirm:

- **How accurate the verdict is.** In test flights with a real fault created on the
  test machine, the verdict was right most of the time (December 2026). The number of
  flights, the type of fault and the wrong verdicts weren't recorded, so the rules are
  still provisional.
- **The learned model's answer on a real flight.** Building the installed app checks
  that the model loads. Nobody has recorded seeing its answer saved, and the app
  doesn't show it. To check, look for a value in `ml_state` in the flight's
  `flight_health` row.

### Adding it to the website

This was left until after the final submission. Saving a real flight's verdict has
been confirmed, so the remaining steps are:

1. Create verdicts for older flights, on the laptop that recorded each one, using
   `POST /health/flights/<flight id>/run?force=true`.
2. Add a query in `web/lib/queries.ts`, and show the verdict and its reasons on the
   flight's page.
3. Only then run `dronedeck process --all`. It replaces saved results and can't be
   undone, so first back up the laptop's data folder and the three results tables.

## How it works

Each reading is given a level: `ok`, `warning`, `critical` or `missing`. The verdict
is the first of these that applies:

| Verdict | When |
|---|---|
| `fault` | Any reading is critical, or at least two different readings are a warning |
| `suspect` | One reading is a warning |
| `insufficient_data` | Nothing is wrong, but a reading is missing |
| `ok` | All five were read and none is a problem |

The levels come from limits that already exist:

- **Temperature and air pressure** use the severity of the flight's findings. A
  slight finding (`info`) counts as `ok`.
- **Gauges** use their own ranges. Danger counts as critical.
- **Lights** are critical if any photo shows a red one, and `ok` if both are green.

If several photos show the same gauge, the worst reading is used.

### When it runs

It runs once everything for the flight is ready:

- the flight's result has been uploaded
- at least one batch of photos has been uploaded for it
- every photo in its batches has been read

Whichever of these finishes last starts it. The verdict is saved as one row in the
`flight_health` table. Running it again replaces that row.

The mission report in the desktop app asks for the verdict whenever the readings or
photos change. **Decide now with what's here** runs it without waiting, and counts
anything not ready as missing. If the verdict can't be saved online, the report
still shows it and says so.

### The learned model

A second opinion is worked out from the same five readings, and saved beside the
verdict in columns starting with `ml_`. It gives the probability of a fault. It
never changes the verdict, and the two can disagree.

> **It was trained on made-up data.** There were no labelled faults to learn from, so
> a script generated 3,000 example flights. Its scores show that the method works,
> not that it can recognise a fault in the real machine. Any page that shows an
> `ml_` value must say this.

Only the `dronedeck health` command shows it at the moment. It is a set of decision
trees, trained with scikit-learn but run with NumPy alone, so scikit-learn isn't
needed in the installed app.

To train it again, install `ml/fault-demo/requirements.txt` and run:

```bash
python ml/fault-demo/fault_demo.py --export
```

It should be replaced once there are real labelled flights. The suggestion is 30 to
50 or more of each kind, with some days kept aside for testing.

### Trying it by hand

This reads files and photos, and never connects to the drone:

```bash
dronedeck health --photos photos/ --flight <flight id>
dronedeck health --photos photo.png --temperature ok --pressure warning
dronedeck health --temperature critical --json
```

`--temperature` and `--pressure` stand in for a flight's findings. The command exits
with 1 for a fault, 2 if the flight's result can't be read, and 0 otherwise.

### Main files

Paths are in `backend/agent/dronedeck/` unless they say otherwise.

| File | What it does |
|---|---|
| `pipeline/health.py` | The rules |
| `flight_health.py` | Decides when to run, collects the readings and saves the verdict |
| `pipeline/faultml.py`, `pipeline/models/` | The learned model |
| `sync/syncer.py`, `gauge_worker.py` | Start it when a result or batch is finished |
| `api/rest.py` | `GET /health/flights/<id>` and `POST /health/flights/<id>/run` |
| `desktop/src/pages/flights/MissionReport.tsx` | Shows the verdict |
| `backend/supabase/migrations/20261201000024_flight_health.sql`, `20261202000025_flight_health_ml.sql` | The table |
| `ml/fault-demo/fault_demo.py` | Trains the learned model |

## Why it's built this way

- **Rules decide, not a trained model.** A model can't be properly trained or checked
  without a set of flights labelled as faulty or healthy.
- **It adds no new limits for a reading.** The gauges and findings already have
  their own. The only new number is that two different warnings make a fault.
- **Missing never counts as OK.** The cost is that a flight whose photos don't show
  readable lights can never be `ok`.
- **Several warnings from the same reading count once.** Two photos of the same
  gauge are not two separate signs of a fault.
- **The verdict is for the whole flight, not each inspection point.** Photos are
  linked to a flight, but not to a point.
- **The agent works it out and pages only display it.** This keeps a single copy of
  the rules.
- **It isn't queued for upload like other data.** It can always be worked out again
  from the stored readings. If the laptop is offline at the wrong moment, the
  verdict stays missing until something runs it again.

## Things to watch out for

- **Photos uploaded without a flight never get a verdict.**
- **A problem here must not stop uploads or photo reading.** Errors are logged and
  the rest carries on.
- **`pipeline/health.py` must not import flight, session, API or sync code.** A test
  checks this.
- **In the code and database, a light's `on` value means green.** See
  [Indicator lights](lights.md#how-it-works).
- **The learned model uses an event's average difference, while the rules use its
  peak.** This is one reason they can disagree.

## Testing a change

```bash
cd backend/agent && source .venv/bin/activate
pytest tests/pipeline/test_health.py tests/pipeline/test_faultml.py tests/test_flight_health.py
```

## Related

- [Classify](classify.md) and [interpret](interpret.md): produce the temperature and
  air pressure findings.
- [Gauge photos](gauge.md) and [indicator lights](lights.md): produce the photo
  readings.
- [Calibration](calibrate.md): could check the temperature limits this relies on.
- [Data pipeline](data-pipeline.md): processes the flight first.
- [Stage rules](stage-rules.md): how to add a trained model, and the rule about new
  dependencies.
- [Results on the website](results.md): the pages where the verdict could be shown.
- [Playback](../desktop/mission-playback.md): describes the flight page that
  holds the report.
- [Agent API](../backend/agent-api.md): the routes.
- [Offline sync](../backend/offline-sync.md): starts the verdict after a result is
  uploaded.
- [Data model](../supabase/data-model.md): the `flight_health` table.
