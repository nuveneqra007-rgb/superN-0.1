#!/usr/bin/env python3
"""
build_ninja_throwables_superfighters.py — Genera las 5 hojas de lanzamiento
del Ninja (Grenade, Molotov, C4, Baseball, Mine) en estética 100% Superfighters
usando throw_up.png (1280x290, 5x1, 256x290/celda) + sprites reales de armas.
"""
from PIL import Image, ImageDraw
import numpy as np
import os

ROOT = "/home/fsoysaity/Documentos/superN-0.1"
WPN_DIR = os.path.join(ROOT, "public/assets/weapons")
PLAYER_DIR = os.path.join(ROOT, "public/assets/sprites/player")
ART_DIR = "/home/fsoysaity/.gemini/antigravity/brain/8c263a5b-1cca-4955-8c54-b1584580e5d1"

throw_up = Image.open(os.path.join(PLAYER_DIR, "throw_up.png")).convert("RGBA")
CW, CH = 256, 290

# Throwing hand centers in F0, F1, F2
HANDS = [
    (87, 86),   # F0: cock back
    (50, 82),   # F1: full windup back
    (209, 110), # F2: release forward
]


def draw_px(draw, x, y, px, color):
    draw.rectangle([x, y, x + px - 1, y + px - 1], fill=color)


def hand_overlay(base_cell, hx, hy, r=18):
    x0, y0 = max(0, hx - r), max(0, hy - r)
    x1, y1 = min(base_cell.width, hx + r), min(base_cell.height, hy + r)
    crop = base_cell.crop((x0, y0, x1, y1)).copy()
    arr = np.array(crop)
    rr, gg, bb, aa = arr[:,:,0], arr[:,:,1], arr[:,:,2], arr[:,:,3]
    keep = (aa > 100) & (rr > 160) & (gg > 90) & (bb < 180)
    arr[~keep] = [0, 0, 0, 0]
    return Image.fromarray(arr, "RGBA"), (x0, y0)


def draw_throw_arc(cell, outer_col, inner_col, fire_sparks=False):
    d = ImageDraw.Draw(cell)
    px = 6
    # Overhand release arc from behind head (115, 58) sweeping to outstretched hand (212, 108)
    arc_pts = [
        (110, 50), (126, 44), (144, 44), (162, 50), (178, 58),
        (192, 70), (204, 84), (214, 98), (222, 110)
    ]
    for i, (ax, ay) in enumerate(arc_pts):
        rx = int(round(ax / px)) * px
        ry = int(round(ay / px)) * px
        draw_px(d, rx, ry - px, px, outer_col)
        draw_px(d, rx, ry, px, inner_col if i >= 3 else outer_col)
    if fire_sparks:
        for sx, sy in [(216, 86), (228, 96), (232, 110), (220, 120), (196, 62)]:
            draw_px(d, sx, sy, px, (249, 115, 22, 255))
            draw_px(d, sx, sy - px, px, (250, 204, 21, 255))


SPECS = [
    {"name": "Grenade",  "scale": 3.4, "ang": [-22, -45], "outer": (163, 230, 53, 255),  "inner": (255, 255, 255, 255), "fire": False},
    {"name": "Molotov",  "scale": 3.0, "ang": [-18, -38], "outer": (249, 115, 22, 255),  "inner": (254, 240, 138, 255), "fire": True},
    {"name": "C4",       "scale": 3.2, "ang": [-20, -40], "outer": (239, 68, 68, 255),   "inner": (255, 255, 255, 255), "fire": False},
    {"name": "Baseball", "scale": 3.2, "ang": [0, 0],     "outer": (226, 232, 240, 255), "inner": (255, 255, 255, 255), "fire": False},
    {"name": "Mine",     "scale": 3.0, "ang": [-15, -35], "outer": (250, 204, 21, 255),  "inner": (255, 255, 255, 255), "fire": False},
]

built = []
for spec in SPECS:
    wpn_raw = Image.open(os.path.join(WPN_DIR, f"{spec['name']}.png")).convert("RGBA")
    wpn_crop = wpn_raw.crop(wpn_raw.getbbox())
    sc = spec["scale"]
    wpn_scaled = wpn_crop.resize(
        (max(1, int(round(wpn_crop.width * sc))), max(1, int(round(wpn_crop.height * sc)))),
        Image.NEAREST,
    )

    sheet = throw_up.copy()
    for f_idx in range(3):
        cx0 = f_idx * CW
        cell = sheet.crop((cx0, 0, cx0 + CW, CH)).copy()
        hx, hy = HANDS[f_idx]

        if f_idx < 2:
            # Weapon gripped solidly in cocked throwing hand on F0 & F1
            rot = wpn_scaled.rotate(-spec["ang"][f_idx], resample=Image.NEAREST, expand=True)
            cell.alpha_composite(rot, (hx - rot.width // 2, hy - rot.height // 2 - 4))
            # Flickering pixel flame on Molotov wick during windup!
            if spec["fire"]:
                d = ImageDraw.Draw(cell)
                fx_x, fx_y = hx - 6, hy - rot.height // 2 - 12
                draw_px(d, fx_x, fx_y, 6, (249, 115, 22, 255))
                draw_px(d, fx_x + (6 if f_idx == 1 else 0), fx_y - 6, 6, (250, 204, 21, 255))
            # Blinking red LED on C4
            if spec["name"] == "C4" and f_idx == 1:
                d = ImageDraw.Draw(cell)
                draw_px(d, hx - 2, hy - 4, 6, (239, 68, 68, 255))
            # Ninja fingers wrapping the throwable
            ov, (ovx, ovy) = hand_overlay(cell, hx, hy)
            cell.alpha_composite(ov, (ovx, ovy))
        else:
            # F2: Release whoosh arc!
            draw_throw_arc(cell, spec["outer"], spec["inner"], fire_sparks=spec["fire"])

        sheet.paste(cell, (cx0, 0))

    slug = spec["name"].lower()
    out_file = f"ninja_throw_{slug}.png"
    sheet.save(os.path.join(PLAYER_DIR, out_file))
    built.append((spec["name"], sheet))
    print(f"[WRITE THROW] {out_file} ({sheet.size[0]}x{sheet.size[1]})")

# Preview sheet of all 5 throwables
ROW_H = 200
HDR = 26
MAX_W = 1280
prev = Image.new("RGBA", (MAX_W, (ROW_H + HDR) * len(built)), (236, 241, 247, 255))
dp = ImageDraw.Draw(prev)
for r_idx, (name, sh) in enumerate(built):
    y0 = r_idx * (ROW_H + HDR)
    dp.rectangle([0, y0, MAX_W, y0 + HDR], fill=(15, 23, 42, 255))
    dp.text((10, y0 + 7), f"Ninja Throw: {name} (5f · 1280x290 · Release F2)", fill=(250, 204, 21, 255))
    sc = min((ROW_H - 8) / sh.height, (MAX_W - 16) / sh.width)
    th = sh.resize((int(round(sh.width * sc)), int(round(sh.height * sc))), Image.NEAREST)
    prev.alpha_composite(th, ((MAX_W - th.width) // 2, y0 + HDR + (ROW_H - th.height) // 2))

prev_path = os.path.join(ART_DIR, "preview_ninja_throwables_superfighters.png")
prev.save(prev_path)
print("Saved preview:", prev_path)
