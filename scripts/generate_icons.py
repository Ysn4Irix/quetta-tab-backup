#!/usr/bin/env python3
"""Generate deterministic RGBA PNG icons for extension/icons/ without external deps."""
from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "extension" / "icons"
SIZES = (16, 32, 48, 128)

TEAL = (15, 118, 110, 255)      # #0F766E
WHITE = (248, 250, 252, 255)    # #F8FAFC
MINT = (204, 251, 241, 255)     # #CCFBF1
TRANSPARENT = (0, 0, 0, 0)


def in_rounded_rect(x: float, y: float, rx0: float, ry0: float, w: float, h: float, r: float) -> bool:
    cx = min(max(x, rx0 + r), rx0 + w - r)
    cy = min(max(y, ry0 + r), ry0 + h - r)
    dx = x - cx
    dy = y - cy
    return dx * dx + dy * dy <= r * r


def dist_segment(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    denom = vx * vx + vy * vy
    t = 0.0 if denom == 0 else max(0.0, min(1.0, (wx * vx + wy * vy) / denom))
    dx = px - (ax + t * vx)
    dy = py - (ay + t * vy)
    return math.hypot(dx, dy)


def sample_icon(u: float, v: float) -> tuple[int, int, int, int]:
    """Evaluate Icon B at normalized 128x128 coordinates (u, v)."""
    if not in_rounded_rect(u, v, 0.0, 0.0, 128.0, 128.0, 28.0):
        return TRANSPARENT
    if in_rounded_rect(u, v, 24.0, 28.0, 80.0, 20.0, 8.0):
        return WHITE
    if in_rounded_rect(u, v, 28.0, 54.0, 72.0, 46.0, 10.0):
        r = 3.75
        if (
            dist_segment(u, v, 64.0, 62.0, 64.0, 87.0) <= r
            or dist_segment(u, v, 52.0, 77.0, 64.0, 89.0) <= r
            or dist_segment(u, v, 76.0, 77.0, 64.0, 89.0) <= r
        ):
            return TEAL
        return MINT
    return TEAL


def blend(samples: list[tuple[int, int, int, int]]) -> tuple[int, int, int, int]:
    n = len(samples)
    total_a = sum(c[3] for c in samples)
    if total_a == 0:
        return TRANSPARENT
    r = round(sum(c[0] * c[3] for c in samples) / total_a)
    g = round(sum(c[1] * c[3] for c in samples) / total_a)
    b = round(sum(c[2] * c[3] for c in samples) / total_a)
    a = round(total_a / n)
    return (r, g, b, a)


def encode_png(width: int, height: int, rows: list[bytes]) -> bytes:
    def chunk(tag: bytes, payload: bytes) -> bytes:
        crc = zlib.crc32(tag + payload) & 0xFFFFFFFF
        return struct.pack(">I", len(payload)) + tag + payload + struct.pack(">I", crc)

    raw = b"".join(b"\x00" + row for row in rows)
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(raw, level=9))
        + chunk(b"IEND", b"")
    )


def render_png(size: int, sub: int = 4) -> bytes:
    scale = 128.0 / size
    rows: list[bytes] = []
    for y in range(size):
        row = bytearray()
        for x in range(size):
            samples = []
            for sy in range(sub):
                for sx in range(sub):
                    u = (x + (sx + 0.5) / sub) * scale
                    v = (y + (sy + 0.5) / sub) * scale
                    samples.append(sample_icon(u, v))
            row.extend(blend(samples))
        rows.append(bytes(row))
    return encode_png(size, size, rows)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for size in SIZES:
        target = OUT_DIR / f"icon-{size}.png"
        target.write_bytes(render_png(size))
        print(f"Generated {target} ({size}x{size})")


if __name__ == "__main__":
    main()
