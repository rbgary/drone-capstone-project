<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). Records that new accounts default to the viewer role.

This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept), and a former member's account address was removed;
documentation only.

This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the password fields' show/hide eye on web and desktop.
-->

# Accounts and roles

Last verified: 2026-12-24 (against the code; the live project's settings weren't checked)

One account works in both the desktop app and the website. This doc explains the two
roles, how to give someone access, and how signing in works.

## Status

| Part | Status |
|---|---|
| Signing in with email and password | Working in both apps |
| New accounts start as viewers | Working since 2026-12-09 |
| Signing in with Google | Never switched on. The button was removed on 2026-12-09 |

## How it works

### The two roles

| Role | What they can do |
|---|---|
| **Operator** | Everything a viewer can, plus register drones, record sessions and flights, upload gauge photos, read the audit trail, get notifications, and edit the public website |
| **Viewer** | Only read |

The role is saved in the `profiles` table. When someone signs up, the database creates
their profile and makes them a viewer. Anyone can sign up on the live project, so a new
account must not be able to change anything.

The account shared with graders is a viewer.

### Creating an operator

1. The person signs up, or you create their account in the Supabase dashboard.
2. Run this in the dashboard's SQL Editor:

```sql
update public.profiles set role = 'operator' where email = '<their email>';
```

Nobody can change their own role, because the database refuses it.

The sample account in a local database, `operator@dronedeck.local`, is a viewer too,
despite its name. To test operator screens locally, run the same command for it in the
local database.

### Signing in on the desktop

The desktop app needs internet to sign in, but not to fly afterwards. The agent keeps
the sign-in, and uploads what it recorded when the laptop is online again.

The address of the Supabase project and its public key are built into the app. The
environment variables `SUPABASE_URL` and `SUPABASE_ANON_KEY` can replace them.

The agent always answers within 25 seconds, even if Supabase doesn't. The window stops
waiting after about 60 seconds, and could then only say that the agent didn't answer.
The agent can say what went wrong, such as a network or firewall problem. If the late
sign-in then succeeds, the agent signs it out again on that computer only.

### Signing in on the website

The desktop app and the website keep separate sign-ins, so signing in to one doesn't
sign you in to the other. See
[Site pages and views](../frontend/site-pages-and-views.md#visitors-and-operators) for
where the website sends you afterwards.

### Turning on Google sign-in

This needs the owner of the Supabase project, because nothing in the code can do it:

1. In Google Cloud, create an OAuth client for a web application. Its redirect address
   is `https://tmswmgwomoabvftdreeb.supabase.co/auth/v1/callback`.
2. In Supabase, open Authentication → Providers → Google, and enter the client's ID and
   secret. Never save the secret in the project's files.
3. In Supabase, open Authentication → URL Configuration → Redirect URLs, and add
   `https://drone-capstone-project.vercel.app/auth/callback`.
4. Put the button back in `login-form.tsx`, where a comment describes how it worked. The
   page that Google returns to, `web/app/auth/callback`, is still there.

Do the first three steps before the last. While Google was off, the button sent people
to a page of raw error text.

### Main files

| File | What it does |
|---|---|
| `backend/supabase/migrations/20260916000001_init.sql` | The `profiles` table, and creating a profile at sign-up |
| `backend/supabase/migrations/20261209000027_profiles_default_viewer.sql` | Makes new accounts viewers |
| `backend/agent/dronedeck/sync/cloud.py` | The agent's sign-in |
| `desktop/src-tauri/src/lib.rs` | The project that the desktop app connects to |
| `desktop/src/components/PasswordInput.tsx` | The password field on the desktop, with a button to show the password |
| `web/components/ui/login-form.tsx`, `password-input.tsx` | The same on the website |
| `web/middleware.ts` | Asks for a sign-in on `/app` and `/admin` |

## Why it's built this way

**One account for both apps.** With two, one person's history would be split in the
audit trail.

**The project's address is built into the desktop app.** An installed app doesn't read
the settings of a terminal. When the address came only from the environment, operators
saw "sign-in is not configured" and couldn't fix it.

**The role is read from the database every time.** It isn't taken from anything that the
app sends, because that could be changed.

## Things to watch out for

- **The public key is safe to ship. The secret key is not.** The secret key ignores
  every access rule, so it must never be in the agent, the desktop app or the project's
  files.
- **A slow network must not sign anyone out.** If restoring a saved sign-in takes too
  long, the agent keeps it. It's only deleted when Supabase says that it has expired or
  been cancelled.
- **Sign out on one computer only.** Supabase's default is to sign the account out
  everywhere, including the website. The agent uses the `local` scope when it cleans up
  a late sign-in.
- **Never log a password or a raw sign-in error.** People see a message in plain words
  instead.
- **Unexpected agent errors must still reach the window.** The web framework's own error
  page lacks the headers that let the window read it, so it once looked as if the agent
  hadn't answered. `LocalCORS` now answers these errors, and writes the details to
  `agent.log`.
- **The first sign-in is slower if the Supabase library isn't loaded.** The agent loads
  it in the background when it starts. On an M-series Mac, this cut the first sign-in
  from 1.3 to 0.5 seconds.
- **When adding accounts straight to `auth.users`, use empty text in the token columns,
  not `NULL`.** With `NULL`, every sign-in fails with "Database error querying schema",
  which looks like a different problem. `backend/supabase/seed.sql` does it correctly.

## Testing a change

`tests/test_cloud_auth.py` (`backend/agent`) covers the time limit, late sign-ins,
restoring a sign-in and loading the library.

## Related

- [Access rules](rls-and-grants.md): what the database lets each role do.
- [Data model](data-model.md): the `profiles` table, and the names saved on sessions and
  flights.
- [Site pages and views](../frontend/site-pages-and-views.md): what visitors and
  operators see on the website.
- [The desktop app](../desktop/desktop-app.md): how the app starts the agent.
- [Agent API](../backend/agent-api.md): the sign-in address that the window calls.
