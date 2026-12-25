This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.

This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). Logs the owner's asks for clean maps and for edits that take
effect the first time (each asked twice on 12/05).

This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). Adds the STANDING rule: operator text is plain words.

This file was modified on 11/4/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It retires the STANDING rule that locked
manual flight control to a former team member; the team removed the lock.

================================================================================
PREFERENCES — WHAT THE OWNER ASKED FOR MORE THAN ONCE
Last verified: 2026-09-27
================================================================================

The rule: the SECOND time the owner asks for the same thing — a
design approach, an architectural choice, a way of laying something out — log
it here with what was asked and where it was applied. On the THIRD, ask once
whether to make it standing. If yes, move it into the design or platform doc it
belongs to (so every screen obeys it without being asked) and mark it STANDING
here with a pointer.

--------------------------------------------------------------------------------
LOG  (asked twice — watching for a third)
--------------------------------------------------------------------------------
(date · what was asked · where it was applied)
2026-12-05 · an edit takes effect the first time — a typed height saved
            however its box is left, a card's button acting on the click that
            selects it (Remove asks instead) · asked twice the same day ("type
            and save a height multiple times", then the card buttons) ·
            -> features/desktop/auto-control.md, "The mission editor"
            and "Things to watch out for". Replaces the owner's 2026-09-29 rule
            that the selecting click did nothing else.
2026-12-05 · maps carry only what helps read them — no arbitrary direction
            words ("Forward", "front"), no origin, no captions that repeat a
            control; the base stations orient the map; one legend line that
            names only what is drawn; red only for what needs attention ·
            asked twice the same day (remove the direction words, then "a
            clear but clean visual") · -> features/desktop/auto-control.md,
            "The room map". A third time makes it a design/layout.txt rule.
2026-09-27 · "just copy" means copy — do not rename, replace or delete what is
            already there · the project skills: the global /feature and
            /copy-adapt were copied beside /preflight and /adapt, not over them.
            Same root as the STANDING rule below; a third instance makes
            "build exactly the words asked" a platform rule.
2026-09-28 · responsive everywhere, small screens first — "the nav should be a
            hamburger with a sidebar menu", "make use of collapsible sidemenus
            for smaller screens", "everything should be very responsive — so
            should the desktop app" · the visitor nav and the operator bar
            became drawers (components/ui/drawer.tsx), the write-up and member
            side menus fold (components/site/Collapsible.tsx), the desktop
            rail folds below 960 px. Asked twice in one request; a third makes
            "phone-first, measured at 390 / 768 / 1024 / 1440" a design rule.
2026-09-29 · THIRD: "make the right side very responsive too — the tabs are
            getting squeezed", and "the mission planning part … properly
            responsive" · Tabs wrap, readouts and the motor test reflow by
            their own width (@container), Auto splits from 1280 px, the
            mission flow goes full screen (pages-and-windows.md,
            auto-control.md). Third time: asked the owner (2026-09-29)
            whether to make "every screen measured at 720 / 900 / 1024 /
            1280 / 1600 in both themes, layout by container width" STANDING.
            The owner said yes (2026-09-29) — see STANDING below.

--------------------------------------------------------------------------------
STANDING  (made a rule — lives in the doc named)
--------------------------------------------------------------------------------
(date made standing · the rule · -> the doc that now carries it)
2026-12-02 · Operator text is plain words, never technical or blank: no class
            names, codes, errnos, paths, exit codes, routes or empty boxes;
            the detail goes to the log · -> design/operator-text.txt. Asked
            for the gauge photos, then "across all pages" (v3 review).
2026-09-30 · RETIRED 2026-11-04. Was: MANUAL FLIGHT CONTROL IS LOCKED — no one
            changes how the keys fly the drone unless its author asks. The author left
            the team, and the team removed the lock entirely (the CLAUDE.md
            rule, test_manual_control_lock.py, its workflow, CODEOWNERS):
            anyone on it may change manual flight · ->
            features/backend/manual-control.md.
2026-09-29 · Every screen fits every width it can be shown at, in both themes:
            desktop measured at 720 / 900 / 1024 / 1280 / 1600, the website
            at 390 / 768 / 1024 / 1440; layout by the container's width;
            things wrap or scroll in their own box, never squeeze or overlap
            · -> design/layout.txt. Asked three times (the LOG above).
2026-09-24 · Don't touch UI that was not asked about; a layout fix must not
            alter neighbouring panels (the Vitals divider must still drag over
            the gyro) · -> features/desktop/pages-and-windows.md,
            "Layout and text".
            Was a machine-local memory until 2026-09-27; moved here so a
            Claude Code cloud session sees it too.
