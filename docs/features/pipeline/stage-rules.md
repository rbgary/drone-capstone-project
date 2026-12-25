# Data pipeline stage rules

Last verified: 2026-12-24

The data pipeline turns a recorded flight into a result for each inspection
point. It has three stages, each of which can be replaced without touching the
others. This doc explains the rules every stage must follow and how to add a
new one. Comments and docs refer to the rules by number.

## How it works

```
readings → clean → classify → interpret → result.json
```

| Stage | What it does | What it returns |
|---|---|---|
| Clean | Marks readings that can't be trusted | The same readings, plus a list of flags |
| Classify | Finds stretches that differ from what was expected | A label of normal, faulty or unknown, and the stretches it found |
| Interpret | Judges what was found and puts it into words | One verdict per inspection point, plus any findings |

Each stage runs once and receives the whole flight, including the parts between
inspection points, because a problem can begin at one point and end at another.
Every reading says which point it was taken at, or none if the drone was
moving.

The exact types are defined in `backend/agent/dronedeck/pipeline/contracts.py`.
If this doc and that file disagree, the file is right. Changing a type there
affects every stage, so agree on it with the team first and update this doc at
the same time.

## The rules

An automatic test, `backend/agent/tests/pipeline/test_conformance.py`, checks
rules 1, 3, 5 and 6 for the clean and classify stages. Rules 2 and 4 were
mostly about camera images, which the drone no longer takes. The numbers have
not been reused.

1. **Depend only on the input.** Don't use the network, the database or other
   flights, and don't import the agent's flight, session, API or sync code.
   This lets the pipeline run in its own process, away from the code that is
   flying the drone.
2. *Retired.*
3. **Never change or delete a reading.** The clean stage only adds flags, and
   later stages skip what was flagged.
4. **Only write files inside `ctx.workdir`.** No stage writes files at the
   moment, so this isn't tested.
5. **The same input must give the same output.** Fix any random seed.
6. **An inspection point with no readings is a normal result, not an error.**
   Stages must accept a whole flight, a single point or no readings at all.
7. **When something can't be judged, say why.** Return "unknown" with a reason.
   If the stage can't run at all, raise `StageError` with a message the
   operator can understand. Never hide an error.
8. **Use metres, seconds and hPa.** Temperatures arrive in whichever unit the
   operator chose (`ctx.temp_unit`), so convert them yourself. A temperature
   *difference* is only multiplied by 9/5; the 32 is not added. Include the unit
   in the name of any figure you return, such as `temp_max_c`.
9. **Change the stage's `version` whenever its output could change.** Each
   result records which versions produced it.
10. **Write to the log, not the screen.** Use
    `logging.getLogger(__name__)`, never `print`.
11. **Agree with the team before adding a dependency.** Everything a stage
    imports is packed into the desktop app; OpenCV alone took the agent from 43
    to 86 MB. Training code in `ml/` isn't shipped, so it can use anything.
12. **Measure how long the stage takes on the lab laptop** and include it in the
    pull request. The targets are under 0.2 seconds per point to clean and under
    2 seconds per point to classify.

Never guess a limit or threshold. Measure it on real flights and write the
measurement beside it in the code.

## When a stage fails

A failing stage never loses the flight. The failure is recorded in the result,
and the pipeline continues as far as it safely can:

| Stage that failed | What happens |
|---|---|
| Clean | Nothing is analysed, and every point is marked "insufficient data". Readings that nobody checked shouldn't be judged. |
| Classify | The label becomes "unknown", with the reason. |
| Interpret | Every point is marked "insufficient data", with the reason. |

A stage that breaks the rules, for example by changing a reading or skipping a
point's verdict, is treated as if it had failed.

After a flight lands, the agent runs the pipeline as a separate, low-priority
process, one flight at a time. A flight that takes more than 15 minutes is
stopped and marked as failed. If the whole command fails, the last line it
printed is shown to the operator as the reason, so make it readable.

## Adding or replacing a stage

1. Create your class in the stage's folder under
   `backend/agent/dronedeck/pipeline/stages/`, and give it a `name` and a
   `version`.
2. For a cleaner or classifier, add it to the list in
   `backend/agent/tests/pipeline/conformance.py` so that the rules are tested
   against it.
3. Change the matching line in `backend/agent/dronedeck/pipeline/compose.py` to
   use your class.
4. Run `dronedeck process --fixture` to try it on the sample flight, then
   `dronedeck process --flight <id>` on a real one. Read your stage's output in
   `result.json`.
5. Run the agent's checks listed in `CLAUDE.md`, then open a pull request.

If the shape of the result changes, also increase `PIPELINE_VERSION` in
`backend/agent/dronedeck/pipeline/__init__.py`.

## Adding a trained model

Put the model file in `backend/agent/dronedeck/pipeline/models/` and describe it
in `MODELS.json` in the same folder. The existing entry shows the fields:
version, checksum, what it was trained on, license, input, output and
threshold.

- Keep model files under 20 MB.
- Never commit the training data. Commit a CSV that lists the files instead,
  with each one's label, angle, session and date.
- The one model in use today is stored as plain numbers and runs with NumPy. The
  original plan was to store models in the ONNX format, but the agent doesn't
  include the software to run ONNX files. Adding it falls under rule 11.

## Related

- [Data pipeline](data-pipeline.txt): the whole pipeline, when it runs and where
  results go.
- [Clean](clean.txt), [Classify](classify.txt) and
  [Interpret](interpret.txt): the stages in use today, which follow these
  rules.
- [Session](session.txt): runs the same stages on the readings taken around the
  flights.
- [Fault verdict](health.txt): has the trained model, and follows rule 11.
