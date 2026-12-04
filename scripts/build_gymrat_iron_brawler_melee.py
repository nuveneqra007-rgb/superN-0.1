#!/usr/bin/env python3
"""
build_gymrat_iron_brawler_melee.py — Genera la hoja oficial de combate cuerpo a cuerpo
"IRON BRAWLER" del Gymrat (6x3 = 18 cuadros, 350x400/celda, 2100x1200 total):
  - Fila 0 (step 0): Heavy Haymaker (derechazo cruzado brutal)
  - Fila 1 (step 1): Brutal Uppercut + Rodillazo demoledor
  - Fila 2 (step 2 · Remate): Iron Brawler Smash / Patada Frontal Demoledora
Estética 100% Superfighters (pixel-art duro, cabeza calva bronceada + gafas oscuras,
cero neón, coordenadas x/y absolutas en src/data/frameMeta.json).
"""
from PIL import Image, ImageDraw
import numpy as np
import json
import os

ROOT = "/home/fsoysaity/Documentos/superN-0.1"
PLAYER_DIR = os.path.join(ROOT, "public/assets/sprites/player")
FRAME_META_PATH = os.path.join(ROOT, "src/data/frameMeta.json")
ART_DIR = "/home/fsoysaity/.gemini/antigravity/brain/8c263a5b-1cca-4955-8c54-b1584580e5d1"
SCRATCH_DIR = os.path.join(ART_DIR, "scratch")
os.makedirs(SCRATCH_DIR, exist_ok=True)

# One-time backup of original 1-row gymrat_melee.png for idempotency
melee_path = os.path.join(PLAYER_DIR, "gymrat_melee.png")
orig_backup = os.path.join(SCRATCH_DIR, "orig_gymrat_melee.png")
if not os.path.exists(orig_backup):
    Image.open(melee_path).save(orig_backup)

orig_melee = Image.open(orig_backup).convert("RGBA")
one_hand = Image.open(os.path.join(PLAYER_DIR, "gymrat_one_hand_attack.png")).convert("RGBA")
jump_src = Image.open(os.path.join(PLAYER_DIR, "gymrat_jump.png")).convert("RGBA")
grab_src = Image.open(os.path.join(PLAYER_DIR, "gymrat_grab.png")).convert("RGBA")

CW, CH = 350, 400
GROUND_Y = 386
TARGET_H = 312
ANCHOR_CX = 165


def clean_gymrat_head(sprite: Image.Image) -> Image.Image:
    """Limpia cualquier banda gris/oscura en la frente superior del gymrat_melee viejo -> piel bronceada limpia."""
    arr = np.array(sprite.convert("RGBA"))
    h, w = arr.shape[:2]
    head_h = min(56, h)
    head = arr[:head_h, :]
    r, g, b, a = head[:, :, 0], head[:, :, 1], head[:, :, 2], head[:, :, 3]
    # Replace mid-gray headband/hair pixels with Gymrat tan skin, preserving pure black outlines/sunglasses
    is_gray = (a > 120) & (np.abs(r.astype(int) - g.astype(int)) < 24) & (r > 32) & (r < 145)
    head[is_gray] = [232, 132, 68, 255]
    arr[:head_h, :] = head
    return Image.fromarray(arr, "RGBA")


def slice_frame(sheet: Image.Image, cols: int, idx: int, clean_head=False) -> Image.Image:
    cw = sheet.width // cols
    cell = sheet.crop((idx * cw, 0, (idx + 1) * cw, sheet.height))
    bb = cell.getbbox()
    crop = cell.crop(bb) if bb else cell
    if clean_head:
        crop = clean_gymrat_head(crop)
    return crop


def place_grounded(canvas: Image.Image, sprite: Image.Image, ox: int, oy: int, scale=1.0, dx=0, dy=0):
    if scale != 1.0:
        nw = max(1, int(round(sprite.width * scale)))
        nh = max(1, int(round(sprite.height * scale)))
        sprite = sprite.resize((nw, nh), Image.NEAREST)
    # Clamp within cell width AND leave clean headroom above head (top margin >= 18px)
    if sprite.width > CW - 20:
        s2 = (CW - 20) / sprite.width
        sprite = sprite.resize((int(round(sprite.width * s2)), int(round(sprite.height * s2))), Image.NEAREST)
    if sprite.height > GROUND_Y - 22:
        s3 = (GROUND_Y - 22) / sprite.height
        sprite = sprite.resize((int(round(sprite.width * s3)), int(round(sprite.height * s3))), Image.NEAREST)
    px = ox + ANCHOR_CX - sprite.width // 2 + dx
    py = oy + GROUND_Y - sprite.height + dy
    px = max(ox + 4, min(ox + CW - sprite.width - 4, px))
    py = max(oy + 18, min(oy + CH - sprite.height - 2, py))
    canvas.alpha_composite(sprite, (px, py))


def draw_px(d: ImageDraw.ImageDraw, x: int, y: int, px: int, color):
    d.rectangle([x, y, x + px - 1, y + px - 1], fill=color)


def draw_haymaker_fx(d: ImageDraw.ImageDraw, ox: int, oy: int, strong=True):
    """Impacto seco horizontal pixel-art para el Haymaker brutal (cero neón)."""
    px = 8
    cx, cy = ox + 300, oy + 178
    if strong:
        # Speed lines behind shoulder
        for lx, ly, lw in [(26, 152, 46), (18, 178, 56), (30, 206, 40)]:
            d.rectangle([ox + lx, oy + ly, ox + lx + lw, oy + ly + 6], fill=(255, 255, 255, 230))
        # Chunky shockwave crescent (amber + white core)
        for gx, gy in [(1,-3),(2,-3),(3,-2),(4,-1),(4,0),(4,1),(3,2),(2,3),(1,3),(6,-2),(7,0),(6,2)]:
            draw_px(d, cx + gx * px, cy + gy * px, px, (245, 158, 11, 255))
        for gx, gy in [(0,-2),(1,-2),(2,-1),(3,0),(2,1),(1,2),(0,2)]:
            draw_px(d, cx + gx * px, cy + gy * px, px, (255, 255, 255, 255))
    else:
        for gx, gy in [(2,-2),(4,-1),(3,2),(5,1)]:
            draw_px(d, cx + gx * px, cy + gy * px, px, (245, 158, 11, 185))


def draw_uppercut_fx(d: ImageDraw.ImageDraw, ox: int, oy: int, strong=True):
    """Arco ascendente pixel-art seco para el Uppercut demoledor."""
    px = 8
    cx, cy = ox + 220, oy + 128
    if strong:
        outer = [(-2,6),(-1,5),(0,4),(1,3),(2,1),(2,-1),(2,-3),(1,-5),(0,-6),(-1,-7),(3,-2),(4,-4)]
        inner = [(-1,4),(0,3),(1,1),(1,-1),(1,-3),(0,-5)]
        for gx, gy in outer:
            draw_px(d, cx + gx * px, cy + gy * px, px, (249, 115, 22, 255))
        for gx, gy in inner:
            draw_px(d, cx + gx * px, cy + gy * px, px, (255, 255, 255, 255))
        for lx, ly, lh in [(100, 280, 40), (140, 290, 44)]:
            d.rectangle([ox + lx, oy + ly, ox + lx + 6, oy + ly + lh], fill=(255, 255, 255, 210))
    else:
        for gx, gy in [(1,-5),(3,-6),(2,-2),(-1,-7)]:
            draw_px(d, cx + gx * px, cy + gy * px, px, (249, 115, 22, 185))


def draw_smash_fx(d: ImageDraw.ImageDraw, ox: int, oy: int, strong=True):
    """Onda de choque brutal pixel-art para el 3er golpe remate Iron Brawler."""
    px = 8
    cx, cy = ox + 286, oy + 174
    if strong:
        for lx, ly, lw in [(20, 148, 54), (14, 182, 64), (24, 218, 48)]:
            d.rectangle([ox + lx, oy + ly, ox + lx + lw, oy + ly + 7], fill=(255, 255, 255, 235))
        outer = [
            (0,-4),(1,-4),(2,-3),(3,-2),(4,-1),(4,0),(4,1),(3,2),(2,3),(1,4),(0,4),
            (6,-3),(7,-1),(7,1),(6,3),(5,0),(2,-5),(2,5)
        ]
        inner = [(0,-3),(1,-2),(2,-1),(3,0),(2,1),(1,2),(0,3),(1,0)]
        for gx, gy in outer:
            draw_px(d, cx + gx * px, cy + gy * px, px, (239, 68, 68, 255))
        for gx, gy in inner:
            draw_px(d, cx + gx * px, cy + gy * px, px, (254, 240, 138, 255))
        # Ground dust blocks
        for gx in (1, 3, 5):
            draw_px(d, ox + 190 + gx * px, oy + GROUND_Y - px, px, (215, 210, 200, 210))
    else:
        for gx, gy in [(3,-3),(5,-1),(5,2),(3,4)]:
            draw_px(d, cx + gx * px, cy + gy * px, px, (239, 68, 68, 180))


# Slice base sprites (all clean, unified scale to TARGET_H = 312)
oh = [slice_frame(one_hand, 5, i) for i in range(5)]
om = [slice_frame(orig_melee, 6, i, clean_head=True) for i in range(6)]
jp = [slice_frame(jump_src, 6, i) for i in range(6)]
gb = [slice_frame(grab_src, 4, i) for i in range(4)]

# Compute scale to match TARGET_H=312 for each source
sc_oh = TARGET_H / oh[0].height
sc_om = TARGET_H / om[0].height
sc_jp = 1.0  # already normalized to TARGET_H=312
sc_gb = 1.0  # already normalized to TARGET_H=312

sheet = Image.new("RGBA", (CW * 6, CH * 3), (0, 0, 0, 0))
draw = ImageDraw.Draw(sheet)

# ── ROW 0: HEAVY HAYMAKER ──
row0_plan = [
    (oh[0], sc_oh, -6,  0, None),
    (oh[1], sc_oh, -18, 0, None),
    (om[1], sc_om,  20, 0, "hay_strong"),
    (om[1], sc_om,  24, 0, "hay_fade"),
    (oh[3], sc_oh,  8,  0, None),
    (oh[4], sc_oh,  0,  0, None),
]

# ── ROW 1: BRUTAL UPPERCUT & KNEE ──
row1_plan = [
    (jp[0], 1.18, -10,  0, None),
    (om[4], sc_om,   4,  0, None),
    (jp[1], 1.12,  14, -6, "up_strong"),
    (jp[1], 1.12,  16, -10, "up_fade"),
    (om[2], sc_om,   4,  0, None),
    (om[5], sc_om,   0,  0, None),
]

# ── ROW 2: IRON BRAWLER SMASH FINISHER ──
row2_plan = [
    (gb[2], sc_gb, -14, 0, None),
    (gb[0], sc_gb,  -4, 0, None),
    (om[3], sc_om * 0.94, 18, 0, "smash_strong"),
    (gb[3], sc_gb,  20, 0, "smash_fade"),
    (jp[5], 1.24,   8, 0, None),
    (oh[4], sc_oh,   0, 0, None),
]

for row_idx, plan in enumerate([row0_plan, row1_plan, row2_plan]):
    for col_idx, (spr, sc, dx, dy, fx) in enumerate(plan):
        ox = col_idx * CW
        oy = row_idx * CH
        place_grounded(sheet, spr, ox, oy, scale=sc, dx=dx, dy=dy)
        if fx == "hay_strong":
            draw_haymaker_fx(draw, ox, oy, True)
        elif fx == "hay_fade":
            draw_haymaker_fx(draw, ox, oy, False)
        elif fx == "up_strong":
            draw_uppercut_fx(draw, ox, oy, True)
        elif fx == "up_fade":
            draw_uppercut_fx(draw, ox, oy, False)
        elif fx == "smash_strong":
            draw_smash_fx(draw, ox, oy, True)
        elif fx == "smash_fade":
            draw_smash_fx(draw, ox, oy, False)

sheet.save(melee_path)

# Build exact frameMeta.json entry with ABSOLUTE x/y/centerX inside each cell!
frames_meta = []
durations = []
for row_idx in range(3):
    for col_idx in range(6):
        idx = row_idx * 6 + col_idx
        cx, cy = col_idx * CW, row_idx * CH
        cell = sheet.crop((cx, cy, cx + CW, cy + CH))
        bb = cell.getbbox() or (40, 74, CW - 40, GROUND_Y)
        fx, fy, fx2, fy2 = bb
        fw, fh = fx2 - fx, fy2 - fy
        dur = 4 if row_idx < 2 else (5 if col_idx in (0, 2, 3) else 4)
        durations.append(dur)
        frames_meta.append({
            "index": idx,
            "col": col_idx,
            "row": row_idx,
            "cellX": cx,
            "cellY": cy,
            "cellW": CW,
            "cellH": CH,
            "x": cx + fx,
            "y": cy + fy,
            "w": fw,
            "h": fh,
            "anchorX": fw // 2,
            "anchorY": fh - 1,
            "groundY": GROUND_Y,
            "centerX": cx + fx + fw // 2,
            "durationTicks": dur,
        })

meta_entry = {
    "id": "gymrat_melee",
    "image": "/assets/sprites/player/gymrat_melee.png",
    "cols": 6,
    "rows": 3,
    "totalFrames": 18,
    "cellWidth": CW,
    "cellHeight": CH,
    "width": CW * 6,
    "height": CH * 3,
    "frameDurations": durations,
    "frames": frames_meta,
}

with open(os.path.join(PLAYER_DIR, "gymrat_melee.meta.json"), "w") as mf:
    json.dump(meta_entry, mf, indent=2)

with open(FRAME_META_PATH) as f:
    fm = json.load(f)
fm["gymrat_melee"] = meta_entry
with open(FRAME_META_PATH, "w") as f:
    json.dump(fm, f, indent=2)

# Visual preview (3 rows x 6 cols)
ROW_H = 190
CELL_PW = 175
LABEL_W = 195
prev = Image.new("RGBA", (LABEL_W + CELL_PW * 6, ROW_H * 3 + 12), (236, 240, 245, 255))
dp = ImageDraw.Draw(prev)
labels = [
    "GOLPE 1: HAYMAKER",
    "GOLPE 2: UPPERCUT",
    "GOLPE 3: SMASH REMATE",
]
for r in range(3):
    y0 = r * ROW_H + 6
    dp.rectangle([0, y0, prev.width - 1, y0 + ROW_H - 4], fill=(244, 247, 251, 255), outline=(190, 200, 215, 255))
    dp.text((12, y0 + ROW_H // 2 - 8), labels[r], fill=(15, 23, 42, 255))
    for c in range(6):
        cell = sheet.crop((c * CW, r * CH, (c + 1) * CW, (r + 1) * CH))
        scale = (ROW_H - 12) / CH
        thumb = cell.resize((int(round(CW * scale)), int(round(CH * scale))), Image.NEAREST)
        x0 = LABEL_W + c * CELL_PW + (CELL_PW - thumb.width) // 2
        prev.alpha_composite(thumb, (x0, y0 + 4))

prev_path = os.path.join(ART_DIR, "preview_gymrat_iron_brawler.png")
prev.save(prev_path)
print(f"Generated gymrat_melee.png (6x3, 2100x1200) + preview_gymrat_iron_brawler.png!")
