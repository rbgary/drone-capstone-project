<!--
This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude
desktop app (Claude Opus 5.5, Anthropic, 2026). It re-dates the doc against redesign v3.
-->

# Layout rules

Last verified: 2026-12-24 (every desktop page measured, but no screenshots looked at;
the website wasn't checked)

Every page of both apps must fit every width it can be shown at, in light and dark mode.
Nothing may be squeezed, overlap, be cut off, or make the page scroll sideways. This is
a standing rule, so follow it without being asked.

## Status

| App | How it's checked |
|---|---|
| Desktop | Measured with the layout test page. All 10 runs passed on 2026-12-24 |
| Website | By eye, in a browser. There's no measuring tool for it yet |

## Before you finish a change

Check these widths in both themes, and report the results:

| App | Widths in pixels | Why these |
|---|---|---|
| Desktop | 720, 900, 1024, 1280, 1600 | 720 is the smallest the window can be. At 1024, the live readings in Auto were once squeezed |
| Website | 390, 768, 1024, 1440 | A phone, a tablet, a laptop and a desktop. People do open the site on phones |

For the desktop app, use the
[layout test page](../features/desktop/pages-and-windows.md#testing-a-change). Run its
self-test as well, which must report FAIL. If it passes, the measurement isn't working.

The measurement can't see everything, so also look at screenshots of what you changed:

- **It can't see inside a drawing**, such as the 3-D room map.
- **It only finds things that are too wide.** It has missed an overlap in the
  full-screen player, and buttons that were below the bottom of the window.
- **A full-screen view covers the other sections.** Show its section alone, for example
  with `only=full`.

## Rules

- **Use the width of the panel, not of the window.** The same panel can be in a split
  column, full screen or stacked. Use Tailwind's `@container` with `@md:` or `@4xl:`.
  Keep `sm:` and `lg:` for the frame of the page. Two things that went wrong without
  this:
  - The battery test used `sm:grid-cols-2` in a column 250 px wide, so "M1 passed" was
    drawn over "M2 failed".
  - The tilt readings kept two columns beside the dial in a panel 294 px wide.
- **Wrap first, then scroll.** The buttons beside a row of tabs move below it, and then
  the tabs scroll sideways inside their own box. Nothing should ever overlap.
- **Let text shrink.** Add `min-w-0` to flex and grid children that hold text. Add
  `w-full min-w-0` to a `<select>`, which is otherwise as wide as its longest option.
- **Design for small screens first.** When columns stack, what the operator must reach
  comes first: the live readings and Land go above the steps of a mission. A side menu
  becomes a drawer instead of getting narrower.
- **Use only the colour variables**, and don't say that a colour has enough contrast
  unless you've measured it against its background.

## Not done yet

One broken page can still make the whole layout test page blank, because its sections
don't catch their own errors. It happened in November 2026, when a page (since removed)
failed with a running agent. Catching errors in each section would show which page is
broken.

## Main files

| File | What it does |
|---|---|
| `desktop/src/harness.tsx` | The layout test page, with difficult sample data |
| `desktop/src/measure.ts` | The measurement |
| `desktop/src-tauri/tauri.conf.json` | The window's smallest size |

## Related

- [Pages and windows](../features/desktop/pages-and-windows.md): how to run the layout
  test page, and all of its options.
- [Auto mode](../features/desktop/auto-control.md): when its two sides stack, and the
  room map.
- [Playback](../features/desktop/mission-playback.md): the player, in the page and in
  full screen.
- [Site pages and views](../features/frontend/site-pages-and-views.md): the website's
  menus on small screens.
- [Operator dashboard](../features/frontend/operator-dashboard.md): the signed-in pages.
- [Shared components](components.md): the parts to use first.
- [Text rules](operator-text.md): the wording on these pages.
- [Preferences](PREFERENCES.md): the list of standing rules.
