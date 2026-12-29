<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only. Records that migrations 0024–0027 were applied to the hosted project.

This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records that the room temperature's unit is required, and
pipeline_findings.peak and sentence_template (migration 26).

This file was modified on 12/01/2026 with the assistance of Claude Code in VS Code
(Claude Sonnet 5.5, Anthropic, 2026). It records flight_health (the fault verdict).

This file was modified on 11/26/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records that migration 20261120000021 (a
flight's abort_reason is never 'none') is applied to the hosted project.

This file was modified on 11/24/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records gauge_batches and gauge_images, with the session and flight links
migration 20261124000023 adds.
-->

# Data model

Last verified: 2026-12-24 (against the code; the live database wasn't queried)

Everything online is stored in one Supabase database. The agent on the operator's laptop
writes what flights produce, and the website shows it. This doc explains what each table
is for, and how to change the database safely.

## Status

All 27 migrations (the numbered files that build the database) are applied to the live
project. Three groups of tables aren't fully used:

- `flight_health` is written, but
  [no web page shows it yet](../pipeline/health.md#adding-it-to-the-website).
- `zones`, `missions` and `predictions` belong to features that aren't connected.
- `gallery_albums` and `gallery_items` belong to a
  [gallery that was removed](../frontend/gallery.md).

## How it works

### Accounts and history

| Table | What it holds |
|---|---|
| `profiles` | One row per account, with its [role](accounts-and-roles.md) |
| `audit_events` | [Who did what](../backend/audit-trail.md). Rows are never changed |
| `notifications` | One row per operator for each `warning` or `critical` finding, created by the database |

### Sessions and flights

| Table | What it holds |
|---|---|
| `drones` | Each drone, identified by the hardware ID of its processor. This keeps the data apart when two people fly two drones |
| `sessions` | Who ran the session, with which drone and mode, and when |
| `session_samples` | The session's own readings, one per second, whether flying or not |
| `flights` | Each flight: its mode, how it ended, the height of the floor, and the room temperature at the start |
| `telemetry` | A flight's readings, 10 per second |
| `flight_plans` | The mission as it was really flown, for [playback](../desktop/mission-playback.md) |
| `flight_traces` | What the flight controls were doing, 10 times per second, also for playback |

### Results

| Table | What it holds |
|---|---|
| `pipeline_results` | One [processed result](../pipeline/results.md) per flight |
| `pipeline_session_results` | One result per session, for [its readings on the ground](../pipeline/session.md) |
| `pipeline_findings` | One row per finding. It belongs to either a flight or a session |
| `gauge_batches`, `gauge_images` | [Gauge photos](../pipeline/gauge.md) and what was read from them |
| `flight_health` | One [fault verdict](../pipeline/health.md) per flight |

### The public website

| Table | What it holds |
|---|---|
| `site_pages` | [Text that was edited](../frontend/site-pages-and-views.md#editing-the-text), for each page |
| `projects`, `project_members`, `team_members` | [Projects and the team](../frontend/portfolio.md) |
| `gallery_albums`, `gallery_items` | The removed gallery |

### Tables that nothing uses fully

| Table | What it was for |
|---|---|
| `zones` | Areas of the room. Only the sample data adds them. Maps of a flight's path still draw them |
| `missions` | Missions planned on the website. [Nothing flies them](../frontend/mission-planner.md) |
| `predictions` | Plant health for each zone. The model needs photos from the drone, which has no camera |

[Architecture at a glance](../architecture-at-a-glance.md) lists what isn't connected,
and why.

### Who writes what

- **The agent** writes everything about flights, sessions and results.
- **The website** writes the public website's content, and marks notifications as read.
  All of its changes go through `web/lib/mutations.ts`.
- **The database** creates profiles and notifications, and fills in the names on
  sessions and flights.

These tables send changes to open web pages straight away: `flights`, `telemetry`,
`missions`, `notifications`, `gauge_batches` and `gauge_images`.

### The hosted project

The live project is `tmswmgwomoabvftdreeb`. `CLAUDE.md` says who owns it.

The database moved there on 2026-11-16, from an older project that can no longer be
reached. The team has confirmed that the older flight data and accounts came across and
are shown properly. In a check on the day of the move, one photo from the removed
gallery was missing (`gallery/in-the-greenhouse/06.jpg`).

To connect with the Supabase command-line tool:

| Your connection | Which address to use |
|---|---|
| Your network has IPv6 | The direct connection |
| No IPv6, such as in WSL | The **Session pooler**: in the dashboard, open Connect → Session pooler (port 5432) |

The direct address only works over IPv6. Without it, the connection is refused. Give the
address to the tool with `--db-url`.

### Applying a migration

Run these from `backend/`:

1. Test the migration on the local database.
2. Run `supabase migration list` to compare the live project with the local files.
3. Run `supabase db push --dry-run` to see what would be applied. A push applies every
   migration that the live project's list lacks, not only yours.
4. Run `supabase db push`.
5. Update `web/types/database.ts` with `supabase gen types typescript --local`.

**Migrations 0024 to 0027 will probably be listed as missing, but they are applied.**
They were run by hand in the dashboard, which doesn't update the list. Running them
again does no harm.

### Main files

| File | What it does |
|---|---|
| `backend/supabase/migrations/` | Everything that builds the database, in order |
| `backend/supabase/seed.sql` | Sample data for a local database |
| `backend/supabase/checks/hosted_schema_check.sql` | Checks that a database has what migrations 0001 to 0019 create. It changes nothing |
| `backend/agent/dronedeck/sync/cloud.py` | Everything that the agent reads and writes |
| `web/lib/queries.ts`, `mutations.ts` | Everything that the website reads and writes |
| `web/types/database.ts` | The tables as TypeScript types. It doesn't have the gauge photo or fault verdict tables yet |

## Why it's built this way

**The laptop creates the IDs.** A flight without internet can then already link its
readings, findings and session together.

**A reading is identified by its flight and row number.** Sending the same reading twice
does nothing, so an upload can continue from the last row that the server has.

**Temperatures keep the unit that the operator chose.** The unit is saved with the row
and is required, because a number without one used to be treated as °C. The apps convert
it only [when they show it](../pipeline/results.md#choosing-c-or-f).

**Some links between tables aren't enforced.** Audit entries and gauge photos can arrive
before the flight they belong to, and shouldn't be refused for that.

**`abort_reason` is empty when a flight didn't end early.** Older versions of the agent
sent the text `none`, which was shown as "Aborted: none". The database now empties it
instead of refusing the row, because a refused upload would be retried forever.

## Things to watch out for

- **Never run `supabase db reset` on the live project.** It deletes everything.
- **Heights are already measured from the floor.** `flights.ground_z_m` is the floor's
  height at takeoff, and the agent has already subtracted it from every height.
  Subtracting it again gives wrong heights. It's needed because the floor measured
  between 0.85 and 1.40 m in the same room.
- **Updating `sessions` or `flights` fills in the owner again.** If the owner's profile
  doesn't exist, the name is erased. Before a migration that updates these tables, check
  for rows whose owner has no profile.
- **After creating tables by hand, run `notify pgrst, 'reload schema'`.** Until then,
  requests for a new table fail with a 404 error (`PGRST205`).
- **A local database contains made-up data.** Never use its row counts as real results.
- **Three columns in `pipeline_findings` are no longer used:** `evidence_frames`,
  `image_support` and `image_note`. They were for the camera. They can be removed once
  no laptop has an agent from before 2026-11-18.
- **Never save flight data in Git.**

## Related

- [Access rules](rls-and-grants.md): who can read and change each table.
- [Accounts and roles](accounts-and-roles.md): `profiles`, and how to make an operator.
- [Storage and backfill](storage-and-backfill.md): the files beside these tables.
- [Offline sync](../backend/offline-sync.md): the order in which the agent uploads.
- [Audit trail](../backend/audit-trail.md): what's recorded in `audit_events`.
- [Results on the website](../pipeline/results.md),
  [session processing](../pipeline/session.md), [gauge photos](../pipeline/gauge.md) and
  [fault verdict](../pipeline/health.md): what fills the result tables.
- [Playback](../desktop/mission-playback.md): reads a flight back from these tables.
- [Operator dashboard](../frontend/operator-dashboard.md): the web pages that show them.
- [Portfolio](../frontend/portfolio.md), [gallery](../frontend/gallery.md),
  [mission planner](../frontend/mission-planner.md) and
  [site pages](../frontend/site-pages-and-views.md): the website's own tables.
- [Architecture](../architecture.md): how the database fits into the whole system.
