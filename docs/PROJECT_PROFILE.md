<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name, address and private
repo were removed; the retired private-experiments workflow is marked RETIRED, the
commit-identity note now matches CLAUDE.md, and the Vercel project serving the site is
recorded as confirmed.

This file was modified on 11/29/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records agent-tests on three machines.

This file was modified on 11/20/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It merges the 11/4 team-identity and attribution
rules with main's newer facts about the migrated repo.

This file was modified on 11/4/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It has each teammate commit as themselves, never
under a former member's identity, and credits AI assistance in file headers. -->

# Project profile

Last verified: 2026-12-24 (against the code; the settings on GitHub and Vercel weren't
checked)

A short reference for the repository: its parts, its checks, and how a change reaches
users. `CLAUDE.md` has the full rules, and wins if the two disagree.

## The repository

Everything is in one public repository, `github.com/rbgary/drone-capstone-project`. The
main branch is `main`.

| Folder | What it is | Built with |
|---|---|---|
| `backend/agent` | The agent, the only program that uses the drone's radio | Python 3.11 or later, FastAPI, cflib |
| `backend/supabase` | The database: its tables, access rules and starting data | Postgres, on Supabase |
| `web` | The website | Next.js 16, React 19, Tailwind 4, Zustand 5 |
| `desktop` | The desktop app, with the agent packed inside | Tauri 2, React 19, Vite 8, TypeScript 6 |
| `firmware` | A small app added to the drone's own software | C, on the drone |
| `ml` | Scripts that measured the data pipeline's limits. The automatic checks don't cover them | Python |
| `scripts` | Installing and setting up, on any system | Node |
| `docs` | The documentation. Start with [the index](README.md) | Markdown |

Some comments mention `doctor-portfolio`. It's a separate project that the website's
portfolio pages were copied from, and it isn't needed here.

## How the parts connect

- **Through Supabase**, when a delay doesn't matter. The website and the agent never
  talk to each other directly for this. The tables and access rules in
  `backend/supabase/migrations` are what they agree on.
- **Through the agent's own API**, for the desktop app. Flying by hand needs commands to
  arrive at once, all the time, so it never goes through the internet.

To follow a click to the code that handles it:

| App | The path |
|---|---|
| Website | A page or component, then `web/lib/queries.ts` to read or `web/lib/mutations.ts` to write, then Supabase |
| Desktop app | A page or component, then `desktop/src/lib/agent.ts`, then `backend/agent/dronedeck/api` |
| Agent | `api`, then `flight`, then cflib, the radio and the drone |

[Architecture](features/architecture.md) explains why it's built this way.

## Conventions

- **Units:** metres and seconds everywhere in the code. Feet appear only on the page. A
  temperature is saved in the unit the operator chose, together with that unit.
- **Errors:** the agent answers in words that can be shown to an operator, never with a
  raw error. See the [text rules](design/operator-text.md).
- **Access:** people sign in with Supabase, using an email address and a password. The
  database decides who can do what. Checks in the apps are only for convenience, because
  the website is public and the system controls a real drone.
- **Colours:** use the variables in `web/app/globals.css` and `desktop/src/styles.css`.
- **State:** on the website, Zustand holds only live values. Everything that must be
  kept is in Supabase.

## Checks

[Commands](features/development/commands.md#checks-before-merging) lists the checks for
each part. Report each one as passed, failed or skipped. The checks that need a drone
also need the radio and a charged battery, so in a cloud session they are always
skipped.

## How a change reaches users

1. Make the change on a short-lived branch. Commit under your own name, never someone
   else's.
2. Run the checks. When they pass, commit and push without waiting to be asked.
3. Open a pull request, and wait for the
   [checks on GitHub](features/development/releases.md#what-runs-on-github). They run
   only for the parts they cover, and none cover the website.
4. The repository's owner merges it with `gh pr merge <number> --squash --admin`. GitHub
   refuses a plain merge to `main`, and that's intended.

**Don't credit Claude in commit messages or pull requests.** Credit AI help in a comment
at the top of the file instead, as `CLAUDE.md` says.

**Keep one version of everything.** If a change replaces someone else's work, replace it
in the same pull request instead of keeping both.

| App | How it's released |
|---|---|
| Website | Vercel puts `main` online at `https://drone-capstone-project.vercel.app`. Its project is `drone-capstone-project`, in the team `drone-capstone`. The Root Directory must be `web` |
| Desktop app | Nothing is published. Everyone [builds their own copy](features/development/releases.md) |

## Things to check

**The protection on `main` may not have moved with the repository.** The "main: owner
only" rule was set on the old repository, before the move in November 2026. Nobody has
confirmed it on this one. The owner can check under Settings → Rules → Rulesets.

## Related

- [Architecture at a glance](features/architecture-at-a-glance.md): the whole system on
  one page, and what isn't connected yet.
- [Commands](features/development/commands.md): every command.
- [Releases](features/development/releases.md): installing, and the checks on GitHub.
- [The /feature skill](features/development/skills.md): how to build a change with
  Claude Code.
- [Preferences](design/PREFERENCES.md): the project's standing rules.
