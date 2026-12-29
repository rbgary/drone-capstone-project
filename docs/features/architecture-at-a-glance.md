<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). Adds the fault verdict on the web to DESIGNED BUT NOT WIRED. The hosted database now has every migration through 0027.
-->

# Architecture at a glance

Last verified: 2026-12-24 (against the code)

One laptop flies the drone and saves everything. Supabase and the website are where that
record goes afterwards, so other people can see it. This is the short version.
[Architecture](architecture.md) explains why it's built this way.

There's also [a picture of the whole system](../system-design.png). One detail in it
isn't built yet: the website doesn't show gauge readings.

## The parts

| Part | What it does | Built with | Runs on |
|---|---|---|---|
| **Drone** | Flies, and measures temperature and air pressure. It has no camera | Crazyflie 2.1 with a Lighthouse deck, which tells it where it is | |
| **Crazyradio** | The USB radio that talks to the drone | Crazyradio PA | The laptop |
| **Agent** (`backend/agent`) | The only program that uses the radio. It checks, flies, records, processes and uploads | Python 3.11, FastAPI, cflib | The laptop |
| **Desktop app** (`desktop`) | The operator's window. It starts the agent and sends it requests | Tauri 2 (Rust), React 19 | The laptop |
| **Database** (`backend/supabase`) | Stores everything online, and decides who can see it | Supabase: Postgres, sign-in and file storage | Supabase |
| **Website** (`web`) | The public pages, and the dashboard for signed-in people | Next.js 16, React 19 | Vercel |

## How they connect

| From | To | How | What's sent |
|---|---|---|---|
| Desktop app | Agent | HTTP and a WebSocket on the same computer (`127.0.0.1:8765`), with a secret token | Requests and held keys. The agent sends back live readings and the session's state |
| Agent | Drone | Radio | Commands 50 times a second. The drone sends readings 10 times a second |
| Agent | Supabase | Internet, signed in as the operator | Sessions, flights, readings, results, photos and the audit trail |
| Website | Supabase | Internet, signed in as the visitor | Whatever that person is allowed to see |

The website and the agent never talk to each other directly, except that the Settings
page can ask whether the agent is running on the same computer.

## The numbers

| What | Value |
|---|---|
| Live readings | 10 per second |
| Commands to the drone | 50 per second |
| The guard checks a flight | At least every 0.1 seconds |
| The drone lands if the app goes quiet | After 0.5 seconds |
| Uploads | Every 60 seconds, and after a flight |
| How far it may fly | The room's boundary in a mission, otherwise 2 m each way from the room's origin |
| The highest point in a mission | 1 m |

## The most important rules

1. Only the agent uses the radio.
2. Everything is saved on the laptop before it's uploaded.
3. The app says which keys are held. The agent decides what the drone does.
4. The database decides who can see and change what, not the apps.
5. Ask the drone whether it can fly. Don't guess from the battery's voltage.

## What isn't connected

These are finished in part, or were designed and never connected:

| What | Where it stands |
|---|---|
| Mission lab tests | Missions fly, but [five planned test flights](missions/mission-lab-tests.md) haven't been recorded. They would replace four guessed values with measured ones |
| The fault verdict on the website | The desktop app shows it. [The steps to add it](pipeline/health.md#adding-it-to-the-website) are written down |
| Judging photos of equipment | Gauges and lights are read from photos. A model that says whether equipment looks faulty [isn't finished](pipeline/data-pipeline.md#status) |
| Missions planned on the website | [Never flown](architecture.md#missions-from-the-website). Missions are planned in the desktop app |
| Flying from the browser | [Can't connect](architecture.md#flying-from-the-browser) |
| Plant health predictions | [Not possible](architecture.md#plant-health-predictions) with this drone |

Read the linked section before working on one of the last three. Each has a problem that
isn't obvious from the code.

## Related

- [Architecture](architecture.md): the reasons, the agent's structure and what happens
  during a flight.
- [Data model](supabase/data-model.md): what's stored online.
- [All docs](../README.md): one line for each doc.
