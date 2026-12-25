This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). Records that the website does not show the verdict yet, and the order to add it with more time. Migrations 0024 and 0025 are now applied to the hosted project.

This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the desktop mission report and the unsaved verdict.

This file was created on 12/01/2026 with the assistance of Claude Code in VS Code
(Claude Sonnet 5.5, Anthropic, 2026). It records the fault verdict.

================================================================================
HEALTH — is the machine faulty? One verdict from temperature, pressure, the two
gauges and the lights
Last verified: 2026-12-02 on fault-model-health — the LEARNED model added (section 8);
ruff, mypy and the full agent suite (1630) green. Before that, 2026-12-01 — the full agent
suite (1604) green, incl. tests/pipeline/test_health.py (30) and tests/test_flight_health.py (23:
the trigger, the store against a fake Supabase, the routes). NOT run: migration
20261201000024 on any database (the owner applies it); the real client against the hosted
project; a real fault; a real flight with its photos; the pasted normal temperature and
pressure series through blocks@1 (only a summary of it was pasted).
SOURCE: backend/agent/dronedeck/pipeline/health.py
================================================================================

--------------------------------------------------------------------------------
STATUS  (Last verified: 2026-12-05)
--------------------------------------------------------------------------------
  agent     BUILT — assess(findings, gauge_rows, analysed=) -> HealthVerdict, a pure function
  agent     BUILT — `dronedeck health`, to try it by hand (section 6); runs by itself
            when a flight's data is all up (section 7); GET/POST /health/flights/{id}
  supabase  BUILT, APPLIED 2026-12-09 — public.flight_health, migration 20261201000024,
            on the hosted project (supabase/data-model.txt). Not yet seen: a real
            flight's verdict arriving there
  agent     BUILT, ON SYNTHETIC DATA — a learned model runs beside the rules (section 8)
  supabase  BUILT, APPLIED 2026-12-09 — migration 20261202000025 adds its columns to flight_health
  web       NOT BUILT — no website page reads flight_health; the combined verdict is shown
            only in the desktop app's mission report. The website's Results shows the sensor
            pipeline (a verdict per point, findings), not the photos.
            WITH MORE TIME (2026-12-09, deferred past the final submission so nothing
            untested reached graders): 1. apply 20261201000024/25 to the hosted project
            (done 2026-12-09) and confirm one real flight's verdict uploads; 2. backfill
            past flights (POST /health/flights/{id}/run, forced, on the laptop that holds
            each flight); 3. add a web view of flight_health (a query in web/lib/queries.ts,
            the verdict and its reasons on the flight and Results pages); 4. only then
            `dronedeck process --all`, after snapshotting the laptop's data folder and the
            three results tables — it overwrites results and has no undo.
  desktop   BUILT (2026-12-05) — the mission report, the first tab of each flight
            (Flights › session › flight › Report; pages/flights/MissionReport.tsx):
            progress, the verdict, the five checks (each "from the drone" or "from
            photos"), each point, the chart with what was found shaded. It asks
            POST /health/flights/{id}/run whenever the readings or photos change;
            "Decide now with what's here" sends ?force=true. The photo window's last
            button, "Open the mission report", opens that tab.
  agent     BUILT (2026-12-05) — a verdict Supabase cannot keep is STILL RETURNED:
            compute() catches the CloudError from health_save and answers
            {"status": "computed", "stored": false, "store_error": ...}. So the report
            works before migrations 24 and 25 are applied; it says "not saved online
            yet" in one muted line. Checked 2026-12-05: flight_health is missing on the
            hosted project (PGRST205).
  web       NOT BUILT — read flight_health once it exists
  NOT BUILT any check against a REAL fault: the project has no labelled fault runs

--------------------------------------------------------------------------------
1. WHAT IT IS
--------------------------------------------------------------------------------
One verdict per flight from five readings: the flight's temperature and pressure
findings (blocks@1 then findings@1), the pressure gauge and system status gauge
of its photos, and the two lights. Each reading becomes evidence: ok, warning,
critical or missing. Then, in this order:
  fault              any critical, OR warnings from two DIFFERENT sources
  suspect            warnings from one source
  insufficient_data  nothing wrong but a source is missing
  ok                 all five read, none worse than ok
It says why: HealthVerdict.reasons, worst first, missing evidence last.

--------------------------------------------------------------------------------
2. WHERE IT LIVES
--------------------------------------------------------------------------------
backend/agent/dronedeck/pipeline/health.py          assess(), Evidence, HealthVerdict
backend/agent/dronedeck/pipeline/faultml.py          the learned model, numpy only; features_of, predict
backend/agent/dronedeck/pipeline/models/            fault-ml-*.json (the trees) and MODELS.json
ml/fault-demo/fault_demo.py                         trains it on synthetic flights and --export
backend/supabase/migrations/20261202000025_flight_health_ml.sql   its columns
backend/agent/dronedeck/flight_health.py            when it is ready, gathering, storing, the two hooks
backend/agent/dronedeck/sync/cloud.py               health_inputs / health_save / health_get
backend/agent/dronedeck/sync/syncer.py              on_result_sent: after a flight's result is up
backend/agent/dronedeck/gauge_worker.py             on_batch_done: after a batch is read
backend/agent/dronedeck/api/rest.py                 GET and POST /health/flights/{flight_id}
backend/supabase/migrations/20261201000024_flight_health.sql   the table, RLS, grants
backend/agent/dronedeck/cli.py                      cmd_health: `dronedeck health`
backend/agent/tests/pipeline/test_health.py         the rules, the command, and that it imports no flight code
backend/agent/tests/test_flight_health.py           the trigger, the store, the routes

--------------------------------------------------------------------------------
3. DECISIONS
--------------------------------------------------------------------------------
• RULES, NOT A LEARNED MODEL. There are no labelled fault runs (classify.txt:
  "NO ML MODEL for the sensors"), so a model could be neither trained nor
  checked. Runner-up: logistic regression or an isolation forest, once labelled
  faults exist.
• NO NEW READING THRESHOLD. The owner asked for the thresholds to be determined;
  the data given (one normal sample) can fix where normal ends, not where a
  fault begins, and the project had already measured them: the gauge bands
  (pressure ok <=200, warning <=400, danger to 600 kPa; system status ok <=30,
  warning <70, danger to 100: gauge.txt) and the findings' severities (info /
  warning at 1.6 C or 0.4 hPa / critical at 4.0 C or 1.0 hPa: interpret.txt, which
  marks them PROVISIONAL). Only the COMBINATION is new: FAULT_WARNING_SOURCES = 2.
  Provisional too.
• A LIT LIGHT IS HEALTHY, A DARK ONE IS THE FAULT (the owner, 2026-12-01). A dome
  known to be off is critical: one is enough, not both.
• MISSING IS NEVER OK. An unreadable gauge, a light that is unknown or not in the
  photo, no photos at all, a flight never analysed: each is missing evidence, and
  with nothing else wrong the verdict is insufficient_data. A fault still stands
  when other sources are missing. Cost: a flight whose photos show no readable
  lights can never be ok.
• ONE SOURCE COUNTS ONCE. Two photos with the pressure gauge in warning, or two
  temperature warnings, are one source: a suspect, not a fault.
• SEVERAL PHOTOS: the worst of each source stands. One dark light or one danger
  needle in any photo is enough. Conservative, and the light reader is not
  reliable (lights.txt).
• DERIVED, SO NOT QUEUED. The verdict can always be rebuilt from the tables it
  reads, so it has no outbox record: a hook that finds the agent offline is made
  up by the next trigger or a manual run. Cost: if the last event is lost
  offline, the row stays missing until then.
• THE AGENT COMPUTES, THE PAGES READ. One copy of the rules (Python), not a
  second in the web. The agent signs in as the operator and writes it under the
  operator-only policy; every signed-in user reads.
• A BATCH OF NO FLIGHT HAS NO VERDICT: photos uploaded on the web by themselves,
  with no flight_id, never trigger it.
• THE LEARNED MODEL IS SHIPPED ON SYNTHETIC DATA, AT THE OWNER'S CALL (2026-12-02), so
  a demo could run in the product: stored beside the rules, labelled, never the
  verdict. Runner-up: keep it in ml/ until real labelled flights exist.
• PER FLIGHT, NOT PER POINT. gauge_images carries session_id and flight_id but no
  inspection point, so the photos cannot be tied to a point.
• AN info FINDING IS NOT A WARNING: an event beyond any normal wander, short of 2x.

--------------------------------------------------------------------------------
4. INVARIANTS
--------------------------------------------------------------------------------
• A pure function. It imports no flight, session, api or sync code
  (test_health.py runs the import in a fresh interpreter), so the gauge pipeline's
  own rule (gauge/__init__.py) is not broken by calling it from either side.
• Units are the stages' business: findings carry their severity already judged
  in the flight's unit (interpret.txt), so nothing here converts degrees.
• A hook never raises into the syncer or the gauge worker: a failed verdict is a
  log line, an unapplied migration says which one to apply, and neither stops
  results uploading or photos being read (tests/test_flight_health.py).
• Flagged readings never reach it: blocks@1 drops them (classify.txt).

--------------------------------------------------------------------------------
6. TRYING IT  (dronedeck health; reads files and photos, never connects)
--------------------------------------------------------------------------------
  dronedeck health --photos images/ --flight <id>     a flight processed on this laptop
  dronedeck health --photos photo.png --result result.json
  dronedeck health --photos images/IMG_1862.png --temperature ok --pressure warning
  dronedeck health --temperature critical --json
--flight reads <results dir>/<id>/result.json (dronedeck process --flight <id>);
--temperature and --pressure (ok | warning | critical) stand in for a flight, and
override that signal of one. --photos reads each photo now, which takes a while
per photo. With no flight and no simulated level, temperature and pressure are
missing, and the verdict says so. Exit code: 1 for a fault, 0 for anything else,
2 when the result file cannot be read.

--------------------------------------------------------------------------------
7. WHEN IT RUNS BY ITSELF, AND WHAT IT WRITES  (flight_health.py)
--------------------------------------------------------------------------------
  flight lands -> result processed and uploaded (Syncer) --\  whichever comes LAST
  photos taken -> uploaded, every batch read (GaugeWorker) -/  runs the model
READY = the flight's pipeline_results row is up AND the flight has at least one
photo batch (gauge_batches.flight_id) AND every batch is read (none uploading,
queued or processing). Otherwise it WAITS and the route says for what. It reads
pipeline_findings (scope 'flight' only: a session's ground findings are not the
flight's) and the 'done' gauge_images of the flight's batches, and upserts ONE
row into public.flight_health: state, evidence (the five readings), reasons,
photo_count, health_version, computed_at. Computing again replaces the row.
POST /health/flights/{id}/run asks for it now; ?force=true runs it on whatever is
there (missing readings count as missing: insufficient_data).

--------------------------------------------------------------------------------
8. THE LEARNED MODEL, BESIDE THE RULES  (faultml.py; added 2026-12-02)
--------------------------------------------------------------------------------
Whenever the rules run (section 7) the learned model runs on the same five readings,
and its answer goes in the same flight_health row: ml_probability, ml_state (faulty |
healthy, at 0.5), ml_model (name@version), ml_trained_on, ml_features. `state` stays
the RULES' verdict. The two can disagree, and both are shown.

*** TRAINED ON SYNTHETIC DATA. *** No labelled fault flights exist, so ml/fault-demo/
fault_demo.py makes 3000 up (anchored to the project's measured bands and the light
reader's habit of saying "unknown") and the model learns THAT generator's idea of a
fault. ml_trained_on says 'synthetic'; every page that shows ml_* must say so. Its
scores on that data (F1 ~0.9) are the method's, not the machine's. Replace the model
when real labelled flights exist (the plan: 30-50+ per class, faults planted
deliberately, a held-out set chosen by day, labels written first).

  * What it is: a gradient-boosted decision-tree classifier (scikit-learn
    HistGradientBoostingClassifier, 100 trees, depth 4), exported as arrays
    (pipeline/models/fault-ml-<version>.json, listed with a checksum in MODELS.json)
    and run with numpy alone: scikit-learn is NOT in the agent or the installer
    (stage-rules.md, rule 11). `fault_demo.py --export` refuses to write the file
    unless the numpy predictor matches scikit-learn to 1e-9 on every training flight;
    the file carries 40 scikit-learn answers that tests/pipeline/test_faultml.py checks.
  * Its five inputs (features_of): temp_dev_c and pressure_dev_hpa, the largest event's
    departure (0 when the flight had none, a normal flight's wander being under the
    events' minimum; °F converted to C; None when not analysed); pressure_gauge_kpa and
    system_gauge, the highest readable needle over the photos; lights_off, the most
    lights any photo shows off. None = missing, which the model handles natively.
  * Retraining: `python ml/fault-demo/fault_demo.py --export` (needs scikit-learn and
    matplotlib: ml/fault-demo/requirements.txt). A new file is a new version.
  * It never raises into the verdict: a model that cannot load, or breaks, leaves the ml_*
    columns null and the rules' verdict is stored as before. `dronedeck selftest` fails a
    frozen build that lost the file (the spec's datas carry the models folder).
  * `dronedeck health` prints it under the rules' verdict; --json has a "learned" object.
  * NOT RUN: the frozen build (PyInstaller) with the model inside; migration 25 on any
    database.

--------------------------------------------------------------------------------
5. RELATED
--------------------------------------------------------------------------------
depends-on        classify.txt
                  the events, and the minimums the severities are measured against
depends-on        interpret.txt
                  the findings and their severities: its two temperature and pressure inputs
depends-on        gauge.txt
                  the pressure and system status gauge states, per photo (gauge_images rows)
depends-on        lights.txt
                  detail.lights, per photo: both domes should be ON
depends-on        data-pipeline.md
                  the flight's FlightResult, which is where the findings come from
depends-on        ../backend/agent-api.txt
                  GET and POST /health/flights/{flight}, behind the control token
depends-on        ../backend/offline-sync.txt
                  the syncer's on_result_sent, after a flight's result is up
shares-data-with  ../supabase/data-model.txt
                  public.flight_health (its ml_* columns too), and the pipeline_findings
                  and gauge_images it reads
depends-on        calibrate.txt
                  the thresholds it would measure; until then these are PROVISIONAL
