# Running the agent from source

Last verified: 2026-12-24 (against the code)

The desktop app contains its own copy of the flight agent, so people who only fly the
drone never start it by hand. This doc is for developers who change flight code, run the
tests, or work with a drone from a terminal.

## Setting it up

On the laptop with the Crazyradio plugged in, from the project's root folder:

```
node scripts/setup.mjs --dev
```

The command is the same on every system. It checks for Python 3.11 or later, Rust, pnpm
and the system's build tools, then creates `backend/agent/.venv` with the agent and its
test tools. Add `--check` to only check.

Then start the agent:

```
cd backend/agent
source .venv/bin/activate
dronedeck serve
```

On Windows, activate with `.venv\Scripts\Activate.ps1`.

Open http://127.0.0.1:8765/health to see whether it answers. Changes to the code are
used the next time the agent starts, with no reinstall. The other requests need the
[control token](agent-api.md#who-may-call-it).

To sign in or upload, the agent also needs `SUPABASE_URL` and `SUPABASE_ANON_KEY`. The
desktop app passes them to its own copy, but an agent started from a terminal has none
until you set them there. It doesn't read a `.env` file. `backend/agent/.env.example`
describes both.

Run the tests with `pytest`, or only the guard's with `pytest -k guard`. They don't need
a drone.

## When it doesn't work

The Windows messages were tested without a Windows machine.

| Problem | What to do |
|---|---|
| No Crazyradio found | Another program may be using it. Close DroneDeck, cfclient and any scripts, then plug it in again |
| Linux: "this user may not open it" | Linux needs a rule that lets you use the radio. `node scripts/install.mjs` prints the exact commands. Sign out and in again afterwards |
| Windows: "no driver" or "the wrong driver" | Install the **libusb-win32** driver with Zadig: Options → List All Devices → Crazyradio PA USB Dongle → libusb-win32. WinUSB is the wrong one |
| The drone connects, but the motors never turn | An earlier direct command is still in control. Call `send_notify_setpoint_stop()` first, or switch the drone off and on. `takeoff()` reports success either way |
| It refuses to fly and mentions the battery | Charge it. The drone refuses below about 3.75 V. Read the message first, because a crash can also stop it. See [Flight safety](flight-safety.md) |

## Things to watch out for

- **Docker can't use the radio on macOS.** It runs a virtual machine that can't reach
  USB, so the agent runs directly on the computer.
- **The installed app doesn't use your changes.** It has its own copy of the agent.
  `pnpm sidecar` in `desktop` builds a new one. See
  [Desktop app](../desktop/desktop-app.md).

## Related

- [Agent API](agent-api.md): the requests that the agent answers.
- [Desktop app](../desktop/desktop-app.md): how the agent is packed into the app.
- [Commands](../development/commands.md): every command in the project.
