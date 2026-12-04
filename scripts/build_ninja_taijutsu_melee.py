#!/usr/bin/env python3
"""
build_ninja_taijutsu_melee.py — Genera la hoja oficial de combate cuerpo a cuerpo
Taijutsu Shinobi del Ninja (6x3 = 18 cuadros, 300x290/celda, 1800x870 total):
  - Fila 0 (step 0): Shuto / Golpe de Palma Shinobi
  - Fila 1 (step 1): Patada Látigo Shinobi
  - Fila 2 (step 2 · Remate): Patada + Golpe Aéreo Shinobi y Aterrizaje 3 Puntos
Actualiza ninja_melee.png, ninja_melee.meta.json y la entrada 'ninja_melee' en src/data/frameMeta.json.
"""
from PIL import Image, ImageDraw
import json
import os

ROOT = "/home/fsoysaity/Documentos/superN-0.1"
PLAYER_DIR = os.path.join(ROOT, "public/assets/sprites/player")
FRAME_META_PATH = os.path.join(ROOT, "src/data/frameMeta.json")

# Use git HEAD's original ninja_melee if needed? We read current ninja_melee.png or backup.
# Save a one-time clean backup of the original ninja_melee.png before overwriting so the script is idempotent!
orig_backup = "/home/fsoysaity/.gemini/antigravity/brain/8c263a5b-1cca-4955-8c54-b1584580e5d1/scratch/orig_ninja_melee.png"
melee_path = os.path.join(PLAYER_DIR, "ninja_melee.png")
if not os.path.exists(orig_backup):
    Image.open(melee_path).save(orig_backup)

melee_src = Image.open(orig_backup).convert("RGBA")
unarmed_src = Image.open(os.path.join(PLAYER_DIR, "ninja_unarmed_attack.png")).convert("RGBA")

mw, mh = melee_src.size
mcw, mch = mw // 6, mh // 3
uw, uh = unarmed_src.size
ucw, uch = uw // 5, uh

CW, CH = 300, 290
GROUND_Y = 274
ANCHOR_X = 130


def place_grounded(canvas, sprite, ox, oy, target_cx, target_gy=GROUND_Y, dy_off=0, dx_off=0, scale=1.0):
    bb = sprite.getbbox()
    if not bb:
        return
    crop = sprite.crop(bb)
    if scale != 1.0:
        crop = crop.resize(
            (max(1, int(round(crop.width * scale))), max(1, int(round(crop.height * scale)))),
            Image.NEAREST,
        )
    px = ox + target_cx - crop.width // 2 + dx_off
    py = oy + target_gy - crop.height + dy_off
    canvas.alpha_composite(crop, (px, py))


def draw_px(draw, x, y, px, color):
    draw.rectangle([x, y, x + px - 1, y + px - 1], fill=color)


def draw_shuto_fx(draw, ox, oy, strong=True):
    px = 6
    cx, cy = ox + 228, oy + 128
    if strong:
        for lx, ly, lw in [(26, 110, 38), (18, 132, 48), (30, 156, 34)]:
            draw.rectangle([ox + lx, oy + ly, ox + lx + lw, oy + ly + 5], fill=(255, 255, 255, 220))
        for gx, gy in [(0,-2),(1,-2),(1,-1),(2,-1),(2,0),(2,1),(1,1),(1,2),(0,2)]:
            draw_px(draw, cx + gx*px, cy + gy*px, px, (255, 255, 255, 255))
        for gx, gy in [(1,-3),(2,-3),(3,-2),(3,-1),(3,0),(3,1),(3,2),(2,3),(1,3),(5,-2),(6,0),(5,2)]:
            draw_px(draw, cx + gx*px, cy + gy*px, px, (249, 115, 22, 255))
    else:
        for gx, gy in [(2,-2),(4,-1),(3,2),(5,1)]:
            draw_px(draw, cx + gx*px, cy + gy*px, px, (249, 115, 22, 190))


def draw_kick_arc_fx(draw, ox, oy, strong=True):
    px = 6
    cx, cy = ox + 212, oy + 148
    if strong:
        white_arc = [
            (-1,5),(0,4),(1,3),(2,2),(3,1),(4,0),(4,-1),(4,-2),(3,-3),(2,-4),(1,-5),
            (1,4),(2,3),(3,2),(3,-2),(2,-3)
        ]
        orange_arc = [
            (0,6),(1,5),(2,4),(3,3),(4,2),(5,1),(5,0),(5,-1),(5,-2),(5,-3),(4,-4),(3,-5),(2,-6),
            (6,-1),(7,-3),(6,2),(0,-6)
        ]
        for gx, gy in orange_arc:
            draw_px(draw, cx + gx*px, cy + gy*px, px, (249, 115, 22, 255))
        for gx, gy in white_arc:
            draw_px(draw, cx + gx*px, cy + gy*px, px, (255, 255, 255, 255))
        for lx, ly, lw in [(28, 138, 36), (22, 162, 44)]:
            draw.rectangle([ox + lx, oy + ly, ox + lx + lw, oy + ly + 5], fill=(255, 255, 255, 200))
    else:
        for gx, gy in [(4,-3),(5,-1),(4,2),(3,4)]:
            draw_px(draw, cx + gx*px, cy + gy*px, px, (249, 115, 22, 190))


sheet = Image.new("RGBA", (CW * 6, CH * 3), (0, 0, 0, 0))
ds = ImageDraw.Draw(sheet)

# ROW 0: SHUTO / PALM STRIKE
for c, (src_c, dx, fx_s, fx_f) in enumerate([
    (0, -10, False, False),
    (1, 4,   False, False),
    (2, 24,  True,  False),
    (2, 20,  False, True),
    (3, 8,   False, False),
    (5, 0,   False, False),
]):
    ox, oy = c * CW, 0
    spr = melee_src.crop((src_c * mcw, 0, (src_c + 1) * mcw, mch))
    place_grounded(sheet, spr, ox, oy, 125, GROUND_Y, dx_off=dx, scale=0.92)
    if fx_s:
        draw_shuto_fx(ds, ox, oy, True)
    elif fx_f:
        draw_shuto_fx(ds, ox, oy, False)

# ROW 1: SHINOBI SNAP KICK
for c, (src_c, dx, fx_s, fx_f) in enumerate([
    (0, -8, False, False),
    (1, 4,  False, False),
    (3, 22, True,  False),
    (3, 18, False, True),
    (4, 6,  False, False),
    (5, 0,  False, False),
]):
    ox, oy = c * CW, CH
    spr = melee_src.crop((src_c * mcw, 1 * mch, (src_c + 1) * mcw, 2 * mch))
    place_grounded(sheet, spr, ox, oy, 130, GROUND_Y, dx_off=dx, scale=0.92)
    if fx_s:
        draw_kick_arc_fx(ds, ox, oy, True)
    elif fx_f:
        draw_kick_arc_fx(ds, ox, oy, False)

# ROW 2: AERIAL FINISHER + 3-POINT LANDING
for c, (kind, idx, dx, dy) in enumerate([
    ("u", 0, -6,  0),
    ("u", 1, 12,  -24),
    ("u", 2, 28,  -30),
    ("u", 3, 20,  -16),
    ("u", 4, 12,  0),
    ("m", 5, 0,   0),
]):
    ox, oy = c * CW, CH * 2
    if kind == "u":
        spr = unarmed_src.crop((idx * ucw, 0, (idx + 1) * ucw, uch))
        place_grounded(sheet, spr, ox, oy, 135, GROUND_Y, dy_off=dy, dx_off=dx, scale=0.82)
    else:
        spr = melee_src.crop((idx * mcw, 0, (idx + 1) * mcw, mch))
        place_grounded(sheet, spr, ox, oy, 135, GROUND_Y, dy_off=dy, dx_off=dx, scale=0.92)

sheet.save(melee_path)

frame_durations = [
    2, 2, 2, 2, 2, 3,  # Row 0: Shuto ultra-rápido
    2, 2, 3, 2, 2, 3,  # Row 1: Patada látigo
    2, 2, 3, 2, 3, 3,  # Row 2: Remate aéreo + aterrizaje 3 puntos
]
frames_meta = []
for row in range(3):
    for col in range(6):
        idx = row * 6 + col
        cell_x = col * CW
        cell_y = row * CH
        cell = sheet.crop((cell_x, cell_y, cell_x + CW, cell_y + CH))
        bb = cell.getbbox() or (0, 0, CW, CH)
        bw = bb[2] - bb[0]
        bh = bb[3] - bb[1]
        frames_meta.append({
            "index": idx,
            "col": col,
            "row": row,
            "x": cell_x + bb[0],
            "y": cell_y + bb[1],
            "w": bw,
            "h": bh,
            "anchorX": max(0, ANCHOR_X - bb[0]),
            "anchorY": max(0, GROUND_Y - bb[1]),
            "cellX": cell_x,
            "cellY": cell_y,
            "cellW": CW,
            "cellH": CH,
            "groundY": GROUND_Y,
            "centerX": CW // 2,
            "durationTicks": frame_durations[idx],
        })

meta_entry = {
    "id": "ninja_melee",
    "image": "/assets/sprites/player/ninja_melee.png",
    "width": CW * 6,
    "height": CH * 3,
    "cols": 6,
    "rows": 3,
    "totalFrames": 18,
    "cellWidth": CW,
    "cellHeight": CH,
    "anchorX": ANCHOR_X,
    "groundY": GROUND_Y,
    "frameDurations": frame_durations,
    "frames": frames_meta,
}

with open(os.path.join(PLAYER_DIR, "ninja_melee.meta.json"), "w") as f:
    json.dump(meta_entry, f, indent=2)

with open(FRAME_META_PATH, "r") as f:
    all_meta = json.load(f)
all_meta["ninja_melee"] = meta_entry
with open(FRAME_META_PATH, "w") as f:
    json.dump(all_meta, f, indent=2)

print(f"Built ninja_melee.png ({CW*6}x{CH*3}, 6x3 Taijutsu Shinobi) and synced frameMeta.json!")