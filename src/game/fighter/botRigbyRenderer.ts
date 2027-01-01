// =============================================================
// botRigbyRenderer.ts — Cargador, selector de animación y
// renderizador Rigby2D + weapon_socket para los 15 bots canónicos.
//
// GARANTÍA DE AISLAMIENTO:
//   - Exclusivo para los 15 bots enemigos (thug..tank).
//   - Jamás procesa ni altera a Ninja, Gymrat o Santaclo.
// =============================================================

import botRigbyMetaRaw from '../../data/botRigbyMeta.json';
import { resolveEffectiveAimState } from '../AimPersistence';
import { clampAimAngle, computeBowChargeMetrics, solveTwoBoneArmIK } from '../WeaponKinematics';
import { getWeaponGripConfig, WeaponGripConfig } from '../WeaponGripData';
import { WeaponDatabase, WeaponType } from '../WeaponData';
import { renderAimPointer } from '../WeaponRenderer';
import { PlayerFSMState, PlayerState } from '../PlayerState';
import { PLAYER_CONFIG } from '../PlayerController';
import { GameConstants } from '../GameConstants';
import { drawWeaponSprite, isWeaponSpriteDrawable } from '../render/WeaponAtlas';
import { BotSpriteSlug } from './botSpritePack';
import {
  applyRootPoseToCanvas,
  applyRootPoseToPoint,
  applyRootPoseToPointInto,
  computeIdleFrameIndex,
  getBotLocomotionProfile,
  getEffectiveFrameCount,
  RootPoseTransform,
} from './LocomotionPhase';
import type { LiveFighterPose } from './FighterLiveDynamics';
import type { FighterCombatPose } from './CombatFX';
import type { FighterExpressionPose } from './FighterExpression';
import { getClosedLegsWalkFrameIndex, type ArticulatedDeathPose } from './ArticulatedDeath';

export type BotRigbyAnimName =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'roll'
  | 'unarmed'
  | 'melee1h'
  | 'melee2h'
  | 'heavy_hold'
  | 'shoot1h'
  | 'shoot2h'
  | 'throw';

export type BotRigbyEventKind = 'impact' | 'fire' | 'release' | null;

export interface BotRigbyFrameMeta {
  t: number;
  rect: [number, number, number, number];
  hand: [number, number];
  offHand: [number, number];
  shoulderR?: [number, number];
  shoulderL?: [number, number];
  hip?: [number, number];
  baseTorsoDeg?: number;
  baseHeadDeg?: number;
  angleDeg: number;
  event: BotRigbyEventKind;
  showWeapon: boolean;
}

export interface BotRigbyBotEntry {
  sheetUrl: string;
  handColor: string;
  scale: number;
  armlessSheetUrl?: string;
  legsSheetUrl?: string;
  torsoUrl?: string;
  headUrl?: string;
  torsoBox?: [number, number, number, number];
  headBox?: [number, number, number, number];
  headLocal?: [number, number];
  shoulderRLocal?: [number, number];
  shoulderLLocal?: [number, number];
  upperArmRUrl?: string;
  upperArmLUrl?: string;
  forearmRUrl?: string;
  forearmLUrl?: string;
  upperArmLen?: number;
  forearmLen?: number;
  uaPivot?: [number, number];
  faPivot?: [number, number];
}

export interface BotRigbyMeta {
  version: string;
  frameWidth: number;
  frameHeight: number;
  origin: [number, number];
  fps: number;
  bots: Record<BotSpriteSlug, BotRigbyBotEntry>;
  animations: Record<BotRigbyAnimName, BotRigbyFrameMeta[]>;
  perBotAnimations?: Partial<Record<BotSpriteSlug, Record<BotRigbyAnimName, BotRigbyFrameMeta[]>>>;
}

export const BOT_RIGBY_META: BotRigbyMeta = botRigbyMetaRaw as unknown as BotRigbyMeta;

export const ALL_BOT_RIGBY_ANIMS: readonly BotRigbyAnimName[] = [
  'idle',
  'walk',
  'run',
  'jump',
  'roll',
  'unarmed',
  'melee1h',
  'melee2h',
  'heavy_hold',
  'shoot1h',
  'shoot2h',
  'throw',
];

/**
 * Escala base de conversión desde el espacio de celda Rigby2D (personaje ~88px en celda 148×157)
 * al espacio de pantalla de SuperN (~64px de altura visible, alineado con HitboxStand y protagonistas).
 */
export const BOT_RIGBY_BASE_SCALE = 0.74;

/**
 * Distancia desde el centro físico p.y hasta la planta de los pies en coordenadas locales.
 * Respeta el cambio de hitbox al agacharse o rodar para evitar hundimiento en plataformas.
 */
export function getBotRigbyFeetLocalY(fsm: PlayerFSMState): number {
  const isLow =
    fsm === PlayerFSMState.Crouch ||
    fsm === PlayerFSMState.CrouchSlide ||
    fsm === PlayerFSMState.Roll;
  const halfH = (isLow ? GameConstants.HitboxCrouch.y : GameConstants.HitboxStand.y) / 2;
  return halfH + 2;
}

// Caché perezoso por URL (cero descargas duplicadas y cero allocations en el render loop)
const rigbyImageUrlCache: Record<string, HTMLImageElement> = {};

function loadBotCachedImage(url: string | undefined, highPriority = false): HTMLImageElement | null {
  if (!url || typeof Image === 'undefined') return null;
  const cached = rigbyImageUrlCache[url];
  if (cached) return cached;
  const img = new Image();
  if (highPriority) {
    (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority = 'high';
  }
  img.decoding = 'async';
  img.src = url;
  rigbyImageUrlCache[url] = img;
  return img;
}

function isBotImgReady(img: HTMLImageElement | null): img is HTMLImageElement {
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

export function getBotRigbySheetUrl(slug: BotSpriteSlug | null): string | null {
  if (!slug) return null;
  return BOT_RIGBY_META.bots[slug]?.sheetUrl ?? null;
}

export function getBotRigbyBotEntry(slug: BotSpriteSlug | null): BotRigbyBotEntry | null {
  if (!slug) return null;
  return BOT_RIGBY_META.bots[slug] ?? null;
}

export function getBotRigbySheetImage(slug: BotSpriteSlug | null): HTMLImageElement | null {
  if (!slug) return null;
  const entry = BOT_RIGBY_META.bots[slug];
  if (!entry) return null;
  return loadBotCachedImage(entry.sheetUrl, true);
}

export function isBotRigbyCoreReady(slug: BotSpriteSlug | null): boolean {
  if (!slug) return false;
  return isBotImgReady(getBotRigbySheetImage(slug));
}

export function preloadBotRigbySheet(slug: BotSpriteSlug | null): void {
  if (!slug) return;
  const entry = BOT_RIGBY_META.bots[slug];
  if (!entry) return;
  loadBotCachedImage(entry.sheetUrl, true);
  loadBotCachedImage(entry.armlessSheetUrl);
  loadBotCachedImage(entry.legsSheetUrl);
  loadBotCachedImage(entry.torsoUrl);
  loadBotCachedImage(entry.headUrl);
  loadBotCachedImage(entry.upperArmRUrl);
  loadBotCachedImage(entry.upperArmLUrl);
  loadBotCachedImage(entry.forearmRUrl);
  loadBotCachedImage(entry.forearmLUrl);
}

/**
 * Resuelve la animación de combate Rigby2D para cualquiera de las 53 armas
 * usando `getWeaponGripConfig(weaponType).carryPose` y las propiedades de porte.
 */
export function resolveBotRigbyAttackAnim(
  equippedWeaponType: WeaponType | string | null | undefined
): BotRigbyAnimName {
  if (
    !equippedWeaponType ||
    equippedWeaponType === WeaponType.Fists ||
    equippedWeaponType === 'Fist' ||
    equippedWeaponType === 'None'
  ) {
    return 'unarmed';
  }

  const wpnType = equippedWeaponType as WeaponType;
  const grip = getWeaponGripConfig(wpnType);

  // Armas pesadas continuas (Chainsaw, Flamethrower, M60 o cualquiera con chainsawVibration / waistMountY)
  if (
    wpnType === WeaponType.Chainsaw ||
    wpnType === WeaponType.Flamethrower ||
    wpnType === WeaponType.M60 ||
    (grip.chainsawVibration !== undefined && grip.chainsawVibration > 0) ||
    (grip.waistMountY !== undefined && grip.waistMountY !== 0)
  ) {
    return 'heavy_hold';
  }

  switch (grip.carryPose) {
    case 'one_hand_blade':
    case 'one_hand_blunt':
      return 'melee1h';
    case 'two_hand_heavy':
      return 'melee2h';
    case 'pistol':
      return 'shoot1h';
    case 'rifle':
      return 'shoot2h';
    case 'throwable':
      return 'throw';
    default:
      return 'unarmed';
  }
}

/**
 * Determina si el arma equipada es un arma a distancia capaz de apuntar con puntero táctico
 * (excluye puños y armas cuerpo a cuerpo).
 */
export function isBotRigbyAimableWeapon(
  equippedWeaponType: WeaponType | string | null | undefined
): boolean {
  if (
    !equippedWeaponType ||
    equippedWeaponType === WeaponType.Fists ||
    equippedWeaponType === 'Fist' ||
    equippedWeaponType === 'None'
  ) {
    return false;
  }
  const wpn = WeaponDatabase[equippedWeaponType as WeaponType];
  return Boolean(wpn && wpn.category === 'Firearm');
}

export interface BotRigbyAnimStateLike {
  fsm: PlayerFSMState;
  onGround: boolean;
  velocityX: number;
  velocityY?: number;
  isMovingHorizontally?: boolean;
  rollTicks?: number;
  isThrowing?: boolean;
  isAiming?: boolean;
  hasLockedAim?: boolean;
  lockedAimAngle?: number;
  lockedAimFacingRight?: boolean;
  isAlive?: boolean;
  isGrappling?: boolean;
  isMeleeComboAttacking?: boolean;
  isOneHandAttacking?: boolean;
  isTwoHandAttacking?: boolean;
  isSwordAttacking?: boolean;
  isPistolShooting?: boolean;
  isRifleShooting?: boolean;
  autoFireActive?: boolean;
  isChargingHeavy?: boolean;
  isUsingWeapon?: boolean;
  rigbyActionAnim?: BotRigbyAnimName | null;
}

/**
 * Selector canónico de estado Rigby2D (12 animaciones) para cualquier bot y arma.
 */
export function resolveBotRigbyAnim(
  bot: BotRigbyAnimStateLike,
  equippedWeaponType: WeaponType | string | null | undefined
): BotRigbyAnimName {
  // 1. Rodada (siempre máxima prioridad de movimiento evasivo)
  if (bot.fsm === PlayerFSMState.Roll || (bot.rollTicks !== undefined && bot.rollTicks > 0)) {
    return 'roll';
  }

  // 2. Lanzamiento de arrojadizo activo (independiente del arma principal equipada)
  if (bot.isThrowing || bot.fsm === PlayerFSMState.ThrowWeapon) {
    return 'throw';
  }

  // 3. Secuencia de acción Rigby2D en curso (reproducción completa desde frame 0 sin cortes)
  if (bot.rigbyActionAnim) {
    return bot.rigbyActionAnim;
  }

  // 4. Ataque / disparo / uso de arma
  const isAttacking =
    bot.fsm === PlayerFSMState.MeleeAttack ||
    bot.fsm === PlayerFSMState.RangedFire ||
    Boolean(bot.isMeleeComboAttacking) ||
    Boolean(bot.isOneHandAttacking) ||
    Boolean(bot.isTwoHandAttacking) ||
    Boolean(bot.isSwordAttacking) ||
    Boolean(bot.isPistolShooting) ||
    Boolean(bot.isRifleShooting) ||
    Boolean(bot.autoFireActive) ||
    Boolean(bot.isChargingHeavy) ||
    Boolean(bot.isUsingWeapon);

  if (isAttacking) {
    return resolveBotRigbyAttackAnim(equippedWeaponType);
  }

  // 4.5. Apuntado activo con arma a distancia (levanta el arma y apunta en vivo incluso quieto o caminando)
  if (
    Boolean(bot.isAiming) &&
    bot.fsm !== PlayerFSMState.KnockedDown &&
    bot.fsm !== PlayerFSMState.GetUp &&
    bot.fsm !== PlayerFSMState.Hitstun &&
    bot.fsm !== PlayerFSMState.Dead &&
    isBotRigbyAimableWeapon(equippedWeaponType)
  ) {
    return resolveBotRigbyAttackAnim(equippedWeaponType);
  }

  // 4.6. Mira fijada persistente pasiva (run-and-gun: piernas animan walk/run/jump mientras torso/IK apuntan fijos)
  if (
    Boolean(bot.hasLockedAim) &&
    bot.isAlive !== false &&
    !bot.isGrappling &&
    bot.fsm !== PlayerFSMState.KnockedDown &&
    bot.fsm !== PlayerFSMState.GetUp &&
    bot.fsm !== PlayerFSMState.Hitstun &&
    bot.fsm !== PlayerFSMState.Dead &&
    isBotRigbyAimableWeapon(equippedWeaponType)
  ) {
    if (!bot.onGround) {
      return 'jump';
    }
    const speedX = Math.abs(bot.velocityX);
    if (
      speedX >= PLAYER_CONFIG.RUN_THRESHOLD ||
      bot.fsm === PlayerFSMState.Run ||
      bot.fsm === PlayerFSMState.Sprint
    ) {
      return 'run';
    }
    if (bot.isMovingHorizontally || speedX > 8 || bot.fsm === PlayerFSMState.Walk) {
      return 'walk';
    }
    return resolveBotRigbyAttackAnim(equippedWeaponType);
  }

  // 5. Locomoción
  if (!bot.onGround) {
    return 'jump';
  }

  const speedX = Math.abs(bot.velocityX);
  if (
    speedX >= PLAYER_CONFIG.RUN_THRESHOLD ||
    bot.fsm === PlayerFSMState.Run ||
    bot.fsm === PlayerFSMState.Sprint
  ) {
    return 'run';
  }

  if (bot.isMovingHorizontally || speedX > 8 || bot.fsm === PlayerFSMState.Walk) {
    return 'walk';
  }

  return 'idle';
}

export function getBotRigbyAnimFrames(anim: BotRigbyAnimName): BotRigbyFrameMeta[] {
  return BOT_RIGBY_META.animations[anim] || BOT_RIGBY_META.animations.idle;
}

export function getBotRigbyAnimFramesForSlug(
  slug: BotSpriteSlug,
  anim: BotRigbyAnimName
): BotRigbyFrameMeta[] {
  const perBot = BOT_RIGBY_META.perBotAnimations?.[slug];
  return perBot?.[anim] || BOT_RIGBY_META.animations[anim] || BOT_RIGBY_META.animations.idle;
}

export function getBotRigbyAnimDurationSec(anim: BotRigbyAnimName, slug?: BotSpriteSlug): number {
  const frames = slug ? getBotRigbyAnimFramesForSlug(slug, anim) : getBotRigbyAnimFrames(anim);
  return frames.length / BOT_RIGBY_META.fps;
}

/**
 * Selecciona el índice de frame exacto para una animación Rigby2D según tiempo/progreso.
 * Garantiza reproducción completa desde frame 0 en ataques y ciclos suaves en locomoción.
 */
export function selectBotRigbyFrameIndex(
  anim: BotRigbyAnimName,
  elapsedSec: number,
  options?: {
    rollProgress?: number;
    velocityY?: number;
    slug?: BotSpriteSlug;
    locomotionPhase?: number;
    worldTick?: number;
  }
): number {
  const frames = options?.slug
    ? getBotRigbyAnimFramesForSlug(options.slug, anim)
    : getBotRigbyAnimFrames(anim);
  const count = frames.length;
  if (count <= 1) return 0;

  if (anim === 'roll') {
    const progress = Math.min(0.9999, Math.max(0, options?.rollProgress ?? (elapsedSec * BOT_RIGBY_META.fps) / count));
    return Math.min(count - 1, Math.floor(progress * count));
  }

  if (anim === 'jump') {
    const vy = options?.velocityY;
    if (vy !== undefined) {
      if (vy < -260) return 0;
      if (vy < -100) return 1;
      if (vy < 70) return 2;
      if (vy < 220) return 3;
      return Math.min(count - 1, 4);
    }
    return Math.min(count - 1, Math.max(0, Math.floor(elapsedSec * BOT_RIGBY_META.fps)));
  }

  // Animaciones de combate (one-shot desde frame 0 hasta el final sin congelarse)
  if (
    anim === 'unarmed' ||
    anim === 'melee1h' ||
    anim === 'melee2h' ||
    anim === 'heavy_hold' ||
    anim === 'shoot1h' ||
    anim === 'shoot2h' ||
    anim === 'throw'
  ) {
    const raw = Math.floor(Math.max(0, elapsedSec) * BOT_RIGBY_META.fps);
    return Math.min(count - 1, raw);
  }

  const effectiveCount = Math.min(count, Math.max(1, getEffectiveFrameCount(frames)));

  if (anim === 'walk' || anim === 'run') {
    if (typeof options?.locomotionPhase === 'number' && Number.isFinite(options.locomotionPhase)) {
      const normPhase = ((options.locomotionPhase % 1) + 1) % 1;
      return Math.floor(normPhase * effectiveCount) % effectiveCount;
    }
    const raw = Math.floor(Math.max(0, elapsedSec) * BOT_RIGBY_META.fps);
    return raw % effectiveCount;
  }

  if (anim === 'idle' && options?.slug) {
    const prof = getBotLocomotionProfile(options.slug);
    if (prof) {
      const eff = Math.min(count, Math.max(1, prof.idle.effectiveFrames));
      if (typeof options.worldTick === 'number' && Number.isFinite(options.worldTick)) {
        return computeIdleFrameIndex(options.worldTick, eff, prof.idle.targetCycleSec);
      }
      return Math.floor((Math.max(0, elapsedSec) / Math.max(0.01, prof.idle.targetCycleSec)) * eff) % eff;
    }
  }

  // Locomoción cíclica: fallback idle sin slug
  const raw = Math.floor(Math.max(0, elapsedSec) * BOT_RIGBY_META.fps);
  return raw % effectiveCount;
}

export interface StepBotRigbyActionResult {
  frameIndex: number;
  frame: BotRigbyFrameMeta;
  eventFired: BotRigbyEventKind;
  completed: boolean;
}

/**
 * Avanza una animación de combate Rigby2D un paso dtSec (normalmente 1/60s),
 * reportando el frame actual, si tocó un evento de combate ('impact' | 'fire' | 'release')
 * y si la secuencia completa terminó.
 */
export function stepBotRigbyAction(
  anim: BotRigbyAnimName,
  prevElapsedSec: number,
  dtSec: number,
  alreadyTriggeredEvent: boolean,
  slug?: BotSpriteSlug
): { nextElapsedSec: number } & StepBotRigbyActionResult {
  const frames = slug ? getBotRigbyAnimFramesForSlug(slug, anim) : getBotRigbyAnimFrames(anim);
  const fps = BOT_RIGBY_META.fps;
  const nextElapsedSec = prevElapsedSec + dtSec;
  const rawFrame = Math.floor(nextElapsedSec * fps);
  const completed = rawFrame >= frames.length;
  const frameIndex = Math.min(frames.length - 1, Math.max(0, rawFrame));
  const frame = frames[frameIndex];

  // Si se saltó un frame o estamos en un frame con evento, dispararlo exactamente una vez
  let eventFired: BotRigbyEventKind = null;
  if (!alreadyTriggeredEvent) {
    const prevFrame = Math.max(0, Math.floor(prevElapsedSec * fps));
    const checkEnd = Math.min(frames.length - 1, frameIndex);
    for (let i = prevFrame; i <= checkEnd; i++) {
      if (frames[i].event !== null) {
        eventFired = frames[i].event;
        break;
      }
    }
  }

  return {
    nextElapsedSec,
    frameIndex,
    frame,
    eventFired,
    completed,
  };
}

export interface BotRigbyWeaponTransform {
  showWeapon: boolean;
  useLiveIK: boolean;
  useArticulatedUpperBody: boolean;
  drawWeaponOverNearArm: boolean;
  hipX: number;
  hipY: number;
  neckX: number;
  neckY: number;
  torsoRad: number;
  headWorldRad: number;
  shoulderRX: number;
  shoulderRY: number;
  shoulderLX: number;
  shoulderLY: number;
  handX: number;
  handY: number;
  foregripX: number | null;
  foregripY: number | null;
  offHandRestX: number;
  offHandRestY: number;
  angleRad: number;
  drawW: number;
  drawH: number;
  offsetX: number;
  offsetY: number;
  drawFistOverlay: boolean;
  fistSize: number;
  handColor: string;
  muzzleLocalX: number;
  muzzleLocalY: number;
}

const BOT_CURVE_2H_TORSO: readonly number[] = [-0.30, -0.24, 0.16, 0.36, 0.30, 0.18, 0.10, 0.04];
const BOT_CURVE_1H_TORSO: readonly number[] = [-0.22, 0.12, 0.28, 0.22, 0.12, 0.05];
const BOT_CURVE_THROW_TORSO: readonly number[] = [-0.24, -0.30, 0.12, 0.28, 0.18, 0.06];
const BOT_THROW_ARC: readonly number[] = [-1.6, -2.1, -0.8, 0.05, 0.45, 0.25];
const BOT_ARM_ARC_1H: readonly number[] = [-1.75, -0.55, 0.12, 0.65, 0.48, 0.18];
const BOT_ARM_ARC_2H: readonly number[] = [-2.05, -1.55, -0.55, 0.22, 0.72, 0.55, 0.32, 0.08];

const _botUpperBodyScratch = { torsoRad: 0, headWorldRad: 0 };
const _botTipPointScratch = { x: 0, y: 0 };
const _botTipTransformScratch: BotRigbyWeaponTransform = {
  showWeapon: false,
  useLiveIK: false,
  useArticulatedUpperBody: false,
  drawWeaponOverNearArm: false,
  hipX: 0,
  hipY: 0,
  neckX: 0,
  neckY: 0,
  torsoRad: 0,
  headWorldRad: 0,
  shoulderRX: 0,
  shoulderRY: 0,
  shoulderLX: 0,
  shoulderLY: 0,
  handX: 0,
  handY: 0,
  foregripX: null,
  foregripY: null,
  offHandRestX: 0,
  offHandRestY: 0,
  angleRad: 0,
  drawW: 0,
  drawH: 0,
  offsetX: 0,
  offsetY: 0,
  drawFistOverlay: false,
  fistSize: 6,
  handColor: '#d9a47a',
  muzzleLocalX: 0,
  muzzleLocalY: 0,
};

function clampBotRad(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeBotArticulatedUpperBodyInto(
  slug: BotSpriteSlug,
  anim: BotRigbyAnimName,
  frame: BotRigbyFrameMeta,
  frameIndex: number,
  mount: 'bazooka' | 'heavy_hip' | 'bow' | 'rifle' | 'pistol' | 'melee_2h' | 'melee_1h' | 'throwable',
  clampedAim: number,
  isAimActive: boolean,
  isMeleeAnim: boolean,
  isThrowAnim: boolean,
  recoil: number,
  recoilControl: number,
  worldTick: number,
  out: { torsoRad: number; headWorldRad: number }
): void {
  const baseTorsoRad = ((frame.baseTorsoDeg ?? 0) * Math.PI) / 180;
  const baseHeadRelRad = ((frame.baseHeadDeg ?? 0) * Math.PI) / 180;

  if (isAimActive) {
    const recoilTorsoAmp =
      mount === 'bazooka' || mount === 'heavy_hip'
        ? 0.20
        : mount === 'rifle'
          ? 0.14
          : mount === 'bow'
            ? 0.05
            : 0.09;
    const recoilTorsoKick = recoil * recoilTorsoAmp * recoilControl;
    const recoilHeadKick = recoil * 0.07 * recoilControl;

    const stanceBias = mount === 'bazooka' ? -0.03 : 0.06;
    const torsoGain = mount === 'heavy_hip' ? 0.24 : 0.28;
    const torsoRad = clampBotRad(
      stanceBias + clampedAim * torsoGain - recoilTorsoKick,
      -0.36,
      0.32
    );

    const sightTilt = mount === 'rifle' ? 0.05 : 0;
    const desiredHeadWorld = clampBotRad(clampedAim * 0.76 + sightTilt - recoilHeadKick, -0.92, 0.84);
    const headRelRad = clampBotRad(desiredHeadWorld - torsoRad, -0.58, 0.52);
    out.torsoRad = torsoRad;
    out.headWorldRad = torsoRad + headRelRad;
    return;
  }

  if (isMeleeAnim) {
    if (anim === 'melee2h') {
      const idx = Math.min(BOT_CURVE_2H_TORSO.length - 1, Math.max(0, frameIndex));
      const amp = slug === 'berserker' || slug === 'tank' || slug === 'mutant' ? 1.12 : 1.0;
      const torsoRad = clampBotRad(BOT_CURVE_2H_TORSO[idx] * amp, -0.42, 0.42);
      const headRelRad = clampBotRad(-torsoRad * 0.48, -0.24, 0.24);
      out.torsoRad = torsoRad;
      out.headWorldRad = torsoRad + headRelRad;
      return;
    }

    const idx = Math.min(BOT_CURVE_1H_TORSO.length - 1, Math.max(0, frameIndex));
    const torsoRad = clampBotRad(BOT_CURVE_1H_TORSO[idx], -0.36, 0.38);
    const headRelRad = clampBotRad(-torsoRad * 0.54, -0.26, 0.26);
    out.torsoRad = torsoRad;
    out.headWorldRad = torsoRad + headRelRad;
    return;
  }

  if (isThrowAnim) {
    const idx = Math.min(BOT_CURVE_THROW_TORSO.length - 1, Math.max(0, frameIndex));
    const torsoRad = clampBotRad(BOT_CURVE_THROW_TORSO[idx] + clampedAim * 0.22, -0.44, 0.42);
    const desiredHeadWorld = clampBotRad(clampedAim * 0.48 + torsoRad * 0.35, -0.68, 0.62);
    const headRelRad = clampBotRad(desiredHeadWorld - torsoRad, -0.42, 0.38);
    out.torsoRad = torsoRad;
    out.headWorldRad = torsoRad + headRelRad;
    return;
  }

  const breatheRot = anim === 'idle' ? Math.sin(worldTick * 0.08) * 0.018 : 0;
  const torsoRad = baseTorsoRad + breatheRot;
  const isFirearm =
    mount === 'rifle' || mount === 'pistol' || mount === 'bazooka' || mount === 'heavy_hip' || mount === 'bow';
  const subtleLook = isFirearm && Math.abs(clampedAim) > 0.08 ? clampedAim * 0.22 : 0;
  const headRelRad = clampBotRad(baseHeadRelRad + subtleLook, -0.36, 0.36);
  out.torsoRad = torsoRad;
  out.headWorldRad = torsoRad + headRelRad;
}

function classifyBotWeaponMount(
  weaponType: WeaponType,
  grip: WeaponGripConfig
): 'bazooka' | 'heavy_hip' | 'bow' | 'rifle' | 'pistol' | 'melee_2h' | 'melee_1h' | 'throwable' {
  if (weaponType === WeaponType.Bazooka || (grip.shoulderMountY !== undefined && grip.shoulderMountY < 0)) {
    return 'bazooka';
  }
  if (grip.isBow || weaponType === WeaponType.Bow) {
    return 'bow';
  }
  if (
    weaponType === WeaponType.M60 ||
    weaponType === WeaponType.Chainsaw ||
    weaponType === WeaponType.Flamethrower ||
    weaponType === WeaponType.GLauncher ||
    (grip.waistMountY !== undefined && grip.waistMountY > 0) ||
    (grip.chainsawVibration !== undefined && grip.chainsawVibration > 0)
  ) {
    return 'heavy_hip';
  }
  if (grip.carryPose === 'rifle') return 'rifle';
  if (grip.carryPose === 'pistol') return 'pistol';
  if (grip.carryPose === 'two_hand_heavy') return 'melee_2h';
  if (grip.carryPose === 'throwable') return 'throwable';
  return 'melee_1h';
}

export interface ComputeBotRigbyWeaponTransformParams {
  slug: BotSpriteSlug;
  anim: BotRigbyAnimName;
  frame: BotRigbyFrameMeta;
  frameIndex?: number;
  weaponType: WeaponType;
  fsm: PlayerFSMState;
  aimAngle?: number;
  isAiming?: boolean;
  recoilProgress?: number;
  bowChargeTicks?: number;
  worldTick?: number;
  isHolstered?: boolean;
  combatPose?: FighterCombatPose;
  expressionPose?: FighterExpressionPose;
  extraTorsoRad?: number;
  extraHeadRad?: number;
}

function computeBotRigbyWeaponTransformInto(
  params: ComputeBotRigbyWeaponTransformParams,
  out: BotRigbyWeaponTransform
): BotRigbyWeaponTransform {
  const botMeta = BOT_RIGBY_META.bots[params.slug];
  const scale = BOT_RIGBY_BASE_SCALE * botMeta.scale;
  const originX = BOT_RIGBY_META.origin[0];
  const originY = BOT_RIGBY_META.origin[1];
  const feetLocalY = getBotRigbyFeetLocalY(params.fsm);

  const grip = getWeaponGripConfig(params.weaponType);
  const isFists = params.weaponType === WeaponType.Fists;
  const ep = params.expressionPose;
  const isHolsteringVisual = Boolean(
    params.isHolstered && ep && ep.equipGestureMode === 'holster' && ep.drawProgress > 0.08
  );
  const showWeapon =
    !isFists &&
    (!params.isHolstered || isHolsteringVisual) &&
    params.anim !== 'roll' &&
    params.anim !== 'unarmed' &&
    params.frame.showWeapon;

  const hasLiveIKAssets = Boolean(
    botMeta.armlessSheetUrl &&
      botMeta.upperArmRUrl &&
      botMeta.upperArmLUrl &&
      botMeta.forearmRUrl &&
      botMeta.forearmLUrl &&
      params.frame.shoulderR &&
      params.frame.shoulderL
  );
  const useLiveIK = showWeapon && hasLiveIKAssets;

  const hasArticulatedMeta = Boolean(
    useLiveIK &&
      botMeta.legsSheetUrl &&
      botMeta.torsoUrl &&
      botMeta.headUrl &&
      botMeta.torsoBox &&
      botMeta.headBox &&
      botMeta.headLocal &&
      botMeta.shoulderRLocal &&
      botMeta.shoulderLLocal &&
      params.frame.hip
  );

  const wScale = botMeta.scale;
  const drawW = grip.drawW * wScale;
  const drawH = grip.drawH * wScale;
  const offsetX = -grip.gripX * drawW;
  const offsetY = -grip.gripY * drawH;

  const mount = classifyBotWeaponMount(params.weaponType, grip);
  const clampedAim = clampAimAngle(params.aimAngle ?? 0);
  const isAimedAnim =
    params.anim === 'shoot1h' ||
    params.anim === 'shoot2h' ||
    params.anim === 'heavy_hold';
  const isAimActive = Boolean(params.isAiming) || isAimedAnim;
  const isMeleeAnim = params.anim === 'melee1h' || params.anim === 'melee2h';
  const isThrowAnim = params.anim === 'throw';
  const fIdx = params.frameIndex ?? 0;
  const tick = params.worldTick ?? 0;
  const cp = params.combatPose;
  const recoil = Math.min(1, Math.max(0, params.recoilProgress ?? 0));
  const recoilControl =
    params.slug === 'tank' || params.slug === 'soldier' || params.slug === 'sniper' ? 0.65 : 1.0;
  const recoilKick = recoil * (grip.recoilKickX ?? 2.4) * recoilControl;
  const recoilRot = recoil * (grip.recoilRotRad ?? -0.1) * recoilControl;
  const effRecoilKick = cp ? 0 : recoilKick;
  const effRecoilRot = cp ? cp.recoilRotRad + cp.dryFireShakeRot : recoilRot;
  const cpOffX = cp ? cp.recoilVecX + cp.dryFireShakeX + cp.continuousVibX : 0;
  const cpOffY = cp ? cp.recoilVecY + cp.continuousVibY : 0;
  const isWalkAim = isAimActive && (params.anim === 'walk' || params.anim === 'run');
  const breathe = isWalkAim
    ? Math.sin(tick * 0.08) * 0.18
    : params.anim === 'idle'
      ? Math.sin(tick * 0.08) * 0.5
      : Math.sin(tick * 0.34) * 1.0;

  const hipCellX = params.frame.hip ? params.frame.hip[0] : originX;
  const rawHipCellY = params.frame.hip ? params.frame.hip[1] : originY - 33.0;
  // Walk-and-Gun táctico: amortiguar el rebote vertical del paso en la cadera para mantener la mira estable
  const idleFramesForHip = getBotRigbyAnimFramesForSlug(params.slug, 'idle');
  const stanceHipCellY = idleFramesForHip[0]?.hip ? idleFramesForHip[0].hip[1] : rawHipCellY;
  const hipCellY = isWalkAim ? rawHipCellY * 0.35 + stanceHipCellY * 0.65 : rawHipCellY;
  const hipX = (hipCellX - originX) * scale;
  const hipY = feetLocalY + (hipCellY - originY) * scale;

  computeBotArticulatedUpperBodyInto(
    params.slug,
    params.anim,
    params.frame,
    fIdx,
    mount,
    clampedAim,
    isAimActive,
    isMeleeAnim,
    isThrowAnim,
    cp ? 0 : recoil,
    recoilControl,
    tick,
    _botUpperBodyScratch
  );

  const applyExpr = Boolean(ep) && !isAimActive;
  const exprTorso = applyExpr && ep ? ep.exprTorsoRad : 0;
  const exprHead = applyExpr && ep ? ep.exprHeadRad : 0;
  const extraTorso = (params.extraTorsoRad ?? 0) + exprTorso;
  const extraHead = (params.extraHeadRad ?? 0) + exprHead;
  const torsoRad = clampBotRad(
    _botUpperBodyScratch.torsoRad + (cp ? cp.torsoKickRad : 0) + extraTorso,
    -0.44,
    0.40
  );
  const headWorldRad = clampBotRad(
    _botUpperBodyScratch.headWorldRad + (cp ? cp.headNodRad : 0) + extraHead,
    -0.92,
    0.86
  );

  let neckX = hipX;
  let neckY = hipY - 32.0 * scale;
  const shRCellX = params.frame.shoulderR ? params.frame.shoulderR[0] : 70.0;
  const shRCellY = params.frame.shoulderR ? params.frame.shoulderR[1] : 54.0;
  const shLCellX = params.frame.shoulderL ? params.frame.shoulderL[0] : 84.0;
  const shLCellY = params.frame.shoulderL ? params.frame.shoulderL[1] : 55.0;
  let shoulderRX = (shRCellX - originX) * scale;
  let shoulderRY = feetLocalY + (shRCellY - originY) * scale;
  let shoulderLX = (shLCellX - originX) * scale;
  let shoulderLY = feetLocalY + (shLCellY - originY) * scale;

  if (hasArticulatedMeta && botMeta.headLocal && botMeta.shoulderRLocal && botMeta.shoulderLLocal) {
    const cosT = Math.cos(torsoRad);
    const sinT = Math.sin(torsoRad);
    const hlx = botMeta.headLocal[0] * scale;
    const hly = -botMeta.headLocal[1] * scale;
    neckX = hipX + hlx * cosT - hly * sinT;
    neckY = hipY + hlx * sinT + hly * cosT;

    const srx = botMeta.shoulderRLocal[0] * scale;
    const sry = -botMeta.shoulderRLocal[1] * scale;
    shoulderRX = hipX + srx * cosT - sry * sinT;
    shoulderRY = hipY + srx * sinT + sry * cosT;

    const slx = botMeta.shoulderLLocal[0] * scale;
    const sly = -botMeta.shoulderLLocal[1] * scale;
    shoulderLX = hipX + slx * cosT - sly * sinT;
    shoulderLY = hipY + slx * sinT + sly * cosT;
  }

  let handX = (params.frame.hand[0] - originX) * scale;
  let handY = feetLocalY + (params.frame.hand[1] - originY) * scale;
  let angleRad = (params.frame.angleDeg * Math.PI) / 180;
  let foregripX: number | null = null;
  let foregripY: number | null = null;
  let offHandRestX = shoulderLX + 3;
  let offHandRestY = shoulderLY + 14;

  if (useLiveIK) {
    const wideTorsoBonus = (botMeta.upperArmLen ?? 14.0) >= 14.5 ? 2.5 : 0;

    if (mount === 'bazooka') {
      angleRad = (isAimActive ? clampedAim : -0.06) + effRecoilRot;
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);
      const pivotX = shoulderRX + 5.5 + wideTorsoBonus;
      const pivotY = shoulderRY - 4.2 + breathe * 0.4;
      handX = pivotX + cosA * (5.5 - effRecoilKick) - sinA * 1.0 + cpOffX;
      handY = pivotY + sinA * (5.5 - effRecoilKick) + cosA * 1.0 + cpOffY;
    } else if (mount === 'heavy_hip') {
      angleRad = (isAimActive ? clampedAim * 0.85 : 0.12) + effRecoilRot;
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);
      const pivotX = shoulderRX + 5.5 + wideTorsoBonus;
      const pivotY = shoulderRY + 9.0 + breathe * 0.5;
      handX = pivotX + cosA * (6.0 - effRecoilKick) + cpOffX;
      handY = pivotY + sinA * (6.0 - effRecoilKick) + cpOffY;
      if (!cp && params.anim === 'heavy_hold' && params.frame.event === 'impact') {
        const vib = grip.chainsawVibration ?? 1.2;
        handX += Math.sin(tick * 2.3) * vib;
        handY += Math.cos(tick * 2.9) * vib;
      }
    } else if (mount === 'bow') {
      angleRad = (isAimActive ? clampedAim : -0.10) + (cp ? cp.recoilRotRad : 0);
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);
      const bowDist = isAimActive ? 16.0 : 12.5;
      const bowX = shoulderLX + cosA * bowDist + (cp ? cp.recoilVecX : 0);
      const bowY = shoulderLY + sinA * bowDist + breathe * 0.4 + (cp ? cp.recoilVecY : 0);
      const baseDrawPull = isAimActive
        ? 4.0 + computeBowChargeMetrics(params.bowChargeTicks ?? 16).drawPullbackPx * 0.55
        : 2.0;
      const drawPull = Math.max(0.5, baseDrawPull + (cp ? cp.bowReleasePullPx : 0));
      handX = bowX;
      handY = bowY;
      foregripX = bowX;
      foregripY = bowY;
      offHandRestX = bowX - cosA * drawPull;
      offHandRestY = bowY - sinA * drawPull;
    } else if (mount === 'rifle') {
      angleRad = (isAimActive ? clampedAim : 0.14) + effRecoilRot;
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);
      const aimUpFrac = isAimActive ? Math.max(0, -clampedAim) / 1.48 : 0;
      const pivotX = shoulderRX + (isAimActive ? 3.5 + aimUpFrac * 4.5 : 4.2) + wideTorsoBonus;
      const pivotY = shoulderRY + (isAimActive ? 1.8 - aimUpFrac * 1.8 : 5.6) + breathe * 0.4;
      const reach = (isAimActive ? 5.8 + aimUpFrac * 3.8 : 5.2) - effRecoilKick;
      handX = pivotX + cosA * reach + cpOffX;
      handY = pivotY + sinA * reach + cpOffY;
    } else if (mount === 'pistol') {
      angleRad = (isAimActive ? clampedAim : 0.24) + effRecoilRot;
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);
      const reach = (isAimActive ? 17.5 + wideTorsoBonus * 1.4 : 12.5 + wideTorsoBonus) - effRecoilKick;
      const dropY = isAimActive ? 0.5 : 6.5;
      handX = shoulderRX + cosA * reach + cpOffX;
      handY = shoulderRY + sinA * reach + dropY + breathe * 0.5 + cpOffY;
      if (isAimActive) {
        foregripX = handX - cosA * 1.5;
        foregripY = handY - sinA * 1.5 + 1.5;
      } else {
        offHandRestX = shoulderLX + 4;
        offHandRestY = shoulderLY + 13 + breathe;
      }
    } else if (mount === 'throwable') {
      if (isThrowAnim) {
        const a =
          cp && cp.throwActive
            ? cp.throwArcAngleRad
            : BOT_THROW_ARC[Math.min(BOT_THROW_ARC.length - 1, Math.max(0, fIdx))];
        angleRad = a;
        handX = shoulderRX + Math.cos(a) * 16.0;
        handY = shoulderRY + Math.sin(a) * 16.0;
      } else {
        angleRad = 0;
        handX = shoulderRX + 11.5;
        handY = shoulderRY + 9.0 + breathe;
      }
      offHandRestX = shoulderLX + 5 + (cp && cp.throwActive ? cp.offHandCounterweightX : 0);
      offHandRestY = shoulderLY + 11 + breathe + (cp && cp.throwActive ? cp.offHandCounterweightY : 0);
    } else {
      if (isMeleeAnim) {
        const curve = params.anim === 'melee2h' ? BOT_ARM_ARC_2H : BOT_ARM_ARC_1H;
        const armAng = curve[Math.min(curve.length - 1, Math.max(0, fIdx))];
        const reach = params.anim === 'melee2h' ? 14.5 : 17.0;
        handX = shoulderRX + Math.cos(armAng) * reach;
        handY = shoulderRY + Math.sin(armAng) * reach;
        angleRad = armAng + (mount === 'melee_1h' ? 0.18 : 0.10);
        offHandRestX = shoulderLX - 7;
        offHandRestY = shoulderLY + 10;
      } else {
        const rawIdle = typeof grip.idleAngle === 'number' ? grip.idleAngle : -0.45;
        angleRad = Math.max(-0.9, Math.min(0.42, rawIdle));
        handX = shoulderRX + (mount === 'melee_2h' ? 10.5 : 12.0);
        handY = shoulderRY + (mount === 'melee_2h' ? 7.5 : 9.0) + breathe;
        offHandRestX = shoulderLX + 5;
        offHandRestY = shoulderLY + 12 + breathe;
      }
    }

    // Gesto de desenfunde / enfunde (Subfase 3C): cancelado instantáneamente en combate/apuntado (muzzle <= 0.5 px)
    if (applyExpr && ep && ep.equipGestureMode !== 'none' && !isMeleeAnim && !isThrowAnim) {
      handX += ep.weaponDrawOffsetX;
      handY += ep.weaponDrawOffsetY;
      angleRad += ep.weaponDrawRotRad;
    }

    if (mount !== 'bow' && foregripX === null && grip.foregripX !== undefined && grip.foregripY !== undefined) {
      const fgLocalX = (grip.foregripX - grip.gripX) * drawW + (cp ? cp.foregripLocalDx : 0);
      const fgLocalY = (grip.foregripY - grip.gripY) * drawH + (cp ? cp.foregripLocalDy : 0);
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);
      foregripX = handX + fgLocalX * cosA - fgLocalY * sinA;
      foregripY = handY + fgLocalX * sinA + fgLocalY * cosA;
    }
  } else {
    if (grip.shoulderMountY) {
      handY += grip.shoulderMountY * botMeta.scale;
    }
    if (grip.waistMountY) {
      handY += grip.waistMountY * botMeta.scale;
    }
    if (!cp && params.anim === 'heavy_hold' && params.frame.event === 'impact') {
      const vib = grip.chainsawVibration ?? 1.2;
      handX += Math.sin(tick * 2.3) * vib;
      handY += Math.cos(tick * 2.9) * vib;
    }
    const baseAngleRad = (params.frame.angleDeg * Math.PI) / 180;
    angleRad = isAimActive ? baseAngleRad + clampedAim + effRecoilRot : baseAngleRad;
    if (isAimActive || mount === 'heavy_hip') {
      handX += cpOffX;
      handY += cpOffY;
    }
  }

  // Boca exacta del arma en espacio local (usada para proyectiles y fogonazos)
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);
  const mx = grip.muzzleX * wScale;
  const my = grip.muzzleY * wScale;
  const muzzleLocalX = handX + mx * cosA - my * sinA;
  const muzzleLocalY = handY + mx * sinA + my * cosA;

  out.showWeapon = showWeapon;
  out.useLiveIK = useLiveIK;
  out.useArticulatedUpperBody = hasArticulatedMeta;
  out.drawWeaponOverNearArm = mount === 'pistol' || mount === 'throwable';
  out.hipX = hipX;
  out.hipY = hipY;
  out.neckX = neckX;
  out.neckY = neckY;
  out.torsoRad = torsoRad;
  out.headWorldRad = headWorldRad;
  out.shoulderRX = shoulderRX;
  out.shoulderRY = shoulderRY;
  out.shoulderLX = shoulderLX;
  out.shoulderLY = shoulderLY;
  out.handX = handX;
  out.handY = handY;
  out.foregripX = foregripX;
  out.foregripY = foregripY;
  out.offHandRestX = offHandRestX;
  out.offHandRestY = offHandRestY;
  out.angleRad = angleRad;
  out.drawW = drawW;
  out.drawH = drawH;
  out.offsetX = offsetX;
  out.offsetY = offsetY;
  out.drawFistOverlay = showWeapon && !grip.shoulderMountY;
  out.fistSize = Math.round(6 * botMeta.scale);
  out.handColor = botMeta.handColor;
  out.muzzleLocalX = muzzleLocalX;
  out.muzzleLocalY = muzzleLocalY;
  return out;
}

/**
 * Calcula la transformación exacta de `weapon_socket` (y Live 2-Bone IK cuando el bot tiene malla orgánica)
 * en coordenadas locales del luchador (ya dentro del contexto traducido a `(p.x, p.y)` y espejado por `scale(facing, 1)`).
 */
export function computeBotRigbyWeaponTransform(
  params: ComputeBotRigbyWeaponTransformParams
): BotRigbyWeaponTransform {
  return computeBotRigbyWeaponTransformInto(params, {
    showWeapon: false,
    useLiveIK: false,
    useArticulatedUpperBody: false,
    drawWeaponOverNearArm: false,
    hipX: 0,
    hipY: 0,
    neckX: 0,
    neckY: 0,
    torsoRad: 0,
    headWorldRad: 0,
    shoulderRX: 0,
    shoulderRY: 0,
    shoulderLX: 0,
    shoulderLY: 0,
    handX: 0,
    handY: 0,
    foregripX: null,
    foregripY: null,
    offHandRestX: 0,
    offHandRestY: 0,
    angleRad: 0,
    drawW: 0,
    drawH: 0,
    offsetX: 0,
    offsetY: 0,
    drawFistOverlay: false,
    fistSize: 6,
    handColor: '#d9a47a',
    muzzleLocalX: 0,
    muzzleLocalY: 0,
  });
}

export interface SampleBotRigbyWeaponTipParams extends ComputeBotRigbyWeaponTransformParams {
  worldX: number;
  worldY: number;
  facingRight: boolean;
  rootPose?: RootPoseTransform | null;
}

/**
 * Muestra la punta exacta del arma del bot en espacio de mundo con CERO asignaciones.
 * Garantiza delta ≤ 0.5 px respecto a computeBotRigbyWeaponTransform + rootPose.
 */
export function sampleBotRigbyWeaponTipInto(
  params: SampleBotRigbyWeaponTipParams,
  out: { x: number; y: number }
): boolean {
  computeBotRigbyWeaponTransformInto(params, _botTipTransformScratch);
  if (!_botTipTransformScratch.showWeapon) {
    return false;
  }
  applyRootPoseToPointInto(
    _botTipTransformScratch.muzzleLocalX,
    _botTipTransformScratch.muzzleLocalY,
    params.rootPose,
    _botTipPointScratch
  );
  const dir = params.facingRight ? 1 : -1;
  out.x = params.worldX + dir * _botTipPointScratch.x;
  out.y = params.worldY + _botTipPointScratch.y;
  return true;
}

function drawBotPaintedIKArm(
  ctx: CanvasRenderingContext2D,
  uaImg: HTMLImageElement,
  faImg: HTMLImageElement,
  shoulderX: number,
  shoulderY: number,
  targetX: number,
  targetY: number,
  scale: number,
  upperLenUnits: number,
  foreLenUnits: number,
  bendDir: 1 | -1 = 1,
  uaPivot: [number, number] = [10, 12],
  faPivot: [number, number] = [9, 12]
): void {
  const upperLen = upperLenUnits * scale;
  const foreLen = foreLenUnits * scale;
  const ik = solveTwoBoneArmIK(shoulderX, shoulderY, targetX, targetY, upperLen, foreLen, bendDir);
  const segScale = scale * 0.5;

  const prevMatrix = ctx.getTransform();

  const uaAng = Math.atan2(ik.elbowY - ik.shoulderY, ik.elbowX - ik.shoulderX);
  ctx.translate(ik.shoulderX, ik.shoulderY);
  ctx.rotate(uaAng);
  ctx.drawImage(
    uaImg,
    -uaPivot[0] * segScale,
    -uaPivot[1] * segScale,
    uaImg.width * segScale,
    uaImg.height * segScale
  );
  ctx.setTransform(prevMatrix);

  const faAng = Math.atan2(ik.handY - ik.elbowY, ik.handX - ik.elbowX);
  ctx.translate(ik.elbowX, ik.elbowY);
  ctx.rotate(faAng);
  ctx.drawImage(
    faImg,
    -faPivot[0] * segScale,
    -faPivot[1] * segScale,
    faImg.width * segScale,
    faImg.height * segScale
  );
  ctx.setTransform(prevMatrix);
}

/**
 * Calcula las coordenadas mundiales exactas de la boca del cañón / mano de lanzamiento
 * de un bot Rigby2D para alinear balas, llamas, fogonazos y granadas con el sprite.
 */
export function computeBotRigbyMuzzleWorld(params: {
  slug: BotSpriteSlug;
  bot: Pick<PlayerState, 'x' | 'y' | 'facingRight' | 'aimFacingRight' | 'aimAngle' | 'isAiming' | 'fsm' | 'equippedWeapon' | 'rigbyActionAnim' | 'rigbyActionElapsed' | 'rigbyAnim' | 'rigbyAnimTime'> &
    Partial<Pick<PlayerState, 'hasLockedAim' | 'lockedAimAngle' | 'lockedAimFacingRight' | 'isAlive' | 'isGrappling' | 'locomotionPhase' | 'bowChargeTicks'>>;
  anim?: BotRigbyAnimName;
  weaponType?: WeaponType;
  worldTick?: number;
  rootPose?: RootPoseTransform;
  livePose?: LiveFighterPose;
  combatPose?: FighterCombatPose;
  expressionPose?: FighterExpressionPose;
}): { x: number; y: number; handWorldX: number; handWorldY: number } {
  const anim = params.anim ?? params.bot.rigbyActionAnim ?? params.bot.rigbyAnim ?? 'shoot2h';
  const weaponType = params.weaponType ?? params.bot.equippedWeapon;
  const isLockedVisual =
    Boolean(params.bot.hasLockedAim) &&
    params.bot.isAlive !== false &&
    !params.bot.isGrappling &&
    params.bot.fsm !== PlayerFSMState.Dead &&
    params.bot.fsm !== PlayerFSMState.KnockedDown &&
    params.bot.fsm !== PlayerFSMState.GetUp &&
    params.bot.fsm !== PlayerFSMState.Hitstun &&
    params.bot.fsm !== PlayerFSMState.Roll &&
    isBotRigbyAimableWeapon(weaponType);
  const effectiveIsAiming = Boolean(params.bot.isAiming) || isLockedVisual;
  const effectiveAimAngle = Boolean(params.bot.isAiming)
    ? (params.bot.aimAngle ?? params.bot.lockedAimAngle ?? 0)
    : isLockedVisual
      ? (params.bot.lockedAimAngle ?? params.bot.aimAngle ?? 0)
      : (params.bot.aimAngle ?? 0);

  const isStaticAimHold =
    effectiveIsAiming &&
    params.bot.rigbyActionAnim !== anim &&
    (anim === 'shoot1h' || anim === 'shoot2h' || anim === 'heavy_hold');
  const elapsed = isStaticAimHold
    ? 0
    : params.bot.rigbyActionAnim
    ? (params.bot.rigbyActionElapsed ?? 0)
    : (params.bot.rigbyAnimTime ?? 0);
  const frames = getBotRigbyAnimFramesForSlug(params.slug, anim);
  const frameIdx = selectBotRigbyFrameIndex(anim, elapsed, {
    slug: params.slug,
    locomotionPhase: params.bot.locomotionPhase,
    worldTick: params.worldTick,
  });
  const frame = frames[frameIdx];

  const transform = computeBotRigbyWeaponTransform({
    slug: params.slug,
    anim,
    frame,
    frameIndex: frameIdx,
    weaponType,
    fsm: params.bot.fsm,
    aimAngle: effectiveAimAngle,
    isAiming: effectiveIsAiming,
    bowChargeTicks: params.bot.bowChargeTicks,
    worldTick: params.worldTick ?? 0,
    combatPose: params.combatPose,
    expressionPose: params.expressionPose,
    extraTorsoRad: params.livePose?.extraTorsoRad ?? 0,
    extraHeadRad: params.livePose?.extraHeadRad ?? 0,
  });

  const facingRight = Boolean(params.bot.isAiming)
    ? (params.bot.aimFacingRight ?? params.bot.lockedAimFacingRight ?? params.bot.facingRight)
    : isLockedVisual
      ? (params.bot.lockedAimFacingRight ?? params.bot.aimFacingRight ?? params.bot.facingRight)
      : (params.bot.aimFacingRight ?? params.bot.facingRight);
  const dir = facingRight ? 1 : -1;

  const effRootPose = params.livePose?.rootPose ?? params.rootPose;
  const muzzleLocal = applyRootPoseToPoint(transform.muzzleLocalX, transform.muzzleLocalY, effRootPose);
  const handLocal = applyRootPoseToPoint(transform.handX, transform.handY, effRootPose);

  return {
    x: params.bot.x + dir * muzzleLocal.x,
    y: params.bot.y + muzzleLocal.y,
    handWorldX: params.bot.x + dir * handLocal.x,
    handWorldY: params.bot.y + handLocal.y,
  };
}

export interface RenderBotRigbyParams {
  ctx: CanvasRenderingContext2D;
  slug: BotSpriteSlug;
  bot: PlayerState;
  weaponImages: Partial<Record<WeaponType, HTMLImageElement>>;
  worldTick: number;
  isRolling: boolean;
  rollProgress: number;
  isHolstered?: boolean;
  overrideWeaponType?: WeaponType;
  rootPose?: RootPoseTransform;
  livePose?: LiveFighterPose;
  combatPose?: FighterCombatPose;
  expressionPose?: FighterExpressionPose;
  reduceImpactFlashes?: boolean;
}

/**
 * Renderiza el frame Rigby2D del bot alineado a sus pies (`origin: [74, 112]`)
 * + el arma real en `weapon_socket` + el puño pixel-art cerrado encima del mango.
 * Retorna true si el atlas ya estaba cargado y se dibujó; false mientras carga.
 */
export function renderBotRigby(params: RenderBotRigbyParams): boolean {
  const {
    ctx,
    slug,
    bot,
    weaponImages,
    worldTick,
    isRolling,
    rollProgress,
    isHolstered,
    rootPose,
    livePose,
    combatPose,
    expressionPose,
    reduceImpactFlashes,
  } = params;
  const sheetImg = getBotRigbySheetImage(slug);
  if (!sheetImg || !sheetImg.complete || sheetImg.naturalWidth <= 0) {
    return false;
  }

  const botMeta = BOT_RIGBY_META.bots[slug];
  if (!botMeta) return false;

  const anim: BotRigbyAnimName = isRolling
    ? 'roll'
    : resolveBotRigbyAnim(bot, bot.equippedWeapon);
  const frames = getBotRigbyAnimFramesForSlug(slug, anim);
  const effAim = resolveEffectiveAimState(bot);
  const isStaticAimHold =
    effAim.isAimVisualActive &&
    bot.rigbyActionAnim !== anim &&
    (anim === 'shoot1h' || anim === 'shoot2h' || anim === 'heavy_hold');
  const elapsedSec = isStaticAimHold
    ? 0
    : bot.rigbyActionAnim === anim
    ? (bot.rigbyActionElapsed ?? 0)
    : (bot.rigbyAnimTime ?? 0);

  let frameIdx = selectBotRigbyFrameIndex(anim, elapsedSec, {
    rollProgress,
    velocityY: bot.velocityY,
    slug,
    locomotionPhase: bot.locomotionPhase,
    worldTick,
  });
  if (anim === 'roll' && livePose?.rollState.active) {
    frameIdx = Math.min(frames.length - 1, Math.max(0, livePose.rollState.frameIndex));
  }
  const frame = frames[frameIdx];

  const scale = BOT_RIGBY_BASE_SCALE * botMeta.scale;
  const originX = BOT_RIGBY_META.origin[0];
  const originY = BOT_RIGBY_META.origin[1];
  const feetLocalY = getBotRigbyFeetLocalY(bot.fsm);

  const [sx, sy, sw, sh] = frame.rect;
  const destX = -originX * scale;
  const destY = feetLocalY - originY * scale;
  const destW = sw * scale;
  const destH = sh * scale;

  const displayWeapon =
    params.overrideWeaponType ??
    (anim === 'throw' && bot.rigbyThrowWeaponType ? bot.rigbyThrowWeaponType : bot.equippedWeapon);
  const weaponImg = displayWeapon !== WeaponType.Fists ? (weaponImages[displayWeapon] ?? null) : null;

  const recoilProgress =
    bot.visualRecoilMaxTicks && bot.visualRecoilTicks
      ? Math.min(1, Math.max(0, bot.visualRecoilTicks / bot.visualRecoilMaxTicks))
      : 0;

  const extraTorsoRad = livePose ? livePose.extraTorsoRad : 0;
  const extraHeadRad = livePose ? livePose.extraHeadRad : 0;
  const wt =
    displayWeapon !== WeaponType.Fists
      ? computeBotRigbyWeaponTransform({
          slug,
          anim,
          frame,
          frameIndex: frameIdx,
          weaponType: displayWeapon,
          fsm: bot.fsm,
          aimAngle: effAim.isAimVisualActive ? effAim.aimAngle : (bot.aimAngle ?? 0),
          isAiming: effAim.isAimVisualActive,
          recoilProgress,
          bowChargeTicks: bot.bowChargeTicks,
          worldTick,
          isHolstered,
          combatPose,
          expressionPose,
          extraTorsoRad,
          extraHeadRad,
        })
      : null;

  const armlessImg = loadBotCachedImage(botMeta.armlessSheetUrl);
  const legsImg = loadBotCachedImage(botMeta.legsSheetUrl);
  const torsoImg = loadBotCachedImage(botMeta.torsoUrl);
  const headImg = loadBotCachedImage(botMeta.headUrl);
  const uaRImg = loadBotCachedImage(botMeta.upperArmRUrl);
  const uaLImg = loadBotCachedImage(botMeta.upperArmLUrl);
  const faRImg = loadBotCachedImage(botMeta.forearmRUrl);
  const faLImg = loadBotCachedImage(botMeta.forearmLUrl);

  const hasAllArticulatedParts = Boolean(
    botMeta.torsoBox &&
      botMeta.headBox &&
      botMeta.headLocal &&
      botMeta.shoulderRLocal &&
      botMeta.shoulderLLocal &&
      frame.hip &&
      isBotImgReady(legsImg) &&
      isBotImgReady(torsoImg) &&
      isBotImgReady(headImg) &&
      isBotImgReady(uaRImg) &&
      isBotImgReady(uaLImg) &&
      isBotImgReady(faRImg) &&
      isBotImgReady(faLImg)
  );

  // Subfase 3C: Pose expresiva de victoria / derrota por arquetipo de bot (0 allocs)
  const isEndPoseArticulated = Boolean(
    hasAllArticulatedParts &&
      expressionPose &&
      expressionPose.poseMode !== 'normal' &&
      expressionPose.overrideNearHand &&
      expressionPose.overrideFarHand &&
      !effAim.isAimVisualActive &&
      anim !== 'roll' &&
      bot.fsm !== PlayerFSMState.KnockedDown &&
      bot.fsm !== PlayerFSMState.GetUp
  );

  const canRenderLiveIK = Boolean(
    !isEndPoseArticulated &&
      wt &&
      wt.showWeapon &&
      wt.useLiveIK &&
      isBotImgReady(armlessImg) &&
      isBotImgReady(uaRImg) &&
      isBotImgReady(uaLImg) &&
      isBotImgReady(faRImg) &&
      isBotImgReady(faLImg)
  );

  const canRenderArticulated = Boolean(
    (canRenderLiveIK &&
      wt &&
      wt.useArticulatedUpperBody &&
      botMeta.torsoBox &&
      botMeta.headBox &&
      isBotImgReady(legsImg) &&
      isBotImgReady(torsoImg) &&
      isBotImgReady(headImg)) ||
      isEndPoseArticulated
  );

  let artHipX = wt ? wt.hipX : 0;
  let artHipY = wt ? wt.hipY : 0;
  let artTorsoRad = wt ? wt.torsoRad : 0;
  let artHeadWorldRad = wt ? wt.headWorldRad : 0;
  let artNeckX = wt ? wt.neckX : 0;
  let artNeckY = wt ? wt.neckY : 0;
  let artShoulderRX = wt ? wt.shoulderRX : 0;
  let artShoulderRY = wt ? wt.shoulderRY : 0;
  let artShoulderLX = wt ? wt.shoulderLX : 0;
  let artShoulderLY = wt ? wt.shoulderLY : 0;
  let endNearRelX = 10;
  let endNearRelY = 8;
  let endFarRelX = -5;
  let endFarRelY = 10;

  if (isEndPoseArticulated && expressionPose && botMeta.headLocal && botMeta.shoulderRLocal && botMeta.shoulderLLocal) {
    const hipCellX = frame.hip ? frame.hip[0] : originX;
    const hipCellY = frame.hip ? frame.hip[1] : originY - 33.0;
    artHipX = (hipCellX - originX) * scale;
    artHipY = feetLocalY + (hipCellY - originY) * scale;

    const baseTorsoRad = ((frame.baseTorsoDeg ?? 0) * Math.PI) / 180;
    const baseHeadRelRad = ((frame.baseHeadDeg ?? 0) * Math.PI) / 180;
    artTorsoRad = clampBotRad(baseTorsoRad + extraTorsoRad + expressionPose.exprTorsoRad, -0.44, 0.40);
    artHeadWorldRad = clampBotRad(artTorsoRad + baseHeadRelRad + extraHeadRad + expressionPose.exprHeadRad, -0.92, 0.86);

    const cosT = Math.cos(artTorsoRad);
    const sinT = Math.sin(artTorsoRad);
    const hlx = botMeta.headLocal[0] * scale;
    const hly = -botMeta.headLocal[1] * scale;
    artNeckX = artHipX + hlx * cosT - hly * sinT;
    artNeckY = artHipY + hlx * sinT + hly * cosT;

    const srx = botMeta.shoulderRLocal[0] * scale;
    const sry = -botMeta.shoulderRLocal[1] * scale;
    artShoulderRX = artHipX + srx * cosT - sry * sinT;
    artShoulderRY = artHipY + srx * sinT + sry * cosT;

    const slx = botMeta.shoulderLLocal[0] * scale;
    const sly = -botMeta.shoulderLLocal[1] * scale;
    artShoulderLX = artHipX + slx * cosT - sly * sinT;
    artShoulderLY = artHipY + slx * sinT + sly * cosT;

    endNearRelX = expressionPose.nearHandRelX;
    endNearRelY = expressionPose.nearHandRelY;
    endFarRelX = expressionPose.farHandRelX;
    endFarRelY = expressionPose.farHandRelY;
  }

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  ctx.save();
  const effectiveRootPose = livePose?.rootPose ?? rootPose;
  applyRootPoseToCanvas(ctx, effectiveRootPose);

  // Transformaciones de postura física para derribo / levantarse / agachado / roll
  let isRollSpinning = false;
  if (bot.fsm === PlayerFSMState.KnockedDown) {
    ctx.translate(0, feetLocalY - 12);
    ctx.rotate(-Math.PI / 2);
    ctx.translate(0, -(feetLocalY - 12));
  } else if (bot.fsm === PlayerFSMState.GetUp) {
    const remaining = Math.max(0, bot.getUpTicks);
    const progress = Math.min(1, Math.max(0, 1 - remaining / 16));
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const eased = 1 + c3 * Math.pow(progress - 1, 3) + c1 * Math.pow(progress - 1, 2);
    const angle = (-Math.PI / 2) * (1 - eased);
    const pushArcY = -Math.sin(progress * Math.PI) * 3.5;
    const settle = progress > 0.72 ? Math.sin(((progress - 0.72) / 0.28) * Math.PI) * 0.06 : 0;
    ctx.translate(0, feetLocalY - 12 + pushArcY);
    ctx.rotate(angle);
    if (settle > 0.001) {
      ctx.scale(1 + settle, 1 - settle);
    }
    ctx.translate(0, -(feetLocalY - 12));
  } else if (anim === 'roll') {
    const rs = livePose?.rollState;
    const prog = Math.min(1, Math.max(0, rollProgress));
    if (rs && rs.active) {
      if (rs.angleRad > 0.001) {
        isRollSpinning = true;
        const spinT = Math.min(1, Math.max(0, (prog - 0.14) / 0.64));
        const ballEnv = Math.sin(spinT * Math.PI);
        const pivotX = 12 * scale;
        const pivotY = feetLocalY - 23 * scale;
        ctx.translate(pivotX, pivotY - rs.liftY);
        ctx.rotate(rs.angleRad);
        ctx.scale(1 - 0.10 * ballEnv, 1 - 0.04 * ballEnv);
        ctx.translate(-pivotX, -pivotY);
      }
    } else if (prog >= 0.14 && prog <= 0.78) {
      isRollSpinning = true;
      const spinT = (prog - 0.14) / 0.64;
      const rollAngle = spinT * Math.PI * 2;
      const ballEnv = Math.sin(spinT * Math.PI);
      const pivotX = 12 * scale;
      const pivotY = feetLocalY - 23 * scale;
      const halfW = 33 * scale * (1 - 0.10 * ballEnv);
      const halfH = 19 * scale;
      const reachDown = Math.hypot(halfW * Math.sin(rollAngle), halfH * Math.cos(rollAngle));
      const liftY = Math.max(0, reachDown - 22 * scale);

      ctx.translate(pivotX, pivotY - liftY);
      ctx.rotate(rollAngle);
      ctx.scale(1 - 0.10 * ballEnv, 1 - 0.04 * ballEnv);
      ctx.translate(-pivotX, -pivotY);
    }
  } else if (bot.fsm === PlayerFSMState.Crouch) {
    ctx.translate(0, feetLocalY);
    ctx.scale(1.04, 0.84);
    ctx.translate(0, -feetLocalY);
  }

  const bodySheet = canRenderLiveIK && armlessImg ? armlessImg : sheetImg;

  // 0. Estela translúcida de 2 copias durante el giro activo del Roll (0 shadowBlur, 0 allocs)
  if (isRollSpinning) {
    const flashScale = reduceImpactFlashes ? 0.4 : 1.0;
    ctx.save();
    ctx.globalAlpha = 0.22 * flashScale;
    ctx.drawImage(bodySheet, sx, sy, sw, sh, destX - 7, destY, destW, destH);
    ctx.globalAlpha = 0.12 * flashScale;
    ctx.drawImage(bodySheet, sx, sy, sw, sh, destX - 14, destY, destW, destH);
    ctx.restore();
  }

  // 1A. CAPA TRASERA (Live 2-Bone IK): Brazo lejano sosteniendo foregrip O pose victoria/derrota
  if (isEndPoseArticulated && uaLImg && faLImg) {
    const bendDirL: 1 | -1 = endFarRelX < -2 && endFarRelY < -2 ? -1 : 1;
    drawBotPaintedIKArm(
      ctx,
      uaLImg,
      faLImg,
      artShoulderLX,
      artShoulderLY,
      artShoulderLX + endFarRelX,
      artShoulderLY + endFarRelY,
      scale,
      botMeta.upperArmLen ?? 14.0,
      botMeta.forearmLen ?? 14.0,
      bendDirL,
      botMeta.uaPivot,
      botMeta.faPivot
    );
  } else if (canRenderLiveIK && wt && uaLImg && faLImg) {
    const targetLX = wt.foregripX !== null ? wt.foregripX : wt.offHandRestX;
    const targetLY = wt.foregripY !== null ? wt.foregripY : wt.offHandRestY;
    drawBotPaintedIKArm(
      ctx,
      uaLImg,
      faLImg,
      wt.shoulderLX,
      wt.shoulderLY,
      targetLX,
      targetLY,
      scale,
      botMeta.upperArmLen ?? 14.0,
      botMeta.forearmLen ?? 14.0,
      1,
      botMeta.uaPivot,
      botMeta.faPivot
    );
  }

  // 1B. Cuerpo Rigby2D: Articulado en vivo con solape de 2 cortes en cintura (0 KB extra, 0 doble cinturón)
  if (canRenderArticulated && legsImg && torsoImg && headImg && botMeta.torsoBox && botMeta.headBox) {
    const [tox, toy, tw, th] = botMeta.torsoBox;
    const [hox, hoy, hw, hh] = botMeta.headBox;
    const torsoW = torsoImg.naturalWidth || torsoImg.width;
    const torsoH = torsoImg.naturalHeight || torsoImg.height;

    // 1. Piernas alineadas (0 px vs hoja completa) y pelvis sellada
    ctx.drawImage(legsImg, sx, sy, sw, sh, destX, destY, destW, destH);

    // 2. Faja / Cinturón (tercio inferior de torsoImg rotando al 42 %) + Torso superior (0..72 % al 100 %)
    if (torsoW > 0 && torsoH > 0) {
      const cutLow = 0.66;
      const cutHigh = 0.72;
      const srcLowY = Math.round(torsoH * cutLow);
      const srcLowH = torsoH - srcLowY;
      const beltW = tw * 1.04 * scale;
      const beltH = th * (1 - cutLow) * scale;
      const beltX = (tox - tw * 0.02) * scale;
      const beltY = (toy + th * cutLow + 0.8) * scale;

      ctx.save();
      ctx.translate(artHipX, artHipY);
      ctx.rotate(artTorsoRad * 0.42);
      ctx.drawImage(torsoImg, 0, srcLowY, torsoW, srcLowH, beltX, beltY, beltW, beltH);
      ctx.restore();

      const srcUpH = Math.round(torsoH * cutHigh);
      ctx.save();
      ctx.translate(artHipX, artHipY);
      ctx.rotate(artTorsoRad);
      ctx.drawImage(torsoImg, 0, 0, torsoW, srcUpH, tox * scale, toy * scale, tw * scale, th * cutHigh * scale);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(artHipX, artHipY);
      ctx.rotate(artTorsoRad);
      ctx.drawImage(torsoImg, tox * scale, toy * scale, tw * scale, th * scale);
      ctx.restore();
    }

    // 3. Cabeza articulada desde neckX/Y (en cadena única con artTorsoRad)
    ctx.save();
    ctx.translate(artNeckX, artNeckY);
    ctx.rotate(artHeadWorldRad);
    ctx.drawImage(headImg, hox * scale, hoy * scale, hw * scale, hh * scale);
    ctx.restore();
  } else {
    ctx.drawImage(bodySheet, sx, sy, sw, sh, destX, destY, destW, destH);
  }

  // 1B-2. CAPA DELANTERA (Subfase 3C): Brazo delantero 2-Bone IK en pose victoria/derrota del bot
  if (isEndPoseArticulated && uaRImg && faRImg) {
    const bendDirR: 1 | -1 = endNearRelX < -2 && endNearRelY < -2 ? -1 : 1;
    drawBotPaintedIKArm(
      ctx,
      uaRImg,
      faRImg,
      artShoulderRX,
      artShoulderRY,
      artShoulderRX + endNearRelX,
      artShoulderRY + endNearRelY,
      scale,
      botMeta.upperArmLen ?? 14.0,
      botMeta.forearmLen ?? 14.0,
      bendDirR,
      botMeta.uaPivot,
      botMeta.faPivot
    );
  }

  // 2. Arma real + brazo delantero 2-Bone IK + puntero táctico unificado
  if (!isEndPoseArticulated && wt && wt.showWeapon && isWeaponSpriteDrawable(displayWeapon, weaponImg)) {
    const drawEquippedWeapon = () => {
      ctx.save();
      ctx.translate(wt.handX, wt.handY);
      ctx.rotate(wt.angleRad);
      drawWeaponSprite(ctx, displayWeapon, weaponImg, wt.offsetX, wt.offsetY, wt.drawW, wt.drawH);
      ctx.restore();
    };

    if (!wt.drawWeaponOverNearArm) {
      drawEquippedWeapon();
    }

    // 3. CAPA DELANTERA (Live 2-Bone IK): Brazo delantero real empuñando gatillo / mango / cuerda
    if (canRenderLiveIK && uaRImg && faRImg) {
      const isBow = displayWeapon === WeaponType.Bow;
      const targetRX = isBow ? wt.offHandRestX : wt.handX;
      const targetRY = isBow ? wt.offHandRestY : wt.handY;
      drawBotPaintedIKArm(
        ctx,
        uaRImg,
        faRImg,
        wt.shoulderRX,
        wt.shoulderRY,
        targetRX,
        targetRY,
        scale,
        botMeta.upperArmLen ?? 14.0,
        botMeta.forearmLen ?? 14.0,
        1,
        botMeta.uaPivot,
        botMeta.faPivot
      );
    } else if (wt.drawFistOverlay) {
      const fistSize = wt.fistSize;
      const fx = Math.round(wt.handX - fistSize / 2);
      const fy = Math.round(wt.handY - fistSize / 2);
      ctx.fillStyle = '#000000';
      ctx.fillRect(fx - 1, fy - 1, fistSize + 2, fistSize + 2);
      ctx.fillStyle = wt.handColor;
      ctx.fillRect(fx, fy, fistSize, fistSize);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(fx + 1, fy + 1, Math.max(2, fistSize - 2), 1);
    }

    if (wt.drawWeaponOverNearArm) {
      drawEquippedWeapon();
    }

    // 4. Puntero táctico unificado (bolita amarilla / cian en Láser / roja en Sniper-Bengala)
    if (effAim.isAimVisualActive && isBotRigbyAimableWeapon(displayWeapon)) {
      renderAimPointer(
        ctx,
        displayWeapon,
        wt.muzzleLocalX,
        wt.muzzleLocalY,
        effAim.aimAngle
      );
    }
  }

  ctx.restore();
  ctx.imageSmoothingEnabled = prevSmooth;
  return true;
}

/**
 * Dibuja al bot Rigby2D derribado / KO usando su propio atlas Rigby2D (frame 0 de idle).
 */
export function renderDeadBotRigby(
  ctx: CanvasRenderingContext2D,
  slug: BotSpriteSlug,
  facingRight = true,
  deathFallProgress = 1,
  deathPose?: ArticulatedDeathPose | null,
  reduceImpactFlashes = false
): boolean {
  const botMeta = BOT_RIGBY_META.bots[slug];
  if (!botMeta) return false;

  const scale = BOT_RIGBY_BASE_SCALE * botMeta.scale;
  const originX = BOT_RIGBY_META.origin[0];
  const originY = BOT_RIGBY_META.origin[1];
  const dir = facingRight ? 1 : -1;

  // Subfase 3D: Render articulado de 5 segmentos (F1 -> F6) aislado para los 15 bots canónicos
  if (deathPose && deathPose.active) {
    const legsImg = loadBotCachedImage(botMeta.legsSheetUrl);
    const torsoImg = loadBotCachedImage(botMeta.torsoUrl);
    const headImg = loadBotCachedImage(botMeta.headUrl);
    const uaRImg = loadBotCachedImage(botMeta.upperArmRUrl);
    const uaLImg = loadBotCachedImage(botMeta.upperArmLUrl);
    const faRImg = loadBotCachedImage(botMeta.forearmRUrl);
    const faLImg = loadBotCachedImage(botMeta.forearmLUrl);

    if (
      botMeta.torsoBox &&
      botMeta.headBox &&
      botMeta.headLocal &&
      botMeta.shoulderRLocal &&
      botMeta.shoulderLLocal &&
      isBotImgReady(legsImg) &&
      isBotImgReady(torsoImg) &&
      isBotImgReady(headImg) &&
      isBotImgReady(uaRImg) &&
      isBotImgReady(uaLImg) &&
      isBotImgReady(faRImg) &&
      isBotImgReady(faLImg)
    ) {
      const idleFrames = getBotRigbyAnimFramesForSlug(slug, 'idle');
      const walkFrames = getBotRigbyAnimFramesForSlug(slug, 'walk');
      let legsFrame = idleFrames[0];
      if (deathPose.legsFrameKind === 'buckle' && walkFrames.length > 1) {
        legsFrame = walkFrames[1];
      } else if (deathPose.legsFrameKind === 'closed' && walkFrames.length > 0) {
        const closedIdx = getClosedLegsWalkFrameIndex(slug);
        legsFrame = walkFrames[closedIdx < walkFrames.length ? closedIdx : walkFrames.length - 1];
      }

      const [lsx, lsy, lsw, lsh] = legsFrame.rect;
      const hipCellX = legsFrame.hip ? legsFrame.hip[0] : originX;
      const hipCellY = legsFrame.hip ? legsFrame.hip[1] : originY - 33.0;
      const hipX = (hipCellX - originX) * scale;
      const hipY = (hipCellY - originY) * scale;

      const torsoRad = deathPose.torsoRelRad;
      const headWorldRad = torsoRad + deathPose.headRelRad;
      const cosT = Math.cos(torsoRad);
      const sinT = Math.sin(torsoRad);

      const hlx = botMeta.headLocal[0] * scale;
      const hly = -botMeta.headLocal[1] * scale;
      const neckX = hipX + hlx * cosT - hly * sinT;
      const neckY = hipY + hlx * sinT + hly * cosT;

      const srx = botMeta.shoulderRLocal[0] * scale;
      const sry = -botMeta.shoulderRLocal[1] * scale;
      const shoulderRX = hipX + srx * cosT - sry * sinT;
      const shoulderRY = hipY + srx * sinT + sry * cosT;

      const slx = botMeta.shoulderLLocal[0] * scale;
      const sly = -botMeta.shoulderLLocal[1] * scale;
      const shoulderLX = hipX + slx * cosT - sly * sinT;
      const shoulderLY = hipY + slx * sinT + sly * cosT;

      const p = deathPose.fallProgress;
      const lieThicknessY = 8.5 * p;
      const fallRot = deathPose.fallDir * deathPose.legAngleRad;
      const [tox, toy, tw, th] = botMeta.torsoBox;
      const [hox, hoy, hw, hh] = botMeta.headBox;
      const torsoW = torsoImg.naturalWidth || torsoImg.width;
      const torsoH = torsoImg.naturalHeight || torsoImg.height;

      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;

      ctx.save();
      // 1. Sombra de contacto progresiva bajo el cuerpo cayendo
      ctx.fillStyle = 'rgba(6, 8, 12, 0.48)';
      ctx.beginPath();
      ctx.ellipse(
        deathPose.fallDir * 16 * p * scale,
        -1,
        (17 + 19 * p) * scale,
        4,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // 2. Charco de sangre pixel-art progresivo (25% -> 100%) bajo la cabeza al impactar F4..F6
      if (deathPose.bloodPoolProgress > 0.02) {
        const bp = deathPose.bloodPoolProgress > 1 ? 1 : deathPose.bloodPoolProgress;
        const poolScale = 0.25 + 0.75 * bp;
        const bx = Math.round(deathPose.fallDir * 44 * scale);
        const wOuter = Math.max(6, Math.round(24 * poolScale));
        const wMid = Math.max(4, Math.round(18 * poolScale));
        const wHi = Math.max(2, Math.round(8 * poolScale));
        ctx.fillStyle = '#450a0a';
        ctx.fillRect(bx - (wOuter >> 1), -2, wOuter, 3);
        ctx.fillRect(bx - Math.round(wOuter * 0.38), -4, Math.max(4, Math.round(wOuter * 0.74)), 2);
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(bx - (wMid >> 1), -2, wMid, 2);
        ctx.fillRect(bx - Math.round(wMid * 0.34), -3, Math.max(3, Math.round(wMid * 0.68)), 2);
        ctx.fillStyle = reduceImpactFlashes ? '#991b1b' : '#b91c1c';
        ctx.fillRect(bx - (wHi >> 1), -2, wHi, 1);
      }

      // 3. Cadena articulada de 5 segmentos pivotada en los pies
      ctx.save();
      ctx.translate(0, -lieThicknessY - deathPose.feetLiftY);
      ctx.rotate(fallRot);
      ctx.scale(dir, 1);

      const koElbowBend: 1 | -1 =
        deathPose.stage === 'F5' || deathPose.stage === 'F6' ? deathPose.localFallSign : 1;

      // 3A. Brazo lejano (2-Bone IK relajado)
      drawBotPaintedIKArm(
        ctx,
        uaLImg,
        faLImg,
        shoulderLX,
        shoulderLY,
        shoulderLX + deathPose.farArmTargetX,
        shoulderLY + deathPose.farArmTargetY,
        scale,
        botMeta.upperArmLen ?? 14.0,
        botMeta.forearmLen ?? 14.0,
        koElbowBend,
        botMeta.uaPivot,
        botMeta.faPivot
      );

      // 3B. Piernas (idle / buckle / pies cerrados walk[6])
      ctx.drawImage(
        legsImg,
        lsx,
        lsy,
        lsw,
        lsh,
        -originX * scale,
        -originY * scale,
        lsw * scale,
        lsh * scale
      );

      // 3C. Cintura con sistema de 2 cortes (0 KB extra, 0 doble cinturón) + Torso superior
      if (torsoW > 0 && torsoH > 0) {
        const cutLow = 0.66;
        const cutHigh = 0.72;
        const srcLowY = Math.round(torsoH * cutLow);
        const srcLowH = torsoH - srcLowY;
        const beltW = tw * 1.04 * scale;
        const beltH = th * (1 - cutLow) * scale;
        const beltX = (tox - tw * 0.02) * scale;
        const beltY = (toy + th * cutLow + 0.8) * scale;

        ctx.save();
        ctx.translate(hipX, hipY);
        ctx.rotate(torsoRad * 0.42);
        ctx.drawImage(torsoImg, 0, srcLowY, torsoW, srcLowH, beltX, beltY, beltW, beltH);
        ctx.restore();

        const srcUpH = Math.round(torsoH * cutHigh);
        ctx.save();
        ctx.translate(hipX, hipY);
        ctx.rotate(torsoRad);
        ctx.drawImage(torsoImg, 0, 0, torsoW, srcUpH, tox * scale, toy * scale, tw * scale, th * cutHigh * scale);
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(hipX, hipY);
        ctx.rotate(torsoRad);
        ctx.drawImage(torsoImg, tox * scale, toy * scale, tw * scale, th * scale);
        ctx.restore();
      }

      // 3D. Cabeza articulada + herida de sien pixel-art
      ctx.save();
      ctx.translate(neckX, neckY);
      ctx.rotate(headWorldRad);
      ctx.drawImage(headImg, hox * scale, hoy * scale, hw * scale, hh * scale);
      if (deathPose.headBloodAlpha > 0.05) {
        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * deathPose.headBloodAlpha * (reduceImpactFlashes ? 0.65 : 1);
        const wx = Math.round((hox + hw * 0.56) * scale);
        const wy = Math.round((hoy + hh * 0.44) * scale);
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(wx - 2, wy, 4, 3);
        ctx.fillStyle = reduceImpactFlashes ? '#991b1b' : '#dc2626';
        ctx.fillRect(wx - 1, wy + 1, 2, 2);
        ctx.fillRect(wx + 1, wy + 2, 2, 1);
        ctx.globalAlpha = prevA;
      }
      ctx.restore();

      // 3E. Brazo cercano (2-Bone IK relajado)
      drawBotPaintedIKArm(
        ctx,
        uaRImg,
        faRImg,
        shoulderRX,
        shoulderRY,
        shoulderRX + deathPose.nearArmTargetX,
        shoulderRY + deathPose.nearArmTargetY,
        scale,
        botMeta.upperArmLen ?? 14.0,
        botMeta.forearmLen ?? 14.0,
        koElbowBend,
        botMeta.uaPivot,
        botMeta.faPivot
      );

      ctx.restore();
      ctx.restore();

      ctx.imageSmoothingEnabled = prevSmooth;
      return true;
    }
  }

  // Fallback clásico 100 % retrocompatible (si no se pasa deathPose o aún cargan assets articulados)
  const sheetImg = getBotRigbySheetImage(slug);
  if (!sheetImg || !sheetImg.complete || sheetImg.naturalWidth <= 0) {
    return false;
  }
  const frame = getBotRigbyAnimFramesForSlug(slug, 'idle')[0];
  const [sx, sy, sw, sh] = frame.rect;
  const p = Number.isFinite(deathFallProgress)
    ? Math.max(0, Math.min(1, deathFallProgress))
    : 1;

  const bodyCenterAboveFeet = 40 * scale;
  const lieThicknessY = 9 * scale;
  const headFloorX = -dir * 35 * scale;
  const showBloodPool = p >= 0.85;

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  ctx.save();
  // 1. Sombra de contacto escalando suavemente conforme el cuerpo cae al suelo
  ctx.fillStyle = 'rgba(6, 8, 12, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, -1, (18 + 16 * p) * scale, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Charquito estático de sangre pixel-art orgánico solo al impactar el suelo (p >= 0.85)
  if (showBloodPool) {
    const bx = Math.round(headFloorX);
    ctx.fillStyle = '#450a0a';
    ctx.fillRect(bx - 12, -2, 24, 3);
    ctx.fillRect(bx - 9, -4, 17, 2);
    ctx.fillRect(bx - 15, -1, 2, 2);
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(bx - 10, -2, 19, 2);
    ctx.fillRect(bx - 7, -3, 13, 2);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(bx - 5, -2, 7, 1);
    ctx.fillRect(bx + 4, -1, 3, 1);
  }

  // 3. Cuerpo sólido cayendo con ángulo físico hasta quedar plano al ras del suelo
  ctx.save();
  ctx.translate(0, -lieThicknessY * p);
  ctx.rotate(-dir * (Math.PI / 2) * p);
  ctx.translate(0, bodyCenterAboveFeet * p);
  ctx.drawImage(
    sheetImg,
    sx,
    sy,
    sw,
    sh,
    -originX * scale,
    -originY * scale,
    sw * scale,
    sh * scale
  );
  ctx.restore();

  // 4. Un poquito de sangre estática en la cabeza al tocar el suelo
  if (showBloodPool) {
    const hx = Math.round(headFloorX + dir * 2);
    const hy = Math.round(-lieThicknessY - 3);
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(hx - 2, hy, 5, 3);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(hx - 1, hy + 1, 3, 2);
    ctx.fillRect(hx - dir * 3, hy + 2, 2, 2);
  }
  ctx.restore();

  ctx.imageSmoothingEnabled = prevSmooth;
  return true;
}
