#!/usr/bin/env python3
"""
build_santaclo_throwables_superfighters.py — Genera las 5 hojas de armas arrojadizas
("Saco de Regalos Explosivos") de Santaclo en estética 100% Superfighters (5x1, 1600x320, cw=320):
  - santaclo_throw_grenade.png
  - santaclo_throw_molotov.png
  - santaclo_throw_c4.png
  - santaclo_throw_baseball.png
  - santaclo_throw_mine.png
"""
from PIL import Image, ImageDraw
import os

ROOT = "/home/fsoysaity/Documentos/superN-0.1"
PLAYER_DIR = os.path.join(ROOT, "public/assets/sprites/player")
WPN_DIR = os.path.join(ROOT, "public/assets/weapons")
ART_DIR = "/home/fsoysaity/.gemini/antigravity/brain/8c263a5b-1cca-4955-8c54-b1584580e5d1"

base_sheet = Image.open(os.path.join(PLAYER_DIR, "santaclo_throw_up.png")).convert("RGBA")
CW, CH = 320, 320

GLOVE_MAIN = (46, 48, 54, 255)
GLOVE_LIGHT = (82, 86, 96, 255)
OUTLINE = (0, 0, 0, 255)


def make_glove_fingers():
    im = Image.new("RGBA", (22, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 21, 15], fill=OUTLINE)
    d.rectangle([4, 4, 17, 11], fill=GLOVE_MAIN)
    d.rectangle([6, 4, 15, 6], fill=GLOVE_LIGHT)
    return im


FINGERS = make_glove_fingers()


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
    px = 5
    jit = -3 if frame_idx % 2 == 0 else 3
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
    draw_px(d, lx, ly, 5, col)


def draw_release_whoosh(d: ImageDraw.ImageDraw, rx: int, ry: int, accent):
    px = 6
    for gx, gy in [(0, -2), (1, -3), (2, -3), (3, -2), (4, -1), (4, 0), (3, 1)]:
        draw_px(d, rx + gx * px, ry + gy * px, px, accent)
    for gx, gy in [(1, -2), (2, -2), (3, -1)]:
        draw_px(d, rx + gx * px, ry + gy * px, px, (255, 255, 255, 255))
    d.rectangle([rx - 44, ry + 16, rx - 14, ry + 21], fill=(255, 255, 255, 210))
    d.rectangle([rx - 54, ry + 29, rx - 18, ry + 34], fill=(255, 255, 255, 180))


# Exact hand positions in santaclo_throw_up.png (320x320 cells):
# F0: standing ready, right hand near side/front (~246, 194)
# F1: leaning forward preparing throw (~262, 184)
# F2: cocked rear hand raised back (~58, 126)
# F3: full forward throw release (~282, 112) -> object released!
# F4: recovery (~266, 174)
HAND_POS = {
    0: (246, 188, -10),
    1: (264, 178, -18),
    2: (58,  122, -42),
}

THROWABLES = {
    "Grenade":  {"slug": "grenade",  "scale": 3.8, "accent": (132, 204, 22, 255), "fx": None},
    "Molotov":  {"slug": "molotov",  "scale": 3.8, "accent": (249, 115, 22, 255), "fx": "flame"},
    "C4":       {"slug": "c4",       "scale": 3.6, "accent": (239, 68, 68, 255),  "fx": "led"},
    "Baseball": {"slug": "baseball", "scale": 4.0, "accent": (226, 232, 240, 255),"fx": None},
    "Mine":     {"slug": "mine",     "scale": 3.6, "accent": (239, 68, 68, 255),  "fx": "led"},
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
            cell.alpha_composite(FINGERS, (hx - FINGERS.width // 2, hy + 4))
        elif i == 3:
            draw_release_whoosh(d, 282, 108, cfg["accent"])
        sheet.alpha_composite(cell, (i * CW, 0))

    sheet.save(os.path.join(PLAYER_DIR, f"santaclo_throw_{cfg['slug']}.png"))
    preview_rows.append((wname, sheet))

# Build unified preview (5 rows x 5 cols)
ROW_H = 155
CELL_PW = 155
LABEL_W = 150
prev = Image.new("RGBA", (LABEL_W + CELL_PW * 5, ROW_H * 5 + 10), (236, 240, 245, 255))
dp = ImageDraw.Draw(prev)
for r_idx, (wname, sh) in enumerate(preview_rows):
    y0 = r_idx * ROW_H + 5
    dp.rectangle([0, y0, prev.width - 1, y0 + ROW_H - 4], fill=(244, 247, 251, 255), outline=(190, 200, 215, 255))
    dp.text((12, y0 + ROW_H // 2 - 8), f"Santaclo {wname}", fill=(15, 23, 42, 255))
    for c_idx in range(5):
        cell = sh.crop((c_idx * CW, 0, (c_idx + 1) * CW, CH))
        sc = (ROW_H - 12) / CH
        th = cell.resize((int(round(CW * sc)), int(round(CH * sc))), Image.NEAREST)
        x0 = LABEL_W + c_idx * CELL_PW + (CELL_PW - th.width) // 2
        prev.alpha_composite(th, (x0, y0 + 4))

prev_path = os.path.join(ART_DIR, "preview_santaclo_throwables.png")
prev.save(prev_path)
print("Generated 5 Santaclo throwable sheets + preview_santaclo_throwables.png!")
