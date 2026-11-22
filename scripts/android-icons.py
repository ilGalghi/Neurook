#!/usr/bin/env python3
"""
Generates the Android launcher icons from assets/ into android/app/src/main/res.

- Adaptive icon (Android 8+): full-bleed background + foreground layers at 108dp,
  without the extra 16.7% inset added by @capacitor/assets (which made the knight
  tiny and left the background short of the icon mask).
- Monochrome layer (Android 13+ themed icons / Material You).
- Legacy square and round icons for older launchers.

Usage (after `npx cap add android`):  python3 scripts/android-icons.py
Requires Pillow (python3-pil).
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
RES = ROOT / "android" / "app" / "src" / "main" / "res"
BACKGROUND = (2, 131, 61, 255)  # #02833D, same green as the logo

DENSITIES = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}

ADAPTIVE_XML = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
"""


def main() -> None:
    if not RES.exists():
        raise SystemExit("android/ not found: run `npx cap add android` first")
    fg = Image.open(ASSETS / "icon-foreground.png").convert("RGBA")
    mono = Image.open(ASSETS / "icon-monochrome.png").convert("RGBA")

    for name, scale in DENSITIES.items():
        out = RES / f"mipmap-{name}"
        out.mkdir(parents=True, exist_ok=True)
        layer = round(108 * scale)   # adaptive layers: 108dp
        legacy = round(48 * scale)   # legacy icons: 48dp

        Image.new("RGBA", (layer, layer), BACKGROUND).save(out / "ic_launcher_background.png")
        fg.resize((layer, layer), Image.LANCZOS).save(out / "ic_launcher_foreground.png")
        mono.resize((layer, layer), Image.LANCZOS).save(out / "ic_launcher_monochrome.png")

        # Legacy icon = the 72dp visible part of the adaptive icon, composited
        big = Image.new("RGBA", fg.size, BACKGROUND)
        big.alpha_composite(fg)
        crop = round(fg.size[0] * 18 / 108)
        visible = big.crop((crop, crop, fg.size[0] - crop, fg.size[1] - crop)).resize((legacy, legacy), Image.LANCZOS)

        rounded = Image.new("L", (legacy, legacy), 0)
        ImageDraw.Draw(rounded).rounded_rectangle((0, 0, legacy - 1, legacy - 1), radius=round(legacy * 0.22), fill=255)
        square = Image.new("RGBA", (legacy, legacy), (0, 0, 0, 0))
        square.paste(visible, (0, 0), rounded)
        square.save(out / "ic_launcher.png")

        circle = Image.new("L", (legacy, legacy), 0)
        ImageDraw.Draw(circle).ellipse((0, 0, legacy - 1, legacy - 1), fill=255)
        rnd = Image.new("RGBA", (legacy, legacy), (0, 0, 0, 0))
        rnd.paste(visible, (0, 0), circle)
        rnd.save(out / "ic_launcher_round.png")

    anydpi = RES / "mipmap-anydpi-v26"
    anydpi.mkdir(parents=True, exist_ok=True)
    for f in ("ic_launcher.xml", "ic_launcher_round.xml"):
        (anydpi / f).write_text(ADAPTIVE_XML)
    print("Android launcher icons generated in", RES)


if __name__ == "__main__":
    main()
