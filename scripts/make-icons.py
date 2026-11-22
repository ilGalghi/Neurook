#!/usr/bin/env python3
"""
Generates every app icon from one Material Symbol, IconKitchen-style
(full-bleed solid background + filled Material Symbol), so the whole set stays consistent.

Outputs:
  assets/icon-foreground.png, icon-background.png, icon-monochrome.png  (adaptive layers, 1024px = 108dp)
  assets/logo.png, assets/play-store-512.png, assets/splash.png, assets/splash-dark.png
  public/logo/web/*  (favicon.ico, icon-192/512, maskable, apple-touch-icon)

Then, for Android: `python3 scripts/android-icons.py` (see docs/ANDROID.md).
Usage: python3 scripts/make-icons.py      Requires Pillow and node_modules (@material-symbols/svg-400).
"""
import re
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SYMBOL = ROOT / "node_modules/@material-symbols/svg-400/rounded/chess_rook-fill.svg"
BACKGROUND = "#4A2A9E"   # deep violet
FOREGROUND = "#ECE7D6"   # cream
SPLASH_LIGHT, SPLASH_DARK = "#FFFFFF", "#141218"
SYMBOL_SCALE = 0.60      # symbol box / visible icon (72dp of the 108dp adaptive layer)
SS = 4                   # supersampling


# --- minimal SVG path rasterizer (M L H V Q T C S Z, absolute and relative) ---------------
def parse_path(d: str) -> list[list[tuple[float, float]]]:
    tokens = re.findall(r"[MLHVQTCSZmlhvqtcsz]|-?\d*\.?\d+(?:e-?\d+)?", d)
    subpaths, pts = [], []
    x = y = sx = sy = 0.0
    cmd, prev_ctrl, i = None, None, 0

    def num():
        nonlocal i
        v = float(tokens[i]); i += 1
        return v

    def quad(p0, p1, p2, n=16):
        return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
                 (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1])
                for t in (k / n for k in range(1, n + 1))]

    def cubic(p0, p1, p2, p3, n=20):
        out = []
        for k in range(1, n + 1):
            t = k / n; u = 1 - t
            out.append((u**3 * p0[0] + 3*u*u*t * p1[0] + 3*u*t*t * p2[0] + t**3 * p3[0],
                        u**3 * p0[1] + 3*u*u*t * p1[1] + 3*u*t*t * p2[1] + t**3 * p3[1]))
        return out

    while i < len(tokens):
        if re.match(r"[A-Za-z]", tokens[i]):
            cmd = tokens[i]; i += 1
        rel = cmd.islower(); c = cmd.upper()
        ox, oy = (x, y) if rel else (0.0, 0.0)
        if c == "M":
            if pts: subpaths.append(pts)
            x, y = ox + num(), oy + num(); sx, sy = x, y; pts = [(x, y)]
            cmd = "l" if rel else "L"; prev_ctrl = None
        elif c == "L":
            x, y = ox + num(), oy + num(); pts.append((x, y)); prev_ctrl = None
        elif c == "H":
            x = ox + num(); pts.append((x, y)); prev_ctrl = None
        elif c == "V":
            y = oy + num(); pts.append((x, y)); prev_ctrl = None
        elif c == "Q":
            c1 = (ox + num(), oy + num()); e = (ox + num(), oy + num())
            pts += quad((x, y), c1, e); x, y = e; prev_ctrl = ("Q", c1)
        elif c == "T":
            c1 = (2 * x - prev_ctrl[1][0], 2 * y - prev_ctrl[1][1]) if prev_ctrl and prev_ctrl[0] == "Q" else (x, y)
            e = (ox + num(), oy + num()); pts += quad((x, y), c1, e); x, y = e; prev_ctrl = ("Q", c1)
        elif c == "C":
            c1 = (ox + num(), oy + num()); c2 = (ox + num(), oy + num()); e = (ox + num(), oy + num())
            pts += cubic((x, y), c1, c2, e); x, y = e; prev_ctrl = ("C", c2)
        elif c == "S":
            c1 = (2 * x - prev_ctrl[1][0], 2 * y - prev_ctrl[1][1]) if prev_ctrl and prev_ctrl[0] == "C" else (x, y)
            c2 = (ox + num(), oy + num()); e = (ox + num(), oy + num())
            pts += cubic((x, y), c1, c2, e); x, y = e; prev_ctrl = ("C", c2)
        elif c == "Z":
            x, y = sx, sy
            if pts: subpaths.append(pts)
            pts = []; prev_ctrl = None
    if pts: subpaths.append(pts)
    return subpaths


def symbol_mask(box: int) -> Image.Image:
    """Symbol as an L mask of box x box pixels (even-odd fill, supersampled)."""
    svg = SYMBOL.read_text()
    vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', svg).group(1).split()]
    d = re.search(r'<path d="([^"]+)"', svg).group(1)
    big = box * SS
    k = big / vb[2]
    mask = Image.new("L", (big, big), 0)
    for sp in parse_path(d):
        layer = Image.new("L", (big, big), 0)
        ImageDraw.Draw(layer).polygon([((px - vb[0]) * k, (py - vb[1]) * k) for px, py in sp], fill=255)
        mask = ImageChops.logical_xor(mask.convert("1"), layer.convert("1")).convert("L")
    return mask.resize((box, box), Image.LANCZOS)


def glyph_layer(size: int, symbol_frac: float, color: str) -> Image.Image:
    """Transparent size x size image with the symbol centered, its box = symbol_frac * size."""
    box = round(size * symbol_frac)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    solid = Image.new("RGBA", (box, box), color)
    off = (size - box) // 2
    out.paste(solid, (off, off), symbol_mask(box))
    return out


def full_icon(size: int, radius: float = 0.0, symbol_frac: float = SYMBOL_SCALE) -> Image.Image:
    """Flat square icon (background + symbol); radius as a fraction of size (0 = square)."""
    img = Image.new("RGBA", (size, size), BACKGROUND)
    img.alpha_composite(glyph_layer(size, symbol_frac, FOREGROUND))
    if radius:
        m = Image.new("L", (size * SS, size * SS), 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, size * SS - 1, size * SS - 1), radius=round(size * SS * radius), fill=255)
        img.putalpha(m.resize((size, size), Image.LANCZOS))
    return img


def main() -> None:
    assets, web = ROOT / "assets", ROOT / "public/logo/web"
    web.mkdir(parents=True, exist_ok=True)
    layer_frac = SYMBOL_SCALE * 72 / 108   # symbol inside the 108dp adaptive layer

    Image.new("RGBA", (1024, 1024), BACKGROUND).save(assets / "icon-background.png")
    glyph_layer(1024, layer_frac, FOREGROUND).save(assets / "icon-foreground.png")
    glyph_layer(1024, layer_frac, "#FFFFFF").save(assets / "icon-monochrome.png")
    full_icon(512, radius=0.22).save(assets / "logo.png")
    full_icon(512).save(assets / "play-store-512.png")   # Play Store applies its own mask

    for name, bg in (("splash.png", SPLASH_LIGHT), ("splash-dark.png", SPLASH_DARK)):
        splash = Image.new("RGBA", (2732, 2732), bg)
        logo = full_icon(560, radius=0.22)
        splash.alpha_composite(logo, ((2732 - 560) // 2, (2732 - 560) // 2))
        splash.save(assets / name)

    full_icon(192).save(web / "icon-192.png")
    full_icon(512).save(web / "icon-512.png")
    full_icon(192, symbol_frac=layer_frac).save(web / "icon-192-maskable.png")
    full_icon(512, symbol_frac=layer_frac).save(web / "icon-512-maskable.png")
    full_icon(180).save(web / "apple-touch-icon.png")
    full_icon(256, radius=0.22).save(web / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])
    print("Icons generated in assets/ and public/logo/web/")


if __name__ == "__main__":
    main()
