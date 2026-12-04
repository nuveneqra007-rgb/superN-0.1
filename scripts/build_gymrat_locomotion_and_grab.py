#!/usr/bin/env python3
"""
build_gymrat_locomotion_and_grab.py — Limpia, unifica en escala/suelo y empaca
los 5 sprite sheets de locomoción + atrapar del Gymrat estilo Superfighters:
  - gymrat_walk.png (1680x400, 6x1, cw=280)
  - gymrat_run.png  (1800x400, 6x1, cw=300)
  - gymrat_jump.png (1800x400, 6x1, cw=300)
  - gymrat_roll.png (1800x400, 6x1, cw=300)
  - gymrat_grab.png (1200x400, 4x1, cw=300)
Por defecto escribe en ART_DIR/gymrat_preview_out y genera preview_gymrat_locomotion_grab.png.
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
STAGE_DIR = os.path.join(ART_DIR, "gymrat_locomotion_stage")
os.makedirs(STAGE_DIR, exist_ok=True)

APPLY = "--apply" in sys.argv
TARGET_H = 312
GROUND_Y = 386
CELL_H = 400


def strip_white_bg_flood(img: Image.Image, white_thresh=232) -> Image.Image:
    """Elimina el fondo blanco conectado a los bordes y halos grises claros de JPEG."""
    arr = np.array(img.convert("RGBA"))
    h, w = arr.shape[:2]
    r, g, b = arr[:, :, 0].astype(int), arr[:, :, 1].astype(int), arr[:, :, 2].astype(int)
    is_bg_like = (r > white_thresh) & (g > white_thresh) & (b > white_thresh)

    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if is_bg_like[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if is_bg_like[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_bg_like[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if is_bg_like[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_like[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    arr[visited, 3] = 0
    # Also strip any isolated pure-white interior pockets between legs/arms
    interior_white = (arr[:, :, 3] > 0) & (r > 240) & (g > 240) & (b > 240)
    arr[interior_white, 3] = 0

    # Clean 1px semi-white JPEG fringe touching transparent pixels
    alpha = arr[:, :, 3] > 0
    padded = np.pad(alpha, 1, mode="constant", constant_values=False)
    touches_bg = (
        ~padded[:-2, 1:-1] | ~padded[2:, 1:-1] | ~padded[1:-1, :-2] | ~padded[1:-1, 2:]
    )
    fringe = alpha & touches_bg & (r > 180) & (g > 180) & (b > 180)
    arr[fringe, 3] = 0
    return Image.fromarray(arr, "RGBA")


def keep_main_component(img: Image.Image) -> Image.Image:
    """Conserva únicamente el componente conectado principal del personaje."""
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


def extract_components_sorted(img: Image.Image, min_pixels=1200):
    """Encuentra todos los sprites independientes en una hoja (por columnas/filas)."""
    clean = strip_white_bg_flood(img)
    arr = np.array(clean)
    alpha = arr[:, :, 3] > 20
    h, w = alpha.shape
    labels = np.zeros((h, w), dtype=np.int32)
    cur = 0
    comps = []
    for y in range(h):
        for x in range(w):
            if alpha[y, x] and labels[y, x] == 0:
                cur += 1
                q = deque([(y, x)])
                labels[y, x] = cur
                xs, ys = [], []
                while q:
                    cy, cx = q.popleft()
                    xs.append(cx)
                    ys.append(cy)
                    for ny in range(max(0, cy - 2), min(h, cy + 3)):
                        for nx in range(max(0, cx - 2), min(w, cx + 3)):
                            if alpha[ny, nx] and labels[ny, nx] == 0:
                                labels[ny, nx] = cur
                                q.append((ny, nx))
                if len(xs) >= min_pixels:
                    x0, x1 = min(xs), max(xs) + 1
                    y0, y1 = min(ys), max(ys) + 1
                    sub = arr[y0:y1, x0:x1].copy()
                    sub_lbl = labels[y0:y1, x0:x1]
                    sub[sub_lbl != cur, 3] = 0
                    comps.append({
                        "cx": (x0 + x1) / 2.0,
                        "cy": (y0 + y1) / 2.0,
                        "bbox": (x0, y0, x1, y1),
                        "img": Image.fromarray(sub, "RGBA"),
                    })
    return comps


def pack_frames(frames, cell_w, cell_h=CELL_H, ground_y=GROUND_Y, scale_mode="uniform_h", target_h=TARGET_H, max_w_ratio=0.92, y_offsets=None):
    """Empaca frames normalizados en una tira horizontal."""
    # Compute uniform scale from tallest standing frame (or per-frame if needed)
    if scale_mode == "uniform_h":
        ref_h = max(fr.height for fr in frames)
        base_scale = target_h / ref_h
        scales = [base_scale] * len(frames)
    elif scale_mode == "per_frame_h":
        scales = [target_h / fr.height for fr in frames]
    else:
        scales = [scale_mode] * len(frames)

    sheet = Image.new("RGBA", (cell_w * len(frames), cell_h), (0, 0, 0, 0))
    frame_metas = []
    for i, fr in enumerate(frames):
        sc = scales[i]
        nw = int(round(fr.width * sc))
        nh = int(round(fr.height * sc))
        max_w = int(cell_w * max_w_ratio)
        if nw > max_w:
            sc2 = max_w / nw
            nw = int(round(nw * sc2))
            nh = int(round(nh * sc2))
        if nh > ground_y - 12:
            sc2 = (ground_y - 12) / nh
            nw = int(round(nw * sc2))
            nh = int(round(nh * sc2))
        resized = fr.resize((nw, nh), Image.NEAREST)
        ox = (cell_w - nw) // 2
        y_off = y_offsets[i] if y_offsets else 0
        oy = min(cell_h - nh - 2, max(4, ground_y - nh + y_off))
        sheet.alpha_composite(resized, (i * cell_w + ox, oy))
        frame_metas.append({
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
            "durationTicks": 5,
        })
    return sheet, frame_metas


# 1. WALK (6x1 from gen_gymrat_walk)
walk_raw = Image.open(os.path.join(ART_DIR, "gen_gymrat_walk_1796398948078.jpg"))
walk_comps = sorted(extract_components_sorted(walk_raw), key=lambda c: c["cx"])
assert len(walk_comps) == 6, f"Expected 6 walk frames, got {len(walk_comps)}"
walk_sheet, walk_metas = pack_frames([c["img"] for c in walk_comps], cell_w=280, scale_mode="per_frame_h", target_h=TARGET_H)

# 2. RUN (2x4 -> select 6 fluid cycle frames from gen_gymrat_run)
run_raw = Image.open(os.path.join(ART_DIR, "gen_gymrat_run_1796398948519.jpg"))
run_comps = extract_components_sorted(run_raw)
assert len(run_comps) == 8, f"Expected 8 run frames, got {len(run_comps)}"
mid_y = run_raw.height / 2.0
row0 = sorted([c for c in run_comps if c["cy"] < mid_y], key=lambda c: c["cx"])
row1 = sorted([c for c in run_comps if c["cy"] >= mid_y], key=lambda c: c["cx"])
# Best 6-frame alternating run cycle: R0[0], R0[1], R0[2], R1[0], R1[2], R1[3]
run_frames = [row0[0]["img"], row0[1]["img"], row0[2]["img"], row1[0]["img"], row1[2]["img"], row1[3]["img"]]
run_sheet, run_metas = pack_frames(run_frames, cell_w=300, scale_mode="uniform_h", target_h=TARGET_H, max_w_ratio=0.98)

# 3. JUMP (6x1 from gen_gymrat_jump — normalize vertical arc to clean Superfighters jump cells)
jump_raw = Image.open(os.path.join(ART_DIR, "gen_gymrat_jump_1796398948438.jpg"))
jump_comps = sorted(extract_components_sorted(jump_raw), key=lambda c: c["cx"])
assert len(jump_comps) == 6, f"Expected 6 jump frames, got {len(jump_comps)}"
# Use F1 (tallest extended launch) as reference scale so crouch/tuck frames stay proportionally shorter!
jump_ref_scale = (TARGET_H + 14) / jump_comps[1]["img"].height
jump_y_offsets = [0, -8, -28, -42, -16, 0]
jump_sheet, jump_metas = pack_frames(
    [c["img"] for c in jump_comps],
    cell_w=300,
    scale_mode=jump_ref_scale,
    y_offsets=jump_y_offsets,
)

# 4. ROLL (clean authentic gymrat_roll.png: fix gray headband/hair on F0 using F5's clean bald head + unify scale)
roll_orig = Image.open(os.path.join(OUT_DIR, "gymrat_roll.png")).convert("RGBA")
roll_cw = roll_orig.width // 6
roll_frames = []
f5_cell = keep_main_component(roll_orig.crop((5 * roll_cw, 0, 6 * roll_cw, roll_orig.height)))
f5_crop = f5_cell.crop(f5_cell.getbbox())
for i in range(6):
    cell = keep_main_component(roll_orig.crop((i * roll_cw, 0, (i + 1) * roll_cw, roll_orig.height)))
    crop = cell.crop(cell.getbbox())
    if i == 0:
        # Replace gray forehead strip on F0 with clean tan skin matching F5
        arr = np.array(crop)
        h0, w0 = arr.shape[:2]
        # Top head region (y in 0..42): replace gray-ish non-black pixels with Gymrat tan
        head = arr[:44, :]
        r, g, b, a = head[:, :, 0], head[:, :, 1], head[:, :, 2], head[:, :, 3]
        is_gray = (a > 120) & (np.abs(r.astype(int) - g.astype(int)) < 25) & (r > 35) & (r < 140)
        head[is_gray] = [232, 132, 68, 255]
        arr[:44, :] = head
        crop = Image.fromarray(arr, "RGBA")
    roll_frames.append(crop)

roll_ref_scale = TARGET_H / f5_crop.height
roll_sheet, roll_metas = pack_frames(roll_frames, cell_w=300, scale_mode=roll_ref_scale)

# 5. GRAB (4x1 from gen_gymrat_grab — cell_w=340 so extended arms stay 100% same height!)
grab_raw = Image.open(os.path.join(ART_DIR, "gen_gymrat_grab_1796398949418.jpg"))
grab_comps = sorted(extract_components_sorted(grab_raw), key=lambda c: c["cx"])
assert len(grab_comps) == 4, f"Expected 4 grab frames, got {len(grab_comps)}"
grab_sheet, grab_metas = pack_frames([c["img"] for c in grab_comps], cell_w=340, scale_mode="uniform_h", target_h=TARGET_H, max_w_ratio=0.98)

outputs = [
    ("gymrat_walk", walk_sheet, walk_metas, 6, 280),
    ("gymrat_run", run_sheet, run_metas, 6, 300),
    ("gymrat_jump", jump_sheet, jump_metas, 6, 300),
    ("gymrat_roll", roll_sheet, roll_metas, 6, 300),
    ("gymrat_grab", grab_sheet, grab_metas, 4, 340),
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
            "cellHeight": CELL_H,
            "width": cw * cols,
            "height": CELL_H,
            "frameDurations": [m["durationTicks"] for m in metas],
            "frames": metas,
        }
        with open(os.path.join(OUT_DIR, f"{sid}.meta.json"), "w") as mf:
            json.dump(fm[sid], mf, indent=2)
    with open(FRAME_META_PATH, "w") as f:
        json.dump(fm, f, indent=2)

# Build unified visual preview (5 rows x up to 6 cols, scaled nicely to 180px tall per row)
ROW_H = 190
CELL_PW = 160
LABEL_W = 140
prev = Image.new("RGBA", (LABEL_W + CELL_PW * 6, ROW_H * 5 + 10), (236, 240, 245, 255))
dp = ImageDraw.Draw(prev)
row_labels = [
    ("CAMINAR (6)", walk_sheet, 6, 280),
    ("CORRER (6)", run_sheet, 6, 300),
    ("SALTAR (6)", jump_sheet, 6, 300),
    ("RODAR (6)", roll_sheet, 6, 300),
    ("ATRAPAR (4)", grab_sheet, 4, 340),
]

for r_idx, (label, sh, cols, cw) in enumerate(row_labels):
    y0 = r_idx * ROW_H + 5
    dp.rectangle([0, y0, prev.width - 1, y0 + ROW_H - 4], fill=(244, 247, 251, 255), outline=(190, 200, 215, 255))
    dp.text((12, y0 + ROW_H // 2 - 8), label, fill=(15, 23, 42, 255))
    # Draw ground reference line across row
    gy_prev = y0 + int(round(GROUND_Y * (ROW_H - 12) / CELL_H)) + 4
    dp.line([(LABEL_W, gy_prev), (prev.width - 10, gy_prev)], fill=(203, 213, 225, 255), width=1)
    for c_idx in range(cols):
        cell = sh.crop((c_idx * cw, 0, (c_idx + 1) * cw, CELL_H))
        scale = (ROW_H - 12) / CELL_H
        nw = int(round(cw * scale))
        nh = int(round(CELL_H * scale))
        thumb = cell.resize((nw, nh), Image.NEAREST)
        x0 = LABEL_W + c_idx * CELL_PW + (CELL_PW - nw) // 2
        prev.alpha_composite(thumb, (x0, y0 + 4))

prev_path = os.path.join(ART_DIR, "preview_gymrat_locomotion_grab.png")
prev.save(prev_path)
print(f"Done! Preview saved to {prev_path} (APPLY={APPLY})")
