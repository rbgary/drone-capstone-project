<!--
This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records the default mode back to Auto, and the app without a DPP switch.

This file was modified on 11/20/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). The Hover test refuses a locked drone, and a completed one records
no abort reason.
-->

# Sessions and modes

Last verified: 2026-12-24 (against the code; nothing was flown)

A session covers everything from connecting to the drone until the operator ends it.
This doc explains the states a session goes through, the difference between Auto and
Manual, and what happens when something goes wrong.

All of this is decided in the agent. The desktop app shows the session and sends
requests, but never decides what is allowed.

## Status

Working, and used on real flights. Reset drone was measured on the lab drone at 9.4
seconds, from pressing the button to finished checks.

## How it works

### The states

| State | Meaning | What can happen next |
|---|---|---|
| `signed_out` | Nobody is signed in | Sign in |
| `idle` | Signed in, no session | Start a session |
| `starting` | Connecting and running the checks | Wait |
| `checks_failed` | The drone didn't answer, or a check blocked it | Start again, or Retry if the session is open |
| `awaiting_confirmation` | The checks are done | Confirm that the area is clear |
| `ready` | The drone may fly | Fly, or run the battery and motor test |
| `busy` | Flying or testing | Land, or emergency stop |
| `ending` | Landing if needed, then saving | Wait |

### Auto and Manual

| | Auto | Manual |
|---|---|---|
| What it flies | A mission, or the hover test | Held keys, or "Hover at" |
| Needs a position | Yes | No |
| Checks and confirmation | The same in both | The same in both |

The app opens in Auto. **A session keeps the mode it started in.** To change mode, end
the session and start another one. In the meantime, the app shows a lock on the other
mode's page, while Land, Emergency stop and End session always work.

If the checks find that the drone can't hold a position, the session is **unassisted**.
Auto is refused, and Manual flies by the barometer once the operator has confirmed that
separately. Someone flying without base stations should switch to Manual before starting
the session. See [Flight safety](flight-safety.md#the-checks-before-a-flight).

### Starting and ending

Start session is the only way to switch the drone on for flying, and End session the
only way to switch it off. Ending a session:

1. lands the drone if it's in the air
2. closes the flight and the session records
3. processes the session's own readings (see
   [Session processing](../pipeline/session.md))
4. closes the connection and starts an upload

Closing the app does the same.

After a normal flight, the session goes back to `ready`. If the battery ran low, the
session ends as well, because that battery shouldn't fly again.

### After a flight ends badly

If the guard ended the flight, or the operator used the emergency stop, nothing can fly
until the drone has been checked again. There are two buttons for this, and both keep
the same session, history and audit trail:

| Button | What it does | When to use it |
|---|---|---|
| **Retry** | Runs every check again | The drone looks fine |
| **Reset drone** | Stops the motors, restarts the drone over the radio, then runs every check | After a crash, or when the motors are locked |

Reset drone works at any time in a session, even in the air, where it stops the motors
at once and the drone falls. It's refused while the checks are running or the session is
ending. After the restart it waits 4 seconds, then tries to reconnect for 12 more. If
the drone doesn't answer, the app says to switch it off and on by hand.

With no session open, Reset drone only restarts the drone.

### Standby

When someone is signed in and no session is running, the agent stays connected to the
drone so that the app can show live readings. This is called standby. It never starts
the motors, runs no checks and saves nothing.

| `radio.state` | Meaning |
|---|---|
| `off` | Nobody is signed in |
| `searching` | No drone found yet. The message says why |
| `connected` | Connected, motors off |
| `paused` | The operator pressed Disconnect, so another program can use the radio |
| `restarting` | The drone is restarting |

It looks for the drone at sign-in, 2 seconds after a connection closes, and every 15
seconds until it finds one. A new session takes over the standby connection and still
runs every check. Set `DRONEDECK_STANDBY=0` to turn standby off.

### Staying signed in

After signing in, the agent saves a sign-in token in its data folder, in `session.json`,
which only this user can read. It is used the next time the agent starts. Signing out
deletes it, and so does a token that no longer works.

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/session.py` | The session, its states and everything it allows |
| `backend/agent/dronedeck/flight/link.py` | The only code that talks to the radio |
| `backend/agent/dronedeck/sync/auth_store.py` | Saves the sign-in |
| `desktop/src/lib/sessionMode.ts` | Which page is locked while a session is open |

## Why it's built this way

**The agent decides, not the app.** The app can crash or be reloaded, and whether the
drone may fly must not depend on that.

**A session can't change mode.** Its checks and its confirmation were made under one
mode's rules. Manual accepts a drone that can't hold a position, and Auto never does.

**Signing in comes first.** Every flight must have a name on it. See
[Audit trail](audit-trail.md).

**Reset drone restarts the drone, and doesn't only check it.** A crash can leave things
inside the drone that only a restart clears, such as locked motors.

**Every finished flight gives the session back.** Once, a tumble left the app busy with
no way to end the session.

## Things to watch out for

- **Never search for the drone while a session is using it.** Searching every 2 seconds
  once left the radio unusable, with "No such device". The app checks `/health` instead,
  which doesn't touch the radio.
- **Only one part of the agent opens or closes the connection at a time**, using
  `Session._link_lock`. A session that starts while standby is connecting waits, and
  takes over that connection.
- **Don't close a lost connection from cflib's own thread.** It can block forever.
  Standby hands the closing to another thread. During a session, the guard deals with a
  lost connection.
- **When a connection closes, the app has to clear its readings.** Otherwise a drone
  with a flat battery still looks live.
- **Two parts can try to finish the same flight.** `_finish_lock` makes the second wait,
  so that "Motors stopped" can't appear on top of a reset that has already begun.
- **Drones are identified by hardware id** (`cf-…`), so readings stay with the right
  drone when there are several.

## Testing a change

`tests/test_session.py` in `backend/agent` covers the states, both modes, standby, Retry
and Reset drone, using a stand-in for the drone. Tests set the mode they need instead of
relying on the default.

## Related

- [Flight safety](flight-safety.md): what the checks look at, and when the guard ends a
  flight.
- [Manual control](manual-control.md): flying in Manual mode.
- [Mission controller](../missions/mission-controller.md): what happens after Start in
  Auto.
- [Agent API](agent-api.md): the requests that drive a session.
- [Session history](session-history.md): what each session saves on the laptop.
- [Audit trail](audit-trail.md): records each step under the operator's name.
- [Telemetry stream](telemetry-stream.md): shown during standby, saved only in a
  session.
- [Data pipeline](../pipeline/data-pipeline.md): processes each flight after it lands.
- [Session processing](../pipeline/session.md): processes a session's readings when it
  ends.
- [Pages and windows](../desktop/pages-and-windows.md): the mode switch, the lock and
  the Fly page, which shows standby before a session.
- [Setting up a drone](../desktop/setup.md): pauses standby while it uses the radio.
