#!/usr/bin/env python3
"""
build_santaclo_locomotion_and_grab.py — Unifica en escala, línea de suelo y estética
Superfighters los 5 sprite sheets de locomoción + atrapar de Santaclo (320x320/celda):
  - santaclo_walk.png (1920x320, 6x1) — ciclo de caminata fluido con pasos claros
  - santaclo_run.png  (1920x320, 6x1) — sprint pesado con saco rojo
  - santaclo_jump.png (1920x320, 6x1) — salto + agachado + aterrizaje
  - santaclo_roll.png (1920x320, 6x1) — voltereta táctica limpia
  - santaclo_grab.png (1280x320, 4x1) — NUEVO: atrapar/grappling (alcance -> agarre -> clinch -> empuje)
Con --apply escribe a public/assets/sprites/player/ y actualiza src/data/frameMeta.json.
"""
from PIL import Image, ImageDraw
import numpy as np
from collections import deque
import json
import os
import sys

ROOT = "/home/fsoysaity/Documentos/superN-0.1"
OUT_DIR = os.path.join(ROOT, "public/assets/sprites/player")
FRAME_META_PATH = os.path.join(ROOT, "src/data/frameMeta.json")
ART_DIR = "/home/fsoysaity/.gemini/antigravity/brain/8c263a5b-1cca-4955-8c54-b1584580e5d1"
STAGE_DIR = os.path.join(ART_DIR, "santaclo_locomotion_stage")
SCRATCH_DIR = os.path.join(ART_DIR, "scratch")
os.makedirs(STAGE_DIR, exist_ok=True)
os.makedirs(SCRATCH_DIR, exist_ok=True)

APPLY = "--apply" in sys.argv
CW, CH = 320, 320
GROUND_Y = 314
TARGET_H = 290

# Backups idempotentes de las hojas originales antes de sobrescribir
def load_orig(filename: str) -> Image.Image:
    src = os.path.join(OUT_DIR, filename)
    bkp = os.path.join(SCRATCH_DIR, f"orig_{filename}")
    if not os.path.exists(bkp):
        Image.open(src).save(bkp)
    return Image.open(bkp).convert("RGBA")


walk_orig = load_orig("santaclo_walk.png")
run_orig = load_orig("santaclo_run.png")
jump_orig = load_orig("santaclo_jump.png")
roll_orig = load_orig("santaclo_roll.png")
melee_orig = load_orig("santaclo_melee.png")
one_hand_orig = load_orig("santaclo_one_hand_attack.png")

RED_LIGHT = (226, 48, 32, 255)
RED_MAIN = (188, 28, 18, 255)
RED_DARK = (128, 18, 12, 255)
GLOVE_MAIN = (46, 48, 54, 255)
GLOVE_LIGHT = (76, 80, 88, 255)
OUTLINE = (0, 0, 0, 255)


def keep_main_component(img: Image.Image) -> Image.Image:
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


def draw_santa_arm(d: ImageDraw.ImageDraw, x0: int, y0: int, x1: int, y1: int, thickness=26):
    steps = max(abs(x1 - x0), abs(y1 - y0), 1)
    half = thickness // 2
    border = 6
    for i in range(0, steps + 1, 3):
        t = i / steps
        cx = int(round(x0 + (x1 - x0) * t))
        cy = int(round(y0 + (y1 - y0) * t))
        d.rectangle([cx - half - border, cy - half - border, cx + half + border, cy + half + border], fill=OUTLINE)
    for i in range(0, steps + 1, 3):
        t = i / steps
        cx = int(round(x0 + (x1 - x0) * t))
        cy = int(round(y0 + (y1 - y0) * t))
        d.rectangle([cx - half, cy - half, cx + half, cy + half], fill=RED_DARK)
    for i in range(0, steps + 1, 3):
        t = i / steps
        cx = int(round(x0 + (x1 - x0) * t))
        cy = int(round(y0 + (y1 - y0) * t))
        d.rectangle([cx - half, cy - half, cx + half, cy + max(2, half - 6)], fill=RED_MAIN)
    for i in range(0, steps + 1, 3):
        t = i / steps
        cx = int(round(x0 + (x1 - x0) * t))
        cy = int(round(y0 + (y1 - y0) * t))
        d.rectangle([cx - half + 2, cy - half, cx + half - 2, cy - half + 5], fill=RED_LIGHT)


def draw_black_glove(d: ImageDraw.ImageDraw, cx: int, cy: int, size=24):
    h = size // 2
    d.rectangle([cx - h - 6, cy - h - 6, cx + h + 6, cy + h + 6], fill=OUTLINE)
    d.rectangle([cx - h, cy - h, cx + h, cy + h], fill=GLOVE_MAIN)
    d.rectangle([cx - h + 2, cy - h, cx + h - 2, cy - h + 6], fill=GLOVE_LIGHT)


def pack_frames(frames, cell_w=CW, cell_h=CH, ground_y=GROUND_Y, scale_mode="uniform_h", target_h=TARGET_H, y_offsets=None, durations=None):
    if scale_mode == "uniform_h":
        ref_h = max(fr.height for fr in frames)
        scales = [target_h / ref_h] * len(frames)
    elif scale_mode == "per_frame_h":
        scales = [target_h / fr.height for fr in frames]
    else:
        scales = [scale_mode] * len(frames)

    sheet = Image.new("RGBA", (cell_w * len(frames), cell_h), (0, 0, 0, 0))
    metas = []
    durs = durations or [5] * len(frames)
    for i, fr in enumerate(frames):
        sc = scales[i]
        nw = max(1, int(round(fr.width * sc)))
        nh = max(1, int(round(fr.height * sc)))
        max_w = int(cell_w * 0.94)
        if nw > max_w:
            s2 = max_w / nw
            nw, nh = int(round(nw * s2)), int(round(nh * s2))
        if nh > ground_y - 10:
            s2 = (ground_y - 10) / nh
            nw, nh = int(round(nw * s2)), int(round(nh * s2))
        resized = fr.resize((nw, nh), Image.NEAREST)
        ox = (cell_w - nw) // 2
        y_off = y_offsets[i] if y_offsets else 0
        oy = min(cell_h - nh - 2, max(4, ground_y - nh + y_off))
        sheet.alpha_composite(resized, (i * cell_w + ox, oy))
        metas.append({
            "index": i,
            "col": i,
            "row": 0,
            "cellX": i * cell_w,
            "cellY": 0,
            "cellW": cell_w,
            "cellH": cell_h,
            "x": i * cell_w + ox,
            "y": oy,
            "w": nw,
            "h": nh,
            "anchorX": nw // 2,
            "anchorY": nh - 1,
            "groundY": ground_y,
            "centerX": i * cell_w + ox + nw // 2,
            "durationTicks": durs[i],
        })
    return sheet, metas


# 1. WALK (6x1): ciclo claro combinando pasos reales con zancada + paso intermedio + ligero bobbing
w_raw = [slice_clean(walk_orig, 6, i) for i in range(6)]
r_raw = [slice_clean(run_orig, 6, i) for i in range(6)]
# Build distinct 6-frame walk cycle: contact -> down -> passing -> opposite contact -> down -> passing
walk_frames = [w_raw[0], w_raw[1], r_raw[2], w_raw[3], r_raw[4], w_raw[5]]
walk_y_off = [0, 3, -4, 0, 3, -3]
walk_sheet, walk_metas = pack_frames(
    walk_frames,
    scale_mode="uniform_h",
    target_h=TARGET_H,
    y_offsets=walk_y_off,
    durations=[5, 5, 5, 5, 5, 5],
)

# 2. RUN (6x1): cleaned & unified from santaclo_run.png
run_sheet, run_metas = pack_frames(
    r_raw,
    scale_mode="uniform_h",
    target_h=TARGET_H,
    durations=[4, 4, 4, 4, 4, 4],
)

# 3. JUMP (6x1): cleaned & unified from santaclo_jump.png (F0 crouch -> F1 launch -> F2 rise -> F3 apex -> F4 fall -> F5 land)
j_raw = [slice_clean(jump_orig, 6, i) for i in range(6)]
jump_ref_scale = TARGET_H / max(fr.height for fr in j_raw)
jump_y_off = [0, -6, -16, -20, -10, 0]
jump_sheet, jump_metas = pack_frames(
    j_raw,
    scale_mode=jump_ref_scale,
    y_offsets=jump_y_off,
    durations=[4, 4, 4, 4, 4, 4],
)

# 4. ROLL (6x1): cleaned & unified from santaclo_roll.png
ro_raw = [slice_clean(roll_orig, 6, i) for i in range(6)]
roll_ref_scale = TARGET_H / ro_raw[5].height
roll_sheet, roll_metas = pack_frames(
    ro_raw,
    scale_mode=roll_ref_scale,
    durations=[3, 2, 2, 2, 3, 3],
)

# 5. GRAB (4x1, NUEVO): construir 4 poses de atrapar/grappling 100% fieles a Santaclo
# Base frames from santaclo_one_hand_attack (clean) & santaclo_melee
oh_raw = [slice_clean(one_hand_orig, 5, i) for i in range(5)]
ml_raw = [slice_clean(melee_orig, 6, i) for i in range(6)]

def make_santa_grab_cell(base_spr: Image.Image, arms_spec, strip_front_arm=True):
    cell = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    sc = TARGET_H / base_spr.height
    nw = int(round(base_spr.width * sc))
    nh = int(round(base_spr.height * sc))
    if nw > 240:
        s2 = 240 / nw
        nw, nh = int(round(nw * s2)), int(round(nh * s2))
    r = base_spr.resize((nw, nh), Image.NEAREST)
    ox = 128 - nw // 2
    oy = GROUND_Y - nh
    cell.alpha_composite(r, (ox, oy))
    if strip_front_arm:
        # Remove original extended front arm pixels (x >= 182, y in 60..195) so there's NEVER a 3rd hand!
        arr = np.array(cell)
        arr[58:198, 182:CW] = [0, 0, 0, 0]
        cell = Image.fromarray(arr, "RGBA")
    d = ImageDraw.Draw(cell)
    for (x0, y0, mx, my, x1, y1, gx, gy) in arms_spec:
        draw_santa_arm(d, x0, y0, mx, my, thickness=22)
        draw_santa_arm(d, mx, my, x1, y1, thickness=20)
        draw_black_glove(d, gx, gy, size=20)
    bb = cell.getbbox()
    return cell.crop(bb) if bb else cell

# F0: Lunging forward reaching out with both gloved hands to catch
grab_f0 = make_santa_grab_cell(oh_raw[3], [
    (150, 148, 192, 144, 228, 134, 238, 132),
    (138, 162, 184, 166, 224, 162, 234, 160),
], strip_front_arm=True)
# F1: Clamping both gloved hands firmly at chest level (bent elbows)
grab_f1 = make_santa_grab_cell(ml_raw[0], [
    (150, 152, 182, 160, 212, 148, 220, 146),
    (134, 168, 170, 178, 206, 168, 214, 166),
], strip_front_arm=True)
# F2: Heavy clinch holding opponent tightly close to torso
grab_f2 = make_santa_grab_cell(ml_raw[2], [
    (144, 154, 172, 168, 196, 154, 204, 152),
    (130, 168, 162, 182, 190, 172, 198, 170),
], strip_front_arm=True)
# F3: Heaving/throwing follow-through forward with both arms (clean, zero extra hands!)
grab_f3 = make_santa_grab_cell(oh_raw[3], [
    (152, 144, 196, 134, 236, 118, 246, 114),
    (142, 160, 192, 154, 234, 144, 244, 142),
], strip_front_arm=True)

grab_sheet, grab_metas = pack_frames(
    [grab_f0, grab_f1, grab_f2, grab_f3],
    cell_w=340,
    cell_h=CH,
    scale_mode=1.0,
    durations=[4, 4, 5, 5],
)

outputs = [
    ("santaclo_walk", walk_sheet, walk_metas, 6, CW),
    ("santaclo_run", run_sheet, run_metas, 6, CW),
    ("santaclo_jump", jump_sheet, jump_metas, 6, CW),
    ("santaclo_roll", roll_sheet, roll_metas, 6, CW),
    ("santaclo_grab", grab_sheet, grab_metas, 4, 340),
]

for sid, sh, metas, cols, cw in outputs:
    sh.save(os.path.join(STAGE_DIR, f"{sid}.png"))
    if APPLY:
        sh.save(os.path.join(OUT_DIR, f"{sid}.png"))

if APPLY:
    with open(FRAME_META_PATH) as f:
        fm = json.load(f)
    for sid, sh, metas, cols, cw in outputs:
        fm[sid] = {
            "id": sid,
            "image": f"/assets/sprites/player/{sid}.png",
            "cols": cols,
            "rows": 1,
            "totalFrames": cols,
            "cellWidth": cw,
            "cellHeight": CH,
            "width": cw * cols,
            "height": CH,
            "frameDurations": [m["durationTicks"] for m in metas],
            "frames": metas,
        }
        with open(os.path.join(OUT_DIR, f"{sid}.meta.json"), "w") as mf:
            json.dump(fm[sid], mf, indent=2)
    with open(FRAME_META_PATH, "w") as f:
        json.dump(fm, f, indent=2)

# Unified visual preview (5 rows)
ROW_H = 175
CELL_PW = 165
LABEL_W = 145
prev = Image.new("RGBA", (LABEL_W + CELL_PW * 6, ROW_H * 5 + 10), (236, 240, 245, 255))
dp = ImageDraw.Draw(prev)
row_labels = [
    ("CAMINAR (6)", walk_sheet, 6, CW),
    ("CORRER (6)", run_sheet, 6, CW),
    ("SALTAR (6)", jump_sheet, 6, CW),
    ("RODAR (6)", roll_sheet, 6, CW),
    ("ATRAPAR (4)", grab_sheet, 4, 340),
]
for r_idx, (label, sh, cols, cw) in enumerate(row_labels):
    y0 = r_idx * ROW_H + 5
    dp.rectangle([0, y0, prev.width - 1, y0 + ROW_H - 4], fill=(244, 247, 251, 255), outline=(190, 200, 215, 255))
    dp.text((12, y0 + ROW_H // 2 - 8), label, fill=(15, 23, 42, 255))
    gy_prev = y0 + int(round(GROUND_Y * (ROW_H - 12) / CH)) + 4
    dp.line([(LABEL_W, gy_prev), (prev.width - 10, gy_prev)], fill=(203, 213, 225, 255), width=1)
    for c_idx in range(cols):
        cell = sh.crop((c_idx * cw, 0, (c_idx + 1) * cw, CH))
        sc = (ROW_H - 12) / CH
        th = cell.resize((int(round(cw * sc)), int(round(CH * sc))), Image.NEAREST)
        x0 = LABEL_W + c_idx * CELL_PW + (CELL_PW - th.width) // 2
        prev.alpha_composite(th, (x0, y0 + 4))

prev_path = os.path.join(ART_DIR, "preview_santaclo_locomotion_grab.png")
prev.save(prev_path)
print(f"Done! Preview saved to {prev_path} (APPLY={APPLY})")
