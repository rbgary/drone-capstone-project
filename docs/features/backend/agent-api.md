<!--
This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It notes the app no longer calls POST /session/processing.

This file was modified on 12/01/2026 with the assistance of Claude Code in VS Code
(Claude Sonnet 5.5, Anthropic, 2026). It lists the /health/flights routes (the fault verdict).

This file was modified on 11/29/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It lists GET /gauge/owed and the decline route.

This file was modified on 11/24/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It lists the /gauge/batches routes the Control page's photo upload uses.
-->

# Agent API

Last verified: 2026-12-24 (against the code)

The agent API is how the desktop app talks to the flight agent. It runs only on the
operator's computer, at `127.0.0.1:8765`. Because it can start a real drone's motors,
every command needs a secret token.

Start it with `dronedeck serve`.

## How it works

### Who may call it

| Caller | What it may do |
|---|---|
| The desktop app | Everything, with the token |
| The project's website, open on the same computer | Read `/health` and `/status`, to see whether the agent is running |
| Any other web page | Nothing |

The token is sent in the `X-Agent-Token` header. The desktop app makes a new one each
time it opens and passes it to the agent as `DRONEDECK_AGENT_TOKEN`. When the agent is
started from a terminal, it uses the one in `agent-token` in its data folder, and
creates it if needed.

To let another website read the status, add its address to `DRONEDECK_ALLOWED_ORIGINS`.
Never use `*`.

### The addresses

`backend/agent/dronedeck/api/rest.py` has the full list with every field. Only `/health`
and `/status` work without the token.

| Group | Addresses |
|---|---|
| Is it running | `GET /health`, `GET /status` |
| Signing in | `POST /auth/sign-in`, `/auth/sign-out` |
| The session | `GET /session`; `POST /session/start`, `/confirm`, `/mode`, `/retry`, `/reset-drone`, `/end` |
| Flying | `POST /session/mission`, `/program` (the hover test), `/manual/arm`, `/manual/hold`, `/land`, `/emergency-stop`, `/health-test` (the battery and motor test) |
| Why it can't fly | `GET /session/program/blockers`, `GET /missions/{id}/blockers` |
| Arrow keys | `POST /controls/frame`, `/controls/operator` |
| The connection | `POST /drone/connect`, `/drone/disconnect` |
| Drone setup | `GET /setup`, `/setup/command`; `POST /setup/check` |
| Base stations | `GET /station`, `/station/poses`, `/station/space`, `/basestations`; `POST /station/measure`, `/basestations/channel` |
| Rooms | `GET /plan/limits`, `/rooms`, `/rooms/{id}`, `/rooms/{id}/coverage`; `POST /rooms`, `/rooms/{id}/delete`, `/rooms/{id}/coverage/forget` |
| Walking a room | `POST /rooms/{id}/survey/start`, `/survey/stop`; `GET /survey` |
| Missions | `GET /missions`, `/missions/{id}`, `/missions/{id}/from-drone`; `POST /missions`, `/missions/validate`, `/missions/fit`, `/missions/{id}/delete` |
| History | `GET /history/sessions`, `/history/sessions/{id}`, `/history/sessions/{id}/samples`, `/history/flights`, `/history/flights/{id}/playback` |
| Processing | `GET /flights/{id}/result`; `POST /flights/{id}/process`, `/session/processing` |
| Gauge photos | `/gauge/batches` and `/gauge/owed`. See [Gauge photos](../pipeline/gauge.md) |
| Fault verdict | `GET /health/flights/{id}`; `POST /health/flights/{id}/run`. See [Fault verdict](../pipeline/health.md) |
| Upload now | `POST /sync/now` |

The app no longer uses `/session/processing`, because every flight is processed.

### The answers

| Code | Meaning |
|---|---|
| 401 | The token is missing or wrong |
| 404 | It doesn't exist |
| 409 | Not possible right now, such as flying before the checks |
| 400, 413 or 422 | A plan, photo or value is wrong. 413 means a photo is over 25 MB |
| 503 | Supabase is needed and can't be reached |

Refusals are written for the operator, and the app shows them as they are.

### The live connection

`/ws/live` is a WebSocket that stays open while the app runs.

| Direction | Messages |
|---|---|
| First, from the app | `{"type": "auth", "token": …}`, within 5 seconds |
| To the app | Readings 10 times a second, the session whenever it changes, and the upload status |
| From the app | The keys held (`intent`), and a `heartbeat` |

If the heartbeat stops during a flight, the drone lands. See
[Manual control](manual-control.md#landing-and-losing-contact).

### Shutting down

When the app closes, or the agent is told to stop, it ends the session, which lands the
drone. If that takes more than 20 seconds, the agent exits anyway.

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/api/rest.py` | The addresses, who may call them, the live connection and shutting down |
| `backend/agent/dronedeck/api/tokens.py` | The token |
| `backend/agent/dronedeck/api/events.py` | Passes events to the live connection |

## Why it's built this way

**The token protects the drone, not the address.** Any web page that the operator has
open can reach `127.0.0.1`, and WebSockets skip the browser's usual cross-site rules.
Only the app knows the token.

**The token goes in the first WebSocket message.** Web addresses end up in log files, so
it must not be part of one.

**Commands use POST, even for deleting.** The browser rules allow the app only GET and
POST, and there was no reason to widen them.

**Shutting down has a time limit.** An agent once waited on a drone that had stopped
answering, and held the radio for 9 hours after the app had closed. Twenty seconds is
longer than the slowest normal landing, and shorter than the 30 seconds that the build
check allows.

## Things to watch out for

- **Nothing that uses the radio may wait forever.** cflib's own connect call has no time
  limit, so the agent gives up after 20 seconds. A normal connection takes about 3.
- **Close a connection that timed out.** Leaving it half open kept the radio busy, and
  every later attempt failed for ten minutes. cflib's usual close does nothing at that
  point, so `DroneLink._abandon` closes the lower level.
- **When something is busy, say what it is, for how long, and how to stop it.**
  "Something is already running" helped nobody.
- **Keep `/health` quick and open.** The app uses it to tell "not running" from
  "running, but this request failed". Only its first 10 requests are logged.
- **A blocked web page can't tell why it was blocked.** The agent logs each refused site
  and the reason once, so look there.
- **After the app has closed, log only to the file.** Writing to a closed console can
  freeze every part of the agent that logs.
- **`--exit-with-parent` watches for the app closing.** The packaged agent runs as two
  processes, and stopping only the first leaves the other holding the radio.
- **Tests set `DRONEDECK_STANDBY=0` and `DRONEDECK_RESUME=0`.** Otherwise the agent
  searches for a drone, and processes real flights left unfinished on the laptop.

## Testing a change

In `backend/agent`, `tests/test_api.py` covers the addresses, the token and the browser
rules. `tests/test_parent_watchdog.py` covers shutting down. Quitting the installed app
while its connection hangs hasn't been tested on a real build.

## Related

- [Sessions and modes](sessions-and-modes.md): what the session requests do.
- [Manual control](manual-control.md): what happens to the held keys and heartbeats.
- [Telemetry stream](telemetry-stream.md): the readings sent to the app.
- [Session history](session-history.md): what the history addresses return.
- [Running the agent from source](running-from-source.md): starting it from a terminal.
- [Desktop app](../desktop/desktop-app.md): starts the agent and gives it the token.
- [Accounts and roles](../supabase/accounts-and-roles.md): how signing in works.
- [Floor plans](../missions/floor-plans.md): the rooms and missions.
- [Data pipeline](../pipeline/data-pipeline.md): the results.
- [Gauge photos](../pipeline/gauge.md) and [Fault verdict](../pipeline/health.md): their
  own addresses.
