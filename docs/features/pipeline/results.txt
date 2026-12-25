This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records every temperature in the reader's unit, and a finding's template (migration 26).

This file was modified on 11/26/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It re-dates the doc after PR #9; nothing in it changed.

================================================================================
RESULTS ON THE WEB — every processed flight's result and findings uploaded,
shown on the session and flight pages, and notified
Last verified: 2026-11-26 on docs/stale-pass (main 48d41aa) — re-read against backend/agent/dronedeck/cli.py after PR #9 (it adds thermal-test only; process and mission-report unchanged). Before that, 2026-11-18 on feat/no-camera — the camera removed from the
web (Phase 6a): web typecheck, lint and build; tests/test_results_upload.py
(no image columns sent); migration 20261118000020 APPLIED to the hosted
project and checked there read-only; on the local stack all 20 migrations
from scratch and every check (rls 15, results 11 sending the image columns,
session_results 12 sending none, notifications 16, owner 10, playback 20,
hosted_schema_check 49 true); the session, flight, processed-session and
processed pages rendered against a planted flight with an OLD-style finding
(frames, image_support, a camera note) and a new one — both findings shown,
no camera text anywhere, and looked at by the owner in a browser. 2026-11-15 — the agent half: no frames uploaded.
2026-10-24 — the manual section, the download and the paged listing: web typecheck, lint and build; lib/frame-zip.ts run for real in Node
against a local server (progress, a missing file reported, the manual name,
cancel, index.csv, the zip's own CRC check). NOT yet seen in a browser against
the hosted data. 2026-10-11 — re-read after sync/cloud.py changed for playback (#109); it only gained the playback upload and reads; the results upload is unchanged. Before that:
2026-10-09 against web/processed-data — the real agent client
uploading a planted warm patch to the local Supabase stack; /app/processed and
/app/processed/<session> in a browser at 390 and 1440 px in both themes (43 of
43 readings of the stretch tinted, the tooltip on hover of a row and on focus
of a frame); the hosted database read for the owner's 2026-10-09 flight (its
result uploaded, 0 findings).
SOURCE: backend/agent/dronedeck/sync/results.py
================================================================================

--------------------------------------------------------------------------------
STATUS  (Last verified: 2026-10-09)
--------------------------------------------------------------------------------
  agent     BUILT — queued by `dronedeck process`, uploaded by the syncer.
            Since pipeline "4" (2026-11-15) a result carries no frames; since
            2026-11-18 a finding is sent without the retired image columns
            (evidence_frames, image_support, image_note)
  database  migration 20261118000020 (image_support optional) APPLIED to
            the hosted project 2026-11-18 — the agent that sends no image
            columns is safe to ship. A database WITHOUT it refuses every
            finding from this agent (the results wait in the outbox)
  web       NO CAMERA (2026-11-18): no frames, no Original / Enhanced, no
            camera note, for old results as for new — old camera evidence is
            not to stay on the website (the team, 2026-11-16). The images
            stay in the bucket. Photos taken by hand: Phase 6b
  database  BUILT — migrations 20261009000015 (owners), 0016 (results), 0017
            (notifications); proved on the local stack, APPLIED to the
            hosted database 2026-10-09 and checked there read-only (tables
            answer; 188 sessions and 187 flights backfilled with owners;
            anonymous 401)
  web       BUILT — Processed data (/app/processed, per session), the session
            and flight pages, the bell, /app/notifications
  backfill  BUILT — `dronedeck process --all` (flights recorded before
            processing, or by an older pipeline)
  session   BUILT — a session's own result (migration 20261009000018,
            Kind.SESSION_RESULTS); NOT YET applied to the hosted database
  NOT BUILT email or push to a phone (in-app and desktop only, by choice)

--------------------------------------------------------------------------------
1. WHAT IT IS
--------------------------------------------------------------------------------
The owner's ask: on the web, the dirty data against the clean (and, until
the camera went in 2026-11, the grayscale frame against the enhanced), what
it means — grouped by session (a session is
the superset of its flights) — and notifications that stay until read.
Then (2026-10-09, after a flight whose processed data could not be found): a
PAGE OF ITS OWN for the processed data, every anomaly listed with its readings
and what it means, and the anomalies HIGHLIGHTED in the readings table, the
meaning on hover.

--------------------------------------------------------------------------------
2. WHERE IT LIVES
--------------------------------------------------------------------------------
backend/agent/dronedeck/sync/results.py       result.json → rows
backend/agent/dronedeck/sync/syncer.py        _send_results (LAST in a pass)
backend/agent/dronedeck/sync/cloud.py         upsert_result, upsert_findings,
                                                delete_findings_except
backend/agent/tests/test_results_upload.py
backend/agent/dronedeck/cli.py                `process --all` (_process_all)
backend/supabase/migrations/20261009000016_pipeline_results.sql
backend/supabase/migrations/20261009000017_notifications.sql
backend/supabase/migrations/20261118000020_findings_without_camera.sql
backend/supabase/checks/results_check.py, notifications_check.py
web/lib/pipeline.ts                             the result's JSON, read safely
web/components/processing/                      findings, flight processing,
                                                signal panel (raw vs clean)
web/components/operator/notifications.tsx       provider and bell
web/app/app/notifications/                      every notification
web/app/app/processed/page.tsx                  Processed data: all anomalies,
                                                the sessions with processed flights
web/app/app/processed/[id]/page.tsx             one session's processed data
web/components/ui/hint.tsx                      the anomaly tooltip
web/components/ui/raw-readings.tsx              rows tinted, jump-to list
web/lib/queries.ts                              getProcessedOverview,
                                                getStretchReadings
web/app/app/sessions/[id]/page.tsx, web/app/app/flights/[id]/page.tsx

--------------------------------------------------------------------------------
3. DECISIONS
--------------------------------------------------------------------------------
• LAPTOP FIRST, THEN UP (CLAUDE.md invariant 6): result.json is the record;
  the outbox (Kind.RESULTS) uploads it once the flight's own rows are up —
  not its log file, which may be waiting on file storage
  (../backend/offline-sync.txt, FILE STORAGE NEVER HOLDS BACK THE ROWS): the
  result, the findings, and the retraction of findings a re-process no
  longer makes. Nothing here waits on file storage: a result carries no
  frames since pipeline "4".
• TWO TABLES: pipeline_results (the whole result per flight, replaced on
  re-process) and pipeline_findings (one row each, ids made on the laptop).
• NOTIFICATIONS ARE ROWS, made by a database trigger per operator for each
  warning-or-worse finding FIRST inserted — persistent until read, never
  twice; Realtime only delivers them at once. Each operator reads and marks
  only their own.
• THE PAGES: findings first (sentence, when, where, change); then per
  flight the verdicts, what was cleaned, and per signal a Clean / Raw switch
  with the stretches shaded and named; on the session page every flight's
  raw telemetry beside its 1 Hz vitals. "Zone health"
  (greenhouse) is gone; the predictions table stays.
• THE CAMERA, REMOVED (2026-11-18, no-camera Phase 6a). Gone from every
  page: the frames on a finding and its camera note; the Camera and
  "Captured manually" sections (FrameGallery.tsx: Original / Enhanced / Side
  by side, frames outlined by the anomaly they were taken during, "Select to
  download" as one zip built in the browser by lib/frame-zip.ts); the Frames
  row of a flight's processing; and a click on a chart showing the frame
  nearest that moment (2026-10-11). Phase 6b adapts the gallery and the zip
  for photos — from git, `git show 4a3c6f4:web/components/flight/
  FrameGallery.tsx` and `…:web/lib/frame-zip.ts` (with the paged listAll /
  signAll of lib/queries.ts, and the fflate dependency).
• PROCESSED DATA IS A PAGE OF ITS OWN (/app/processed, in the sidebar): every
  anomaly, worst first, each card carrying its readings (at most 10 of the
  stretch: first, last, the peak, evenly between — measured, expected, the
  difference; the stored value too when it differs, i.e. pressure), and its
  meaning; "What counts as an anomaly"
  in the classifier's own numbers; then the sessions with processed flights.
  Per session (/app/processed/<id>): the anomalies, each processed flight's
  processing and EVERY reading. The session and flight
  pages keep everything too and link here.
• MARKS — COLOUR IS THE DATA, DEPTH IS HOW SEVERE (the owner, 2026-10-09).
  Everything highlighted is a mark (web/lib/pipeline.ts): an ANOMALY (a
  finding — temperature orange, pressure blue) or a FAULT (the cleaner's flags
  merged into spans — a sensor fault purple, position and battery teal, lost
  time purple on the time cells). The tint deepens with severity (14 %
  slight, 28 % warning, 48 % critical — text measured ≥ 6.4:1 on the deepest,
  either theme); the severity's shape (● ▲ ■) and its word are always beside
  it, and the meaning is a tooltip on hover, keyboard focus or a tap (hint.tsx,
  WCAG 1.4.13). The same key everywhere: the readings, the error table, the
  charts' bands (components/ui/mark-legend.tsx).
• THE READINGS TABLE (components/ui/raw-readings.tsx): the columns the pipeline
  processes by default, grouped (Reading · Position · Power · Temperature ·
  Pressure) — "Show all columns" adds the ones it only stores. 25 rows a page,
  every row visible, every page the same height but the last; only a narrow
  screen scrolls sideways, the reading's number held in place. A mark tints
  only the cells it is about.
• THE ERROR TABLE (components/processing/error-table.tsx, "What went wrong"):
  one row per anomaly or flagged span, in time order, "N s later" between
  spans; only the value columns a row is about are filled (and only those a
  table needs are shown); Show opens the readings at it. On the flight page,
  each flight of a session, and the session's own result.
• A SESSION'S OWN RESULT (session.txt) sits beside its flights': its findings
  "on the ground", its error table, its one-a-second readings and charts.
• "NO ANOMALIES" IS AN ANSWER, not an absence: a processed flight with none
  says so, distinct from "not processed".

--------------------------------------------------------------------------------
4. INVARIANTS
--------------------------------------------------------------------------------
• Results go LAST in a sync pass: a database without the tables never stalls
  sessions, flights or vitals.
• A finding's start_index/end_index are telemetry `index` values, inclusive
  (the agent's Reading.index) — the readings table tints exactly those rows.
• Every recorded flight before 2026-10-09 is normal: `process --all` over the
  lab laptop's 171 flights found 0 anomalies (166 processed, 5 with no
  readings). A page of anomalies needs a real heat source — the hand-warmer
  flights still owed (interpret.txt).
• A missing table is said on the page ("apply migration …"), never shown as
  an error or as nothing.
• Re-processing replaces: one finding (same id), one notification (proved
  with the real client on the local stack).
• Check scripts clean up as the database owner and prove it: this project
  revokes the platform's default privileges, so service_role cannot delete
  over the API — a cleanup through it silently leaves rows behind (found
  2026-10-09).

--------------------------------------------------------------------------------
5. RELATED
--------------------------------------------------------------------------------
depends-on        data-pipeline.md
                  result.json, written by `dronedeck process`
depends-on        interpret.txt
                  the findings uploaded and notified
depends-on        ../backend/offline-sync.txt
                  the outbox and the order of a sync pass
depends-on        ../supabase/data-model.txt
                  pipeline_results, pipeline_findings, notifications
consumed-by       ../frontend/operator-dashboard.txt
                  Processed data, the session and flight pages, the bell,
                  /app/notifications
depends-on        session.txt
                  the session's own result, uploaded beside its flights'
shares-data-with  ../../design/components.txt
                  the readings table, the error table, the mark legend


--------------------------------------------------------------------------------
IN THE READER'S UNIT (2026-12-05)
--------------------------------------------------------------------------------
Every temperature on the web is shown in the unit the READER chose, °C or °F;
what is stored is unchanged (flights.temp_unit, telemetry.temp_unit).

  the choice     a cookie, dronedeck-temp-unit (web/lib/temperature.ts) — not
                 localStorage like the theme, because the pages draw their
                 numbers on the server. Read by getTempUnit()
                 (lib/temperature-server.ts); set by <TempUnitToggle>
                 (components/ui/temp-unit-toggle.tsx), which then asks for
                 the page again (router.refresh). Absent, °C.
  the toggle     in the header of the dashboard, Flights, a flight, a session,
                 Processed data and a session's processed data, Compare and
                 Live. Flipping one sets it for every page.
  converted      readings (± 32) and differences (× 9/5, × 5/9 — a finding's
                 change, the heat offset, the rate of change, a track's noise,
                 the anomaly minimum on Processed data) kept apart: tempRowsIn
                 for the tables and charts, figures() in the finding cards,
                 the fitted curves in FlightProcessing.
  findings       said from sentence_template (interpret.txt, pipeline v5) by
                 findingSentence; a point's reasons and a mark's tooltip
                 follow (reasonIn, marksOf). A finding from before v5 is shown
                 as written, with "Figures in °C, as recorded." Notifications
                 copy the sentence when made; /app/notifications says it again
                 from the finding (getFindingsByIds), the copy as fallback.
  the columns    pipeline_findings.peak and .sentence_template — migration
                 20261205000026_findings_in_any_unit.sql. AN AGENT WORKS
                 WITHOUT IT: PostgREST refuses the unknown columns (PGRST204)
                 and the agent sends the findings again without them
                 (sync/cloud.py NEW_FINDING_COLUMNS) — they reach the web
                 with their sentence as written. Apply it, then run
                 `dronedeck process --all` on each laptop for older flights.
                 NOT YET APPLIED to the hosted project (owner: Kevin).
