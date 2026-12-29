# Architecture

Last verified: 2026-12-24 (against the code)

This doc explains how the whole system fits together and why. For a one-page summary,
read [Architecture at a glance](architecture-at-a-glance.md). Each part also has its own
doc, linked below.

## The rule everything follows

The Crazyradio is a USB device, so **only the computer it's plugged into can command the
drone**. That splits the system in two:

| Side | What it does | Needs internet |
|---|---|---|
| **The laptop** | Flies the drone, keeps it safe, and saves and processes every flight | Only to sign in and to upload |
| **Online** (Supabase and the website) | Stores flights and shows them to people who weren't in the room | Yes |

Nothing online can fly the drone, and nothing should. A command that travels over the
internet can arrive late, which is dangerous for something in the air.

## How it works

### Inside the agent

`backend/agent/dronedeck/` is split into folders. `session.py` is in charge: it decides
what's allowed, and calls the others.

| Folder or file | What it does | Read more |
|---|---|---|
| `api/` | Answers the desktop app | [Agent API](backend/agent-api.md) |
| `session.py` | The states of a session, and what's allowed in each | [Sessions and modes](backend/sessions-and-modes.md) |
| `flight/` | Connects to the drone, checks it and flies it. `link.py` is the only way in | [Manual control](backend/manual-control.md), [flight tuning](backend/flight-tuning.md) |
| `safety/` | Watches every flight, and lands or stops the drone | [Flight safety](backend/flight-safety.md) |
| `mission/` | Plans missions and flies them | [Autonomous flight](missions/how-autonomous-flight-works.md) |
| `telemetry/` | Receives the readings, corrects the temperature and records | [Telemetry stream](backend/telemetry-stream.md) |
| `pipeline/`, `processing.py` | Finds anything unusual in a recorded flight, and reads photos | [Data pipeline](pipeline/data-pipeline.md) |
| `sync/` | Uploads everything. `cloud.py` is the only file that talks to Supabase | [Offline sync](backend/offline-sync.md) |
| `history.py`, `audit.py` | The laptop's own record, and who did what | [Session history](backend/session-history.md), [audit trail](backend/audit-trail.md) |
| `drone_setup.py` | Installs the drone's software | [Setting up a drone](desktop/setup.md) |

### From opening the app to seeing the results

1. **Open the app.** It starts the agent and gives it a secret token. See
   [The desktop app](desktop/desktop-app.md).
2. **Sign in.** The agent remembers the sign-in for next time. See
   [Accounts and roles](supabase/accounts-and-roles.md).
3. **Start a session.** The agent connects to the drone and
   [checks it](backend/flight-safety.md#the-checks-before-a-flight). The operator
   confirms that the area is clear.
4. **Fly.** In Manual, the app sends which keys are held, and the agent turns them into
   commands. In Auto, the agent flies the mission. The same guard watches both.
5. **Save.** Every reading is written to the laptop as it arrives.
6. **Land.** If the flight ended badly, the checks must pass again before the next one.
7. **Process.** The pipeline looks for unusual temperatures and pressures. The operator
   adds photos of the equipment, and the agent reads the gauges and lights.
8. **Upload.** Everything goes to Supabase when there's internet. Nothing is lost
   without it.
9. **Look at the results,** in the desktop app or on
   [the website](frontend/operator-dashboard.md).

### Who trusts whom

| Connection | How it's protected |
|---|---|
| Desktop app to agent | A secret token, new each time the app opens |
| Agent to Supabase | The operator's own sign-in. The agent never has the secret key |
| Website to Supabase | The visitor's own sign-in |

For the last two, [the database's rules](supabase/rls-and-grants.md) decide what's
allowed.

## Why it's built this way

**The agent is a separate program from the window.** If the window freezes, the agent
still lands the drone and saves the flight. It can also be used from a terminal, without
the app.

**The app sends held keys, not flight commands.** The drone falls if commands stop
arriving, so a slow window must not be what sends them. The agent sends them at a steady
50 per second.

**Everything reads the same stream of readings.** The screen, the guard and the
recording can then never disagree about what the drone was doing.

**The laptop saves first and uploads later.** Saving doesn't depend on the internet, and
a flight can't be repeated. The laptop's own history is kept after uploading.

**Safety code can be tested without a drone.** The checks and guards are given their
readings and their clock, instead of getting them directly. Tests can then pretend
anything, including a crash.

**The database enforces access.** Anyone can reach the website, so a check in the
browser could be skipped.

**The agent is packed inside the desktop app.** Operators don't need to install Python
separately to run it.

### Why the drone has no camera

The camera deck was taken off on 2026-11-15. It had stopped answering a few weeks
earlier, and its pictures were small and grey. A person with a phone or camera takes
better ones.

Photos are now taken by hand and added in the desktop app after a flight. This also
means that flights are only judged after landing, never in the air.

### Also decided against

- **Running the agent in Docker.** On macOS, Docker can't use USB devices.
- **Flying over the internet.** See
  [the rule everything follows](#the-rule-everything-follows).

## What isn't connected

[Architecture at a glance](architecture-at-a-glance.md#what-isnt-connected) has the full
list. These three need more explanation.

### Missions from the website

The website could once save missions for the agent to collect. The agent has the code to
list and claim them (`queued_missions` and `claim_mission` in `sync/cloud.py`), but
nothing calls it. They also use an old format that the agent can't read. See
[Mission planner](frontend/mission-planner.md).

### Flying from the browser

The old page, `web/components/manual-control.tsx`, has three problems:

1. It connects to `/ws/manual`, but the agent only has `/ws/live`.
2. It never sends the secret token, so the agent would refuse it.
3. It expects messages in an old format.

**The token is the real problem.** The desktop app creates it, and a browser has no way
to get it. Fixing only the address would change the error, not solve it. First decide
how a browser on the same network could safely get the token, such as by pairing with a
code.

### Plant health predictions

This comes from when the project was about greenhouses. The model from the previous
team, `best_lnn_stable.pt`, needs 1,291 values. Of these, 1,280 come from photos of that
team's plants, and this drone has no camera. It can measure only 2 of the other 11.

Don't fill the missing values with zeros. The model would still give an answer, and it
would look real.

## Things to watch out for

- **Never let a second program use the radio.** Everything goes through the agent.
- **Never invent a limit that the drone already reports.** A guessed battery limit of
  3.70 V stopped flights that the drone would have allowed. Read `sys.canfly` instead.
- **Every flight must end in a landing or a stop,** even when the code fails.
- **Check for a crash before starting the motors.** After a crash, the drone holds its
  motors still, but the flight looks as if it's running. Read `supervisor.info`.
- **If this doc and the system disagree, the system is right.** Correct the doc.

## Related

- [Architecture at a glance](architecture-at-a-glance.md): the parts, connections and
  numbers on one page.
- [Flight safety](backend/flight-safety.md): read this before changing anything that
  flies.
- [Data pipeline](pipeline/data-pipeline.md): how a flight becomes a result.
- [Mission planner](frontend/mission-planner.md): the old planning page on the website.
- [Data model](supabase/data-model.md): what's stored online.
- [Site pages and views](frontend/site-pages-and-views.md): the public side of the
  website.
- [Releases](development/releases.md): how a change reaches everyone.
