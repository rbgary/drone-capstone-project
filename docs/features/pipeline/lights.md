<!--
This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). One light is enough; checked on 31 real photos (section 0b).
Modified again on 12/05/2026 (Claude Opus 5.5): the verdict names both red lights as both.

This file was modified on 12/04/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). The lights are green or red now (section 0).

This file was created on 12/01/2026 with the assistance of Claude Code in VS Code
(Claude Sonnet 5.5, Anthropic, 2026). It records the indicator-light reader, split out of gauge.txt.
-->

# Reading the indicator lights

Last verified: 2026-12-24

The machine has two dome-shaped lights on top. Both glow green when it is working
normally, and both glow red when something is wrong. Every photo uploaded for
[gauge reading](gauge.md) is also searched for these lights.

## Status

Finished in the agent and the desktop app. The website doesn't show the lights.

The reader was tuned on 31 real photos and reads all 31 correctly, judged by eye.
Because the same photos were used for tuning, results on new photos may be less
good. The photos aren't kept in this repository.

## How it works

| Result | What it means | Shown in the desktop app |
|---|---|---|
| `green` | The machine is OK | Lights · OK |
| `red` | Something is wrong | Lights · Danger |
| `mixed` | One of each, so the photo can't be trusted | Lights · Can't tell |
| `not_visible` | No lights in the photo. This is normal, not an error | Nothing |

The reader works in this order:

1. It looks for solid, bright green or red shapes in the upper part of the photo.
   If a gauge was found, they must be above it.
2. It looks for two that match in size and are close together, side by side or one
   above the other.
3. If there is no pair, it uses the largest light and assumes the other is the
   same.

The lights are outlined on the marked picture, with a line of text under the gauge
readings.

The result is saved in the `detail` column of `gauge_images`, under `lights`. Each
side has a `color`, a `box`, and `on`, which means **green**. The name `on` is left
over from an earlier design, and the [fault verdict](health.md) still reads it.

### Main files

| File | What it does |
|---|---|
| `backend/agent/dronedeck/pipeline/gauge/lights.py` | Finds and reads the lights |
| `backend/agent/dronedeck/pipeline/gauge/band.py` | Stops a light being read as a gauge |
| `backend/agent/dronedeck/pipeline/gauge/photo.py` | Runs the reader on every photo |
| `backend/agent/tests/pipeline/test_gauge.py` | Tests, along with the gauges |

## Why it's built this way

- **One light is enough.** The two always match, and in a photo taken along the
  machine one light hides the other.
- **A pair can be side by side or stacked.** Photographed from the side, one light
  appears above the other. Seen from far away, each looks like a thin oval. Both
  cases were missed at first.
- **It uses fixed rules, not a trained model.** The colour, brightness and size
  limits were set by hand and are listed at the top of `lights.py`.
- **A gauge must show a green and red band.** The gauge search works in greyscale
  and used to mistake round lights for dials, once giving a false 59 kPa. A light is
  only one colour, so checking for both colours tells them apart.

## Things to watch out for

- **With one light visible, a stray object could be read as a light.** Any bright red
  or green object near the top of a photo might match. This didn't happen in the 31
  photos.
- **The green push button is ignored only because it is duller than a light.**
  Lowering the colour or brightness limits could bring it back.
- **The band check can be a close call.** One real gauge passed with 1.1% green,
  where the limit is 1%, because its circle was found slightly off centre.
- **Photos read before 2026-12-04 don't show a light result.** The lights were plain
  white domes then, and on or off didn't mean OK or danger.

## Related

- [Gauge photos](gauge.md): how photos are uploaded, read and stored.
- [Fault verdict](health.md): treats a red light as a fault.
