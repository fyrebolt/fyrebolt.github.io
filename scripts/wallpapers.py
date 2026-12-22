#!/usr/bin/env python3
"""Draws the iPad's wallpapers.

    pip install numpy pillow                   and ffmpeg, with libaom in it
    python3 scripts/wallpapers.py              every one of them
    python3 scripts/wallpapers.py tide dusk    just those

Each is a handful of translucent sheets, one curling over the next. A sheet is a
wavy line and everything below it: brightest along the edge, where the light
catches it, fading into its own colour further down, with a soft shadow on
whatever is behind. All of the mixing is done in linear light, which is what
keeps the middle of a gradient from going grey.

To add one, give it a palette in WALLPAPERS and an entry in src/os/wallpapers.ts.
Four files come out per wallpaper, into src/os/wallpapers/:

    <id>.avif         the wallpaper
    <id>.webp         the same, for a browser that can't read that
    <id>-small.webp   the same thing, for choosing it by
    <id>-blur.webp    a kilobyte or so of colour, to show until it has loaded
                      and to dissolve into behind an open app
"""

import subprocess
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "src/os/wallpapers"

# An 11-inch iPad's proportions, near enough at its real resolution.
WIDTH, HEIGHT = 2048, 1412
OVERSAMPLE = 2


def sheets(palettes, shine=1.0):
    """Four sheets, back to front. Each palette runs from the edge of one inward."""
    a, b, c, d = palettes
    return [
        dict(angle=-16, at=-0.27, waves=[(0.10, 2.6, 0.4), (0.035, 5.1, 1.2)], depth=0.62,
             stops=[(0, a[0]), (0.36, a[1]), (1, a[2])], opacity=(0.86, 0.55),
             rim=0.16 * shine, rim_width=0.010, rim_phase=0.4, shadow=0.30, shadow_reach=0.11),
        dict(angle=-22, at=-0.05, waves=[(0.12, 2.3, 2.0), (0.03, 5.6, 0.2)], depth=0.60,
             stops=[(0, b[0]), (0.32, b[1]), (1, b[2])], opacity=(0.90, 0.60),
             rim=0.22 * shine, rim_width=0.009, rim_phase=1.6, shadow=0.32, shadow_reach=0.11),
        dict(angle=-14, at=0.16, waves=[(0.10, 2.8, 3.4), (0.03, 6.0, 1.0)], depth=0.55,
             stops=[(0, c[0]), (0.30, c[1]), (1, c[2])], opacity=(0.92, 0.74),
             rim=0.24 * shine, rim_width=0.008, rim_phase=2.8, shadow=0.32, shadow_reach=0.10),
        dict(angle=-24, at=0.38, waves=[(0.09, 2.5, 5.2), (0.03, 5.2, 2.4)], depth=0.50,
             stops=[(0, d[0]), (0.30, d[1]), (1, d[2])], opacity=(0.94, 0.84),
             rim=0.26 * shine, rim_width=0.008, rim_phase=4.2, shadow=0.30, shadow_reach=0.09),
    ]


# `sky` is what is behind all of the sheets, `glow` a light in its top corner.
WALLPAPERS = {
    "tide": dict(
        angle=70,
        sky=[(0, "#0b1657"), (0.40, "#1d48b4"), (0.75, "#2f86dc"), (1, "#63bdea")],
        glow=(0.55, "#5b6cf5", 0.42),
        sheets=sheets([
            ("#4f95f5", "#2352c6", "#101f74"),
            ("#5fbdf4", "#2779dc", "#1a2f9c"),
            ("#74d0f6", "#2f97e2", "#2344bd"),
            ("#8adff8", "#3fa9e8", "#2359cf"),
        ]),
    ),
    "dusk": dict(
        angle=62,
        sky=[(0, "#1a0f4a"), (0.38, "#5a2ba6"), (0.72, "#c24a80"), (1, "#f59a6c")],
        glow=(0.60, "#7a4bff", 0.30),
        sheets=sheets([
            ("#8d60f0", "#532cae", "#22125e"),
            ("#d873c4", "#9636b4", "#40208a"),
            ("#f08d9a", "#d44c84", "#6f289c"),
            ("#fdb48a", "#ec7466", "#b93c86"),
        ]),
    ),
    "meadow": dict(
        angle=66,
        sky=[(0, "#07303a"), (0.42, "#0f6a63"), (0.76, "#3a9f6c"), (1, "#a5cf72")],
        glow=(0.55, "#1a8f9a", 0.30),
        sheets=sheets([
            ("#3fae9f", "#11706e", "#063540"),
            ("#5fc49a", "#1f8a74", "#0a4a52"),
            ("#93d58c", "#3a9f70", "#10635f"),
            ("#cfe48c", "#6cb566", "#1c7a62"),
        ]),
    ),
    "slate": dict(
        angle=66,
        sky=[(0, "#14161c"), (0.45, "#2b3039"), (1, "#5a6472")],
        glow=(0.55, "#4a5566", 0.25),
        sheets=sheets([
            ("#5d6674", "#333a46", "#191c23"),
            ("#717c8c", "#3e4654", "#1d2129"),
            ("#8591a2", "#49525f", "#22262f"),
            ("#98a4b5", "#566070", "#282d37"),
        ], shine=0.8),
    ),
}


def linear(color):
    rgb = np.array([int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)


def encoded(light):
    light = np.clip(light, 0, 1)
    return np.where(light <= 0.0031308, light * 12.92, 1.055 * light ** (1 / 2.4) - 0.055)


def smooth(lo, hi, x):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def gradient(stops, t):
    t = np.clip(t, 0, 1)[..., None]
    out = np.broadcast_to(linear(stops[0][1]), t.shape[:-1] + (3,)).copy()
    for (at, color), (until, following) in zip(stops, stops[1:]):
        k = smooth(at, until, t)
        out = np.where(t >= at, linear(color) * (1 - k) + linear(following) * k, out)
    return out


def draw(spec):
    w, h = WIDTH * OVERSAMPLE, HEIGHT * OVERSAMPLE
    y, x = np.mgrid[0:h, 0:w].astype(np.float64)
    # The origin in the middle, and one unit the height of the picture.
    x = (x + 0.5) / w * 1.451 - 0.7255
    y = (y + 0.5) / h - 0.5

    a = np.deg2rad(spec["angle"])
    light = gradient(spec["sky"], (x * np.cos(a) + y * np.sin(a)) * 0.62 + 0.5)
    across, color, strength = spec["glow"]
    down = -0.45 if across == 0.60 else -0.42
    away = np.hypot((x - across) / 0.5, (y - down) / 0.4)
    light += linear(color) * np.exp(-away ** 2)[..., None] * strength

    for s in spec["sheets"]:
        a = np.deg2rad(s["angle"])
        u = x * np.cos(a) + y * np.sin(a)
        v = -x * np.sin(a) + y * np.cos(a)
        edge = s["at"] + sum(size * np.sin(rate * u + phase) for size, rate, phase in s["waves"])
        slope = sum(size * rate * np.cos(rate * u + phase) for size, rate, phase in s["waves"])
        # How far past the edge each point is, measured square to it.
        d = (v - edge) / np.sqrt(1 + slope ** 2)

        shade = np.exp(-np.maximum(-d, 0) / s["shadow_reach"]) * s["shadow"]
        light = np.where((d < 0)[..., None], light * (1 - shade)[..., None], light)

        inward = smooth(0, s["depth"], d)
        near, far = s["opacity"]
        alpha = smooth(-0.0006, 0.0009, d) * (near * (1 - inward) + far * inward)
        body = gradient(s["stops"], d / s["depth"])
        light = light * (1 - alpha[..., None]) + body * alpha[..., None]

        # The light along the edge comes and goes, as it would on something curved.
        lit = 0.35 + 0.65 * np.clip(0.5 + 0.5 * np.sin(2.6 * u + s["rim_phase"]), 0, 1)
        rim = np.exp(-((np.maximum(d, 0) / s["rim_width"]) ** 1.1)) * smooth(-0.0006, 0.0006, d)
        light = light + (rim * s["rim"] * lit)[..., None]

    light = light.reshape(HEIGHT, OVERSAMPLE, WIDTH, OVERSAMPLE, 3).mean((1, 3))
    return np.clip(encoded(light), 0, 1)


def save_smooth(picture, path):
    """Saves it with ten bits to a colour.

    Eight are enough to look at but not to compress. A long gradient then comes out
    in tiles, each a shade away from the next.
    """
    pixels = np.round(picture * 65535).astype(">u2").tobytes()
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y",
         "-f", "rawvideo", "-pix_fmt", "rgb48be", "-s", f"{WIDTH}x{HEIGHT}", "-i", "-",
         "-vf", "scale=out_color_matrix=bt709:out_range=pc:flags=accurate_rnd,format=yuv420p10le",
         "-color_range", "pc", "-colorspace", "bt709",
         "-color_primaries", "bt709", "-color_trc", "iec61966-2-1",
         "-c:v", "libaom-av1", "-still-picture", "1", "-crf", "12", "-cpu-used", "2",
         str(path)],
        input=pixels, check=True,
    )  # fmt: skip


def make(name):
    drawn = draw(WALLPAPERS[name])
    save_smooth(drawn, OUT / f"{name}.avif")

    # A breath of noise, or the gradients band.
    noise = (np.random.default_rng(3).random(drawn.shape) - 0.5) / 255 * 1.6
    picture = Image.fromarray((np.clip(drawn + noise, 0, 1) * 255 + 0.5).astype(np.uint8))
    picture.save(OUT / f"{name}.webp", quality=84, method=6)
    picture.resize((480, 331), Image.LANCZOS).save(OUT / f"{name}-small.webp", quality=82, method=6)

    # Lossless: stretched over a whole display, the marks of compression would show.
    tiny = picture.resize((192, 132), Image.LANCZOS).filter(ImageFilter.GaussianBlur(9))
    tiny.resize((48, 33), Image.BOX).save(OUT / f"{name}-blur.webp", lossless=True, quality=100, method=6)
    return name


if __name__ == "__main__":
    chosen = sys.argv[1:] or list(WALLPAPERS)
    unknown = [n for n in chosen if n not in WALLPAPERS]
    if unknown:
        sys.exit(f"No such wallpaper: {', '.join(unknown)}. There is {', '.join(WALLPAPERS)}.")
    # Each one is a couple of gigabytes of floating point while it is being drawn.
    with Pool(min(2, len(chosen))) as pool:
        for name in pool.imap_unordered(make, chosen):
            print(f"  {name}")
