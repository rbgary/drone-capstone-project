# This file was created on 12/04/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). The coloured scale band: what tells a gauge from a light.

"""Is a circle found by a gauge reader really a gauge? Both gauges print a coloured
scale band round the face: GREEN at the low end and RED at the high end. Nothing
else round in the photos has both: a light dome glows one colour all over (or is
plain white), the green push button is green only.

The dial finders work in greyscale and cannot see this, so photo.py checks every
dial they find in a colour photo and drops one with no band (a light was read as a
dial: "needle not found", or a made-up pressure, 2026-12-04).
"""

from __future__ import annotations

from typing import Any

import cv2
import numpy as np
from numpy.typing import NDArray

from dronedeck.pipeline.gauge.dial import Circle

Bgr = NDArray[Any]

#: The ring the band sits in, in dial radii (with slack for a radius a little off).
RING = (0.55, 1.0)
#: OpenCV hue (0-179) of each end of the band.
GREEN_HUE = (38, 90)
RED_HUES = ((0, 10), (165, 180))
#: Coloured, not grey or white (0-255). The green band can be dull (IMG_2139's read at
#: 40-60), the red must be stronger: the grey panel has a faint pink-violet tint.
MIN_SAT_GREEN, MIN_SAT_RED, MIN_VAL = 40, 60, 50
#: Each colour must cover at least this fraction of the ring.
MIN_FRAC = 0.01
#: A dial is resampled to this many px across before measuring.
SIZE = 200


def band_fractions(bgr: Bgr, circle: Circle) -> tuple[float, float]:
    """(green, red): the fraction of the ring that is each colour."""
    cx, cy, r = circle
    s = SIZE / (2 * r)
    matrix = np.array([[s, 0, SIZE / 2 - cx * s], [0, s, SIZE / 2 - cy * s]])
    dial = cv2.warpAffine(bgr, matrix, (SIZE, SIZE), flags=cv2.INTER_AREA,
                          borderMode=cv2.BORDER_CONSTANT, borderValue=(128, 128, 128))
    hsv = cv2.cvtColor(dial, cv2.COLOR_BGR2HSV)
    yy, xx = np.mgrid[0:SIZE, 0:SIZE]
    d = np.hypot(xx - SIZE / 2, yy - SIZE / 2) / (SIZE / 2)
    ring = (d >= RING[0]) & (d <= RING[1])
    h, sat, val = hsv[..., 0][ring], hsv[..., 1][ring], hsv[..., 2][ring]
    bright = val >= MIN_VAL
    green = bright & (sat >= MIN_SAT_GREEN) & (h >= GREEN_HUE[0]) & (h < GREEN_HUE[1])
    red_hue = np.any([(h >= lo) & (h < hi) for lo, hi in RED_HUES], axis=0)
    red = bright & (sat >= MIN_SAT_RED) & red_hue
    return float(green.mean()), float(red.mean())


def has_scale_band(bgr: Bgr, circle: Circle) -> bool:
    """`circle` shows a gauge's scale band: some green AND some red round its face."""
    green, red = band_fractions(bgr, circle)
    return green >= MIN_FRAC and red >= MIN_FRAC
