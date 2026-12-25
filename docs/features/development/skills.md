# The /feature skill

Last verified: 2026-12-24

`/feature` is a set of written instructions that Claude Code follows when
someone builds, changes or documents part of this project. It is stored in the
repository, so everyone who opens the project in Claude Code has it, with
nothing to install.

## How to use it

In Claude Code, type `/feature` followed by what you want, in your own words:

```
/feature add a low-battery warning to the Flights page
/feature rewrite the docs in docs/features/pipeline/ to be easier to read
```

Claude reads the relevant docs and code, checks what else the change could
affect, and gives you a plan. It waits for your approval before changing
anything. After that it builds the change, runs the project's checks, updates
the docs, and commits and pushes the branch. Changes reach `main` through a
pull request.

## How it works

The instructions are in `.claude/skills/feature/SKILL.md`. Claude Code finds
any skill in `.claude/skills/` automatically. To change how the skill works,
edit that file and commit it. Rules about the project itself, such as units or
flight safety, belong in `CLAUDE.md`, which the skill follows.

## Why it's built this way

- **One short skill instead of four commands.** The project used to have
  `/feature`, `/copy-adapt`, `/preflight` and `/adapt`, along with a set of
  scripts called the feature-kit. They overlapped, were long, and produced
  docs that were hard to read. The parts this project relied on are now in the
  one skill.
- **You approve the plan, not each commit.** Agreeing on the plan first
  catches mistakes while they are still cheap to fix. Once the checks pass,
  the work is committed and pushed without asking again, as `CLAUDE.md` says.
- **New docs are Markdown.** GitHub displays Markdown with headings and links
  you can click, which plain text files don't have.

## Things to watch out for

- **A few docs are still in the older `.txt` style:** the ones in `docs/design/`,
  and `docs/PROJECT_PROFILE.txt`. The skill explains how to rewrite them without
  losing information. Plans and the flight log stay as they are.
- **The docs checker only reads `.txt` files.** `docs/graph_check.py` looks for
  broken links and out-of-date docs, but it skips Markdown docs, including
  this one. When a `.txt` doc links to a Markdown one, it wrongly reports the
  link as `ONE-WAY`; ignore that. The skill checks dates itself, so the checker
  can be removed once every doc has been rewritten.
- **Older plans mention commands that no longer exist.** They are records of
  past work. Use `/feature` instead.
- **You may have a leftover folder.** The old setup copied its scripts to
  `~/.claude/feature-kit` on each developer's computer. Nothing in this project
  uses that folder now.

## Related

- [Commands](commands.md): lists the commands you type in a terminal.
  `/feature` is typed in Claude Code instead, so it is described here.
