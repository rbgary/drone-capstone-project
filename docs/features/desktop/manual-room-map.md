<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.

This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
(Claude Opus 5.5, Anthropic, 2026). It re-dates the doc against redesign v3.

This file was modified on 11/26/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It re-dates the doc after PR #10 and PR #9; nothing in it changed.

This file was modified on 11/4/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It notes, in two lines that mention it, that the
team removed the manual-control lock.
-->

# The Manual room map

Last verified: 2026-12-24 (against the code; nothing was flown for this check)

In Manual mode, the Fly page shows a map of the room with the drone in it. Nobody has to
draw the room: the map comes from where the base stations are. It also shows which way
each arrow key will move the drone, before and during the flight.

## Status

| Part | Status |
|---|---|
| The map, the arrows around the drone, and the base station status | Working |
| Flying in Manual with two base stations | The team has flown many times with two stations. Which of those flights were in Manual isn't recorded |
| Stopping the drone at the edge of the green area | Not built. The green is only shown |
| Tuning Manual flight from a recording with both stations | Not done |

## How it works

### What the map shows

| On the map | Meaning |
|---|---|
| Green area | Where the base stations' signals should reach inside the agent's flying area. It uses the same prediction as Auto, from 0.1 m up to the flight ceiling |
| The drone | Its live position, drawn 2.5 times larger than in Auto because it's what you're flying |
| The line behind it | About the last minute of its path. Solid green where the position was measured, dashed amber where it was only estimated |
| F, B, L and R around the drone | Where ↑, ↓, ← and → will move it right now |
| The red mark on the drone | The drone's nose |
| Tripods | The base stations, with their channel numbers |

The map can be 2-D or 3-D, and **Full screen** makes it fill the window. It takes up the
space above the command log, and you can drag the divider between them.

The Live card on the right shows how many stations the drone can hear, for example "2 of
2". The command log gets a new line each time that changes.

### When there's no map, or no position

| Situation | What you see |
|---|---|
| The stations haven't been measured | The stages from [Setting up a drone](setup.md#from-the-signal-to-a-position), and **Measure from where the drone sits** |
| A station was moved | Press **Measure again** above the map. This is off during a flight |
| The position is lost in the air | The drone stays where it was last placed, with a dashed ring in the warning colour. The page says "Position lost" and which stations it can hear |
| There's no position before takeoff | The reason comes first, then **Look again for the base stations** as the main button, and **Fly on the barometer — I am flying it by eye** as the second |

Messages about the position appear under the map, never on top of it.

### Main files

| File | What it does |
|---|---|
| `desktop/src/pages/control/ManualMap.tsx` | The map, the messages under it, and measuring |
| `desktop/src/pages/control/auto/plan/RoomMap.tsx` | The map itself, shared with Auto and playback |
| `desktop/src/pages/control/auto/plan/keyArrows.ts` | The four arrows around the drone |
| `desktop/src/lib/keyDirections.ts` | Works out which way ↑ points |
| `desktop/src/lib/stationsHeard.ts` | Which stations the drone has heard in the last 2 seconds |
| `desktop/src/lib/commandLog.ts` | Writes the station changes to the log |
| `backend/agent/dronedeck/session.py` | `manual_space`, which works out the green area |

The map gets the green area from `GET /station/space`.

## Why it's built this way

**The map exists because of a bad flight.** In October 2026 a Manual flight started
while the drone could hear no base station. It flew on the barometer, which swung
between −0.6 m and +2.5 m while the drone was meant to be at 0.62 m, and the drone
bounced hard. Nothing on the screen had said that the stations weren't heard. The reason
is now shown before a barometer flight, and saved with the session.

**The arrows show where the keys move the drone, not where its nose points.** The arrow
keys never follow the nose. A letter F on the nose would be wrong after the first turn.

**The green area isn't a fence.** It shows where the position can be trusted. The agent
still keeps the drone inside its square flying area. Stopping it at the edge of the
green would change the safety rules, so that's left for the team to decide.

**The drone never disappears from the map.** In one flight the drone heard both stations
on the floor and neither of them from about 0.3 m up. The map used to remove the drone
when that happened, which was the moment the operator needed it most.

## Things to watch out for

- **Never decide whether a station is heard from one reading.** The signal flickers even
  when both stations are in view. A station counts as heard if any reading in the last 2
  seconds had it.
- **The time in the live data is in seconds**, not milliseconds.
- **If the stations drop out in the air, find out why first.** Carry the drone up by
  hand and watch the base station status. If they drop out by hand too, something blocks
  the view. If they don't, the motors are the likely cause. This hasn't been settled
  yet.
- **`keyDirections.ts` repeats a rule from the agent.** If the agent's rule for the
  arrow keys changes, change both.

## Testing a change

- `tests/test_station_measure.py` (`TestManualSpace`), `tests/test_api.py`
  (`TestStationSpace`) and `tests/test_session.py` in `backend/agent` cover the agent's
  side.
- The layout test page has Manual sections for flying, on the ground, and without a
  position. See [Pages and windows](pages-and-windows.md#testing-a-change).

## Related

- [Manual control](../backend/manual-control.txt): how the keys fly the drone, and how
  the direction of the arrow keys is chosen.
- [Auto mode](auto-control.md): the same map, base stations and green area, used for
  missions.
- [Setting up a drone](setup.md): the stages from a signal to a position.
- [Pages and windows](pages-and-windows.md): the Fly page that this map is part of.
