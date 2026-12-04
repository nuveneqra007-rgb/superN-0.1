#!/usr/bin/env python3
"""
build_ninja_layered_firearms.py — Genera todas las hojas de cuerpo + brazos por capas
estilo Superfighters para el Ninja:
  - ninja_aim_body.png      (3x1: Idle/Walk/Crouch para 1 mano - pistolas)
  - ninja_aim_body_2h.png   (3x1: Idle/Walk/Crouch SIN brazo colgando para 2 manos/pesadas)
  - 9 Pistolas (1 mano)
  - 15 Rifles / Escopetas / Pesadas (M60, Bazooka al hombro, Flamethrower, GLauncher, Lazer, Bow)
"""
from PIL import Image, ImageDraw
import numpy as np
import json
import os

ROOT = "/home/fsoysaity/Documentos/superN-0.1"
OUT_DIR = os.path.join(ROOT, "public/assets/sprites/player")
WPN_DIR = os.path.join(ROOT, "public/assets/weapons")
MANIFEST_PATH = os.path.join(ROOT, "src/data/ninjaLayeredArms.json")
ART_DIR = "/home/fsoysaity/.gemini/antigravity/brain/8c263a5b-1cca-4955-8c54-b1584580e5d1"

pistol_shoot = Image.open(os.path.join(OUT_DIR, "pistol_shoot.png")).convert("RGBA")
rifle_shoot = Image.open(os.path.join(OUT_DIR, "rifle_shoot.png")).convert("RGBA")
ninja_walk = Image.open(os.path.join(OUT_DIR, "ninja_walk.png")).convert("RGBA")

BODY_CW, BODY_CH = 220, 290
GROUND_Y = 274
ANCHOR_X = 110

# ── 1. BUILD ninja_aim_body_2h.png (3x1, 220x290 — ZERO hanging waist hand!) ──
# Extract Frame 0 from rifle_shoot (256x290) centered into 220x290
r0 = rifle_shoot.crop((8, 0, 228, 290)).copy()
r0_arr = np.array(r0)
# Remove extended front arms (x >= 136, y in 118..168) and back elbow protrusion (x < 68, y in 112..166)
# and fill torso right edge cleanly in black so both hands belong 100% to the 2H arm layer
r0_arr[106:174, 134:220] = [0, 0, 0, 0]
r0_arr[106:174, 0:68] = [0, 0, 0, 0]
# Also remove any peach skin hand pixels on torso chest (from rifle_shoot F0 rear hand)
r_ch, g_ch, b_ch, a_ch = r0_arr[:,:,0], r0_arr[:,:,1], r0_arr[:,:,2], r0_arr[:,:,3]
skin_on_torso = (a_ch > 100) & (r_ch > 180) & (g_ch > 100) & (b_ch < 170)
skin_mask_chest = np.zeros_like(skin_on_torso)
skin_mask_chest[115:175, :] = skin_on_torso[115:175, :]
r0_arr[skin_mask_chest] = [10, 10, 12, 255]
body_2h_idle = Image.fromarray(r0_arr, "RGBA")

# Frame 1: Walk 2H (from ninja_walk F1, clean torso without hanging front/back hands)
w1 = ninja_walk.crop((210, 0, 420, 290)).copy()
body_2h_walk = Image.new("RGBA", (BODY_CW, BODY_CH), (0, 0, 0, 0))
body_2h_walk.alpha_composite(w1, (5, 0))
w1_arr = np.array(body_2h_walk)
w1_arr[100:168, 136:220] = [0, 0, 0, 0]
w1_arr[112:168, 0:64] = [0, 0, 0, 0]
r_w, g_w, b_w, a_w = w1_arr[:,:,0], w1_arr[:,:,1], w1_arr[:,:,2], w1_arr[:,:,3]
skin_w = (a_w > 100) & (r_w > 180) & (g_w > 100) & (b_w < 170)
skin_w_chest = np.zeros_like(skin_w)
skin_w_chest[115:180, :] = skin_w[115:180, :]
w1_arr[skin_w_chest] = [10, 10, 12, 255]
body_2h_walk = Image.fromarray(w1_arr, "RGBA")

# Frame 2: Crouch 2H (compressed authentic Ninja legs + clean 2H torso)
body_2h_crouch = Image.new("RGBA", (BODY_CW, BODY_CH), (0, 0, 0, 0))
upper_2h = body_2h_idle.crop((0, 45, 220, 180))
legs_2h = body_2h_idle.crop((0, 180, 220, 276))
legs_2h_crouch = legs_2h.resize((220, 58), Image.NEAREST)
body_2h_crouch.alpha_composite(legs_2h_crouch, (0, GROUND_Y - 58))
body_2h_crouch.alpha_composite(upper_2h, (0, GROUND_Y - 58 - 122))

body_2h_sheet = Image.new("RGBA", (BODY_CW * 3, BODY_CH), (0, 0, 0, 0))
body_2h_sheet.alpha_composite(body_2h_idle, (0, 0))
body_2h_sheet.alpha_composite(body_2h_walk, (BODY_CW, 0))
body_2h_sheet.alpha_composite(body_2h_crouch, (BODY_CW * 2, 0))

body_2h_anchors = [
    {"frame": 0, "shoulder": {"x": 106, "y": 136}, "foot": {"x": ANCHOR_X, "y": GROUND_Y}},
    {"frame": 1, "shoulder": {"x": 108, "y": 134}, "foot": {"x": ANCHOR_X, "y": GROUND_Y}},
    {"frame": 2, "shoulder": {"x": 106, "y": 176}, "foot": {"x": ANCHOR_X, "y": GROUND_Y}},
]

body_2h_sheet.save(os.path.join(OUT_DIR, "ninja_aim_body_2h.png"))
body_2h_meta = {
    "id": "ninja_aim_body_2h",
    "image": "/assets/sprites/player/ninja_aim_body_2h.png",
    "cols": 3, "rows": 1, "totalFrames": 3,
    "cellWidth": BODY_CW, "cellHeight": BODY_CH,
    "width": BODY_CW * 3, "height": BODY_CH,
    "groundY": GROUND_Y, "anchorX": ANCHOR_X,
    "frameDurations": [4, 4, 4],
    "anchors": body_2h_anchors,
}
with open(os.path.join(OUT_DIR, "ninja_aim_body_2h.meta.json"), "w") as f:
    json.dump(body_2h_meta, f, indent=2)

body_1h_sheet = Image.open(os.path.join(OUT_DIR, "ninja_aim_body.png")).convert("RGBA")
with open(os.path.join(OUT_DIR, "ninja_aim_body.meta.json")) as f:
    body_1h_meta = json.load(f)

# Authentic Ninja arm + hand pieces from pistol_shoot F0
arm_raw = pistol_shoot.crop((96, 104, 202, 149)).copy()
arm_arr = np.array(arm_raw)
for y in range(arm_arr.shape[0]):
    for x in range(14):
        dy = (y - arm_arr.shape[0] / 2.0) / (arm_arr.shape[0] / 2.0)
        dx = (x - 14.0) / 14.0
        if dx * dx + dy * dy > 1.05:
            arm_arr[y, x] = [0, 0, 0, 0]
arm_1h = Image.fromarray(arm_arr, "RGBA")
hand_patch_1h = arm_1h.crop((80, 14, 104, 42))
hand_fist = arm_1h.crop((82, 10, 104, 38)).copy()


def draw_pixel_limb(draw, x0, y0, x1, y1, thickness=22):
    """Dibuja un segmento de brazo pixel-art negro con borde duro (estilo Superfighters)."""
    steps = max(abs(x1 - x0), abs(y1 - y0), 1)
    half = thickness // 2
    # Outer black outline
    for i in range(0, steps + 1, 3):
        t = i / steps
        cx = int(round(x0 + (x1 - x0) * t))
        cy = int(round(y0 + (y1 - y0) * t))
        draw.rectangle([cx - half - 2, cy - half - 2, cx + half + 2, cy + half + 2], fill=(0, 0, 0, 255))
    # Inner dark shinobi cloth fill
    for i in range(0, steps + 1, 3):
        t = i / steps
        cx = int(round(x0 + (x1 - x0) * t))
        cy = int(round(y0 + (y1 - y0) * t))
        draw.rectangle([cx - half + 2, cy - half + 2, cx + half - 2, cy + half - 2], fill=(16, 16, 20, 255))


def draw_flash(cell, mx, my, style="normal"):
    d = ImageDraw.Draw(cell)
    px = 6
    if style == "silent":
        for gx, gy, a in [(0, 0, 170), (1, -1, 130), (1, 1, 130), (2, 0, 110)]:
            rx, ry = mx + gx * px, my + gy * px - px // 2
            d.rectangle([rx, ry, rx + px - 1, ry + px - 1], fill=(235, 240, 250, a))
        return
    if style == "cyan":
        outer = [(0,-1),(1,-2),(2,-1),(3,0),(4,0),(5,0),(0,0),(1,0),(2,0),(0,1),(1,2),(2,1)]
        inner = [(0,0),(1,0),(2,0),(3,0)]
        oc, ic = (34, 211, 238, 255), (224, 242, 254, 255)
    elif style == "flare":
        outer = [(0,-1),(1,-2),(2,-2),(3,-1),(4,0),(5,0),(0,0),(1,0),(2,0),(3,0),(0,1),(1,2),(2,2),(3,1)]
        inner = [(0,0),(1,0),(2,0),(1,-1),(1,1)]
        oc, ic = (239, 68, 68, 255), (254, 240, 138, 255)
    elif style == "flame":
        outer = [(0,-1),(1,-2),(2,-2),(3,-2),(4,-1),(5,-1),(6,0),(0,0),(1,0),(2,0),(3,0),(4,0),(5,0),(0,1),(1,2),(2,2),(3,2),(4,1),(5,1)]
        inner = [(0,0),(1,0),(2,0),(3,0),(1,-1),(2,-1),(1,1),(2,1)]
        oc, ic = (249, 115, 22, 255), (254, 249, 195, 255)
    elif style == "big":
        outer = [
            (0,-2),(1,-3),(2,-3),(3,-2),(4,-2),(5,-1),(6,-1),(7,0),(8,0),
            (0,-1),(1,-2),(2,-2),(3,-1),(4,-1),(5,0),(6,0),
            (0,0),(1,0),(2,0),(3,0),(4,0),
            (0,1),(1,2),(2,2),(3,1),(4,1),(5,1),(6,1),
            (0,2),(1,3),(2,3),(3,2),(4,2)
        ]
        inner = [(0,0),(1,0),(2,0),(3,0),(4,0),(1,-1),(2,-1),(3,-1),(1,1),(2,1),(3,1)]
        oc, ic = (250, 204, 21, 255), (255, 255, 235, 255)
    elif style == "none":
        return
    else:
        outer = [
            (0,-1),(1,-2),(2,-3),(3,-2),(4,-1),(5,-1),(6,0),
            (0,0),(1,0),(2,0),(3,0),(4,0),(5,0),(7,0),
            (0,1),(1,2),(2,3),(3,2),(4,1),(5,1),
            (1,-1),(2,-2),(3,-1),(1,1),(2,2),(3,1),
            (2,-1),(2,1),(4,-2),(4,2)
        ]
        inner = [(0,0),(1,0),(2,0),(3,0),(1,-1),(2,-1),(1,1),(2,1)]
        oc, ic = (250, 204, 21, 255), (255, 255, 235, 255)

    for gx, gy in outer:
        rx, ry = mx + gx * px, my + gy * px - px // 2
        d.rectangle([rx, ry, rx + px - 1, ry + px - 1], fill=oc)
    for gx, gy in inner:
        rx, ry = mx + gx * px, my + gy * px - px // 2
        d.rectangle([rx, ry, rx + px - 1, ry + px - 1], fill=ic)


def draw_backblast(cell, bx, by):
    """Chorro trasero de fuego y humo para Bazooka estilo Superfighters."""
    d = ImageDraw.Draw(cell)
    px = 6
    for gx, gy, col in [
        (-1, 0, (254, 240, 138, 255)), (-2, 0, (249, 115, 22, 255)),
        (-2, -1, (249, 115, 22, 230)), (-2, 1, (249, 115, 22, 230)),
        (-3, -1, (180, 185, 195, 200)), (-3, 1, (180, 185, 195, 200)),
        (-4, 0, (160, 165, 175, 160)), (-4, -2, (160, 165, 175, 140)), (-4, 2, (160, 165, 175, 140)),
    ]:
        rx, ry = bx + gx * px, by + gy * px - px // 2
        d.rectangle([rx, ry, rx + px - 1, ry + px - 1], fill=col)


def draw_smoke(cell, mx, my):
    d = ImageDraw.Draw(cell)
    px = 6
    for gx, gy, a in [(1,-1,150),(2,-2,120),(3,-1,100),(2,0,130)]:
        rx, ry = mx + gx * px, my + gy * px - px // 2
        d.rectangle([rx, ry, rx + px - 1, ry + px - 1], fill=(210, 215, 225, a))


def rot_pt(pt, sh_x, sh_y, deg):
    rad = np.deg2rad(deg)
    dx, dy = pt[0] - sh_x, pt[1] - sh_y
    return {
        "x": round(float(sh_x + dx * np.cos(rad) - dy * np.sin(rad)), 1),
        "y": round(float(sh_y + dx * np.sin(rad) + dy * np.cos(rad)), 1),
    }


def build_pistol_sheet(weapon_name, cfg):
    CW, CH = 320, 200
    SH_X, SH_Y = 48, 118
    wpn_raw = Image.open(os.path.join(WPN_DIR, f"{weapon_name}.png")).convert("RGBA")
    p_crop = wpn_raw.crop(wpn_raw.getbbox())
    scale = cfg.get("scale", 4.5)
    p_scaled = p_crop.resize(
        (int(round(p_crop.width * scale)), int(round(p_crop.height * scale))),
        Image.NEAREST,
    )
    wpn_dx = cfg.get("wpn_dx", 82)
    wpn_dy = cfg.get("wpn_dy", -6)
    muzzle_y_off = cfg.get("muzzle_y_off", 10)
    recoil_deg = cfg.get("recoil_deg", -22)
    flash_style = cfg.get("flash", "normal")

    def make_cell(recoil_dx, deg, with_flash, with_smoke):
        cell = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
        arm_ox = SH_X - 10 + recoil_dx
        arm_oy = SH_Y - arm_1h.height // 2
        cell.alpha_composite(arm_1h, (arm_ox, arm_oy))
        wpn_ox = arm_ox + wpn_dx
        wpn_oy = arm_oy + wpn_dy
        cell.alpha_composite(p_scaled, (wpn_ox, wpn_oy))
        cell.alpha_composite(hand_patch_1h, (arm_ox + 80, arm_oy + 14))

        mx = wpn_ox + p_scaled.width + 2
        my = wpn_oy + muzzle_y_off
        if with_flash:
            draw_flash(cell, mx, my, flash_style)
        if with_smoke:
            draw_smoke(cell, mx, my)
        if deg != 0:
            cell = cell.rotate(-deg, resample=Image.NEAREST, center=(SH_X, SH_Y))
        return cell, (arm_ox + 92, SH_Y), (mx, my), (wpn_ox + 26, wpn_oy + 6)

    frames = [
        (0, 0, False, False),
        (-3, 0, True, False),
        (-5, recoil_deg, False, flash_style != "silent"),
        (-2, round(recoil_deg * 0.28), False, False),
    ]
    sheet = Image.new("RGBA", (CW * 4, CH), (0, 0, 0, 0))
    anchors = []
    for idx, (rdx, deg, fl, sm) in enumerate(frames):
        cell, g, m, e = make_cell(rdx, deg, fl, sm)
        sheet.alpha_composite(cell, (idx * CW, 0))
        anchors.append({
            "frame": idx,
            "shoulder": {"x": SH_X, "y": SH_Y},
            "grip": rot_pt(g, SH_X, SH_Y, deg),
            "muzzle": rot_pt(m, SH_X, SH_Y, deg),
            "eject": rot_pt(e, SH_X, SH_Y, deg),
        })

    slug = weapon_name.lower()
    out_id = f"ninja_arms_{slug}"
    sheet.save(os.path.join(OUT_DIR, f"{out_id}.png"))
    meta = {
        "id": out_id,
        "weaponType": weapon_name,
        "gripKind": "pistol",
        "bodyVariant": "1h",
        "image": f"/assets/sprites/player/{out_id}.png",
        "cols": 4, "rows": 1, "totalFrames": 4,
        "cellWidth": CW, "cellHeight": CH,
        "width": CW * 4, "height": CH,
        "groundY": CH, "anchorX": SH_X,
        "frameDurations": [2, 2, 2, 3],
        "anchors": anchors,
    }
    with open(os.path.join(OUT_DIR, f"{out_id}.meta.json"), "w") as f:
        json.dump(meta, f, indent=2)
    return meta, sheet


def build_two_hand_sheet(weapon_name, cfg):
    CW, CH = 360, 240
    SH_X, SH_Y = 92, 134
    wpn_raw = Image.open(os.path.join(WPN_DIR, f"{weapon_name}.png")).convert("RGBA")
    p_crop = wpn_raw.crop(wpn_raw.getbbox())
    scale = cfg.get("scale", 4.0)
    p_scaled = p_crop.resize(
        (int(round(p_crop.width * scale)), int(round(p_crop.height * scale))),
        Image.NEAREST,
    )
    stance = cfg.get("stance", "rifle")  # 'rifle' | 'heavy' | 'bazooka' | 'bow'
    wpn_dx = cfg.get("wpn_dx", -14)
    wpn_dy = cfg.get("wpn_dy", -22)
    muzzle_y_off = cfg.get("muzzle_y_off", 14)
    foregrip_ratio = cfg.get("foregrip_ratio", 0.62)
    recoil_deg = cfg.get("recoil_deg", -14)
    flash_style = cfg.get("flash", "normal")

    def make_cell(recoil_dx, deg, with_flash, with_smoke, frame_idx):
        cell = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
        d = ImageDraw.Draw(cell)

        if stance == "bow":
            # Front arm extended holding bow + rear arm drawing string back on F0!
            arm_ox = SH_X - 10 + recoil_dx
            arm_oy = SH_Y - arm_1h.height // 2
            # Back arm reaching back to draw string (F0) or relaxed forward (F1-F3)
            draw_pull = -22 if frame_idx == 0 else (-6 if frame_idx == 3 else 18)
            draw_pixel_limb(d, SH_X - 6, SH_Y - 2, SH_X + 24 + draw_pull, SH_Y + 4, thickness=22)
            # Front arm holding bow
            cell.alpha_composite(arm_1h, (arm_ox, arm_oy))
            wpn_ox = arm_ox + 88
            wpn_oy = SH_Y - p_scaled.height // 2
            cell.alpha_composite(p_scaled, (wpn_ox, wpn_oy))
            # Bowstring + arrow on F0
            if frame_idx == 0:
                str_x = wpn_ox + 6
                pull_x = SH_X + 26 + draw_pull
                d.line([(str_x, wpn_oy + 6), (pull_x, SH_Y), (str_x, wpn_oy + p_scaled.height - 6)], fill=(226, 232, 240, 255), width=3)
                # Wooden arrow shaft + tip
                d.rectangle([pull_x, SH_Y - 3, wpn_ox + p_scaled.width + 18, SH_Y + 3], fill=(217, 119, 6, 255))
                d.rectangle([wpn_ox + p_scaled.width + 14, SH_Y - 5, wpn_ox + p_scaled.width + 24, SH_Y + 5], fill=(226, 232, 240, 255))
            cell.alpha_composite(hand_patch_1h, (arm_ox + 78, arm_oy + 14))
            cell.alpha_composite(hand_fist, (SH_X + 16 + draw_pull, SH_Y - 12))
            mx = wpn_ox + p_scaled.width + 6
            my = SH_Y
            grip_pt = (arm_ox + 90, SH_Y)
            eject_pt = (SH_X + 20, SH_Y)

        elif stance == "bazooka":
            # Over-the-shoulder heavy launcher!
            wpn_ox = SH_X + wpn_dx + recoil_dx
            wpn_oy = SH_Y + wpn_dy  # high on top of shoulder (~SH_Y - 52)
            fore_x = wpn_ox + int(round(p_scaled.width * foregrip_ratio))
            rear_x = SH_X + 24 + recoil_dx
            tube_bot_y = wpn_oy + p_scaled.height - 14

            # Front support arm reaching UP from shoulder to hold forward tube
            draw_pixel_limb(d, SH_X + 4 + recoil_dx, SH_Y + 4, fore_x - 6, tube_bot_y + 4, thickness=22)
            # Rear bent arm: shoulder -> elbow -> trigger grip under tube
            draw_pixel_limb(d, SH_X - 6 + recoil_dx, SH_Y + 4, SH_X + 12 + recoil_dx, SH_Y + 18, thickness=22)
            draw_pixel_limb(d, SH_X + 12 + recoil_dx, SH_Y + 18, rear_x + 6, tube_bot_y + 4, thickness=20)

            # Bazooka tube sitting high on the shoulder
            cell.alpha_composite(p_scaled, (wpn_ox, wpn_oy))

            # Both hands gripping under the tube
            cell.alpha_composite(hand_fist, (rear_x - 4, tube_bot_y - 10))
            cell.alpha_composite(hand_fist, (fore_x - 10, tube_bot_y - 12))

            mx = wpn_ox + p_scaled.width + 2
            my = wpn_oy + muzzle_y_off
            grip_pt = (rear_x + 6, tube_bot_y)
            eject_pt = (wpn_ox - 4, my)
            if with_flash:
                draw_backblast(cell, wpn_ox - 2, my)

        elif stance == "heavy":
            # Heavy braced hip/low-chest two-handed stance (M60, Flamethrower, GLauncher, Lazer)
            wpn_ox = SH_X + wpn_dx + recoil_dx
            wpn_oy = SH_Y + wpn_dy  # slung lower at braced chest/hip level
            fore_x = wpn_ox + int(round(p_scaled.width * foregrip_ratio))
            rear_x = SH_X + 18 + recoil_dx
            grip_y = wpn_oy + int(round(p_scaled.height * 0.62))

            # Braced front support arm reaching under heavy barrel/chassis
            draw_pixel_limb(d, SH_X + 6 + recoil_dx, SH_Y + 6, fore_x, grip_y + 6, thickness=24)
            # Thick braced rear arm: shoulder -> low elbow -> rear grip
            draw_pixel_limb(d, SH_X - 8 + recoil_dx, SH_Y + 4, SH_X - 2 + recoil_dx, SH_Y + 26, thickness=24)
            draw_pixel_limb(d, SH_X - 2 + recoil_dx, SH_Y + 26, rear_x + 12, grip_y + 2, thickness=22)

            # Heavy weapon sprite
            cell.alpha_composite(p_scaled, (wpn_ox, wpn_oy))

            # Rear trigger hand + forward braced support hand
            cell.alpha_composite(hand_fist, (rear_x + 2, grip_y - 12))
            cell.alpha_composite(hand_fist, (fore_x - 8, grip_y - 6))

            mx = wpn_ox + p_scaled.width + 2
            my = wpn_oy + muzzle_y_off
            grip_pt = (rear_x + 12, grip_y)
            eject_pt = (wpn_ox + int(round(p_scaled.width * 0.45)), wpn_oy + 8)

        else:  # standard two-handed combat rifle / shotgun / SMG / sniper
            wpn_ox = SH_X + wpn_dx + recoil_dx
            wpn_oy = SH_Y + wpn_dy
            fore_x = wpn_ox + int(round(p_scaled.width * foregrip_ratio))
            rear_x = SH_X + 26 + recoil_dx
            grip_y = SH_Y + 2

            # Front support arm angled slightly under handguard/foregrip
            draw_pixel_limb(d, SH_X + 4 + recoil_dx, SH_Y + 4, fore_x, grip_y + 4, thickness=22)
            # Bent rear trigger arm: shoulder -> elbow -> trigger grip
            draw_pixel_limb(d, SH_X - 8 + recoil_dx, SH_Y + 2, SH_X + 6 + recoil_dx, SH_Y + 18, thickness=22)
            draw_pixel_limb(d, SH_X + 6 + recoil_dx, SH_Y + 18, rear_x + 6, grip_y, thickness=20)

            # Weapon sprite tucked into shoulder
            cell.alpha_composite(p_scaled, (wpn_ox, wpn_oy))

            # Both pixel hands gripping rear grip & foregrip
            cell.alpha_composite(hand_fist, (rear_x - 2, grip_y - 10))
            cell.alpha_composite(hand_fist, (fore_x - 8, grip_y - 8))

            mx = wpn_ox + p_scaled.width + 2
            my = wpn_oy + muzzle_y_off
            grip_pt = (rear_x + 8, grip_y)
            eject_pt = (wpn_ox + int(round(p_scaled.width * 0.48)), wpn_oy + 8)

        if with_flash:
            draw_flash(cell, mx, my, flash_style)
        if with_smoke:
            draw_smoke(cell, mx, my)
        if deg != 0:
            cell = cell.rotate(-deg, resample=Image.NEAREST, center=(SH_X, SH_Y))
        return cell, grip_pt, (mx, my), eject_pt

    frames = [
        (0, 0, False, False),
        (-5, 0, True, False),
        (-9, recoil_deg, False, flash_style not in ("none", "cyan", "flame")),
        (-3, round(recoil_deg * 0.30), False, False),
    ]
    sheet = Image.new("RGBA", (CW * 4, CH), (0, 0, 0, 0))
    anchors = []
    for idx, (rdx, deg, fl, sm) in enumerate(frames):
        cell, g, m, e = make_cell(rdx, deg, fl, sm, idx)
        sheet.alpha_composite(cell, (idx * CW, 0))
        anchors.append({
            "frame": idx,
            "shoulder": {"x": SH_X, "y": SH_Y},
            "grip": rot_pt(g, SH_X, SH_Y, deg),
            "muzzle": rot_pt(m, SH_X, SH_Y, deg),
            "eject": rot_pt(e, SH_X, SH_Y, deg),
        })

    slug = weapon_name.lower()
    out_id = f"ninja_arms_{slug}"
    sheet.save(os.path.join(OUT_DIR, f"{out_id}.png"))
    meta = {
        "id": out_id,
        "weaponType": weapon_name,
        "gripKind": stance,
        "bodyVariant": "2h",
        "image": f"/assets/sprites/player/{out_id}.png",
        "cols": 4, "rows": 1, "totalFrames": 4,
        "cellWidth": CW, "cellHeight": CH,
        "width": CW * 4, "height": CH,
        "groundY": CH, "anchorX": SH_X,
        "frameDurations": [2, 2, 2, 3],
        "anchors": anchors,
    }
    with open(os.path.join(OUT_DIR, f"{out_id}.meta.json"), "w") as f:
        json.dump(meta, f, indent=2)
    return meta, sheet


PISTOL_CONFIGS = {
    "Pistol":         {"scale": 4.5, "wpn_dx": 82, "wpn_dy": -6,  "muzzle_y_off": 10, "recoil_deg": -22, "flash": "normal"},
    "Pistol45":       {"scale": 4.5, "wpn_dx": 82, "wpn_dy": -6,  "muzzle_y_off": 10, "recoil_deg": -24, "flash": "normal"},
    "Revolver":       {"scale": 4.4, "wpn_dx": 80, "wpn_dy": -8,  "muzzle_y_off": 10, "recoil_deg": -26, "flash": "big"},
    "Magnum":         {"scale": 4.5, "wpn_dx": 80, "wpn_dy": -10, "muzzle_y_off": 12, "recoil_deg": -28, "flash": "big"},
    "SilencedPistol": {"scale": 4.4, "wpn_dx": 80, "wpn_dy": -6,  "muzzle_y_off": 10, "recoil_deg": -10, "flash": "silent"},
    "MachinePistol":  {"scale": 4.2, "wpn_dx": 74, "wpn_dy": -8,  "muzzle_y_off": 12, "recoil_deg": -14, "flash": "normal"},
    "Uzi":            {"scale": 4.4, "wpn_dx": 76, "wpn_dy": -10, "muzzle_y_off": 12, "recoil_deg": -14, "flash": "normal"},
    "SilencedUzi":    {"scale": 4.2, "wpn_dx": 74, "wpn_dy": -10, "muzzle_y_off": 12, "recoil_deg": -10, "flash": "silent"},
    "FlareGun":       {"scale": 4.4, "wpn_dx": 82, "wpn_dy": -8,  "muzzle_y_off": 12, "recoil_deg": -22, "flash": "flare"},
}

TWO_HAND_CONFIGS = {
    "Assault":      {"stance": "rifle",   "scale": 3.8, "wpn_dx": -14, "wpn_dy": -24, "muzzle_y_off": 14, "foregrip_ratio": 0.62, "recoil_deg": -14, "flash": "normal"},
    "Carbine":      {"stance": "rifle",   "scale": 3.8, "wpn_dx": -14, "wpn_dy": -22, "muzzle_y_off": 12, "foregrip_ratio": 0.62, "recoil_deg": -14, "flash": "normal"},
    "Sniper":       {"stance": "rifle",   "scale": 3.9, "wpn_dx": -18, "wpn_dy": -26, "muzzle_y_off": 14, "foregrip_ratio": 0.58, "recoil_deg": -20, "flash": "big"},
    "Shotgun":      {"stance": "rifle",   "scale": 4.0, "wpn_dx": -12, "wpn_dy": -22, "muzzle_y_off": 12, "foregrip_ratio": 0.62, "recoil_deg": -18, "flash": "big"},
    "SawedOff":     {"stance": "rifle",   "scale": 4.2, "wpn_dx": 2,   "wpn_dy": -22, "muzzle_y_off": 12, "foregrip_ratio": 0.56, "recoil_deg": -22, "flash": "big"},
    "DarkShotgun":  {"stance": "rifle",   "scale": 4.0, "wpn_dx": -6,  "wpn_dy": -22, "muzzle_y_off": 12, "foregrip_ratio": 0.60, "recoil_deg": -20, "flash": "big"},
    "SMG":          {"stance": "rifle",   "scale": 4.0, "wpn_dx": -10, "wpn_dy": -26, "muzzle_y_off": 14, "foregrip_ratio": 0.60, "recoil_deg": -12, "flash": "normal"},
    "MP50":         {"stance": "rifle",   "scale": 4.0, "wpn_dx": -8,  "wpn_dy": -28, "muzzle_y_off": 14, "foregrip_ratio": 0.58, "recoil_deg": -12, "flash": "normal"},
    "TommyGun":     {"stance": "rifle",   "scale": 3.9, "wpn_dx": -14, "wpn_dy": -24, "muzzle_y_off": 12, "foregrip_ratio": 0.60, "recoil_deg": -14, "flash": "normal"},
    "M60":          {"stance": "heavy",   "scale": 4.1, "wpn_dx": -14, "wpn_dy": -12, "muzzle_y_off": 18, "foregrip_ratio": 0.60, "recoil_deg": -15, "flash": "big"},
    "Flamethrower": {"stance": "heavy",   "scale": 4.0, "wpn_dx": -12, "wpn_dy": -12, "muzzle_y_off": 16, "foregrip_ratio": 0.60, "recoil_deg": -6,  "flash": "flame"},
    "GLauncher":    {"stance": "heavy",   "scale": 4.0, "wpn_dx": -10, "wpn_dy": -14, "muzzle_y_off": 14, "foregrip_ratio": 0.60, "recoil_deg": -18, "flash": "big"},
    "Lazer":        {"stance": "heavy",   "scale": 4.0, "wpn_dx": -8,  "wpn_dy": -14, "muzzle_y_off": 16, "foregrip_ratio": 0.58, "recoil_deg": -8,  "flash": "cyan"},
    "Bazooka":      {"stance": "bazooka", "scale": 4.0, "wpn_dx": -42, "wpn_dy": -40, "muzzle_y_off": 24, "foregrip_ratio": 0.68, "recoil_deg": -16, "flash": "big"},
    "Bow":          {"stance": "bow",     "scale": 4.2, "wpn_dx": 86,  "wpn_dy": -40, "muzzle_y_off": 0,  "foregrip_ratio": 0.50, "recoil_deg": -6,  "flash": "none"},
}

manifest = {}
previews_2h = []

for name, cfg in PISTOL_CONFIGS.items():
    meta, sheet = build_pistol_sheet(name, cfg)
    manifest[name] = meta

for name, cfg in TWO_HAND_CONFIGS.items():
    meta, sheet = build_two_hand_sheet(name, cfg)
    manifest[name] = meta
    previews_2h.append((name, meta, sheet))

manifest["Rifle"] = {**manifest["Assault"], "weaponType": "Rifle"}

with open(MANIFEST_PATH, "w") as f:
    json.dump(manifest, f, indent=2)

# Visual preview specifically for all 15 2-handed & heavy weapons on ninja_aim_body_2h!
cols = 5
rows = (len(previews_2h) + cols - 1) // cols
PW, PH = 290, 290
contact = Image.new("RGBA", (PW * cols, PH * rows), (235, 240, 246, 255))
dc = ImageDraw.Draw(contact)
b0_2h = body_2h_sheet.crop((0, 0, 220, 290))
b_sh = body_2h_anchors[0]["shoulder"]

for idx, (name, meta, sheet) in enumerate(previews_2h):
    r, c = divmod(idx, cols)
    x0, y0 = c * PW, r * PH
    dc.rectangle([x0, y0, x0 + PW - 1, y0 + PH - 1], outline=(180, 190, 205, 255))
    dc.text((x0 + 8, y0 + 6), f"{name} ({meta['gripKind']})", fill=(15, 23, 42, 255))

    cw, ch = meta["cellWidth"], meta["cellHeight"]
    frame_to_show = 0 if name == "Bow" else 1  # Bow shows drawn arrow (F0), others show F1 fire
    a_cell = sheet.crop((cw * frame_to_show, 0, cw * (frame_to_show + 1), ch))
    a_sh = meta["anchors"][frame_to_show]["shoulder"]
    mz = meta["anchors"][frame_to_show]["muzzle"]

    bx, by = x0 + 10, y0 + 6
    contact.alpha_composite(b0_2h, (bx, by))
    contact.alpha_composite(a_cell, (bx + b_sh["x"] - a_sh["x"], by + b_sh["y"] - a_sh["y"]))
    mx = bx + b_sh["x"] + (mz["x"] - a_sh["x"])
    my = by + b_sh["y"] + (mz["y"] - a_sh["y"])
    dc.line([(mx - 5, my), (mx + 5, my)], fill=(220, 38, 38, 255), width=2)
    dc.line([(mx, my - 5), (mx, my + 5)], fill=(220, 38, 38, 255), width=2)

contact.save(os.path.join(ART_DIR, "preview_ninja_2h_heavy.png"))
print(f"Generated ninja_aim_body_2h + {len(manifest)} Ninja firearm sheets + preview_ninja_2h_heavy.png!")
