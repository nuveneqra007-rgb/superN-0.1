#!/usr/bin/env python3
"""
extract_locomotion_profile.py — Subfase 3-0 (Verdad de Locomoción · SuperN)

Analiza píxel a píxel los spritesheets reales Rigby2D de los 18 peleadores
(3 protagonistas en public/assets/sprites/player/rigby/ + 15 bots en
public/assets/sprites/bot/rigby/) junto con playerRigbyMeta.json y
botRigbyMeta.json, generando src/data/locomotionProfile.json (determinista).

Extrae para cada uno de los 18 peleadores:
  - massClass: 'agile' | 'tactical' | 'heavy' | 'colossus'
  - worldScale: escala real en pantalla (PLAYER_RIGBY_BASE_SCALE / BOT_RIGBY_BASE_SCALE * entry.scale)
  - soleOffsetWorldPx: desplazamiento exacto (px de mundo) entre originY y la suela real
  - walk: { totalFrames, effectiveFrames, dupClosing, stridePx, footfalls }
  - run:  { totalFrames, effectiveFrames, dupClosing, stridePx, footfalls }
  - idle: { totalFrames, effectiveFrames, dupClosing, targetCycleSec }
  - dupClosingAnims: lista compacta de animaciones cuyo último frame repite al frame 0
  - strikeTips: extremo saliente (x, y en celda respecto a origin) por frame para
                unarmed / unarmed_2 / unarmed_3 (héroes) y unarmed (bots),
                permitiendo estelas pixel-locked exactas de puño y patada en 3B.

Uso:
  python3 scripts/extract_locomotion_profile.py
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = REPO_ROOT / "public"
PLAYER_META_PATH = REPO_ROOT / "src" / "data" / "playerRigbyMeta.json"
BOT_META_PATH = REPO_ROOT / "src" / "data" / "botRigbyMeta.json"
OUTPUT_PATH = REPO_ROOT / "src" / "data" / "locomotionProfile.json"

PLAYER_BASE_SCALE = 0.78
BOT_BASE_SCALE = 0.74
RUN_AERIAL_FLIGHT_FACTOR = 1.18

# Clases de masa y período objetivo de respiración en reposo (seg) según Plan v2.1 §4
MASS_CLASS_MAP: dict[str, str] = {
    # Protagonistas
    "ninja": "agile",
    "gymrat": "heavy",
    "santaclo": "tactical",
    # Bots
    "punk": "agile",
    "gangster": "agile",
    "agent": "agile",
    "assassin": "agile",
    "thug": "tactical",
    "police": "tactical",
    "metrocop": "tactical",
    "zombie": "tactical",
    "soldier": "tactical",
    "cowboy": "tactical",
    "sniper": "tactical",
    "biker": "heavy",
    "mutant": "heavy",
    "berserker": "colossus",
    "tank": "colossus",
}

IDLE_CYCLE_SEC_BY_SLUG: dict[str, float] = {
    "ninja": 1.05,
    "assassin": 1.00,
    "punk": 0.90,
    "gangster": 1.10,
    "agent": 1.15,
    "santaclo": 1.35,
    "soldier": 1.30,
    "police": 1.35,
    "metrocop": 1.40,
    "cowboy": 1.35,
    "thug": 1.25,
    "sniper": 1.50,
    "zombie": 1.55,
    "gymrat": 1.45,
    "biker": 1.40,
    "mutant": 1.55,
    "berserker": 1.65,
    "tank": 1.90,
}


def is_duplicate_closing_frame(img: Image.Image, frames: list[dict[str, Any]]) -> bool:
    """Detecta cierre duplicado combinando metadata (t y hip) + diferencia de píxeles."""
    if len(frames) < 2:
        return False
    f0, f_last = frames[0], frames[-1]
    meta_dup = f0.get("t") == f_last.get("t") and f0.get("hip") == f_last.get("hip")
    x0, y0, w0, h0 = f0["rect"]
    x1, y1, w1, h1 = f_last["rect"]
    if (w0, h0) != (w1, h1):
        return False
    c0 = np.asarray(img.crop((x0, y0, x0 + w0, y0 + h0)), dtype=np.float32)
    c1 = np.asarray(img.crop((x1, y1, x1 + w1, y1 + h1)), dtype=np.float32)
    mean_diff = float(np.mean(np.abs(c0 - c1)))
    return bool(meta_dup and mean_diff < 1.0) or mean_diff < 0.05


def extract_cycle_metrics(
    legs_img: Image.Image,
    frames: list[dict[str, Any]],
    origin: list[float],
    world_scale: float,
    is_run: bool,
) -> dict[str, Any]:
    """Mide zancada física real, frames útiles y footfalls desde la hoja de piernas."""
    dup = is_duplicate_closing_frame(legs_img, frames)
    eff_n = len(frames) - 1 if dup else len(frames)
    ox, oy = float(origin[0]), float(origin[1])

    spans: list[int] = []
    hip_ys: list[float] = []
    bottom_ys: list[int] = []
    single_foot_widths: list[int] = []

    for i in range(eff_n):
        x, y, w, h = frames[i]["rect"]
        arr = np.asarray(legs_img.crop((x, y, x + w, y + h)))
        alpha = arr[:, :, 3] > 20
        ys, _xs = np.where(alpha)
        hip_y = float(frames[i].get("hip", [ox, oy - 30.0])[1])
        hip_ys.append(hip_y)
        if len(ys) == 0:
            spans.append(0)
            bottom_ys.append(int(round(oy)))
            continue
        max_y = int(ys.max())
        bottom_ys.append(max_y)

        # Banda plantar amplia (últimos 16 px sobre la suela) para apertura total de pasos
        band = alpha[max(0, max_y - 16) : max_y + 1, :]
        cols = np.where(np.any(band, axis=0))[0]
        span = int(cols.max() - cols.min()) if len(cols) > 0 else 0
        spans.append(span)

        # Ancho de un pie individual cuando ambos pies están separados en los últimos 7 px
        band_low = alpha[max(0, max_y - 7) : max_y + 1, :]
        col_low = np.any(band_low, axis=0)
        in_run_flag = False
        run_start = 0
        runs: list[tuple[int, int]] = []
        for cx in range(len(col_low)):
            if col_low[cx] and not in_run_flag:
                in_run_flag = True
                run_start = cx
            elif not col_low[cx] and in_run_flag:
                in_run_flag = False
                runs.append((run_start, cx - 1))
        if in_run_flag:
            runs.append((run_start, len(col_low) - 1))
        if len(runs) >= 2:
            for r0, r1 in runs:
                rw = r1 - r0 + 1
                if 5 <= rw <= 24:
                    single_foot_widths.append(rw)

    foot_w = float(np.median(single_foot_widths)) if single_foot_widths else 11.0
    max_span = max(spans) if spans else 36

    # 1 paso efectivo = apertura máxima entre suelas menos medio ancho de pie (rodamiento talón->punta)
    step_cell = max(16.0, float(max_span) - 0.5 * foot_w)
    flight_mult = RUN_AERIAL_FLIGHT_FACTOR if is_run else 1.0
    stride_world_px = round(2.0 * step_cell * flight_mult * world_scale, 1)

    # Detección de los 2 footfalls (contacto pie izquierdo + contacto pie derecho):
    # Combinamos descenso máximo de cadera (mayor hip_y) + mayor apertura plantar en cada mitad del ciclo.
    half = max(1, eff_n // 2)
    hip_min = min(hip_ys)
    hip_rng = max(0.01, max(hip_ys) - hip_min)
    span_rng = max(1.0, float(max(spans) - min(spans)))

    def contact_score(idx: int) -> float:
        hip_norm = (hip_ys[idx] - hip_min) / hip_rng
        span_norm = (spans[idx] - min(spans)) / span_rng
        return 0.65 * hip_norm + 0.35 * span_norm

    first_half = range(0, half)
    second_half = range(half, eff_n)
    ff1 = max(first_half, key=contact_score)
    ff2 = max(second_half, key=contact_score)
    footfalls = sorted({int(ff1), int(ff2)})

    return {
        "totalFrames": len(frames),
        "effectiveFrames": eff_n,
        "dupClosing": dup,
        "stridePx": stride_world_px,
        "footfalls": footfalls,
        "_soleMaxY": max(bottom_ys) if bottom_ys else int(round(oy)),
    }


def extract_strike_tips(
    full_img: Image.Image,
    frames: list[dict[str, Any]],
    origin: list[float],
) -> list[list[float]]:
    """
    Extrae el extremo frontal saliente (punta de puño o punta de pie más adelantada
    respecto al origen) para cada frame útil de una animación sin armas.
    Coordenadas en espacio de celda relativas a origin: [dx, dy].
    """
    dup = is_duplicate_closing_frame(full_img, frames)
    eff_n = len(frames) - 1 if dup else len(frames)
    ox, oy = float(origin[0]), float(origin[1])
    tips: list[list[float]] = []

    for i in range(eff_n):
        x, y, w, h = frames[i]["rect"]
        arr = np.asarray(full_img.crop((x, y, x + w, y + h)))
        alpha = arr[:, :, 3] > 40
        ys, xs = np.where(alpha)
        if len(xs) == 0:
            tips.append([0.0, -30.0])
            continue
        # Tomamos el percentil 99 en X (punta real delantera, inmune a 1 píxel suelto)
        tip_x = float(np.percentile(xs, 99.2))
        near_tip = xs >= (tip_x - 3.0)
        tip_y = float(np.median(ys[near_tip])) if np.any(near_tip) else float(np.median(ys))
        tips.append([int(round(tip_x - ox)), int(round(tip_y - oy))])

    return tips


def build_fighter_profile(
    slug: str,
    entry: dict[str, Any],
    anims_map: dict[str, list[dict[str, Any]]],
    origin: list[float],
    base_scale: float,
    strike_anims: list[str],
) -> dict[str, Any]:
    full_img = Image.open(PUBLIC_DIR / entry["sheetUrl"].lstrip("/")).convert("RGBA")
    legs_img = Image.open(PUBLIC_DIR / entry["legsSheetUrl"].lstrip("/")).convert("RGBA")
    world_scale = round(base_scale * float(entry["scale"]), 4)

    walk_m = extract_cycle_metrics(legs_img, anims_map["walk"], origin, world_scale, is_run=False)
    run_m = extract_cycle_metrics(legs_img, anims_map["run"], origin, world_scale, is_run=True)

    idle_frames = anims_map["idle"]
    idle_dup = is_duplicate_closing_frame(full_img, idle_frames)
    idle_eff = len(idle_frames) - 1 if idle_dup else len(idle_frames)

    # Medir suela exacta en frame 0 de idle (en píxeles de mundo respecto a originY)
    ix, iy, iw, ih = idle_frames[0]["rect"]
    idle_alpha = np.asarray(legs_img.crop((ix, iy, ix + iw, iy + ih)))[:, :, 3] > 20
    iys = np.where(idle_alpha)[0]
    sole_cell_y = int(iys.max()) if len(iys) > 0 else int(round(origin[1]))
    sole_offset_world_px = round((sole_cell_y - float(origin[1])) * world_scale, 2)

    non_dup_anims: list[str] = []
    for anim_name, fr_list in anims_map.items():
        if not is_duplicate_closing_frame(full_img, fr_list):
            non_dup_anims.append(anim_name)

    strike_tips: dict[str, list[list[float]]] = {}
    for sa in strike_anims:
        if sa in anims_map:
            strike_tips[sa] = extract_strike_tips(full_img, anims_map[sa], origin)

    walk_m.pop("_soleMaxY", None)
    run_m.pop("_soleMaxY", None)

    profile: dict[str, Any] = {
        "massClass": MASS_CLASS_MAP[slug],
        "worldScale": world_scale,
        "soleOffsetWorldPx": sole_offset_world_px,
        "walk": walk_m,
        "run": run_m,
        "idle": {
            "totalFrames": len(idle_frames),
            "effectiveFrames": idle_eff,
            "dupClosing": idle_dup,
            "targetCycleSec": IDLE_CYCLE_SEC_BY_SLUG[slug],
        },
        "allAnimsDupClosing": len(non_dup_anims) == 0,
        "strikeTips": strike_tips,
    }
    if non_dup_anims:
        profile["nonDupAnims"] = non_dup_anims
    return profile


def main() -> None:
    player_meta = json.loads(PLAYER_META_PATH.read_text(encoding="utf-8"))
    bot_meta = json.loads(BOT_META_PATH.read_text(encoding="utf-8"))

    players_out: dict[str, Any] = {}
    for slug, entry in player_meta["players"].items():
        anims_map = player_meta.get("perPlayerAnimations", {}).get(slug, player_meta["animations"])
        players_out[slug] = build_fighter_profile(
            slug=slug,
            entry=entry,
            anims_map=anims_map,
            origin=player_meta["origin"],
            base_scale=PLAYER_BASE_SCALE,
            strike_anims=["unarmed", "unarmed_2", "unarmed_3"],
        )

    bots_out: dict[str, Any] = {}
    for slug, entry in bot_meta["bots"].items():
        anims_map = bot_meta.get("perBotAnimations", {}).get(slug, bot_meta["animations"])
        bots_out[slug] = build_fighter_profile(
            slug=slug,
            entry=entry,
            anims_map=anims_map,
            origin=bot_meta["origin"],
            base_scale=BOT_BASE_SCALE,
            strike_anims=["unarmed"],
        )

    payload = {
        "version": "3.0-locomotion-truth",
        "generator": "scripts/extract_locomotion_profile.py",
        "players": players_out,
        "bots": bots_out,
    }

    serialized = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    OUTPUT_PATH.write_text(serialized + "\n", encoding="utf-8")

    size_kb = os.path.getsize(OUTPUT_PATH) / 1024.0
    print(f"Generated {OUTPUT_PATH} ({size_kb:.2f} KB)")
    print(f"Players: {len(players_out)} | Bots: {len(bots_out)}")
    for group_name, group in [("PLAYERS", players_out), ("BOTS", bots_out)]:
        print(f"\n=== {group_name} ===")
        for slug, prof in group.items():
            w = prof["walk"]
            r = prof["run"]
            it = prof["idle"]
            print(
                f"  {slug:10s} [{prof['massClass']:8s}] scale={prof['worldScale']:.3f} sole={prof['soleOffsetWorldPx']:+4.1f}px | "
                f"walk={w['effectiveFrames']}/{w['totalFrames']} stride={w['stridePx']:5.1f}px ff={w['footfalls']} | "
                f"run={r['effectiveFrames']}/{r['totalFrames']} stride={r['stridePx']:5.1f}px ff={r['footfalls']} | "
                f"idle={it['effectiveFrames']}/{it['totalFrames']} ({it['targetCycleSec']:.2f}s) | "
                f"allDup={prof['allAnimsDupClosing']}"
            )
    print("\n=== HERO STRIKE TIPS (cell dx, dy from origin) ===")
    for slug, prof in players_out.items():
        print(f"  {slug}: {prof['strikeTips']}")


if __name__ == "__main__":
    main()
