#!/usr/bin/env python3
"""
F8.0 — Generador de hojas de sprites pixel-art para los 15 bots canónicos.
Lee los 15 sprites base reales en public/assets/sprites/bot/<id>.png (69x75,
grilla exacta 3x3 -> 23x25 píxeles lógicos) y genera 6 hojas aisladas por bot
en public/assets/sprites/bot/sheets/bot_<id>_<anim>.png:
  - walk  (6 frames, 120x120)
  - run   (6 frames, 120x120)
  - jump  (4 frames, 120x120)
  - roll  (4 frames, 120x120)
  - melee (4 frames, 140x120)
  - sword (4 frames, 168x120)

Mantiene aislamiento total respecto a public/assets/sprites/player/ (Ninja, Gymrat, Santaclo)
y escribe coordenadas ABSOLUTAS (cellX + ox) + frameDurations en src/data/frameMeta.json.
"""

from __future__ import annotations

import json
import math
import os
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path("/home/fsoysaity/Documentos/superN-0.1")
BOT_DIR = ROOT / "public/assets/sprites/bot"
OUT_DIR = BOT_DIR / "sheets"
META_PATH = ROOT / "src/data/frameMeta.json"
PREVIEW_PATH = Path(
    "/home/fsoysaity/.gemini/antigravity/brain/8c263a5b-1cca-4955-8c54-b1584580e5d1/preview_f8_bots_sprites.png"
)

BOT_SPECS: List[Tuple[str, str, Tuple[int, int, int]]] = [
    # (id, weightClass, accentRgb for subtle slash/smear tint)
    ("thug", "medium", (226, 232, 240)),
    ("punk", "light", (244, 114, 182)),
    ("biker", "medium", (251, 146, 60)),
    ("gangster", "medium", (226, 232, 240)),
    ("police", "medium", (147, 197, 253)),
    ("metrocop", "medium", (103, 232, 249)),
    ("mutant", "heavy", (134, 239, 172)),
    ("zombie", "light", (163, 230, 53)),
    ("soldier", "medium", (217, 249, 157)),
    ("agent", "medium", (226, 232, 240)),
    ("assassin", "light", (248, 113, 113)),
    ("cowboy", "medium", (253, 224, 71)),
    ("sniper", "light", (203, 213, 225)),
    ("berserker", "heavy", (239, 68, 68)),
    ("tank", "heavy", (251, 191, 36)),
]


def load_logical_grid(path: Path) -> np.ndarray:
    """Convierte 69x75 (escala 3x3 exacta) a grilla lógica 23x25 RGBA sin pérdida."""
    im = Image.open(path).convert("RGBA")
    arr = np.array(im)
    h, w, _ = arr.shape
    # Sample center pixel of each 3x3 block
    step = 3
    lh = h // step
    lw = w // step
    grid = arr[1 : lh * step : step, 1 : lw * step : step, :].copy()
    return grid  # shape (25, 23, 4)


def split_parts(grid: np.ndarray) -> Dict[str, np.ndarray]:
    """Descompone el sprite lógico 23x25 en partes anatómicas limpias."""
    h, w, _ = grid.shape
    head = np.zeros_like(grid)
    torso = np.zeros_like(grid)
    back_arm = np.zeros_like(grid)
    front_arm = np.zeros_like(grid)
    back_leg = np.zeros_like(grid)
    front_leg = np.zeros_like(grid)

    # Anatomía verificada en los 15 bots:
    # Cabeza/sombrero/casco: y = 0..9
    head[0:10, :, :] = grid[0:10, :, :]

    # Tronco y brazos: y = 10..17
    # Brazo trasero: x = 0..4 (y 10..17)
    back_arm[10:18, 0:5, :] = grid[10:18, 0:5, :]
    # Torso central: x = 5..12 (y 10..18)
    torso[10:19, 5:13, :] = grid[10:19, 5:13, :]
    # Brazo delantero: x = 13..22 (y 10..18)
    front_arm[10:18, 13:w, :] = grid[10:18, 13:w, :]

    # Cadera + piernas: y = 18..24
    # Pierna trasera: x = 0..8
    back_leg[18:h, 0:9, :] = grid[18:h, 0:9, :]
    # Pierna delantera: x = 9..22
    front_leg[18:h, 9:w, :] = grid[18:h, 9:w, :]

    return {
        "head": head,
        "torso": torso,
        "back_arm": back_arm,
        "front_arm": front_arm,
        "back_leg": back_leg,
        "front_leg": front_leg,
    }


def sample_primary_colors(grid: np.ndarray) -> Tuple[Tuple[int, int, int, int], Tuple[int, int, int, int]]:
    """Extrae color representativo del puño/guante y del torso para smears coherentes."""
    # Front hand area around y=14..17, x=13..18
    hand_slice = grid[13:18, 12:19, :]
    opaque = hand_slice[hand_slice[:, :, 3] > 200]
    if len(opaque) > 0:
        # Pick brightest non-dark pixel
        luma = opaque[:, 0].astype(int) + opaque[:, 1].astype(int) + opaque[:, 2].astype(int)
        c = opaque[int(np.argmax(luma))]
        hand_col = (int(c[0]), int(c[1]), int(c[2]), 255)
    else:
        hand_col = (220, 190, 160, 255)

    torso_slice = grid[11:17, 6:12, :]
    topaque = torso_slice[torso_slice[:, :, 3] > 200]
    if len(topaque) > 0:
        med = np.median(topaque[:, :3], axis=0).astype(int)
        torso_col = (int(med[0]), int(med[1]), int(med[2]), 255)
    else:
        torso_col = (100, 110, 125, 255)

    return hand_col, torso_col


def blit_part(canvas: np.ndarray, part: np.ndarray, dx: int, dy: int, shear_x: float = 0.0, pivot_y: int = 18) -> None:
    """Copia píxeles opacos de una parte anatómica con desplazamiento entero y shear opcional."""
    ch, cw, _ = canvas.shape
    ph, pw, _ = part.shape
    ys, xs = np.where(part[:, :, 3] > 0)
    if len(ys) == 0:
        return
    for y, x in zip(ys, xs):
        sx = int(round((pivot_y - y) * shear_x)) if shear_x != 0.0 else 0
        nx = int(x) + dx + sx
        ny = int(y) + dy
        if 0 <= nx < cw and 0 <= ny < ch:
            canvas[ny, nx] = part[y, x]


def draw_pixel_line(
    canvas: np.ndarray,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    color: Tuple[int, int, int, int],
    thickness: int = 1,
) -> None:
    """Dibuja una línea pixel-art nítida (Bresenham) en el canvas lógico."""
    ch, cw, _ = canvas.shape
    steps = max(abs(x1 - x0), abs(y1 - y0), 1)
    for i in range(steps + 1):
        t = i / steps
        x = int(round(x0 + (x1 - x0) * t))
        y = int(round(y0 + (y1 - y0) * t))
        for oy in range(thickness):
            for ox in range(thickness):
                nx, ny = x + ox, y + oy
                if 0 <= nx < cw and 0 <= ny < ch:
                    canvas[ny, nx] = color


def draw_pixel_arc(
    canvas: np.ndarray,
    cx: float,
    cy: float,
    radius: float,
    start_deg: float,
    end_deg: float,
    color: Tuple[int, int, int, int],
    thickness: int = 2,
) -> None:
    """Dibuja un arco pixel-art continuo para tajos de espada/puñetazo."""
    ch, cw, _ = canvas.shape
    steps = 40
    for i in range(steps + 1):
        t = i / steps
        ang = math.radians(start_deg + (end_deg - start_deg) * t)
        for r_off in range(thickness):
            r = radius - r_off * 0.85
            nx = int(round(cx + math.cos(ang) * r))
            ny = int(round(cy + math.sin(ang) * r))
            if 0 <= nx < cw and 0 <= ny < ch:
                # Don't overwrite opaque foreground if translucent smear
                if color[3] < 255 and canvas[ny, nx, 3] > 200:
                    continue
                canvas[ny, nx] = color


def compose_pose(
    parts: Dict[str, np.ndarray],
    canvas_w: int,
    canvas_h: int,
    ox: int,
    oy: int,
    head_d: Tuple[int, int] = (0, 0),
    torso_d: Tuple[int, int] = (0, 0),
    ba_d: Tuple[int, int] = (0, 0),
    fa_d: Tuple[int, int] = (0, 0),
    bl_d: Tuple[int, int] = (0, 0),
    fl_d: Tuple[int, int] = (0, 0),
    torso_shear: float = 0.0,
) -> np.ndarray:
    canvas = np.zeros((canvas_h, canvas_w, 4), dtype=np.uint8)
    # Render order: back arm -> back leg -> front leg -> torso -> head -> front arm
    blit_part(canvas, parts["back_arm"], ox + ba_d[0], oy + ba_d[1], shear_x=torso_shear, pivot_y=16)
    blit_part(canvas, parts["back_leg"], ox + bl_d[0], oy + bl_d[1])
    blit_part(canvas, parts["front_leg"], ox + fl_d[0], oy + fl_d[1])
    blit_part(canvas, parts["torso"], ox + torso_d[0], oy + torso_d[1], shear_x=torso_shear, pivot_y=18)
    blit_part(canvas, parts["head"], ox + head_d[0], oy + head_d[1], shear_x=torso_shear * 0.5, pivot_y=18)
    blit_part(canvas, parts["front_arm"], ox + fa_d[0], oy + fa_d[1], shear_x=torso_shear, pivot_y=16)
    return canvas


def build_walk_frames(parts: Dict[str, np.ndarray], weight: str) -> List[np.ndarray]:
    cw, ch = 30, 30
    ox, oy = 4, 4  # feet at y = 4 + 25 = 29
    bob = -1 if weight != "heavy" else 0
    poses = [
        # (head, torso, back_arm, front_arm, back_leg, front_leg, shear)
        # Brazos anclados cerca del hombro (sin despegarse jamás del torso)
        ((0, 0), (0, 0), (0, 0), (1, 0), (-1, 0), (1, -1), 0.04),
        ((0, bob), (0, bob), (0, bob - 1), (1, bob - 1), (-2, -1), (2, 0), 0.06),
        ((0, 0), (0, 0), (0, 0), (0, 0), (0, 0), (0, 0), 0.02),
        ((0, 0), (0, 0), (1, 0), (0, 0), (1, -1), (-1, 0), 0.04),
        ((0, bob), (0, bob), (1, bob - 1), (0, bob), (2, 0), (-2, -1), 0.06),
        ((0, 0), (0, 0), (1, 0), (0, 0), (1, 0), (-1, 0), 0.02),
    ]
    return [
        compose_pose(parts, cw, ch, ox, oy, p[0], p[1], p[2], p[3], p[4], p[5], p[6])
        for p in poses
    ]


def build_run_frames(parts: Dict[str, np.ndarray], weight: str) -> List[np.ndarray]:
    cw, ch = 30, 30
    ox, oy = 4, 4
    lean = 0.20 if weight == "light" else (0.12 if weight == "heavy" else 0.16)
    lift = -2 if weight == "light" else -1
    poses = [
        ((1, 0), (1, 0), (0, 0), (2, -1), (-2, -1), (3, 0), lean),
        ((1, lift), (1, lift), (0, lift), (2, lift - 1), (-2, -2), (3, -1), lean + 0.04),
        ((1, 0), (1, 0), (1, 0), (1, 0), (0, 0), (1, -1), lean - 0.04),
        ((1, 0), (1, 0), (2, -1), (0, 0), (3, 0), (-2, -1), lean),
        ((1, lift), (1, lift), (2, lift - 1), (0, lift), (3, -1), (-2, -2), lean + 0.04),
        ((1, 0), (1, 0), (1, 0), (1, 0), (1, -1), (0, 0), lean - 0.04),
    ]
    return [
        compose_pose(parts, cw, ch, ox, oy, p[0], p[1], p[2], p[3], p[4], p[5], p[6])
        for p in poses
    ]


def build_jump_frames(parts: Dict[str, np.ndarray], weight: str) -> List[np.ndarray]:
    cw, ch = 30, 30
    ox, oy = 4, 4
    # 0: crouch takeoff, 1: rising tuck, 2: apex/falling, 3: landing absorb
    poses = [
        ((0, 2), (0, 2), (0, 2), (1, 2), (-1, 0), (1, 0), 0.10),
        ((0, -2), (0, -2), (0, -3), (1, -3), (-1, -3), (2, -4), 0.06),
        ((0, -2), (0, -2), (0, -3), (1, -3), (-2, -2), (1, -3), -0.04),
        ((0, 2), (0, 2), (0, 1), (1, 1), (-1, 0), (2, 0), 0.12),
    ]
    return [
        compose_pose(parts, cw, ch, ox, oy, p[0], p[1], p[2], p[3], p[4], p[5], p[6])
        for p in poses
    ]


def build_roll_frames(grid: np.ndarray) -> List[np.ndarray]:
    """4 frames de rodada táctica 360° usando el propio cuerpo compacto del bot."""
    cw, ch = 30, 30
    # Crop tight sprite core (head + torso + tucked legs)
    ys, xs = np.where(grid[:, :, 3] > 0)
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    crop = Image.fromarray(grid[y0:y1, x0:x1, :], "RGBA")
    # Compact tucked silhouette (~16x16 logical px)
    tucked = crop.resize((16, 16), Image.Resampling.NEAREST)

    frames: List[np.ndarray] = []
    # Rotate clockwise (facing right): 0°, -90°, -180°, -270° with slight tuck bob
    angles = [-45, -135, -225, -315]
    y_offsets = [12, 11, 11, 12]
    for ang, cy in zip(angles, y_offsets):
        rot = tucked.rotate(ang, resample=Image.Resampling.NEAREST, expand=True)
        rw, rh = rot.size
        frame = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        px = (cw - rw) // 2
        py = min(ch - rh, max(2, cy + (16 - rh) // 2))
        frame.paste(rot, (px, py), rot)
        frames.append(np.array(frame))
    return frames


def build_melee_frames(
    parts: Dict[str, np.ndarray],
    hand_col: Tuple[int, int, int, int],
    torso_col: Tuple[int, int, int, int],
    accent_rgb: Tuple[int, int, int],
    weight: str,
) -> List[np.ndarray]:
    cw, ch = 35, 30
    ox, oy = 6, 4
    smear_col = (accent_rgb[0], accent_rgb[1], accent_rgb[2], 195)
    core_col = (255, 255, 255, 235)

    # 0: Windup (draw arm back)
    f0 = compose_pose(parts, cw, ch, ox, oy, (-1, 0), (-1, 0), (0, -1), (-2, 0), (-1, 0), (1, 0), -0.10)

    # 1: Strike lunge (brazo conectado desde el hombro ox+12 hasta el puño ox+24)
    f1 = compose_pose(parts, cw, ch, ox, oy, (1, 0), (1, 0), (0, 0), (1, -1), (-2, 0), (2, 0), 0.16)
    draw_pixel_line(f1, ox + 12, oy + 12, ox + 23, oy + 12, (20, 20, 24, 255), thickness=3)
    draw_pixel_line(f1, ox + 13, oy + 13, ox + 19, oy + 13, torso_col, thickness=2)
    draw_pixel_line(f1, ox + 20, oy + 13, ox + 24, oy + 13, hand_col, thickness=2)
    draw_pixel_arc(f1, ox + 17, oy + 13, 9.5, -35, 30, smear_col, thickness=2)
    draw_pixel_arc(f1, ox + 18, oy + 13, 10.5, -20, 18, core_col, thickness=1)

    # 2: Follow-through (uppercut / hook finish)
    f2 = compose_pose(parts, cw, ch, ox, oy, (1, -1), (1, 0), (0, 0), (1, -1), (-1, 0), (2, 0), 0.10)
    draw_pixel_line(f2, ox + 13, oy + 12, ox + 21, oy + 9, torso_col, thickness=2)
    draw_pixel_line(f2, ox + 19, oy + 10, ox + 22, oy + 8, hand_col, thickness=2)
    draw_pixel_arc(f2, ox + 16, oy + 12, 8.5, -60, -10, smear_col, thickness=1)

    # 3: Recovery back to guard
    f3 = compose_pose(parts, cw, ch, ox, oy, (0, 0), (0, 0), (0, 0), (0, 0), (0, 0), (1, 0), 0.04)
    return [f0, f1, f2, f3]


def draw_steel_blade(
    canvas: np.ndarray,
    hx: int,
    hy: int,
    tx: int,
    ty: int,
) -> None:
    """Dibuja una espada de acero pixel-art (empuñadura + guarda + hoja con filo brillante)."""
    # Hilt / handle
    dx = tx - hx
    dy = ty - hy
    length = max(math.hypot(dx, dy), 1.0)
    ux, uy = dx / length, dy / length
    px, py = -uy, ux

    # Crossguard
    gx0 = int(round(hx + ux * 2 - px * 2))
    gy0 = int(round(hy + uy * 2 - py * 2))
    gx1 = int(round(hx + ux * 2 + px * 2))
    gy1 = int(round(hy + uy * 2 + py * 2))
    draw_pixel_line(canvas, hx, hy, int(round(hx + ux * 2)), int(round(hy + uy * 2)), (72, 52, 36, 255), 1)
    draw_pixel_line(canvas, gx0, gy0, gx1, gy1, (180, 155, 95, 255), 1)

    # Blade dark outline + steel body + bright edge
    bx0 = int(round(hx + ux * 3))
    by0 = int(round(hy + uy * 3))
    draw_pixel_line(canvas, bx0, by0, tx, ty, (55, 65, 81, 255), 2)
    draw_pixel_line(canvas, bx0, by0, tx, ty, (203, 213, 225, 255), 1)
    ex0 = int(round(bx0 + px * 0.9))
    ey0 = int(round(by0 + py * 0.9))
    ex1 = int(round(tx + px * 0.9))
    ey1 = int(round(ty + py * 0.9))
    draw_pixel_line(canvas, ex0, ey0, ex1, ey1, (248, 250, 252, 255), 1)


def build_sword_frames(
    parts: Dict[str, np.ndarray],
    hand_col: Tuple[int, int, int, int],
    torso_col: Tuple[int, int, int, int],
    accent_rgb: Tuple[int, int, int],
    weight: str,
) -> List[np.ndarray]:
    """4 frames de tajo de espada propio del bot (sin jamás usar el sprite del Ninja)."""
    cw, ch = 42, 30
    ox, oy = 7, 4
    slash_outer = (accent_rgb[0], accent_rgb[1], accent_rgb[2], 210)
    slash_inner = (255, 255, 255, 240)

    # 0: High guard windup (blade raised back/up)
    f0 = compose_pose(parts, cw, ch, ox, oy, (-1, 0), (-1, 0), (0, 0), (-1, -1), (-1, 0), (1, 0), -0.10)
    draw_steel_blade(f0, ox + 14, oy + 11, ox + 6, oy + 1)

    # 1: Mid overhead slash (impact frame — brazo conectado a la empuñadura + arco de acero)
    f1 = compose_pose(parts, cw, ch, ox, oy, (1, 0), (1, 0), (0, 0), (1, -1), (-2, 0), (2, 0), 0.16)
    draw_pixel_arc(f1, ox + 16, oy + 13, 15.5, -75, 28, slash_outer, thickness=2)
    draw_pixel_arc(f1, ox + 16, oy + 13, 13.5, -55, 22, slash_inner, thickness=1)
    draw_pixel_line(f1, ox + 13, oy + 13, ox + 17, oy + 13, torso_col, thickness=2)
    draw_pixel_line(f1, ox + 16, oy + 13, ox + 18, oy + 13, hand_col, thickness=2)
    draw_steel_blade(f1, ox + 17, oy + 13, ox + 32, oy + 12)

    # 2: Low cleave follow-through
    f2 = compose_pose(parts, cw, ch, ox, oy, (1, 1), (1, 1), (0, 1), (1, 1), (-1, 0), (2, 0), 0.12)
    draw_pixel_arc(f2, ox + 16, oy + 14, 14.0, -15, 55, slash_outer, thickness=2)
    draw_pixel_line(f2, ox + 13, oy + 14, ox + 17, oy + 16, torso_col, thickness=2)
    draw_steel_blade(f2, ox + 17, oy + 16, ox + 31, oy + 23)

    # 3: Recovery guard stance
    f3 = compose_pose(parts, cw, ch, ox, oy, (0, 0), (0, 0), (0, 0), (0, 0), (0, 0), (1, 0), 0.04)
    draw_steel_blade(f3, ox + 16, oy + 14, ox + 26, oy + 7)
    return [f0, f1, f2, f3]


def pack_strip(
    logical_frames: List[np.ndarray],
    scale: int,
    durations: List[int],
) -> Tuple[Image.Image, Dict]:
    """Escala frames lógicos con NEAREST y empaqueta en tira horizontal con coords ABSOLUTAS."""
    n = len(logical_frames)
    lh, lw, _ = logical_frames[0].shape
    cell_w = lw * scale
    cell_h = lh * scale
    sheet = Image.new("RGBA", (cell_w * n, cell_h), (0, 0, 0, 0))

    meta_frames = []
    for idx, lf in enumerate(logical_frames):
        im = Image.fromarray(lf, "RGBA").resize((cell_w, cell_h), Image.Resampling.NEAREST)
        cell_x = idx * cell_w
        sheet.paste(im, (cell_x, 0), im)
        bbox = im.getbbox()
        if bbox:
            ox, oy, x2, y2 = bbox
            fw = x2 - ox
            fh = y2 - oy
        else:
            ox, oy, fw, fh = 0, 0, cell_w, cell_h

        meta_frames.append(
            {
                "x": cell_x + ox,
                "y": oy,
                "w": fw,
                "h": fh,
                "cellX": cell_x,
                "cellY": 0,
                "cellW": cell_w,
                "cellH": cell_h,
                "centerX": cell_x + ox + fw / 2.0,
                "bottomY": oy + fh,
            }
        )

    entry = {
        "cols": n,
        "rows": 1,
        "cellW": cell_w,
        "cellH": cell_h,
        "sheetW": cell_w * n,
        "sheetH": cell_h,
        "frameDurations": durations,
        "frames": meta_frames,
    }
    return sheet, entry


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with open(META_PATH, "r", encoding="utf-8") as f:
        frame_meta = json.load(f)

    preview_rows: List[Tuple[str, List[Image.Image]]] = []
    total_sheets = 0

    for bot_id, weight, accent in BOT_SPECS:
        src = BOT_DIR / f"{bot_id}.png"
        if not src.exists():
            raise FileNotFoundError(f"Missing bot base sprite: {src}")

        grid = load_logical_grid(src)
        parts = split_parts(grid)
        hand_col, torso_col = sample_primary_colors(grid)

        anims = {
            "walk": (build_walk_frames(parts, weight), [6, 6, 6, 6, 6, 6]),
            "run": (build_run_frames(parts, weight), [4, 4, 4, 4, 4, 4]),
            "jump": (build_jump_frames(parts, weight), [5, 8, 8, 5]),
            "roll": (build_roll_frames(grid), [5, 5, 5, 5]),
            "melee": (build_melee_frames(parts, hand_col, torso_col, accent, weight), [4, 5, 4, 4]),
            "sword": (build_sword_frames(parts, hand_col, torso_col, accent, weight), [4, 6, 5, 4]),
        }

        row_samples: List[Image.Image] = []
        for anim_name, (frames, durs) in anims.items():
            key = f"bot_{bot_id}_{anim_name}"
            sheet, entry = pack_strip(frames, scale=4, durations=durs)
            out_png = OUT_DIR / f"{key}.png"
            sheet.save(out_png)
            frame_meta[key] = entry
            total_sheets += 1

            # Grab 1 representative action frame for preview sheet
            pick = 1 if anim_name in ("walk", "run", "jump", "roll", "melee", "sword") else 0
            cw, ch = entry["cellW"], entry["cellH"]
            row_samples.append(sheet.crop((pick * cw, 0, (pick + 1) * cw, ch)))

        preview_rows.append((bot_id, row_samples))

    with open(META_PATH, "w", encoding="utf-8") as f:
        json.dump(frame_meta, f, indent=2)
        f.write("\n")

    # Build visual verification contact sheet (15 bots x 6 anims)
    col_labels = ["WALK", "RUN", "JUMP", "ROLL", "MELEE", "SWORD"]
    col_w = 172
    row_h = 128
    label_w = 110
    header_h = 34
    prev = Image.new("RGBA", (label_w + col_w * 6, header_h + row_h * len(preview_rows)), (18, 22, 28, 255))
    draw = ImageDraw.Draw(prev)
    for ci, lbl in enumerate(col_labels):
        draw.text((label_w + ci * col_w + 55, 10), lbl, fill=(245, 190, 50, 255))
    for ri, (bot_id, samples) in enumerate(preview_rows):
        ry = header_h + ri * row_h
        bg = (24, 29, 36, 255) if ri % 2 == 0 else (18, 22, 28, 255)
        draw.rectangle((0, ry, prev.width, ry + row_h), fill=bg)
        draw.text((12, ry + 52), bot_id.upper(), fill=(235, 240, 245, 255))
        for ci, smp in enumerate(samples):
            cx = label_w + ci * col_w + (col_w - smp.width) // 2
            cy = ry + (row_h - smp.height) // 2
            prev.paste(smp, (cx, cy), smp)

    PREVIEW_PATH.parent.mkdir(parents=True, exist_ok=True)
    prev.save(PREVIEW_PATH)
    print(f"OK: generadas {total_sheets} hojas en {OUT_DIR} y actualizado {META_PATH}")
    print(f"Preview guardado en {PREVIEW_PATH}")


if __name__ == "__main__":
    main()
