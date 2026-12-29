<!--
This file was modified on 12/24/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.6, Anthropic, 2026). Points to the single /feature skill.

This file was modified on 12/09/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). A departed team member's name was removed from design-rationale notes and ownership
lines (dates and reasons kept); documentation only.

This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). ambient needs its unit (F or C).

This file was modified on 11/26/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). It adds thermal-test's no-warmup flag and re-dates the doc against dronedeck's help.
-->

# Commands

Last verified: 2026-12-24 (against the code and `dronedeck --help`; commands that need a drone weren't run)

Every command in the project: where to run it, and what it does. If a command here
doesn't match the code, trust the code.

## The agent

To set it up, see [Running the agent from source](../backend/running-from-source.md).
Then start each terminal with:

```bash
cd backend/agent
source .venv/bin/activate        # Windows: .venv\Scripts\Activate.ps1
```

The installed app has the same commands, for computers without Python. On a Mac, use
`/Applications/DroneDeck.app/Contents/MacOS/dronedeck-agent` instead of `dronedeck`.

Quit DroneDeck before running a command that uses the drone, because only one program
can use the radio.

### Flying: the motors spin

| Command | What it does |
|---|---|
| `dronedeck hover` | Takes off, holds its height and lands. Options: `--height` (metres), `--secs`, `--ambient`, `--fence`, `--no-log` |
| `dronedeck mission --id <id>` | Checks a saved mission, then flies it. `--dry-run` only checks it, without connecting |
| `dronedeck proptest` | Runs the drone's own motor test |

`--ambient` is the room temperature, and needs its unit: `74F` or `22C`.

### Using the drone without flying

| Command | What it does |
|---|---|
| `dronedeck check` | Runs every check that comes before a flight |
| `dronedeck stations` | Shows which base stations the drone can see. `--seconds` stops it after a while |
| `dronedeck geometry` | Measures where the base stations are. `--dry-run` doesn't save the result on the drone |
| `dronedeck setup` | [Installs the drone's software](../desktop/setup.md). `--check` only reads it. `--reinstall main,lighthouse` installs it again |
| `dronedeck thermal-test` | Tests the [temperature correction](../backend/temperature-correction.md) on a table |

### Without a drone

| Command | What it does |
|---|---|
| `dronedeck serve` | Starts the agent for the desktop app, at `127.0.0.1:8765` |
| `dronedeck process` | Runs the [data pipeline](../pipeline/data-pipeline.md#running-it-yourself). Needs one of `--flight <id>`, `--session <id>`, `--all` or `--fixture` (a sample flight) |
| `dronedeck gauge <photo or folder>` | Reads the [gauges in photos](../pipeline/gauge.md) |
| `dronedeck health` | Works out the [fault verdict](../pipeline/health.md#trying-it-by-hand) from a flight, photos, or values you choose |
| `dronedeck mission-report --flight <id>` | Shows what happened at each inspection point of a mission |
| `dronedeck calibrate --flight <id> --at <point>` | Checks the temperature limits against a [known heat source](../pipeline/calibrate.md) |
| `dronedeck selftest` | Loads every library, to find one that's missing from the packaged agent |

Add `--help` to any command to see all of its options.

## Checks before merging

Run the ones for the parts you changed. The agent's need `node scripts/setup.mjs --dev`
first.

| Where | Commands |
|---|---|
| `backend/agent` | `ruff check .`, `mypy dronedeck` and `pytest` |
| `web` | `pnpm typecheck`, `pnpm lint` and `pnpm build` |
| `desktop` | `pnpm build` and `pnpm test` |
| `desktop/src-tauri` | `cargo test` |

`cargo test` may not run in a Claude Code cloud session, because the `gdk-3.0` system
library was missing when last tried (2026-09-29). Run it on a computer set up with
`node scripts/setup.mjs --dev`.

To run only some of the agent's tests:

| Command | What it runs |
|---|---|
| `pytest -k guard` | Only the tests for the guard that watches a flight |
| `pytest tests/mission/test_mission_sim.py` | Whole missions with a simulated drone |

### With a real drone

With the radio plugged in and a charged battery:

```bash
dronedeck check
dronedeck hover --height 0.3 --secs 30 --ambient 74F
pytest -m hardware
```

`pytest -m hardware` runs the checks on the real drone, without spinning the motors. It
expects two usable base stations, so it fails with only one, even though one is enough
to fly.

## The desktop app

From the project's root folder:

| Command | What it does |
|---|---|
| `node scripts/install.mjs` | Installs the app on any system. `--open` opens it afterwards, `--no-install` only builds it |
| `node scripts/setup.mjs` | Checks the tools and installs what the project needs. `--check` changes nothing, `--dev` adds the test tools |

From `desktop`:

| Command | What it does |
|---|---|
| `pnpm app` | Packs the agent, builds the app and opens it |
| `pnpm sidecar` | Only packs the agent and checks it |
| `pnpm dev` | Shows the window in a browser, without the app around it |

## The website

From `web`:

| Command | What it does |
|---|---|
| `pnpm dev` | Runs the website on your computer |
| `pnpm build`, then `pnpm start` | Runs it as it would be online |

Use `pnpm typecheck`, not `tsc`. It first creates some types that `tsc` needs.

## The database

From `backend`. If `supabase` isn't installed, use `pnpm dlx supabase@2` instead.

| Command | What it does |
|---|---|
| `supabase start` | Starts a local database. Needs Docker |
| `supabase db reset` | **Deletes everything** and builds the database again. Only for the local one |
| `supabase migration list` | Compares the live project's migrations with the local files |
| `supabase db push` | Applies migrations to the live project. Read [Applying a migration](../supabase/data-model.md#applying-a-migration) first |
| `supabase gen types typescript --local > ../web/types/database.ts` | Updates the website's types |

`scripts/setup-supabase.sh <project-ref>`, from the root folder, is for connecting a
**new** Supabase project. It applies every migration without asking and replaces the
website's types.

The scripts that check who can read and change what are in
[Access rules](../supabase/rls-and-grants.md#testing-a-change).

## The drone's firmware

The app installs a finished copy, so you only need these after changing the
[firmware app](../desktop/drone-wifi.md).

| Where | Command | What it does |
|---|---|---|
| `firmware/drone-wifi` | `./build.sh` | Tests and builds the firmware, as `build/cf2.bin` |
| `backend/agent` | `python -m dronedeck.flash_firmware ../../firmware/drone-wifi/build/cf2.bin` | Installs it on the drone by radio |

If installing is interrupted, hold the drone's power button for about 3 seconds and try
again.

## Finding recorded flights

Everything the agent saves is in its data folder:

| System | Folder |
|---|---|
| macOS | `~/Library/Application Support/DroneDeck` |
| Windows | `%APPDATA%\DroneDeck` |
| Linux | `~/.local/share/DroneDeck` |

To use another folder, set `DRONEDECK_DATA_DIR`. Flights are in `flights`, results in
`results`, and the agent's log is `logs/agent.log`.

Commands such as `dronedeck process` need a flight's whole ID. The file name only has
its first 8 characters. The whole ID is the third value on the file's second line, or
you can list them all. On a Mac:

```bash
cd ~/Library/Application\ Support/DroneDeck/flights
for f in */flight_*.csv; do echo "$(sed -n 2p "$f" | cut -d, -f3)  $f"; done
```

## Things to watch out for

- **Before a command that spins the motors,** clear the space around the drone and
  charge the battery.
- **A passing `pytest` doesn't include the real drone.** Those tests are left out unless
  you ask for them with `-m hardware`. Say that they were skipped, not that they passed.
- **`dronedeck serve --host` can let other computers fly the drone.** Leave it as it is.

## Related

- [Running the agent from source](../backend/running-from-source.md): setting it up, and
  fixing radio problems.
- [Releases](releases.md): how the app is installed, and what runs automatically.
- [The /feature skill](skills.md): a command for Claude Code, not for the terminal.
- [Access rules](../supabase/rls-and-grants.md): the database checks and the settings
  they need.
- [The drone_wifi firmware app](../desktop/drone-wifi.md): what the firmware commands
  build.
- [Temperature correction](../backend/temperature-correction.md): how to use
  `thermal-test`.
