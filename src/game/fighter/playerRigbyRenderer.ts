// =============================================================
// playerRigbyRenderer.ts — Renderizador Rigby2D con Malla Deformable
// + Brazos IK en tiempo real (2-Bone IK) para las 53 armas
// + Taijutsu 3-hit + renderAimPointer para los 3 protagonistas
// canónicos (Ninja, Gymrat, Santaclo).
//
// GARANTÍA DE AISLAMIENTO:
//   - Exclusivo para los 3 protagonistas ('ninja' | 'gymrat' | 'santaclo').
//   - Jamás procesa ni altera a los 15 bots (botRigbyRenderer.ts).
// =============================================================

import playerRigbyMetaRaw from '../../data/playerRigbyMeta.json';
import { resolveEffectiveAimState } from '../AimPersistence';
import { clampAimAngle, computeBowChargeMetrics, solveTwoBoneArmIK } from '../WeaponKinematics';
import { getWeaponGripConfig, WeaponGripConfig } from '../WeaponGripData';
import { WeaponDatabase, WeaponType } from '../WeaponData';
import { renderAimPointer } from '../WeaponRenderer';
import { PlayerFSMState, PlayerState } from '../PlayerState';
import { PLAYER_CONFIG } from '../PlayerController';
import { GameConstants } from '../GameConstants';
import { drawWeaponSprite, isWeaponSpriteDrawable } from '../render/WeaponAtlas';
import {
  applyRootPoseToCanvas,
  applyRootPoseToPoint,
  applyRootPoseToPointInto,
  computeIdleFrameIndex,
  getEffectiveFrameCount,
  getPlayerLocomotionProfile,
  RootPoseTransform,
} from './LocomotionPhase';
import type { LiveFighterPose } from './FighterLiveDynamics';
import type { FighterCombatPose } from './CombatFX';
import type { FighterExpressionPose } from './FighterExpression';
import { getClosedLegsWalkFrameIndex, type ArticulatedDeathPose } from './ArticulatedDeath';

export type PlayerRigbySlug = 'ninja' | 'gymrat' | 'santaclo';

export type PlayerRigbyAnimName =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'roll'
  | 'unarmed'
  | 'unarmed_2'
  | 'unarmed_3'
  | 'melee1h'
  | 'melee2h'
  | 'heavy_hold'
  | 'shoot1h'
  | 'shoot2h'
  | 'throw'
  | 'grab';

export type PlayerRigbyEventKind = 'impact' | 'fire' | 'release' | null;

export interface PlayerRigbyFrameMeta {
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
  event: PlayerRigbyEventKind;
  showWeapon: boolean;
}

export interface PlayerRigbyEntry {
  sheetUrl: string;
  portraitUrl: string;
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

export interface PlayerRigbyMeta {
  version: string;
  frameWidth: number;
  frameHeight: number;
  origin: [number, number];
  fps: number;
  players: Record<PlayerRigbySlug, PlayerRigbyEntry>;
  animations: Record<PlayerRigbyAnimName, PlayerRigbyFrameMeta[]>;
  perPlayerAnimations?: Record<PlayerRigbySlug, Record<PlayerRigbyAnimName, PlayerRigbyFrameMeta[]>>;
}

export const PLAYER_RIGBY_META: PlayerRigbyMeta = playerRigbyMetaRaw as unknown as PlayerRigbyMeta;

export const PLAYER_RIGBY_BASE_SCALE = 0.78;

const imageUrlCache: Record<string, HTMLImageElement> = {};

function loadCachedImage(url: string | undefined, highPriority = false): HTMLImageElement | null {
  if (!url || typeof Image === 'undefined') return null;
  const cached = imageUrlCache[url];
  if (cached) return cached;
  const img = new Image();
  if (highPriority) {
    (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority = 'high';
  }
  img.decoding = 'async';
  img.src = url;
  imageUrlCache[url] = img;
  return img;
}

function isImgReady(img: HTMLImageElement | null): img is HTMLImageElement {
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

export function toPlayerRigbySlug(charId: string | null | undefined): PlayerRigbySlug | null {
  if (!charId) return null;
  const key = String(charId).toLowerCase();
  if (key === 'ninja') return 'ninja';
  if (key === 'gymrat') return 'gymrat';
  if (key === 'santaclo' || key === 'santa') return 'santaclo';
  return null;
}

export function getPlayerRigbySheetImage(slug: PlayerRigbySlug | null): HTMLImageElement | null {
  if (!slug) return null;
  return loadCachedImage(PLAYER_RIGBY_META.players[slug]?.sheetUrl, true);
}

export function isPlayerRigbyCoreReady(slug: PlayerRigbySlug | null): boolean {
  if (!slug) return false;
  return isImgReady(getPlayerRigbySheetImage(slug));
}

export function preloadPlayerRigbySheet(slug: PlayerRigbySlug | null): void {
  if (!slug) return;
  const e = PLAYER_RIGBY_META.players[slug];
  if (!e) return;
  // Prioridad máxima al atlas base para renderizado instantáneo en frame 0
  loadCachedImage(e.sheetUrl, true);
  loadCachedImage(e.armlessSheetUrl);
  loadCachedImage(e.legsSheetUrl);
  loadCachedImage(e.torsoUrl);
  loadCachedImage(e.headUrl);
  loadCachedImage(e.upperArmRUrl);
  loadCachedImage(e.upperArmLUrl);
  loadCachedImage(e.forearmRUrl);
  loadCachedImage(e.forearmLUrl);
}

export function preloadAllPlayerRigbySheets(): void {
  // Primero los 3 atlas base en alta prioridad, luego piezas articuladas/IK
  const slugs: PlayerRigbySlug[] = ['ninja', 'gymrat', 'santaclo'];
  slugs.forEach((slug) => {
    const e = PLAYER_RIGBY_META.players[slug];
    if (e) loadCachedImage(e.sheetUrl, true);
  });
  slugs.forEach((slug) => {
    preloadPlayerRigbySheet(slug);
  });
}

export function getPlayerRigbyFeetLocalY(fsm: PlayerFSMState): number {
  const isLow =
    fsm === PlayerFSMState.Crouch ||
    fsm === PlayerFSMState.CrouchSlide ||
    fsm === PlayerFSMState.Roll;
  const halfH = (isLow ? GameConstants.HitboxCrouch.y : GameConstants.HitboxStand.y) / 2;
  return halfH + 2;
}

export function isPlayerRigbyAimableWeapon(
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
  const wpnData = WeaponDatabase[equippedWeaponType as WeaponType];
  return Boolean(wpnData && wpnData.category === 'Firearm');
}

export function isUnarmedAnim(anim: PlayerRigbyAnimName): boolean {
  return anim === 'unarmed' || anim === 'unarmed_2' || anim === 'unarmed_3';
}

/**
 * Bandera A/B por protagonista para el cuerpo articulado desarmado (Subfase 3C).
 * Solo aplica a locomoción base ('idle' | 'walk' | 'run' | 'jump'); los ataques
 * Taijutsu ('unarmed', 'unarmed_2', 'unarmed_3'), 'grab', 'roll' y 'throw'
 * conservan siempre sus sprites horneados de alto impacto.
 */
export const UNARMED_ARTICULATED_DEFAULT: Readonly<Record<PlayerRigbySlug, boolean>> = Object.freeze({
  ninja: true,
  gymrat: true,
  santaclo: true,
});

export function shouldUseUnarmedArticulatedBody(
  slug: PlayerRigbySlug,
  anim: PlayerRigbyAnimName,
  overrideFlag?: boolean | null
): boolean {
  if (anim !== 'idle' && anim !== 'walk' && anim !== 'run' && anim !== 'jump') {
    return false;
  }
  if (overrideFlag === true || overrideFlag === false) {
    return overrideFlag;
  }
  return UNARMED_ARTICULATED_DEFAULT[slug] ?? false;
}

export function resolvePlayerRigbyAttackAnim(
  equippedWeaponType: WeaponType | string | null | undefined,
  comboStep = 0
): PlayerRigbyAnimName {
  if (
    !equippedWeaponType ||
    equippedWeaponType === WeaponType.Fists ||
    equippedWeaponType === 'Fist' ||
    equippedWeaponType === 'None'
  ) {
    const step = Math.abs(comboStep) % 3;
    if (step === 1) return 'unarmed_2';
    if (step === 2) return 'unarmed_3';
    return 'unarmed';
  }

  const wpnType = equippedWeaponType as WeaponType;
  const grip = getWeaponGripConfig(wpnType);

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

export function getPlayerRigbyAnimFrames(
  slug: PlayerRigbySlug,
  anim: PlayerRigbyAnimName
): PlayerRigbyFrameMeta[] {
  const perPlayer = PLAYER_RIGBY_META.perPlayerAnimations?.[slug];
  return perPlayer?.[anim] || PLAYER_RIGBY_META.animations[anim] || PLAYER_RIGBY_META.animations.idle;
}

export function resolvePlayerRigbyAnim(
  p: PlayerState,
  isRolling: boolean
): PlayerRigbyAnimName {
  if (isRolling || p.fsm === PlayerFSMState.Roll || (p.rollTicks ?? 0) > 0) {
    return 'roll';
  }
  if (p.isGrappling) {
    return 'grab';
  }
  if (p.isThrowing || p.fsm === PlayerFSMState.ThrowWeapon) {
    return 'throw';
  }
  if (p.isPistolShooting) {
    return 'shoot1h';
  }
  if (p.isRifleShooting) {
    const atk = resolvePlayerRigbyAttackAnim(p.equippedWeapon);
    return atk === 'heavy_hold' ? 'heavy_hold' : 'shoot2h';
  }
  if (p.isTwoHandAttacking) {
    return 'melee2h';
  }
  if (p.isOneHandAttacking || p.isSwordAttacking) {
    return 'melee1h';
  }
  if (p.isMeleeComboAttacking || p.fsm === PlayerFSMState.MeleeAttack) {
    const activeComboStep = p.meleeComboStep ?? p.comboStep ?? 0;
    return resolvePlayerRigbyAttackAnim(p.equippedWeapon, activeComboStep);
  }

  const speedX = Math.abs(p.velocityX);
  const isMoving = p.onGround && (Boolean(p.isMovingHorizontally) || speedX > 12);
  const effAim = resolveEffectiveAimState(p);

  if (effAim.isAimVisualActive) {
    if (!p.onGround) {
      return 'jump';
    }
    if (isMoving) {
      if (
        speedX >= PLAYER_CONFIG.RUN_THRESHOLD ||
        p.fsm === PlayerFSMState.Run ||
        p.fsm === PlayerFSMState.Sprint
      ) {
        return 'run';
      }
      return 'walk';
    }
    return resolvePlayerRigbyAttackAnim(p.equippedWeapon);
  }
  if (!p.onGround) {
    return 'jump';
  }
  if (
    speedX >= PLAYER_CONFIG.RUN_THRESHOLD ||
    p.fsm === PlayerFSMState.Run ||
    p.fsm === PlayerFSMState.Sprint
  ) {
    return 'run';
  }
  if (p.isMovingHorizontally || speedX > 8 || p.fsm === PlayerFSMState.Walk) {
    return 'walk';
  }
  return 'idle';
}

export function selectPlayerRigbyFrameIndex(
  anim: PlayerRigbyAnimName,
  frames: readonly PlayerRigbyFrameMeta[],
  p: PlayerState,
  worldTick: number,
  rollProgress: number,
  slug?: PlayerRigbySlug
): number {
  const count = frames.length;
  if (count <= 1) return 0;

  if (anim === 'roll') {
    const prog = Math.min(0.9999, Math.max(0, rollProgress));
    return Math.min(count - 1, Math.floor(prog * count));
  }

  if (anim === 'grab') {
    const gt = p.grappleTicks || 0;
    if (gt < 4) return 0;
    if (gt < 9) return 1;
    if (gt < 38) return Math.min(count - 1, 2);
    if (gt < 45) return Math.min(count - 1, 3);
    return Math.min(count - 1, 4);
  }

  if (anim === 'throw') {
    return Math.min(count - 1, Math.max(0, p.throwAnimFrame || 0));
  }

  if (anim === 'shoot1h' && p.isPistolShooting) {
    return Math.min(count - 1, Math.max(0, p.pistolAnimFrame || 0));
  }

  if ((anim === 'shoot2h' || anim === 'heavy_hold') && p.isRifleShooting) {
    return Math.min(count - 1, Math.max(0, p.rifleAnimFrame || 0));
  }

  if ((anim === 'shoot1h' || anim === 'shoot2h' || anim === 'heavy_hold') && (p.isAiming || p.hasLockedAim)) {
    return Math.min(count - 1, 1);
  }

  if (anim === 'melee1h' && (p.isOneHandAttacking || p.isSwordAttacking)) {
    const f = p.isOneHandAttacking ? (p.oneHandAnimFrame || 0) : (p.swordAnimFrame || 0);
    return Math.min(count - 1, Math.max(0, f));
  }

  if (anim === 'melee2h' && p.isTwoHandAttacking) {
    return Math.min(count - 1, Math.max(0, p.twoHandAnimFrame || 0));
  }

  if (isUnarmedAnim(anim) && p.isMeleeComboAttacking) {
    return Math.min(count - 1, Math.max(0, p.meleeAnimFrame || 0));
  }

  if (anim === 'jump') {
    const vy = p.velocityY;
    if (vy < -260) return 0;
    if (vy < -100) return 1;
    if (vy < 70) return 2;
    if (vy < 220) return 3;
    return Math.min(count - 1, 4);
  }

  if (anim === 'walk' || anim === 'run') {
    const prof = slug ? getPlayerLocomotionProfile(slug) : null;
    const rawEff = prof
      ? anim === 'run'
        ? prof.run.effectiveFrames
        : prof.walk.effectiveFrames
      : getEffectiveFrameCount(frames);
    const effectiveCount = Math.min(count, Math.max(1, rawEff));
    if (typeof p.locomotionPhase === 'number' && Number.isFinite(p.locomotionPhase)) {
      const normPhase = ((p.locomotionPhase % 1) + 1) % 1;
      return Math.floor(normPhase * effectiveCount) % effectiveCount;
    }
    if (typeof p.animFrame === 'number' && Number.isFinite(p.animFrame)) {
      return Math.floor(Math.max(0, p.animFrame)) % effectiveCount;
    }
    const ticksPerFrame = anim === 'run' ? 3 : 4;
    return Math.floor(Math.max(0, worldTick) / ticksPerFrame) % effectiveCount;
  }

  if (anim === 'idle') {
    const prof = slug ? getPlayerLocomotionProfile(slug) : null;
    if (prof) {
      const eff = Math.min(count, Math.max(1, prof.idle.effectiveFrames));
      return computeIdleFrameIndex(worldTick, eff, prof.idle.targetCycleSec);
    }
    const effectiveCount = Math.min(count, Math.max(1, getEffectiveFrameCount(frames)));
    return Math.floor(Math.max(0, worldTick) / 4) % effectiveCount;
  }

  const effectiveCount = Math.min(count, Math.max(1, getEffectiveFrameCount(frames)));
  return Math.floor(Math.max(0, worldTick) / 4) % effectiveCount;
}

export interface PlayerRigbyWeaponTransform {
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
  isMeleeStrikeFrame: boolean;
}

const PLAYER_CURVE_2H_TORSO: readonly number[] = [-0.30, -0.24, 0.16, 0.36, 0.30, 0.18, 0.10, 0.04];
const PLAYER_CURVE_1H_DEFAULT: readonly number[] = [-0.22, 0.12, 0.28, 0.22, 0.12, 0.05];
const PLAYER_CURVE_1H_UP: readonly number[] = [0.22, 0.06, -0.20, -0.14, -0.06, 0.04];
const PLAYER_CURVE_1H_THRUST: readonly number[] = [-0.24, 0.18, 0.34, 0.28, 0.16, 0.06];
const PLAYER_CURVE_THROW_TORSO: readonly number[] = [-0.24, -0.30, 0.12, 0.28, 0.18, 0.06];
const PLAYER_THROW_ARC: readonly number[] = [-1.6, -2.1, -0.8, 0.05, 0.45, 0.25];
const PLAYER_ARM_ARC_1H_DOWN: readonly number[] = [-1.75, -0.55, 0.14, 0.66, 0.48, 0.18];
const PLAYER_ARM_ARC_1H_UP: readonly number[] = [0.85, 0.25, -0.42, -0.98, -0.68, -0.22];
const PLAYER_ARM_ARC_1H_THRUST: readonly number[] = [-1.05, -0.15, 0.02, 0.08, 0.04, 0.0];
const PLAYER_ARM_ARC_2H: readonly number[] = [-2.10, -1.60, -0.55, 0.24, 0.74, 0.56, 0.32, 0.08];
const PLAYER_FALLBACK_MELEE_ARC: readonly number[] = [-1.25, -0.35, 0.25, 0.62, 0.45, 0.15];

const _playerUpperBodyScratch = { torsoRad: 0, headWorldRad: 0 };
const _playerTipPointScratch = { x: 0, y: 0 };
const _playerTipTransformScratch: PlayerRigbyWeaponTransform = {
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
  fistSize: 3,
  handColor: '#d9a47a',
  muzzleLocalX: 0,
  muzzleLocalY: 0,
  isMeleeStrikeFrame: false,
};

function clampRad(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeArticulatedUpperBodyInto(
  slug: PlayerRigbySlug,
  anim: PlayerRigbyAnimName,
  frame: PlayerRigbyFrameMeta,
  frameIndex: number,
  swordComboStep: number,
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

  // 1. Apuntando o disparando (360°): torso acompaña el arco + retroceso, cabeza mira directo por la mira!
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

    // Postura de tiro atlética ligeramente adelantada (+3.5°) con giro orgánico acotado para nunca quebrar la cintura
    const stanceBias = mount === 'bazooka' ? -0.03 : 0.06;
    const torsoGain = mount === 'heavy_hip' ? 0.24 : 0.28;
    const torsoRad = clampRad(
      stanceBias + clampedAim * torsoGain - recoilTorsoKick,
      -0.36,
      0.32
    );

    // Cabeza sigue la línea de tiro (~76% del ángulo) e inclina levemente hacia la mira en rifles
    const sightTilt = mount === 'rifle' ? 0.05 : 0;
    const desiredHeadWorld = clampRad(clampedAim * 0.76 + sightTilt - recoilHeadKick, -0.92, 0.84);
    const headRelRad = clampRad(desiredHeadWorld - torsoRad, -0.58, 0.52);
    out.torsoRad = torsoRad;
    out.headWorldRad = torsoRad + headRelRad;
    return;
  }

  // 2. Combate cuerpo a cuerpo con armas (1H filos / 2H mazas-bates-hachas): carga atrás + látigo adelante!
  if (isMeleeAnim) {
    if (anim === 'melee2h') {
      const idx = Math.min(PLAYER_CURVE_2H_TORSO.length - 1, Math.max(0, frameIndex));
      const amp = slug === 'gymrat' ? 1.12 : 1.0;
      const torsoRad = clampRad(PLAYER_CURVE_2H_TORSO[idx] * amp, -0.42, 0.42);
      // Ojos clavados en el enemigo durante toda la descarga pesada
      const headRelRad = clampRad(-torsoRad * 0.48, -0.24, 0.24);
      out.torsoRad = torsoRad;
      out.headWorldRad = torsoRad + headRelRad;
      return;
    }

    const step = Math.abs(swordComboStep) % 3;
    let curve1H = PLAYER_CURVE_1H_DEFAULT;
    if (slug === 'ninja' && step === 1) {
      // Corte ascendente ↗: se agacha y abre el pecho hacia arriba
      curve1H = PLAYER_CURVE_1H_UP;
    } else if (slug === 'ninja' && step === 2) {
      // Estocada perforante larga: carga atrás y lanza todo el torso hacia adelante
      curve1H = PLAYER_CURVE_1H_THRUST;
    }
    const idx = Math.min(curve1H.length - 1, Math.max(0, frameIndex));
    const torsoRad = clampRad(curve1H[idx], -0.36, 0.38);
    const headRelRad = clampRad(-torsoRad * 0.54, -0.26, 0.26);
    out.torsoRad = torsoRad;
    out.headWorldRad = torsoRad + headRelRad;
    return;
  }

  // 3. Arrojadizas (granadas / shurikens / molotov): torsión hacia atrás + latigazo adelante
  if (isThrowAnim) {
    const idx = Math.min(PLAYER_CURVE_THROW_TORSO.length - 1, Math.max(0, frameIndex));
    const torsoRad = clampRad(PLAYER_CURVE_THROW_TORSO[idx] + clampedAim * 0.22, -0.44, 0.42);
    const desiredHeadWorld = clampRad(clampedAim * 0.48 + torsoRad * 0.35, -0.68, 0.62);
    const headRelRad = clampRad(desiredHeadWorld - torsoRad, -0.42, 0.38);
    out.torsoRad = torsoRad;
    out.headWorldRad = torsoRad + headRelRad;
    return;
  }

  // 4. Locomoción / guardia con arma en reposo: postura natural de Rigby2D + respiración + seguimiento sutil de mirada
  const breatheRot = anim === 'idle' ? Math.sin(worldTick * 0.08) * 0.018 : 0;
  const torsoRad = baseTorsoRad + breatheRot;
  const isFirearm =
    mount === 'rifle' || mount === 'pistol' || mount === 'bazooka' || mount === 'heavy_hip' || mount === 'bow';
  const subtleLook = isFirearm && Math.abs(clampedAim) > 0.08 ? clampedAim * 0.22 : 0;
  const headRelRad = clampRad(baseHeadRelRad + subtleLook, -0.36, 0.36);
  out.torsoRad = torsoRad;
  out.headWorldRad = torsoRad + headRelRad;
}

function classifyWeaponMount(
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

export interface ComputePlayerRigbyWeaponTransformParams {
  slug: PlayerRigbySlug;
  anim: PlayerRigbyAnimName;
  frame: PlayerRigbyFrameMeta;
  frameIndex?: number;
  swordComboStep?: number;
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

function computePlayerRigbyWeaponTransformInto(
  params: ComputePlayerRigbyWeaponTransformParams,
  out: PlayerRigbyWeaponTransform
): PlayerRigbyWeaponTransform {
  const entry = PLAYER_RIGBY_META.players[params.slug];
  const scale = PLAYER_RIGBY_BASE_SCALE * entry.scale;
  const originX = PLAYER_RIGBY_META.origin[0];
  const originY = PLAYER_RIGBY_META.origin[1];
  const feetLocalY = getPlayerRigbyFeetLocalY(params.fsm);

  const grip = getWeaponGripConfig(params.weaponType);
  const ep = params.expressionPose;
  const isHolsteringVisual = Boolean(
    params.isHolstered && ep && ep.equipGestureMode === 'holster' && ep.drawProgress > 0.08
  );
  const showWeapon =
    params.weaponType !== WeaponType.Fists &&
    (!params.isHolstered || isHolsteringVisual) &&
    params.frame.showWeapon &&
    params.anim !== 'roll' &&
    !isUnarmedAnim(params.anim) &&
    params.anim !== 'grab';

  const hasLiveIKAssets = Boolean(
    entry.armlessSheetUrl &&
      entry.upperArmRUrl &&
      entry.upperArmLUrl &&
      entry.forearmRUrl &&
      entry.forearmLUrl &&
      params.frame.shoulderR &&
      params.frame.shoulderL
  );
  const useLiveIK = showWeapon && hasLiveIKAssets;

  const hasArticulatedMeta = Boolean(
    useLiveIK &&
      entry.legsSheetUrl &&
      entry.torsoUrl &&
      entry.headUrl &&
      entry.torsoBox &&
      entry.headBox &&
      entry.headLocal &&
      entry.shoulderRLocal &&
      entry.shoulderLLocal &&
      params.frame.hip
  );

  const wScale = entry.scale;
  const drawW = grip.drawW * wScale;
  const drawH = grip.drawH * wScale;
  const offsetX = -grip.gripX * drawW;
  const offsetY = -grip.gripY * drawH;

  const mount = classifyWeaponMount(params.weaponType, grip);
  const clampedAim = clampAimAngle(params.aimAngle ?? 0);
  const isShooting =
    params.anim === 'shoot1h' ||
    params.anim === 'shoot2h' ||
    params.anim === 'heavy_hold';
  const isAimActive = Boolean(params.isAiming) || isShooting;
  const isMeleeAnim = params.anim === 'melee1h' || params.anim === 'melee2h';
  const isThrowAnim = params.anim === 'throw';
  const fIdx = params.frameIndex ?? 0;
  const tick = params.worldTick ?? 0;
  const cp = params.combatPose;
  const recoil = Math.min(1, Math.max(0, params.recoilProgress ?? 0));
  // Santaclo (Experto en Armas) mantiene control táctico del retroceso (-45% patada visual)
  const recoilControl = params.slug === 'santaclo' ? 0.55 : 1.0;
  const recoilKick = recoil * (grip.recoilKickX ?? 2.5) * recoilControl;
  const recoilRot = recoil * (grip.recoilRotRad ?? -0.1) * recoilControl;
  const effRecoilKick = cp ? 0 : recoilKick;
  const effRecoilRot = cp ? cp.recoilRotRad + cp.dryFireShakeRot : recoilRot;
  const cpOffX = cp ? cp.recoilVecX + cp.dryFireShakeX + cp.continuousVibX : 0;
  const cpOffY = cp ? cp.recoilVecY + cp.continuousVibY : 0;
  const isWalkAim = isAimActive && (params.anim === 'walk' || params.anim === 'run');
  const breathe = isWalkAim
    ? Math.sin(tick * 0.08) * 0.2
    : params.anim === 'idle'
      ? Math.sin(tick * 0.08) * 0.6
      : Math.sin(tick * 0.34) * 1.1;

  const hipCellX = params.frame.hip ? params.frame.hip[0] : originX;
  const rawHipCellY = params.frame.hip ? params.frame.hip[1] : originY - 33.0;
  // Walk-and-Gun táctico: amortiguar el rebote vertical del paso en la cadera para mantener la mira firme
  const idleFramesForHip = getPlayerRigbyAnimFrames(params.slug, 'idle');
  const stanceHipCellY = idleFramesForHip[0]?.hip ? idleFramesForHip[0].hip[1] : rawHipCellY;
  const hipCellY = isWalkAim ? rawHipCellY * 0.35 + stanceHipCellY * 0.65 : rawHipCellY;
  const hipX = (hipCellX - originX) * scale;
  const hipY = feetLocalY + (hipCellY - originY) * scale;

  computeArticulatedUpperBodyInto(
    params.slug,
    params.anim,
    params.frame,
    fIdx,
    params.swordComboStep ?? 0,
    mount,
    clampedAim,
    isAimActive,
    isMeleeAnim,
    isThrowAnim,
    cp ? 0 : recoil,
    recoilControl,
    tick,
    _playerUpperBodyScratch
  );

  const applyExpr = Boolean(ep) && !isAimActive;
  const exprTorso = applyExpr && ep ? ep.exprTorsoRad : 0;
  const exprHead = applyExpr && ep ? ep.exprHeadRad : 0;
  const extraTorso = (params.extraTorsoRad ?? 0) + exprTorso;
  const extraHead = (params.extraHeadRad ?? 0) + exprHead;
  const torsoRad = clampRad(
    _playerUpperBodyScratch.torsoRad + (cp ? cp.torsoKickRad : 0) + extraTorso,
    -0.44,
    0.40
  );
  const headWorldRad = clampRad(
    _playerUpperBodyScratch.headWorldRad + (cp ? cp.headNodRad : 0) + extraHead,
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

  if (hasArticulatedMeta && entry.headLocal && entry.shoulderRLocal && entry.shoulderLLocal) {
    const cosT = Math.cos(torsoRad);
    const sinT = Math.sin(torsoRad);
    const hlx = entry.headLocal[0] * scale;
    const hly = -entry.headLocal[1] * scale;
    neckX = hipX + hlx * cosT - hly * sinT;
    neckY = hipY + hlx * sinT + hly * cosT;

    const srx = entry.shoulderRLocal[0] * scale;
    const sry = -entry.shoulderRLocal[1] * scale;
    shoulderRX = hipX + srx * cosT - sry * sinT;
    shoulderRY = hipY + srx * sinT + sry * cosT;

    const slx = entry.shoulderLLocal[0] * scale;
    const sly = -entry.shoulderLLocal[1] * scale;
    shoulderLX = hipX + slx * cosT - sly * sinT;
    shoulderLY = hipY + slx * sinT + sly * cosT;
  }

  let handX = (params.frame.hand[0] - originX) * scale;
  let handY = feetLocalY + (params.frame.hand[1] - originY) * scale;
  let angleRad = (params.frame.angleDeg * Math.PI) / 180;
  let foregripX: number | null = null;
  let foregripY: number | null = null;
  let isMeleeStrikeFrame = false;

  // Off-hand relaxed balance point for 1-handed weapons
  let offHandRestX = shoulderLX + 3;
  let offHandRestY = shoulderLY + 14;

  if (useLiveIK) {
    // Ajuste anatómico para torsos anchos (Gymrat / Santaclo tienen hombro más atrás que Ninja)
    const wideTorsoBonus = (entry.upperArmLen ?? 14.0) >= 14.5 ? 2.5 : 0;

    // ── POSICIONAMIENTO ANATÓMICO EXACTO CON 2-BONE IK (0% FLOTACIÓN EN LAS 53 ARMAS) ──
    if (mount === 'bazooka') {
      // Bazuca apoyada SÓLIDA SOBRE EL HOMBRO con ambas manos agarrando gatillo y tubo
      angleRad = (isAimActive ? clampedAim : -0.06) + effRecoilRot;
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);
      const pivotX = shoulderRX + 5.5 + wideTorsoBonus;
      const pivotY = shoulderRY - 4.2 + breathe * 0.4;
      handX = pivotX + cosA * (5.5 - effRecoilKick) - sinA * 1.0 + cpOffX;
      handY = pivotY + sinA * (5.5 - effRecoilKick) + cosA * 1.0 + cpOffY;
    } else if (mount === 'heavy_hip') {
      // M60, Motosierra, Lanzallamas, Lanzagranadas: agarrados FIRMES A LA CADERA con 2 manos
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
      // Arco: mano delantera (IK izquierda) sostiene el arco al frente, mano derecha tensa la cuerda!
      angleRad = (isAimActive ? clampedAim : -0.10) + (cp ? cp.recoilRotRad : 0);
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);
      const bowDist = isAimActive ? 16.5 : 13.0;
      const bowX = shoulderLX + cosA * bowDist + (cp ? cp.recoilVecX : 0);
      const bowY = shoulderLY + sinA * bowDist + breathe * 0.4 + (cp ? cp.recoilVecY : 0);
      const baseDrawPull = isAimActive
        ? 4.0 + computeBowChargeMetrics(params.bowChargeTicks ?? 0).drawPullbackPx * 0.65
        : 2.0;
      const drawPull = Math.max(0.5, baseDrawPull + (cp ? cp.bowReleasePullPx : 0));
      // Arma se dibuja en la mano delantera (bowX, bowY) y la mano derecha tensa atrás
      handX = bowX;
      handY = bowY;
      foregripX = bowX;
      foregripY = bowY;
      // Usamos offHandRest como mano trasera que tensa la cuerda (en draw invertimos roles para Bow!)
      offHandRestX = bowX - cosA * drawPull;
      offHandRestY = bowY - sinA * drawPull;
    } else if (mount === 'rifle') {
      // Rifles, Escopetas, Francotirador, SMG, TommyGun, Láser:
      // Santaclo porta el arma en Low-Ready táctico militar pegado al chaleco en reposo
      const isSantaLowReady = params.slug === 'santaclo' && !isAimActive;
      angleRad = (isAimActive ? clampedAim : isSantaLowReady ? 0.08 : 0.14) + effRecoilRot;
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);
      // Culata apoyada en el hombro + elevación limpia al apuntar alto (-75°) sin tapar el rostro
      const aimUpFrac = isAimActive ? Math.max(0, -clampedAim) / 1.48 : 0;
      const pivotX = shoulderRX + (isAimActive ? 3.5 + aimUpFrac * 4.5 : 4.2) + wideTorsoBonus;
      const pivotY = shoulderRY + (isAimActive ? 1.8 - aimUpFrac * 1.8 : isSantaLowReady ? 4.2 : 5.6) + breathe * 0.4;
      const reach = (isAimActive ? 5.8 + aimUpFrac * 3.8 : isSantaLowReady ? 5.8 : 5.2) - effRecoilKick;
      handX = pivotX + cosA * reach + cpOffX;
      handY = pivotY + sinA * reach + cpOffY;
    } else if (mount === 'pistol') {
      // Pistolas, Revólver, Magnum, Uzi, Bengala: brazo extendido firme al apuntar / guardia lista en reposo
      angleRad = (isAimActive ? clampedAim : 0.24) + effRecoilRot;
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);
      const reach = (isAimActive ? 18.0 + wideTorsoBonus * 1.4 : 13.0 + wideTorsoBonus) - effRecoilKick;
      const dropY = isAimActive ? 0.5 : 6.5;
      handX = shoulderRX + cosA * reach + cpOffX;
      handY = shoulderRY + sinA * reach + dropY + breathe * 0.5 + cpOffY;
      if (isAimActive) {
        // Postura táctica Weaver a 2 manos apoyando bajo la empuñadura al apuntar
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
            : PLAYER_THROW_ARC[Math.min(PLAYER_THROW_ARC.length - 1, Math.max(0, fIdx))];
        angleRad = a;
        handX = shoulderRX + Math.cos(a) * 16.5;
        handY = shoulderRY + Math.sin(a) * 16.5;
      } else {
        angleRad = 0;
        handX = shoulderRX + 11.5;
        handY = shoulderRY + 9.0 + breathe;
      }
      offHandRestX = shoulderLX + 5 + (cp && cp.throwActive ? cp.offHandCounterweightX : 0);
      offHandRestY = shoulderLY + 11 + breathe + (cp && cp.throwActive ? cp.offHandCounterweightY : 0);
    } else {
      // Melee 1H & Melee 2H con estilos propios por protagonista:
      // - Ninja: 3 cortes distintos con filos/cuchillos (diagonal ↘ -> ascendente ↗ -> estocada larga)
      // - Gymrat: porte pesado al hombro en reposo para armas 2H (Hammer/Bat/Axe/Pipe) + swing brutal
      if (isMeleeAnim) {
        const swordStep = Math.abs(params.swordComboStep ?? 0) % 3;
        let curve = PLAYER_ARM_ARC_1H_DOWN;
        let reach = 17.5;
        if (params.anim === 'melee2h') {
          curve = PLAYER_ARM_ARC_2H;
          reach = params.slug === 'gymrat' ? 16.5 : 15.0;
        } else if (params.slug === 'ninja') {
          if (swordStep === 1) curve = PLAYER_ARM_ARC_1H_UP;
          else if (swordStep === 2) {
            curve = PLAYER_ARM_ARC_1H_THRUST;
            reach = 20.5;
          }
        }

        const armAng = curve[Math.min(curve.length - 1, Math.max(0, fIdx))];
        handX = shoulderRX + Math.cos(armAng) * reach;
        handY = shoulderRY + Math.sin(armAng) * reach;
        angleRad = armAng + (mount === 'melee_1h' ? 0.16 : 0.10);
        isMeleeStrikeFrame = params.anim === 'melee2h' ? (fIdx === 2 || fIdx === 3) : (fIdx === 1 || fIdx === 2);
        offHandRestX = shoulderLX - 7;
        offHandRestY = shoulderLY + 10;
      } else if (params.slug === 'gymrat' && mount === 'melee_2h') {
        // Gymrat: porte icónico de brawler con maza/bate/hacha descansando sobre el hombro sin tapar el rostro!
        angleRad = -2.36;
        handX = shoulderRX + 11.5;
        handY = shoulderRY - 1.0 + breathe * 0.6;
        offHandRestX = shoulderLX + 5;
        offHandRestY = shoulderLY + 11 + breathe;
      } else {
        // Guardia limpia con filo/arma lista al frente (Ninja lleva guardia más baja y sigilosa)
        const rawIdle = typeof grip.idleAngle === 'number' ? grip.idleAngle : -0.45;
        angleRad = params.slug === 'ninja' && mount === 'melee_1h'
          ? -0.32
          : Math.max(-0.9, Math.min(0.42, rawIdle));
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

    // Calcular punto exacto del guardamanos (`foregrip`) sobre el sprite rotado para armas a 2 manos
    // Bombeo / cerrojo (foregripLocalDx/Dy) se aplica en espacio local ANTES de rotar por (cosA, sinA)
    if (mount !== 'bow' && foregripX === null && grip.foregripX !== undefined && grip.foregripY !== undefined) {
      const fgLocalX = (grip.foregripX - grip.gripX) * drawW + (cp ? cp.foregripLocalDx : 0);
      const fgLocalY = (grip.foregripY - grip.gripY) * drawH + (cp ? cp.foregripLocalDy : 0);
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);
      foregripX = handX + fgLocalX * cosA - fgLocalY * sinA;
      foregripY = handY + fgLocalX * sinA + fgLocalY * cosA;
    }
  } else {
    // Fallback limpio para Gymrat/Santaclo mientras todavía usan su atlas completo
    const isLocomotion =
      params.anim === 'idle' ||
      params.anim === 'walk' ||
      params.anim === 'run' ||
      params.anim === 'jump';
    if (isAimActive) {
      angleRad = clampedAim + effRecoilRot;
      handX += cpOffX;
      handY += cpOffY;
    } else if (isMeleeAnim) {
      angleRad = PLAYER_FALLBACK_MELEE_ARC[Math.min(PLAYER_FALLBACK_MELEE_ARC.length - 1, Math.max(0, fIdx))];
      isMeleeStrikeFrame = fIdx === 1 || fIdx === 2;
    } else if (isLocomotion) {
      const rawIdle = typeof grip.idleAngle === 'number' ? grip.idleAngle : 0.14;
      angleRad = Math.max(-0.9, Math.min(0.45, rawIdle));
    }
  }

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
  out.drawFistOverlay = showWeapon && !useLiveIK && !grip.shoulderMountY;
  out.fistSize = Math.max(3, Math.round(3.5 * entry.scale));
  out.handColor = entry.handColor;
  out.muzzleLocalX = muzzleLocalX;
  out.muzzleLocalY = muzzleLocalY;
  out.isMeleeStrikeFrame = isMeleeStrikeFrame;
  return out;
}

export function computePlayerRigbyWeaponTransform(
  params: ComputePlayerRigbyWeaponTransformParams
): PlayerRigbyWeaponTransform {
  return computePlayerRigbyWeaponTransformInto(params, {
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
    fistSize: 3,
    handColor: '#d9a47a',
    muzzleLocalX: 0,
    muzzleLocalY: 0,
    isMeleeStrikeFrame: false,
  });
}

export interface SamplePlayerRigbyWeaponTipParams extends ComputePlayerRigbyWeaponTransformParams {
  worldX: number;
  worldY: number;
  facingRight: boolean;
  rootPose?: RootPoseTransform | null;
}

/**
 * Muestra la punta exacta del arma del protagonista en espacio de mundo con CERO asignaciones.
 * Garantiza delta ≤ 0.5 px respecto a computePlayerRigbyWeaponTransform + rootPose.
 */
export function samplePlayerRigbyWeaponTipInto(
  params: SamplePlayerRigbyWeaponTipParams,
  out: { x: number; y: number }
): boolean {
  computePlayerRigbyWeaponTransformInto(params, _playerTipTransformScratch);
  if (!_playerTipTransformScratch.showWeapon) {
    return false;
  }
  applyRootPoseToPointInto(
    _playerTipTransformScratch.muzzleLocalX,
    _playerTipTransformScratch.muzzleLocalY,
    params.rootPose,
    _playerTipPointScratch
  );
  const dir = params.facingRight ? 1 : -1;
  out.x = params.worldX + dir * _playerTipPointScratch.x;
  out.y = params.worldY + _playerTipPointScratch.y;
  return true;
}

function drawPaintedIKArm(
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
  const segScale = scale * 0.5; // Art drawn at RES=2

  const prevMatrix = ctx.getTransform();

  // Upper arm: exact per-hero shoulder pivot in PNG pixels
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

  // Forearm + fist: exact per-hero elbow pivot in PNG pixels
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

export function computePlayerRigbyMuzzleWorld(params: {
  slug: PlayerRigbySlug;
  player: PlayerState;
  worldTick: number;
  rollProgress?: number;
  rootPose?: RootPoseTransform;
  livePose?: LiveFighterPose;
  combatPose?: FighterCombatPose;
  expressionPose?: FighterExpressionPose;
}): { x: number; y: number; handWorldX: number; handWorldY: number } {
  const anim = resolvePlayerRigbyAnim(params.player, params.player.fsm === PlayerFSMState.Roll);
  const frames = getPlayerRigbyAnimFrames(params.slug, anim);
  const frameIdx = selectPlayerRigbyFrameIndex(
    anim,
    frames,
    params.player,
    params.worldTick,
    params.rollProgress ?? 0,
    params.slug
  );
  const frame = frames[frameIdx];

  const recoilProgress =
    params.player.visualRecoilMaxTicks && params.player.visualRecoilTicks
      ? Math.min(1, Math.max(0, params.player.visualRecoilTicks / params.player.visualRecoilMaxTicks))
      : 0;

  const effAim = resolveEffectiveAimState(params.player);
  const wt = computePlayerRigbyWeaponTransform({
    slug: params.slug,
    anim,
    frame,
    frameIndex: frameIdx,
    swordComboStep: params.player.swordComboStep ?? 0,
    weaponType: params.player.equippedWeapon,
    fsm: params.player.fsm,
    aimAngle: effAim.isAimVisualActive ? effAim.aimAngle : (params.player.aimAngle ?? 0),
    isAiming: effAim.isAimVisualActive,
    recoilProgress,
    bowChargeTicks: params.player.bowChargeTicks ?? 0,
    worldTick: params.worldTick,
    combatPose: params.combatPose,
    expressionPose: params.expressionPose,
    extraTorsoRad: params.livePose?.extraTorsoRad ?? 0,
    extraHeadRad: params.livePose?.extraHeadRad ?? 0,
  });

  const facingRight = effAim.isAimVisualActive
    ? effAim.aimFacingRight
    : (params.player.aimFacingRight ?? params.player.facingRight);
  const dir = facingRight ? 1 : -1;

  const effRootPose = params.livePose?.rootPose ?? params.rootPose;
  const muzzleLocal = applyRootPoseToPoint(wt.muzzleLocalX, wt.muzzleLocalY, effRootPose);
  const handLocal = applyRootPoseToPoint(wt.handX, wt.handY, effRootPose);

  return {
    x: params.player.x + dir * muzzleLocal.x,
    y: params.player.y + muzzleLocal.y,
    handWorldX: params.player.x + dir * handLocal.x,
    handWorldY: params.player.y + handLocal.y,
  };
}

export interface RenderPlayerRigbyParams {
  ctx: CanvasRenderingContext2D;
  slug: PlayerRigbySlug;
  player: PlayerState;
  weaponImages: Partial<Record<WeaponType, HTMLImageElement>>;
  worldTick: number;
  isRolling: boolean;
  rollProgress: number;
  isHolstered?: boolean;
  rootPose?: RootPoseTransform;
  livePose?: LiveFighterPose;
  combatPose?: FighterCombatPose;
  expressionPose?: FighterExpressionPose;
  unarmedArticulatedOverride?: boolean | null;
  reduceImpactFlashes?: boolean;
}

export function renderPlayerRigby(params: RenderPlayerRigbyParams): boolean {
  const {
    ctx,
    slug,
    player,
    weaponImages,
    worldTick,
    isRolling,
    rollProgress,
    isHolstered,
    rootPose,
    livePose,
    combatPose,
    expressionPose,
    unarmedArticulatedOverride,
    reduceImpactFlashes,
  } = params;
  const fullSheetImg = getPlayerRigbySheetImage(slug);
  if (!isImgReady(fullSheetImg)) {
    return false;
  }

  const entry = PLAYER_RIGBY_META.players[slug];
  if (!entry) return false;

  const anim = resolvePlayerRigbyAnim(player, isRolling);
  const frames = getPlayerRigbyAnimFrames(slug, anim);
  let frameIdx = selectPlayerRigbyFrameIndex(anim, frames, player, worldTick, rollProgress, slug);
  if (anim === 'roll' && livePose?.rollState.active) {
    frameIdx = Math.min(frames.length - 1, Math.max(0, livePose.rollState.frameIndex));
  }
  const frame = frames[frameIdx];

  const scale = PLAYER_RIGBY_BASE_SCALE * entry.scale;
  const originX = PLAYER_RIGBY_META.origin[0];
  const originY = PLAYER_RIGBY_META.origin[1];
  const feetLocalY = getPlayerRigbyFeetLocalY(player.fsm);

  const [sx, sy, sw, sh] = frame.rect;
  const destX = -originX * scale;
  const destY = feetLocalY - originY * scale;
  const destW = sw * scale;
  const destH = sh * scale;

  const recoilProgress =
    player.visualRecoilMaxTicks && player.visualRecoilTicks
      ? Math.min(1, Math.max(0, player.visualRecoilTicks / player.visualRecoilMaxTicks))
      : 0;

  const weaponImg =
    player.equippedWeapon !== WeaponType.Fists ? (weaponImages[player.equippedWeapon] ?? null) : null;

  const effAim = resolveEffectiveAimState(player);
  const extraTorsoRad = livePose ? livePose.extraTorsoRad : 0;
  const extraHeadRad = livePose ? livePose.extraHeadRad : 0;
  const wt =
    player.equippedWeapon !== WeaponType.Fists
      ? computePlayerRigbyWeaponTransform({
          slug,
          anim,
          frame,
          frameIndex: frameIdx,
          swordComboStep: player.swordComboStep ?? 0,
          weaponType: player.equippedWeapon,
          fsm: player.fsm,
          aimAngle: effAim.isAimVisualActive ? effAim.aimAngle : (player.aimAngle ?? 0),
          isAiming: effAim.isAimVisualActive,
          recoilProgress,
          bowChargeTicks: player.bowChargeTicks ?? 0,
          worldTick,
          isHolstered,
          combatPose,
          expressionPose,
          extraTorsoRad,
          extraHeadRad,
        })
      : null;

  const armlessImg = loadCachedImage(entry.armlessSheetUrl);
  const legsImg = loadCachedImage(entry.legsSheetUrl);
  const torsoImg = loadCachedImage(entry.torsoUrl);
  const headImg = loadCachedImage(entry.headUrl);
  const uaRImg = loadCachedImage(entry.upperArmRUrl);
  const uaLImg = loadCachedImage(entry.upperArmLUrl);
  const faRImg = loadCachedImage(entry.forearmRUrl);
  const faLImg = loadCachedImage(entry.forearmLUrl);

  const hasAllArticulatedParts = Boolean(
    entry.torsoBox &&
      entry.headBox &&
      entry.headLocal &&
      entry.shoulderRLocal &&
      entry.shoulderLLocal &&
      frame.hip &&
      isImgReady(legsImg) &&
      isImgReady(torsoImg) &&
      isImgReady(headImg) &&
      isImgReady(uaRImg) &&
      isImgReady(uaLImg) &&
      isImgReady(faRImg) &&
      isImgReady(faLImg)
  );

  // Subfase 3C: Pose expresiva de victoria/derrota o Cuerpo Articulado Desarmado A/B
  const isEndPoseArticulated = Boolean(
    hasAllArticulatedParts &&
      expressionPose &&
      expressionPose.poseMode !== 'normal' &&
      expressionPose.overrideNearHand &&
      expressionPose.overrideFarHand &&
      !effAim.isAimVisualActive &&
      anim !== 'roll' &&
      player.fsm !== PlayerFSMState.KnockedDown &&
      player.fsm !== PlayerFSMState.GetUp
  );

  const isUnarmedArticulated = Boolean(
    hasAllArticulatedParts &&
      !isEndPoseArticulated &&
      (!wt || !wt.showWeapon) &&
      shouldUseUnarmedArticulatedBody(slug, anim, unarmedArticulatedOverride) &&
      player.fsm !== PlayerFSMState.KnockedDown &&
      player.fsm !== PlayerFSMState.GetUp
  );

  const useFreehandArticulated = isEndPoseArticulated || isUnarmedArticulated;

  const canRenderLiveIK = Boolean(
    !useFreehandArticulated &&
      wt &&
      wt.showWeapon &&
      wt.useLiveIK &&
      isImgReady(armlessImg) &&
      isImgReady(uaRImg) &&
      isImgReady(uaLImg) &&
      isImgReady(faRImg) &&
      isImgReady(faLImg)
  );

  const canRenderArticulated = Boolean(
    (canRenderLiveIK &&
      wt &&
      wt.useArticulatedUpperBody &&
      entry.torsoBox &&
      entry.headBox &&
      isImgReady(legsImg) &&
      isImgReady(torsoImg) &&
      isImgReady(headImg)) ||
      useFreehandArticulated
  );

  // Cinemática de cadena única para cuerpo articulado desarmado / pose de victoria-derrota (0 allocs)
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
  let freeNearRelX = 10;
  let freeNearRelY = 8;
  let freeFarRelX = 4;
  let freeFarRelY = 10;

  if (useFreehandArticulated && entry.headLocal && entry.shoulderRLocal && entry.shoulderLLocal) {
    const hipCellX = frame.hip ? frame.hip[0] : originX;
    const hipCellY = frame.hip ? frame.hip[1] : originY - 33.0;
    artHipX = (hipCellX - originX) * scale;
    artHipY = feetLocalY + (hipCellY - originY) * scale;

    const baseTorsoRad = ((frame.baseTorsoDeg ?? 0) * Math.PI) / 180;
    const baseHeadRelRad = ((frame.baseHeadDeg ?? 0) * Math.PI) / 180;
    const breatheRot = anim === 'idle' ? Math.sin(worldTick * 0.08) * 0.018 : 0;
    const epTorso = expressionPose ? expressionPose.exprTorsoRad : 0;
    const epHead = expressionPose ? expressionPose.exprHeadRad : 0;
    artTorsoRad = clampRad(baseTorsoRad + breatheRot + extraTorsoRad + epTorso, -0.44, 0.40);
    artHeadWorldRad = clampRad(artTorsoRad + baseHeadRelRad + extraHeadRad + epHead, -0.92, 0.86);

    const cosT = Math.cos(artTorsoRad);
    const sinT = Math.sin(artTorsoRad);
    const hlx = entry.headLocal[0] * scale;
    const hly = -entry.headLocal[1] * scale;
    artNeckX = artHipX + hlx * cosT - hly * sinT;
    artNeckY = artHipY + hlx * sinT + hly * cosT;

    const srx = entry.shoulderRLocal[0] * scale;
    const sry = -entry.shoulderRLocal[1] * scale;
    artShoulderRX = artHipX + srx * cosT - sry * sinT;
    artShoulderRY = artHipY + srx * sinT + sry * cosT;

    const slx = entry.shoulderLLocal[0] * scale;
    const sly = -entry.shoulderLLocal[1] * scale;
    artShoulderLX = artHipX + slx * cosT - sly * sinT;
    artShoulderLY = artHipY + slx * sinT + sly * cosT;

    if (isEndPoseArticulated && expressionPose) {
      freeNearRelX = expressionPose.nearHandRelX;
      freeNearRelY = expressionPose.nearHandRelY;
      freeFarRelX = expressionPose.farHandRelX;
      freeFarRelY = expressionPose.farHandRelY;
    } else if (expressionPose) {
      freeNearRelX = expressionPose.unarmedNearHandX;
      freeNearRelY = expressionPose.unarmedNearHandY;
      freeFarRelX = expressionPose.unarmedFarHandX;
      freeFarRelY = expressionPose.unarmedFarHandY;
    }
  }

  const drawArticulatedBody = (offsetXShift = 0): void => {
    if (!canRenderArticulated || !legsImg || !torsoImg || !headImg || !entry.torsoBox || !entry.headBox) {
      return;
    }
    const [tox, toy, tw, th] = entry.torsoBox;
    const [hox, hoy, hw, hh] = entry.headBox;
    const torsoW = torsoImg.naturalWidth || torsoImg.width;
    const torsoH = torsoImg.naturalHeight || torsoImg.height;

    // 1. Piernas alineadas (0 px vs hoja completa) y con pelvis sellada
    ctx.drawImage(legsImg, sx, sy, sw, sh, destX + offsetXShift, destY, destW, destH);

    // 2. Sistema de 2 cortes en cintura (0 KB extra, 0 doble cinturón):
    //    - Faja / Cinturón (tercio inferior de torsoImg) rota al 42 % de la columna cubriendo la junta
    //    - Torso superior (0..72 % de torsoImg, 6 % solape sobre la faja) rota al 100 % en cadena única con hombros/cabeza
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
      ctx.translate(artHipX + offsetXShift, artHipY);
      ctx.rotate(artTorsoRad * 0.42);
      ctx.drawImage(torsoImg, 0, srcLowY, torsoW, srcLowH, beltX, beltY, beltW, beltH);
      ctx.restore();

      const srcUpH = Math.round(torsoH * cutHigh);
      ctx.save();
      ctx.translate(artHipX + offsetXShift, artHipY);
      ctx.rotate(artTorsoRad);
      ctx.drawImage(torsoImg, 0, 0, torsoW, srcUpH, tox * scale, toy * scale, tw * scale, th * cutHigh * scale);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(artHipX + offsetXShift, artHipY);
      ctx.rotate(artTorsoRad);
      ctx.drawImage(torsoImg, tox * scale, toy * scale, tw * scale, th * scale);
      ctx.restore();
    }

    // 3. Cabeza articulada desde neckX/Y (recalculado en cadena única con artTorsoRad)
    ctx.save();
    ctx.translate(artNeckX + offsetXShift, artNeckY);
    ctx.rotate(artHeadWorldRad);
    ctx.drawImage(headImg, hox * scale, hoy * scale, hw * scale, hh * scale);
    ctx.restore();
  };

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  ctx.save();
  const effectiveRootPose = livePose?.rootPose ?? rootPose;
  applyRootPoseToCanvas(ctx, effectiveRootPose);

  let isRollSpinning = false;
  if (player.fsm === PlayerFSMState.KnockedDown) {
    ctx.translate(0, feetLocalY - 12);
    ctx.rotate(-Math.PI / 2);
    ctx.translate(0, -(feetLocalY - 12));
  } else if (player.fsm === PlayerFSMState.GetUp) {
    const remaining = Math.max(0, player.getUpTicks);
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
  } else if (player.fsm === PlayerFSMState.Crouch) {
    ctx.translate(0, feetLocalY);
    ctx.scale(1.04, 0.84);
    ctx.translate(0, -feetLocalY);
  }

  const bodySheet = canRenderLiveIK && armlessImg ? armlessImg : fullSheetImg;

  // 0A. Estela translúcida de 2 copias durante el giro activo del Roll (0 shadowBlur, 0 allocs)
  if (isRollSpinning) {
    const flashScale = reduceImpactFlashes ? 0.4 : 1.0;
    ctx.save();
    ctx.globalAlpha = 0.22 * flashScale;
    ctx.drawImage(bodySheet, sx, sy, sw, sh, destX - 7, destY, destW, destH);
    ctx.globalAlpha = 0.12 * flashScale;
    ctx.drawImage(bodySheet, sx, sy, sw, sh, destX - 14, destY, destW, destH);
    ctx.restore();
  }

  // 0B. Estela Shinobi Afterimage exclusiva del Ninja durante Taijutsu / cortes rápidos
  const isNinjaStrikeAfterimage =
    slug === 'ninja' &&
    (isUnarmedAnim(anim) || anim === 'melee1h' || anim === 'melee2h') &&
    (frameIdx === 1 || frameIdx === 2);
  if (isNinjaStrikeAfterimage) {
    ctx.save();
    ctx.globalAlpha = frameIdx === 2 ? 0.28 : 0.20;
    const shiftX = -(frameIdx === 2 ? 10 : 7);
    if (canRenderArticulated) {
      drawArticulatedBody(shiftX);
    } else {
      ctx.drawImage(bodySheet, sx, sy, sw, sh, destX + shiftX, destY, destW, destH);
    }
    ctx.restore();
  }

  // 1A. CAPA TRASERA (Live 2-Bone IK): Brazo lejano (arm_l) agarrando foregrip O balanceo desarmado / pose victoria-derrota
  if (useFreehandArticulated && uaLImg && faLImg) {
    const bendDirL: 1 | -1 = freeFarRelX < -2 && freeFarRelY < -2 ? -1 : 1;
    drawPaintedIKArm(
      ctx,
      uaLImg,
      faLImg,
      artShoulderLX,
      artShoulderLY,
      artShoulderLX + freeFarRelX,
      artShoulderLY + freeFarRelY,
      scale,
      entry.upperArmLen ?? 14.0,
      entry.forearmLen ?? 14.0,
      bendDirL,
      entry.uaPivot,
      entry.faPivot
    );
  } else if (canRenderLiveIK && wt && uaLImg && faLImg) {
    const targetLX = wt.foregripX !== null ? wt.foregripX : wt.offHandRestX;
    const targetLY = wt.foregripY !== null ? wt.foregripY : wt.offHandRestY;
    drawPaintedIKArm(
      ctx,
      uaLImg,
      faLImg,
      wt.shoulderLX,
      wt.shoulderLY,
      targetLX,
      targetLY,
      scale,
      entry.upperArmLen ?? 14.0,
      entry.forearmLen ?? 14.0,
      1,
      entry.uaPivot,
      entry.faPivot
    );
  }

  // 1B. Cuerpo 2D: Articulado en vivo (piernas + torso rotando en cintura + cabeza mirando por la mira) o malla completa
  if (canRenderArticulated) {
    drawArticulatedBody(0);
  } else {
    ctx.drawImage(bodySheet, sx, sy, sw, sh, destX, destY, destW, destH);
  }

  // 1B-2. CAPA DELANTERA (Subfase 3C): Brazo delantero 2-Bone IK para cuerpo articulado desarmado o pose victoria/derrota
  if (useFreehandArticulated && uaRImg && faRImg) {
    const bendDirR: 1 | -1 = freeNearRelX < -2 && freeNearRelY < -2 ? -1 : 1;
    drawPaintedIKArm(
      ctx,
      uaRImg,
      faRImg,
      artShoulderRX,
      artShoulderRY,
      artShoulderRX + freeNearRelX,
      artShoulderRY + freeNearRelY,
      scale,
      entry.upperArmLen ?? 14.0,
      entry.forearmLen ?? 14.0,
      bendDirR,
      entry.uaPivot,
      entry.faPivot
    );
  }

  // 1C. Arcos de impacto exclusivos por estilo de combate de cada protagonista (0 shadowBlur, 60 FPS)
  if ((anim === 'unarmed_2' || anim === 'unarmed_3') && (frameIdx === 1 || frameIdx === 2)) {
    ctx.save();
    if (slug === 'ninja' && anim === 'unarmed_3') {
      // Patada Alta Shinobi (doble arco cian/blanco ascendente)
      ctx.strokeStyle = frameIdx === 2 ? 'rgba(56, 189, 248, 0.78)' : 'rgba(248, 250, 252, 0.56)';
      ctx.lineWidth = frameIdx === 2 ? 2.6 : 1.6;
      ctx.beginPath();
      ctx.arc(8, feetLocalY - 34, 25, -1.05, 0.35);
      ctx.stroke();
    } else if (slug === 'gymrat' && anim === 'unarmed_2') {
      // Uppercut Demoledor (arco dorado ascendente)
      ctx.strokeStyle = frameIdx === 2 ? 'rgba(250, 204, 21, 0.78)' : 'rgba(251, 146, 60, 0.48)';
      ctx.lineWidth = frameIdx === 2 ? 2.6 : 1.6;
      ctx.beginPath();
      ctx.arc(12, feetLocalY - 36, 22, -1.55, -0.25);
      ctx.stroke();
    } else if (slug === 'gymrat' && anim === 'unarmed_3') {
      // Martillazo Doble Megaton (doble onda de impacto naranja/dorada descendente)
      ctx.strokeStyle = frameIdx === 2 ? 'rgba(251, 146, 60, 0.85)' : 'rgba(253, 224, 71, 0.55)';
      ctx.lineWidth = frameIdx === 2 ? 3.2 : 2.0;
      ctx.beginPath();
      ctx.arc(14, feetLocalY - 30, 27, -1.25, 0.65);
      ctx.stroke();
      if (frameIdx === 2) {
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.65)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(14, feetLocalY - 30, 21, -1.05, 0.45);
        ctx.stroke();
      }
    } else if (slug === 'santaclo' && anim === 'unarmed_3') {
      // Empujón Táctico Doble Palma (doble onda cinética roja/blanca frontal)
      ctx.strokeStyle = frameIdx === 2 ? 'rgba(248, 113, 113, 0.80)' : 'rgba(248, 250, 252, 0.58)';
      ctx.lineWidth = frameIdx === 2 ? 2.8 : 1.8;
      ctx.beginPath();
      ctx.arc(16, feetLocalY - 34, 22, -0.75, 0.75);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Arma real + bolita amarilla renderAimPointer + brazo delantero IK empuñándola
  if (!useFreehandArticulated && wt && wt.showWeapon && isWeaponSpriteDrawable(player.equippedWeapon, weaponImg)) {
    if (effAim.isAimVisualActive && isPlayerRigbyAimableWeapon(player.equippedWeapon)) {
      renderAimPointer(
        ctx,
        player.equippedWeapon,
        wt.muzzleLocalX,
        wt.muzzleLocalY,
        effAim.aimAngle
      );
    }

    if (wt.isMeleeStrikeFrame && !combatPose) {
      ctx.save();
      ctx.strokeStyle = slug === 'ninja' ? 'rgba(248, 250, 252, 0.65)' : 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wt.handX, wt.handY, Math.max(16, wt.drawW * 0.55), -1.0, 0.55);
      ctx.stroke();
      ctx.restore();
    }

    // Helper para dibujar el arma en su empuñadura exacta
    const drawEquippedWeapon = () => {
      ctx.save();
      ctx.translate(wt.handX, wt.handY);
      ctx.rotate(wt.angleRad);
      drawWeaponSprite(ctx, player.equippedWeapon, weaponImg, wt.offsetX, wt.offsetY, wt.drawW, wt.drawH);
      ctx.restore();
    };

    if (!wt.drawWeaponOverNearArm) {
      drawEquippedWeapon();
    }

    // 3. CAPA DELANTERA (Live 2-Bone IK): Brazo delantero real (arm_r) empuñando el mango / gatillo / cuerda!
    if (canRenderLiveIK && uaRImg && faRImg) {
      const isBow = player.equippedWeapon === WeaponType.Bow;
      const targetRX = isBow ? wt.offHandRestX : wt.handX;
      const targetRY = isBow ? wt.offHandRestY : wt.handY;
      drawPaintedIKArm(
        ctx,
        uaRImg,
        faRImg,
        wt.shoulderRX,
        wt.shoulderRY,
        targetRX,
        targetRY,
        scale,
        entry.upperArmLen ?? 14.0,
        entry.forearmLen ?? 14.0,
        1,
        entry.uaPivot,
        entry.faPivot
      );
    } else if (wt.drawFistOverlay) {
      const fs = wt.fistSize;
      const fx = Math.round(wt.handX - fs / 2);
      const fy = Math.round(wt.handY - fs / 2);
      ctx.fillStyle = 'rgba(14, 16, 24, 0.78)';
      ctx.fillRect(fx - 1, fy - 1, fs + 2, fs + 2);
      ctx.fillStyle = wt.handColor;
      ctx.fillRect(fx, fy, fs, fs);
    }

    // Pistolas y arrojadizas se dibujan sobre la mano para que la corredera/cañón nunca quede oculta tras el puño
    if (wt.drawWeaponOverNearArm) {
      drawEquippedWeapon();
    }
  }

  ctx.restore();
  ctx.imageSmoothingEnabled = prevSmooth;
  return true;
}

export function renderDeadPlayerRigby(
  ctx: CanvasRenderingContext2D,
  slug: PlayerRigbySlug,
  facingRight = true,
  deathFallProgress = 1,
  deathPose?: ArticulatedDeathPose | null,
  reduceImpactFlashes = false
): boolean {
  const entry = PLAYER_RIGBY_META.players[slug];
  if (!entry) return false;

  const scale = PLAYER_RIGBY_BASE_SCALE * entry.scale;
  const originX = PLAYER_RIGBY_META.origin[0];
  const originY = PLAYER_RIGBY_META.origin[1];
  const dir = facingRight ? 1 : -1;

  // Subfase 3D: Render articulado de 5 segmentos (F1 -> F6) con 2 cortes en cintura y brazos IK relajados
  if (deathPose && deathPose.active) {
    const legsImg = loadCachedImage(entry.legsSheetUrl);
    const torsoImg = loadCachedImage(entry.torsoUrl);
    const headImg = loadCachedImage(entry.headUrl);
    const uaRImg = loadCachedImage(entry.upperArmRUrl);
    const uaLImg = loadCachedImage(entry.upperArmLUrl);
    const faRImg = loadCachedImage(entry.forearmRUrl);
    const faLImg = loadCachedImage(entry.forearmLUrl);

    if (
      entry.torsoBox &&
      entry.headBox &&
      entry.headLocal &&
      entry.shoulderRLocal &&
      entry.shoulderLLocal &&
      isImgReady(legsImg) &&
      isImgReady(torsoImg) &&
      isImgReady(headImg) &&
      isImgReady(uaRImg) &&
      isImgReady(uaLImg) &&
      isImgReady(faRImg) &&
      isImgReady(faLImg)
    ) {
      const idleFrames = getPlayerRigbyAnimFrames(slug, 'idle');
      const walkFrames = getPlayerRigbyAnimFrames(slug, 'walk');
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

      const hlx = entry.headLocal[0] * scale;
      const hly = -entry.headLocal[1] * scale;
      const neckX = hipX + hlx * cosT - hly * sinT;
      const neckY = hipY + hlx * sinT + hly * cosT;

      const srx = entry.shoulderRLocal[0] * scale;
      const sry = -entry.shoulderRLocal[1] * scale;
      const shoulderRX = hipX + srx * cosT - sry * sinT;
      const shoulderRY = hipY + srx * sinT + sry * cosT;

      const slx = entry.shoulderLLocal[0] * scale;
      const sly = -entry.shoulderLLocal[1] * scale;
      const shoulderLX = hipX + slx * cosT - sly * sinT;
      const shoulderLY = hipY + slx * sinT + sly * cosT;

      const p = deathPose.fallProgress;
      const lieThicknessY = 8.5 * p;
      const fallRot = deathPose.fallDir * deathPose.legAngleRad;
      const [tox, toy, tw, th] = entry.torsoBox;
      const [hox, hoy, hw, hh] = entry.headBox;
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
      drawPaintedIKArm(
        ctx,
        uaLImg,
        faLImg,
        shoulderLX,
        shoulderLY,
        shoulderLX + deathPose.farArmTargetX,
        shoulderLY + deathPose.farArmTargetY,
        scale,
        entry.upperArmLen ?? 14.0,
        entry.forearmLen ?? 14.0,
        koElbowBend,
        entry.uaPivot,
        entry.faPivot
      );

      // 3B. Piernas (idle / buckle / pies cerrados walk[7|6])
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
      drawPaintedIKArm(
        ctx,
        uaRImg,
        faRImg,
        shoulderRX,
        shoulderRY,
        shoulderRX + deathPose.nearArmTargetX,
        shoulderRY + deathPose.nearArmTargetY,
        scale,
        entry.upperArmLen ?? 14.0,
        entry.forearmLen ?? 14.0,
        koElbowBend,
        entry.uaPivot,
        entry.faPivot
      );

      ctx.restore();
      ctx.restore();

      ctx.imageSmoothingEnabled = prevSmooth;
      return true;
    }
  }

  // Fallback clásico 100 % retrocompatible (si no se pasa deathPose o aún cargan assets articulados)
  const sheetImg = getPlayerRigbySheetImage(slug);
  if (!isImgReady(sheetImg)) {
    return false;
  }
  const frame = getPlayerRigbyAnimFrames(slug, 'idle')[0];
  const [sx, sy, sw, sh] = frame.rect;
  const p = Number.isFinite(deathFallProgress)
    ? Math.max(0, Math.min(1, deathFallProgress))
    : 1;

  // Caída física de péndulo invertido: de pie (p = 0) hasta 100% plano (±90°, p = 1).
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

  // 2. Charquito pequeño y estático de sangre pixel-art orgánico solo al impactar el suelo (p >= 0.85)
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

  // 4. Un poquito de sangre estática pintada en la cabeza/sien al tocar el piso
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
