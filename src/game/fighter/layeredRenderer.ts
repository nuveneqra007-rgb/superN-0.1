// =============================================================
// layeredRenderer.ts — Renderizado y métricas por capas estilo
// Superfighters para TODAS las armas de fuego (Ninja, Gymrat, ...)
// (9 Pistolas + 16 Rifles / Escopetas / Pesadas / Especiales).
// Comparte la misma escala y pivote de hombro entre render y
// cálculo de boca de cañón (muzzle), garantizando error < 1 px.
// =============================================================

import { PlayerFSMState, PlayerState } from '../PlayerState';
import { WeaponType } from '../WeaponData';
import { clampAimAngle } from '../WeaponKinematics';
import { renderAimPointer } from '../WeaponRenderer';
import { computeWorldPointFromShoulder, LayeredPoint } from './layeredSpec';
import ninjaAimBodyMeta from '../../../public/assets/sprites/player/ninja_aim_body.meta.json';
import ninjaAimBody2hMeta from '../../../public/assets/sprites/player/ninja_aim_body_2h.meta.json';
import ninjaLayeredArmsData from '../../data/ninjaLayeredArms.json';
import gymratAimBodyMeta from '../../../public/assets/sprites/player/gymrat_aim_body.meta.json';
import gymratAimBody2hMeta from '../../../public/assets/sprites/player/gymrat_aim_body_2h.meta.json';
import gymratLayeredArmsData from '../../data/gymratLayeredArms.json';
import santacloAimBodyMeta from '../../../public/assets/sprites/player/santaclo_aim_body.meta.json';
import santacloAimBody2hMeta from '../../../public/assets/sprites/player/santaclo_aim_body_2h.meta.json';
import santacloLayeredArmsData from '../../data/santacloLayeredArms.json';

export interface LayeredBodyAnchor {
  frame: number;
  shoulder: LayeredPoint;
  foot: LayeredPoint;
}

export interface LayeredBodyMeta {
  id: string;
  image: string;
  cols: number;
  rows: number;
  totalFrames: number;
  cellWidth: number;
  cellHeight: number;
  width: number;
  height: number;
  groundY: number;
  anchorX: number;
  frameDurations: number[];
  anchors: LayeredBodyAnchor[];
}

export interface NinjaLayeredArmAnchor {
  frame: number;
  shoulder: LayeredPoint;
  grip: LayeredPoint;
  muzzle: LayeredPoint;
  eject: LayeredPoint;
}

export interface NinjaLayeredArmMeta {
  id: string;
  weaponType: string;
  gripKind: 'pistol' | 'rifle' | 'heavy' | 'bazooka' | 'bow';
  bodyVariant?: '1h' | '2h';
  image: string;
  cols: number;
  rows: number;
  totalFrames: number;
  cellWidth: number;
  cellHeight: number;
  width: number;
  height: number;
  groundY: number;
  anchorX: number;
  frameDurations: number[];
  anchors: NinjaLayeredArmAnchor[];
}

export interface LayeredCharacterFirearmPack {
  charId: string;
  bodyMeta: LayeredBodyMeta;
  body2hMeta: LayeredBodyMeta;
  armsMeta: Record<string, NinjaLayeredArmMeta>;
}

export const NINJA_AIM_BODY_URL = ninjaAimBodyMeta.image;
export const NINJA_AIM_BODY_2H_URL = ninjaAimBody2hMeta.image;
export const NINJA_LAYERED_ARMS_META = ninjaLayeredArmsData as Record<string, NinjaLayeredArmMeta>;

export const GYMRAT_AIM_BODY_URL = gymratAimBodyMeta.image;
export const GYMRAT_AIM_BODY_2H_URL = gymratAimBody2hMeta.image;
export const GYMRAT_LAYERED_ARMS_META = gymratLayeredArmsData as Record<string, NinjaLayeredArmMeta>;

export const SANTACLO_AIM_BODY_URL = santacloAimBodyMeta.image;
export const SANTACLO_AIM_BODY_2H_URL = santacloAimBody2hMeta.image;
export const SANTACLO_LAYERED_ARMS_META = santacloLayeredArmsData as Record<string, NinjaLayeredArmMeta>;

export const LAYERED_FIREARM_PACKS: Record<string, LayeredCharacterFirearmPack> = {
  ninja: {
    charId: 'ninja',
    bodyMeta: ninjaAimBodyMeta as LayeredBodyMeta,
    body2hMeta: ninjaAimBody2hMeta as LayeredBodyMeta,
    armsMeta: NINJA_LAYERED_ARMS_META,
  },
  gymrat: {
    charId: 'gymrat',
    bodyMeta: gymratAimBodyMeta as LayeredBodyMeta,
    body2hMeta: gymratAimBody2hMeta as LayeredBodyMeta,
    armsMeta: GYMRAT_LAYERED_ARMS_META,
  },
  santaclo: {
    charId: 'santaclo',
    bodyMeta: santacloAimBodyMeta as LayeredBodyMeta,
    body2hMeta: santacloAimBody2hMeta as LayeredBodyMeta,
    armsMeta: SANTACLO_LAYERED_ARMS_META,
  },
};

export function getLayeredFirearmPack(charId: string): LayeredCharacterFirearmPack | null {
  return LAYERED_FIREARM_PACKS[charId] || null;
}

export function getLayeredFirearmArmMeta(
  charId: string,
  weaponType: WeaponType | string
): NinjaLayeredArmMeta | null {
  const pack = getLayeredFirearmPack(charId);
  if (!pack) return null;
  return pack.armsMeta[weaponType as string] || null;
}

export function isLayeredFirearmCharacter(
  charId: string,
  weaponType: WeaponType | string
): boolean {
  return Boolean(getLayeredFirearmArmMeta(charId, weaponType));
}

// Backwards-compatible aliases
export function getLayeredNinjaArmMeta(weaponType: WeaponType | string): NinjaLayeredArmMeta | null {
  return NINJA_LAYERED_ARMS_META[weaponType as string] || null;
}

export function isLayeredNinjaFirearm(
  charId: string,
  weaponType: WeaponType | string
): boolean {
  return isLayeredFirearmCharacter(charId, weaponType);
}

export function resolveNinjaAimBodyFrame(
  fighter: Pick<PlayerState, 'fsm' | 'velocityX' | 'onGround'>
): number {
  const isCrouching =
    fighter.fsm === PlayerFSMState.Crouch || fighter.fsm === PlayerFSMState.CrouchSlide;
  if (isCrouching) return 2;
  if (fighter.onGround && Math.abs(fighter.velocityX) > 25) return 1;
  return 0;
}

export function resolveNinjaFirearmArmFrame(
  fighter: Pick<PlayerState, 'isPistolShooting' | 'pistolAnimFrame' | 'isRifleShooting' | 'rifleAnimFrame'>
): number {
  if (!fighter.isPistolShooting && !fighter.isRifleShooting) return 0;
  // Al disparar, Frame 1 (fogonazo pixel-art) aparece al instante junto con la bala,
  // seguido de Frame 2 (retroceso seco) y Frame 3 (recuperación).
  const f = fighter.isRifleShooting ? (fighter.rifleAnimFrame || 0) : (fighter.pistolAnimFrame || 0);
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

export function computeLayeredNinjaFirearmAnchorsWorld(params: {
  charId?: string;
  x: number;
  y: number;
  facingRight: boolean;
  weaponType: WeaponType | string;
  aimAngle?: number;
  charH?: number;
  bodyFrame: number;
  armFrame: number;
}): LayeredAnchorsWorld {
  const pack = getLayeredFirearmPack(params.charId || 'ninja') || LAYERED_FIREARM_PACKS.ninja;
  const armMeta = pack.armsMeta[params.weaponType as string] || pack.armsMeta.Pistol;
  const bodyMeta = armMeta.bodyVariant === '2h' ? pack.body2hMeta : pack.bodyMeta;
  const charH = params.charH ?? 74;
  const scale = charH / 235;
  const dir = params.facingRight ? 1 : -1;
  const aimAngleRad = clampAimAngle(params.aimAngle || 0);

  const safeBodyFrame = Math.max(0, Math.min(bodyMeta.anchors.length - 1, params.bodyFrame));
  const safeArmFrame = Math.max(0, Math.min(armMeta.anchors.length - 1, params.armFrame));

  const bodyAnchor = bodyMeta.anchors[safeBodyFrame];
  const armAnchor = armMeta.anchors[safeArmFrame];

  const bodyDrawX = -bodyMeta.anchorX * scale;
  const bodyDrawY = charH / 2 - bodyMeta.groundY * scale;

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
 * Dibuja al luchador en modo capas (Ninja, Gymrat, ...) dentro del contexto local del luchador
 * (donde (0, 0) es el centro del luchador y ctx ya está espejado en X si mira a la izquierda).
 */
export function renderLayeredNinjaFirearm(params: {
  ctx: CanvasRenderingContext2D;
  charId?: string;
  bodySheet: HTMLImageElement;
  body2hSheet?: HTMLImageElement | null;
  armsSheet: HTMLImageElement;
  fighter: PlayerState;
  charH: number;
}): void {
  const { ctx, bodySheet, body2hSheet, armsSheet, fighter, charH } = params;
  const charId = params.charId || 'ninja';
  const pack = getLayeredFirearmPack(charId);
  if (!pack) return;
  const armMeta = pack.armsMeta[fighter.equippedWeapon as string];
  if (!armMeta) return;

  const use2hBody =
    armMeta.bodyVariant === '2h' &&
    Boolean(body2hSheet && body2hSheet.complete && body2hSheet.naturalWidth > 0);
  const activeBodySheet = use2hBody && body2hSheet ? body2hSheet : bodySheet;
  const activeBodyMeta = use2hBody ? pack.body2hMeta : pack.bodyMeta;

  const scale = charH / 235;
  const aimAngleRad = clampAimAngle(fighter.aimAngle || 0);

  const bodyFrame = resolveNinjaAimBodyFrame(fighter);
  const armFrame = resolveNinjaFirearmArmFrame(fighter);

  const bodyAnchor = activeBodyMeta.anchors[bodyFrame];
  const armAnchor = armMeta.anchors[armFrame];

  const bodyDrawW = activeBodyMeta.cellWidth * scale;
  const bodyDrawH = activeBodyMeta.cellHeight * scale;
  const bodyDrawX = -activeBodyMeta.anchorX * scale;
  const bodyDrawY = charH / 2 - activeBodyMeta.groundY * scale;

  const shLocalX = bodyDrawX + bodyAnchor.shoulder.x * scale;
  const shLocalY = bodyDrawY + bodyAnchor.shoulder.y * scale;

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  // Capa 1: Cuerpo limpio (1H o 2H sin mano colgando)
  ctx.drawImage(
    activeBodySheet,
    bodyFrame * activeBodyMeta.cellWidth,
    0,
    activeBodyMeta.cellWidth,
    activeBodyMeta.cellHeight,
    Math.round(bodyDrawX),
    Math.round(bodyDrawY),
    Math.round(bodyDrawW),
    Math.round(bodyDrawH)
  );

  // Capa 2: Brazos + Arma real rotados alrededor del hombro exacto
  ctx.save();
  ctx.translate(Math.round(shLocalX), Math.round(shLocalY));
  ctx.rotate(aimAngleRad);
  ctx.drawImage(
    armsSheet,
    armFrame * armMeta.cellWidth,
    0,
    armMeta.cellWidth,
    armMeta.cellHeight,
    Math.round(-armAnchor.shoulder.x * scale),
    Math.round(-armAnchor.shoulder.y * scale),
    Math.round(armMeta.cellWidth * scale),
    Math.round(armMeta.cellHeight * scale)
  );
  ctx.restore();

  ctx.imageSmoothingEnabled = prevSmooth;

  // Puntero táctico limpio al mantener presionado para apuntar (sin rayas suspensivas)
  if (fighter.isAiming) {
    const dx = (armAnchor.muzzle.x - armAnchor.shoulder.x) * scale;
    const dy = (armAnchor.muzzle.y - armAnchor.shoulder.y) * scale;
    const cos = Math.cos(aimAngleRad);
    const sin = Math.sin(aimAngleRad);
    const muzzleLocalX = shLocalX + dx * cos - dy * sin;
    const muzzleLocalY = shLocalY + dx * sin + dy * cos;
    renderAimPointer(ctx, fighter.equippedWeapon, muzzleLocalX, muzzleLocalY, aimAngleRad);
  }
}
