# The drone_wifi firmware app

Last verified: 2026-12-24 (against the code; the firmware wasn't rebuilt)

`drone_wifi` is a small app that we add to the drone's own firmware. It was written to
send Wi-Fi details to the camera deck. The camera is gone, and the app is now kept for
one reason: it tells DroneDeck that our firmware is installed, and which version.

## Status

| Part | Status |
|---|---|
| The firmware (version 4, on Bitcraze's 2025.12.1) | In use. It's the drone firmware that setup installs |
| The version marker, `cwsetup.fw` | In use |
| The Wi-Fi code | Not used. The agent never sends it anything |
| A check on a drone without the AI deck | Run `dronedeck setup --check` in the lab. It only reads the drone |
| Replacing it with Bitcraze's own firmware | Not done, on purpose. See [Removing it later](#removing-it-later) |

## How it works

The drone reports `cwsetup.fw`, the version of our app. Setup reads it and compares it
with the version in `manifest.json`:

- the same or higher: the drone firmware is installed
- lower, or not reported: the drone firmware needs to be installed

Two other values, `cwsetup.deck` and `cwsetup.deckid`, described the camera deck.
Nothing reads them now.

The rest of the app waits for a message from the laptop, which never comes. It doesn't
touch the flight code, which is Bitcraze's own.

### Main files

| File | What it does |
|---|---|
| `firmware/drone-wifi/src/drone_wifi.c` | The app: the version marker and the unused Wi-Fi code |
| `firmware/drone-wifi/src/wire.h` | The format of the messages it sent to the camera deck |
| `firmware/drone-wifi/test/test_wire.c` | Tests that format |
| `firmware/drone-wifi/build.sh` | Runs that test, then builds the firmware |
| `backend/agent/dronedeck/firmware_bundle/` | The built file, `cf2.bin`, and `manifest.json` |
| `backend/agent/dronedeck/drone_setup.py` | Reads the marker and decides whether to install |

## Why it's built this way

**The app was kept because that has the lowest risk.** When the camera was removed,
there were three choices:

| Choice | Result |
|---|---|
| A. Keep `drone_wifi` as it is | No drone needs new firmware, and a new drone gets the same file that has already flown |
| B. Cut it down to the version marker | Every drone needs new firmware that hasn't been flown, and we still have a custom build |
| C. Use Bitcraze's own firmware | No custom build to look after, but new drones get a file that this project has never installed |

The team chose A. Its cost is upkeep: a custom build kept for one value, and unused code
on every drone.

### Removing it later

Choice C is still possible. The steps are:

1. **Check the drone first.** Read `firmware.revision0` and `firmware.modified` on a
   drone that has `drone_wifi` version 4. The revision is recorded as `0x252b4134`, the
   same as Bitcraze's unchanged 2025.12.1. If the two turn out to differ, accept both
   values in step 3.
2. **Replace the file.** Take `cf2.bin` from `firmware-cf2-2025.12.1.zip` in Bitcraze's
   `crazyflie-release` 2025.12.1. This is the same zip that our `lighthouse.bin` came
   from. Record its checksum and source in `manifest.json`.
3. **Change the check.** In `drone_setup.py`, read `firmware.revision0`. The firmware is
   installed when it matches 2025.12.1. Remove `cwsetup.fw` and the `drone_wifi` number.
4. **Delete `firmware/drone-wifi/` and this doc.** Update the
   [commands](../development/commands.txt), [Setting up a drone](setup.md), the layout
   table in `CLAUDE.md`, and `docs/README.md`.
5. **Test it in the lab.** Install the new file on a drone through setup, then fly a
   hover test before anything else.

Drones that already have `drone_wifi` don't need new firmware. They have the same
revision, so they count as installed.

## Things to watch out for

- **Always build from Bitcraze's 2025.12.1.** `build.sh` fixes this version. Another one
  would change how the drone flies, and this project is tuned for this one.
- **A new `cf2.bin` needs a new checksum and a higher `drone_wifi` number** in
  `manifest.json`. Setup refuses a file with the wrong checksum, and only a higher
  number updates existing drones.
- **Don't add anything to the app that runs by itself.** It shares a processor with the
  flight code.

## Related

- [Setting up a drone](setup.md): installs this firmware and reads its version.
- [Commands](../development/commands.txt): the commands for building and installing
  firmware.
- [Flight status](../backend/flight-status.txt): where the firmware revision was
  recorded.
