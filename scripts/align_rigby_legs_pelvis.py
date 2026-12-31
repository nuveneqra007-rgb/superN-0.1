#!/usr/bin/env python3
"""
align_rigby_legs_pelvis.py — Alineación pixel-exacta (0 px) y sellado de pelvis
para las 18 hojas *_legs.png de SuperN (3 protagonistas + 15 bots).

Problema resuelto:
  - Al exportar *_legs.png sin torso ni brazos, el encuadre por bounding-box desplazó
    las piernas entre +5..+14 px en X (protagonistas) y +2..+4 px en Y (bots) respecto
    a la hoja completa (*_full) y al pivote `hip` de Rigby2D.
  - Además, al ocultar el torso se borró el triángulo central de pelvis/entrepierna
    entre ambos muslos, creando un corte visual al girar la columna.

Este script es determinista e idempotente:
  1) Para cada celda única de *_legs.png, encuentra por correlación L1 RGB exacta el
     desplazamiento entero (dx, dy) que alinea los píxeles de las piernas sobre la hoja
     completa (sheetUrl).
  2) Desplaza la celda por (dx, dy) para dejar 0 px de error respecto a `hip` y `origin`.
  3) Sella el espacio transparente interior entre muslo izquierdo y derecho (pelvis)
     copiando exclusivamente los píxeles originales de la hoja completa por debajo de
     `hipY - 3`, sin incluir cinturón ni torso superior.
"""

from __future__ import annotations

import json
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent


def align_and_seal_cell(
    fc_np: np.ndarray,
    lc_np: np.ndarray,
    hip_y: float,
) -> tuple[np.ndarray, int, int, float]:
    rh, rw = lc_np.shape[:2]
    la = lc_np[:, :, 3] > 128
    ys, xs = np.where(la)
    if len(xs) < 20:
        return lc_np.copy(), 0, 0, 100.0

    y0, y1 = int(ys.min()), int(ys.max()) + 1
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    lpatch = lc_np[y0:y1, x0:x1, :3].astype(np.int16)
    lmask = la[y0:y1, x0:x1]
    lcount = max(1, int(lmask.sum()))

    best_score = 10**18
    best_d = (0, 0)
    best_match_pct = 0.0

    for dy in range(-10, 11):
        fy0, fy1 = y0 + dy, y1 + dy
        if fy0 < 0 or fy1 > rh:
            continue
        for dx in range(-22, 23):
            fx0, fx1 = x0 + dx, x1 + dx
            if fx0 < 0 or fx1 > rw:
                continue
            fpatch = fc_np[fy0:fy1, fx0:fx1, :3].astype(np.int16)
            falpha = fc_np[fy0:fy1, fx0:fx1, 3] > 128
            diff = np.abs(lpatch - fpatch).sum(axis=2)
            both = lmask & falpha
            miss = lmask & (~falpha)
            score = int(diff[both].sum()) + int(miss.sum()) * 600
            if score < best_score:
                best_score = score
                best_d = (dx, dy)
                best_match_pct = 100.0 * float((both & (diff < 36)).sum()) / lcount

    dx, dy = best_d
    # Guarda de seguridad: si la correlación es muy baja (ej. frame sin correspondencia), no desplazar
    if best_match_pct < 45.0:
        return lc_np.copy(), 0, 0, best_match_pct

    aligned = np.zeros_like(lc_np)
    sx0, sy0 = max(0, -dx), max(0, -dy)
    sx1, sy1 = min(rw, rw - dx), min(rh, rh - dy)
    aligned[sy0 + dy : sy1 + dy, sx0 + dx : sx1 + dx] = lc_np[sy0:sy1, sx0:sx1]

    # Sellar hueco de pelvis/entrepierna entre muslos usando píxeles originales de la hoja completa
    aa = aligned[:, :, 3] > 60
    ays, _ = np.where(aa)
    if len(ays) > 0:
        leg_top = int(ays.min())
        pelvis_top = max(int(round(hip_y)) - 3, leg_top - 4)
        pelvis_bot = min(rh, leg_top + 15)
        for y in range(pelvis_top, pelvis_bot):
            y_lo, y_hi = max(0, y - 3), min(rh, y + 6)
            row_xs = np.where(aa[y_lo:y_hi, :])[1]
            if len(row_xs) >= 2:
                lx_min, lx_max = int(row_xs.min()), int(row_xs.max())
                for x in range(lx_min, lx_max + 1):
                    if aligned[y, x, 3] < 200 and fc_np[y, x, 3] > 80:
                        aligned[y, x] = fc_np[y, x]

    return aligned, dx, dy, best_match_pct


def process_group(meta_path: Path, group_key: str, per_anim_key: str) -> None:
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    per_anims = meta.get(per_anim_key, {})
    shared_anims = meta.get("animations", {})

    for slug, entry in meta[group_key].items():
        sheet_path = ROOT / "public" / entry["sheetUrl"].lstrip("/")
        legs_path = ROOT / "public" / entry["legsSheetUrl"].lstrip("/")
        if not sheet_path.exists() or not legs_path.exists():
            print(f"[SKIP] {slug}: faltan archivos")
            continue

        orig_kb = legs_path.stat().st_size / 1024.0
        fim = np.array(Image.open(sheet_path).convert("RGBA"))
        lim = np.array(Image.open(legs_path).convert("RGBA"))
        out = lim.copy()

        anims = per_anims.get(slug) or shared_anims
        seen_rects: set[tuple[int, int, int, int]] = set()
        dxs: list[int] = []
        dys: list[int] = []
        matches: list[float] = []

        for anim_name, frames in anims.items():
            # Saltar roll (no usa cuerpo articulado de piernas+torso)
            if anim_name == "roll":
                continue
            for f in frames:
                rect = tuple(int(v) for v in f["rect"])
                if rect in seen_rects:
                    continue
                seen_rects.add(rect)
                rx, ry, rw, rh = rect
                hip = f.get("hip") or [74.0, 82.0]
                fc = fim[ry : ry + rh, rx : rx + rw]
                lc = lim[ry : ry + rh, rx : rx + rw]
                aligned, dx, dy, pct = align_and_seal_cell(fc, lc, float(hip[1]))
                out[ry : ry + rh, rx : rx + rw] = aligned
                dxs.append(dx)
                dys.append(dy)
                matches.append(pct)

        Image.fromarray(out).save(legs_path, format="PNG", optimize=True)
        new_kb = legs_path.stat().st_size / 1024.0
        avg_dx = sum(dxs) / max(1, len(dxs))
        avg_dy = sum(dys) / max(1, len(dys))
        avg_m = sum(matches) / max(1, len(matches))
        print(
            f"[OK] {slug:10s} | cells={len(seen_rects):3d} | avg(dx,dy)=({avg_dx:+5.1f},{avg_dy:+4.1f}) "
            f"| match={avg_m:5.1f}% | {orig_kb:5.1f}KB -> {new_kb:5.1f}KB"
        )


def main() -> None:
    print("=== Alineando 3 protagonistas (player_*_legs.png) ===")
    process_group(ROOT / "src/data/playerRigbyMeta.json", "players", "perPlayerAnimations")
    print("=== Alineando 15 bots (bot_*_legs.png) ===")
    process_group(ROOT / "src/data/botRigbyMeta.json", "bots", "perBotAnimations")


if __name__ == "__main__":
    main()
