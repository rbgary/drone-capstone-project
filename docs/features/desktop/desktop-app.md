# The desktop app

Last verified: 2026-12-24 (against the code; no installer was built)

The desktop app is a Tauri v2 window written in React, with the flight agent packed
inside it. Building the app needs Python, but an operator using it never has to start or
see it. It isn't a second copy of the website: it is the only screen that can command the
drone, because it runs on the laptop that the radio is plugged into.

This doc covers the app's shell, how the agent is bundled, and how the app is built and
installed. For what's on the screen, see [Pages and windows](pages-and-windows.md).

## Status

| Part | Status |
|---|---|
| Flying from the app | Working. The team has flown missions from it since October 2026 |
| macOS (Apple silicon and Intel) | Working |
| Windows | The install is tested automatically. No recorded use with a real radio yet |
| Linux | The install is tested automatically. It also runs inside WSL, see [Linux](#linux) |
| Code signing | Not done. The app is only signed locally, and macOS wants an Apple Developer ID |

## How it works

### The parts

| Part | What it does |
|---|---|
| The window (`desktop/src/`) | The React app the operator uses |
| The shell (`desktop/src-tauri/`) | A small Rust program. It opens the window, starts the agent and explains why the agent stopped |
| The agent (`dronedeck-agent`) | The whole Python agent frozen into one file by PyInstaller. It listens on port 8765 |

The shell starts the agent as a **sidecar**: a separate program that ships inside the
app and runs beside it. On each launch, the shell:

1. Creates a new control token. The agent gets it as an environment variable, and the
   window asks the shell for it with the `agent_token` command. Every command to the
   agent has to carry it. See [Agent API](../backend/agent-api.md).
2. Starts the agent with `--exit-with-parent`, so the agent stops when the app does.
3. Passes on the address of the Supabase project and its publishable key, which are
   compiled into the app. Environment variables can override them.

The frozen agent has every `dronedeck` command, not just the server. So `dronedeck-agent
check` works on a computer that has no Python.

### Installing and building

Everyone installs from a terminal, and each computer builds its own copy. There is no
installer to download. See [Releases](../development/releases.md) for the reason.

| Command | What it does |
|---|---|
| `node scripts/install.mjs` | Sets up, builds and installs. Options: `--open`, `--no-install`, `--dev` |
| `node scripts/setup.mjs` | Only checks the tools and installs dependencies. Options: `--check`, `--dev` |
| `cd desktop && pnpm app` | Freezes the agent, builds the app and opens it. Use this after changing the agent |
| `cd desktop && pnpm tauri build` | The same, without opening it |
| `cd desktop && pnpm sidecar` | Freezes and checks only the agent |
| `cd desktop && pnpm build` | Builds only the window |

You don't need to activate the Python environment for any of these: the scripts run its
Python directly. Rust is in `~/.cargo/bin`, which some terminals don't have on their
`PATH`.

`pnpm tauri build` always freezes the agent again first. It also refuses to start while
a copy of the app is running from the build folder.

### Checking the frozen agent

A frozen agent can build and start without a problem, and still be missing a library it
needs later. So every build runs `verify_sidecar.py`, which checks that:

- the agent starts, and answers over HTTP and over the live connection at `/ws/live`
- every library that is loaded only when needed can be loaded (`dronedeck-agent
  selftest`)
- the radio library can search the USB ports. "No drone found" is the correct answer
  when no radio is plugged in
- the agent stops and frees its port when the app goes away

The automated build also runs `check_sign_in.py`. It tries to sign in with an account
that can't exist, and expects the agent's own refusal. That proves the agent can reach
Supabase. If an installed app can't sign in, run this by hand against it.

### When the agent stops

The shell keeps the last line from the agent that looks like an error. If the agent
stops, the "Not connected" banner says what to do in plain words, and shows where the
log file is. If port 8765 is taken, it says that another copy is probably running. The
exit code and the error line go to the shell's log.

If a command gets no answer, the window asks the agent's `/health` address whether
anything is there. This separates "the agent isn't running" from "it's running, but
didn't answer this request".

| Log | What's in it |
|---|---|
| `agent.log` | What the agent did. A message that repeats is written once every 10 seconds, with a count of the ones left out |
| `shell.log` | Each launch and each click on the Dock icon, with the window's position and size. Limited to 256 KB |

Both are in the `logs` folder inside the agent's data folder.

### Opening and closing the window

- Clicking the Dock or Launchpad icon brings the window back, even if it was hidden or
  minimised.
- Closing the window ends the session: the drone lands, the flight is saved and the
  upload can finish. The window waits up to 8 seconds for this. If the window disappears
  without closing properly, the agent lands the drone by itself.

### Main files

| File | What it does |
|---|---|
| `desktop/src-tauri/src/lib.rs` | The shell: starts the agent, holds the token, explains why the agent stopped |
| `desktop/src-tauri/tauri.conf.json` | The window's size, the bundle and the build steps |
| `desktop/src/lib/agent.ts` | Every request the window makes to the agent |
| `desktop/src/main.tsx` | Applies the theme, and ends the session when the window closes |
| `desktop/scripts/` | `sidecar.mjs`, `open-app.mjs` and `refuse-if-running.mjs`, used by the commands above |
| `backend/agent/packaging/` | The PyInstaller settings, and the build and check scripts for the frozen agent |
| `scripts/install.mjs`, `scripts/setup.mjs` | The install, and the checks before it |
| `scripts/lib/radio-access.mjs` | The one-time step each system needs before it can use the radio |
| `.github/workflows/desktop-install.yml` | Runs the install on both kinds of Mac, Windows and Linux |

`desktop/scripts/hold-test.mjs` builds a separate macOS-only app called "DroneDeck Hold
Test". It is a local experiment and isn't part of the product. It is meant to have
copies of the saved missions with 2-second holds and its own data folder, but it hasn't
worked that way since the project was renamed: it still uses the old CropWatcher folder
and setting names. It finds no missions to copy, and its agent uses the normal data
folder. Fix the script before using it.

## Why it's built this way

**One build command makes both halves.** `pnpm tauri build` used to bundle whichever
frozen agent was already in the folder. In one lab session the agent had been changed to
accept a single base station, but the app still held the old agent, which wanted two. It
offered barometer flight instead. Every flight that day used a sensor with 72 cm of
noise, next to a positioning system that was accurate to 1.3 cm. It looked like a
problem with the drone, when it was an old build.

**The shell starts the agent, not the window.** Letting the window start programs would
let any script running in it start one too. The shell can only start the one agent that
was built into the app.

**The Supabase address and publishable key are compiled in.** An app opened from the
Dock doesn't read the settings in a terminal profile. Without them, the operator would
only see "sign-in is not configured". The secret key must never be put here, because the
app is given to other people.

**The agent is one file.** A folder of loose libraries is harder to ship and to sign.
The cost is a slower start: about 40 MB is unpacked at each launch, which took about 7
seconds on an M-series Mac and longer on an older Intel Mac.

**The scripts are in Node and Python, never bash.** On Windows, pnpm runs scripts
through `cmd.exe`, where a bash script fails. Node and Python are already needed, and
the same script then works on every system. Don't add a `.sh` or `.ps1` file to the
build.

**Docker isn't used.** On macOS it can't reach USB devices, and it would be one more
thing to install first.

**A build refuses to replace a running app.** macOS can stop a program whose files
change while it's running, and that program may be flying the drone.

**The size of the app is watched.** In a build measured in September 2026, the app was
50 MB: 42 MB for the agent and 7.5 MB for the shell and window. The 3-D map library is
almost 1 MB, so it's a separate file that is loaded only when the 3-D view is first
opened. Measure again after adding a large library.

### The name

The project was called CropWatcher until September 2026. The first time DroneDeck runs,
it moves an existing CropWatcher data folder to the new name, so nobody loses flights,
their sign-in or uploads that are still waiting. The install also removes the old app.
It only removes files it can prove it put there, and it won't start while the old app is
running.

## Things to watch out for

- **Always use `--exit-with-parent`.** The frozen agent is really two processes, and the
  second one holds the port and the radio. Stopping only the first left the second
  running with the radio, and the next launch said "no drone found".
- **Python and Rust must be built for the same type of processor.** An Intel Python on
  an Apple silicon Mac would put an Intel agent inside an Apple silicon app. The scripts
  refuse this.
- **Each system and processor builds its own app.** You can't build the Windows app on a
  Mac.
- **Add new "load when needed" libraries to `SELFTEST_MODULES`** in
  `backend/agent/dronedeck/cli.py`. Otherwise the build can't tell that one is missing.
- **If you rename `/ws/live`, rename it in `verify_sidecar.py` too.** Its test key must
  be exactly 16 bytes. Any other length gives the same error as a missing library.
- **uvicorn's protocol modules are listed by hand in the PyInstaller settings.** uvicorn
  loads them by name, so PyInstaller can't find them. Without them, the live connection
  doesn't work.
- **The time limits in `verify_sidecar.py` are there to catch a hang**, not to say how
  long a start should take. They are 180 seconds to start and 240 seconds for `check`.
- **The check runs with its own data folder and with standby off.** Otherwise it could
  use the developer's saved sign-in or take the radio.
- **Intel Macs need an older `cryptography`** (at least 46, below 49). Newer versions
  have no ready-made package for them. The version that pip built instead couldn't load
  inside the frozen agent, so nobody could sign in.
- **The Rust version is pinned** in `rust-toolchain.toml`, because a newer one broke the
  Linux install. See [Releases](../development/releases.md).

### Linux

- The install is only for the current user and never needs `sudo`. The program goes in
  `~/.local/lib/dronedeck`, with a menu entry, an icon and a `dronedeck` command in
  `~/.local/bin`.
- `pnpm app` needs the `xdg-utils` package. `scripts/install.mjs` doesn't.
- Building needs the D-Bus development files (`libdbus-1-dev` on Ubuntu), because Tauri
  uses them.
- Python's shared library and `ensurepip` are separate packages on Ubuntu. The setup
  script checks for both.
- The app runs inside WSL, but WSL can't see the radio until you attach it with
  `usbipd-win`. The setup script says so, and carries on.

## Related

- [Pages and windows](pages-and-windows.md): what's on the screen, and the rules for
  layout and keyboard.
- [Agent API](../backend/agent-api.md): the control token, `/health`, and how the agent
  shuts down.
- [Running from source](../backend/running-from-source.md): running the agent without
  the app, with the same Python environment.
- [Releases](../development/releases.md): why there are no installers to download, and
  why the Rust version is pinned.
- [Auto mode](auto-control.md): uses the 3-D map that is loaded separately.
- [Accounts and roles](../supabase/accounts-and-roles.md): signing in, and the Supabase
  address that is built into the app.
