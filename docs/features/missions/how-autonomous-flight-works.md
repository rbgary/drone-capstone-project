<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.

This file was modified on 11/20/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). The motor lock after a landing is fixed, and flown once on 11/20 without locking.
-->

# How autonomous flight works

Last verified: 2026-12-24 (against the code; nothing was flown)

This page follows a mission from start to finish: how the drone knows where it is,
how a plan is drawn and adjusted, and what happens in the air and after landing.
Each section links to the doc with the details.

## The rule everything follows

Only the laptop with the Crazyradio plugged in can command the drone. A program on
that laptop, called the agent, is the only thing that uses the radio. The desktop
app sends its requests to the agent.

## The five steps in the app

The Auto screen in the desktop app has five steps, which match the sections below:

| Step | What happens |
|---|---|
| ① Plan | Draw a room and a mission, or choose a saved one |
| ② Position | Measure where the base stations are, so the drone knows its own position |
| ③ Flyable space | See the area where the drone can trust its position |
| ④ Auto-correct | See the plan as it will actually be flown |
| ⑤ Fly | Run the checks, confirm the area is clear, and start |

## 1. How the drone knows where it is

A **base station** sweeps laser light across the room many times a second. The
**Lighthouse deck**, a small board on top of the drone, has four light sensors. By
timing when each sweep reaches each sensor, the drone works out its direction from
the base station.

A direction isn't a position. The drone also has to know where the base station
stands and which way it points. This is called the station's **geometry**, and it is
measured in ② Position with one press, from wherever the drone is sitting:

1. The four sensors are a known 3 cm apart, so how far apart they look gives the
   distance to the station.
2. This produces two possible answers that mirror each other. The agent keeps the one
   where the station is upright.
3. The result is stored on the drone and survives turning it off. The spot where the
   drone was sitting becomes the origin, (0, 0, 0).

From then on, the drone calculates its own position many times a second. One base
station is enough, but two are better: if something blocks one, the drone can still
use the other. ② Position measures both with the same press.

Each station needs its own **channel**, set in Set up over USB. If two share a
channel, their sweeps overlap and the drone can't use either.

The agent only accepts a position if the drone is using a measured station and its
own estimate of the error is under 10 cm, or under 5 cm to start a flight. Otherwise
the app shows no position, rather than a number that is drifting.

Details: [Setting up a drone](../desktop/setup.md),
[Auto mode](../desktop/auto-control.md) and
[Flight safety](../backend/flight-safety.md).

## 2. The flyable space

The flyable space is the area where the drone can trust its position. The app draws
it in green on every map. The agent calculates it from where the base stations are
and how far they can see, so nobody has to walk the drone around the room.

Details: [Floor plans](floor-plans.md#the-flyable-space).

## 3. The plan you draw

A plan has two parts:

- **A room:** a closed boundary, and any obstacles inside it. It is drawn inside a
  4 m × 4 m area.
- **A mission:** a planned start, a list of inspection points (each with a position,
  height and hold time), one speed, and where to land. The highest a point can be is
  1 m.

Both are saved exactly as drawn. Nothing that happens at flight time changes them.

Details: [Floor plans](floor-plans.md).

## 4. The plan that will fly

The drone is rarely sitting exactly on the planned start, so the agent makes an
adjusted copy of the plan for each flight:

1. The whole path moves so that it starts where the drone is. Its shape, directions
   and heights stay the same.
2. The boundary and obstacles stay where they are.
3. Any point that is now outside the flyable space, or too close to an edge or an
   obstacle, moves to the nearest suitable spot. Points that are already fine stay.
4. Every point is checked, and so is every straight line between them.

The app names each point that moved. If the plan can't be made safe, the app says
why, and the mission can't start. The map in ④, the map in ⑤ and the flight itself
all use the same copy, so what you see is what will fly.

Details: [Floor plans](floor-plans.md#the-plan-that-will-fly).

## 5. Starting

Starting a session runs the checks: radio, battery, motors, positioning deck, base
stations and position. The operator then confirms that the area is clear.

If anything would stop the mission from starting, ⑤ Fly lists every reason and what
to do about it.

Details: [Mission controller](mission-controller.md#what-stops-a-mission-from-starting)
and [Sessions and modes](../backend/sessions-and-modes.md).

## 6. Flying

Two parts of the agent share the work. The **mission controller** decides where to go
next and when. The **manual flight system**, the same code that flies the drone in
Manual mode, decides how to get there.

A mission goes like this:

1. Take off to the mission's takeoff height.
2. Fly to the first point and wait until the drone is steady.
3. Hold there. Readings are labelled with the point only during the hold.
4. Repeat for each point.
5. Fly back over the start and land, or land at the last point.

While it flies:

- **The operator can always stop it.** `L` or **Land** lands the drone, and **Emergency
  stop** cuts the motors. Pressing a movement key is meant to end the mission and hand
  over control. The agent supports this, but the desktop app doesn't send those keys
  during a mission yet: see [Pages and windows](../desktop/pages-and-windows.md#status).
- **A safety guard watches throughout.** It lands the drone if it leaves the room's
  boundary or the battery is low, and stops the motors if the position is lost.
- **The desktop app must stay open.** If the agent stops hearing from it, the drone
  lands.

Details: [Mission controller](mission-controller.md),
[Manual control](../backend/manual-control.md) and
[Flight safety](../backend/flight-safety.md).

## 7. After landing

The readings are saved on the laptop during the flight and uploaded afterwards. The
plan that was flown is kept with them. The data pipeline then gives each inspection
point a verdict, which the app shows under ⑤ Fly.

The spot where the drone landed becomes the start of the next flight.

Details: [Data pipeline](../pipeline/data-pipeline.md) and
[Offline sync](../backend/offline-sync.md).

## Still to do

- **Fly the mission lab tests.** Four of the mission controller's values are still
  guesses. [Mission lab tests](mission-lab-tests.md) explains how to measure them.
- **Record the flights with two base stations.** The team has flown many times with
  two, but the flight log has no entries for those flights, so there are no
  measurements to compare with flying on one.

## Related

- [Missions](README.md): the list of mission docs.
- [Mission lab tests](mission-lab-tests.md): the real flights still to do.
- [Flight log](../../flight-log.txt): what happened on real flights.
