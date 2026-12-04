#!/usr/bin/env python3
"""
build_ninja_one_hand_superfighters.py — Reconstruye las 7 hojas de ataque a una mano
del Ninja (Katana, Machete, Knife, Baton, ShockBaton, Whip, CueStick) en estética
100% Superfighters usando el Ninja original de one_hand_attack.png y los sprites
reales de public/assets/weapons/*.png.

Uso:
  python3 scripts/build_ninja_one_hand_superfighters.py           # solo genera preview
  python3 scripts/build_ninja_one_hand_superfighters.py --write   # escribe los 7 PNG de producción
"""
from PIL import Image, ImageDraw
import numpy as np
import json
import sys
import os

ROOT = "/home/fsoysaity/Documentos/superN-0.1"
WPN_DIR = os.path.join(ROOT, "public/assets/weapons")
PLAYER_DIR = os.path.join(ROOT, "public/assets/sprites/player")
ART_DIR = "/home/fsoysaity/.gemini/antigravity/brain/8c263a5b-1cca-4955-8c54-b1584580e5d1"

one_hand = Image.open(os.path.join(PLAYER_DIR, "one_hand_attack.png")).convert("RGBA")

# Hand centers in one_hand_attack.png (220x290 per frame)
HAND_CENTERS = [
    (178, 152),  # F0: Guard
    (192, 92),   # F1: Windup high
    (184, 115),  # F2: Active slash
    (160, 161),  # F3: Follow-through low
    (181, 156),  # F4: Recovery
]

# Weapon orientation angle (degrees CW in canvas coords, 0° = pointing right) per base frame
BASE_ANGLES = [-75, -118, 8, 56, -65]


def draw_px(draw, x, y, px, color):
    draw.rectangle([x, y, x + px - 1, y + px - 1], fill=color)


def draw_crescent_slash(cell, cx, cy, radius, deg_start, deg_end, outer_col, inner_col, px=6, thickness=2):
    d = ImageDraw.Draw(cell)
    steps = max(24, int(abs(deg_end - deg_start) / 2))
    for i in range(steps + 1):
        t = i / steps
        ang = np.deg2rad(deg_start + (deg_end - deg_start) * t)
        # Taper ends
        edge_taper = np.sin(t * np.pi)
        w = max(1, int(round(thickness * edge_taper)))
        for dr in range(-w, w + 1):
            r = radius + dr * (px * 0.85)
            rx = int(round((cx + np.cos(ang) * r) / px)) * px
            ry = int(round((cy + np.sin(ang) * r) / px)) * px
            col = inner_col if abs(dr) < w else outer_col
            draw_px(d, rx, ry, px, col)


def draw_electric_arc(cell, cx, cy, radius):
    draw_crescent_slash(cell, cx, cy, radius, -82, 54, (6, 182, 212, 255), (224, 242, 254, 255), px=6, thickness=2)
    d = ImageDraw.Draw(cell)
    px = 6
    # Zig-zag lightning sparks around active shockbaton
    for bx, by in [
        (cx + radius - 6, cy - 42), (cx + radius + 12, cy - 30), (cx + radius + 6, cy - 18),
        (cx + radius + 18, cy + 12), (cx + radius + 6, cy + 24), (cx + radius + 14, cy + 36),
    ]:
        draw_px(d, int(bx), int(by), px, (255, 255, 255, 255))
        draw_px(d, int(bx) + px, int(by), px, (34, 211, 238, 255))


def draw_whip_lash(cell, hx, hy, cw):
    d = ImageDraw.Draw(cell)
    px = 6
    # Long snapping golden-brown pixel whip extending forward + bright white-orange crack tip
    end_x = min(cw - 36, hx + 235)
    steps = 44
    for i in range(steps + 1):
        t = i / steps
        x = hx + (end_x - hx) * t
        y = hy - np.sin(t * np.pi * 1.45) * 34 * (1 - 0.25 * t)
        rx = int(round(x / px)) * px
        ry = int(round(y / px)) * px
        # Black outline + brown/gold whip body
        draw_px(d, rx, ry - px, px, (0, 0, 0, 255))
        draw_px(d, rx, ry + px, px, (0, 0, 0, 255))
        col = (250, 204, 21, 255) if t > 0.72 else (180, 83, 9, 255)
        draw_px(d, rx, ry, px, col)
    # Crack starburst at whip tip
    tx = int(round(end_x / px)) * px
    ty = int(round((hy - np.sin(1.45 * np.pi) * 25) / px)) * px
    for gx, gy in [(0,0),(1,0),(0,-1),(0,1),(-1,0)]:
        draw_px(d, tx + gx * px, ty + gy * px, px, (255, 255, 255, 255))
    for gx, gy in [(2,-1),(2,1),(-1,-2),(1,2),(2,0)]:
        draw_px(d, tx + gx * px, ty + gy * px, px, (249, 115, 22, 255))


def draw_thrust_fx(cell, hx, hy, length, outer_col, inner_col):
    d = ImageDraw.Draw(cell)
    px = 6
    for i in range(0, length, px):
        draw_px(d, hx + i, hy - px, px, outer_col)
        draw_px(d, hx + i, hy, px, inner_col)
        draw_px(d, hx + i, hy + px, px, outer_col)
    # Tip burst
    tx = hx + length
    for gx, gy in [(0,-2),(1,-1),(2,0),(1,1),(0,2)]:
        draw_px(d, tx + gx * px, hy + gy * px, px, outer_col)
    for gx, gy in [(0,-1),(1,0),(0,1)]:
        draw_px(d, tx + gx * px, hy + gy * px, px, inner_col)


def place_weapon_in_hand(cell, wpn_scaled, hx, hy, angle_deg, grip_x_ratio=0.14):
    """Coloca el arma escalada con su empuñadura exactamente en (hx, hy) y rotada angle_deg CW."""
    # Create padded canvas centered on grip point so rotation pivots around the handle!
    ww, wh = wpn_scaled.size
    gx = int(round(ww * grip_x_ratio))
    gy = wh // 2
    pad = max(ww, wh) * 2 + 20
    tmp = Image.new("RGBA", (pad, pad), (0, 0, 0, 0))
    cx, cy = pad // 2, pad // 2
    tmp.alpha_composite(wpn_scaled, (cx - gx, cy - gy))
    rot = tmp.rotate(-angle_deg, resample=Image.NEAREST, center=(cx, cy))
    cell.alpha_composite(rot, (hx - cx, hy - cy))


def extract_hand_overlay(base_cell, hx, hy):
    """Recorta los píxeles de la mano del Ninja para ponerlos ENCIMA de la empuñadura."""
    crop = base_cell.crop((hx - 14, hy - 14, hx + 14, hy + 14)).copy()
    arr = np.array(crop)
    r, g, b, a = arr[:,:,0], arr[:,:,1], arr[:,:,2], arr[:,:,3]
    keep = (a > 100) & (r > 160) & (g > 90) & (b < 180)
    arr[~keep] = [0, 0, 0, 0]
    return Image.fromarray(arr, "RGBA")


# Exact specs matching frameMeta.json dimensions & NinjaMacheteAnim.test.ts!
SPECS = [
    {
        "name": "Katana",
        "file": "ninja_katana_attack.png",
        "cw": 320, "ch": 290,
        "frames": [0, 1, 2, 3, 4],
        "active_idx": 2,
        "scale": 4.2, "grip_ratio": 0.16,
        "fx": "katana",
        "angles": [-78, -118, 6, 54, -68],
    },
    {
        "name": "Machete",
        "file": "ninja_machete_attack.png",
        "cw": 540, "ch": 290,
        "frames": [1, 2, 3],
        "active_idx": 1,
        "scale": 4.5, "grip_ratio": 0.14,
        "fx": "machete",
        "angles": [-115, 6, 56],
    },
    {
        "name": "Knife",
        "file": "ninja_knife_attack.png",
        "cw": 420, "ch": 290,
        "frames": [0, 2, 3],
        "active_idx": 1,
        "scale": 4.0, "grip_ratio": 0.16,
        "fx": "knife",
        "angles": [-45, 0, 42],
    },
    {
        "name": "Baton",
        "file": "ninja_baton_attack.png",
        "cw": 420, "ch": 290,
        "frames": [0, 1, 2, 3],
        "active_idx": 2,
        "scale": 4.2, "grip_ratio": 0.18,
        "fx": "baton",
        "angles": [-70, -115, 10, 56],
    },
    {
        "name": "ShockBaton",
        "file": "ninja_shockbaton_attack.png",
        "cw": 500, "ch": 340,
        "frames": [1, 2, 3],
        "active_idx": 1,
        "scale": 4.3, "grip_ratio": 0.18,
        "fx": "shock",
        "angles": [-115, 8, 56],
    },
    {
        "name": "Whip",
        "file": "ninja_whip_attack.png",
        "cw": 560, "ch": 340,
        "frames": [1, 2, 3],
        "active_idx": 1,
        "scale": 4.0, "grip_ratio": 0.25,
        "fx": "whip",
        "angles": [-120, 0, 45],
    },
    {
        "name": "CueStick",
        "file": "ninja_cuestick_attack.png",
        "cw": 540, "ch": 290,
        "frames": [1, 2, 3],
        "active_idx": 1,
        "scale": 4.2, "grip_ratio": 0.15,
        "fx": "cuestick",
        "angles": [-108, 2, 48],
    },
]


def build_sheet(spec):
    cw, ch = spec["cw"], spec["ch"]
    n = len(spec["frames"])
    sheet = Image.new("RGBA", (cw * n, ch), (0, 0, 0, 0))

    wpn_raw = Image.open(os.path.join(WPN_DIR, f"{spec['name']}.png")).convert("RGBA")
    wpn_crop = wpn_raw.crop(wpn_raw.getbbox())
    sc = spec["scale"]
    wpn_scaled = wpn_crop.resize(
        (max(1, int(round(wpn_crop.width * sc))), max(1, int(round(wpn_crop.height * sc)))),
        Image.NEAREST,
    )

    # Position Ninja horizontally anchored cleanly left-of-center so forward slashes have full room
    ninja_ox = max(18, int(cw * 0.18) - 20) if cw >= 420 else 12
    ninja_oy = ch - 290  # keeps feet aligned to bottom groundY!

    for idx, base_f in enumerate(spec["frames"]):
        cell = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        base_cell = one_hand.crop((base_f * 220, 0, (base_f + 1) * 220, 290))
        hx_local, hy_local = HAND_CENTERS[base_f]
        hx = ninja_ox + hx_local
        hy = ninja_oy + hy_local
        ang = spec["angles"][idx]
        is_active = idx == spec["active_idx"]

        # 1. Ninja body
        cell.alpha_composite(base_cell, (ninja_ox, ninja_oy))

        # 2. Weapon gripped in hand (for Whip active frame, draw extended pixel whip lash!)
        if spec["fx"] == "whip" and is_active:
            draw_whip_lash(cell, hx, hy, cw)
        else:
            place_weapon_in_hand(cell, wpn_scaled, hx, hy, ang, spec["grip_ratio"])

        # 3. Ninja fingers on top of handle
        hand_ov = extract_hand_overlay(base_cell, hx_local, hy_local)
        cell.alpha_composite(hand_ov, (hx - 14, hy - 14))

        # 4. Crisp Superfighters pixel-art slash arc on active frame
        if is_active:
            fx = spec["fx"]
            if fx == "katana":
                draw_crescent_slash(cell, hx - 14, hy + 8, 102, -82, 58, (249, 115, 22, 255), (255, 255, 255, 255), px=6, thickness=2)
            elif fx == "machete":
                draw_crescent_slash(cell, hx - 8, hy + 8, 118, -78, 52, (249, 115, 22, 255), (255, 255, 255, 255), px=6, thickness=2)
            elif fx == "knife":
                draw_thrust_fx(cell, hx + 68, hy, 78, (249, 115, 22, 255), (255, 255, 255, 255))
            elif fx == "baton":
                draw_crescent_slash(cell, hx - 8, hy + 8, 112, -74, 48, (245, 158, 11, 255), (255, 255, 255, 255), px=6, thickness=2)
            elif fx == "shock":
                draw_electric_arc(cell, hx - 8, hy + 8, 122)
            elif fx == "cuestick":
                draw_thrust_fx(cell, hx + 145, hy + 4, 84, (250, 204, 21, 255), (255, 255, 255, 255))

        sheet.alpha_composite(cell, (idx * cw, 0))

    return sheet


write_mode = "--write" in sys.argv
frame_meta_path = os.path.join(ROOT, "src/data/frameMeta.json")
all_meta = json.load(open(frame_meta_path)) if write_mode else None

built = []
for spec in SPECS:
    sh = build_sheet(spec)
    built.append((spec, sh))
    if write_mode:
        out_path = os.path.join(PLAYER_DIR, spec["file"])
        sh.save(out_path)
        sheet_id = spec["file"].replace(".png", "")
        if all_meta and sheet_id in all_meta:
            entry = all_meta[sheet_id]
            cw, ch = spec["cw"], spec["ch"]
            ground_y = ch - 16
            new_frames = []
            durs = entry.get("frameDurations", [2] * len(spec["frames"]))
            for idx in range(len(spec["frames"])):
                cell_x = idx * cw
                cell = sh.crop((cell_x, 0, cell_x + cw, ch))
                bb = cell.getbbox() or (0, 0, cw, ch)
                new_frames.append({
                    "index": idx,
                    "x": cell_x + bb[0],
                    "y": bb[1],
                    "w": bb[2] - bb[0],
                    "h": bb[3] - bb[1],
                    "anchorX": max(0, (cw // 2) - bb[0]),
                    "anchorY": max(0, ground_y - bb[1]),
                    "cellX": cell_x,
                    "cellY": 0,
                    "cellW": cw,
                    "cellH": ch,
                    "groundY": ground_y,
                    "centerX": cw // 2,
                    "durationTicks": durs[idx] if idx < len(durs) else 3,
                })
            entry["frames"] = new_frames
            meta_file = os.path.join(PLAYER_DIR, f"{sheet_id}.meta.json")
            if os.path.exists(meta_file):
                with open(meta_file, "w") as mf:
                    json.dump(entry, mf, indent=2)
        print(f"[WRITE] {spec['file']} ({sh.size[0]}x{sh.size[1]})")

if write_mode and all_meta is not None:
    with open(frame_meta_path, "w") as f:
        json.dump(all_meta, f, indent=2)
    print(f"[SYNC] Updated 7 one-hand attack entries in {frame_meta_path}")

# Compose visual preview sheet of all 7 weapons (scaled to fit nicely)
ROW_H = 220
HDR = 26
MAX_W = 1520
prev = Image.new("RGBA", (MAX_W, (ROW_H + HDR) * len(built)), (236, 241, 247, 255))
dp = ImageDraw.Draw(prev)
for r_idx, (spec, sh) in enumerate(built):
    y0 = r_idx * (ROW_H + HDR)
    dp.rectangle([0, y0, MAX_W, y0 + HDR], fill=(15, 23, 42, 255))
    dp.text(
        (10, y0 + 7),
        f"{spec['name']} ({len(spec['frames'])}f · {spec['cw']}x{spec['ch']} · active F{spec['active_idx']})",
        fill=(250, 204, 21, 255),
    )
    scale = min((ROW_H - 8) / sh.height, (MAX_W - 16) / sh.width)
    nw, nh = int(round(sh.width * scale)), int(round(sh.height * scale))
    thumb = sh.resize((nw, nh), Image.NEAREST)
    prev.alpha_composite(thumb, (8, y0 + HDR + (ROW_H - nh) // 2))

prev_path = os.path.join(ART_DIR, "preview_ninja_1h_superfighters.png")
prev.save(prev_path)
print(f"Saved preview: {prev_path} (write_mode={write_mode})")