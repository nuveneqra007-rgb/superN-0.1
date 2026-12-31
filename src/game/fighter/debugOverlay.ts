// =============================================================
// debugOverlay.ts — Overlay visual de depuración (tecla F3 + ?rigDebug=1)
// Muestra en vivo los puntos anatómicos y de disparo:
//   - Hitbox del luchador (cian punteado)
//   - foot (verde) + en ?rigDebug=1: suela real (soleY) vs groundY + altura
//   - shoulder (magenta), grip / hand (cian), foregripHand (azul), muzzle (amarillo)
//   - En ?rigDebug=1 (Subfase 3C):
//     * Cadera/COM + indicador footfall (STEP) + barra de fase de locomoción
//     * Vector de retroceso 4x (recoilVecX/Y) + badge PARRY
//     * Nodos Verlet 2D + segmentos + vector de viento del bioma
//     * Etiqueta compacta: masa (kg), lean, lunge y poseMode
// CERO ctx.shadowBlur / ctx.filter. Retrocompatible 100 % con F3.
// =============================================================

import { PlayerFSMState, PlayerState } from '../PlayerState';
import { GameConstants } from '../GameConstants';
import { CharacterId } from '../CharacterData';
import { clampAimAngle, computeWeaponKinematics } from '../WeaponKinematics';
import {
  computeLayeredNinjaFirearmAnchorsWorld,
  isLayeredNinjaFirearm,
  resolveNinjaAimBodyFrame,
  resolveNinjaFirearmArmFrame,
} from './layeredRenderer';
import { getFighterMassKg, type LiveFighterPose } from './FighterLiveDynamics';
import type { FighterCombatPose } from './CombatFX';
import type { FighterExpressionPose } from './FighterExpression';
import {
  CLOTH_MAX_NODES,
  getBiomeWind,
  type BiomeWindSample,
  type ClothSecondaryMotionStore,
} from './ClothSecondaryMotion';
import type { ArticulatedDeathPose } from './ArticulatedDeath';

export interface FighterDebugOverlayParams {
  ctx: CanvasRenderingContext2D;
  fighter: PlayerState;
  charId: CharacterId | string;
  charW: number;
  charH: number;
  rigDebug?: boolean;
  slug?: string;
  livePose?: LiveFighterPose | null;
  combatPose?: FighterCombatPose | null;
  expressionPose?: FighterExpressionPose | null;
  clothStore?: ClothSecondaryMotionStore | null;
  deathPose?: ArticulatedDeathPose | null;
  worldId?: string;
  worldTick?: number;
}

export interface DebugOverlayBannerOptions {
  rigDebug?: boolean;
  worldId?: string;
  worldTick?: number;
}

const _debugWindScratch: BiomeWindSample = { wx: 0, wy: 0 };

function drawAnchorDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  label: string,
  crosshair: boolean = false
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5;

  if (crosshair) {
    ctx.beginPath();
    ctx.moveTo(rx - 6, ry);
    ctx.lineTo(rx + 6, ry);
    ctx.moveTo(rx, ry - 6);
    ctx.lineTo(rx, ry + 6);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = 'bold 9px monospace';
  ctx.fillStyle = '#000000';
  ctx.fillText(label, rx + 5, ry - 3);
  ctx.fillStyle = color;
  ctx.fillText(label, rx + 4, ry - 4);
  ctx.restore();
}

function drawVectorArrow(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  lineWidth = 1.75
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const ux = dx / len;
  const uy = dy / len;
  const headLen = Math.min(6, len * 0.45);
  const ax = x1 - ux * headLen - uy * headLen * 0.55;
  const ay = y1 - uy * headLen + ux * headLen * 0.55;
  const bx = x1 - ux * headLen + uy * headLen * 0.55;
  const by = y1 - uy * headLen - ux * headLen * 0.55;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(Math.round(x0), Math.round(y0));
  ctx.lineTo(Math.round(x1), Math.round(y1));
  ctx.moveTo(Math.round(x1), Math.round(y1));
  ctx.lineTo(Math.round(ax), Math.round(ay));
  ctx.moveTo(Math.round(x1), Math.round(y1));
  ctx.lineTo(Math.round(bx), Math.round(by));
  ctx.stroke();
  ctx.restore();
}

export function renderFighterDebugOverlay({
  ctx,
  fighter,
  charId,
  charW,
  charH,
  rigDebug = false,
  slug,
  livePose,
  combatPose,
  expressionPose,
  clothStore,
  deathPose,
}: FighterDebugOverlayParams): void {
  if (!fighter.isAlive) {
    if (!rigDebug || !deathPose || !deathPose.active) return;

    const fx = Math.round(deathPose.feetWorldX);
    const gy = Math.round(deathPose.groundY);
    const legDeg = ((deathPose.legAngleRad * 180) / Math.PI).toFixed(0);
    const torsoDeg = ((deathPose.torsoRelRad * 180) / Math.PI).toFixed(0);
    const headDeg = ((deathPose.headRelRad * 180) / Math.PI).toFixed(0);

    ctx.save();
    // 1. Línea de suelo groundY
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(fx - 56, gy);
    ctx.lineTo(fx + 56, gy);
    ctx.stroke();

    // 2. Cadena articulada KO (feet -> torso -> head)
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.92)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(fx, gy);
    ctx.lineTo(Math.round(deathPose.torsoWorldX), Math.round(deathPose.torsoWorldY));
    ctx.lineTo(Math.round(deathPose.headWorldX), Math.round(deathPose.headWorldY));
    ctx.stroke();

    drawAnchorDot(ctx, fx, gy, '#10b981', 'koFoot', true);
    drawAnchorDot(ctx, deathPose.torsoWorldX, deathPose.torsoWorldY, '#fb923c', 'koTorso');
    drawAnchorDot(ctx, deathPose.headWorldX, deathPose.headWorldY, '#f43f5e', 'koHead');

    // 3. Vector del arma desprendida (si activa)
    const dw = deathPose.droppedWeapon;
    if (dw.active) {
      drawAnchorDot(ctx, dw.x, dw.y, '#facc15', dw.settled ? 'wpn[REST]' : 'wpn');
      if (!dw.settled) {
        drawVectorArrow(ctx, dw.x, dw.y, dw.x + dw.vx * 0.14, dw.y + dw.vy * 0.14, '#fde047', 1.5);
      }
    }

    // 4. Nodos de tela Verlet 2D sobre el cuerpo caído
    const cSlot = clothStore ? clothStore.getSlot(fighter.id) : null;
    if (cSlot && cSlot.active && cSlot.strandCount > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 1;
      for (let sIdx = 0; sIdx < cSlot.strandCount; sIdx++) {
        const n = cSlot.nodeCounts[sIdx];
        if (n < 2) continue;
        const base = sIdx * CLOTH_MAX_NODES;
        ctx.beginPath();
        ctx.moveTo(Math.round(cSlot.x[base]), Math.round(cSlot.y[base]));
        for (let i = 1; i < n; i++) {
          ctx.lineTo(Math.round(cSlot.x[base + i]), Math.round(cSlot.y[base + i]));
        }
        ctx.stroke();
      }
    }

    // 5. Etiqueta compacta KO (etapa F1..F6, groundY, ángulos)
    const tagX = Math.round(deathPose.torsoWorldX - 46);
    const tagY = Math.round(gy - 34);
    const line1 = `KO ${deathPose.stage} legs=${deathPose.legsFrameKind} gY=${gy}`;
    const line2 = `L=${legDeg}° T=${torsoDeg}° H=${headDeg}° pool=${Math.round(deathPose.bloodPoolProgress * 100)}%`;
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.fillRect(tagX - 3, tagY - 10, 166, 22);
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.75)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tagX - 3, tagY - 10, 166, 22);
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(line1, tagX, tagY - 1);
    ctx.fillStyle = '#fde68a';
    ctx.fillText(line2, tagX, tagY + 9);
    ctx.restore();
    return;
  }

  const facingRight = fighter.aimFacingRight ?? fighter.facingRight;
  const dir: 1 | -1 = facingRight ? 1 : -1;
  const aimAngle = clampAimAngle(fighter.aimAngle || 0);
  const isCrouching =
    fighter.fsm === PlayerFSMState.Crouch || fighter.fsm === PlayerFSMState.CrouchSlide;

  const useLayeredFirearm =
    isLayeredNinjaFirearm(charId, fighter.equippedWeapon) &&
    Boolean(fighter.isAiming || fighter.isPistolShooting || fighter.isRifleShooting);

  const layeredAnchors = useLayeredFirearm
    ? computeLayeredNinjaFirearmAnchorsWorld({
        charId,
        x: fighter.x,
        y: fighter.y,
        facingRight,
        weaponType: fighter.equippedWeapon,
        aimAngle,
        charH,
        bodyFrame: resolveNinjaAimBodyFrame(fighter),
        armFrame: resolveNinjaFirearmArmFrame(fighter),
      })
    : null;

  const kin = computeWeaponKinematics({
    characterId: charId,
    characterName: fighter.name,
    weaponType: fighter.equippedWeapon,
    aimAngle,
    isAiming: Boolean(fighter.isAiming || fighter.isPistolShooting || fighter.isRifleShooting),
    isCrouching,
    bowChargeTicks: fighter.bowChargeTicks || 0,
  });

  const wx = (localX: number) => fighter.x + dir * localX;
  const wy = (localY: number) => fighter.y + localY;
  const shWorldX = layeredAnchors ? layeredAnchors.shoulder.x : wx(kin.shoulder.x);
  const shWorldY = layeredAnchors ? layeredAnchors.shoulder.y : wy(kin.shoulder.y);
  const grWorldX = layeredAnchors ? layeredAnchors.grip.x : wx(kin.hand.x);
  const grWorldY = layeredAnchors ? layeredAnchors.grip.y : wy(kin.hand.y);
  const mzX = layeredAnchors ? layeredAnchors.muzzle.x : wx(kin.muzzleLocal.x);
  const mzY = layeredAnchors ? layeredAnchors.muzzle.y : wy(kin.muzzleLocal.y);

  ctx.save();

  // 1. Hitbox del personaje (Stand vs Crouch)
  const hb = isCrouching ? GameConstants.HitboxCrouch : GameConstants.HitboxStand;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(
    Math.round(fighter.x - hb.x / 2),
    Math.round(fighter.y - hb.y / 2),
    Math.round(hb.x),
    Math.round(hb.y)
  );
  ctx.setLineDash([]);

  // 2. Caja de dibujo del sprite (charW × charH)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.strokeRect(
    Math.round(fighter.x - charW / 2),
    Math.round(fighter.y - charH / 2),
    charW,
    charH
  );

  // 3. Línea de hueso hombro → mano (o codo)
  ctx.strokeStyle = 'rgba(236, 72, 153, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(shWorldX, shWorldY);
  if (!layeredAnchors) {
    ctx.lineTo(wx(kin.elbow.x), wy(kin.elbow.y));
  }
  ctx.lineTo(grWorldX, grWorldY);
  ctx.stroke();

  // 4. Línea de apuntado desde muzzle
  const aimLen = 110;
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
  ctx.lineWidth = 1.25;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(mzX, mzY);
  ctx.lineTo(mzX + Math.cos(aimAngle) * dir * aimLen, mzY + Math.sin(aimAngle) * aimLen);
  ctx.stroke();
  ctx.setLineDash([]);

  // 5. Puntos anatómicos y de arma
  drawAnchorDot(ctx, fighter.x, fighter.y + charH / 2 - 2, '#22c55e', 'FOOT', true);
  drawAnchorDot(ctx, shWorldX, shWorldY, '#ec4899', 'SH');
  drawAnchorDot(ctx, grWorldX, grWorldY, '#22d3ee', 'GR');
  if (layeredAnchors) {
    drawAnchorDot(ctx, layeredAnchors.eject.x, layeredAnchors.eject.y, '#4ade80', 'EJ');
  } else if (kin.isTwoHanded && kin.foregripHand) {
    drawAnchorDot(ctx, wx(kin.foregripHand.x), wy(kin.foregripHand.y), '#60a5fa', 'FG');
  }
  drawAnchorDot(ctx, mzX, mzY, '#facc15', 'MZ', true);

  // 6. Etiqueta compacta de métricas arriba del luchador
  const aimDeg = Math.round((aimAngle * 180) / Math.PI);
  const activeFrame = fighter.isPistolShooting
    ? `pF${fighter.pistolAnimFrame || 0}`
    : fighter.isRifleShooting
      ? `rF${fighter.rifleAnimFrame || 0}`
      : fighter.isOneHandAttacking
        ? `1hF${fighter.oneHandAnimFrame || 0}`
        : fighter.isTwoHandAttacking
          ? `2hF${fighter.twoHandAnimFrame || 0}`
          : `fsm:${fighter.fsm}`;
  const info = `${fighter.equippedWeapon} | ${aimDeg}° | ${activeFrame}`;
  ctx.font = 'bold 10px monospace';
  const tw = ctx.measureText(info).width;
  const bx = Math.round(fighter.x - tw / 2 - 4);
  const by = Math.round(fighter.y - charH / 2 - (rigDebug ? 38 : 24));
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.fillRect(bx, by, tw + 8, 14);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(info, bx + 4, by + 10);

  // 7. Extensión ?rigDebug=1 (Subfase 3C: suela/groundY, COM/fase/footfall, recoil/PARRY, Verlet, telemetría)
  if (rigDebug) {
    // 7A. Suela real (soleY) vs groundY + altura sobre el suelo
    const soleY = fighter.y + hb.y * 0.5;
    const groundY = livePose ? livePose.trajectory.groundY : soleY;
    const heightAbove = livePose ? livePose.trajectory.heightAboveGround : Math.max(0, groundY - soleY);
    const fxRound = Math.round(fighter.x);
    const soleRound = Math.round(soleY);
    const groundRound = Math.round(groundY);

    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(fxRound - 14, groundRound);
    ctx.lineTo(fxRound + 14, groundRound);
    ctx.stroke();

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(fxRound - 8, soleRound);
    ctx.lineTo(fxRound + 8, soleRound);
    ctx.stroke();

    if (heightAbove > 1) {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(fxRound, soleRound);
      ctx.lineTo(fxRound, groundRound);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = 'bold 9px monospace';
      ctx.fillStyle = '#facc15';
      ctx.fillText(`H:${Math.round(heightAbove)}`, fxRound + 5, Math.round((soleRound + groundRound) * 0.5));
    }

    // 7B. Cadera / COM + barra de fase de locomoción + flash footfall STEP
    const comX = fighter.x + (livePose ? livePose.hipSwayX : 0);
    const comY = fighter.y + 4;
    drawAnchorDot(ctx, comX, comY, '#fb923c', 'COM', true);

    const phase = Number.isFinite(fighter.locomotionPhase) ? ((fighter.locomotionPhase ?? 0) % 1 + 1) % 1 : 0;
    const barW = 30;
    const barX = Math.round(fighter.x - barW * 0.5);
    const barY = groundRound + 4;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(barX, barY, barW, 5);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(barX + 1, barY + 1, Math.round((barW - 2) * phase), 3);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barW, 5);

    const isFootfall =
      fighter.locomotionMode !== 'idle' &&
      fighter.onGround &&
      (phase < 0.08 || (phase >= 0.46 && phase <= 0.56));
    if (isFootfall) {
      ctx.fillStyle = '#15803d';
      ctx.fillRect(barX + barW + 3, barY - 2, 26, 9);
      ctx.font = 'bold 8px monospace';
      ctx.fillStyle = '#dcfce7';
      ctx.fillText('STEP', barX + barW + 5, barY + 5);
    }

    // 7C. Vector de retroceso 4x + badge PARRY
    if (combatPose) {
      const rvx = combatPose.recoilVecX;
      const rvy = combatPose.recoilVecY;
      if (Math.hypot(rvx, rvy) > 0.15) {
        drawVectorArrow(ctx, mzX, mzY, mzX + dir * rvx * 4, mzY + rvy * 4, '#ef4444', 2);
      }
      if (combatPose.isParryWindowActive) {
        const px = Math.round(fighter.x - 18);
        const py = by - 14;
        ctx.fillStyle = '#0891b2';
        ctx.fillRect(px, py, 36, 11);
        ctx.font = 'bold 9px monospace';
        ctx.fillStyle = '#ecfeff';
        ctx.fillText('PARRY', px + 4, py + 8);
      }
    }

    // 7D. Nodos Verlet 2D + segmentos del peleador
    if (clothStore) {
      const slot = clothStore.getSlot(fighter.id);
      if (slot && slot.active && slot.initialized && slot.profile) {
        const segColor = slot.profile.layer === 'front' ? '#e879f9' : '#22d3ee';
        ctx.strokeStyle = segColor;
        ctx.lineWidth = 1.25;
        for (let sIdx = 0; sIdx < slot.strandCount; sIdx++) {
          const n = slot.nodeCounts[sIdx];
          const base = sIdx * CLOTH_MAX_NODES;
          if (n < 2) continue;
          ctx.beginPath();
          ctx.moveTo(Math.round(slot.x[base]), Math.round(slot.y[base]));
          for (let k = 1; k < n; k++) {
            ctx.lineTo(Math.round(slot.x[base + k]), Math.round(slot.y[base + k]));
          }
          ctx.stroke();
          for (let k = 0; k < n; k++) {
            ctx.fillStyle = k === 0 ? '#facc15' : segColor;
            ctx.fillRect(Math.round(slot.x[base + k]) - 1, Math.round(slot.y[base + k]) - 1, 3, 3);
          }
        }
      }
    }

    // 7E. Etiqueta compacta: masa (kg) / lean / lunge / poseMode
    const effectiveSlug = slug || String(charId || 'ninja');
    const massKg = Math.round(getFighterMassKg(effectiveSlug));
    const leanDeg = livePose ? Math.round((livePose.rootPose.rotationRad * 180) / Math.PI) : 0;
    const lungePx = combatPose ? Math.round(combatPose.rootLungeX * 10) / 10 : 0;
    const poseMode = expressionPose ? expressionPose.poseMode : 'normal';
    const rigLine = `${massKg}kg | lean:${leanDeg}° | lng:${lungePx} | ${poseMode}`;
    ctx.font = 'bold 9px monospace';
    const rtw = ctx.measureText(rigLine).width;
    const rbx = Math.round(fighter.x - rtw / 2 - 4);
    const rby = by + 15;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(rbx, rby, rtw + 8, 12);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(rigLine, rbx + 4, rby + 9);
  }

  ctx.restore();
}

export function renderDebugOverlayBanner(
  ctx: CanvasRenderingContext2D,
  options?: DebugOverlayBannerOptions
): void {
  const rigDebug = Boolean(options?.rigDebug);
  const text = rigDebug
    ? '[?rigDebug=1] SOLE/GND · COM/PHASE/STEP · RECOIL/PARRY · VERLET · WIND'
    : '[F3] DEBUG OVERLAY · SH(magenta) GR(cian) FG(azul) MZ(amarillo) FOOT(verde)';
  ctx.save();
  ctx.font = 'bold 11px monospace';
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(10, 10, tw + 14, 20);
  ctx.strokeStyle = rigDebug ? '#38bdf8' : '#facc15';
  ctx.lineWidth = 1;
  ctx.strokeRect(10, 10, tw + 14, 20);
  ctx.fillStyle = rigDebug ? '#38bdf8' : '#facc15';
  ctx.fillText(text, 17, 24);

  // Vector de viento del bioma en ?rigDebug=1
  if (rigDebug) {
    const worldId = options?.worldId || 'classic';
    const timeSec = ((options?.worldTick ?? 0) / 60);
    getBiomeWind(worldId, timeSec, _debugWindScratch);
    const wx = _debugWindScratch.wx;
    const wy = _debugWindScratch.wy;

    const boxX = 10;
    const boxY = 34;
    const boxW = 190;
    const boxH = 34;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = '#38bdf8';
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`WIND [${worldId}]`, boxX + 6, boxY + 12);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`vx:${Math.round(wx)} vy:${Math.round(wy)}`, boxX + 6, boxY + 25);

    const cx = boxX + boxW - 32;
    const cy = boxY + 17;
    const scale = 0.16;
    const vxPx = Math.max(-24, Math.min(24, wx * scale));
    const vyPx = Math.max(-12, Math.min(12, wy * scale));
    ctx.fillStyle = '#facc15';
    ctx.fillRect(cx - 1, cy - 1, 3, 3);
    if (Math.hypot(vxPx, vyPx) >= 1) {
      drawVectorArrow(ctx, cx, cy, cx + vxPx, cy + vyPx, '#22d3ee', 1.75);
    }
  }

  ctx.restore();
}
