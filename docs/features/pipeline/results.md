<!--
This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records every temperature in the reader's unit, and a finding's template (migration 26).

This file was modified on 11/26/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It re-dates the doc after PR #9; nothing in it changed.
-->

# Results on the website

Last verified: 2026-12-24

After the [data pipeline](data-pipeline.md) processes a flight, its result is
uploaded so the team can see it on the website. This doc covers the upload, the
pages that show results, and the notifications about serious findings.

## Status

Finished and in use. The database tables are in place on the hosted project.

**Not built:**

- Inspection photos and the [fault verdict](health.md) don't appear on the website.
  They are only in the desktop app.
- There are no email or phone notifications. This was a choice.

**To confirm:** older results may show temperatures only in the unit they were
recorded in. To fix a laptop's older flights, run `dronedeck process --all` on it.
There is no record of this having been done. It replaces saved results and can't be
undone, so make a backup first, as described in
[Fault verdict](health.md#adding-it-to-the-website).

## How it works

### Uploading

1. The pipeline saves `result.json` on the laptop. This file is the main record.
2. The upload waits until the flight's own record is in Supabase.
3. The result goes into `pipeline_results`, one row for each flight. Each finding
   gets its own row in `pipeline_findings`.
4. If a flight is processed again, its result and findings are replaced. Findings
   that no longer apply are removed.

A [session's own result](session.md) is uploaded the same way, to
`pipeline_session_results`.

### The pages

| Page | What it shows |
|---|---|
| Processed data (`/app/processed`) | Every finding, worst first, and each session with processed flights |
| One session's processed data (`/app/processed/<session id>`) | Its findings, how each flight was processed, and every reading |
| Session and flight pages | The same results beside the rest of the session or flight |
| Notifications (`/app/notifications`) | Every notification, also reached from the bell |

Each finding on the Processed data pages includes up to 10 of its readings, with the
measured value, the expected value and the difference. "No anomalies" and "not
processed" are shown as different answers.

Two tables are used throughout:

- **Readings** shows every reading, 20 to a page. **Show all columns** adds the
  columns that the pipeline doesn't use.
- **What went wrong** has one row for each finding, or run of flagged readings, in
  time order. **Show** jumps to those readings.

### Highlight colours

The colour shows the kind of data. A darker shade means it is more serious.

| Colour | Meaning |
|---|---|
| Orange | Unusual temperature |
| Blue | Unusual pressure |
| Purple | A sensor fault, or time lost between readings |
| Teal | A position or battery problem |

A shape and a word always appear as well, so nothing depends on colour alone. The
meaning also appears on hover, keyboard focus or tap.

### Notifications

When a `warning` or `critical` finding is first added, the database creates a
notification for every operator. It stays until that operator reads it. Operators
can only see and mark their own.

### Choosing °C or °F

Each reader can switch between °C and °F at the top of the pages that show
temperatures. The choice applies to every page. Stored data doesn't change.

A finding's sentence is filled in from its template, in the chosen unit. Findings
made before 2026-12-05 have no template, so they appear as they were written. If
that isn't the unit the reader chose, a note says "Figures in °C, as recorded" (or
°F).

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/sync/results.py` | Turns `result.json` into database rows |
| `backend/agent/dronedeck/sync/syncer.py` | Decides when to send them |
| `web/lib/pipeline.ts` | Reads results safely, and defines the highlights |
| `web/lib/temperature.ts`, `web/lib/temperature-server.ts` | Convert temperatures and remember the choice |
| `web/components/processing/` | Findings, charts and the What went wrong table |
| `web/components/ui/raw-readings.tsx` | The readings table |
| `web/components/operator/notifications.tsx` | The bell |
| `backend/supabase/migrations/20261009000016_pipeline_results.sql`, `20261009000017_notifications.sql` | The tables and the notification rule |
| `backend/supabase/checks/results_check.py`, `notifications_check.py` | Check the database rules |

## Why it's built this way

- **The laptop's copy comes first.** An upload can fail and be tried again, but a
  flight can't be repeated.
- **Results are sent after flights, sessions and readings.** If a database is missing
  the results tables, the more important data still gets through.
- **The database creates the notifications, not the website.** An operator who was
  offline still sees them at the next sign-in, and processing a flight again doesn't
  notify anyone twice.
- **The temperature unit is saved in a cookie.** The pages are built on the server,
  which can read a cookie but not the browser's local storage.
- **Processed data has its own page.** After one flight, nobody could find its
  processed results.
- **Camera images were removed from every page**, including for old flights, when the
  camera was taken off the drone. The old image gallery is in Git history, at commit
  `4a3c6f4`, and could be adapted if inspection photos are added to the website.

## Things to watch out for

- **A lack of findings is normal.** When 171 flights from the lab laptop were
  processed on 2026-10-09, 166 gave no findings and 5 had no readings. Seeing real
  findings would need a real heat source.
- **A finding's first and last reading numbers are both included** in its stretch.
  The readings table highlights exactly those rows.
- **Convert differences without adding 32.** The change shown in a finding is a
  difference. Its measured value isn't.
- **An older database can still accept findings.** If the columns for `peak` and the
  sentence template are missing, the agent sends the findings without them.
- **Check scripts must clean up using the database owner's account.** The service
  account isn't allowed to delete these rows, so test data is left behind without an
  error.

## Related

- [Data pipeline](data-pipeline.md): creates the result.
- [Interpret](interpret.md): writes the findings and their severity.
- [Session processing](session.md): creates a session's own result.
- [Fault verdict](health.md): the plan for adding the verdict to the website.
- [Operator dashboard](../frontend/operator-dashboard.txt): the pages these results
  appear on.
- [Offline sync](../backend/offline-sync.txt): the upload order and retries.
- [Data model](../supabase/data-model.txt): the database tables.
- [Components](../../design/components.txt): the readings table, What went wrong table
  and colour key.
