# This file was modified on 12/02/2026 with the assistance of Claude Code in VS Code
# (Claude Opus 5.5, Anthropic, 2026). New: the gauge text an operator sees is plain words —
# no class names, errnos, temporary paths, raw numbers or blanks (redesign v3 page 8).

"""The words a gauge photo's failure or unreadable dial is shown in.

Every string here reaches the desktop app's photo rows (GaugePhotos.tsx) through
gauge_images.error / system_error or the worker's failure. The detail an
engineer needs (the class, the errno, the needle's raw angle) goes to the log
and raw_kpa instead.
"""

from __future__ import annotations

import errno

import pytest

from dronedeck.cli import _photo_failure
from dronedeck.pipeline.gauge.photo import UnreadableImage, operator_reason


@pytest.mark.parametrize(("reader", "shown"), [
    ("dial not found", "no dial was found in the photo"),
    ("needle not found", "no needle was found on the dial"),
    ("needle out of range (612)", "the needle points outside the dial's scale"),
    ("   ", "the dial could not be read"),
    (None, None),
])
def test_a_readers_reason_is_shown_in_plain_words(reader, shown):
    assert operator_reason(reader) == shown


def test_a_disk_error_is_its_description_without_errno_or_path():
    e = OSError(errno.ENOSPC, "No space left on device",
                "/var/folders/x7/dronedeck-gauge-abc/photo")
    text = _photo_failure(e)
    assert text == "the photo could not be opened: no space left on device"
    assert "Errno" not in text and "/" not in text


def test_a_disk_error_with_no_description_still_says_something():
    assert _photo_failure(OSError()) == "the photo could not be opened"


def test_an_unreadable_image_keeps_its_words_and_is_never_blank():
    assert _photo_failure(UnreadableImage("the file is not a photo DroneDeck can open")) \
        == "the file is not a photo DroneDeck can open"
    assert _photo_failure(UnreadableImage("")) == "the photo could not be read"
