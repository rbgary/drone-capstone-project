# This file was modified on 12/05/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). Tests that one light is enough, that a pair one above
# the other is read, and that a thin oval dome (seen from afar) is read.

# This file was modified on 12/04/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). Tests for the green/red lights and the scale-band check,
# on drawn pictures.

# This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). Tests that a photo of one gauge alone is read fast,
# and that the status dial is never read as the pressure gauge.

# This file was modified on 12/01/2026 with the assistance of Claude Code in VS Code
# (Claude Sonnet 5.5, Anthropic, 2026). Tests for the indicator-light reading.

"""The gauge pipeline (pipeline/gauge): photo bytes → pressure and system status
readings, on one picture.

There are no real gauge photos in the repo, so these draw a pressure gauge: a bright dial in
a dark bezel, a thick arrow-shaped needle pivoting on a hub below the centre,
pointing where a given pressure would put it. The reader must give that
pressure back, from a colour photo and from a greyscale sensor frame with the
viewer's crosshair across the middle.

The real photos are the lab's check: `dronedeck gauge <folder> --out <dir>`.
"""

from __future__ import annotations

import io
import math
import subprocess
import sys

import cv2
import numpy as np
import pytest
from PIL import Image

from dronedeck.pipeline.gauge import (
    UnreadableImage,
    annotate,
    band,
    color,
    lights,
    read_photo,
    status,
    status_color,
)
from dronedeck.pipeline.gauge.dial import Reading
from dronedeck.pipeline.gauge.photo import is_sensor_frame, load_bgr
from dronedeck.pipeline.gauge.reticle import remove_reticle
from dronedeck.pipeline.gauge.status import StatusReading
from tests.pipeline.test_conformance import FORBIDDEN


def scale_band(img: np.ndarray, cx: int, cy: int, r: int) -> None:
    """The printed scale band: green at the low end, red at the high end (band.py)."""
    for start, end, colour in ((160, 220, (60, 160, 40)), (320, 380, (40, 40, 200))):
        cv2.ellipse(img, (cx, cy), (int(0.9 * r), int(0.9 * r)), 0, start, end, colour,
                    max(2, int(0.07 * r)))


def draw_gauge(kpa: float, *, sensor: bool = False) -> np.ndarray:
    """A BGR picture of a gauge reading `kpa` (0-600 over a 240 degree sweep)."""
    w, h, r = (828, 621, 150) if sensor else (1000, 800, 200)
    img = np.full((h, w, 3), (150, 140, 130), np.uint8)
    cx, cy = w // 2 - 60, h // 2 - 20
    cv2.circle(img, (cx, cy), int(r * 1.25), (25, 25, 25), -1)        # bezel
    cv2.circle(img, (cx, cy), r, (235, 235, 235), -1)                 # face
    scale_band(img, cx, cy, r)
    theta = math.radians(kpa / 600 * 240 - 120)
    hub = np.array([cx, cy + 0.27 * r])
    on_ticks = np.array([cx + 0.85 * r * math.sin(theta), cy - 0.85 * r * math.cos(theta)])
    along = (on_ticks - hub) / np.linalg.norm(on_ticks - hub)
    across = np.array([-along[1], along[0]])
    tip = hub + along * 0.75 * np.linalg.norm(on_ticks - hub)
    base = tip - along * 0.28 * r
    stem, head = 0.07 * r, 0.14 * r
    arrow = np.array([hub + across * stem, base + across * stem, base + across * head, tip,
                      base - across * head, base - across * stem, hub - across * stem], np.int32)
    cv2.fillPoly(img, [arrow], (30, 30, 30))
    cv2.circle(img, (int(hub[0]), int(hub[1])), int(0.05 * r), (220, 220, 220), -1)   # the rivet
    if sensor:
        img = cv2.cvtColor(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), cv2.COLOR_GRAY2BGR)
        mid = (w // 2, h // 2)
        cv2.line(img, (mid[0] - 40, mid[1]), (mid[0] + 40, mid[1]), (0, 0, 0), 3)
        cv2.line(img, (mid[0], mid[1] - 40), (mid[0], mid[1] + 40), (0, 0, 0), 3)
    return img


def encode(img: np.ndarray, ext: str = ".png") -> bytes:
    ok, buf = cv2.imencode(ext, img)
    assert ok
    return buf.tobytes()


@pytest.mark.parametrize("kpa,state", [(150, "ok"), (300, "warning"), (450, "danger")])
def test_a_colour_photo_reads_back_its_pressure(kpa, state):
    result = read_photo(encode(draw_gauge(kpa)), "photo")
    assert result.reader == "color"
    assert result.kpa is not None and result.kpa == pytest.approx(kpa, abs=5)
    assert result.state == state


@pytest.mark.parametrize("kpa,state", [(150, "ok"), (300, "warning"), (450, "danger")])
def test_a_sensor_frame_is_read_with_its_crosshair_removed(kpa, state):
    result = read_photo(encode(draw_gauge(kpa, sensor=True)), "frame")
    assert result.kpa is not None and result.kpa == pytest.approx(kpa, abs=5)
    assert result.state == state


def test_a_jpeg_is_decoded_and_read():
    # Only the decoding is under test: the drawn dial's flat bezel makes the circle
    # search sensitive to JPEG noise, which a real gauge's photo is not.
    ok, buf = cv2.imencode(".jpg", draw_gauge(450), [cv2.IMWRITE_JPEG_QUALITY, 95])
    assert ok
    result = read_photo(buf.tobytes(), "photo")
    assert result.kpa == pytest.approx(450, abs=8)


def test_the_annotated_picture_is_one_png():
    result = read_photo(encode(draw_gauge(450)), "photo 7")
    picture = cv2.imdecode(np.frombuffer(result.annotated_png, np.uint8), cv2.IMREAD_COLOR)
    assert max(picture.shape[:2]) == annotate.LONG_SIDE_PX
    assert result.annotated_png.startswith(b"\x89PNG")


def test_the_row_is_what_gauge_images_stores():
    row = read_photo(encode(draw_gauge(450)), "photo").to_row()
    assert set(row) == {"kpa", "raw_kpa", "state", "error", "reader", "dial_diameter_px",
                        "system_value", "system_raw_value", "system_state", "system_error",
                        "system_reader", "system_dial_diameter_px",
                        "width_px", "height_px", "detail"}
    assert row["state"] == "danger" and row["error"] is None
    assert (row["width_px"], row["height_px"]) == (1000, 800)
    assert row["dial_diameter_px"] == pytest.approx(400, abs=20)
    assert set(row["detail"]) == {"pressure", "system", "lights"}
    assert set(row["detail"]["pressure"]) == {"circle", "tip", "tail"}


def test_a_photo_with_no_gauge_is_a_result_not_an_error():
    blank = np.full((600, 800, 3), (120, 90, 60), np.uint8)
    result = read_photo(encode(blank), "wall")
    assert result.kpa is None and result.state == "unreadable"
    assert result.pressure.error == "dial not found"
    assert result.to_row()["kpa"] is None and result.to_row()["system_value"] is None
    assert result.system.state == "unreadable"
    assert result.annotated_png                       # the user still sees the photo


def test_bytes_that_are_not_an_image_raise():
    with pytest.raises(UnreadableImage):
        read_photo(b"this is not a picture", "x")


def test_exif_rotation_is_applied():
    upright = draw_gauge(300)
    buf = io.BytesIO()
    exif = Image.Exif()
    exif[0x0112] = 6                                   # "rotate 90 degrees clockwise to view"
    Image.fromarray(cv2.cvtColor(cv2.rotate(upright, cv2.ROTATE_90_COUNTERCLOCKWISE),
                                 cv2.COLOR_BGR2RGB)).save(buf, "JPEG", exif=exif)
    assert load_bgr(buf.getvalue()).shape == upright.shape


def test_only_small_grey_frames_are_sensor_frames():
    assert is_sensor_frame(draw_gauge(300, sensor=True))
    assert not is_sensor_frame(draw_gauge(300))                      # colour
    big = np.full((2000, 2400, 3), 128, np.uint8)
    assert not is_sensor_frame(big)                                  # grey, but a full photo


@pytest.mark.parametrize("kpa,state,label", [
    (0, "ok", "ok"), (199, "ok", "ok"), (200, "ok", "ok"), (201, "warning", "WARNING"),
    (399, "warning", "WARNING"), (400, "danger", "DANGER"), (600, "danger", "DANGER"),
])
def test_the_bands(kpa, state, label):
    reading = Reading(float(kpa))
    assert (reading.state, reading.label) == (state, label)


def test_no_reading_has_no_band():
    reading = Reading(None, "dial not found")
    assert (reading.state, reading.faulty, reading.warning) == ("unreadable", None, None)
    assert reading.label == "ERROR: dial not found"


def test_remove_reticle_leaves_a_clean_frame_alone():
    flat = np.full((621, 828), 100, np.uint8)
    assert np.array_equal(remove_reticle(flat), flat)


def test_the_gauge_pipeline_imports_nothing_from_the_flight_code():
    code = ("import sys, dronedeck.pipeline.gauge; "
            "print('\\n'.join(m for m in sys.modules if m.startswith('dronedeck')))")
    out = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True,
                         check=True)
    assert not [m for m in out.stdout.split() if m.startswith(FORBIDDEN)]


# ── the system status gauge, and the one picture ────────────────────────────

def circle_reading(value, cx=300.0, cy=300.0, r=120.0):
    return StatusReading(value, None, value, (cx, cy, r), (cx + 30, cy - 80), (cx, cy + 20))


@pytest.mark.parametrize("value,state,label", [
    (0, "ok", "ok"), (30, "ok", "ok"), (31, "warning", "WARNING"),
    (69, "warning", "WARNING"), (70, "danger", "DANGER"), (100, "danger", "DANGER"),
])
def test_the_system_status_bands(value, state, label):
    reading = StatusReading(float(value))
    assert (reading.state, reading.label) == (state, label)


def test_a_system_needle_off_its_scale_is_unreadable_but_remembered():
    reading = status.status_reading((100.0, 100.0, 50.0), (100.0, 160.0), (100.0, 100.0))
    assert reading.value is None and reading.raw is not None and reading.off_scale
    assert reading.state == "unreadable" and "out of range" in (reading.error or "")


def test_both_readings_land_in_the_top_right_of_one_picture(monkeypatch):
    """A danger pressure (red) and a warning system status (yellow), stacked top right."""
    monkeypatch.setattr(status, "read_gauge", lambda gray: circle_reading(50.0))
    monkeypatch.setattr(status_color, "read_gauge_color", lambda bgr: circle_reading(50.0))
    monkeypatch.setattr(band, "has_scale_band", lambda bgr, circle: True)   # a made-up dial
    result = read_photo(encode(draw_gauge(450)), "both")
    assert result.state == "danger" and result.system.state == "warning"
    picture = cv2.imdecode(np.frombuffer(result.annotated_png, np.uint8), cv2.IMREAD_COLOR)
    w = picture.shape[1]
    corner = picture[:110, w - 420:]
    red_rows = np.nonzero(np.all(corner == annotate.RED, axis=-1))[0]
    yellow_rows = np.nonzero(np.all(corner == annotate.YELLOW, axis=-1))[0]
    assert len(red_rows) > 50 and len(yellow_rows) > 50   # a line of each, in its verdict's colour
    assert red_rows.mean() < yellow_rows.mean()           # pressure above system status


def test_the_crop_holds_both_dials():
    pressure = Reading(450.0, None, 450.0, (500.0, 300.0, 100.0), (520.0, 230.0), (500.0, 320.0))
    system = circle_reading(15.0, cx=500.0, cy=600.0, r=85.0)
    x0, y0, x1, y1 = annotate._crop_box((1000, 1000), [pressure, system])
    assert x0 < 500 - 100 and x1 > 500 + 100
    assert y0 < 300 - 100 and y1 > 600 + 85


def test_no_dial_found_still_gives_a_picture_with_both_verdicts():
    blank = np.full((600, 800, 3), (120, 90, 60), np.uint8)
    picture = cv2.imdecode(np.frombuffer(read_photo(encode(blank), "wall").annotated_png,
                                         np.uint8), cv2.IMREAD_COLOR)
    assert picture.shape[0] == picture.shape[1] == annotate.LONG_SIDE_PX   # the middle square


# ── the two indicator lights ────────────────────────────────────────────────

Glow = str | None          # "green", "red", or None: a plain white dome (the old lights)

GLOW_BGR = {"green": (70, 220, 60), "red": (50, 40, 225)}


def photo_with_lights(left: Glow, right: Glow, *, width: int = 828,
                      size: float = 1.0) -> np.ndarray:
    """A grey machine with the two domes along its top, scaled to `width`. A glowing dome
    is its colour with a blown-out white middle and a soft halo, as a phone sees an LED;
    None is an unlit white dome. `size` scales the domes (a close-up)."""
    img = np.full((621, 828, 3), (90, 100, 95), np.uint8)
    ax, ay = int(36 * size), int(28 * size)
    domes = ((414 - int(110 * size), left), (414 + int(110 * size), right))
    for cx, glow in domes:                                  # halos first, blurred once...
        if glow:
            cv2.ellipse(img, (cx, 140), (int(ax * 1.5), int(ay * 1.5)), 0, 0, 360,
                        GLOW_BGR[glow], -1)
    img = cv2.GaussianBlur(img, (0, 0), 6)
    for cx, glow in domes:                                  # ...then the domes, sharp
        cv2.ellipse(img, (cx, 140), (ax, ay), 0, 0, 360,
                    GLOW_BGR[glow] if glow else (225, 225, 225), -1)
        if glow:
            cv2.ellipse(img, (cx, 140), (ax // 3, ay // 3), 0, 0, 360, (255, 255, 255), -1)
    return cv2.resize(img, (width, round(621 * width / 828)), interpolation=cv2.INTER_AREA)


@pytest.mark.parametrize("left,right,state", [
    ("green", "green", "green"), ("red", "red", "red"), ("green", "red", "mixed")])
def test_green_and_red_lights_are_told_apart(left, right, state):
    reading = lights.read_lights(photo_with_lights(left, right))
    assert reading.found and reading.state == state
    assert reading.left.color == left and reading.right.color == right
    assert reading.left.on is (left == "green")          # health.py: False is the fault


@pytest.mark.parametrize("size", [0.6, 1.0, 1.8])
def test_lights_are_read_far_away_and_close_up(size):
    assert lights.read_lights(photo_with_lights("red", "red", size=size)).state == "red"


def test_the_labels_say_ok_and_danger():
    assert lights.read_lights(photo_with_lights("green", "green")).label == "green - OK"
    assert lights.read_lights(photo_with_lights("red", "red")).label == "red - DANGER"
    assert lights.read_lights(photo_with_lights("green", "red")).label == "one green, one red"


def test_a_photo_without_lights_says_so_and_is_not_an_error():
    reading = lights.read_lights(np.full((621, 828, 3), (90, 100, 95), np.uint8))
    assert not reading.found and reading.state == "not_visible"
    assert reading.error == lights.NOT_VISIBLE and reading.label == "not visible"
    assert reading.boxes == []


def test_plain_white_domes_are_not_read_as_glowing():
    assert lights.read_lights(photo_with_lights(None, None)).state == "not_visible"


def one_dome(glow: str, *, axes: tuple[int, int] = (36, 28),
             centres: tuple[tuple[int, int], ...] = ((414, 140),)) -> np.ndarray:
    """A grey machine with glowing domes at `centres`, drawn as photo_with_lights does."""
    img = np.full((621, 828, 3), (90, 100, 95), np.uint8)
    ax, ay = axes
    for c in centres:
        cv2.ellipse(img, c, (int(ax * 1.5), int(ay * 1.5)), 0, 0, 360, GLOW_BGR[glow], -1)
    img = cv2.GaussianBlur(img, (0, 0), 6)
    for c in centres:
        cv2.ellipse(img, c, (ax, ay), 0, 0, 360, GLOW_BGR[glow], -1)
        cv2.ellipse(img, c, (ax // 3, ay // 3), 0, 0, 360, (255, 255, 255), -1)
    return img


@pytest.mark.parametrize("glow", ["green", "red"])
def test_one_light_alone_is_read_by_its_colour(glow):
    """Photographed along the box, one dome hides the other (IMG_2172, 2174, 2182, 2184):
    the two always match, so the one seen stands for both."""
    reading = lights.read_lights(one_dome(glow))
    assert reading.found and reading.single and reading.state == glow
    assert reading.left.on is reading.right.on is (glow == "green")   # health.py reads both
    assert len(reading.boxes) == 1                                     # boxed once, not twice
    assert reading.to_detail()["state"] == glow


def test_two_lights_one_above_the_other_are_a_pair():
    """The box photographed from its side (IMG_2173, 2183, 2186)."""
    reading = lights.read_lights(one_dome("red", centres=((414, 120), (414, 260))))
    assert reading.found and not reading.single and reading.state == "red"
    assert len(reading.boxes) == 2 and reading.left.box != reading.right.box


def test_a_thin_oval_dome_seen_from_afar_is_read():
    """The whole machine from the front: a dome's top is ~5 times as wide as tall."""
    reading = lights.read_lights(one_dome("green", axes=(45, 9),
                                          centres=((300, 120), (530, 120))))
    assert reading.state == "green" and not reading.single


def test_the_dull_green_push_button_alone_is_not_the_lights():
    """The real button measured saturation ~75, brightness ~94: under MIN_SAT / MIN_VAL."""
    hsv = np.uint8([[[60, 75, 94]]])
    button = tuple(int(v) for v in cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)[0, 0])
    img = np.full((621, 828, 3), (90, 100, 95), np.uint8)
    cv2.circle(img, (400, 150), 30, button, -1)
    assert lights.read_lights(img).found is False


def test_a_gauges_scale_band_is_not_read_as_lights():
    assert lights.read_lights(draw_gauge(300)).found is False


def test_a_big_photo_is_read_at_the_working_size_and_boxes_come_back_in_its_pixels():
    small = lights.read_lights(photo_with_lights("green", "green"))
    big = lights.read_lights(photo_with_lights("green", "green", width=2484))
    assert big.state == "green"
    k = 2484 / 828
    assert big.left.box[0] == pytest.approx(small.left.box[0] * k, abs=14)
    assert big.left.box[2] == pytest.approx(small.left.box[2] * k, abs=14)


def test_nothing_below_the_top_of_the_gauges_is_read_as_a_light():
    """Glare lower down can match a pair of domes; the lights sit above the gauges."""
    photo = photo_with_lights("green", "green")
    assert lights.read_lights(photo, above=100).found is False       # the domes are at y=140
    assert lights.read_lights(photo, above=300).found is True


def test_domes_low_in_the_frame_are_not_the_lights():
    photo = np.roll(photo_with_lights("green", "green"), 400, axis=0)  # domes at y=540 of 621
    assert lights.read_lights(photo).found is False


def test_the_row_keeps_the_lights_in_detail():
    result = read_photo(encode(photo_with_lights("red", "red")), "lights")
    detail = result.to_row()["detail"]["lights"]
    assert detail["state"] == "red"
    assert detail["left"]["color"] == "red" and detail["left"]["on"] is False
    blank = read_photo(encode(draw_gauge(450)), "gauge only").to_row()["detail"]["lights"]
    assert blank == {"state": "not_visible", "left": None, "right": None}


def test_a_lights_photo_has_no_made_up_gauge_reading():
    """The domes are round: without the scale-band check they were read as dials."""
    result = read_photo(encode(photo_with_lights("green", "green", size=1.8)), "lights")
    assert result.pressure.circle is None and result.system.circle is None
    assert result.lights.state == "green"


def test_a_real_gauge_shows_its_scale_band_and_a_dome_does_not():
    gauge = draw_gauge(300)
    assert band.has_scale_band(gauge, (440.0, 380.0, 200.0))
    dome = photo_with_lights("green", "green", size=1.8)
    assert not band.has_scale_band(dome, (414 - 198.0, 140.0, 60.0))


@pytest.mark.parametrize("glow,colour", [("green", "GREEN"), ("red", "RED")])
def test_the_lights_line_on_the_picture_takes_the_lights_colour(glow, colour):
    result = read_photo(encode(photo_with_lights(glow, glow)), "lights")
    picture = cv2.imdecode(np.frombuffer(result.annotated_png, np.uint8), cv2.IMREAD_COLOR)
    corner = picture[:140, picture.shape[1] - 520:]
    assert np.all(corner == getattr(annotate, colour), axis=-1).sum() > 50


def test_no_lights_in_the_photo_still_gets_a_grey_lights_line():
    result = read_photo(encode(draw_gauge(450)), "gauge only")
    assert result.lights.state == "not_visible"
    picture = cv2.imdecode(np.frombuffer(result.annotated_png, np.uint8), cv2.IMREAD_COLOR)
    corner = picture[:140, picture.shape[1] - 520:]
    assert np.all(corner == annotate.GREY, axis=-1).sum() > 50


# ── one gauge alone in the photo (2026-12-02) ─────────────────────────────────

def draw_status_gauge(value: float, *, scale: float = 1.0) -> np.ndarray:
    """A BGR picture of the system status gauge alone: a dial in a dark bezel with its
    bottom cut off by the grey panel, its needle at `value` (0-100 over 180 degrees)."""
    w, h, r = 1000, 800, 200
    img = np.full((h, w, 3), (150, 140, 130), np.uint8)
    cx, cy = w // 2, h // 2
    cv2.circle(img, (cx, cy), int(r * 1.25), (25, 25, 25), -1)        # bezel
    cv2.circle(img, (cx, cy), r, (235, 235, 235), -1)                 # face
    scale_band(img, cx, cy, r)
    theta = math.radians(value / 100 * 180 - 90)
    hub = np.array([cx, cy + 0.18 * r])
    tip = hub + 0.7 * r * np.array([math.sin(theta), -math.cos(theta)])
    cv2.line(img, (int(hub[0]), int(hub[1])), (int(tip[0]), int(tip[1])), (30, 30, 30),
             int(0.12 * r))
    # the cut-off bottom: a lighter panel, so the bottom's bezel contrast is 11-13, as on
    # the real status dial (11-16 in IMG_1743 and IMG_1748; the pressure dial's is 85)
    img[int(cy + 0.55 * r):, :] = (185, 185, 185)
    if scale != 1.0:
        img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_LINEAR)
    return img


def test_the_status_dial_alone_is_not_read_as_the_pressure_gauge():
    """2026-12-02: a photo of the status gauge alone read "223 kPa" (status 37) and
    "577 kPa" (status 96) — the pressure reader took the status dial for its own."""
    img = draw_status_gauge(40)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    found = color.valid_circles(gray, True)
    assert found and all(status.is_status_dial(gray, c) for c in found)   # it IS a candidate
    reading = color.read_gauge_color(img)
    assert reading.kpa is None and reading.error == "dial not found"


def test_a_pressure_dial_is_not_status_shaped():
    gray = cv2.cvtColor(draw_gauge(450), cv2.COLOR_BGR2GRAY)
    found = color.valid_circles(gray, True)
    assert found and not any(status.is_status_dial(gray, c) for c in found)


def counted(monkeypatch, module, name):
    calls = []
    real = getattr(module, name)

    def wrapper(*args, **kwargs):
        calls.append(args[0].shape)
        return real(*args, **kwargs)
    monkeypatch.setattr(module, name, wrapper)
    return calls


def test_a_big_pressure_dial_alone_stops_the_status_search_at_the_first_scale(monkeypatch):
    """2026-12-02: a phone photo of the pressure gauge alone searched every scale, twice, for
    a status dial — ~3 minutes, past the worker's 120 s, so the photo failed. A dial that big
    would show the status dial at the first scale if it were in the photo."""
    calls = counted(monkeypatch, status_color, "valid_circles")
    reading = status_color.read_gauge_color(cv2.resize(draw_gauge(450), None, fx=3, fy=3))
    assert reading.value is None and reading.error == "dial not found"
    assert len(calls) == 1 and max(calls[0]) == color.SEARCH_SCALES[0]


def test_a_big_status_dial_alone_stops_the_pressure_search_at_the_first_scale(monkeypatch):
    calls = counted(monkeypatch, color, "valid_circles")
    reading = color.read_gauge_color(draw_status_gauge(40, scale=3))
    assert reading.kpa is None and reading.error == "dial not found"
    assert len(calls) == 1 and max(calls[0]) == color.SEARCH_SCALES[0]


def test_a_big_pressure_dial_is_still_read_at_the_first_scale():
    reading = color.read_gauge_color(cv2.resize(draw_gauge(450), None, fx=3, fy=3))
    assert reading.kpa is not None and abs(reading.kpa - 450) < 15
