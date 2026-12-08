# This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). One light is enough: the domes always match, so a
# photo that shows only one (the other hidden behind it) is read by that one's colour;
# a pair may also sit one above the other, and a dome seen from afar is a thin oval.

# This file was modified on 12/04/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). The lights now glow GREEN (machine ok) or RED
# (fault): each dome is read by its colour, not by whether it is lit.

# This file was created on 12/01/2026 with the assistance of Claude Code in VS Code
# (Claude Sonnet 5.5, Anthropic, 2026). The indicator-light reader, ported from lightReaderColor.py.

"""The two LIGHTS on top of the machine, in any photo: both glow GREEN (the machine is
ok) or both glow RED (something is wrong). They are never off (changed 2026-12-04: they
were white domes read as on or off).

Same conventions as the gauges (dial.py, status.py): a reading with a reason
instead of a guess. Unlike the gauges the lights are NOT guaranteed to be in
the photo: a photo of a dial, or of any other part of the machine, shows none.
That is a normal result ("not visible"), never a failure.

Each dome is found as a solid, strongly coloured green or red blob (a lit dome's
middle can be blown out to white: holes inside the coloured blob are filled). A
matched pair is looked for first: side by side, or one above the other (the box
photographed from its side). Domes that disagree (one green, one red: glare, or a
reflection) are "mixed": the photo cannot say, so it is not guessed.

With no pair, ONE dome is enough (changed 2026-12-05): the two always glow the same
colour, and a photo along the box shows one hiding the other. The largest dome is
read, and stands for both (`single`); "mixed" cannot be told from one.

Not lights, by construction: the gauges' coloured scale bands are thin arcs (they
fail MIN_FILL), the green push button is a dull green (it fails MIN_SAT / MIN_VAL:
measured at saturation ~75, brightness ~94 on the 2026-12-04 photos), and nothing at
or below the top of the highest gauge dial counts (`above`).

The reading is made on a working copy of at most WORK_PX on its long side; the
boxes come back in the photo's own pixels. The photo itself is not touched.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import cv2
import numpy as np
from numpy.typing import NDArray

Bgr = NDArray[Any]
Blob = tuple[int, int, int, int, int, str]     # x, y, w, h, area, colour

# The long side of the working copy; a larger photo shrinks to it.
WORK_PX = 1000
GREEN, RED = "green", "red"
# OpenCV hue (0-179) of each glow. Yellow (the hazard tape, ~25) is in neither.
HUES = {GREEN: ((38, 90),), RED: ((0, 10), (170, 180))}
# A glow is strongly coloured and bright (0-255).
MIN_SAT, MIN_VAL = 90, 110
# px of the working copy: smaller is a speck.
MIN_AREA = 40
# Of the image: larger is a wall, not a dome (a close-up dome is ~1.5-4.5%).
MAX_AREA_FRAC = 0.12
# Width / height of a dome: round face-on, wider seen from the side (the whole machine
# from the front: a thin oval, ~5:1 on IMG_2166 and IMG_2177).
MIN_ASPECT, MAX_ASPECT = 0.6, 6.0
# Blob area over bounding box: a dome is solid, a scale band is a thin arc.
MIN_FILL = 0.5
# The smaller dome is at least this fraction of the larger.
PAIR_SIZE = 0.4
# Centres this close in height, in dome widths.
PAIR_LEVEL = 0.5
# Gap between domes, in dome widths.
PAIR_GAP = (0.2, 4.0)
# The lights are on top of the machine: a photo of them frames them in the upper part,
# so a dome centred below this fraction of the height is not one.
MAX_CENTRE_Y = 0.75
# A dome narrower than this fraction of the width is a speck, not a dome.
MIN_WIDTH_FRAC = 0.025

NOT_VISIBLE = "lights not visible"


@dataclass
class Light:
    box: tuple[int, int, int, int]     # x, y, w, h in the photo
    color: str                         # GREEN or RED

    @property
    def on(self) -> bool:
        """True when this light says the machine is ok (green). The name is kept from the
        white domes: health.py and faultml.py read `on` (False = the fault)."""
        return self.color == GREEN


@dataclass
class LightsReading:
    left: Light | None = None
    right: Light | None = None
    error: str | None = None           # why no light was read (they are simply not in the photo)
    single: bool = False               # only one dome was seen: it stands for both

    @property
    def found(self) -> bool:
        return self.error is None and self.left is not None and self.right is not None

    @property
    def boxes(self) -> list[tuple[int, int, int, int]]:
        boxes = [light.box for light in (self.left, self.right) if light]
        return boxes[:1] if self.single else boxes

    @property
    def state(self) -> str:
        """"green" (ok) | "red" (fault) | "mixed" (they disagree) | "not_visible"."""
        if not self.found or self.left is None or self.right is None:
            return "not_visible"
        return self.left.color if self.left.color == self.right.color else "mixed"

    @property
    def label(self) -> str:
        return {"green": "green - OK", "red": "red - DANGER", "mixed": "one green, one red",
                "not_visible": "not visible"}[self.state]

    @property
    def summary(self) -> str:
        return self.label

    def to_detail(self) -> dict[str, Any]:
        """What gauge_images.detail keeps for the lights (no migration: it is jsonb)."""
        def one(light: Light | None) -> dict[str, Any] | None:
            return None if light is None else {"color": light.color, "on": light.on,
                                               "box": list(light.box)}
        return {"state": self.state, "left": one(self.left), "right": one(self.right)}


def _mask(hsv: NDArray[Any], color: str) -> NDArray[Any]:
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    hue = np.zeros(h.shape, bool)
    for lo, hi in HUES[color]:
        hue |= (h >= lo) & (h < hi)
    mask: NDArray[Any] = (hue & (s >= MIN_SAT) & (v >= MIN_VAL)).astype(np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    # A lit dome's blown-out white middle is a hole in its colour: fill it.
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    filled = np.zeros_like(mask)
    cv2.drawContours(filled, contours, -1, 1, -1)
    return cv2.morphologyEx(filled, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))


def _blobs(bgr: Bgr, limit_y: float) -> list[Blob]:
    """Solid, dome-shaped green or red blobs above `limit_y`, left to right."""
    h, w = bgr.shape[:2]
    hsv = cv2.cvtColor(cv2.GaussianBlur(bgr, (0, 0), 1.0), cv2.COLOR_BGR2HSV)
    out = []
    for color in HUES:
        _, _, stats, _ = cv2.connectedComponentsWithStats(_mask(hsv, color))
        for x, y, bw, bh, area in stats[1:]:
            if not MIN_AREA <= area <= MAX_AREA_FRAC * h * w or y + bh / 2 > limit_y:
                continue
            if MIN_ASPECT <= bw / bh <= MAX_ASPECT and area / (bw * bh) >= MIN_FILL:
                out.append((int(x), int(y), int(bw), int(bh), int(area), color))
    return sorted(out)


def _pair(blobs: list[Blob]) -> tuple[Blob, Blob] | None:
    """Best matched pair: alike in size, level with each other, one dome-gap apart,
    side by side or (seen from the box's side) one above the other."""
    side = _pair_across(blobs)
    if side is not None:
        return side
    flip = sorted((b[1], b[0], b[3], b[2], b[4], b[5]) for b in blobs)    # rows <-> columns
    upright = _pair_across(flip)
    if upright is None:
        return None
    a, b = ((x[1], x[0], x[3], x[2], x[4], x[5]) for x in upright)
    return a, b


def _pair_across(blobs: list[Blob]) -> tuple[Blob, Blob] | None:
    """The best pair side by side; `blobs` sorted left to right."""
    best: tuple[Blob, Blob] | None = None
    best_score = 0.0
    for i, a in enumerate(blobs):
        for b in blobs[i + 1:]:
            wide = max(a[2], b[2])
            small, big = sorted((a[4], b[4]))
            level = abs((a[1] + a[3] / 2) - (b[1] + b[3] / 2)) / wide
            gap = (b[0] - (a[0] + a[2])) / wide
            if (small / big < PAIR_SIZE or level > PAIR_LEVEL
                    or not PAIR_GAP[0] <= gap <= PAIR_GAP[1]):
                continue
            # alike in colour first: a matched pair beats a stray of the other colour
            score = (small / big) * (1 - level / PAIR_LEVEL) * small * (2 if a[5] == b[5] else 1)
            if score > best_score:
                best, best_score = (a, b), score
    return best


def read_lights(bgr: Bgr, above: float | None = None) -> LightsReading:
    """Read the two lights in a COLOUR image of any size. Never raises for a photo
    without lights: that is a reading with `error` set and state "not_visible".
    Boxes come back in `bgr`'s own pixels.

    The lights sit on TOP of the machine, above its gauges. With `above` (a row of
    `bgr`: the top of the highest gauge dial found, its bezel included) no dome
    centred at or below that row counts."""
    k = max(1.0, max(bgr.shape[:2]) / WORK_PX)
    work = cv2.resize(bgr, None, fx=1 / k, fy=1 / k, interpolation=cv2.INTER_AREA) if k > 1 else bgr
    limit = MAX_CENTRE_Y * work.shape[0]
    if above is not None:
        limit = min(limit, above / k)
    wide = [b for b in _blobs(work, limit) if b[2] >= MIN_WIDTH_FRAC * work.shape[1]]

    def light(b: Blob) -> Light:
        return Light((round(b[0] * k), round(b[1] * k), round(b[2] * k), round(b[3] * k)), b[5])
    pair = _pair(wide)
    if pair is not None:
        return LightsReading(light(pair[0]), light(pair[1]))
    if not wide:
        return LightsReading(error=NOT_VISIBLE)
    # One dome, the other hidden behind it: they always match, so it stands for both.
    one = light(max(wide, key=lambda b: b[4]))
    return LightsReading(one, one, single=True)
