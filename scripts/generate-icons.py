"""Generate the original LOAD OUT PWA icon set.

Run with Pillow available:
  python3 scripts/generate-icons.py
"""
from pathlib import Path
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)
S = 1024
FONT_PATH = "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf"
FONT = ImageFont.truetype(FONT_PATH, 162)
SMALL_FONT = ImageFont.truetype(FONT_PATH, 42)
HUGELY = ImageFont.truetype(FONT_PATH, 190)


def gradient():
    y, x = np.mgrid[0:S, 0:S].astype(np.float32) / (S - 1)
    blend = np.clip(0.72 * y + 0.28 * x, 0, 1)
    top = np.array([10, 100, 255], dtype=np.float32)
    bottom = np.array([98, 50, 224], dtype=np.float32)
    img = top[None, None, :] * (1 - blend[..., None]) + bottom[None, None, :] * blend[..., None]
    # Warm pool of light behind the truck.
    glow = np.exp(-(((x - 0.5) / 0.47) ** 2 + ((y - 0.5) / 0.42) ** 2) * 1.8)
    img += glow[..., None] * np.array([22, 53, 9], dtype=np.float32)
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGB").convert("RGBA")


def rounded_polygon(draw, points, radius, fill, outline=None, width=1):
    # PIL's polygon has no radius; draw circles at corners plus polygon body.
    draw.polygon(points, fill=fill)
    for x, y in points:
        draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=fill)
    if outline:
        draw.line(points + [points[0]], fill=outline, width=width, joint="curve")


def make_foreground():
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    # Decorative confetti and sparkles.
    confetti = [
        (130, 310, 28, "#ffd43b", 18), (880, 370, 24, "#c8ee3b", -20),
        (210, 720, 20, "#ff8a22", 10), (845, 760, 26, "#62e3ff", -15),
        (125, 230, 15, "#ff8a22", 30), (900, 260, 13, "#ffd43b", -20),
        (128, 560, 14, "#ffffff", 10), (885, 590, 12, "#ffffff", 0),
    ]
    for x, y, size, colour, rot in confetti:
        tile = Image.new("RGBA", (size * 3, size * 3), (0, 0, 0, 0))
        td = ImageDraw.Draw(tile)
        td.rounded_rectangle((size, size // 2, size * 2, size * 3 // 2), radius=8, fill=colour)
        tile = tile.rotate(rot, expand=False, resample=Image.Resampling.BICUBIC)
        layer.alpha_composite(tile, (int(x - size * 1.5), int(y - size * 1.5)))

    # Big circular spotlight.
    d.ellipse((128, 255, 900, 850), outline=(255, 255, 255, 44), width=15)
    d.ellipse((96, 305, 870, 850), fill=(255, 255, 255, 20))

    # Shadow under the truck.
    d.ellipse((122, 745, 922, 842), fill=(5, 18, 58, 110))

    # Cargo box.
    box = [(168, 348), (660, 348), (660, 698), (168, 698)]
    rounded_polygon(d, box, 36, "#ffce32", "#13224d", 18)
    # Thick roof lip.
    d.rounded_rectangle((154, 320, 674, 382), radius=31, fill="#ffb526", outline="#13224d", width=18)
    # Rear door line.
    d.line((168, 401, 168, 695), fill="#13224d", width=18)
    d.line((585, 386, 585, 696), fill="#13224d", width=9)
    # Cargo blocks, all packed by a famous Gaffer.
    blocks = [
        (206, 410, 323, 514, "#31c7f2"), (339, 410, 491, 514, "#ff6a8d"),
        (506, 410, 573, 514, "#c8ee3b"), (206, 533, 286, 671, "#9c70ff"),
        (303, 533, 470, 671, "#ff8a22"), (487, 533, 568, 671, "#44d276"),
    ]
    for x0, y0, x1, y1, colour in blocks:
        d.rounded_rectangle((x0, y0, x1, y1), radius=14, fill=colour, outline="#13224d", width=9)
    # Cargo grid lines hint.
    d.line((660, 426, 746, 426), fill="#13224d", width=9)

    # Cab: a cheerful little truck face.
    cab = [(664, 433), (798, 433), (854, 509), (854, 698), (664, 698)]
    rounded_polygon(d, cab, 38, "#f8fbff", "#13224d", 18)
    d.polygon([(786, 450), (813, 483), (790, 483)], fill="#243e76")
    d.polygon([(700, 450), (767, 450), (767, 520), (700, 520)], fill="#236ac9")
    d.line((737, 451, 737, 519), fill="#f8fbff", width=10)
    # Headlight, grille, smile bumper.
    d.ellipse((806, 553, 842, 589), fill="#fff0a2", outline="#13224d", width=7)
    d.rounded_rectangle((698, 570, 776, 596), radius=6, fill="#13224d")
    d.rounded_rectangle((652, 690, 878, 735), radius=18, fill="#13224d")

    # Wheels.
    for cx in (300, 758):
        d.ellipse((cx - 88, 650, cx + 88, 826), fill="#14203f", outline="#0b142e", width=10)
        d.ellipse((cx - 47, 691, cx + 47, 785), fill="#f2f7ff", outline="#13224d", width=8)
        d.ellipse((cx - 18, 720, cx + 18, 756), fill="#ffce34", outline="#13224d", width=5)
    # Tail lift handle at the rear.
    d.line((122, 654, 168, 654), fill="#13224d", width=20)
    d.line((122, 654, 122, 728), fill="#13224d", width=20)

    # Brand word: LOAD / OUT.
    def centered_text(text, y, font, fill, outline, stroke=12):
        width = d.textlength(text, font=font)
        d.text(((S - width) / 2, y), text, font=font, fill=fill, stroke_width=stroke, stroke_fill=outline)

    centered_text("LOAD", 32, HUGELY, "#ffffff", "#0b255f", 16)
    centered_text("OUT", 181, HUGELY, "#ffdc47", "#0b255f", 16)
    # Subtitle ribbon.
    tag = "EVENT CREW SIMULATOR"
    tw = d.textlength(tag, font=SMALL_FONT)
    d.rounded_rectangle(((S - tw) / 2 - 24, 921, (S + tw) / 2 + 24, 983), radius=25, fill="#10234d", outline="#ffffff", width=4)
    d.text(((S - tw) / 2, 934), tag, font=SMALL_FONT, fill="#fff4ca")
    return layer


def make_icon(maskable=False):
    base = gradient()
    fg = make_foreground()
    if maskable:
        small = fg.resize((int(S * 0.76), int(S * 0.76)), Image.Resampling.LANCZOS)
        base.alpha_composite(small, ((S - small.width) // 2, (S - small.height) // 2))
    else:
        base.alpha_composite(fg)
    return base.convert("RGB")


def save_all():
    any_icon = make_icon(False)
    any_icon.save(OUT / "icon-512.png", optimize=True)
    any_icon.resize((192, 192), Image.Resampling.LANCZOS).save(OUT / "icon-192.png", optimize=True)
    any_icon.resize((180, 180), Image.Resampling.LANCZOS).save(OUT / "icon-180.png", optimize=True)
    any_icon.resize((32, 32), Image.Resampling.LANCZOS).save(OUT / "favicon-32.png", optimize=True)
    make_icon(True).save(OUT / "icon-maskable-512.png", optimize=True)

    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#0a64ff"/><stop offset="1" stop-color="#6232e0"/></linearGradient></defs>
      <rect width="512" height="512" rx="112" fill="url(#g)"/>
      <circle cx="256" cy="282" r="188" fill="none" stroke="#ffffff" stroke-opacity=".16" stroke-width="10"/>
      <rect x="84" y="160" width="265" height="169" rx="26" fill="#ffce32" stroke="#13224d" stroke-width="13"/>
      <rect x="77" y="142" width="280" height="42" rx="21" fill="#ffb526" stroke="#13224d" stroke-width="12"/>
      <rect x="106" y="193" width="62" height="52" rx="9" fill="#31c7f2" stroke="#13224d" stroke-width="6"/>
      <rect x="176" y="193" width="78" height="52" rx="9" fill="#ff6a8d" stroke="#13224d" stroke-width="6"/>
      <rect x="262" y="193" width="48" height="52" rx="9" fill="#c8ee3b" stroke="#13224d" stroke-width="6"/>
      <rect x="106" y="257" width="50" height="61" rx="9" fill="#9c70ff" stroke="#13224d" stroke-width="6"/>
      <rect x="164" y="257" width="96" height="61" rx="9" fill="#ff8a22" stroke="#13224d" stroke-width="6"/>
      <rect x="268" y="257" width="48" height="61" rx="9" fill="#44d276" stroke="#13224d" stroke-width="6"/>
      <path d="M350 225 L424 225 L449 259 L449 329 L350 329 Z" fill="#f8fbff" stroke="#13224d" stroke-width="13" stroke-linejoin="round"/>
      <path d="M407 242 L430 269 L411 269 Z" fill="#243e76"/>
      <rect x="366" y="240" width="31" height="40" rx="5" fill="#236ac9"/>
      <circle cx="426" cy="296" r="12" fill="#fff0a2" stroke="#13224d" stroke-width="4"/>
      <circle cx="162" cy="348" r="34" fill="#14203f"/><circle cx="162" cy="348" r="15" fill="#f2f7ff"/>
      <circle cx="395" cy="348" r="34" fill="#14203f"/><circle cx="395" cy="348" r="15" fill="#f2f7ff"/>
      <text x="256" y="103" text-anchor="middle" font-family="Arial Rounded MT Bold,Arial,Helvetica,sans-serif" font-weight="900" font-size="86" fill="#fff" stroke="#0b255f" stroke-width="9" paint-order="stroke">LOAD</text>
      <text x="256" y="165" text-anchor="middle" font-family="Arial Rounded MT Bold,Arial,Helvetica,sans-serif" font-weight="900" font-size="86" fill="#ffdc47" stroke="#0b255f" stroke-width="9" paint-order="stroke">OUT</text>
      <rect x="144" y="466" width="224" height="30" rx="13" fill="#10234d" stroke="#fff" stroke-width="2"/>
      <text x="256" y="488" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="17" letter-spacing="1.5" fill="#fff4ca">EVENT CREW SIMULATOR</text>
    </svg>'''
    (OUT / "icon.svg").write_text(svg, encoding="utf-8")


if __name__ == "__main__":
    save_all()
    print("Wrote icons to", OUT)
