#!/usr/bin/env python3
"""
build_gymrat_melee_weapons.py — Genera TODO el Bloque 2 (Iron Brawler) del Gymrat
en estética 100% Superfighters (pixel art duro, armas reales empuñadas, cero neón):
  1. 7 Armas de 1 Mano (5x1, 1500x400): Katana, Machete, Knife, Baton, ShockBaton, Whip, CueStick
  2. Base limpia gymrat_two_hand_attack.png (6x1, 1800x400) + 12 Armas de 2 Manos:
     Axe, Bat, LeadPipe, Hammer, Chainsaw, Chain, Flagpole, Chair, Pipe, Bottle, Teapot, Pillow
  3. Espada de Acero (4x4, 1400x1600): gymrat_steel_sword_combo.png (3 tajos pesados de mandoble)
Actualiza gymrat_two_hand_attack en src/data/frameMeta.json con coordenadas x/y absolutas.
"""
from PIL import Image, ImageDraw
import numpy as np
import json
import os

ROOT = "/home/fsoysaity/Documentos/superN-0.1"
PLAYER_DIR = os.path.join(ROOT, "public/assets/sprites/player")
WPN_DIR = os.path.join(ROOT, "public/assets/weapons")
FRAME_META_PATH = os.path.join(ROOT, "src/data/frameMeta.json")
ART_DIR = "/home/fsoysaity/.gemini/antigravity/brain/8c263a5b-1cca-4955-8c54-b1584580e5d1"

one_hand_base = Image.open(os.path.join(PLAYER_DIR, "gymrat_one_hand_attack.png")).convert("RGBA")
jump_base = Image.open(os.path.join(PLAYER_DIR, "gymrat_jump.png")).convert("RGBA")
grab_base = Image.open(os.path.join(PLAYER_DIR, "gymrat_grab.png")).convert("RGBA")

SKIN_LIGHT = (244, 140, 76, 255)
SKIN_MAIN = (232, 132, 68, 255)
SKIN_SHADOW = (212, 102, 42, 255)
OUTLINE = (0, 0, 0, 255)


def make_gymrat_fist(size=22):
    im = Image.new("RGBA", (size + 12, size + 12), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, size + 11, size + 11], fill=OUTLINE)
    d.rectangle([6, 6, size + 5, size + 5], fill=SKIN_SHADOW)
    d.rectangle([6, 6, size + 5, size], fill=SKIN_MAIN)
    d.rectangle([8, 6, size + 3, 11], fill=SKIN_LIGHT)
    return im


FIST = make_gymrat_fist(18)  # 30x30 muscular fist


def load_weapon(name: str, scale: float) -> Image.Image:
    im = Image.open(os.path.join(WPN_DIR, f"{name}.png")).convert("RGBA")
    crop = im.crop(im.getbbox())
    return crop.resize(
        (max(1, int(round(crop.width * scale))), max(1, int(round(crop.height * scale)))),
        Image.NEAREST,
    )


def place_weapon_rotated(canvas: Image.Image, wpn: Image.Image, hx: int, hy: int, deg: float, pivot_ratio=(0.18, 0.55)):
    """Coloca el arma rotada con pivote en el mango (pivot_ratio) en la mano (hx, hy)."""
    px = int(round(wpn.width * pivot_ratio[0]))
    py = int(round(wpn.height * pivot_ratio[1]))
    # Put weapon into a generous temporary square centered at (px, py)
    rad = max(wpn.width, wpn.height) + 20
    tmp = Image.new("RGBA", (rad * 2, rad * 2), (0, 0, 0, 0))
    tmp.alpha_composite(wpn, (rad - px, rad - py))
    rot = tmp.rotate(-deg, resample=Image.NEAREST, center=(rad, rad))
    canvas.alpha_composite(rot, (hx - rad, hy - rad))


def draw_px(d: ImageDraw.ImageDraw, x: int, y: int, px: int, col):
    d.rectangle([x, y, x + px - 1, y + px - 1], fill=col)


def draw_pixel_arc(d: ImageDraw.ImageDraw, cx: int, cy: int, radius: int, start_deg: float, end_deg: float, color_outer, color_inner, px=8, steps=44):
    """Dibuja un arco grueso continuo de golpe/corte 100% pixel-art (cero neón, estilo Superfighters)."""
    for i in range(steps + 1):
        t = i / steps
        ang = np.deg2rad(start_deg + (end_deg - start_deg) * t)
        ox = int(round(cx + np.cos(ang) * radius))
        oy = int(round(cy + np.sin(ang) * radius))
        draw_px(d, ox - px // 2, oy - px // 2, px, color_outer)
        ix = int(round(cx + np.cos(ang) * (radius - px * 0.85)))
        iy = int(round(cy + np.sin(ang) * (radius - px * 0.85)))
        draw_px(d, ix - px // 2, iy - px // 2, px, color_inner)


# ═══════════════════════════════════════════════════════════════════════
# 1. SEVEN 1-HAND WEAPONS (5x1, 2000x400, cw=400 — cero recortes de hoja!)
# ═══════════════════════════════════════════════════════════════════════
CW1, CH1 = 400, 400
ONE_HAND_POSES = [
    (226, 200, -42),   # F0: guardia lista
    (112, 118, -118),  # F1: brazo cargado arriba-atrás
    (264, 186,   4),   # F2: IMPACTO frontal brutal
    (246, 206,  38),   # F3: remate / seguimiento
    (226, 202, -32),   # F4: recuperación a guardia
]

ONE_HAND_WEAPONS = {
    "Katana":     {"scale": 4.2, "pivot": (0.14, 0.55), "arc": ((226, 232, 240, 255), (255, 255, 255, 255))},
    "Machete":    {"scale": 4.4, "pivot": (0.16, 0.58), "arc": ((245, 158, 11, 255), (255, 255, 255, 255))},
    "Knife":      {"scale": 4.8, "pivot": (0.18, 0.55), "arc": ((226, 232, 240, 255), (255, 255, 255, 255))},
    "Baton":      {"scale": 4.4, "pivot": (0.16, 0.55), "arc": ((148, 163, 184, 255), (241, 245, 249, 255))},
    "ShockBaton": {"scale": 4.4, "pivot": (0.16, 0.55), "arc": ((34, 211, 238, 255), (224, 242, 254, 255))},
    "Whip":       {"scale": 4.2, "pivot": (0.15, 0.55), "arc": ((249, 115, 22, 255), (254, 240, 138, 255))},
    "CueStick":   {"scale": 3.8, "pivot": (0.20, 0.55), "arc": ((217, 119, 6, 255), (254, 249, 195, 255))},
}

prev_1h_rows = []
for wname, cfg in ONE_HAND_WEAPONS.items():
    wpn = load_weapon(wname, cfg["scale"])
    sheet = Image.new("RGBA", (CW1 * 5, CH1), (0, 0, 0, 0))
    for i, (hx, hy, deg) in enumerate(ONE_HAND_POSES):
        cell = Image.new("RGBA", (CW1, CH1), (0, 0, 0, 0))
        cell.alpha_composite(one_hand_base.crop((i * 300, 0, (i + 1) * 300, 400)), (0, 0))
        d = ImageDraw.Draw(cell)
        if i == 2:
            draw_pixel_arc(d, 220, 186, 132, -68, 38, cfg["arc"][0], cfg["arc"][1], px=8, steps=42)
        elif i == 3:
            draw_pixel_arc(d, 215, 198, 122, -12, 54, cfg["arc"][0], cfg["arc"][1], px=6, steps=26)
        place_weapon_rotated(cell, wpn, hx, hy, deg, pivot_ratio=cfg["pivot"])
        cell.alpha_composite(FIST, (hx - FIST.width // 2, hy - FIST.height // 2))
        sheet.alpha_composite(cell, (i * CW1, 0))
    out_id = f"gymrat_{wname.lower()}_attack"
    sheet.save(os.path.join(PLAYER_DIR, f"{out_id}.png"))
    prev_1h_rows.append((wname, sheet))


# ═══════════════════════════════════════════════════════════════════════
# 2. CLEAN gymrat_two_hand_attack.png (6x1, 1800x400) + 12 2-HAND WEAPONS
# ═══════════════════════════════════════════════════════════════════════
def slice_cell(sheet, cols, idx):
    cw = sheet.width // cols
    c = sheet.crop((idx * cw, 0, (idx + 1) * cw, sheet.height))
    bb = c.getbbox()
    return c.crop(bb) if bb else c


oh_crops = [slice_cell(one_hand_base, 5, i) for i in range(5)]
jp_crops = [slice_cell(jump_base, 6, i) for i in range(6)]
gb_crops = [slice_cell(grab_base, 4, i) for i in range(4)]

CW2, CH2 = 400, 400
GROUND_Y = 386
TARGET_H = 308
sc_oh = TARGET_H / oh_crops[0].height


def place_in_300(spr: Image.Image, sc=1.0, dx=0, dy=0) -> Image.Image:
    cell = Image.new("RGBA", (CW2, CH2), (0, 0, 0, 0))
    nw = max(1, int(round(spr.width * sc)))
    nh = max(1, int(round(spr.height * sc)))
    if nw > 280:
        s2 = 280 / nw
        nw, nh = int(round(nw * s2)), int(round(nh * s2))
    if nh > GROUND_Y - 22:
        s2 = (GROUND_Y - 22) / nh
        nw, nh = int(round(nw * s2)), int(round(nh * s2))
    r = spr.resize((nw, nh), Image.NEAREST)
    ox = max(4, min(CW2 - nw - 4, 145 - nw // 2 + dx))
    oy = max(18, min(CH2 - nh - 2, GROUND_Y - nh + dy))
    cell.alpha_composite(r, (ox, oy))
    return cell


# Build clean 6-frame Iron Brawler 2H base (ZERO clipped cells, ZERO white headband!)
two_hand_base_cells = [
    place_in_300(gb_crops[2], 0.98, -6, 0),   # F0: guardia pesada a dos manos
    place_in_300(oh_crops[1], sc_oh, -16, 0), # F1: carga brutal atrás/arriba
    place_in_300(jp_crops[1], 1.06, -4, 0),   # F2: arma en alto sobre la cabeza (máxima tensión)
    place_in_300(gb_crops[3], 0.98,  14, 0),  # F3: IMPACTO — aplastamiento frontal brutal
    place_in_300(jp_crops[5], 1.18,  10, 0),  # F4: remate bajo pesado
    place_in_300(oh_crops[4], sc_oh,  0, 0),  # F5: recuperación en guardia
]

two_hand_base_sheet = Image.new("RGBA", (CW2 * 6, CH2), (0, 0, 0, 0))
th_frames_meta = []
for i, cell in enumerate(two_hand_base_cells):
    two_hand_base_sheet.alpha_composite(cell, (i * CW2, 0))
    bb = cell.getbbox() or (40, 74, 260, GROUND_Y)
    fx, fy, fx2, fy2 = bb
    fw, fh = fx2 - fx, fy2 - fy
    th_frames_meta.append({
        "index": i,
        "col": i,
        "row": 0,
        "cellX": i * CW2,
        "cellY": 0,
        "cellW": CW2,
        "cellH": CH2,
        "x": i * CW2 + fx,
        "y": fy,
        "w": fw,
        "h": fh,
        "anchorX": fw // 2,
        "anchorY": fh - 1,
        "groundY": GROUND_Y,
        "centerX": i * CW2 + fx + fw // 2,
        "durationTicks": 4,
    })

two_hand_base_sheet.save(os.path.join(PLAYER_DIR, "gymrat_two_hand_attack.png"))
th_meta = {
    "id": "gymrat_two_hand_attack",
    "image": "/assets/sprites/player/gymrat_two_hand_attack.png",
    "cols": 6,
    "rows": 1,
    "totalFrames": 6,
    "cellWidth": CW2,
    "cellHeight": CH2,
    "width": CW2 * 6,
    "height": CH2,
    "frameDurations": [4, 4, 4, 4, 4, 4],
    "frames": th_frames_meta,
}
with open(os.path.join(PLAYER_DIR, "gymrat_two_hand_attack.meta.json"), "w") as mf:
    json.dump(th_meta, mf, indent=2)
with open(FRAME_META_PATH) as f:
    fm = json.load(f)
fm["gymrat_two_hand_attack"] = th_meta
with open(FRAME_META_PATH, "w") as f:
    json.dump(fm, f, indent=2)

# Two-handed grip poses (rear_hand, front_hand, angle_deg)
TWO_HAND_POSES = [
    ((178, 198), (204, 194), -48),   # F0: guardia pesada
    ((108, 134), (128, 126), -126),  # F1: cargado atrás
    ((170, 96),  (192, 92),  -102),  # F2: sobre la cabeza
    ((220, 186), (244, 188),   14),  # F3: IMPACTO aplastante brutal
    ((198, 256), (222, 260),   48),  # F4: remate bajo
    ((192, 206), (214, 202),  -36),  # F5: recuperación
]

TWO_HAND_WEAPONS = {
    "Axe":      {"scale": 4.2, "pivot": (0.16, 0.55), "arc": ((239, 68, 68, 255), (254, 240, 138, 255))},
    "Bat":      {"scale": 4.3, "pivot": (0.16, 0.55), "arc": ((245, 158, 11, 255), (255, 255, 255, 255))},
    "LeadPipe": {"scale": 4.2, "pivot": (0.16, 0.55), "arc": ((148, 163, 184, 255), (255, 255, 255, 255))},
    "Hammer":   {"scale": 4.3, "pivot": (0.18, 0.55), "arc": ((249, 115, 22, 255), (254, 240, 138, 255))},
    "Chainsaw": {"scale": 3.9, "pivot": (0.22, 0.58), "arc": ((239, 68, 68, 255), (254, 240, 138, 255))},
    "Chain":    {"scale": 4.2, "pivot": (0.18, 0.55), "arc": ((148, 163, 184, 255), (241, 245, 249, 255))},
    "Flagpole": {"scale": 3.8, "pivot": (0.22, 0.55), "arc": ((245, 158, 11, 255), (255, 255, 255, 255))},
    "Chair":    {"scale": 3.9, "pivot": (0.28, 0.62), "arc": ((217, 119, 6, 255), (254, 249, 195, 255))},
    "Pipe":     {"scale": 4.2, "pivot": (0.16, 0.55), "arc": ((249, 115, 22, 255), (255, 255, 255, 255))},
    "Bottle":   {"scale": 4.6, "pivot": (0.22, 0.62), "arc": ((34, 197, 94, 255), (220, 252, 231, 255))},
    "Teapot":   {"scale": 4.3, "pivot": (0.25, 0.55), "arc": ((226, 232, 240, 255), (255, 255, 255, 255))},
    "Pillow":   {"scale": 4.1, "pivot": (0.28, 0.55), "arc": ((241, 245, 249, 255), (255, 255, 255, 255))},
}

prev_2h_rows = []
for wname, cfg in TWO_HAND_WEAPONS.items():
    wpn = load_weapon(wname, cfg["scale"])
    sheet = Image.new("RGBA", (CW2 * 6, CH2), (0, 0, 0, 0))
    for i, ((rx, ry), (fx, fy), deg) in enumerate(TWO_HAND_POSES):
        cell = two_hand_base_cells[i].copy()
        d = ImageDraw.Draw(cell)
        if i == 3:
            draw_pixel_arc(d, 200, 178, 152, -92, 42, cfg["arc"][0], cfg["arc"][1], px=9, steps=46)
        elif i == 4:
            draw_pixel_arc(d, 198, 210, 134, -12, 64, cfg["arc"][0], cfg["arc"][1], px=7, steps=28)
        place_weapon_rotated(cell, wpn, rx, ry, deg, pivot_ratio=cfg["pivot"])
        cell.alpha_composite(FIST, (rx - FIST.width // 2, ry - FIST.height // 2))
        cell.alpha_composite(FIST, (fx - FIST.width // 2, fy - FIST.height // 2))
        sheet.alpha_composite(cell, (i * CW2, 0))
    out_id = f"gymrat_{wname.lower()}_attack"
    sheet.save(os.path.join(PLAYER_DIR, f"{out_id}.png"))
    if wname in ("Axe", "Bat", "Hammer", "Chainsaw", "Chair", "LeadPipe"):
        prev_2h_rows.append((wname, sheet))


# ═══════════════════════════════════════════════════════════════════════
# 3. STEEL SWORD COMBO (4x4 = 16 cells, 350x400 -> 1400x1600)
#    Matches exact frame indices used by ArenaCanvas.tsx:
#    0=Guard, 2=High Raise, 4=Slash1 Horiz, 5=Slash2 Diag, 6=Low Sweep,
#    7=Recovery, 10=Slide Slash, 12=Slash3 Heavy Finisher
# ═══════════════════════════════════════════════════════════════════════
def make_steel_sword_sprite() -> Image.Image:
    """Mandoble de acero pixel-art estilo Superfighters (hoja ancha + guarda cruzada)."""
    w, h = 44, 14
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Outline negro
    d.rectangle([0, 5, 11, 8], fill=(0, 0, 0, 255))       # pomo + mango
    d.rectangle([10, 1, 14, 12], fill=(0, 0, 0, 255))     # guarda cruzada
    d.rectangle([13, 3, 41, 10], fill=(0, 0, 0, 255))     # hoja
    d.rectangle([41, 4, 43, 9], fill=(0, 0, 0, 255))      # punta
    # Relleno mango + guarda dorada/acero
    d.rectangle([1, 6, 10, 7], fill=(120, 72, 36, 255))
    d.rectangle([11, 2, 13, 11], fill=(217, 155, 38, 255))
    # Hoja acero brillante (arriba claro, abajo sombra acero)
    d.rectangle([14, 4, 40, 6], fill=(241, 245, 249, 255))
    d.rectangle([14, 7, 40, 9], fill=(148, 163, 184, 255))
    d.rectangle([40, 5, 42, 8], fill=(248, 250, 252, 255))
    return im.resize((w * 4, h * 4), Image.NEAREST)


sword_wpn = make_steel_sword_sprite()
SW_CW, SW_CH = 420, 400
sword_sheet = Image.new("RGBA", (SW_CW * 4, SW_CH * 4), (0, 0, 0, 0))

sword_cell_specs = {
    0:  (two_hand_base_cells[0], (198, 200), (222, 196), -45, None),        # Guardia
    1:  (two_hand_base_cells[1], (138, 140), (156, 134), -110, None),       # Carga
    2:  (two_hand_base_cells[2], (192, 98),  (214, 94),  -100, None),       # Alzada alta
    3:  (two_hand_base_cells[1], (148, 150), (168, 144), -125, None),       # Carga media
    4:  (two_hand_base_cells[3], (240, 184), (262, 186),   4, "horiz"),     # Tajo 1: Horizontal ancho
    5:  (two_hand_base_cells[3], (238, 174), (260, 168), -22, "diag"),      # Tajo 2: Cleave diagonal
    6:  (two_hand_base_cells[4], (216, 252), (238, 256),  44, "low"),       # Barrido bajo
    7:  (two_hand_base_cells[5], (212, 206), (234, 202), -34, None),        # Recuperación
    8:  (two_hand_base_cells[0], (198, 200), (222, 196), -45, None),
    9:  (two_hand_base_cells[1], (138, 140), (156, 134), -110, None),
    10: (two_hand_base_cells[4], (228, 246), (250, 248),  12, "horiz"),     # Slide rasante
    11: (two_hand_base_cells[5], (212, 206), (234, 202), -34, None),
    12: (two_hand_base_cells[3], (244, 188), (266, 194),  24, "finisher"),  # Tajo 3: Remate aplastante
    13: (two_hand_base_cells[4], (220, 254), (242, 258),  52, "low"),
    14: (two_hand_base_cells[5], (212, 206), (234, 202), -34, None),
    15: (two_hand_base_cells[0], (198, 200), (222, 196), -45, None),
}

for idx, (base_c, (rx, ry), (fx, fy), deg, arc_kind) in sword_cell_specs.items():
    r, c = divmod(idx, 4)
    cell = Image.new("RGBA", (SW_CW, SW_CH), (0, 0, 0, 0))
    cell.alpha_composite(base_c, (20, 0))
    d = ImageDraw.Draw(cell)
    if arc_kind == "horiz":
        draw_pixel_arc(d, 206, 184, 152, -40, 36, (203, 213, 225, 255), (255, 255, 255, 255), px=9, steps=42)
    elif arc_kind == "diag":
        draw_pixel_arc(d, 204, 178, 156, -82, 24, (245, 158, 11, 255), (255, 255, 255, 255), px=9, steps=44)
    elif arc_kind == "finisher":
        draw_pixel_arc(d, 206, 182, 162, -98, 48, (239, 68, 68, 255), (254, 240, 138, 255), px=10, steps=48)
    elif arc_kind == "low":
        draw_pixel_arc(d, 206, 228, 132, -10, 58, (203, 213, 225, 210), (255, 255, 255, 220), px=7, steps=28)
    place_weapon_rotated(cell, sword_wpn, rx, ry, deg, pivot_ratio=(0.15, 0.55))
    cell.alpha_composite(FIST, (rx - FIST.width // 2, ry - FIST.height // 2))
    cell.alpha_composite(FIST, (fx - FIST.width // 2, fy - FIST.height // 2))
    sword_sheet.alpha_composite(cell, (c * SW_CW, r * SW_CH))

sword_sheet.save(os.path.join(PLAYER_DIR, "gymrat_steel_sword_combo.png"))

# ═══════════════════════════════════════════════════════════════════════
# 4. BUILD UNIFIED VISUAL PREVIEW (preview_gymrat_block2_weapons.png)
# ═══════════════════════════════════════════════════════════════════════
PW, PH = 260, 220
samples = [
    ("1H: Katana (F2)", prev_1h_rows[0][1].crop((CW1 * 2, 0, CW1 * 3, CH1))),
    ("1H: Machete (F2)", prev_1h_rows[1][1].crop((CW1 * 2, 0, CW1 * 3, CH1))),
    ("1H: ShockBaton (F2)", prev_1h_rows[4][1].crop((CW1 * 2, 0, CW1 * 3, CH1))),
    ("1H: Whip (F2)", prev_1h_rows[5][1].crop((CW1 * 2, 0, CW1 * 3, CH1))),
    ("2H: Axe (F3)", prev_2h_rows[0][1].crop((CW2 * 3, 0, CW2 * 4, CH2))),
    ("2H: Bat (F3)", prev_2h_rows[1][1].crop((CW2 * 3, 0, CW2 * 4, CH2))),
    ("2H: Hammer (F3)", prev_2h_rows[3][1].crop((CW2 * 3, 0, CW2 * 4, CH2))),
    ("2H: Chainsaw (F3)", prev_2h_rows[4][1].crop((CW2 * 3, 0, CW2 * 4, CH2))),
    ("2H: Chair (F3)", prev_2h_rows[5][1].crop((CW2 * 3, 0, CW2 * 4, CH2))),
    ("Sword: Tajo 1", sword_sheet.crop((0, SW_CH, SW_CW, SW_CH * 2))),
    ("Sword: Tajo 2", sword_sheet.crop((SW_CW, SW_CH, SW_CW * 2, SW_CH * 2))),
    ("Sword: Remate 3", sword_sheet.crop((0, SW_CH * 3, SW_CW, SW_CH * 4))),
]
contact = Image.new("RGBA", (PW * 4, PH * 3), (236, 240, 245, 255))
dc = ImageDraw.Draw(contact)
for idx, (lbl, cell) in enumerate(samples):
    r, c = divmod(idx, 4)
    x0, y0 = c * PW, r * PH
    dc.rectangle([x0, y0, x0 + PW - 1, y0 + PH - 1], fill=(244, 247, 251, 255), outline=(190, 200, 215, 255))
    dc.text((x0 + 8, y0 + 6), f"Gymrat {lbl}", fill=(15, 23, 42, 255))
    sc = (PH - 28) / cell.height
    th = cell.resize((int(round(cell.width * sc)), int(round(cell.height * sc))), Image.NEAREST)
    contact.alpha_composite(th, (x0 + (PW - th.width) // 2, y0 + 22))

prev_path = os.path.join(ART_DIR, "preview_gymrat_block2_weapons.png")
contact.save(prev_path)
print("Generated 7 1H + 12 2H + clean gymrat_two_hand_attack + gymrat_steel_sword_combo + preview!")
