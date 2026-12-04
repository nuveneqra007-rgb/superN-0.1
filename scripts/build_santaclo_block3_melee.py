#!/usr/bin/env python3
"""
build_santaclo_block3_melee.py — Genera TODO el Bloque 3 de Santaclo ("Veterano Pesado")
en estética 100% Superfighters (pixel-art duro, armas reales en guantes negros, cero neón):
  1. Combo Desarmado 3 Golpes (6x3 = 18 cuadros, 350x320/celda -> 2100x960): santaclo_melee.png
     - Fila 0: Derechazo de Guante Negro
     - Fila 1: Patada de Bota Pesada (crea espacio)
     - Fila 2: Embestida Pesada / Remate de Saco (derriba y aleja al rival)
  2. Base limpia santaclo_one_hand_attack.png + 7 Armas 1H (5x1, 2000x320, cw=400)
  3. Base limpia santaclo_two_hand_attack.png + 12 Armas 2H (6x1, 2400x320, cw=400)
  4. Espada de Acero (4x4, 1680x1280): santaclo_steel_sword_combo.png
Actualiza santaclo_melee, santaclo_one_hand_attack y santaclo_two_hand_attack en frameMeta.json
con coordenadas x/y absolutas.
"""
from PIL import Image, ImageDraw
import numpy as np
from collections import deque
import json
import os

ROOT = "/home/fsoysaity/Documentos/superN-0.1"
PLAYER_DIR = os.path.join(ROOT, "public/assets/sprites/player")
WPN_DIR = os.path.join(ROOT, "public/assets/weapons")
FRAME_META_PATH = os.path.join(ROOT, "src/data/frameMeta.json")
ART_DIR = "/home/fsoysaity/.gemini/antigravity/brain/8c263a5b-1cca-4955-8c54-b1584580e5d1"
SCRATCH_DIR = os.path.join(ART_DIR, "scratch")
os.makedirs(SCRATCH_DIR, exist_ok=True)


def load_orig(filename: str) -> Image.Image:
    src = os.path.join(PLAYER_DIR, filename)
    bkp = os.path.join(SCRATCH_DIR, f"orig_{filename}")
    if not os.path.exists(bkp):
        Image.open(src).save(bkp)
    return Image.open(bkp).convert("RGBA")


orig_melee = load_orig("santaclo_melee.png")
orig_1h = load_orig("santaclo_one_hand_attack.png")
orig_2h = load_orig("santaclo_two_hand_attack.png")
jump_src = Image.open(os.path.join(PLAYER_DIR, "santaclo_jump.png")).convert("RGBA")
grab_src = Image.open(os.path.join(PLAYER_DIR, "santaclo_grab.png")).convert("RGBA")

GLOVE_MAIN = (46, 48, 54, 255)
GLOVE_LIGHT = (82, 86, 96, 255)
OUTLINE = (0, 0, 0, 255)


def make_glove(size=18):
    im = Image.new("RGBA", (size + 12, size + 12), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, size + 11, size + 11], fill=OUTLINE)
    d.rectangle([6, 6, size + 5, size + 5], fill=GLOVE_MAIN)
    d.rectangle([8, 6, size + 3, 11], fill=GLOVE_LIGHT)
    return im


GLOVE = make_glove(18)  # 30x30 black glove


def keep_main_component(img: Image.Image) -> Image.Image:
    """Elimina rayas grises sueltas de IA dejando solo el cuerpo principal de Santaclo."""
    arr = np.array(img)
    alpha = arr[:, :, 3] > 20
    h, w = alpha.shape
    labels = np.zeros((h, w), dtype=np.int32)
    cur = 0
    best_label = 0
    best_size = 0
    for y in range(h):
        for x in range(w):
            if alpha[y, x] and labels[y, x] == 0:
                cur += 1
                q = deque([(y, x)])
                labels[y, x] = cur
                cnt = 0
                while q:
                    cy, cx = q.popleft()
                    cnt += 1
                    for ny in range(max(0, cy - 1), min(h, cy + 2)):
                        for nx in range(max(0, cx - 1), min(w, cx + 2)):
                            if alpha[ny, nx] and labels[ny, nx] == 0:
                                labels[ny, nx] = cur
                                q.append((ny, nx))
                if cnt > best_size:
                    best_size = cnt
                    best_label = cur
    if best_label > 0:
        arr[labels != best_label, 3] = 0
    return Image.fromarray(arr, "RGBA")


def slice_clean(sheet: Image.Image, cols: int, idx: int) -> Image.Image:
    cw = sheet.width // cols
    cell = keep_main_component(sheet.crop((idx * cw, 0, (idx + 1) * cw, sheet.height)))
    bb = cell.getbbox()
    return cell.crop(bb) if bb else cell


def load_weapon(name: str, scale: float) -> Image.Image:
    im = Image.open(os.path.join(WPN_DIR, f"{name}.png")).convert("RGBA")
    crop = im.crop(im.getbbox())
    return crop.resize(
        (max(1, int(round(crop.width * scale))), max(1, int(round(crop.height * scale)))),
        Image.NEAREST,
    )


def place_weapon_rotated(canvas: Image.Image, wpn: Image.Image, hx: int, hy: int, deg: float, pivot_ratio=(0.18, 0.55)):
    px = int(round(wpn.width * pivot_ratio[0]))
    py = int(round(wpn.height * pivot_ratio[1]))
    rad = max(wpn.width, wpn.height) + 20
    tmp = Image.new("RGBA", (rad * 2, rad * 2), (0, 0, 0, 0))
    tmp.alpha_composite(wpn, (rad - px, rad - py))
    rot = tmp.rotate(-deg, resample=Image.NEAREST, center=(rad, rad))
    canvas.alpha_composite(rot, (hx - rad, hy - rad))


def draw_px(d: ImageDraw.ImageDraw, x: int, y: int, px: int, col):
    d.rectangle([x, y, x + px - 1, y + px - 1], fill=col)


def draw_pixel_arc(d: ImageDraw.ImageDraw, cx: int, cy: int, radius: int, start_deg: float, end_deg: float, color_outer, color_inner, px=8, steps=44):
    for i in range(steps + 1):
        t = i / steps
        ang = np.deg2rad(start_deg + (end_deg - start_deg) * t)
        ox = int(round(cx + np.cos(ang) * radius))
        oy = int(round(cy + np.sin(ang) * radius))
        draw_px(d, ox - px // 2, oy - px // 2, px, color_outer)
        ix = int(round(cx + np.cos(ang) * (radius - px * 0.85)))
        iy = int(round(cy + np.sin(ang) * (radius - px * 0.85)))
        draw_px(d, ix - px // 2, iy - px // 2, px, color_inner)


# Slice clean base sprites
om = [slice_clean(orig_melee, 6, i) for i in range(6)]
o1 = [slice_clean(orig_1h, 5, i) for i in range(5)]
o2 = [slice_clean(orig_2h, 5, i) for i in range(5)]
jp = [slice_clean(jump_src, 6, i) for i in range(6)]
gb = [slice_clean(grab_src, 4, i) for i in range(4)]

CH = 320
GROUND_Y = 314
TARGET_H = 278


# ═══════════════════════════════════════════════════════════════════════
# 1. COMBO DESARMADO 3 GOLPES (6x3 = 18 cuadros, 350x320 -> 2100x960)
# ═══════════════════════════════════════════════════════════════════════
MCW = 350
melee_sheet = Image.new("RGBA", (MCW * 6, CH * 3), (0, 0, 0, 0))
mdraw = ImageDraw.Draw(melee_sheet)


def place_melee(spr: Image.Image, ox: int, oy: int, scale=1.0, dx=0, dy=0):
    nw = max(1, int(round(spr.width * scale)))
    nh = max(1, int(round(spr.height * scale)))
    if nw > MCW - 18:
        s2 = (MCW - 18) / nw
        nw, nh = int(round(nw * s2)), int(round(nh * s2))
    if nh > GROUND_Y - 14:
        s2 = (GROUND_Y - 14) / nh
        nw, nh = int(round(nw * s2)), int(round(nh * s2))
    r = spr.resize((nw, nh), Image.NEAREST)
    px = max(ox + 4, min(ox + MCW - nw - 4, ox + 160 - nw // 2 + dx))
    py = max(oy + 12, min(oy + CH - nh - 2, oy + GROUND_Y - nh + dy))
    melee_sheet.alpha_composite(r, (px, py))


def draw_punch_fx(d, ox, oy, strong=True):
    px = 7
    cx, cy = ox + 286, oy + 148
    if strong:
        for lx, ly, lw in [(24, 126, 44), (18, 152, 52)]:
            d.rectangle([ox + lx, oy + ly, ox + lx + lw, oy + ly + 5], fill=(255, 255, 255, 225))
        for gx, gy in [(1,-3),(2,-2),(3,-1),(3,0),(3,1),(2,2),(1,3),(5,-1),(5,1)]:
            draw_px(d, cx + gx * px, cy + gy * px, px, (239, 68, 68, 255))
        for gx, gy in [(0,-2),(1,-1),(2,0),(1,1),(0,2)]:
            draw_px(d, cx + gx * px, cy + gy * px, px, (255, 255, 255, 255))
    else:
        for gx, gy in [(2,-2),(4,0),(2,2)]:
            draw_px(d, cx + gx * px, cy + gy * px, px, (239, 68, 68, 180))


def draw_boot_fx(d, ox, oy, strong=True):
    px = 7
    cx, cy = ox + 272, oy + 178
    if strong:
        for gx, gy in [(0,-3),(1,-3),(2,-2),(3,-1),(3,0),(3,1),(2,2),(1,3),(5,-2),(6,0),(5,2)]:
            draw_px(d, cx + gx * px, cy + gy * px, px, (245, 158, 11, 255))
        for gx, gy in [(0,-2),(1,-1),(2,0),(1,1),(0,2)]:
            draw_px(d, cx + gx * px, cy + gy * px, px, (255, 255, 255, 255))
    else:
        for gx, gy in [(2,-2),(4,0),(3,2)]:
            draw_px(d, cx + gx * px, cy + gy * px, px, (245, 158, 11, 180))


def draw_shove_fx(d, ox, oy, strong=True):
    px = 8
    cx, cy = ox + 286, oy + 150
    if strong:
        for lx, ly, lw in [(18, 120, 52), (14, 150, 62), (22, 180, 46)]:
            d.rectangle([ox + lx, oy + ly, ox + lx + lw, oy + ly + 6], fill=(255, 255, 255, 235))
        for gx, gy in [(0,-4),(1,-3),(2,-2),(3,-1),(3,0),(3,1),(2,2),(1,3),(0,4),(5,-3),(6,0),(5,3)]:
            draw_px(d, cx + gx * px, cy + gy * px, px, (220, 38, 38, 255))
        for gx, gy in [(0,-2),(1,-1),(2,0),(1,1),(0,2)]:
            draw_px(d, cx + gx * px, cy + gy * px, px, (254, 240, 138, 255))
    else:
        for gx, gy in [(3,-2),(5,0),(3,2)]:
            draw_px(d, cx + gx * px, cy + gy * px, px, (220, 38, 38, 180))


sc_m = TARGET_H / om[0].height
sc_o1 = TARGET_H / o1[0].height
sc_gb = TARGET_H / gb[1].height

# Row 0: Derechazo de Guante Negro
r0_plan = [
    (om[0], sc_m, -6, 0, None),
    (o1[1], sc_o1, -14, 0, None),
    (om[1], sc_m,  18, 0, "p_strong"),
    (om[1], sc_m,  22, 0, "p_fade"),
    (om[2], sc_m,   6, 0, None),
    (om[5], sc_m,   0, 0, None),
]
# Row 1: Patada de Bota Pesada (abre espacio)
r1_plan = [
    (om[2], sc_m, -8, 0, None),
    (jp[1], TARGET_H / jp[1].height, -6, 0, None),
    (om[3], sc_m,  18, 0, "b_strong"),
    (om[3], sc_m,  22, 0, "b_fade"),
    (om[4], sc_m,   6, 0, None),
    (om[5], sc_m,   0, 0, None),
]
# Row 2: Embestida Pesada / Remate de Saco (derriba y aleja)
r2_plan = [
    (gb[2], sc_gb, -16, 0, None),
    (gb[1], sc_gb,  -4, 0, None),
    (gb[3], sc_gb,  22, 0, "s_strong"),
    (gb[0], sc_gb,  24, 0, "s_fade"),
    (om[4], sc_m,    6, 0, None),
    (om[5], sc_m,    0, 0, None),
]

for r_idx, plan in enumerate([r0_plan, r1_plan, r2_plan]):
    for c_idx, (spr, sc, dx, dy, fx) in enumerate(plan):
        ox, oy = c_idx * MCW, r_idx * CH
        place_melee(spr, ox, oy, scale=sc, dx=dx, dy=dy)
        if fx == "p_strong":
            draw_punch_fx(mdraw, ox, oy, True)
        elif fx == "p_fade":
            draw_punch_fx(mdraw, ox, oy, False)
        elif fx == "b_strong":
            draw_boot_fx(mdraw, ox, oy, True)
        elif fx == "b_fade":
            draw_boot_fx(mdraw, ox, oy, False)
        elif fx == "s_strong":
            draw_shove_fx(mdraw, ox, oy, True)
        elif fx == "s_fade":
            draw_shove_fx(mdraw, ox, oy, False)

melee_sheet.save(os.path.join(PLAYER_DIR, "santaclo_melee.png"))

melee_frames_meta = []
melee_durs = []
for r_idx in range(3):
    for c_idx in range(6):
        idx = r_idx * 6 + c_idx
        cx, cy = c_idx * MCW, r_idx * CH
        cell = melee_sheet.crop((cx, cy, cx + MCW, cy + CH))
        bb = cell.getbbox() or (40, 30, MCW - 40, GROUND_Y)
        fx, fy, fx2, fy2 = bb
        fw, fh = fx2 - fx, fy2 - fy
        dur = 4 if r_idx < 2 else (5 if c_idx in (0, 2, 3) else 4)
        melee_durs.append(dur)
        melee_frames_meta.append({
            "index": idx, "col": c_idx, "row": r_idx,
            "cellX": cx, "cellY": cy, "cellW": MCW, "cellH": CH,
            "x": cx + fx, "y": cy + fy, "w": fw, "h": fh,
            "anchorX": fw // 2, "anchorY": fh - 1, "groundY": GROUND_Y,
            "centerX": cx + fx + fw // 2, "durationTicks": dur,
        })

melee_meta = {
    "id": "santaclo_melee",
    "image": "/assets/sprites/player/santaclo_melee.png",
    "cols": 6, "rows": 3, "totalFrames": 18,
    "cellWidth": MCW, "cellHeight": CH,
    "width": MCW * 6, "height": CH * 3,
    "frameDurations": melee_durs,
    "frames": melee_frames_meta,
}
with open(os.path.join(PLAYER_DIR, "santaclo_melee.meta.json"), "w") as mf:
    json.dump(melee_meta, mf, indent=2)


# ═══════════════════════════════════════════════════════════════════════
# 2. CLEAN 1-HAND BASE + 7 1H WEAPONS (5x1, 2000x320, cw=400)
# ═══════════════════════════════════════════════════════════════════════
CW1 = 400
one_hand_cells = []
for i in range(5):
    cell = Image.new("RGBA", (CW1, CH), (0, 0, 0, 0))
    spr = o1[i]
    nw = int(round(spr.width * sc_o1))
    nh = int(round(spr.height * sc_o1))
    r = spr.resize((nw, nh), Image.NEAREST)
    ox = max(8, 150 - nw // 2 + (14 if i == 3 else 0))
    oy = GROUND_Y - nh
    cell.alpha_composite(r, (ox, oy))
    one_hand_cells.append(cell)

# Save clean santaclo_one_hand_attack.png (no stray AI gray lines)
clean_1h_sheet = Image.new("RGBA", (CW1 * 5, CH), (0, 0, 0, 0))
oh_metas = []
for i, c in enumerate(one_hand_cells):
    clean_1h_sheet.alpha_composite(c, (i * CW1, 0))
    bb = c.getbbox() or (40, 30, 260, GROUND_Y)
    fx, fy, fx2, fy2 = bb
    fw, fh = fx2 - fx, fy2 - fy
    oh_metas.append({
        "index": i, "col": i, "row": 0,
        "cellX": i * CW1, "cellY": 0, "cellW": CW1, "cellH": CH,
        "x": i * CW1 + fx, "y": fy, "w": fw, "h": fh,
        "anchorX": fw // 2, "anchorY": fh - 1, "groundY": GROUND_Y,
        "centerX": i * CW1 + fx + fw // 2, "durationTicks": 4,
    })
clean_1h_sheet.save(os.path.join(PLAYER_DIR, "santaclo_one_hand_attack.png"))
oh_meta = {
    "id": "santaclo_one_hand_attack",
    "image": "/assets/sprites/player/santaclo_one_hand_attack.png",
    "cols": 5, "rows": 1, "totalFrames": 5,
    "cellWidth": CW1, "cellHeight": CH,
    "width": CW1 * 5, "height": CH,
    "frameDurations": [4, 4, 4, 4, 4],
    "frames": oh_metas,
}
with open(os.path.join(PLAYER_DIR, "santaclo_one_hand_attack.meta.json"), "w") as mf:
    json.dump(oh_meta, mf, indent=2)

ONE_HAND_POSES = [
    (222, 166, -40),   # F0: guardia
    (224, 168, -72),   # F1: preparación
    (248, 108, -32),   # F2: alzada arriba-adelante
    (272, 152,   4),   # F3: IMPACTO frontal
    (226, 172, -32),   # F4: recuperación
]
ONE_HAND_WEAPONS = {
    "Katana":     {"scale": 4.0, "pivot": (0.14, 0.55), "arc": ((226, 232, 240, 255), (255, 255, 255, 255))},
    "Machete":    {"scale": 4.2, "pivot": (0.16, 0.58), "arc": ((245, 158, 11, 255), (255, 255, 255, 255))},
    "Knife":      {"scale": 4.6, "pivot": (0.18, 0.55), "arc": ((226, 232, 240, 255), (255, 255, 255, 255))},
    "Baton":      {"scale": 4.2, "pivot": (0.16, 0.55), "arc": ((148, 163, 184, 255), (241, 245, 249, 255))},
    "ShockBaton": {"scale": 4.2, "pivot": (0.16, 0.55), "arc": ((34, 211, 238, 255), (224, 242, 254, 255))},
    "Whip":       {"scale": 4.0, "pivot": (0.15, 0.55), "arc": ((249, 115, 22, 255), (254, 240, 138, 255))},
    "CueStick":   {"scale": 3.7, "pivot": (0.20, 0.55), "arc": ((217, 119, 6, 255), (254, 249, 195, 255))},
}

prev_1h = []
for wname, cfg in ONE_HAND_WEAPONS.items():
    wpn = load_weapon(wname, cfg["scale"])
    sh = Image.new("RGBA", (CW1 * 5, CH), (0, 0, 0, 0))
    for i, (hx, hy, deg) in enumerate(ONE_HAND_POSES):
        cell = one_hand_cells[i].copy()
        d = ImageDraw.Draw(cell)
        if i == 3:
            draw_pixel_arc(d, 222, 154, 128, -68, 36, cfg["arc"][0], cfg["arc"][1], px=8, steps=42)
        elif i == 2:
            draw_pixel_arc(d, 214, 146, 116, -96, -24, cfg["arc"][0], cfg["arc"][1], px=6, steps=24)
        place_weapon_rotated(cell, wpn, hx, hy, deg, pivot_ratio=cfg["pivot"])
        cell.alpha_composite(GLOVE, (hx - GLOVE.width // 2, hy - GLOVE.height // 2))
        sh.alpha_composite(cell, (i * CW1, 0))
    sh.save(os.path.join(PLAYER_DIR, f"santaclo_{wname.lower()}_attack.png"))
    prev_1h.append((wname, sh))


# ═══════════════════════════════════════════════════════════════════════
# 3. CLEAN 2-HAND BASE (5x1, 2000x320, cw=400) + 12 2H WEAPONS
#    (Santaclo uses 5 frames for twoHand in CharacterData/ArenaCanvas)
# ═══════════════════════════════════════════════════════════════════════
CW2 = 400
sc_o2 = TARGET_H / o2[0].height
two_hand_cells = []
for i in range(5):
    cell = Image.new("RGBA", (CW2, CH), (0, 0, 0, 0))
    spr = o2[i]
    sc = sc_o2
    nw = int(round(spr.width * sc))
    nh = int(round(spr.height * sc))
    if nh > GROUND_Y - 12:
        s2 = (GROUND_Y - 12) / nh
        nw, nh = int(round(nw * s2)), int(round(nh * s2))
    r = spr.resize((nw, nh), Image.NEAREST)
    ox = max(8, 150 - nw // 2 + (14 if i == 3 else 0))
    oy = GROUND_Y - nh
    cell.alpha_composite(r, (ox, oy))
    two_hand_cells.append(cell)

clean_2h_sheet = Image.new("RGBA", (CW2 * 5, CH), (0, 0, 0, 0))
th_metas = []
for i, c in enumerate(two_hand_cells):
    clean_2h_sheet.alpha_composite(c, (i * CW2, 0))
    bb = c.getbbox() or (40, 30, 260, GROUND_Y)
    fx, fy, fx2, fy2 = bb
    fw, fh = fx2 - fx, fy2 - fy
    th_metas.append({
        "index": i, "col": i, "row": 0,
        "cellX": i * CW2, "cellY": 0, "cellW": CW2, "cellH": CH,
        "x": i * CW2 + fx, "y": fy, "w": fw, "h": fh,
        "anchorX": fw // 2, "anchorY": fh - 1, "groundY": GROUND_Y,
        "centerX": i * CW2 + fx + fw // 2, "durationTicks": 4,
    })
clean_2h_sheet.save(os.path.join(PLAYER_DIR, "santaclo_two_hand_attack.png"))
th_meta = {
    "id": "santaclo_two_hand_attack",
    "image": "/assets/sprites/player/santaclo_two_hand_attack.png",
    "cols": 5, "rows": 1, "totalFrames": 5,
    "cellWidth": CW2, "cellHeight": CH,
    "width": CW2 * 5, "height": CH,
    "frameDurations": [4, 4, 4, 4, 4],
    "frames": th_metas,
}
with open(os.path.join(PLAYER_DIR, "santaclo_two_hand_attack.meta.json"), "w") as mf:
    json.dump(th_meta, mf, indent=2)

TWO_HAND_POSES = [
    ((186, 174), (212, 170), -48),   # F0: guardia pesada
    ((136, 78),  (162, 72),  -122),  # F1: levantado atrás
    ((168, 66),  (192, 66),  -96),   # F2: sobre la cabeza
    ((208, 224), (230, 228),  30),   # F3: IMPACTO aplastante al suelo/frente
    ((196, 178), (220, 174), -34),   # F4: recuperación
]
TWO_HAND_WEAPONS = {
    "Axe":      {"scale": 4.0, "pivot": (0.16, 0.55), "arc": ((239, 68, 68, 255), (254, 240, 138, 255))},
    "Bat":      {"scale": 4.1, "pivot": (0.16, 0.55), "arc": ((245, 158, 11, 255), (255, 255, 255, 255))},
    "LeadPipe": {"scale": 4.0, "pivot": (0.16, 0.55), "arc": ((148, 163, 184, 255), (255, 255, 255, 255))},
    "Hammer":   {"scale": 4.1, "pivot": (0.18, 0.55), "arc": ((249, 115, 22, 255), (254, 240, 138, 255))},
    "Chainsaw": {"scale": 3.8, "pivot": (0.22, 0.58), "arc": ((239, 68, 68, 255), (254, 240, 138, 255))},
    "Chain":    {"scale": 4.0, "pivot": (0.18, 0.55), "arc": ((148, 163, 184, 255), (241, 245, 249, 255))},
    "Flagpole": {"scale": 3.6, "pivot": (0.22, 0.55), "arc": ((245, 158, 11, 255), (255, 255, 255, 255))},
    "Chair":    {"scale": 3.8, "pivot": (0.28, 0.62), "arc": ((217, 119, 6, 255), (254, 249, 195, 255))},
    "Pipe":     {"scale": 4.0, "pivot": (0.16, 0.55), "arc": ((249, 115, 22, 255), (255, 255, 255, 255))},
    "Bottle":   {"scale": 4.4, "pivot": (0.22, 0.62), "arc": ((34, 197, 94, 255), (220, 252, 231, 255))},
    "Teapot":   {"scale": 4.1, "pivot": (0.25, 0.55), "arc": ((226, 232, 240, 255), (255, 255, 255, 255))},
    "Pillow":   {"scale": 3.9, "pivot": (0.28, 0.55), "arc": ((241, 245, 249, 255), (255, 255, 255, 255))},
}

prev_2h = []
for wname, cfg in TWO_HAND_WEAPONS.items():
    wpn = load_weapon(wname, cfg["scale"])
    sh = Image.new("RGBA", (CW2 * 5, CH), (0, 0, 0, 0))
    for i, ((rx, ry), (fx, fy), deg) in enumerate(TWO_HAND_POSES):
        cell = two_hand_cells[i].copy()
        d = ImageDraw.Draw(cell)
        if i == 3:
            draw_pixel_arc(d, 200, 166, 142, -92, 46, cfg["arc"][0], cfg["arc"][1], px=9, steps=46)
        place_weapon_rotated(cell, wpn, rx, ry, deg, pivot_ratio=cfg["pivot"])
        cell.alpha_composite(GLOVE, (rx - GLOVE.width // 2, ry - GLOVE.height // 2))
        cell.alpha_composite(GLOVE, (fx - GLOVE.width // 2, fy - GLOVE.height // 2))
        sh.alpha_composite(cell, (i * CW2, 0))
    sh.save(os.path.join(PLAYER_DIR, f"santaclo_{wname.lower()}_attack.png"))
    if wname in ("Axe", "Bat", "Hammer", "Chainsaw", "Chair"):
        prev_2h.append((wname, sh))


# ═══════════════════════════════════════════════════════════════════════
# 4. STEEL SWORD COMBO (4x4 = 16 cells, 420x320 -> 1680x1280)
# ═══════════════════════════════════════════════════════════════════════
def make_steel_sword_sprite() -> Image.Image:
    w, h = 44, 14
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 5, 11, 8], fill=(0, 0, 0, 255))
    d.rectangle([10, 1, 14, 12], fill=(0, 0, 0, 255))
    d.rectangle([13, 3, 41, 10], fill=(0, 0, 0, 255))
    d.rectangle([41, 4, 43, 9], fill=(0, 0, 0, 255))
    d.rectangle([1, 6, 10, 7], fill=(120, 72, 36, 255))
    d.rectangle([11, 2, 13, 11], fill=(217, 155, 38, 255))
    d.rectangle([14, 4, 40, 6], fill=(241, 245, 249, 255))
    d.rectangle([14, 7, 40, 9], fill=(148, 163, 184, 255))
    d.rectangle([40, 5, 42, 8], fill=(248, 250, 252, 255))
    return im.resize((w * 4, h * 4), Image.NEAREST)


sword_wpn = make_steel_sword_sprite()
SW_CW, SW_CH = 420, CH
sword_sheet = Image.new("RGBA", (SW_CW * 4, SW_CH * 4), (0, 0, 0, 0))

# Build poses reusing clean 1H/2H cells
sword_specs = {
    0:  (two_hand_cells[0], (192, 172), (216, 168), -44, None),
    1:  (two_hand_cells[1], (142, 84),  (166, 78), -114, None),
    2:  (two_hand_cells[2], (174, 72),  (196, 72),  -96, None),
    3:  (two_hand_cells[1], (142, 84),  (166, 78), -114, None),
    4:  (one_hand_cells[3], (244, 152), (266, 154),   4, "horiz"),
    5:  (one_hand_cells[2], (236, 128), (258, 124), -24, "diag"),
    6:  (two_hand_cells[3], (216, 220), (238, 224),  36, "low"),
    7:  (two_hand_cells[4], (200, 178), (222, 174), -34, None),
    8:  (two_hand_cells[0], (192, 172), (216, 168), -44, None),
    9:  (two_hand_cells[1], (142, 84),  (166, 78), -114, None),
    10: (two_hand_cells[3], (224, 214), (246, 218),  12, "horiz"),
    11: (two_hand_cells[4], (200, 178), (222, 174), -34, None),
    12: (two_hand_cells[3], (222, 212), (244, 216),  22, "finisher"),
    13: (two_hand_cells[3], (216, 220), (238, 224),  40, "low"),
    14: (two_hand_cells[4], (200, 178), (222, 174), -34, None),
    15: (two_hand_cells[0], (192, 172), (216, 168), -44, None),
}

for idx, (base_c, (rx, ry), (fx, fy), deg, arc_kind) in sword_specs.items():
    r, c = divmod(idx, 4)
    cell = Image.new("RGBA", (SW_CW, SW_CH), (0, 0, 0, 0))
    cell.alpha_composite(base_c, (10, 0))
    d = ImageDraw.Draw(cell)
    if arc_kind == "horiz":
        draw_pixel_arc(d, 216, 152, 146, -42, 36, (203, 213, 225, 255), (255, 255, 255, 255), px=9, steps=42)
    elif arc_kind == "diag":
        draw_pixel_arc(d, 210, 144, 148, -82, 22, (245, 158, 11, 255), (255, 255, 255, 255), px=9, steps=44)
    elif arc_kind == "finisher":
        draw_pixel_arc(d, 210, 168, 152, -98, 46, (239, 68, 68, 255), (254, 240, 138, 255), px=10, steps=48)
    elif arc_kind == "low":
        draw_pixel_arc(d, 210, 198, 128, -10, 58, (203, 213, 225, 210), (255, 255, 255, 220), px=7, steps=28)
    place_weapon_rotated(cell, sword_wpn, rx, ry, deg, pivot_ratio=(0.15, 0.55))
    cell.alpha_composite(GLOVE, (rx - GLOVE.width // 2, ry - GLOVE.height // 2))
    cell.alpha_composite(GLOVE, (fx - GLOVE.width // 2, fy - GLOVE.height // 2))
    sword_sheet.alpha_composite(cell, (c * SW_CW, r * SW_CH))

sword_sheet.save(os.path.join(PLAYER_DIR, "santaclo_steel_sword_combo.png"))

# Update frameMeta.json with all 3 Santaclo sheets
with open(FRAME_META_PATH) as f:
    fm = json.load(f)
fm["santaclo_melee"] = melee_meta
fm["santaclo_one_hand_attack"] = oh_meta
fm["santaclo_two_hand_attack"] = th_meta
with open(FRAME_META_PATH, "w") as f:
    json.dump(fm, f, indent=2)

# Visual preview (4x3 = 12 representative frames: 3 combo hits + 3 1H + 3 2H + 3 Sword!)
PW, PH = 265, 210
samples = [
    ("Combo 1: Derechazo", melee_sheet.crop((MCW * 2, 0, MCW * 3, CH))),
    ("Combo 2: Patada Bota", melee_sheet.crop((MCW * 2, CH, MCW * 3, CH * 2))),
    ("Combo 3: Remate Saco", melee_sheet.crop((MCW * 2, CH * 2, MCW * 3, CH * 3))),
    ("1H: Katana", prev_1h[0][1].crop((CW1 * 3, 0, CW1 * 4, CH))),
    ("1H: Machete", prev_1h[1][1].crop((CW1 * 3, 0, CW1 * 4, CH))),
    ("1H: ShockBaton", prev_1h[4][1].crop((CW1 * 3, 0, CW1 * 4, CH))),
    ("2H: Axe", prev_2h[0][1].crop((CW2 * 3, 0, CW2 * 4, CH))),
    ("2H: Bat", prev_2h[1][1].crop((CW2 * 3, 0, CW2 * 4, CH))),
    ("2H: Chainsaw", prev_2h[3][1].crop((CW2 * 3, 0, CW2 * 4, CH))),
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
    dc.text((x0 + 8, y0 + 6), f"Santaclo {lbl}", fill=(15, 23, 42, 255))
    sc = (PH - 28) / cell.height
    th = cell.resize((int(round(cell.width * sc)), int(round(cell.height * sc))), Image.NEAREST)
    contact.alpha_composite(th, (x0 + (PW - th.width) // 2, y0 + 22))

contact.save(os.path.join(ART_DIR, "preview_santaclo_block3.png"))
print("Generated Santaclo Block 3 (melee 6x3 + 7 1H + 12 2H + Steel Sword 4x4 + preview)!")
