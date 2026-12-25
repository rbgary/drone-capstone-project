<!--
This file was modified on 11/29/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It lists the two gauge photo actions.
-->

# Audit trail

Last verified: 2026-12-24 (against the code; the database checks weren't run)

The audit trail records every action an operator takes and every time the safety guard
steps in. Each entry has the person who was signed in, the drone, the session, the time
and how it ended. The agent writes the entries, and the web dashboard shows them.

## How it works

| Group | Actions |
|---|---|
| Signing in | `sign_in`, `sign_out` |
| Session | `session_start`, `session_end`, `session_retry`, `mode_changed`, `checks`, `area_confirmed` |
| Tests | `health_test`, `drone_reset` |
| Flying | `program_run` (the hover test), `mission_run`, `manual_arm`, `manual_flight`, `land`, `emergency_stop` |
| Safety | `guard_abort`, with the reason |
| Data | `processing_set`, `processing_run` |
| Gauge photos | `gauge_photos_uploaded`, `gauge_photos_declined`, with the operator's reason |

A mission has two `mission_run` entries: one when it starts, with the plan and the
tuning, and one when it ends, with the points that were completed.

Each entry has one of four results:

| Result | Meaning |
|---|---|
| `ok` | It worked |
| `refused` | The system said no, for example because a check failed |
| `failed` | It was tried, and went wrong |
| `aborted` | The guard or the operator ended it early |

Older entries can contain actions that no longer exist, such as `prop_test`,
`capture_set` and `camera_capture`. The database accepts any text, so they still show.

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/audit.py` | The list of actions, and writing an entry |
| `backend/agent/dronedeck/session.py` | Records most of them |
| `backend/supabase/checks/rls_check.py` | Checks the database's access rules |

The table is `audit_events`, created by the sixth migration in
`backend/supabase/migrations/`.

## Why it's built this way

**Entries are saved on the laptop before anything is sent.** A flight without internet
is still fully recorded.

**An entry doesn't depend on any other record.** It stores the ids as plain values, with
no links that the database enforces, so it can be uploaded first even when its flight
isn't there yet.

**Nobody can change or delete an entry**, including operators. A record that can be
edited proves nothing.

**The name comes from the sign-in, not from the app.** A page on the same computer can't
pretend to be someone else.

## Things to watch out for

- **The database needs both a permission and a rule for each kind of access.** A rule
  without the permission gives "permission denied". A permission without a rule is
  worse: it does nothing until someone adds a rule later, and then opens access by
  accident. This table once had one for updates, which was removed.
- **Run `rls_check.py` after changing the access rules**, on the hosted database as well
  as a local one. Every check must pass. It creates its own rows and deletes them.
- **Never record a password or the raw text of a sign-in error.**

## Testing a change

`TestAudit` in `tests/test_sync.py` (`backend/agent`) covers saving and uploading the
entries, and `tests/test_session.py` covers when they are recorded.

## Related

- [Offline sync](offline-sync.md): uploads the entries, before everything else.
- [Sessions and modes](sessions-and-modes.md): the actions that are recorded.
- [Flight safety](flight-safety.md): the reasons behind `guard_abort`.
- [Gauge photos](../pipeline/gauge.md): the two photo actions.
- [Mission controller](../missions/mission-controller.md): the start and end of a
  mission.
- [Pages and windows](../desktop/pages-and-windows.md): the Command log, which looks
  similar but isn't saved.
- [Data model](../supabase/data-model.md): the table.
- [Access rules](../supabase/rls-and-grants.md): what stops anyone changing an entry.
