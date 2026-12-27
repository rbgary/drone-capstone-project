<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.

This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). Room mode's keys are worded by the map's F, B, L and R arrows.

This file was modified on 11/20/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). Every graceful stop now ends stop, then notify, so the drone no longer
locks after a landing; the emergency stop still latches.

This file was modified on 11/4/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records that the manual-control lock was removed;
anyone on the team may now change how the keys fly the drone.
-->

# Manual control

Last verified: 2026-12-24 (against the code; nothing was flown)

Manual mode flies the drone from held keys. The app reports which keys are down, and the
agent turns that into smooth commands 50 times a second. When every key is released, the
drone holds its height and, with base stations, its place.

Missions use the same code. The [mission controller](../missions/mission-controller.md)
only changes who decides where to go, so a problem here affects Auto as well.

## Status

| Part | Status |
|---|---|
| Flying and holding with base stations | Working on the real drone |
| Landing without locking the motors | Fixed and flown on 2026-11-20. A second mission in the same session without a reset isn't on record |
| Flying without base stations | Experimental. The height wanders and the drone drifts |

## How it works

### Flying it

| Key | What it does |
|---|---|
| Start | The propellers turn slowly on the ground. Nothing lifts |
| `W` / `S` | Up and down. Hold `W` to take off |
| `A` / `D` | Turn the nose left and right. This doesn't change what the arrows do |
| Arrow keys | Move the drone |
| `Shift` (held) | Reverses the arrow keys while it's down, for when the drone faces you |
| `L` | Land |
| Emergency stop | Hold the button for one second. The motors stop. It has no key |
| Hover at | Rises to a height and holds it, without holding `W` |

Opposite keys cancel out, and the drone holds still. Keys for different directions
combine, so `W` and an arrow climb while moving. The full keyboard rules are in
[Pages and windows](../desktop/pages-and-windows.md).

### The point the drone follows

With base stations, the agent keeps one **target point**: x, y, height and heading. It
sends that point to the drone every time, whether the drone is moving or not. Each key
moves one part of the point, and the parts that no key is touching never change. That is
why `W` climbs straight up, and why letting go needs no extra step: the point has simply
stopped moving.

The drone's own controller corrects towards the point 100 times a second.

The point can't get more than 0.30 m ahead of the drone. If something holds the drone
back, it can't build up a large error and then lurch when it comes free.

### Which way the arrows go

The arrows never follow the drone's nose, because an operator can easily lose track of
which way it faces. The operator chooses one of two settings:

| Setting | Up arrow means |
|---|---|
| **From you** (the default) | Away from where the operator stands. Left and right go around them |
| **Room** | The room's forward direction, which was set when the base stations were measured |

"I'm here" saves the drone's current position as the operator's spot: carry it to your
feet, or fly it over your head. Without that, the takeoff spot is used. The setting and
the spot are kept on the laptop in `controls.json`, and can be changed in the air.

Sometimes the chosen setting can't be used, and the app says so:

| Situation | What the arrows do instead |
|---|---|
| Within 0.50 m of the operator's spot, until 0.60 m away again | Follow the room, because "away" has no clear direction |
| No position, which includes every flight without base stations | Follow the way the nose pointed at takeoff, however the drone turns afterwards |
| Not even a heading is reported | Follow the nose |

Without base stations, set the drone down facing away from you, so that the up arrow is
away from you.

### Smooth movement

No command changes in a jump. Climbing, moving, tilting and turning all speed up and
slow down at a limited rate, so releasing `W` stops the climb within about 4 cm.
Pressing Land in the middle of a climb is smooth too.

### Going to a height or a point

The agent can also be given a goal, and the same movement code flies to it:

- `hold_at(height)` is used by "Hover at".
- `fly_to(x, y, height)` is used by missions. It is refused on the ground and without a
  position. A mission can choose a slower speed, never a faster one.

Both slow down before they arrive. Without that, climbing overshot by 2.6 cm.

**Any held key cancels every goal.** This is checked in one place, before anything
moves, so the operator can take over. The desktop app doesn't send movement keys during
a mission yet, though: see [Pages and windows](../desktop/pages-and-windows.md#status).

### Flying without base stations

The drone switches to a height estimate that uses the air pressure sensor. `W` and `S`
still move a target height, but the arrows tilt the drone instead of moving a point.
Landing lowers the target to the floor, waits 0.6 seconds, and stops the motors.

Pressure is a poor way to measure height indoors. In one flight the reading swung by 72
cm while the target didn't move, compared with 1.3 cm using a base station. Nothing
measures the sideways position at all, so the drone coasts after an arrow is released.
Tap the opposite arrow to stop it.

### Landing and losing contact

- The app must send a heartbeat. After 0.5 seconds of silence, the drone lands. This
  covers a crashed app, a locked laptop and a closed lid.
- When the app's window loses focus, it releases every key, and the drone holds its
  height.
- With base stations, the landing runs on the drone itself, so it finishes even if the
  radio drops after it starts.

### The numbers

| Setting | Value |
|---|---|
| Commands per second | 50 |
| Climbing and descending | 0.15 m/s |
| Arrow keys, with a position | 0.12 m/s |
| Missions | up to 0.20 m/s |
| Turning | 30° per second |
| Tilt without a position | 2.5°, building up at 8° per second |
| Speeding up and slowing down | 0.30 m/s² for height, 0.40 m/s² sideways, 90°/s² for turning |
| Highest | 1.00 m, or 0.80 m without base stations |
| Landing | 3 s, or 0.25 m/s without base stations |
| Propellers turning on the ground | thrust 11,000 of 65,535 |
| Drift worth logging | 0.15 m from the point |

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/flight/manual.py` | The 50-times-a-second loop, the target point, the goals and landing |
| `backend/agent/dronedeck/flight/keyframe.py` | Works out which way the arrows go |
| `backend/agent/dronedeck/flight/controls_store.py` | Saves the arrow setting and the operator's spot |
| `backend/agent/dronedeck/flight/link.py` | The connection to the drone, and where the position comes from |
| `desktop/src/lib/keys.ts` | Turns the keyboard into held keys, including Shift |
| `desktop/src/pages/control/ArrowFrame.tsx` | The "From you" and "Room" choice, and "I'm here" |

## Why it's built this way

**The agent makes the commands, not the app.** The drone stops accepting control when
commands arrive slower than about 10 times a second. If each key press were one command,
a late packet could drop the drone. The app can freeze or close, and the flight must not
depend on it.

**The keys move a point, not a speed.** The first version sent a speed. A speed never
says where the drone should be, so sideways slip went unnoticed, and "speed zero" means
stop, not stay. One degree of tilt that nobody notices moves the drone 34 cm in two
seconds. Other flight software, such as PX4 and ArduPilot, holds a position in the same
way.

**The agent doesn't add its own correction.** The drone corrects itself 100 times a
second, and the agent only sees 10 readings a second. A height hold in the agent was
tried in simulation and removed, because it was never steady. See
[Flight tuning](flight-tuning.md).

**The keys don't control thrust.** With direct thrust, letting go drops the drone and
holding on climbs without limit.

**The arrows return to normal the moment Shift is released.** Earlier versions could
turn the arrows for the rest of the flight, or save the choice for the next one. Both
lost the drone in the lab: one flew backwards at every takeoff, and in the other, nine
presses meant as "reverse" turned the arrows by 90°. Don't bring back anything that
changes what the arrows mean after a key is released.

**An arrow works for as long as it's held.** One version ended the tilt after a second.
An operator holding a key to bring back a drifting drone found that it had stopped
working.

**The arrow keys are slower than missions.** The key speed and tilt were lowered to make
flying by hand steadier. Tests check that these numbers don't change missions.

## Things to watch out for

- **After every normal landing, send "stop", then `send_notify_setpoint_stop()`.** With
  only the stop, the drone locks its motors about 2 seconds later, because its firmware
  thinks a flying drone has lost its commands. The emergency stop is meant to lock, and
  Reset drone clears it.
- **Send one zero-thrust command before any other.** The firmware ignores all thrust
  until it sees a zero. Without it the app said that the propellers were turning, and no
  key did anything.
- **Don't fly to a position that jumped.** If the position moves faster than 2.0 m/s
  between readings, the estimate is wrong, not the drone. The agent keeps the previous
  point, and believes a new place only after it has stayed for about 0.1 seconds.
- **Use the drone's own estimate of its error.** Above 10 cm, the position no longer
  moves or limits the target point.
- **If the arrows are wrong, check the geometry before the code.** On one flight,
  forward went backward because the stored base station positions were from another
  setup. Reversing the keys would have hidden the fault, and missions would have
  inherited it.
- **`PITCH_SIGN = -1` is correct.** It was checked against the firmware's code and
  against recorded flights.
- **Mark the operator's spot again after measuring the base stations.** The room's
  origin moves, so the old spot is somewhere else.
- **Time the loop against a deadline.** Sleeping for a fixed 1/50 s after each step gave
  38 commands a second instead of 50.
- **Block the space bar on key down and key up.** The app's browser engine presses a
  focused button when space is released.

## Testing a change

- In `backend/agent`, run `tests/test_manual.py`, `tests/test_keyframe.py` and
  `tests/test_controls.py`. `TestFlyTo` flies goals with a simulated drone.
- In `desktop`, `pnpm test` covers the keyboard.
- Then fly it. `docs/flight-log.txt` has a ladder of lab steps, from checks with no
  motors to flying a square. Start from the bottom after any change to how the drone
  flies.

## Related

- [Flight safety](flight-safety.md): the guard that watches every manual flight.
- [Flight tuning](flight-tuning.md): the settings changed on the drone before each
  flight, and the recording of what it did.
- [Flight status](flight-status.md): what has been proven on the real drone.
- [Sessions and modes](sessions-and-modes.md): how a manual flight starts and ends.
- [Agent API](agent-api.md): how held keys and heartbeats reach the agent.
- [Mission controller](../missions/mission-controller.md): flies missions with `hold_at`
  and `fly_to`.
- [Mission controller rules](../missions/mission-controller-rules.md): what the mission
  controller expects from this code.
- [Pages and windows](../desktop/pages-and-windows.md): the keyboard, and the arrow
  settings on screen.
- [Manual room map](../desktop/manual-room-map.md): shows which way each arrow goes.
