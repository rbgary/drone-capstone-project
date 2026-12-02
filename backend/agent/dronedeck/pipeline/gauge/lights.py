# This file was created on 12/01/2026 with the assistance of Claude Code in VS Code
# (Claude Sonnet 5.5, Anthropic, 2026). The indicator-light reader, ported from lightReaderColor.py.

"""The two LIGHTS on top of the machine, in any photo: each is ON or OFF (was lightReaderColor.py).

Same conventions as the gauges (dial.py, status.py): a reading with a reason
instead of a guess. Unlike the gauges the lights are NOT guaranteed to be in
the photo: a photo of a dial, or of any other part of the machine, shows none.
That is a normal result ("not visible"), never a failure.

The lights are two white domes side by side on a dark lid. Each is found as one
of a matched pair of bright, low-saturation blobs (HSV) with something dark just
below, then judged by how much of it is blown out to white. A dome of which only
the bottom edge shows is "unknown": lit or not cannot be told from it.

The reading is made in COLOUR on a working copy of at most WORK_PX on its long
side (the thresholds were tuned at that size); the boxes come back in the
photo's own pixels. The photo itself is not touched.

Two guards of the pipeline's own sit around the script's reading, because the
script assumes lights are in the photo and the pipeline cannot: nothing is read
below the top of the highest gauge dial, nor lower than MAX_CENTRE_Y of the frame, and a
dome narrower than MIN_WIDTH_FRAC of the width is a speck.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import cv2
import numpy as np
from numpy.typing import NDArray

Bgr = NDArray[Any]
Blob = tuple[int, int, int, int, int]          # x, y, w, h, area

# The long side of the working copy; a larger photo shrinks to it.
WORK_PX = 1000
# Brightness thresholds for dome blobs, brightest first.
V_LEVELS = (235, 215, 195, 175)
# White caps: low saturation (0-255).
MAX_SAT = 70
# px: smaller is a speck.
MIN_AREA = 25
# Of the image: larger is a window, not a dome.
MAX_AREA_FRAC = 0.01
# Width / height of a dome.
MIN_ASPECT, MAX_ASPECT = 0.8, 4.0
# Blob area over bounding box.
MIN_FILL = 0.5
# The box lid under a dome is dark: median brightness of the band below.
DARK_BELOW = 140
# That band, in dome heights below the dome's bottom edge.
DARK_BAND = (0.3, 1.2)
# The smaller dome is at least this fraction of the larger.
PAIR_SIZE = 0.4
# Centres this close in height, in dome widths.
PAIR_LEVEL = 0.5
# Gap between domes, in dome widths.
PAIR_GAP = (0.5, 4.0)

# A dome blob this much wider than tall is just its bottom edge: lit or not is unknown...
BOTTOM_ONLY = 1.7
# ...or this much if none of it is blown out (a lit dome always is).
BOTTOM_ONLY_DIM = 1.55
# Fraction of the dome with every channel >= CLIP for it to be lit.
ON_CLIPPED = 0.08
CLIP = 250

# The lights are on top of the machine: a photo of them frames them in the upper part,
# so a dome centred below this fraction of the height is not one (floor lettering and
# cables were read as lights in photos with no lights in them).
MAX_CENTRE_Y = 0.65

# A dome narrower than this fraction of the width is a speck of glare, not a dome.
MIN_WIDTH_FRAC = 0.025

NOT_VISIBLE = "lights not visible"


@dataclass
class Light:
    box: tuple[int, int, int, int]     # x, y, w, h in the photo
    clipped: float                     # fraction of the dome at full brightness in all channels
    glow: float                        # ring just outside the dome minus the ring further out
    tint: float                        # mean (max - min) channel on the brightest part
    # None: only the dome's bottom shows, so lit or not can't be told
    on: bool | None


@dataclass
class LightsReading:
    left: Light | None = None
    right: Light | None = None
    error: str | None = None           # why no light was read (they are simply not in the photo)

    @property
    def found(self) -> bool:
        return self.error is None and self.left is not None and self.right is not None

    @property
    def boxes(self) -> list[tuple[int, int, int, int]]:
        return [light.box for light in (self.left, self.right) if light]

    @property
    def state(self) -> str:
        """"on" (a light is lit) | "off" (both dark) | "unknown" | "not_visible"."""
        if not self.found:
            return "not_visible"
        ons = [light.on for light in (self.left, self.right) if light]
        if any(on for on in ons):
            return "on"
        return "unknown" if None in ons else "off"

    @property
    def label(self) -> str:
        if not self.found or self.left is None or self.right is None:
            return "not visible"
        word = {None: "unknown", True: "ON", False: "off"}
        return f"left {word[self.left.on]}, right {word[self.right.on]}"

    @property
    def summary(self) -> str:
        return self.label

    def to_detail(self) -> dict[str, Any]:
        """What gauge_images.detail keeps for the lights (no migration: it is jsonb)."""
        def one(light: Light | None) -> dict[str, Any] | None:
            return None if light is None else {"on": light.on, "box": list(light.box),
                                               "clipped": round(light.clipped, 3)}
        return {"state": self.state, "left": one(self.left), "right": one(self.right)}


def _dark_below(v: NDArray[np.uint8], x: int, y: int, w: int, h: int) -> bool:
    y0, y1 = y + h + int(DARK_BAND[0] * h), y + h + int(DARK_BAND[1] * h)
    band = v[y0:y1, x:x + w]
    return band.size > 0 and float(np.median(band)) < DARK_BELOW


def _blobs(bgr: Bgr, level: int, limit_y: float) -> list[Blob]:
    """Dome-shaped bright, unsaturated blobs sitting on something dark, left to right."""
    h, w = bgr.shape[:2]
    vmax = bgr.max(axis=2)
    hsv = cv2.cvtColor(cv2.GaussianBlur(bgr, (0, 0), 1.0), cv2.COLOR_BGR2HSV)
    mask = ((hsv[..., 2] > level) & (hsv[..., 1] < MAX_SAT)).astype(np.uint8)
    opened = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    _, _, stats, _ = cv2.connectedComponentsWithStats(opened)
    out = []
    for x, y, bw, bh, area in stats[1:]:
        if not MIN_AREA <= area <= MAX_AREA_FRAC * h * w or y + bh / 2 > limit_y:
            continue
        if (MIN_ASPECT <= bw / bh <= MAX_ASPECT and area / (bw * bh) >= MIN_FILL
                and _dark_below(vmax, int(x), int(y), int(bw), int(bh))):
            out.append((int(x), int(y), int(bw), int(bh), int(area)))
    return sorted(out)


def _pair(blobs: list[Blob]) -> tuple[tuple[Blob, Blob], float] | None:
    """Best matched pair: alike in size, level with each other, one dome-gap apart."""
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
            score = (small / big) * (1 - level / PAIR_LEVEL) * small
            if score > best_score:
                best, best_score = (a, b), score
    return None if best is None else (best, best_score)


def _ring_mean(v: NDArray[np.uint8], box: tuple[int, int, int, int],
               inner: float, outer: float) -> float:
    x, y, w, h = box
    cx, cy, r = x + w / 2, y + h / 2, max(w, h) / 2
    yy, xx = np.ogrid[:v.shape[0], :v.shape[1]]
    d = np.hypot(xx - cx, yy - cy)
    return float(v[(d > r * inner) & (d <= r * outer)].mean())


def _judge(bgr: Bgr, blob: Blob) -> Light:
    x, y, w, h, _ = blob
    dome = bgr[y:y + h, x:x + w]
    v = bgr.max(axis=2)
    clipped = float((dome.min(axis=2) >= CLIP).sum() / dome[..., 0].size)
    face = dome[v[y:y + h, x:x + w] >= np.percentile(v[y:y + h, x:x + w], 50)].astype(int)
    tint = float((face.max(axis=1) - face.min(axis=1)).mean())
    glow = _ring_mean(v, (x, y, w, h), 1.2, 1.8) - _ring_mean(v, (x, y, w, h), 2.5, 3.5)
    bottom_only = w / h >= (BOTTOM_ONLY if clipped >= ON_CLIPPED else BOTTOM_ONLY_DIM)
    on = None if bottom_only else clipped >= ON_CLIPPED
    return Light((x, y, w, h), clipped, glow, tint, on)


def _scaled(light: Light, k: float) -> Light:
    x, y, w, h = light.box
    return Light((round(x * k), round(y * k), round(w * k), round(h * k)),
                 light.clipped, light.glow, light.tint, light.on)


def read_lights(bgr: Bgr, above: float | None = None) -> LightsReading:
    """Read the two lights in a COLOUR image of any size. Never raises for a photo
    without lights: that is a reading with `error` set and state "not_visible".
    Boxes come back in `bgr`'s own pixels.

    The lights sit on TOP of the machine, above its gauges. With `above` (a row of
    `bgr`: the top of the highest gauge dial found, its bezel included) no dome
    centred at or below that row counts: foil, tape and glare lower down match a pair
    of bright domes just as well, and in a photo of the gauges alone they were read as
    two lit lights."""
    k = max(1.0, max(bgr.shape[:2]) / WORK_PX)
    work = cv2.resize(bgr, None, fx=1 / k, fy=1 / k, interpolation=cv2.INTER_AREA) if k > 1 else bgr
    limit = MAX_CENTRE_Y * work.shape[0]
    if above is not None:
        limit = min(limit, above / k)
    pairs = [p for p in (_pair(_blobs(work, lv, limit)) for lv in V_LEVELS) if p is not None]
    if not pairs:
        return LightsReading(error=NOT_VISIBLE)
    a, b = max(pairs, key=lambda p: p[1])[0]
    if min(a[2], b[2]) < MIN_WIDTH_FRAC * work.shape[1]:
        return LightsReading(error=NOT_VISIBLE)
    left, right = _judge(work, a), _judge(work, b)
    if k > 1:
        left, right = _scaled(left, k), _scaled(right, k)
    return LightsReading(left, right)
