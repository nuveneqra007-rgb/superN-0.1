#!/usr/bin/env python3
"""
build_gymrat_layered_firearms.py — Genera todas las hojas de cuerpo + brazos por capas
estilo Superfighters para el Gymrat:
  - gymrat_aim_body.png      (3x1: Idle/Walk/Crouch para 1 mano - pistolas)
  - gymrat_aim_body_2h.png   (3x1: Idle/Walk/Crouch SIN brazo colgando para 2 manos/pesadas)
  - 9 Pistolas (1 mano)
  - 15 Rifles / Escopetas / Pesadas (M60, Bazooka al hombro, Flamethrower, GLauncher, Lazer, Bow)
  + alias "Rifle" -> Assault (25 entradas en src/data/gymratLayeredArms.json)
"""
from PIL import Image, ImageDraw
import numpy as np
import json
import os

ROOT = "/home/fsoysaity/Documentos/superN-0.1"
OUT_DIR = os.path.join(ROOT, "public/assets/sprites/player")
WPN_DIR = os.path.join(ROOT, "public/assets/weapons")
MANIFEST_PATH = os.path.join(ROOT, "src/data/gymratLayeredArms.json")
ART_DIR = "/home/fsoysaity/.gemini/antigravity/brain/8c263a5b-1cca-4955-8c54-b1584580e5d1"

rifle_shoot = Image.open(os.path.join(OUT_DIR, "gymrat_rifle_shoot.png")).convert("RGBA")
gymrat_walk = Image.open(os.path.join(OUT_DIR, "gymrat_walk.png")).convert("RGBA")
gymrat_one_hand = Image.open(os.path.join(OUT_DIR, "gymrat_one_hand_attack.png")).convert("RGBA")

BODY_CW, BODY_CH = 220, 290
GROUND_Y = 274
ANCHOR_X = 110
TARGET_H = 235

SKIN_LIGHT = (244, 140, 76, 255)
SKIN_MAIN = (232, 132, 68, 255)
SKIN_SHADOW = (212, 102, 42, 255)
OUTLINE = (0, 0, 0, 255)


def scale_frame_to_canvas(frame_img: Image.Image, target_h=TARGET_H, dx=0):
    arr = np.array(frame_img)
    ys, xs = np.where(arr[:, :, 3] > 20)
    crop = frame_img.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
    nw = int(round(crop.width * target_h / crop.height))
    scaled = crop.resize((nw, target_h), Image.NEAREST)
    canvas = Image.new("RGBA", (BODY_CW, BODY_CH), (0, 0, 0, 0))
    ox = ANCHOR_X - nw // 2 + dx
    oy = GROUND_Y - target_h
    canvas.alpha_composite(scaled, (ox, oy))
    return canvas


def add_clean_outline(img: Image.Image, y_min=80, y_max=170, thickness=6):
    """Restaura contorno negro duro estilo Superfighters donde se recortó el brazo."""
    arr = np.array(img)
    h, w = arr.shape[:2]
    alpha = arr[:, :, 3] > 120
    # Find exposed non-black skin pixels on right edge of torso in [y_min..y_max]
    for y in range(y_min, min(y_max, h)):
        xs = np.where(alpha[y])[0]
        if len(xs) == 0:
            continue
        rx = int(xs.max())
        # Check if right edge pixel is skin (not already black outline)
        r, g, b, a = arr[y, rx]
        if a > 120 and (int(r) + int(g) + int(b)) > 90:
            x0 = max(0, rx - thickness + 1)
            arr[y, x0 : rx + 1] = [0, 0, 0, 255]
    return Image.fromarray(arr, "RGBA")


# ── 1. BUILD gymrat_aim_body_2h.png & gymrat_aim_body.png (3x1, 220x290) ──
# Frame 0: Idle from gymrat_rifle_shoot F0 (clean sunglasses head, muscular stance)
f0_scaled = scale_frame_to_canvas(rifle_shoot.crop((0, 0, 360, 400)), target_h=TARGET_H, dx=10)
f0_arr = np.array(f0_scaled)
# Remove outstretched front arms (x >= 141, y in 70..152) cleanly (including top border line)
f0_arr[70:152, 141:220] = [0, 0, 0, 0]
# Also remove far-left arm bump if any outside shoulder (x < 66, y in 84..152)
f0_arr[84:152, 0:66] = [0, 0, 0, 0]
body_idle_2h = add_clean_outline(Image.fromarray(f0_arr, "RGBA"), 82, 152, thickness=6)

# Frame 1: Walk from gymrat_walk F1 (facing right!)
w1_scaled = scale_frame_to_canvas(gymrat_walk.crop((280, 0, 560, 400)), target_h=TARGET_H, dx=4)
w1_arr = np.array(w1_scaled)
# Remove extended right arm/hand in front of chest & hip (x >= 138, y in 82..202)
w1_arr[82:202, 138:220] = [0, 0, 0, 0]
# Remove far-left back arm protrusion (x < 68, y in 88..194)
w1_arr[88:194, 0:68] = [0, 0, 0, 0]
body_walk_2h = add_clean_outline(Image.fromarray(w1_arr, "RGBA"), 88, 198, thickness=6)

# Frame 2: Crouch (compressed legs + clean muscular torso)
body_crouch_2h = Image.new("RGBA", (BODY_CW, BODY_CH), (0, 0, 0, 0))
upper_2h = body_idle_2h.crop((0, 30, BODY_CW, 178))
legs_2h = body_idle_2h.crop((0, 178, BODY_CW, 276))
legs_crouch = legs_2h.resize((BODY_CW, 58), Image.NEAREST)
body_crouch_2h.alpha_composite(legs_crouch, (0, GROUND_Y - 58))
body_crouch_2h.alpha_composite(upper_2h, (0, GROUND_Y - 58 - 134))

# For 1H body (pistols), keep the same clean muscular torso (no floating extra arm)
# and add a subtle tucked back-hand guard on the far side for Idle/Walk/Crouch if desired,
# or share the ultra-clean torso so the aiming arm reads with 100% Superfighters clarity!
body_idle_1h = body_idle_2h.copy()
body_walk_1h = body_walk_2h.copy()
body_crouch_1h = body_crouch_2h.copy()

body_anchors = [
    {"frame": 0, "shoulder": {"x": 100, "y": 114}, "foot": {"x": ANCHOR_X, "y": GROUND_Y}},
    {"frame": 1, "shoulder": {"x": 102, "y": 114}, "foot": {"x": ANCHOR_X, "y": GROUND_Y}},
    {"frame": 2, "shoulder": {"x": 100, "y": 156}, "foot": {"x": ANCHOR_X, "y": GROUND_Y}},
]

for bid, frames in [
    ("gymrat_aim_body", [body_idle_1h, body_walk_1h, body_crouch_1h]),
    ("gymrat_aim_body_2h", [body_idle_2h, body_walk_2h, body_crouch_2h]),
]:
    sheet = Image.new("RGBA", (BODY_CW * 3, BODY_CH), (0, 0, 0, 0))
    for i, fr in enumerate(frames):
        sheet.alpha_composite(fr, (i * BODY_CW, 0))
    sheet.save(os.path.join(OUT_DIR, f"{bid}.png"))
    meta = {
        "id": bid,
        "image": f"/assets/sprites/player/{bid}.png",
        "cols": 3, "rows": 1, "totalFrames": 3,
        "cellWidth": BODY_CW, "cellHeight": BODY_CH,
        "width": BODY_CW * 3, "height": BODY_CH,
        "groundY": GROUND_Y, "anchorX": ANCHOR_X,
        "frameDurations": [4, 4, 4],
        "anchors": body_anchors,
    }
    with open(os.path.join(OUT_DIR, f"{bid}.meta.json"), "w") as f:
        json.dump(meta, f, indent=2)


# ── 2. MUSCULAR TAN PIXEL-ART LIMBS & FISTS (100% GYMRAT PALETTE) ──
def draw_gymrat_limb(draw: ImageDraw.ImageDraw, x0, y0, x1, y1, thickness=26):
    """Dibuja un brazo musculoso bronceado estilo Superfighters con contorno negro grueso."""
    steps = max(abs(x1 - x0), abs(y1 - y0), 1)
    half = thickness // 2
    border = 6  # coarse Superfighters pixel border matching Gymrat sprites
    # Pass 1: hard black outline
    for i in range(0, steps + 1, 3):
        t = i / steps
        cx = int(round(x0 + (x1 - x0) * t))
        cy = int(round(y0 + (y1 - y0) * t))
        draw.rectangle([cx - half - border, cy - half - border, cx + half + border, cy + half + border], fill=OUTLINE)
    # Pass 2: bottom muscular shadow
    for i in range(0, steps + 1, 3):
        t = i / steps
        cx = int(round(x0 + (x1 - x0) * t))
        cy = int(round(y0 + (y1 - y0) * t))
        draw.rectangle([cx - half, cy - half, cx + half, cy + half], fill=SKIN_SHADOW)
    # Pass 3: main tan skin fill (upper 70%)
    for i in range(0, steps + 1, 3):
        t = i / steps
        cx = int(round(x0 + (x1 - x0) * t))
        cy = int(round(y0 + (y1 - y0) * t))
        draw.rectangle([cx - half, cy - half, cx + half, cy + max(2, half - 5)], fill=SKIN_MAIN)
    # Pass 4: top highlight strip
    for i in range(0, steps + 1, 3):
        t = i / steps
        cx = int(round(x0 + (x1 - x0) * t))
        cy = int(round(y0 + (y1 - y0) * t))
        draw.rectangle([cx - half + 2, cy - half, cx + half - 2, cy - half + 4], fill=SKIN_LIGHT)


def make_gymrat_fist(size=26):
    """Crea un puño pixel-art bronceado con borde negro duro."""
    im = Image.new("RGBA", (size + 12, size + 12), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Outer black box
    d.rectangle([0, 0, size + 11, size + 11], fill=OUTLINE)
    # Shadow base
    d.rectangle([6, 6, size + 5, size + 5], fill=SKIN_SHADOW)
    # Main tan knuckles
    d.rectangle([6, 6, size + 5, size], fill=SKIN_MAIN)
    # Top highlight
    d.rectangle([8, 6, size + 3, 11], fill=SKIN_LIGHT)
    return im


def make_gymrat_1h_arm():
    """Brazo musculoso extendido de 1 mano (estilo Superfighters) para pistolas."""
    im = Image.new("RGBA", (118, 52), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Muscular bicep + forearm
    draw_gymrat_limb(d, 18, 26, 94, 26, thickness=22)
    # Bicep bump near shoulder
    d.rectangle([20, 12, 54, 18], fill=OUTLINE)
    d.rectangle([22, 16, 52, 24], fill=SKIN_LIGHT)
    return im


arm_1h = make_gymrat_1h_arm()
hand_fist = make_gymrat_fist(18)  # 30x30 crisp muscular fist
hand_patch_1h = make_gymrat_fist(16)  # 28x28 grip fingers overlay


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
        arm_ox = SH_X - 18 + recoil_dx
        arm_oy = SH_Y - arm_1h.height // 2
        cell.alpha_composite(arm_1h, (arm_ox, arm_oy))
        wpn_ox = arm_ox + wpn_dx + 6
        wpn_oy = arm_oy + wpn_dy + 2
        cell.alpha_composite(p_scaled, (wpn_ox, wpn_oy))
        cell.alpha_composite(hand_patch_1h, (arm_ox + 84, arm_oy + 12))

        mx = wpn_ox + p_scaled.width + 2
        my = wpn_oy + muzzle_y_off
        if with_flash:
            draw_flash(cell, mx, my, flash_style)
        if with_smoke:
            draw_smoke(cell, mx, my)
        if deg != 0:
            cell = cell.rotate(-deg, resample=Image.NEAREST, center=(SH_X, SH_Y))
        return cell, (arm_ox + 96, SH_Y), (mx, my), (wpn_ox + 26, wpn_oy + 6)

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
    out_id = f"gymrat_arms_{slug}"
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
    stance = cfg.get("stance", "rifle")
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
            arm_ox = SH_X - 18 + recoil_dx
            arm_oy = SH_Y - arm_1h.height // 2
            draw_pull = -22 if frame_idx == 0 else (-6 if frame_idx == 3 else 18)
            draw_gymrat_limb(d, SH_X - 6, SH_Y - 2, SH_X + 24 + draw_pull, SH_Y + 4, thickness=22)
            cell.alpha_composite(arm_1h, (arm_ox, arm_oy))
            wpn_ox = arm_ox + 92
            wpn_oy = SH_Y - p_scaled.height // 2
            cell.alpha_composite(p_scaled, (wpn_ox, wpn_oy))
            if frame_idx == 0:
                str_x = wpn_ox + 6
                pull_x = SH_X + 26 + draw_pull
                d.line([(str_x, wpn_oy + 6), (pull_x, SH_Y), (str_x, wpn_oy + p_scaled.height - 6)], fill=(226, 232, 240, 255), width=3)
                d.rectangle([pull_x, SH_Y - 3, wpn_ox + p_scaled.width + 18, SH_Y + 3], fill=(217, 119, 6, 255))
                d.rectangle([wpn_ox + p_scaled.width + 14, SH_Y - 5, wpn_ox + p_scaled.width + 24, SH_Y + 5], fill=(226, 232, 240, 255))
            cell.alpha_composite(hand_patch_1h, (arm_ox + 82, arm_oy + 12))
            cell.alpha_composite(hand_fist, (SH_X + 12 + draw_pull, SH_Y - 14))
            mx = wpn_ox + p_scaled.width + 6
            my = SH_Y
            grip_pt = (arm_ox + 94, SH_Y)
            eject_pt = (SH_X + 20, SH_Y)

        elif stance == "bazooka":
            wpn_ox = SH_X + wpn_dx + recoil_dx
            wpn_oy = SH_Y + wpn_dy
            fore_x = wpn_ox + int(round(p_scaled.width * foregrip_ratio))
            rear_x = SH_X + 24 + recoil_dx
            tube_bot_y = wpn_oy + p_scaled.height - 14

            draw_gymrat_limb(d, SH_X + 4 + recoil_dx, SH_Y + 4, fore_x - 6, tube_bot_y + 4, thickness=22)
            draw_gymrat_limb(d, SH_X - 6 + recoil_dx, SH_Y + 4, SH_X + 12 + recoil_dx, SH_Y + 18, thickness=22)
            draw_gymrat_limb(d, SH_X + 12 + recoil_dx, SH_Y + 18, rear_x + 6, tube_bot_y + 4, thickness=20)

            cell.alpha_composite(p_scaled, (wpn_ox, wpn_oy))
            cell.alpha_composite(hand_fist, (rear_x - 6, tube_bot_y - 12))
            cell.alpha_composite(hand_fist, (fore_x - 12, tube_bot_y - 14))

            mx = wpn_ox + p_scaled.width + 2
            my = wpn_oy + muzzle_y_off
            grip_pt = (rear_x + 6, tube_bot_y)
            eject_pt = (wpn_ox - 4, my)
            if with_flash:
                draw_backblast(cell, wpn_ox - 2, my)

        elif stance == "heavy":
            wpn_ox = SH_X + wpn_dx + recoil_dx
            wpn_oy = SH_Y + wpn_dy
            fore_x = wpn_ox + int(round(p_scaled.width * foregrip_ratio))
            rear_x = SH_X + 18 + recoil_dx
            grip_y = wpn_oy + int(round(p_scaled.height * 0.62))

            draw_gymrat_limb(d, SH_X + 6 + recoil_dx, SH_Y + 6, fore_x, grip_y + 6, thickness=24)
            draw_gymrat_limb(d, SH_X - 8 + recoil_dx, SH_Y + 4, SH_X - 2 + recoil_dx, SH_Y + 26, thickness=24)
            draw_gymrat_limb(d, SH_X - 2 + recoil_dx, SH_Y + 26, rear_x + 12, grip_y + 2, thickness=22)

            cell.alpha_composite(p_scaled, (wpn_ox, wpn_oy))
            cell.alpha_composite(hand_fist, (rear_x, grip_y - 14))
            cell.alpha_composite(hand_fist, (fore_x - 10, grip_y - 8))

            mx = wpn_ox + p_scaled.width + 2
            my = wpn_oy + muzzle_y_off
            grip_pt = (rear_x + 12, grip_y)
            eject_pt = (wpn_ox + int(round(p_scaled.width * 0.45)), wpn_oy + 8)

        else:
            wpn_ox = SH_X + wpn_dx + recoil_dx
            wpn_oy = SH_Y + wpn_dy
            fore_x = wpn_ox + int(round(p_scaled.width * foregrip_ratio))
            rear_x = SH_X + 26 + recoil_dx
            grip_y = SH_Y + 2

            draw_gymrat_limb(d, SH_X + 4 + recoil_dx, SH_Y + 4, fore_x, grip_y + 4, thickness=22)
            draw_gymrat_limb(d, SH_X - 8 + recoil_dx, SH_Y + 2, SH_X + 6 + recoil_dx, SH_Y + 18, thickness=22)
            draw_gymrat_limb(d, SH_X + 6 + recoil_dx, SH_Y + 18, rear_x + 6, grip_y, thickness=20)

            cell.alpha_composite(p_scaled, (wpn_ox, wpn_oy))
            cell.alpha_composite(hand_fist, (rear_x - 4, grip_y - 12))
            cell.alpha_composite(hand_fist, (fore_x - 10, grip_y - 10))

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
    out_id = f"gymrat_arms_{slug}"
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
previews = []

for name, cfg in PISTOL_CONFIGS.items():
    meta, sheet = build_pistol_sheet(name, cfg)
    manifest[name] = meta
    if name in ("Pistol", "Magnum", "Uzi", "FlareGun"):
        previews.append((name, meta, sheet))

for name, cfg in TWO_HAND_CONFIGS.items():
    meta, sheet = build_two_hand_sheet(name, cfg)
    manifest[name] = meta
    if name in ("Assault", "Shotgun", "Sniper", "TommyGun", "M60", "Flamethrower", "Bazooka", "Bow"):
        previews.append((name, meta, sheet))

manifest["Rifle"] = {**manifest["Assault"], "weaponType": "Rifle"}

with open(MANIFEST_PATH, "w") as f:
    json.dump(manifest, f, indent=2)

# Visual preview sheet (4x3 = 12 representative firearms across all stances!)
cols = 4
rows = (len(previews) + cols - 1) // cols
PW, PH = 300, 290
contact = Image.new("RGBA", (PW * cols, PH * rows), (235, 240, 246, 255))
dc = ImageDraw.Draw(contact)
b_sh = body_anchors[0]["shoulder"]

for idx, (name, meta, sheet) in enumerate(previews):
    r, c = divmod(idx, cols)
    x0, y0 = c * PW, r * PH
    dc.rectangle([x0, y0, x0 + PW - 1, y0 + PH - 1], outline=(180, 190, 205, 255))
    dc.text((x0 + 8, y0 + 6), f"Gymrat — {name} ({meta['gripKind']})", fill=(15, 23, 42, 255))

    cw, ch = meta["cellWidth"], meta["cellHeight"]
    frame_to_show = 0 if name == "Bow" else 1
    a_cell = sheet.crop((cw * frame_to_show, 0, cw * (frame_to_show + 1), ch))
    a_sh = meta["anchors"][frame_to_show]["shoulder"]
    mz = meta["anchors"][frame_to_show]["muzzle"]

    bx, by = x0 + 10, y0 + 6
    contact.alpha_composite(body_idle_2h, (bx, by))
    contact.alpha_composite(a_cell, (bx + b_sh["x"] - a_sh["x"], by + b_sh["y"] - a_sh["y"]))
    mx = bx + b_sh["x"] + (mz["x"] - a_sh["x"])
    my = by + b_sh["y"] + (mz["y"] - a_sh["y"])
    dc.line([(mx - 5, my), (mx + 5, my)], fill=(220, 38, 38, 255), width=2)
    dc.line([(mx, my - 5), (mx, my + 5)], fill=(220, 38, 38, 255), width=2)

contact.save(os.path.join(ART_DIR, "preview_gymrat_firearms.png"))
print(f"Generated gymrat_aim_body + gymrat_aim_body_2h + {len(manifest)} Gymrat firearm sheets + preview_gymrat_firearms.png!")
