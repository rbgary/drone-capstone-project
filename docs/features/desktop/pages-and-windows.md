<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.

This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records Set up & health and Live sensors as two sidebar entries,
the default mode back to Auto, Settings without the DPP switch, the temperature unit, and the
dashboard link in the sidebar and on a flight's page.

This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the startup screen filling the window (redesign v3 page 1)
and where Fly differs from the mockup on purpose (pages 2–3, 6).

This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
(Claude Opus 5.5, Anthropic, 2026). It records redesign v3's places: Fly, Missions, Flights, Drone,
Settings — and where each old page went.

This file was modified on 11/29/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the required-photos dialog over every page, and End session no
longer red.

This file was modified on 11/24/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the Gauge photos panel in Manual's column after a landing.

This file was modified on 11/20/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records Auto's three-button action rail;
the Hover demo moved to step ① Plan as the Hover test.
-->

# Pages and windows

Last verified: 2026-12-24 (against the code; the layout test wasn't run again)

This doc explains what the desktop app shows: its pages, the parts that are always on
the screen, the keyboard, and the rules for changing the layout.

## Status

Everything described here is built and in use. Two problems are open:

- **Movement keys don't take over from a mission.** The agent ends a mission and hands
  over control when it hears a movement key, and the keys card says so. But `App.tsx`
  only sends movement keys during a Manual flight, so pressing one during a mission does
  nothing. Use `L`, **Land** or **Emergency stop** instead.
- **Arrow keys can do two things at once.** The dividers between panes (`SplitPane.tsx`)
  and the mission editor's tabs (`Tabs.tsx`) move with the arrow keys, but don't stop
  those keys from also reaching the flight controls. In a Manual flight, pressing an
  arrow key on a selected divider also moves the drone.

## How it works

### The pages

| Page | What's on it |
|---|---|
| **Fly** | Everything for flying, in Manual or Auto. It opens first. Before a session it shows how to get started |
| **Missions** | The saved missions and the editor. Choosing one opens it on Fly in Auto |
| **Flights** | Two lists: the sessions on this computer, and all flights by everyone. See [Playback](mission-playback.md) |
| **Set up & health** | Preparing a drone, and how it's doing. See [Setting up a drone](setup.md) |
| **Live sensors** | Live readings for one sensor group at a time: Flight, Power, Environment, Motion or Positioning |
| **Settings** | The account, dark mode and the temperature unit |

The two lists on Flights aren't merged, because they come from different places: the
first from this computer's files, the second from Supabase as well.

While the app starts, a loading screen fills the window until the agent has answered and
the saved sign-in has been tried. After 12 seconds it says that this is taking longer
than usual. If the agent stopped, it gives the reason and the log file's location.

### The sidebar and the top strip

The **sidebar** has the pages, the Auto/Manual switch and the drone's status, with a
link to the web dashboard, Settings and the account at the bottom. It can be pinned
open, pinned closed (icons only), or closed until you point at it. When it opens on
pointing, it covers the page instead of moving it. It doesn't do this while the drone is
flying. In a window narrower than 960 px it closes to icons by itself.

The **top strip** has the session's state, the upload status and the controls that must
always be in reach:

| Control | When it shows | How it works |
|---|---|---|
| Land | While flying | Click it, or press L |
| Emergency stop | While flying | Hold it for one second. It has no key, because it cuts the motors and the drone falls |
| End session | In a session, not flying | Click it |

### Auto and Manual

The switch in the sidebar chooses the mode for the next session. It starts on Auto. A
session keeps the mode it started in, so with a session open the switch only changes
which page you see. The other mode's page says that a session is open and offers a way
back.

Every list of past sessions follows the switch too. If it hides some sessions, the page
says how many and offers to show them.

### The Fly page

The page's title row has the session's status and the action buttons: Battery & motor
test, Start motors (Manual only), Start session and End session. A button that can't be
used now is turned off and says why. The row is hidden while the drone is flying.

In Manual, the page has two sides with a divider you can drag:

| Side | What's on it |
|---|---|
| Left | Getting started, then the checks while a session starts, then the [room map](manual-room-map.md) above the command log |
| Right | The live readings, the keys, the motor test result, and the last flight's results and photos |

In a narrow window the two sides are stacked, with the right side first. Auto has its
own layout: see [Auto mode](auto-control.md).

**The live readings** show the battery, height, position uncertainty, thrust,
temperature and base stations, some with a line for the last 10 seconds. A dial shows
how the drone is tilted and where it's pointing.

**The keys** light up while the agent is being told that they're held. In Manual, this
card also has the height for **Hover**, and the setting for which way the arrow keys
move the drone. In Auto the keys are dimmed until a mission flies. Then the card says that
any movement key takes over, which doesn't work yet (see [Status](#status)).

**The command log** lists what the window asked for and what the agent answered, in
order. It starts when the window opens and is lost when it closes. It isn't the
[audit trail](../backend/audit-trail.md), which is saved in Supabase.

### Live sensors

The charts show the last 60 seconds, at 10 readings per second. Each one has a log of
past sessions: the newest 10 sessions, with the newest 3 open and the last 25 readings
of each. The web dashboard has the rest.

With no session, the readings are still live as long as the drone is connected, but
nothing is recorded.

### The temperature unit

Choose °C or °F in Settings, or with any °C/°F button. They all change together. The
unit is used for:

- **the room temperature you enter before a flight.** The flight is stored in this unit
- **every temperature on the screen.** This only changes how it's shown

Some findings mention a temperature. The agent sends these with gaps for the numbers,
and the window fills them in with the chosen unit. Older findings have no gaps, so
they're shown as they were written, with a note about the unit.

### Links to the web dashboard

The links are at the bottom of the sidebar, on each flight's page, and at the top of the
lists of flights. There's none on Fly, because nothing should send an operator to a
browser during a flight.

### Main files

| File | What it does |
|---|---|
| `desktop/src/App.tsx` | The window's frame, the keyboard, and sending commands |
| `desktop/src/components/Sidebar.tsx`, `nav-items.ts` | The sidebar and its list of pages |
| `desktop/src/components/FlightStrip.tsx` | The top strip |
| `desktop/src/components/SplitPane.tsx` | The dividers you can drag |
| `desktop/src/components/FullScreenOverlay.tsx` | Full screen for the map, log and player |
| `desktop/src/components/ui.tsx` | Buttons, panels, messages and other shared parts |
| `desktop/src/components/GaugePhotosRequired.tsx` | The window that asks for photos after a flight |
| `desktop/src/pages/control/ControlPage.tsx` | The Fly page |
| `desktop/src/pages/control/ModeLock.tsx` | The page for the mode that the session isn't in |
| `desktop/src/pages/windows/` | The live sensor pages |
| `desktop/src/lib/keys.ts`, `arrows.ts` | Which keys do what, and the words for the arrow keys |
| `desktop/src/lib/commandLog.ts` | What goes in the command log |
| `desktop/src/lib/tempUnit.ts` | The temperature unit |
| `desktop/src/styles.css` | Colours, corners and fonts |

## Why it's built this way

**Land and Emergency stop are in the strip, not the sidebar.** The sidebar can scroll. A
control that stops the drone must never scroll out of reach.

**The live readings and keys are never behind a tab.** They were once, and switching
tabs during a flight hid the battery level.

**Buttons are turned off, not hidden.** When buttons appear and disappear, the operator
has to learn the layout again at every step.

**The button for a barometer flight says what you're accepting.** "Fly on the barometer
— I am flying it by eye" is the operator's consent. A button that only said "Continue"
would accept the risk for them.

**Start motors stays off when a check has failed.** A start button that looks ready
after a failed check is wrong for a drone.

**The battery and motor tests share one button**, because the agent runs them as one
test.

**End session isn't red.** Red is for the emergency stop. A red button after a good
flight made it look as if something was wrong.

**The drone's hardware address is never shown.** The project has one drone, and its
address means nothing to an operator. If there's ever a second drone, add a name that
the operator can choose.

**The window doesn't draw walls that it detected.** The drone has no distance sensor.
The base stations tell it where it is, but nothing about the room around it. Finding
walls would need another deck, such as Bitcraze's Multi-ranger.

**The fonts come with the app.** The window isn't allowed to download any, and a lab
laptop may be offline.

**The website copies this app's look.** The colours, status colours, small labels,
corners and title font are the same in `desktop/src/styles.css` and
`web/app/globals.css`. Change both together. A file with a `PARITY` comment is a copy
too, and the comment names the other file.

## Things to watch out for

### Keyboard and flight

- **The window never flies the drone directly.** It tells the agent which keys are held,
  and the agent does the rest. If the window goes quiet for half a second, the agent
  lands the drone.
- **The keys on the screen must not become buttons.** A click can't be held, so it has
  no meaning for the flight controls.
- **Losing focus releases every key.** Otherwise a key could stay held after you switch
  to another window, and the drone would drift.
- **Space is blocked when it's pressed and when it's released**, because releasing it
  can press the selected button.
- **The flight keys work on every page.** Don't use L, W, A, S, D or the arrow keys for
  anything else.
- **The window that asks for photos can't be dismissed**, and it stops the flight keys
  while it's open. It only opens when the drone is on the ground.

### Closing

- **Closing the window needs the `core:window:allow-destroy` permission** in
  `desktop/src-tauri/capabilities/default.json`. Without it, the close button does
  nothing.

### Layout and text

- **Say when a value is missing.** An empty space where the battery level belongs looks
  as if everything is fine. Without data, the tilt dial says so instead of drawing a
  level drone.
- **Follow the [text rules](../../design/operator-text.md)**: plain words, never an
  error code or a blank message.
- **Use `--heading` for coloured titles, not `--primary`.** `--primary` is too faint for
  text in dark mode.
- **The tilt dial's colours are the same in light and dark mode**, so that the ground
  always looks like the ground.
- **Don't write labels in capitals.**
- **Be careful with shared parts** such as `ConsolePane.tsx` and `SplitPane.tsx`. A fix
  for one page has broken a divider on another. Check every page that uses them, and
  drag each divider to both ends.
- **Dividers must work with the keyboard**, and must never let a side shrink to nothing.
  Enter or a double-click puts a divider back.
- **Use the width of the panel, not of the window**, to decide when to change its
  layout. A panel can be narrow in a wide window.

## Testing a change

The app can't run in a normal browser, so there's a layout test page, `harness.html`. It
shows every page with difficult sample data: long names, large numbers and many items.
Measure the layout with it instead of judging by eye.

1. In `desktop/`, run `pnpm vite --port 5199`.
2. Open `http://localhost:5199/harness.html`, or measure it with a browser that has no
   window:

```bash
"$CHROME" --headless=new --window-size=720,900 --virtual-time-budget=4000 \
  --dump-dom 'http://localhost:5199/harness.html?measure=1&theme=dark'
```

| Option | What it does |
|---|---|
| `measure=1` | Reports everything that is wider than the window, with PASS or FAIL |
| `selftest=1` | Adds something that is too wide on purpose. This must report FAIL |
| `theme=light` or `theme=dark` | Chooses the theme |
| `only=<text>` | Shows only the sections with this text in their name |
| `map=2d` or `map=3d` | Chooses the map's view |
| `unit=C` or `unit=F` | Chooses the temperature unit |
| `agent=<token>&port=<port>` | Uses the agent that is running on this computer instead of sample data. The port is 8765 if you leave it out |

- **Always run the self-test too.** The first version of the measurement skipped almost
  everything and still said PASS.
- Measure at 720, 900, 1024, 1280 and 1600 px, in both themes. Chrome can't go below 500
  px this way.
- **Check the `width=` in the report.** On Windows, Chrome counts its own borders, so
  `--window-size=720` measured only 683 px. Make the window wider until the report shows
  the width you want.
- **An agent refuses this page unless you allow its address.** Start the agent with
  `DRONEDECK_ALLOWED_ORIGINS=http://localhost:5199`.
- Never save the agent's token in the project.
- `pnpm test` checks the keyboard rules. `pnpm build` checks the types and builds the
  window.

The test page isn't part of the installed app.

## Related

- [The desktop app](desktop-app.md): the shell around these pages, and how it's built.
- [Auto mode](auto-control.md): the Fly page in Auto, and the mission editor.
- [Manual room map](manual-room-map.md): the map on the Fly page in Manual.
- [Playback](mission-playback.md): the flights lists and the player.
- [Setting up a drone](setup.md): the Set up & health page.
- [Manual control](../backend/manual-control.md): how held keys fly the drone, and
  which way the arrow keys move it.
- [Sessions and modes](../backend/sessions-and-modes.md): the states of a session, and
  why Auto is the default.
- [Telemetry stream](../backend/telemetry-stream.md): where the live readings come
  from.
- [Audit trail](../backend/audit-trail.md): the saved record of what operators did. The
  Command log only looks similar.
- [Reading gauge photos](../pipeline/gauge.md): the photos asked for after a flight.
- [Layout rules](../../design/layout.md): the window sizes and themes that every page
  must fit.
- [Text rules](../../design/operator-text.md): how messages are written.
- [Operator dashboard](../frontend/operator-dashboard.md): the website that shares this
  look.
