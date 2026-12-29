<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.

This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). Records that the website was restyled to look like the desktop app.
(Claude Opus 5.5, Anthropic, 2026). It records the °C/°F toggle.
-->

# Operator dashboard

Last verified: 2026-12-24 (against the code; the pages weren't opened in a browser)

The dashboard is the part of the website that you see after signing in, at `/app`. It
shows what the desktop app recorded: flights, sessions, live readings and results. It
can't fly the drone, because the radio is plugged into the operator's laptop.

## Status

| Part | Status |
|---|---|
| Dashboard, Live, Flights, Sessions, Compare, Results, Notifications | Working |
| Settings | Working, except that the "Drone laptop" panel says "Idle" even during a flight |
| Fault verdict | [Not on the website yet](../pipeline/health.md#adding-it-to-the-website) |
| Flying from the browser | Never worked. Hidden since 2026-12-09 |
| Mission planner and zones | [Removed](mission-planner.md) on 2026-12-05 |

The "Drone laptop" panel reads values that the agent no longer sends. See
`web/components/agent-reachability.tsx`.

## How it works

### The pages

| Tab | Page | What it shows |
|---|---|---|
| Dashboard | `/app` | The last flight: its battery, room temperature, pressure and result |
| Fly | `/app/live` | The flight that's in the air now, with charts and its path |
| Flights | `/app/flights` | Every flight, up to the newest 500. Each one opens its own page |
| Flights | `/app/sessions` | The same for sessions |
| Flights | `/app/compare` | Up to four flights on one chart, chosen from the newest 50 |
| Results | `/app/processed` | What the [data pipeline](../pipeline/results.md) found |
| Settings | `/app/settings` | The flight limits, whether the agent is running on this computer, and the drones |
| The bell | `/app/notifications` | Every [notification](../pipeline/results.md#notifications), for operators only |

Operators also have a **Website** group in the sidebar, for
[editing the public site](site-pages-and-views.md).

On wide screens, a strip at the top shows the latest flight and the bell. On phones, a
bar has the menu and the bell.

### A flight and a session

A flight's page shows its results, then charts of temperature, height, battery and
pressure, its path, and every reading. It loads the first 5,000 readings. If there are
more, the page says so.

A session's page covers everything between starting and ending the session, including
time on the ground. It has the session's own readings (one per second, up to 10,000),
its flights with their results, and what happened, which only operators can see. The
path is drawn only from readings where the drone knew its position.

### Live readings

1. The page loads the readings that are already saved.
2. It opens a live connection to Supabase, which sends each new reading.
3. It then asks for anything that was saved between those two steps.

If no reading arrives for 2 seconds, the page says that the feed has gone quiet.
Otherwise, a number that has stopped changing looks just like a drone that's holding
still. The agent uploads readings in groups of 50, about every 5 seconds, so this notice
can also appear between groups while a flight is going normally. The page keeps the last
3,000 readings, which is about five minutes.

### Charts

Every chart uses `time-series.tsx`, which has the same rules everywhere:

- One unit per chart, and never a second vertical axis.
- The same data is always available as a table.
- Colour is never the only sign. Lines have labels, and shaded areas are named in words.
- The vertical axis fits the data. Starting it at zero turned a battery's 3.7 to 4.1 V
  into a flat line.

On Compare, each flight's colour is saved in the page's address, so removing one flight
doesn't change the colours of the others.

### Temperatures

A °C/°F button is on every page that shows temperatures. The choice is saved in a
cookie, so the server can draw the page in the right unit. See
[Choosing °C or °F](../pipeline/results.md#choosing-c-or-f).

### Main files

| File | What it does |
|---|---|
| `web/app/app/` | The pages |
| `web/components/operator/nav-items.ts` | The sidebar's tabs |
| `web/components/operator/SectionSwitch.tsx` | Switches between the pages of one tab |
| `web/components/operator/OperatorTopStrip.tsx` | The strip at the top |
| `web/components/operator/notifications.tsx` | The bell and its list |
| `web/components/desk/ui.tsx` | Panels, rows and other parts copied from the desktop app |
| `web/components/live-view.tsx` | The Live page |
| `web/lib/use-live-telemetry.ts`, `store.ts`, `realtime.ts` | The live connection |
| `web/components/ui/time-series.tsx`, `flight-path.tsx`, `raw-readings.tsx` | The charts, map and readings table |
| `web/components/processing/` | Findings, and how a flight was processed |
| `web/lib/compare.ts` | The Compare page's rules |
| `web/lib/queries.ts`, `mutations.ts` | Everything that the website reads and writes |

## Why it's built this way

**It looks like the desktop app.** The same people use both. The colours, corners, tabs
and lists match, and `web/components/desk/ui.tsx` is a copy of the desktop's
`desktop/src/components/ui.tsx`. When you change one, change the other. The website
still uses real tables where the desktop has lists, because they work better with screen
readers.

**Settings can't be changed here.** The drone follows the limits set on the laptop. A
value saved in a browser would look as if it did something, but change nothing.

**All reading and writing goes through two files.** Pages never connect to Supabase
themselves. The live connection is the one exception, because it stays open while the
page does.

## Things to watch out for

- **Don't turn a failed read into an empty list.** A database error was once shown as
  "No flights recorded yet". Reads raise an error, and the page offers to try again.
- **Set the sign-in on the live connection before subscribing.** Otherwise it connects
  as a visitor, receives nothing, and still reports that it's connected. Use
  `authedRealtimeClient()`.
- **Show times with `<LocalTime>`.** The server is in a different time zone, so times
  formatted there are wrong.
- **Never subtract the floor's height from a flight's heights.**
  [The agent has already done it](../supabase/data-model.md#things-to-watch-out-for).
- **Don't use `--axis` for text.** It's too faint, and is only for lines. Use `--muted`.
  Headings use `--heading`, which is dark enough to read on every background.
- **Two chart colours are faint in light mode** (`--series-3` and `--series-4`). That's
  why every chart also has a table.
- **Flying from the browser needs work on both sides.** The page connects to
  `/ws/manual`, but the agent only has `/ws/live`. `web/components/manual-control.tsx`
  is kept, and `/app/manual` now goes to Live.
- **The flight limits in Settings are a copy**, in `web/lib/mission-plan.ts`. They don't
  change when the agent's limits do. The highest altitude there already differs: the page
  says 2.00 m, but the agent's limit is 1.00 m.

## Related

- [Results on the website](../pipeline/results.md): the results, notifications and
  highlight colours in detail.
- [Site pages and views](site-pages-and-views.md): the public side, signing in and the
  shared frame.
- [Mission planner](mission-planner.md): the planning pages that were removed.
- [Data model](../supabase/data-model.md): the tables that these pages read.
- [Session history](../backend/session-history.md): the operator's own copy, on the
  laptop.
- [Pages and windows](../desktop/pages-and-windows.md): the desktop app that this
  copies.
- [Layout rules](../../design/layout.md): the screen sizes and themes that every page
  must fit.
