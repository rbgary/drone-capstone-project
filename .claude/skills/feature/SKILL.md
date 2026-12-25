---
name: "feature"
description: "Build or change something in DroneDeck, or rewrite its docs, while checking what else in the project is affected and keeping the feature docs clear and easy to read. Use for any feature work, multi-file change, change to shared code, or documentation work, even if the request doesn't mention docs or impact."
---

# Feature work on DroneDeck

Do the following:

> $ARGUMENTS

This skill has two goals: notice what a change affects before it becomes a
bug, and leave behind docs that the next developer can read easily.
CLAUDE.md holds the project's rules and wins wherever it disagrees with this
skill.

If the task is only about documentation, do step 1, then go to
"Rewriting an older doc" in step 5, then step 6.

## 1. Find where the work starts

- Read `docs/README.md`, the index of all docs, and open the doc for the
  feature this work touches. If the feature is new, find the closest one.
- Read the code too. If the doc and the code disagree, the code wins. Say
  that the doc was out of date.
- Note which flight invariants in CLAUDE.md apply. Each one prevents a
  failure that has already happened.
- For anything a person sees on screen, read `docs/design/layout.txt` and
  `docs/design/operator-text.txt`.

To tell whether a doc is out of date, check whether the code it names has
changed since its "Last verified" date:

```
git log --oneline --since="<last verified date> 23:59" -- <files>
git status --short -- <files>
```

If nothing is listed, the doc is current, however old the date is. If changes
are listed, or the doc has no date, compare it with the code before relying
on it.

## 2. Check the impact and agree on a plan

List what the change could affect. Look in four places:

- **The doc's Related section.**
- **The code:** search for whatever imports, calls or reads what you're
  changing. Docs can miss connections.
- **Copies:** search for `PARITY: <path>` naming a file you're changing, and
  check whether that file has a `PARITY:` line itself. A bug in one copy is
  often in the other.
- **Connections between the apps,** which an import search won't find:
  - A database change (`backend/supabase/migrations/`) can affect the website
    (`web/lib/queries.ts`, `web/lib/mutations.ts`), the agent
    (`backend/agent/dronedeck/sync/`), and who is allowed to see the data.
  - A change to the agent's API (`backend/agent/dronedeck/api/`) can affect
    the desktop app (`desktop/src/lib/agent.ts`) and the website's pages that
    talk to the agent.

For each one, ask: **does this change alter anything it relies on?** If so,
check what depends on that one too. When unsure, count it as affected. Report
the result briefly, including what you ruled out:

```
Impact check (before)
- desktop/src/lib/agent.ts: affected. It reads the field being renamed.
- pipeline/session.txt: affected. It describes the same field.
- web/lib/queries.ts: not affected. It never reads this route.
```

Then present a short plan and **wait for approval before changing anything.**
Raise any disagreement or open question now. Split a large change into phases;
more than about eight affected items usually means it's larger than it looked.

If the request says the plan is already agreed, don't ask again. Continue
unless the impact check found something the plan missed.

## 3. Build

Build what was agreed, and reuse existing code before writing something new.
Then run the checks listed under "Commands" in CLAUDE.md for each part you
changed, and report each one as passed, failed or skipped. Hardware tests need
the drone, so without it they are skipped, not passed.

If you copy and adapt existing code, add this line to the new file's header
comment, with the source's path from the project root:

```
PARITY: web/lib/theme.ts
```

Keep that exact form, because step 2 searches for it. Then check the new code
for names, labels and comments left over from the original. If the same code
is being copied for the third time, suggest sharing it instead.

## 4. Check the impact again

Repeat the check against what actually changed, and report only what's new or
different. After a bug fix, say whether each copy has the same bug.

Don't change something outside the agreed plan. List it and let the developer
decide, since some differences are deliberate.

## 5. Update the docs

If the change doesn't affect how anything behaves (a refactor, a rename,
styling, or a fix that restores what the doc already says), say "docs need no
change" and correct only file paths that moved.

Otherwise:

- Update the feature's doc to describe how it works now. Edit the existing
  text instead of adding a history of changes; git keeps the history.
- Write each connection in the Related section of both docs.
- For a new feature, create `docs/features/<area>/<name>.md` from the template
  below and add a line for it to `docs/README.md`.
- Set "Last verified" to today only if you compared the whole doc with the
  code. A wrong date is worse than an old one.

### Who the docs are for

The reader is a developer who is new to this project and has never spoken to
the people who built it. Write the way you'd explain it to them in person:

- Use plain, complete sentences. Explain a technical term or project name the
  first time it appears.
- Explain why before how. The code already shows how.
- Give the current state only. Leave out who asked for something, branch and
  pull request names, and what the text used to say, unless a reader needs it
  to understand a decision.
- Keep everything that would cause a mistake or lost time if it were missing:
  rules and limits, exceptions, the reasons for decisions, measurements that
  back them up, and work that is unfinished or untested.
- Leave out repetition, filler, and details that are obvious from the code.
- Let the feature decide the length. Simplify the wording, never the facts.
  Split a doc when it covers separate topics, not just because it's long.

### Template

Leave out any section that has nothing worth saying.

```markdown
# Feature name

Last verified: YYYY-MM-DD

One or two sentences on what this feature does and who uses it.

## Status

What works, what is unfinished, and what has not been tested on a real drone.
Leave this out if everything is finished and tested.

## How it works

The approach in plain language. Name the main files by their path from the
project root. Add subheadings if there are several parts.

## Why it's built this way

Decisions that could have gone another way, and the reason for each.

## Things to watch out for

Rules and surprises, and what goes wrong if they're ignored.

## Related

- [Other feature](other-feature.md): what connects them, in one sentence.
```

### Example

Before, from an older doc:

```
• STUCK IS COUNTED ACROSS A GAP: a frozen sensor that loses a row is still
  frozen (hampel@1's 23 misses).
```

After:

```markdown
A sensor that keeps repeating the same value is marked as stuck, even if some
readings are missing in between. The previous cleaner didn't do this, and it
missed 23 of the faults we planted to test it.
```

The rule, the reason and the measurement are all still there. Only the
shorthand is gone.

### Rewriting an older doc

Older docs are dense `.txt` files. Rewrite them as Markdown when asked to, or
offer to when your work already changes most of one. For each doc:

1. Read all of it and compare it with the code. If you can't confirm a
   statement, keep it and say so in your report. Never guess.
2. Rename it with `git mv <name>.txt <name>.md`, then rewrite it using the
   template. Keep any notes about AI assistance at the top, inside an HTML
   comment (`<!-- -->`) so they don't show on the page.
3. Search the whole project for the old file name and update each reference,
   including the ones in code comments and in `docs/README.md`. Leave
   `docs/plans/` and finished tickets in `docs/handoffs/` alone, since they
   are records of past work.
4. Compare the new version with the old one, section by section. Every rule,
   limit, reason, measurement and unfinished item should still be there or be
   left out on purpose. List what you left out in your report.

Work on one area at a time so that each set of changes can be reviewed.

## 6. Commit

Follow the "Git" section of CLAUDE.md. Once the checks pass, commit and push
the branch without asking again. Changes reach `main` through a pull request,
which only the repository owner can merge.

Commit as the developer, with no Claude co-author or footer lines. Instead,
credit AI assistance in a comment at the top of each file it changed (in a
skill file like this one, below the settings block).

Finish with a short summary: what changed, the result of each check, and
anything left for the developer to do.
