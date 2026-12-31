"""Turns PNG pictures of the game into files the Node tests can read, since Node cannot open a PNG.

    ../.venv/bin/python tests/save_picture.py picture.png [more.png ...]

Each one is saved in tests/pictures as name.dots.gz: the width and the height,
four bytes each, and then the red, green, blue and solidness of every dot.
"""

import gzip
import struct
import sys
from pathlib import Path

import cv2

PICTURES = Path(__file__).parent / "pictures"

PICTURES.mkdir(exist_ok=True)
for name in map(Path, sys.argv[1:]):
    dots = cv2.cvtColor(cv2.imread(str(name)), cv2.COLOR_BGR2RGBA)
    height, width = dots.shape[:2]
    saved = PICTURES / (name.stem + ".dots.gz")
    saved.write_bytes(gzip.compress(struct.pack("<II", width, height) + dots.tobytes(), mtime=0))
    print(saved, saved.stat().st_size, "bytes")
