This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). One light is enough; checked on 31 real photos (section 0b).
Modified again on 12/05/2026 (Claude Opus 5.5): the verdict names both red lights as both.

This file was modified on 12/04/2026 with the assistance of Claude Code in VS Code
(Claude Opus 5.5, Anthropic, 2026). The lights are green or red now (section 0).

This file was created on 12/01/2026 with the assistance of Claude Code in VS Code
(Claude Sonnet 5.5, Anthropic, 2026). It records the indicator-light reader, split out of gauge.txt.

================================================================================
THE LIGHTS — the two indicator domes on top of the machine: both GREEN (ok),
both RED (danger), one of each (can't tell), or not in the photo
Last verified: 2026-12-05 on redesign-desktop-app — ruff, mypy, the full agent
suite (1671) green; 31 of 31 real photos (~/Desktop/Light Pictures, IMG_2156-2186)
read right, judged by eye (section 0b).
SOURCE: backend/agent/dronedeck/pipeline/gauge/lights.py, band.py
================================================================================

--------------------------------------------------------------------------------
STATUS  (Last verified: 2026-12-04)
--------------------------------------------------------------------------------
  agent     BUILT — read in every photo, boxed green/red and given a LIGHTS line
  desktop   BUILT — a "Lights · OK / Danger / Can't tell" chip on each photo
            (GaugePhotos.tsx); a lights photo leaves out the gauges it lacks
  NOT BUILT the website's Results page shows no lights
  TUNED     on 31 real photos, 2026-12-05 (section 0b)

--------------------------------------------------------------------------------
0. GREEN OR RED (2026-12-04, Yordi)
--------------------------------------------------------------------------------
The domes now always glow, both the same colour: GREEN = the machine is ok, RED =
something is wrong. The reader looks for a matched pair of solid, strongly
coloured green or red blobs (a blown-out white middle is filled in) above the
gauges. One of each is "mixed" (state) / "Can't tell" (app): never guessed.
Sections 1-2 below describe the white on/off domes this replaced.
  * Stored as before in gauge_images.detail.lights: state green | red | mixed |
    not_visible, and per side {color, on, box}. `on` is kept and means GREEN, so
    health.py and faultml.py (lights_off = red count) read it unchanged. Since
    2026-12-05 health.py gathers the red sides across ALL the flight's photos and
    names them together — "both lights are red" when both were seen red (a single
    dome counts for both), "the left light is red" only when one was. It used to
    name the first red side of one photo, so two red lights read as "the left". Rows read before 2026-12-04 (state on/off/unknown) show no
    chip: white domes on or off do not mean ok or danger (rest.py _lights_shown).
  * LIGHTS NO LONGER READ AS DIALS (band.py). The gauge finders work in grey and
    took round domes for dials ("needle not found", a made-up 59 kPa on IMG_2138).
    In a colour photo a found dial must now show the scale band: >= 1% of the ring
    0.55-1.0 r green AND >= 1% red. Real gauges measure 5-6% of each; a glowing
    dome is one colour, a white dome neither. On the 21 uploaded photos it dropped
    every made-up reading (2135, 2137 S, 2138, 2139 S, 2140 P, 2141) and kept every
    real one; IMG_2139's pressure passes only just (green 1.1%): its circle is found
    off-centre, so the ring misses most of the dull green band.
  * No training: rules and hand-set numbers (HUES, MIN_SAT, MAX_AREA_FRAC...).

--------------------------------------------------------------------------------
0b. ONE LIGHT IS ENOUGH (2026-12-05, Yordi) — 31 real photos
--------------------------------------------------------------------------------
Run on Yordi's 31 photos (IMG_2156-2186, ~/Desktop/Light Pictures, not in the
repo), the 2026-12-04 reader read 21 of 31 right (9 of the 21 with lights showing).
It missed three kinds, each now handled:
  * THE MACHINE FROM THE FRONT, FROM AFAR (2166, 2177): a dome's top is a thin
    oval, ~5:1. MAX_ASPECT 4.0 -> 6.0.
  * THE BOX FROM ITS SIDE (2173, 2175, 2176, 2183, 2185, 2186): the domes are one
    above the other. A pair is looked for side by side, then one above the other.
  * ALONG THE BOX (2172, 2174, 2182, 2184): one dome hides the other. The domes
    always match (Yordi: "strictly both red or both green"), so with no pair the
    largest dome is read and stands for both: `single`, left == right, boxed once.
    "Mixed" cannot come from one dome. A stray bright red or green thing near the
    top of a photo could now read as a light: none of the 31 did.
  * The green push button is kept out by its COLOUR, not by having no pair: it
    measured saturation ~75, brightness ~94 (MIN_SAT 90, MIN_VAL 110).
After: 31 of 31 (5 read as one light: 2172, 2174, 2182, 2184, 2185). The 10
photos of the old WHITE domes and a dial close-up read "not visible", rightly.
Seen, not looked into: no front photo of the machine got a gauge reading (every
dial "dial not found"), and IMG_2161 reads 365 kPa where the needle looks ~300.

--------------------------------------------------------------------------------
1. WHAT IT IS
--------------------------------------------------------------------------------
Every photo is also searched for the two indicator domes on TOP of the machine.
Each is ON, off or UNKNOWN (only the dome's bottom edge shows); a photo of a dial
or of any other part shows none, and that is a normal result ("not visible"),
never an error or a failed photo.
  * Read in COLOUR (white domes = bright, low saturation, on something dark), on a
    working copy of at most 1000 px; boxes are scaled back to the photo. This
    replaced the greyscale lightReader.py (2026-12-01, on the owner's word): the
    colour script told the sample photos' lit domes from unlit ones better.
  * Two guards of the pipeline's own, because the scripts assume lights are in the
    photo: no dome centred at or below the top of the highest gauge dial (bezel
    included) or lower than 65% of the frame, and none narrower than 2.5% of the
    width. Foil, tape, floor lettering and window mesh matched a pair of domes.
  * On the picture: each dome boxed (green lit, red dark, grey unknown) and a
    LIGHTS line under PRESSURE and SYSTEM in the top right: green if both are on,
    red if either is off (a dark light is the fault: health.txt), grey otherwise.
  * Stored in gauge_images.detail.lights (jsonb: state on | off | unknown |
    not_visible, left, right) — NO migration, no new column, nothing for the
    worker to change. The desktop panel does not show it yet.
  * KNOWN WRONG, 2026-12-01, on the 13 sample photos (images/), judged by eye:
    IMG_1924 (a close-up of two visibly lit, glowing domes) reads unknown,
    unknown, not ON; IMG_1921 and IMG_1927 (the machine from afar, the domes
    small on top of it) read "not visible" — the script cannot find domes that
    small. IMG_1912 (two unlit domes) reads off, off, correctly. The true
    state of the sample photos is not recorded anywhere: get it (labels.csv,
    file,left,right) before tuning ON_CLIPPED.


--------------------------------------------------------------------------------
2. WHERE IT LIVES
--------------------------------------------------------------------------------
backend/agent/dronedeck/pipeline/gauge/lights.py   the reader (from lightReaderColor.py)
backend/agent/dronedeck/pipeline/gauge/photo.py    runs it on every photo
backend/agent/dronedeck/pipeline/gauge/annotate.py boxes and the LIGHTS line
backend/agent/tests/pipeline/test_gauge.py         its tests (the lights block)

--------------------------------------------------------------------------------
5. RELATED
--------------------------------------------------------------------------------
depends-on        gauge.txt
                  the photo it reads, the picture it is drawn on, the detail column
consumed-by       health.txt
                  both domes ON is healthy; a dark dome is a fault
