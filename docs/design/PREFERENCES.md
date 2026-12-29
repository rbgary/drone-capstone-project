<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from
design-rationale notes and ownership lines (dates and reasons kept); documentation only.

This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). Logs the owner's asks for clean maps and for edits
that take effect the first time (each asked twice on 12/05).

This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). Adds the STANDING rule: operator text is plain
words.

This file was modified on 11/4/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It retires the STANDING rule that locked manual
flight control to a former team member; the team removed the lock. -->

# Preferences

Last verified: 2026-12-24

What the project's owner has asked for more than once. Follow the standing rules without
being asked.

## Standing rules

| Since | Rule | Full details |
|---|---|---|
| 2026-12-02 | Operators only see plain words: no codes, class names, paths or empty boxes. The details go to the log | [Text rules](operator-text.md) |
| 2026-09-29 | Every page fits every width it can be shown at, in light and dark mode. Things wrap or scroll in their own box, and never squeeze or overlap | [Layout rules](layout.md) |
| 2026-09-24 | Don't change parts of a page that you weren't asked to change. A layout fix must not affect the panels beside it. For example, the divider beside the live readings must still drag all the way | [Pages and windows](../features/desktop/pages-and-windows.md#layout-and-text) |

**Manual flight is no longer locked.** From 2026-09-30 to 2026-11-04, only its author
could change how the keys fly the drone. The team removed that rule, so anyone can
change it now. Read [Manual control](../features/backend/manual-control.md) first.

## Asked for twice

These aren't standing rules yet. Follow them where they fit.

- **An edit works the first time** (2026-12-05). A height is saved however you leave its
  box, and a button on a card works on the first click, even if the card wasn't
  selected. Remove is the exception, because it asks first. See
  [Auto mode](../features/desktop/auto-control.md).
- **Maps show only what helps to read them** (2026-12-05). That means no direction words
  such as "Forward", no marker for the origin, and no captions that repeat a button. The
  base stations show which way the map faces. One line explains the symbols that are
  drawn, and red is only for what needs attention. If this comes up again, add it to the
  [layout rules](layout.md).
- **"Just copy" means copy** (2026-09-27). Don't rename, replace or delete what is
  already there. If this comes up again, "build exactly what was asked" becomes a
  standing rule.

## Keeping this list up to date

1. The second time the owner asks for the same thing, add it to "Asked for twice", with
   the date and where it was applied.
2. The third time, ask whether it should become a standing rule.
3. If so, write the rule in the doc it belongs to, and move its line to the table above.

## Related

- [Layout rules](layout.md) and [Text rules](operator-text.md): the two rules that have
  their own doc.
- [The /feature skill](../features/development/skills.md): how changes are planned and
  built.
