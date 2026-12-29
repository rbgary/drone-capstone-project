# Access rules

Last verified: 2026-12-24 (against the code; the check scripts weren't run)

The database decides who can read and change what. The website and the agent also check
roles, but only to show the right buttons and messages. Anyone can reach the website,
and it's part of a system that flies a real drone, so nothing is allowed unless a rule
says so.

## How it works

### Two things are needed

Each kind of access needs both of these, and they are separate:

| Part | What it decides | Without it |
|---|---|---|
| **Grant** | Whether signed-in users can use the table at all | "Permission denied" (error 403) |
| **Policy** | Which rows they can read or change. This is called row-level security, or RLS | No rows are returned, and new rows are refused |

### Who can do what

| Who | Read | Write |
|---|---|---|
| **Not signed in** | The public website's content only: published projects and albums, the team, and page text | Nothing |
| **Viewer** | Almost everything recorded by flights, but not the audit trail | Their own profile, but not their role. They can also add audit entries under their own name |
| **Operator** | The same, plus the audit trail and drafts | See below |

What operators can write depends on the table:

| Tables | What operators can do |
|---|---|
| Sessions | Add and update their own |
| Session readings, playback plans and traces | Add to their own sessions or flights. Never change or delete |
| Audit trail | Add entries under their own name. Never change or delete |
| Drones, flights | Add and update, but not delete |
| Telemetry | Add only |
| Results, findings, gauge photos and fault verdicts | Add and update anyone's. Findings and gauge photos can also be deleted |
| Website content, zones | Everything |
| Missions from the website | Add their own, and update anyone's. Never delete |
| Predictions | Add only |

Everyone can read only their own profile and their own notifications. The only change
they can make to a notification is to mark it as read.

### Names on sessions and flights

Sessions and flights show who ran them. The database fills in the name and email from
`profiles` each time the row is saved, and ignores anything the app sends. This way, the
website can show every owner without letting everyone read every profile.

### Main files

The rules are in `backend/supabase/migrations/`. Each newer table has its rules in the
same migration that creates it. These set up the rest:

| Migration | What it does |
|---|---|
| `0002_rls` | The first rules, and `is_operator()`, which most rules use |
| `0003_grants`, `0004_revoke_platform_defaults` | Remove Supabase's default grants and add only what's needed |
| `0006_sessions_audit_identity` | Sessions and the audit trail |
| `0014_session_samples_grants` | The grants that 0013 forgot |
| `0015_owner_identity` | The names on sessions and flights |

## Why it's built this way

**The agent signs in as the operator.** It never has the secret key, which ignores every
rule. The agent is part of the desktop app, so anyone who downloaded the app would have
the key too.

**The default grants are removed first.** The live project gave signed-in users full
access to every new table, but a local database didn't. Migration 0004 makes them the
same.

## Things to watch out for

- **Add the grant and the policy together.** This has gone wrong twice: `drones` and
  `session_samples` both had policies but no grant, so every request was refused.
- **Remove grants that nothing uses.** A grant without a policy does nothing, until
  someone adds a policy later and opens more than they meant to.
- **After adding a table, check its grants on the live project too.** It can look right
  locally while the live project allows more.
- **Test what's allowed as well as what's refused.** A missing grant and a working rule
  both refuse, so a test that only checks for refusals proves nothing.
- **A refused update isn't an error.** The database just changes no rows. Code that
  updates something should check that a row really changed.

## Testing a change

Each script signs in as test users and checks both what's allowed and what's refused.
Every check must pass. They delete the rows they made, except that `rls_check.py` can
leave its own behind (see below).

| Script, in `backend/supabase/checks/` | What it covers |
|---|---|
| `rls_check.py` | Drones, sessions, flights, telemetry and the audit trail (15 checks) |
| `owner_check.py` | The names on sessions and flights |
| `results_check.py` | Results and findings |
| `session_results_check.py` | A session's own results |
| `notifications_check.py` | Notifications |
| `playback_check.py` | Plans and traces for playback |

There's no script yet for gauge photos, fault verdicts or the public website's tables.

All of them except `rls_check.py` need the local database (`supabase start`), because
they create their own users. `rls_check.py` can also be run on the live project, with a
real operator's account:

```bash
SUPABASE_API=https://<ref>.supabase.co \
SUPABASE_ANON=<public key> SUPABASE_SERVICE=<secret key> \
CHECK_EMAIL=<operator email> CHECK_PASSWORD=<password> \
python backend/supabase/checks/rls_check.py
```

`rls_check.py` asks the API to delete its rows but doesn't check that it worked. A local
database refuses, so the rows stay there. After running it on the live project, look for
a drone called "test drone" and remove what's left in the dashboard.

**Two scripts still assume that new accounts are operators.** Migration 0027 made them
viewers:

- `rls_check.py` signs in as the sample account unless you name another. Make that
  account an operator first, as described in
  [Accounts and roles](accounts-and-roles.md#creating-an-operator).
- `owner_check.py` tries to make its own users operators in a way that the local database
  refuses. Expect it to fail until it sets the role in SQL, as `results_check.py` does.

Both points come from reading the code, and haven't been confirmed by running the scripts.

`rls_check.py` was last run on a live project on 2026-09-16, when all 15 checks passed.
That was before the database moved to its current project.

## Related

- [Data model](data-model.md): the tables that these rules protect.
- [Accounts and roles](accounts-and-roles.md): the two roles, and how to make someone an
  operator.
- [Storage and backfill](storage-and-backfill.md): files have their own rules.
- [Audit trail](../backend/audit-trail.md): the history that nobody can change.
- [Portfolio](../frontend/portfolio.md): pages whose safety depends on these rules.
- [Commands](../development/commands.md): how to run the local database and the checks.
