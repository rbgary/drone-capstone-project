# Missions

Last verified: 2026-12-24

A mission is a flight the drone makes by itself: it takes off, visits a list of
inspection points, takes readings at each one, and lands. These docs explain how
missions are planned, flown and tested.

If you are new to this, start with
[How autonomous flight works](how-autonomous-flight-works.md).

| Doc | What it covers | Code |
|---|---|---|
| [How autonomous flight works](how-autonomous-flight-works.md) | The whole system in one page, from the base stations to the landing | |
| [Floor plans](floor-plans.md) | What to fly: rooms, obstacles, missions, the safety checks, and how a plan is adjusted before takeoff | `backend/agent/dronedeck/mission/plan/` |
| [Mission controller](mission-controller.md) | How a mission is started and flown, what stops it from starting, and what is saved | `backend/agent/dronedeck/mission/controller/` |
| [Mission controller rules](mission-controller-rules.md) | The numbered rules (`T8`, `E5` and so on) that the code and tests refer to | |
| [Mission lab tests](mission-lab-tests.md) | The real flights still to do, and how to measure the controller's four guessed values | |

## Related

- [Auto control](../desktop/auto-control.txt): the desktop screens where missions
  are planned and flown.
- [Data pipeline](../pipeline/data-pipeline.md): what happens to a mission's
  readings after it lands.
- [The original plan](../../plans/2026-09-28-missions-and-pipeline.txt): a record of
  how missions were first designed. Parts of it are out of date.
