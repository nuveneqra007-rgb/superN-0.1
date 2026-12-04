#!/usr/bin/env python3
"""
build_ninja_two_hand_and_sword.py — Reconstruye las 12 hojas de ataque a dos manos
del Ninja (Axe, Bat, LeadPipe, Hammer, Chainsaw, Chain, Flagpole, Chair, Pipe, Bottle,
Teapot, Pillow) + la Espada de Acero (ninja_steel_sword_combo.png 4x4) en estética
100% Superfighters usando el Ninja original (two_hand_attack.png / one_hand_attack.png)
y los sprites reales de public/assets/weapons/*.png.
"""
from PIL import Image, ImageDraw
import numpy as np
import json
import os

ROOT = "/home/fsoysaity/Documentos/superN-0.1"
WPN_DIR = os.path.join(ROOT, "public/assets/weapons")
PLAYER_DIR = os.path.join(ROOT, "public/assets/sprites/player")
FRAME_META_PATH = os.path.join(ROOT, "src/data/frameMeta.json")
ART_DIR = "/home/fsoysaity/.gemini/antigravity/brain/8c263a5b-1cca-4955-8c54-b1584580e5d1"

two_hand = Image.open(os.path.join(PLAYER_DIR, "two_hand_attack.png")).convert("RGBA")
one_hand = Image.open(os.path.join(PLAYER_DIR, "one_hand_attack.png")).convert("RGBA")

TH_HANDS = [
    (133, 154),  # F0: Guard
    (126, 22),   # F1: Overhead windup
    (132, 74),   # F2: Downswing active
    (145, 244),  # F3: Low ground slam
    (121, 98),   # F4: Rise
    (134, 170),  # F5: Recovery
]

OH_HANDS = [
    (178, 152),  # F0: Guard
    (192, 92),   # F1: Windup high
    (184, 115),  # F2: Active forward
    (160, 161),  # F3: Follow low
    (181, 156),  # F4: Recovery
]


def draw_px(draw, x, y, px, color):
    draw.rectangle([x, y, x + px - 1, y + px - 1], fill=color)


def draw_crescent(cell, cx, cy, radius, deg_start, deg_end, outer_col, inner_col, px=6, thickness=2):
    d = ImageDraw.Draw(cell)
    steps = max(28, int(abs(deg_end - deg_start) / 2))
    for i in range(steps + 1):
        t = i / steps
        ang = np.deg2rad(deg_start + (deg_end - deg_start) * t)
        w = max(1, int(round(thickness * np.sin(t * np.pi))))
        for dr in range(-w, w + 1):
            r = radius + dr * (px * 0.85)
            rx = int(round((cx + np.cos(ang) * r) / px)) * px
            ry = int(round((cy + np.sin(ang) * r) / px)) * px
            draw_px(d, rx, ry, px, inner_col if abs(dr) < w else outer_col)


def draw_sparks(cell, cx, cy, colors, offsets, px=6):
    d = ImageDraw.Draw(cell)
    for i, (dx, dy) in enumerate(offsets):
        draw_px(d, int(cx + dx * px), int(cy + dy * px), px, colors[i % len(colors)])


def place_weapon(cell, wpn_scaled, hx, hy, angle_deg, grip_x_ratio=0.16, grip_y_ratio=0.5):
    ww, wh = wpn_scaled.size
    gx = int(round(ww * grip_x_ratio))
    gy = int(round(wh * grip_y_ratio))
    pad = max(ww, wh) * 2 + 24
    tmp = Image.new("RGBA", (pad, pad), (0, 0, 0, 0))
    cx, cy = pad // 2, pad // 2
    tmp.alpha_composite(wpn_scaled, (cx - gx, cy - gy))
    rot = tmp.rotate(-angle_deg, resample=Image.NEAREST, center=(cx, cy))
    cell.alpha_composite(rot, (hx - cx, hy - cy))


def hand_overlay(base_cell, hx, hy, radius=24):
    x0, y0 = max(0, hx - radius), max(0, hy - radius)
    x1, y1 = min(base_cell.width, hx + radius), min(base_cell.height, hy + radius)
    crop = base_cell.crop((x0, y0, x1, y1)).copy()
    arr = np.array(crop)
    r, g, b, a = arr[:,:,0], arr[:,:,1], arr[:,:,2], arr[:,:,3]
    keep = (a > 100) & (r > 160) & (g > 90) & (b < 180)
    arr[~keep] = [0, 0, 0, 0]
    return Image.fromarray(arr, "RGBA"), (x0, y0)


# ── 1. BUILD ALL 12 NINJA TWO-HAND ATTACK SHEETS ──
SPECS_2H = [
    {"name": "Axe",      "file": "ninja_axe_attack.png",      "cw": 500, "ch": 360, "src": "th", "frames": [1, 2, 3], "angles": [-135, 12, 22],  "scale": 4.6, "grip": 0.14, "fx": "slam_orange"},
    {"name": "Bat",      "file": "ninja_bat_attack.png",      "cw": 460, "ch": 340, "src": "oh", "frames": [1, 2, 3], "angles": [-122, 4, 52],   "scale": 4.8, "grip": 0.14, "fx": "bat_amber"},
    {"name": "LeadPipe", "file": "ninja_leadpipe_attack.png", "cw": 480, "ch": 360, "src": "th", "frames": [1, 2, 3], "angles": [-135, 10, 20],  "scale": 4.6, "grip": 0.15, "fx": "slam_steel"},
    {"name": "Hammer",   "file": "ninja_hammer_attack.png",   "cw": 480, "ch": 380, "src": "th", "frames": [1, 2, 3], "angles": [-135, 14, 24],  "scale": 4.8, "grip": 0.14, "fx": "slam_orange"},
    {"name": "Chainsaw", "file": "ninja_chainsaw_attack.png", "cw": 500, "ch": 290, "src": "oh", "frames": [0, 2, 3], "angles": [-20, 2, 18],    "scale": 4.5, "grip": 0.18, "fx": "chainsaw"},
    {"name": "Chain",    "file": "ninja_chain_attack.png",    "cw": 560, "ch": 380, "src": "th", "frames": [1, 2, 3], "angles": [-130, 6, 30],   "scale": 4.6, "grip": 0.20, "fx": "chain"},
    {"name": "Flagpole", "file": "ninja_flagpole_attack.png", "cw": 560, "ch": 360, "src": "th", "frames": [1, 2, 3], "angles": [-130, 8, 22],   "scale": 4.6, "grip": 0.12, "fx": "flagpole"},
    {"name": "Chair",    "file": "ninja_chair_attack.png",    "cw": 560, "ch": 400, "src": "th", "frames": [1, 2, 3], "angles": [-110, 22, 48],  "scale": 4.6, "grip": 0.28, "fx": "chair"},
    {"name": "Pipe",     "file": "ninja_pipe_attack.png",     "cw": 480, "ch": 360, "src": "th", "frames": [1, 2, 3], "angles": [-132, 8, 20],   "scale": 4.6, "grip": 0.15, "fx": "slam_orange"},
    {"name": "Bottle",   "file": "ninja_bottle_attack.png",   "cw": 520, "ch": 360, "src": "th", "frames": [1, 2, 3], "angles": [-120, 12, 32],  "scale": 4.6, "grip": 0.30, "fx": "bottle"},
    {"name": "Teapot",   "file": "ninja_teapot_attack.png",   "cw": 560, "ch": 360, "src": "th", "frames": [1, 2, 3], "angles": [-115, 16, 36],  "scale": 4.6, "grip": 0.35, "fx": "teapot"},
    {"name": "Pillow",   "file": "ninja_pillow_attack.png",   "cw": 540, "ch": 320, "src": "oh", "frames": [1, 2, 3], "angles": [-118, 8, 45],   "scale": 4.6, "grip": 0.25, "fx": "pillow"},
]

all_meta = json.load(open(FRAME_META_PATH))
built_2h = []

for spec in SPECS_2H:
    cw, ch = spec["cw"], spec["ch"]
    sheet = Image.new("RGBA", (cw * 3, ch), (0, 0, 0, 0))
    wpn_raw = Image.open(os.path.join(WPN_DIR, f"{spec['name']}.png")).convert("RGBA")
    wpn_crop = wpn_raw.crop(wpn_raw.getbbox())
    sc = spec["scale"]
    wpn_scaled = wpn_crop.resize(
        (max(1, int(round(wpn_crop.width * sc))), max(1, int(round(wpn_crop.height * sc)))),
        Image.NEAREST,
    )

    ninja_ox = int(cw * 0.24)
    ninja_oy = ch - 290
    src_sheet = two_hand if spec["src"] == "th" else one_hand
    hands_tbl = TH_HANDS if spec["src"] == "th" else OH_HANDS

    for idx, bf in enumerate(spec["frames"]):
        cell = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        base_cell = src_sheet.crop((bf * 220, 0, (bf + 1) * 220, 290))
        hxl, hyl = hands_tbl[bf]
        hx, hy = ninja_ox + hxl, ninja_oy + hyl
        ang = spec["angles"][idx]

        cell.alpha_composite(base_cell, (ninja_ox, ninja_oy))
        place_weapon(cell, wpn_scaled, hx, hy, ang, spec["grip"])
        ov, (ovx, ovy) = hand_overlay(base_cell, hxl, hyl)
        cell.alpha_composite(ov, (ninja_ox + ovx, ninja_oy + ovy))

        # Crisp Superfighters pixel-art impact FX on active F1 (and subtle ground hit on F2)
        fx = spec["fx"]
        if idx == 1:
            if fx == "slam_orange":
                draw_crescent(cell, hx + 12, hy + 48, 138, -88, 48, (249, 115, 22, 255), (255, 255, 255, 255), px=6, thickness=2)
            elif fx == "slam_steel":
                draw_crescent(cell, hx + 12, hy + 48, 134, -85, 46, (148, 163, 184, 255), (255, 255, 255, 255), px=6, thickness=2)
            elif fx == "bat_amber":
                draw_crescent(cell, hx - 8, hy + 10, 128, -76, 52, (245, 158, 11, 255), (255, 255, 255, 255), px=6, thickness=2)
            elif fx == "chainsaw":
                draw_sparks(cell, hx + 148, hy + 4, [(250, 204, 21, 255), (249, 115, 22, 255), (255, 255, 255, 255)],
                            [(0,0),(2,-2),(4,-1),(3,2),(5,0),(1,-4),(6,-3),(5,3),(2,4),(7,1)])
            elif fx == "chain":
                draw_crescent(cell, hx + 18, hy + 42, 152, -84, 54, (56, 189, 248, 255), (226, 232, 240, 255), px=6, thickness=2)
            elif fx == "flagpole":
                draw_crescent(cell, hx + 14, hy + 44, 158, -86, 48, (239, 68, 68, 255), (255, 255, 255, 255), px=6, thickness=2)
            elif fx == "chair":
                draw_crescent(cell, hx + 12, hy + 46, 136, -84, 50, (217, 119, 6, 255), (254, 243, 199, 255), px=6, thickness=2)
            elif fx == "bottle":
                draw_crescent(cell, hx + 10, hy + 42, 124, -80, 48, (34, 197, 94, 255), (220, 252, 231, 255), px=6, thickness=2)
                draw_sparks(cell, hx + 120, hy + 42, [(34, 197, 94, 255), (255, 255, 255, 255)], [(0,-2),(2,0),(1,3),(4,-1),(3,2)])
            elif fx == "teapot":
                draw_crescent(cell, hx + 10, hy + 42, 126, -80, 48, (56, 189, 248, 255), (255, 255, 255, 255), px=6, thickness=2)
                draw_sparks(cell, hx + 122, hy + 38, [(224, 242, 254, 255), (255, 255, 255, 255)], [(0,-3),(2,-2),(4,0),(3,2),(5,-1)])
            elif fx == "pillow":
                draw_crescent(cell, hx - 6, hy + 10, 116, -72, 48, (226, 232, 240, 255), (255, 255, 255, 255), px=6, thickness=2)
                draw_sparks(cell, hx + 105, hy + 4, [(255, 255, 255, 255), (226, 232, 240, 255)], [(0,-4),(3,-2),(5,0),(2,3),(6,-3),(4,4)])
        elif idx == 2 and fx in ("slam_orange", "slam_steel", "bottle", "pillow"):
            cols = (
                [(34, 197, 94, 220), (255, 255, 255, 220)] if fx == "bottle"
                else [(255, 255, 255, 220), (226, 232, 240, 220)] if fx == "pillow"
                else [(249, 115, 22, 220), (200, 195, 190, 220)]
            )
            draw_sparks(cell, hx + 86, ch - 24, cols, [(-2,-1),(0,-3),(2,-2),(4,0),(6,-2)])

        sheet.alpha_composite(cell, (idx * cw, 0))

    sheet.save(os.path.join(PLAYER_DIR, spec["file"]))
    sheet_id = spec["file"].replace(".png", "")
    if sheet_id in all_meta:
        entry = all_meta[sheet_id]
        ground_y = ch - 16
        durs = entry.get("frameDurations", [3, 4, 4])
        new_frames = []
        for i in range(3):
            cx0 = i * cw
            c_img = sheet.crop((cx0, 0, cx0 + cw, ch))
            bb = c_img.getbbox() or (0, 0, cw, ch)
            new_frames.append({
                "index": i,
                "x": cx0 + bb[0], "y": bb[1],
                "w": bb[2] - bb[0], "h": bb[3] - bb[1],
                "anchorX": max(0, (cw // 2) - bb[0]),
                "anchorY": max(0, ground_y - bb[1]),
                "cellX": cx0, "cellY": 0, "cellW": cw, "cellH": ch,
                "groundY": ground_y, "centerX": cw // 2,
                "durationTicks": durs[i] if i < len(durs) else 4,
            })
        entry["frames"] = new_frames
        mf_path = os.path.join(PLAYER_DIR, f"{sheet_id}.meta.json")
        if os.path.exists(mf_path):
            with open(mf_path, "w") as mf:
                json.dump(entry, mf, indent=2)
    built_2h.append((spec, sheet))
    print(f"[WRITE 2H] {spec['file']} ({sheet.size[0]}x{sheet.size[1]})")

with open(FRAME_META_PATH, "w") as f:
    json.dump(all_meta, f, indent=2)

# ── 2. BUILD ESPADA DE ACERO (ninja_steel_sword_combo.png, 4x4, 320x290/celda) ──
# Tint Katana.png into crisp polished steel-silver/blue blade so Espada de Acero looks distinct from Katana!
kat_raw = Image.open(os.path.join(WPN_DIR, "Katana.png")).convert("RGBA")
kat_crop = kat_raw.crop(kat_raw.getbbox())
karr = np.array(kat_crop)
# Tint golden hilt/guard into dark steel-blue & brighten blade to crisp silver-steel
r, g, b, a = karr[:,:,0], karr[:,:,1], karr[:,:,2], karr[:,:,3]
gold_hilt = (a > 100) & (r > 150) & (g > 80) & (b < 100)
karr[gold_hilt] = [56, 140, 210, 255]
steel_sword_scaled = Image.fromarray(karr, "RGBA").resize(
    (int(round(kat_crop.width * 4.4)), int(round(kat_crop.height * 4.4))),
    Image.NEAREST,
)

SCW, SCH = 320, 290
sword_sheet = Image.new("RGBA", (SCW * 4, SCH * 4), (0, 0, 0, 0))

def make_sword_cell(src_kind, bf, ang, fx_kind=None, drop_y=0):
    cell = Image.new("RGBA", (SCW, SCH), (0, 0, 0, 0))
    src = two_hand if src_kind == "th" else one_hand
    htbl = TH_HANDS if src_kind == "th" else OH_HANDS
    base = src.crop((bf * 220, 0, (bf + 1) * 220, 290))
    if drop_y > 0:
        # Crouched/sliding low stance
        up = base.crop((0, 45, 220, 180))
        lg = base.crop((0, 180, 220, 276)).resize((220, 56), Image.NEAREST)
        base_low = Image.new("RGBA", (220, 290), (0, 0, 0, 0))
        base_low.alpha_composite(lg, (0, 274 - 56))
        base_low.alpha_composite(up, (0, 274 - 56 - 122))
        base = base_low
    ox, oy = 18, 0
    hxl, hyl = htbl[bf]
    if drop_y > 0:
        hyl += 36
    hx, hy = ox + hxl, oy + hyl
    cell.alpha_composite(base, (ox, oy))
    place_weapon(cell, steel_sword_scaled, hx, hy, ang, 0.16)
    ov, (ovx, ovy) = hand_overlay(base, hxl, min(285, hyl))
    cell.alpha_composite(ov, (ox + ovx, oy + ovy))

    if fx_kind == "horiz":
        draw_crescent(cell, hx - 12, hy + 8, 108, -78, 52, (56, 189, 248, 255), (240, 249, 255, 255), px=6, thickness=2)
    elif fx_kind == "cleave":
        draw_crescent(cell, hx + 8, hy + 44, 118, -92, 46, (56, 189, 248, 255), (255, 255, 255, 255), px=6, thickness=2)
    elif fx_kind == "slide":
        draw_crescent(cell, hx - 6, hy + 6, 104, -36, 36, (56, 189, 248, 255), (255, 255, 255, 255), px=6, thickness=2)
    elif fx_kind == "lunge":
        draw_crescent(cell, hx - 10, hy + 4, 116, -86, 58, (14, 165, 233, 255), (255, 255, 255, 255), px=6, thickness=3)
        draw_sparks(cell, hx + 114, hy + 4, [(56, 189, 248, 255), (255, 255, 255, 255)], [(0,-3),(2,-1),(3,2),(1,4)])
    return cell

# Map all 16 slots (especially the 6 active slots: 0, 2, 4, 5, 10, 12 used by ArenaCanvas)
sword_slots = {
    0:  ("oh", 0, -72, None, 0),      # Guard
    1:  ("oh", 0, -68, None, 0),
    2:  ("th", 1, -128, None, 0),     # High Charge (isChargingHeavy)
    3:  ("th", 1, -132, None, 0),
    4:  ("oh", 2, 4,   "horiz", 0),   # Combo 0: Horizontal Steel Slash
    5:  ("th", 2, 16,  "cleave", 0),  # Combo 1: Overhead Diagonal Cleave
    6:  ("oh", 3, 52,  None, 0),
    7:  ("oh", 4, -64, None, 0),
    8:  ("th", 1, -120, None, 0),
    9:  ("th", 2, 12,  "cleave", 0),
    10: ("oh", 2, 6,   "slide", 36),  # Sliding low steel slash (isSliding)
    11: ("oh", 3, 44,  None, 36),
    12: ("oh", 2, 0,   "lunge", 0),   # Combo 2: Devastating Finisher
    13: ("oh", 3, 56,  None, 0),
    14: ("oh", 4, -68, None, 0),
    15: ("oh", 0, -72, None, 0),
}
for slot_idx, (sk, bf, ang, fxk, dy) in sword_slots.items():
    r, c = divmod(slot_idx, 4)
    sword_sheet.alpha_composite(make_sword_cell(sk, bf, ang, fxk, dy), (c * SCW, r * SCH))

sword_out = os.path.join(PLAYER_DIR, "ninja_steel_sword_combo.png")
sword_sheet.save(sword_out)
print(f"[WRITE SWORD] ninja_steel_sword_combo.png ({sword_sheet.size[0]}x{sword_sheet.size[1]})")

# ── 3. PREVIEW SHEETS ──
# A) Preview of all 12 2H melee weapons (active F1 frame composited cleanly in 4x3 grid)
PW, PH = 340, 260
p2h = Image.new("RGBA", (PW * 4, PH * 3), (236, 241, 247, 255))
dp2 = ImageDraw.Draw(p2h)
for i, (spec, sh) in enumerate(built_2h):
    r, c = divmod(i, 4)
    x0, y0 = c * PW, r * PH
    dp2.rectangle([x0, y0, x0 + PW - 1, y0 + PH - 1], outline=(185, 195, 210, 255))
    dp2.rectangle([x0, y0, x0 + PW - 1, y0 + 24], fill=(15, 23, 42, 255))
    dp2.text((x0 + 8, y0 + 6), f"{spec['name']} (3f · {spec['cw']}x{spec['ch']})", fill=(250, 204, 21, 255))
    f1 = sh.crop((spec["cw"], 0, spec["cw"] * 2, spec["ch"]))
    sc = min((PH - 30) / f1.height, (PW - 12) / f1.width)
    th_img = f1.resize((int(round(f1.width * sc)), int(round(f1.height * sc))), Image.NEAREST)
    p2h.alpha_composite(th_img, (x0 + (PW - th_img.width) // 2, y0 + 26 + (PH - 28 - th_img.height) // 2))
p2h.save(os.path.join(ART_DIR, "preview_ninja_2h_melee_superfighters.png"))

# B) Preview of the 6 active Espada de Acero poses
s_poses = [(0, "Guard (F0)"), (2, "Carga Alta (F2)"), (4, "Combo 1 Horiz (F4)"), (5, "Combo 2 Cleave (F5)"), (10, "Slide Rasante (F10)"), (12, "Combo 3 Remate (F12)")]
ps = Image.new("RGBA", (260 * 6, 260), (236, 241, 247, 255))
dps = ImageDraw.Draw(ps)
for idx, (slot, lbl) in enumerate(s_poses):
    x0 = idx * 260
    dps.rectangle([x0, 0, x0 + 259, 259], outline=(185, 195, 210, 255))
    dps.rectangle([x0, 0, x0 + 259, 24], fill=(15, 23, 42, 255))
    dps.text((x0 + 8, 6), lbl, fill=(56, 189, 248, 255))
    sr, sc_i = divmod(slot, 4)
    cell = sword_sheet.crop((sc_i * SCW, sr * SCH, (sc_i + 1) * SCW, (sr + 1) * SCH))
    sc = min(228 / SCH, 248 / SCW)
    th_s = cell.resize((int(round(SCW * sc)), int(round(SCH * sc))), Image.NEAREST)
    ps.alpha_composite(th_s, (x0 + (260 - th_s.width) // 2, 26 + (232 - th_s.height) // 2))
ps.save(os.path.join(ART_DIR, "preview_ninja_steel_sword.png"))
print("Saved preview_ninja_2h_melee_superfighters.png and preview_ninja_steel_sword.png!")
