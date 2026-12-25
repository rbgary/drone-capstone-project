<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.

This file was modified on 11/26/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It re-dates the doc after PR #10; nothing in it changed.
-->

# Floor plans and missions

Last verified: 2026-12-24 (against the code; nothing was flown)

Before the drone can fly by itself, someone draws the room and the points to inspect.
This doc explains what a room and a mission contain, how the agent checks them, and
how a saved plan is adjusted to where the drone is. Nothing described here flies the
drone: see [Mission controller](mission-controller.md) for that.

## Status

| Part | Status |
|---|---|
| Rooms, missions, checks and saving | Working |
| The editor in the desktop app (① Plan) | Working |
| Adjusting the plan before takeoff | Working, tested without a drone |
| The predicted flyable space | Working. How closely it matches the real area has not been measured |
| Measuring the flyable space by carrying the drone | The agent supports it, but no app screen uses it |
| Noticing that a base station has moved since the room was drawn | Not built |
| Saving plans online | Not built. Plans stay on the laptop where they were made |

## How it works

### Rooms

A room is the floor plan of one real space.

| Part | What it is |
|---|---|
| Geofence | The closed boundary the drone must stay inside: a rectangle, a circle, or a shape with 3 to 64 corners. It also has a lowest and highest height, 0.10 m and 1.00 m by default. |
| Obstacles | Lines, rectangles or circles the drone must avoid. Each can have a height. Without one, it counts as reaching the ceiling. |
| Clearance | How far the drone stays from obstacles and from the boundary. The default is 0.25 m, and it can be 0.05 m to 1.00 m. |
| Coverage | The measured flyable space, if there is one. See [The flyable space](#the-flyable-space). |

The room must fit inside the agent's flying area, which is 2 m in each direction from
the origin (4 m × 4 m).

### Missions

A mission is a plan for one room. Several missions can share a room.

| Part | What it is |
|---|---|
| Planned start | Where the plan begins while it is being drawn. The code calls it `home`. |
| Inspection points | Up to 100, in order. Each has an id, a position, a height and a hold time of 2 to 300 seconds. |
| Takeoff height | How high the drone rises first: 0.40 m by default. The code calls it the cruise height. |
| Speed | One for the whole mission: Steady (0.10 m/s), Normal (0.15 m/s) or Brisk (0.20 m/s, the default). |
| Return to start | Whether to fly back over the start before landing. On by default. |
| End point | Optional. The drone lands at this point. Later points stay in the plan but aren't flown or checked. This overrides "return to start". |

Positions are in metres from the origin, the spot where the drone was sitting when
the base stations were measured. Heights are measured from the floor at takeoff.

### The checks

The agent checks every point and every straight line between points (a **leg**):

- Points and legs must be inside the geofence, at an allowed height, and at least the
  clearance away from its edges.
- They must pass beside each obstacle by at least the clearance. If the obstacle has a
  height, they may pass over it instead, by at least the clearance. A leg is judged at
  its lower end.
- The start and the landing spot must be beside every obstacle, never over one,
  because the drone takes off from and lands on the floor there.

The checks return a list of every problem and where it is. An **error** stops the
mission from flying. A **warning**, such as "coverage not measured", doesn't.

The editor has no copy of these rules. It sends the plan to the agent as you draw,
using `POST /missions/validate`.

### The flyable space

The flyable space is where the drone can trust its position. It appears in green on
the maps. It says nothing about walls: the drone can't sense them, so they must be
drawn as the boundary or as obstacles.

The agent uses the first of these that is available:

1. **A prediction**, calculated from where the base stations are. It assumes that each
   station sees 150° across, 110° up and down, and 6 m away. The 6 m is an assumption,
   not a measurement.
2. **A survey** saved with the room. Someone carries the drone around with the motors
   off, and the agent records where its position could be trusted. A wrong survey can
   be removed with `POST /rooms/{id}/coverage/forget`.
3. **The default flying area** of 4 m × 4 m.

By default, one base station in view is enough. Set `DRONEDECK_MIN_STATIONS=2` to
require two.

### The plan that will fly

A saved mission is never flown exactly as saved. `plan_to_fly` in `fit.py` makes a
copy for each flight:

1. **It moves the path to the drone.** Every point shifts by the same amount, so the
   path starts where the drone is. The path isn't rotated, and the geofence and
   obstacles don't move. Points after an end point are dropped.
2. **It works out the space.** This is the part of the geofence that is also inside the
   flyable space.
3. **It moves points that don't fit.** A point outside that space, or too close to an
   edge or obstacle, moves to the nearest suitable spot within 3 m. Heights are brought
   into the allowed range. Points that are already fine never move.
4. **It runs the checks again** on the result.

Two things are never fixed automatically. The start is where the drone is, so if that
isn't suitable, move the drone. A leg that crosses an obstacle isn't sent around it,
so change the plan.

The preview in the app and the real flight both use this function. Each move is shown
in the app and saved with the flight.

### Saving

Rooms and missions are JSON files on the laptop, in the `rooms` and `missions`
folders of the app's data folder.

- A mission can be saved once it has at least one inspection point and its room is
  saved. It doesn't have to be safe yet: the checks stop it from flying, not from being
  saved.
- Changing a mission that has already flown creates a new revision. Each flight also
  keeps its own copy of the plan it flew.
- Saving without changes does nothing.
- A room can't be deleted while missions use it.

### Main files

All in `backend/agent/dronedeck/mission/plan/`, except where shown.

| File | What it does |
|---|---|
| `floorplan.py`, `geofence.py`, `obstacles.py` | The room and its parts |
| `mission.py` | The mission, its points, and the estimate of how long it takes |
| `validate.py` | All the checks |
| `coverage.py` | The predicted and measured flyable space |
| `fit.py` | The plan that will fly |
| `store.py` | Saving and loading |
| `shapes.py` | The geometry the other files share |
| `backend/agent/dronedeck/api/rest.py` | The routes under `/rooms`, `/missions`, `/survey` and `/plan/limits` |
| `desktop/src/pages/control/auto/plan/` | The editor and the maps |
| `desktop/src/pages/control/auto/FlightPlanCheck.tsx` | ③ Flyable space and ④ Auto-correct |

## Why it's built this way

**The whole path moves with the drone.** The room's position was never measured on the
floor, and the origin is only wherever the drone sat when the stations were measured.
A saved position therefore doesn't mark a real place. Moving the path keeps its shape
and spacing: a 1 m square stays a 1 m square.

**The flyable space never changes the saved plan.** It used to limit the drawing
itself. A bad survey then stretched one room's map to 102 m and made the room
unusable. Now it only affects the copy made for each flight.

**The prediction covers the whole map, not just the room.** When it was calculated
inside the geofence, it only ever showed the room's own outline.

**A survey only counts positions the drone trusts.** An early version counted every
reading where a station was visible. It was walked before the station had been
measured, so it saved a drifting position and an area from -100 m to +100 m. A survey
now can't start until the drone has a trusted position, and it counts separate places
rather than readings.

**The default clearance is calculated.** It is half the drone's width (about 0.05 m),
plus the drift at which the manual flight system reacts (0.15 m), plus the error in the
position (about 0.05 m). Without it, normal drift near the boundary would make the
safety guard land the drone.

**Legs are checked as well as points.** Two points can both be clear with a bench
between them. In an L-shaped room, a leg can leave the room even though both ends are
inside.

**The boundary is always closed.** An open line has no inside, and one that crosses
itself doesn't have a clear one. A circle is stored as a shape with 32 sides, so every
check deals with only one kind of shape.

**There is one speed per mission.** The drone leans whenever it changes speed, and
leaning makes it less steady at the next point.

**The minimum hold is 2 seconds.** That gives about 20 readings at each point. It was 5
seconds, but the drone was spending too long at each one.

**An obstacle with no height counts as reaching the ceiling.** If the height isn't
known, flying over it isn't safe.

**Saving uses `POST`, never `PUT` or `DELETE`.** The agent only accepts `GET` and
`POST` from the desktop app, and that list is kept short on purpose.

## Things to watch out for

- **Moving a base station changes where saved plans are.** Nothing detects this. Run
  ② Position again after moving one, and check the plan on the map.
- **The prediction can't see furniture.** A cabinet that blocks a base station's light
  isn't taken into account.
- **Only low obstacles can be flown over.** With the 1.00 m height limit and the
  default clearance, that means 0.75 m or lower. If the height you enter is 10 cm too
  low, the drone passes 10 cm closer.
- **Hovering over a surface hasn't been tested.** Air pushed back up from a table can
  make the drone less steady.
- **Never change a saved point's id.** Every reading taken there is labelled with it.
- **Keep the planning code separate from the flight code.** Nothing in `mission/plan/`
  may import `dronedeck.flight`, so that plans can be drawn and checked without a
  drone. `test_boundaries.py` checks this.
- **Ids become file names.** They may only contain letters, digits, `-` and `_`, so that
  an id can't point outside the folder. Room and mission ids can have up to 64
  characters, and point ids up to 32.
- **The survey has no screen.** The next person to work on it should either add one or
  remove the survey.
- **The website's planner uses an old format.** Its pages have been removed from the
  website, and nothing flies the plans it made. See
  [Mission planner](../frontend/mission-planner.txt).

## Testing a change

The tests are in `backend/agent/tests/mission/`, and none of them need a drone. From
`backend/agent`, run `pytest tests/mission`. The most relevant files are
`test_validate.py`, `test_geofence.py`, `test_fit.py`, `test_coverage.py`,
`test_store.py` and `test_api_missions.py`.

## Related

- [Mission controller](mission-controller.md): flies the plan that this part prepares.
- [Auto control](../desktop/auto-control.txt): the editor and the five steps in the
  desktop app.
- [Agent API](../backend/agent-api.txt): how the desktop app is allowed to call these
  routes.
- [Flight safety](../backend/flight-safety.txt): the guard that watches the geofence
  during a flight, and when a position can be trusted.
- [Mission planner](../frontend/mission-planner.txt): the website's older planner,
  which is no longer used.
