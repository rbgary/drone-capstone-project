<!--
This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.

This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It records Set up & health as its own sidebar entry, with the two tests run on Fly.

This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). Step 2 folds once nothing is missing (v3 page 16); Control › Auto became Fly › Auto.

This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). Names the motor test's button as Fly shows it.

This file was modified on 12/02/2026 with the assistance of Claude Code in the Claude desktop app
(Claude Opus 5.5, Anthropic, 2026). It records redesign v3: Set up under Drone, with the health tools beside it.
-->

# Setting up a drone

Last verified: 2026-12-24 (against the code; not run on a drone)

The **Set up & health** page takes a new drone to one that's ready to fly. It has four
steps, plus panels that show how the drone is doing. Nothing on this page flies the
drone or spins its motors.

## Status

| Part | Status |
|---|---|
| The page and its four steps | Working |
| Installing from the terminal | Working in tests. No full install on a new drone has been recorded |
| Setting base station channels | Working in tests |
| Checking a drone that has no AI deck | Run `dronedeck setup --check` in the lab. It should list the drone firmware and positioning deck as installed, and nothing else |

## How it works

| Step | What you do | When it's done |
|---|---|---|
| 1. Connect the drone | Plug in the Crazyradio and turn the drone on. If it can't connect, the page gives the reason and three things to try, in order | The drone is connected |
| 2. Drone software | Copy a command, quit DroneDeck, and run it in a terminal | Nothing is missing. The step then folds to one line |
| 3. Base stations: one channel each | Connect each base station by USB and give it channel 1 or 2 | The drone can read a base station's signal |
| 4. Fly | Press **Go to Fly** | A session is running |

Telling the drone where the base stations are isn't part of setup. It's part of flying,
because it has to be done again whenever they move. See ② Position in
[Auto mode](auto-control.md).

Beside or below the steps are:

- the last battery and motor test result, with a button to run it on Fly
- a link to the hover test, which is also run on Fly
- a live chart of how uncertain the drone's position is
- the window's command log

### Step 2: the drone's software

The drone needs two pieces of software:

| Part | File | What it is |
|---|---|---|
| Drone firmware (`main`) | `cf2.bin` | Bitcraze's firmware 2025.12.1 with our small `drone_wifi` app, version 4. See [The drone_wifi firmware app](drone-wifi.md) |
| Positioning deck (`lighthouse`) | `lighthouse.bin` | Bitcraze's image for the Lighthouse deck, from the same release |

Both are stored in the agent, with a list of their checksums in `manifest.json`. A file
that doesn't match its checksum is never installed.

The install is a terminal command:

| Command | What it does |
|---|---|
| `dronedeck setup` | Checks the drone, then installs what's missing or out of date |
| `dronedeck setup --check` | Only checks. Changes nothing on the drone |
| `dronedeck setup --reinstall main` | Also installs the drone firmware again |
| `dronedeck setup --reinstall lighthouse` | Also installs the positioning deck's software again |

An installed app has no `dronedeck` command on every system, so the page shows the exact
line for this computer. The command:

- refuses to run while DroneDeck is open, because only one program can use the radio
- refuses if the battery is below 3.8 V, because losing power during an install can
  leave the drone unable to start
- installs the drone firmware first, then the positioning deck
- skips a deck that isn't fitted
- exits with 0 when it worked, 1 when it failed, and 2 when DroneDeck is open

The only button here that uses the drone is **Check**. It reads the drone and changes
nothing.

### Step 3: base station channels

Each base station must have its own channel. If two share a channel, their signals
overlap and the drone can't read either. Channel 0 isn't supported at all.

A base station connected by USB accepts typed commands. The agent reads the channel,
sets the new one, saves it, and reads it back. If the station doesn't confirm the
change, the page says that it failed. Do one station at a time, and keep it connected to
its own power supply.

### From the signal to a position

Step 3, ② Position and the Manual map all show the same list of stages. The first one
that isn't done is the one to fix, and the agent says how to fix it.

| Stage | Signal from the drone |
|---|---|
| The positioning deck is detected | `deck.bcLighthouse4` |
| The deck's own software is running | read from the deck once per connection |
| Light reaches the deck's sensors | `lighthouse.width0` to `width3` |
| The station's own data has been read | `lighthouse.bsCalVal` |
| The station's signal can be read | `lighthouse.bsReceive` |
| The station's place is stored on the drone | `lighthouse.bsGeoVal` |
| The drone is using the station | `lighthouse.bsActive` |
| The position has settled, to within 5 cm | the drone's own position estimate |

A table under the list shows the same thing for each station, by channel.

### Main files

| File | What it does |
|---|---|
| `desktop/src/pages/drone/DronePage.tsx` | The Set up & health page and its panels |
| `desktop/src/pages/setup/SetupPage.tsx` | The four steps |
| `desktop/src/components/StationStages.tsx` | The list of stages |
| `backend/agent/dronedeck/drone_setup.py` | Checks the drone and installs the software |
| `backend/agent/dronedeck/setup_cli.py` | The `dronedeck setup` command |
| `backend/agent/dronedeck/flash_firmware.py` | Writes the software to the drone |
| `backend/agent/dronedeck/firmware_bundle/` | The two files and `manifest.json` |
| `backend/agent/dronedeck/flight/basestation.py` | Reads and sets base station channels |
| `backend/agent/dronedeck/flight/position_stages.py` | Decides which stage needs fixing |

The page uses `GET /setup`, `POST /setup/check`, `GET /setup/command`, `GET
/basestations`, `POST /basestations/channel` and `GET /station`.

## Why it's built this way

**Nothing in the app can install software on the drone.** Someone could press an install
button by accident, and even a button called "Install or reinstall" that only opened the
step was mistaken for one. So the page shows commands to copy, and the agent has no
install address at all. `TestSetupWritesNothing` in `test_api.py` checks this.

**What the drone has is read from the drone.** Our firmware reports its version as
`cwsetup.fw`, and the positioning deck says whether it needs new software. Only what's
missing or out of date is installed.

**Parts are reinstalled one at a time.** Writing the drone firmware again to fix the
other part takes extra minutes and adds risk.

**Step 2 never blocks the other steps.** Whether the software has been checked is
forgotten when the app closes. When step 2 had to finish first, operators with a fully
installed drone were kept from measuring their base stations.

**"No light" and "light, but no signal" are different messages.** The first means
checking the power, the line of sight and then the deck. The second means giving each
station its own channel.

## Things to watch out for

- **Use `bsReceive` to tell whether a station can be read, not `validAngles`.**
  `validAngles` has read 0 while a station was being read perfectly well.
- **To update the drone firmware**, build the new file, copy it into `firmware_bundle/`,
  update its checksum, and raise the `drone_wifi` number in `manifest.json`. Without a
  higher number, drones that have the old version won't be updated.
- **The page can't tell a Crazyflie 2.1 from a 2.1 Brushless.** This setup is only for
  the 2.1.
- **An AI deck that is still fitted is ignored.** Nothing is written to it. Drones that
  had one may still report `cwsetup.deck` and `cwsetup.deckid`, which are harmless.
- **`dronedeck geometry` needs the drone to be moved between its two records.** If it
  moved less than 10 cm, the command says that it wasn't moved.

## Testing a change

- `tests/test_drone_setup.py`, `tests/test_setup_cli.py` and `tests/test_basestation.py`
  in `backend/agent` cover the checks, the command and the channels without a drone.
- The layout test page has sections for a new drone and for the commands. See
  [Pages and windows](pages-and-windows.md#testing-a-change).

## Related

- [The drone_wifi firmware app](drone-wifi.md): what's added to the drone firmware, and
  why it's still there.
- [Pages and windows](pages-and-windows.md): the rest of the app, and the layout test
  page.
- [Auto mode](auto-control.md): ② Position measures the base stations, after the
  channels are set.
- [Manual room map](manual-room-map.md): shows the same stages when the room can't be
  drawn.
- [Sessions and modes](../backend/sessions-and-modes.txt): how the agent stays connected
  between sessions, and pauses that during a check.
- [Flight safety](../backend/flight-safety.txt): how base stations are measured, and
  when the position can be trusted.
