<!-- This file was modified on 11/20/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It keeps both plan lines when merging the 11/4
flight-stability survey with main's no-camera plan. -->

<!-- This file was modified on 11/4/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It adds a router line for the flight stability
and two-station survey in plans/. -->

# Docs router

One line per doc. Read this first, then open only what your work touches.
Feature docs are grouped by the part of the system they describe.

## Start here — the whole system

| Doc | What it covers |
|---|---|
| [features/architecture-at-a-glance.md](features/architecture-at-a-glance.md) | **Start here.** The parts, how they connect, the main numbers, and what isn't connected yet, on one page |
| [features/architecture.md](features/architecture.md) | Why the system is built this way, what's inside the agent, and what happens from opening the app to seeing the results |
| [system-design.png](system-design.png) | **The picture**: every component in its layer, and what crosses each arrow (`.svg` beside it is the editable source) |

## Backend — the flight agent (`backend/agent/`)

| Doc | What it covers |
|---|---|
| [features/backend/flight-status.md](features/backend/flight-status.md) | **Where flight actually is**: what has been proven on the real drone, what is still open, and the lessons learned |
| [features/backend/flight-safety.md](features/backend/flight-safety.md) | The checks before a flight, the guard during one, and measuring the base stations. **Read this one first** |
| [features/backend/telemetry-stream.md](features/backend/telemetry-stream.md) | The one source of live readings, 10 times a second, that everything else uses |
| [features/backend/sessions-and-modes.md](features/backend/sessions-and-modes.md) | The states of a session, Auto and Manual, and what happens after a flight ends badly |
| [features/backend/manual-control.md](features/backend/manual-control.md) | Flying from held keys: the point the drone follows, which way the arrows go, and landing |
| [features/backend/agent-api.md](features/backend/agent-api.md) | How the desktop app talks to the agent: the addresses, the token and the live connection |
| [features/backend/offline-sync.md](features/backend/offline-sync.md) | Saving on the laptop first, then uploading: the order, retries, and what happens when storage is full |
| [features/backend/audit-trail.md](features/backend/audit-trail.md) | Every action and safety decision, with the person and the drone |
| [features/backend/flight-tuning.md](features/backend/flight-tuning.md) | The settings changed on the drone before each flight, and the trace that records what it did |
| [features/backend/session-history.md](features/backend/session-history.md) | The record of every session that is kept on the laptop |
| [features/backend/temperature-correction.md](features/backend/temperature-correction.md) | Removing the drone's own heat from its temperature readings, and the bench test |
| [features/backend/running-from-source.md](features/backend/running-from-source.md) | Running the agent from a terminal, for developers, and fixing common radio problems |

## Desktop — the Tauri app (`desktop/`)

| Doc | What it covers |
|---|---|
| [features/desktop/desktop-app.md](features/desktop/desktop-app.md) | The app's shell, the agent packed inside it, how it is built and installed, and what differs on each system |
| [features/desktop/setup.md](features/desktop/setup.md) | The Set up & health page: installing the drone's software, base station channels, and the stages from a signal to a position |
| [features/desktop/drone-wifi.md](features/desktop/drone-wifi.md) | The small app added to the drone's firmware, why it is kept, and how to remove it later |
| [features/desktop/pages-and-windows.md](features/desktop/pages-and-windows.md) | **Start here for the app's screens**: the pages, the sidebar and top strip, the keyboard, and how to test the layout |
| [features/desktop/manual-room-map.md](features/desktop/manual-room-map.md) | The room map in Manual mode: the green area, the drone, and which way each arrow key moves it |
| [features/desktop/auto-control.md](features/desktop/auto-control.md) | Auto mode: the five steps from choosing a mission to flying it, the mission editor, and the hover test |
| [features/desktop/mission-playback.md](features/desktop/mission-playback.md) | Watching any recorded flight again on the room map, from this computer or from Supabase |

## Missions — autonomous flight (`backend/agent/dronedeck/mission/`)

| Doc | What it covers |
|---|---|
| [features/missions/README.md](features/missions/README.md) | The index of the mission docs. Start here |
| [features/missions/how-autonomous-flight-works.md](features/missions/how-autonomous-flight-works.md) | **The whole autonomous system in one page**, from the base stations to the landing |
| [features/missions/floor-plans.md](features/missions/floor-plans.md) | Rooms, obstacles and missions, the safety checks, the flyable space, and how a plan is adjusted before takeoff |
| [features/missions/mission-controller.md](features/missions/mission-controller.md) | How a mission is started and flown, what stops it from starting, what is saved, and the mission report |
| [features/missions/mission-controller-rules.md](features/missions/mission-controller-rules.md) | The numbered rules (`T8`, `E5`…) the mission controller follows, which the code and tests cite |
| [features/missions/mission-lab-tests.md](features/missions/mission-lab-tests.md) | **Still to do**: the five real mission flights, and how to measure the controller's four guessed values |

## Pipeline — the data pipeline (`backend/agent/dronedeck/pipeline/`)

| Doc | What it covers |
|---|---|
| [features/pipeline/data-pipeline.md](features/pipeline/data-pipeline.md) | **Start here for the pipeline**: how a recorded flight becomes a verdict for each inspection point, when that runs, the `dronedeck process` commands, and links to the doc for each part |
| [features/pipeline/stage-rules.md](features/pipeline/stage-rules.md) | The rules every pipeline stage follows, and how to add a stage or a trained model |
| [features/pipeline/clean.md](features/pipeline/clean.md) | Stage 1: how readings from a misbehaving sensor are found and flagged, never edited, and every limit it uses |
| [features/pipeline/classify.md](features/pipeline/classify.md) | Stage 2: how unusual stretches of temperature or pressure are found in a flight, and the limits used |
| [features/pipeline/interpret.md](features/pipeline/interpret.md) | Stage 3: how each unusual stretch gets a severity and a sentence, and how each inspection point gets its verdict |
| [features/pipeline/session.md](features/pipeline/session.md) | How the readings from a whole session are checked while the drone is on the ground, before, between and after flights |
| [features/pipeline/gauge.md](features/pipeline/gauge.md) | How inspection photos are uploaded after a flight, and how the pressure and system status gauges are read from them |
| [features/pipeline/lights.md](features/pipeline/lights.md) | How the machine's two indicator lights are read from the same photos: green, red, mixed or not visible |
| [features/pipeline/health.md](features/pipeline/health.md) | The fault verdict: how the sensor findings, gauges and lights are combined for each flight, the learned model beside it, and the plan for showing it on the website |
| [features/pipeline/calibrate.md](features/pipeline/calibrate.md) | The `dronedeck calibrate` command, for checking the temperature limits against a real heat source. It has not been used on a real flight |
| [features/pipeline/results.md](features/pipeline/results.md) | How results reach the website, the pages and highlights that show them, notifications, and the °C/°F choice |

## Frontend — the web app (`web/`)

| Doc | What it covers |
|---|---|
| [features/frontend/operator-dashboard.md](features/frontend/operator-dashboard.md) | The signed-in pages under `/app`: live readings, flights, sessions, comparing and results |
| [features/frontend/mission-planner.md](features/frontend/mission-planner.md) | **Removed.** The website's old mission planner, what's kept, and what to know before bringing it back |
| [features/frontend/portfolio.md](features/frontend/portfolio.md) | **Mostly removed.** The project and team pages, and the editors that are left |
| [features/frontend/gallery.md](features/frontend/gallery.md) | **Removed.** The photo albums, what's kept, and how to bring them back |
| [features/frontend/site-pages-and-views.md](features/frontend/site-pages-and-views.md) | The public website: its pages, editing the text, and visitors and operators |

## Supabase — the database (`backend/supabase/`)

| Doc | What it covers |
|---|---|
| [features/supabase/data-model.md](features/supabase/data-model.md) | What each table is for, and how to change the live database safely |
| [features/supabase/rls-and-grants.md](features/supabase/rls-and-grants.md) | The access rules: who can read and change what, and the scripts that check them |
| [features/supabase/accounts-and-roles.md](features/supabase/accounts-and-roles.md) | One account for both apps, the two roles, and how to make someone an operator |
| [features/supabase/storage-and-backfill.md](features/supabase/storage-and-backfill.md) | Where files are stored, and filling in readings that didn't upload |

## Development — how work here is done

| Doc | What it covers |
|---|---|
| [features/development/skills.md](features/development/skills.md) | The `/feature` skill: how to use it in Claude Code to build a change or rewrite docs |
| [features/development/releases.md](features/development/releases.md) | How everyone installs and updates the app, the automatic checks, and the pinned Rust version |
| [features/development/commands.md](features/development/commands.md) | Every command in the project: where to run it and what it does |

## The project's working memory — read before starting

Committed so a Claude Code cloud session starts where a local one stopped.

| Doc | What it covers |
|---|---|
| [PROJECT_PROFILE.md](PROJECT_PROFILE.md) | A short reference: the parts of the repository, the conventions, and how a change reaches users |
| [design/PREFERENCES.md](design/PREFERENCES.md) | What the owner has asked for more than once, and the standing rules |
| [design/components.md](design/components.md) | The website's shared parts to use before writing a new one, and the rules for highlight colours |
| [design/layout.md](design/layout.md) | **Standing rule**: every page fits every screen size, in light and dark mode. The widths to check, and how |
| [design/operator-text.md](design/operator-text.md) | **Standing rule**: every message an operator sees is in plain words, and the technical details go to the log |

## The lab

[flight-log.txt](flight-log.txt) — what was flown, what it measured, and what changed
because of it. Newest session first, plus the test ladder every session follows. The one
doc here that is deliberately a journal: flight work cannot be re-run, so the readings
are the only thing that survives a session.

## Plans

Plans are records of past work. Some mention tickets in `docs/handoffs/`, a folder
removed on 2026-12-24; Git history still has it.

[plans/2026-09-16-sessions-flight-portfolio.txt](plans/2026-09-16-sessions-flight-portfolio.txt) — the 70-stage plan for sessions, barometer flight, the desktop redesign and the portfolio.

[plans/2026-09-22-desktop-ui-redesign.txt](plans/2026-09-22-desktop-ui-redesign.txt) — the 100-stage plan for the desktop sidebar shell, the two-column Control page and its three console tabs. What shipped is in [features/desktop/pages-and-windows.md](features/desktop/pages-and-windows.md).

[plans/2026-09-25-any-machine-desktop.txt](plans/2026-09-25-any-machine-desktop.txt) — the 50-stage plan that made the desktop app build, run and explain its failures on any Mac or Windows PC: one setup command, one build path, the Windows radio driver, the Intel installer.

[plans/2026-09-25-linux.txt](plans/2026-09-25-linux.txt) — the 40-stage plan that brought the terminal install, a real sign-in check and the radio's USB permission to Linux.

[plans/2026-09-28-missions-and-pipeline.txt](plans/2026-09-28-missions-and-pipeline.txt) — the 100-stage plan for autonomous missions (floor plans, the mission controller through the manual system), the data pipeline, and the Control page remodelled for Auto. What shipped is in features/missions/, features/pipeline/ and features/desktop/auto-control.md.

[plans/2026-10-01-new-drone-and-missions.txt](plans/2026-10-01-new-drone-and-missions.txt) — the 100-stage plan for the second drone, and for missions fitted to the space where the drone's position can be trusted. What shipped is in features/missions/ and features/desktop/setup.md.

[plans/2026-10-09-data-pipeline-v2.txt](plans/2026-10-09-data-pipeline-v2.txt) — the plan for the pipeline built whole: clean, enhance, classify, interpret, results on the web, notifications and owners. What shipped is in features/pipeline/.

[plans/2026-10-09-pipeline-completion.txt](plans/2026-10-09-pipeline-completion.txt) — the pipeline completed: the session processed too, the camera's part (scene@1), live verdicts, calibration, the marks and the error table, and what was still left to do at the time.

[plans/2026-11-04-flight-stability-two-stations.txt](plans/2026-11-04-flight-stability-two-stations.txt) — a survey, not a plan: what stable flight, take-off, turns and landing with two base stations still needed at the time, and which of those needs were about hardware.

[plans/2026-11-16-no-camera-phases-5-7.txt](plans/2026-11-16-no-camera-phases-5-7.txt) — the plan for the work after the camera was removed: a photo classifier, photos in the desktop app, then photos on the website. Photos in the desktop app shipped: see [features/pipeline/gauge.md](features/pipeline/gauge.md). The classifier isn't finished, and the website doesn't show photos yet.

[ROADMAP.md](ROADMAP.md) — the original 100-step checklist, kept as a record. It understates what is built, so use the feature docs above instead.

## Hardware

[hardware/](hardware/) — photos of the actual kit, plus the previous team's capstone
report and owner's manual as reference PDFs. The photos are the only record of what the
kit contains; `01`–`02` are the mainboard, `03`–`04` the AI deck, `05` the Crazyradio,
`06`–`10` power and spares.

Note the Lighthouse deck appears in **none** of the photos but **is** fitted —
confirmed by querying `deck.bcLighthouse4` on the drone. Trust the drone, not
the photos.
