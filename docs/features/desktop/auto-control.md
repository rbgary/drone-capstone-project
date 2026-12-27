<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.

This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). DataPipeline.tsx no longer holds the DPP switch; the Hover test is back in ① Plan;
point labels are placed where they cover nothing (labels.ts); no Forward/front words on the maps.

This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records where the Auto steps differ from the v3 mockup on purpose (page 4)
and the layout in the air (page 5), after landing (page 7) and the mission list (page 10);
the hover test's home corrected to Drone (page 16).

This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
(Claude Opus 5.5, Anthropic, 2026). It records redesign v3: the steps as a list, the Hover test on Drone, the Missions page.

This file was modified on 11/29/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the required gauge photos after a mission and the What next? choice
that replaced End session as the primary button.

This file was modified on 11/26/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It re-dates the doc after PR #9 and against the rest of PR #10; nothing in it changed.

This file was modified on 11/24/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the Gauge photos panel shown under a landed mission's outcome.

This file was modified on 11/20/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the Hover test's move to step ① Plan,
Auto's three-button Actions column, and End session after a mission lands.
-->

# Auto mode

Last verified: 2026-12-24 (against the code; nothing was flown for this check)

In Auto mode, the Fly page takes you through a mission in five steps: choose a plan,
find the drone's position, see where it can fly, adjust the plan to fit, and fly. This
doc covers those screens and the mission editor. For what a mission contains and how it
is checked, see [Floor plans and missions](../missions/floor-plans.md).

## Status

| Part | Status |
|---|---|
| The five steps, the mission editor and the hover test | Working. Missions have been flown from the app |
| Measuring all base stations with one press | Working. The team has flown many times with two stations |
| Resizing obstacles by dragging in 2-D | Not built. Use the number boxes or the 3-D view |
| Refining the base station positions by carrying the drone around | Not in the app. The terminal command `dronedeck geometry` can do it |

## How it works

### The five steps

| Step | What happens | It's done when |
|---|---|---|
| ① Plan | Choose a saved mission, or draw a new one. The hover test is also here | A mission with no errors is chosen |
| ② Position | Press **Measure from where the drone sits**, once | The drone says that its position is ready |
| ③ Flyable space | See the green area, where the base stations should reach, over your room | The drone's position is ready |
| ④ Auto-correct | Compare your plan with the corrected plan that the drone will fly | The corrected plan can be flown |
| ⑤ Fly | Start the session, pass the checks, confirm the area, then press **Start mission** | Never ticked. The page changes once the drone lands |

The steps are a list, and the open step shows its content under its row. A step that
can't be opened yet says why. The agent decides when each step is done, so the page
can't show a step as finished when the agent would refuse to fly.

The steps are locked while a mission flies.

### ② Position

One press measures every base station that the drone can see, and stores their places on
the drone. The place where the drone is sitting becomes the origin (0, 0, 0). The places
are kept when the drone is turned off.

- Each measurement has two possible answers that mirror each other. The agent chooses
  the one where the base station stands upright. If neither does, it refuses instead of
  guessing.
- If a station that the drone sees drops out while measuring, the measurement is
  refused.
- If a station was stored before but can't be seen now, its old place is cleared and the
  message names it. The origin has moved, so the old place would be wrong.
- With two stations, the message says how far apart they are. Check that with a tape
  measure.

If you started the session before measuring, press **Check again** so that the session
uses the new position.

### ④ Auto-correct

There are two maps. The first shows your plan over the green area, with a red ring
around each point that is outside it. You can edit the plan here. The second shows the
plan that will be flown: your whole path moved so that it starts at the drone, with any
points that are still outside moved in. Each moved point is listed with how far it
moved. Your saved plan doesn't change.

The agent works this out every 2 seconds. See
[Floor plans and missions](../missions/floor-plans.md) for the rules.

### ⑤ Fly

Under **Start mission** is every reason why the mission can't start, each with what to
do about it. The agent uses the same list to refuse a start.

While the mission flies:

- the map is on the left, above the command log
- the right side shows the mission's progress, the live readings and the keys
- the clock says "elapsed of about" the estimate. The agent doesn't report the time
  left, and a long hold would make a countdown wrong
- `L` lands. Any movement key is meant to take over from the mission, but the app doesn't
  send those keys yet: see [Pages and windows](pages-and-windows.md#status)

After landing, the page shows only the outcome, the results and the photos, and asks
**What next?**:

- **Run another mission** goes back to ① Plan. The drone stays connected.
- **Finish — end session** saves and uploads everything, then disconnects.

A window also asks for the [inspection photos](../pipeline/gauge.md), and stays until
you upload them or give a reason for having none.

### The hover test

The hover test makes the drone rise, hold and land where it started, without a mission.
It is above the mission list in ① Plan. You set the height (0.30 m by default), how long
to hold (10 seconds by default) and the room temperature. It has its own steps for
starting a session, and it needs base stations.

### The mission editor

The mission list is on the Missions page and in ① Plan. Opening a mission shows its
plan, with buttons to edit it, delete it or use it. The editor has a map, a form with
the room and the path, and a divider between them.

- **Select something to change it.** Click the room, an obstacle, a point or the start,
  on the map or in the form. The number boxes of everything else are read-only. Clicking
  empty floor selects nothing.
- **Buttons work on the first click**, even on something that isn't selected. The
  exception is **Remove**, which asks first.
- **Number boxes say what they kept.** If a value is outside the limits, the box says,
  for example, "Kept to 2–300 s".
- **Move points** by dragging them, with the arrow keys (5 cm at a time) or by typing
  numbers.
- **Right-click a point, or press End here**, to make it the end of the flight. Later
  points stay in the plan, but aren't flown.
- **Reverse direction** flies the points in the opposite order.
- **Put the start where the drone is** moves the planned start to the drone.

The agent checks the plan 0.3 seconds after each change, and marks problems in red.

You can save a plan that still has errors and fix it later. Saving needs a room with a
name and a valid outline, and a path with a name and at least one point. A plan with
errors can't be used for a flight. **Cancel** asks before it throws away changes.

Sizes and positions use plain words: length is left to right, width is front to back,
and positions are measured from the left and the front of the map.

### The room map

Auto, Manual and playback all use the same map. The 2-D view is an exact plan from
above. The 3-D view shows heights, and you can turn and zoom it. Press V while the map
has focus to switch. The choice is remembered.

- Base stations are drawn as tripods where the drone has them stored. If a station has
  been moved, it stays in the old place on the map until you measure again.
- Red means that something needs attention: a problem, or a point outside the flyable
  space. The one exception is the small red mark on the drone's nose.
- One line under the map explains only what's drawn on it.
- Labels move around their points so that they don't cover other labels, markers or
  lines.

### Full screen

The steps can fill the whole window. This hides the strip at the top, so full screen has
its own **Land** and **Emergency stop** buttons while the drone is in the air. Escape
leaves full screen. Opening the editor from ① Plan also fills the window.

### Main files

These are in `desktop/src/pages/control/auto/`:

| File | What it does |
|---|---|
| `AutoControl.tsx` | The page's two sides, and full screen |
| `MissionFlow.tsx` | The five steps and the rules for opening each one |
| `StepBar.tsx` | The list of steps |
| `HoverTestPanel.tsx` | The hover test |
| `PositionStep.tsx` | ② Position |
| `FlightPlanCheck.tsx` | ③ Flyable space and ④ Auto-correct |
| `CheckStep.tsx`, `FlyStep.tsx` | ⑤ Fly: the session and checks, then the mission |
| `plan/MissionStep.tsx` | The mission list, and the page for one mission |
| `plan/MissionEditor.tsx` | The editor |
| `plan/ObjectCard.tsx`, `plan/fields.tsx`, `plan/shapeFields.tsx` | The form's cards and number boxes |
| `plan/RoomMap.tsx` | The room map, with `PlanCanvas.tsx` for 2-D and `Room3D.tsx` for 3-D |
| `plan/labels.ts` | Where labels go |
| `plan/path.ts` | Which legs are flown. It repeats the agent's rules |

## Why it's built this way

**The agent checks the plan, not the window.** A second copy of the safety rules in the
window could disagree with the agent's.

**The session doesn't end by itself after a mission.** The operator may want to fly
another one straight away.

**The chosen mission isn't remembered after the app closes.** Remembering it kept
bringing back an old mission. Landing and ending a session also clear the choice.

**The hover test is on Fly.** It was on the setup page for a while, where nobody found
it. It also flies the drone, so it belongs with the flying controls.

**Each step has its own map.** The maps show different things: the plan being edited,
the green area, the corrected path and the live flight.

**Full screen changes the look of the same page instead of opening a copy.** This way an
unsaved plan and the open step aren't lost.

**The 3-D view uses a large library (three.js) that is loaded only when needed.** It
draws only when something changes, so it doesn't compete with the flight controls. If
the computer can't show 3-D, the map stays in 2-D and says why.

**The walls nearest to you are invisible in 3-D.** When they were visible, they caught
every click that was meant for the floor inside the room.

## Things to watch out for

- **All heights are measured from the floor where the drone takes off.** If it takes off
  from a table, every point is higher by the table's height, and nothing can detect
  that. This is why the check before takeoff asks for the drone to be on the floor.
- **Measuring replaces every stored base station.** Always store all the stations that
  the drone can see, or the others are erased.
- **Save a number however its box is closed.** Clicking elsewhere can lock or remove the
  box before it loses focus. That used to lose the number without a message.
- **A click on the map must never scroll the page.** Don't use `scrollIntoView` to show
  the selected card.
- **Don't pass `style` through the drag handles' properties.** It replaces the shape's
  own colours.
- **Everything you can drag in 3-D also needs a number box**, for people who can't drag.
- **Give columns next to a 3-D view `min-w-0`, and give drop-down lists `w-full
  min-w-0`.** Otherwise they push the page wider than the window. The two sides of a
  divider must stretch to full height, or the divider has no height and can't be
  dragged.
- **The two sides are next to each other from 1280 px.** Below that they are stacked,
  and the live readings come first.
- **The website's planner is separate.** See
  [Mission planner](../frontend/mission-planner.md).

## Testing a change

- Use the "Auto" sections of the layout test page, in 2-D and 3-D. It has sample plans,
  and saving works. See [Pages and windows](pages-and-windows.md#testing-a-change).
- To try the editor on a running agent, open
  `harness.html?agent=<token>&port=<port>&edit=<mission id>`. Use a copy of the
  missions, because this really saves them.
- `tests/test_geometry.py` and `tests/test_station_measure.py` in `backend/agent` cover
  measuring the base stations.

## Related

- [Floor plans and missions](../missions/floor-plans.md): rooms, missions, the checks,
  the flyable space and how a plan is adjusted.
- [Mission controller](../missions/mission-controller.md): how the mission is flown and
  what stops it from starting.
- [Pages and windows](pages-and-windows.md): the Fly page, the live readings and the
  keys.
- [Mission planner](../frontend/mission-planner.md): the website's older planner, which
  was removed.
- [Setting up a drone](setup.md): the base station channels, which must be set before ②
  Position.
- [Manual room map](manual-room-map.md): the same map in Manual mode.
- [Playback](mission-playback.md): draws recorded flights on the same map.
- [The desktop app](desktop-app.md): the app's size, and why the 3-D library is
  separate.
- [Data pipeline](../pipeline/data-pipeline.md): makes the results shown after landing.
- [Reading gauge photos](../pipeline/gauge.md): the photos asked for after landing.
- [Turning events into findings](../pipeline/interpret.md): the findings shown with the
  results.
- [Flight safety](../backend/flight-safety.md): when the drone's position can be
  trusted.
- [Layout rules](../../design/layout.md): the window sizes that every page must fit.
