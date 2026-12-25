# Shared components

Last verified: 2026-12-24 (against the code)

Parts of the website that are used in more than one place. Look here before you write a
new one.

## What there is

| Part | File | What it's for |
|---|---|---|
| `RawReadings` | `web/components/ui/raw-readings.tsx` | A table of every stored reading of a flight (`FLIGHT_COLUMNS`) or a session (`SESSION_COLUMNS`, with `indexKey="seq"`), 20 to a page |
| `ErrorTable` | `web/components/processing/error-table.tsx` | Only what went wrong, one row for each problem, in time order. "Show" opens that row in a `RawReadings` table, found by its `id` |
| `MarkLegend`, `MarkShape` | `web/components/ui/mark-legend.tsx` | The key to the highlight colours, and the shape that shows how serious a highlight is |
| `useHint` | `web/components/ui/hint.tsx` | A tooltip that works with a mouse, the keyboard and touch, and isn't cut off by a scrolling box |
| `anomalyMarks`, `faultMarks`, `marksOf`, `groupTint` | `web/lib/pipeline.ts` | The one place that decides each highlight's colour, strength and words |
| `Drawer`, `MenuButton` | `web/components/ui/drawer.tsx` | A menu that slides in on small screens |
| `Collapsible` | `web/components/site/Collapsible.tsx` | A side menu that folds away on small screens |
| Panels, rows and buttons | `web/components/desk/ui.tsx` | Copied from the desktop app's `desktop/src/components/ui.tsx`, so that both apps look the same. Check both when you change one |

`RawReadings` is the evidence behind a result, so it always shows every reading. Don't
use it as a summary, and never shorten it: a flight's problems are often at the end.

## Rules

- **Use the colour and size variables**, never a colour written directly in a component.
  The website's are in `web/app/globals.css`, and the desktop's in
  `desktop/src/styles.css`.
- **Every part must work in light and dark mode.**
- **In a highlight, the colour says which kind of data it is, and the strength says how
  serious it is.** Each kind has its own colour: `--group-temperature`,
  `--group-pressure`, `--group-fault` and `--group-position`. The strength is 14% for
  information, 28% for a warning and 48% for critical (`SHADE` in
  `web/lib/pipeline.ts`).
- **Never rely on colour alone.** Show the shape and the word beside it, and use the
  same key everywhere.
- **Keep the `--status-*` colours for health and states**, never for a kind of data.
- **Give a box that scrolls sideways the `relative` class.** Without it, text that is
  hidden for screen readers can escape the box and make the whole page wider. The Show
  buttons once made a page 139 px too wide this way.

## When to make a new shared part

If you're about to copy the same code for the third time, make it a shared part instead,
and add it to the table above.

## Related

- [Results](../features/pipeline/results.md): the pages that use the readings table, the
  What went wrong table and the highlights.
- [Operator dashboard](../features/frontend/operator-dashboard.md): the rest of the
  signed-in pages.
- [Layout rules](layout.md): the screen sizes that every part must fit.
