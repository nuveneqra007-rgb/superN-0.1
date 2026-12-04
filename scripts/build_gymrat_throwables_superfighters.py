#!/usr/bin/env python3
"""
build_gymrat_throwables_superfighters.py — Genera las 5 hojas de armas arrojadizas
del Gymrat en estética 100% Superfighters (5x1, 1800x400, cw=360):
  - gymrat_throw_grenade.png
  - gymrat_throw_molotov.png
  - gymrat_throw_c4.png
  - gymrat_throw_baseball.png
  - gymrat_throw_mine.png
"""
from PIL import Image, ImageDraw
import os

ROOT = "/home/fsoysaity/Documentos/superN-0.1"
PLAYER_DIR = os.path.join(ROOT, "public/assets/sprites/player")
WPN_DIR = os.path.join(ROOT, "public/assets/weapons")
ART_DIR = "/home/fsoysaity/.gemini/antigravity/brain/8c263a5b-1cca-4955-8c54-b1584580e5d1"

base_sheet = Image.open(os.path.join(PLAYER_DIR, "gymrat_throw_up.png")).convert("RGBA")
CW, CH = 360, 400

SKIN_LIGHT = (244, 140, 76, 255)
SKIN_MAIN = (232, 132, 68, 255)
SKIN_SHADOW = (212, 102, 42, 255)
OUTLINE = (0, 0, 0, 255)


def make_grip_fingers():
    """Dedos musculosos bronceados superpuestos sobre el objeto arrojadizo."""
    im = Image.new("RGBA", (24, 18), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 23, 17], fill=OUTLINE)
    d.rectangle([4, 4, 19, 13], fill=SKIN_SHADOW)
    d.rectangle([4, 4, 19, 9], fill=SKIN_MAIN)
    d.rectangle([6, 4, 17, 6], fill=SKIN_LIGHT)
    return im


FINGERS = make_grip_fingers()


def load_wpn(name: str, scale: float) -> Image.Image:
    im = Image.open(os.path.join(WPN_DIR, f"{name}.png")).convert("RGBA")
    crop = im.crop(im.getbbox())
    return crop.resize(
        (max(1, int(round(crop.width * scale))), max(1, int(round(crop.height * scale)))),
        Image.NEAREST,
    )


def draw_px(d: ImageDraw.ImageDraw, x: int, y: int, px: int, col):
    d.rectangle([x, y, x + px - 1, y + px - 1], fill=col)


def draw_molotov_flame(d: ImageDraw.ImageDraw, fx: int, fy: int, frame_idx: int):
    px = 6
    jit = -4 if frame_idx % 2 == 0 else 4
    for gx, gy, col in [
        (0, -1, (249, 115, 22, 255)),
        (-1, -2, (249, 115, 22, 255)),
        (1, -2, (249, 115, 22, 255)),
        (0, -3, (239, 68, 68, 255)),
        (0, -2, (254, 240, 138, 255)),
    ]:
        draw_px(d, fx + gx * px + jit // 2, fy + gy * px, px, col)


def draw_led_blink(d: ImageDraw.ImageDraw, lx: int, ly: int, frame_idx: int):
    col = (239, 68, 68, 255) if frame_idx % 2 == 0 else (254, 202, 202, 255)
    draw_px(d, lx, ly, 6, col)


def draw_release_whoosh(d: ImageDraw.ImageDraw, rx: int, ry: int, accent):
    px = 7
    # Crisp blocky Superfighters throwing arc + wind lines behind released hand
    for gx, gy in [(0, -2), (1, -3), (2, -3), (3, -2), (4, -1), (4, 0), (3, 1)]:
        draw_px(d, rx + gx * px, ry + gy * px, px, accent)
    for gx, gy in [(1, -2), (2, -2), (3, -1)]:
        draw_px(d, rx + gx * px, ry + gy * px, px, (255, 255, 255, 255))
    # Speed streaks behind wrist
    d.rectangle([rx - 52, ry + 18, rx - 18, ry + 24], fill=(255, 255, 255, 210))
    d.rectangle([rx - 64, ry + 34, rx - 24, ry + 40], fill=(255, 255, 255, 180))


# Exact hand positions in gymrat_throw_up.png (360x400 cells):
# F0: front fist ready (~262, 188)
# F1: cocked back overhead-rear (~124, 120)
# F2: high release upswing (~256, 108)
# F3: full follow-through release (~294, 106) -> object released!
# F4: recovery (~254, 198)
HAND_POS = {
    0: (264, 182, -12),
    1: (122, 114, -42),
    2: (260, 104,  18),
}

THROWABLES = {
    "Grenade":  {"slug": "grenade",  "scale": 4.2, "accent": (132, 204, 22, 255), "fx": None},
    "Molotov":  {"slug": "molotov",  "scale": 4.2, "accent": (249, 115, 22, 255), "fx": "flame"},
    "C4":       {"slug": "c4",       "scale": 4.0, "accent": (239, 68, 68, 255),  "fx": "led"},
    "Baseball": {"slug": "baseball", "scale": 4.4, "accent": (226, 232, 240, 255),"fx": None},
    "Mine":     {"slug": "mine",     "scale": 4.0, "accent": (239, 68, 68, 255),  "fx": "led"},
}

preview_rows = []
for wname, cfg in THROWABLES.items():
    wpn = load_wpn(wname, cfg["scale"])
    sheet = Image.new("RGBA", (CW * 5, CH), (0, 0, 0, 0))
    for i in range(5):
        cell = base_sheet.crop((i * CW, 0, (i + 1) * CW, CH)).copy()
        d = ImageDraw.Draw(cell)
        if i in HAND_POS:
            hx, hy, deg = HAND_POS[i]
            rot_w = wpn.rotate(-deg, resample=Image.NEAREST, expand=True)
            ox = hx - rot_w.width // 2
            oy = hy - rot_w.height // 2
            cell.alpha_composite(rot_w, (ox, oy))
            if cfg["fx"] == "flame":
                draw_molotov_flame(d, hx + 2, oy + 4, i)
            elif cfg["fx"] == "led":
                draw_led_blink(d, hx - 3, hy - 3, i)
            # Subtle fingers grip over bottom-center of throwable
            cell.alpha_composite(FINGERS, (hx - FINGERS.width // 2, hy + 4))
        elif i == 3:
            draw_release_whoosh(d, 294, 102, cfg["accent"])
        sheet.alpha_composite(cell, (i * CW, 0))

    out_path = os.path.join(PLAYER_DIR, f"gymrat_throw_{cfg['slug']}.png")
    sheet.save(out_path)
    preview_rows.append((wname, sheet))

# Build unified preview (5 rows x 5 cols)
ROW_H = 165
CELL_PW = 155
LABEL_W = 140
prev = Image.new("RGBA", (LABEL_W + CELL_PW * 5, ROW_H * 5 + 10), (236, 240, 245, 255))
dp = ImageDraw.Draw(prev)
for r_idx, (wname, sh) in enumerate(preview_rows):
    y0 = r_idx * ROW_H + 5
    dp.rectangle([0, y0, prev.width - 1, y0 + ROW_H - 4], fill=(244, 247, 251, 255), outline=(190, 200, 215, 255))
    dp.text((12, y0 + ROW_H // 2 - 8), f"Gymrat {wname}", fill=(15, 23, 42, 255))
    for c_idx in range(5):
        cell = sh.crop((c_idx * CW, 0, (c_idx + 1) * CW, CH))
        sc = (ROW_H - 12) / CH
        th = cell.resize((int(round(CW * sc)), int(round(CH * sc))), Image.NEAREST)
        x0 = LABEL_W + c_idx * CELL_PW + (CELL_PW - th.width) // 2
        prev.alpha_composite(th, (x0, y0 + 4))

prev_path = os.path.join(ART_DIR, "preview_gymrat_throwables.png")
prev.save(prev_path)
print("Generated 5 Gymrat throwable sheets + preview_gymrat_throwables.png!")
