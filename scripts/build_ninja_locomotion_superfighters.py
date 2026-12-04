#!/usr/bin/env python3
"""
build_ninja_locomotion_superfighters.py — Empaqueta las 4 hojas nuevas de locomoción
del Ninja (walk, run, jump, roll) en estética Superfighters limpia, con limpieza de
componentes aislados (cero sangrado entre celdas) y sincronización exacta en
src/data/frameMeta.json + archivos .meta.json individuales.
"""
from PIL import Image
import numpy as np
import json
import os
from collections import deque

ROOT = "/home/fsoysaity/Documentos/superN-0.1"
PLAYER_DIR = os.path.join(ROOT, "public/assets/sprites/player")
FRAME_META_PATH = os.path.join(ROOT, "src/data/frameMeta.json")
ART = "/home/fsoysaity/.gemini/antigravity/brain/8c263a5b-1cca-4955-8c54-b1584580e5d1"

GROUND_Y = 275


def remove_white_bg(img):
    arr = np.array(img.convert("RGBA"))
    r, g, b = arr[:,:,0].astype(int), arr[:,:,1].astype(int), arr[:,:,2].astype(int)
    is_white = (r > 228) & (g > 228) & (b > 228)
    arr[is_white] = [0, 0, 0, 0]
    is_fringe = (r > 195) & (g > 195) & (b > 195) & (np.abs(r - g) < 12) & (np.abs(g - b) < 12)
    arr[is_fringe] = [0, 0, 0, 0]
    return Image.fromarray(arr, "RGBA")


def keep_main_component(cell_img, min_ratio=0.12):
    """Elimina cualquier residuo suelto de celdas vecinas (ej. puño cortado en el borde)."""
    arr = np.array(cell_img)
    h, w = arr.shape[:2]
    mask = arr[:,:,3] > 20
    visited = np.zeros((h, w), dtype=bool)
    comps = []
    for y in range(h):
        for x in range(w):
            if mask[y, x] and not visited[y, x]:
                q = deque([(y, x)])
                visited[y, x] = True
                pts = []
                while q:
                    cy, cx = q.popleft()
                    pts.append((cy, cx))
                    for dy, dx in ((-1,0),(1,0),(0,-1),(0,1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not visited[ny, nx]:
                            visited[ny, nx] = True
                            q.append((ny, nx))
                comps.append(pts)
    if not comps:
        return cell_img
    max_sz = max(len(c) for c in comps)
    for pts in comps:
        if len(pts) < max_sz * min_ratio:
            for cy, cx in pts:
                arr[cy, cx] = [0, 0, 0, 0]
    return Image.fromarray(arr, "RGBA")


def split_6_frames(img):
    arr = np.array(img)
    alpha = arr[:,:,3] > 20
    cols = alpha.any(axis=0)
    segs = []
    in_s = False
    for x, v in enumerate(cols):
        if v and not in_s:
            s = x; in_s = True
        elif not v and in_s:
            if x - s > 20:
                segs.append((s, x))
            in_s = False
    if in_s and len(cols) - s > 20:
        segs.append((s, len(cols)))
    while len(segs) < 6:
        idx = max(range(len(segs)), key=lambda i: segs[i][1] - segs[i][0])
        s0, s1 = segs[idx]
        mid0, mid1 = s0 + (s1 - s0) // 3, s0 + 2 * (s1 - s0) // 3
        col_sums = alpha[:, mid0:mid1].sum(axis=0)
        cut = mid0 + int(np.argmin(col_sums))
        segs[idx:idx+1] = [(s0, cut), (cut + 1, s1)]
    frames = []
    for s0, s1 in segs[:6]:
        sub = keep_main_component(img.crop((s0, 0, s1, img.height)))
        bb = sub.getbbox()
        if bb:
            frames.append(sub.crop(bb))
    return frames


SPECS = [
    {
        "id": "ninja_walk",
        "src": "gen_ninja_walk_1796396077110.jpg",
        "cols": 6, "rows": 1, "cw": 210, "ch": 290,
        "target_h": 228.0, "durs": [4, 4, 4, 4, 4, 4],
        "is_jump": False,
    },
    {
        "id": "ninja_run",
        "src": "gen_ninja_run_1796396081863.jpg",
        "cols": 6, "rows": 1, "cw": 230, "ch": 290,
        "target_h": 228.0, "durs": [3, 3, 3, 3, 3, 3],
        "is_jump": False,
    },
    {
        "id": "ninja_jump",
        "src": "gen_ninja_jump_v2_1796396090216.jpg",
        "cols": 3, "rows": 2, "cw": 200, "ch": 290,
        "target_h": 224.0, "durs": [4, 4, 5, 5, 4, 4],
        "is_jump": True,
    },
    {
        "id": "ninja_roll",
        "src": "gen_ninja_roll_v2_1796396082698.jpg",
        "cols": 6, "rows": 1, "cw": 250, "ch": 290,
        "target_h": 228.0, "durs": [2, 2, 2, 2, 2, 3],
        "is_jump": False,
    },
]

all_meta = json.load(open(FRAME_META_PATH))

for spec in SPECS:
    raw = Image.open(os.path.join(ART, spec["src"]))
    clean = remove_white_bg(raw)
    frames = split_6_frames(clean)
    assert len(frames) == 6, f"Expected 6 frames for {spec['id']}, got {len(frames)}"

    cw, ch = spec["cw"], spec["ch"]
    cols, rows = spec["cols"], spec["rows"]
    sheet = Image.new("RGBA", (cw * cols, ch * rows), (0, 0, 0, 0))

    # Scale uniformly by tallest frame in the set, clamped so widest frame fits cleanly inside cell width
    ref_h = max(f.height for f in frames)
    scale = spec["target_h"] / ref_h
    max_w_after = max(f.width * scale for f in frames)
    if max_w_after > cw - 12:
        scale = (cw - 12) / max(f.width for f in frames)

    frames_meta = []
    for i, fr in enumerate(frames):
        r, c = divmod(i, cols)
        cx0, cy0 = c * cw, r * ch
        nw = max(1, int(round(fr.width * scale)))
        nh = max(1, int(round(fr.height * scale)))
        rs = fr.resize((nw, nh), Image.NEAREST)

        air_lift = 18 if (spec["is_jump"] and i in (2, 3)) else (8 if (spec["is_jump"] and i in (1, 4)) else 0)
        lx = (cw - nw) // 2
        ly = max(4, GROUND_Y - nh - air_lift)
        sheet.alpha_composite(rs, (cx0 + lx, cy0 + ly))

        frames_meta.append({
            "index": i,
            "x": cx0 + lx,
            "y": cy0 + ly,
            "w": nw,
            "h": nh,
            "anchorX": nw // 2,
            "anchorY": max(0, GROUND_Y - ly),
            "cellX": cx0,
            "cellY": cy0,
            "cellW": cw,
            "cellH": ch,
            "groundY": GROUND_Y,
            "centerX": cw // 2,
            "durationTicks": spec["durs"][i],
        })

    out_png = os.path.join(PLAYER_DIR, f"{spec['id']}.png")
    sheet.save(out_png)

    entry = {
        "id": spec["id"],
        "image": f"/assets/sprites/player/{spec['id']}.png",
        "width": cw * cols,
        "height": ch * rows,
        "cols": cols,
        "rows": rows,
        "totalFrames": 6,
        "cellWidth": cw,
        "cellHeight": ch,
        "anchorX": cw // 2,
        "groundY": GROUND_Y,
        "frameDurations": spec["durs"],
        "frames": frames_meta,
    }
    all_meta[spec["id"]] = entry
    with open(os.path.join(PLAYER_DIR, f"{spec['id']}.meta.json"), "w") as mf:
        json.dump(entry, mf, indent=2)
    print(f"[PACKED] {spec['id']}.png ({entry['width']}x{entry['height']}, {cols}x{rows})")

with open(FRAME_META_PATH, "w") as f:
    json.dump(all_meta, f, indent=2)
print("[SYNC] Updated walk/run/jump/roll in src/data/frameMeta.json!")
