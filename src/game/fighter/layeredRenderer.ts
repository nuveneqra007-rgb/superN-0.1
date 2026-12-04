// =============================================================
// layeredRenderer.ts — Renderizado y métricas por capas estilo
// Superfighters (F3: Ninja + Pistola)
// Comparte la misma escala y pivote de hombro entre render y
// cálculo de boca de cañón (muzzle), garantizando error < 1 px.
// =============================================================

import { PlayerFSMState, PlayerState } from '../PlayerState';
import { WeaponType } from '../WeaponData';
import { clampAimAngle } from '../WeaponKinematics';
import { computeWorldPointFromShoulder, LayeredPoint } from './layeredSpec';
import ninjaAimBodyMeta from '../../../public/assets/sprites/player/ninja_aim_body.meta.json';
import ninjaArmsPistolMeta from '../../../public/assets/sprites/player/ninja_arms_pistol.meta.json';

export const NINJA_AIM_BODY_URL = ninjaAimBodyMeta.image;
export const NINJA_ARMS_PISTOL_URL = ninjaArmsPistolMeta.image;

export function isLayeredNinjaPistolFighter(
  charId: string,
  weaponType: WeaponType
): boolean {
  return charId === 'ninja' && weaponType === WeaponType.Pistol;
}

export function resolveNinjaAimBodyFrame(fighter: Pick<PlayerState, 'fsm' | 'velocityX' | 'onGround'>): number {
  const isCrouching =
    fighter.fsm === PlayerFSMState.Crouch || fighter.fsm === PlayerFSMState.CrouchSlide;
  if (isCrouching) return 2;
  if (fighter.onGround && Math.abs(fighter.velocityX) > 25) return 1;
  return 0;
}

export function resolveNinjaPistolArmFrame(
  fighter: Pick<PlayerState, 'isPistolShooting' | 'pistolAnimFrame'>
): number {
  if (!fighter.isPistolShooting) return 0;
  // Al disparar, Frame 1 (fogonazo pixel-art) aparece al instante junto con la bala,
  // seguido de Frame 2 (retroceso seco arriba) y Frame 3 (recuperación).
  const f = fighter.pistolAnimFrame || 0;
  if (f === 0) return 1;
  if (f === 1 || f === 2) return 2;
  return 3;
}

export interface LayeredAnchorsWorld {
  shoulder: LayeredPoint;
  grip: LayeredPoint;
  muzzle: LayeredPoint;
  eject: LayeredPoint;
  foot: LayeredPoint;
  aimAngleRad: number;
  bodyFrame: number;
  armFrame: number;
}

export function computeLayeredNinjaPistolAnchorsWorld(params: {
  x: number;
  y: number;
  facingRight: boolean;
  aimAngle?: number;
  charH?: number;
  bodyFrame: number;
  armFrame: number;
}): LayeredAnchorsWorld {
  const charH = params.charH ?? 74;
  const scale = charH / 235;
  const dir = params.facingRight ? 1 : -1;
  const aimAngleRad = clampAimAngle(params.aimAngle || 0);

  const safeBodyFrame = Math.max(0, Math.min(ninjaAimBodyMeta.anchors.length - 1, params.bodyFrame));
  const safeArmFrame = Math.max(0, Math.min(ninjaArmsPistolMeta.anchors.length - 1, params.armFrame));

  const bodyAnchor = ninjaAimBodyMeta.anchors[safeBodyFrame];
  const armAnchor = ninjaArmsPistolMeta.anchors[safeArmFrame];

  const bodyDrawX = -ninjaAimBodyMeta.anchorX * scale;
  const bodyDrawY = charH / 2 - ninjaAimBodyMeta.groundY * scale;

  const shLocalX = bodyDrawX + bodyAnchor.shoulder.x * scale;
  const shLocalY = bodyDrawY + bodyAnchor.shoulder.y * scale;

  const shoulder: LayeredPoint = {
    x: params.x + dir * shLocalX,
    y: params.y + shLocalY,
  };

  const muzzle = computeWorldPointFromShoulder({
    shoulderWorld: shoulder,
    shoulderLocal: armAnchor.shoulder,
    pointLocal: armAnchor.muzzle,
    aimAngleRad,
    facingRight: params.facingRight,
    scaleX: scale,
    scaleY: scale,
  });

  const grip = computeWorldPointFromShoulder({
    shoulderWorld: shoulder,
    shoulderLocal: armAnchor.shoulder,
    pointLocal: armAnchor.grip,
    aimAngleRad,
    facingRight: params.facingRight,
    scaleX: scale,
    scaleY: scale,
  });

  const eject = computeWorldPointFromShoulder({
    shoulderWorld: shoulder,
    shoulderLocal: armAnchor.shoulder,
    pointLocal: armAnchor.eject,
    aimAngleRad,
    facingRight: params.facingRight,
    scaleX: scale,
    scaleY: scale,
  });

  return {
    shoulder,
    grip,
    muzzle,
    eject,
    foot: { x: params.x, y: params.y + charH / 2 },
    aimAngleRad,
    bodyFrame: safeBodyFrame,
    armFrame: safeArmFrame,
  };
}

/**
 * Dibuja al Ninja en modo capas dentro del contexto local del luchador
 * (donde (0, 0) es el centro del luchador y ctx ya está espejado en X si mira a la izquierda).
 */
export function renderLayeredNinjaPistol(params: {
  ctx: CanvasRenderingContext2D;
  bodySheet: HTMLImageElement;
  armsSheet: HTMLImageElement;
  fighter: PlayerState;
  charH: number;
}): void {
  const { ctx, bodySheet, armsSheet, fighter, charH } = params;
  const scale = charH / 235;
  const aimAngleRad = clampAimAngle(fighter.aimAngle || 0);

  const bodyFrame = resolveNinjaAimBodyFrame(fighter);
  const armFrame = resolveNinjaPistolArmFrame(fighter);

  const bodyAnchor = ninjaAimBodyMeta.anchors[bodyFrame];
  const armAnchor = ninjaArmsPistolMeta.anchors[armFrame];

  const bodyDrawW = ninjaAimBodyMeta.cellWidth * scale;
  const bodyDrawH = ninjaAimBodyMeta.cellHeight * scale;
  const bodyDrawX = -ninjaAimBodyMeta.anchorX * scale;
  const bodyDrawY = charH / 2 - ninjaAimBodyMeta.groundY * scale;

  const shLocalX = bodyDrawX + bodyAnchor.shoulder.x * scale;
  const shLocalY = bodyDrawY + bodyAnchor.shoulder.y * scale;

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  // Capa 1: Cuerpo sin brazos (Idle / Walk / Crouch)
  ctx.drawImage(
    bodySheet,
    bodyFrame * ninjaAimBodyMeta.cellWidth,
    0,
    ninjaAimBodyMeta.cellWidth,
    ninjaAimBodyMeta.cellHeight,
    Math.round(bodyDrawX),
    Math.round(bodyDrawY),
    Math.round(bodyDrawW),
    Math.round(bodyDrawH)
  );

  // Capa 2: Brazo + Pistola rotado alrededor del hombro exacto
  ctx.save();
  ctx.translate(Math.round(shLocalX), Math.round(shLocalY));
  ctx.rotate(aimAngleRad);
  ctx.drawImage(
    armsSheet,
    armFrame * ninjaArmsPistolMeta.cellWidth,
    0,
    ninjaArmsPistolMeta.cellWidth,
    ninjaArmsPistolMeta.cellHeight,
    Math.round(-armAnchor.shoulder.x * scale),
    Math.round(-armAnchor.shoulder.y * scale),
    Math.round(ninjaArmsPistolMeta.cellWidth * scale),
    Math.round(ninjaArmsPistolMeta.cellHeight * scale)
  );
  ctx.restore();

  ctx.imageSmoothingEnabled = prevSmooth;
}
