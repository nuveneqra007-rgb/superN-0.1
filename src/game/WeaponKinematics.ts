// =============================================================
// WeaponKinematics.ts — Cinemática 2-Bone IK (hombro -> codo -> mano),
// anclaje anatómico por protagonista, carga de arco, retroceso y
// proyección exacta de boca de cañón (Muzzle Tip) en mundo.
// =============================================================

import { CharacterId, frameMetaData } from './CharacterData';
import { PlayerFSMState } from './PlayerState';
import { WeaponType, getWeapon } from './WeaponData';
import { CarryPose, WeaponGripConfig, getWeaponGripConfig } from './WeaponGripData';
import {
  ArmAngleCell,
  getArmAtlasCell,
  quantizeAngle15Deg,
  snapAngleTo15Rad,
} from './ArmAtlasData';

export const MAX_AIM_ANGLE_RAD = (85 * Math.PI) / 180;

export function clampAimAngle(angle: number): number {
  if (!Number.isFinite(angle)) return 0;
  return Math.max(-MAX_AIM_ANGLE_RAD, Math.min(MAX_AIM_ANGLE_RAD, angle));
}

export interface PlatformFloorRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Resuelve la Y del suelo o plataforma más cercana debajo del luchador.
 */
export function resolveSupportFloorY(
  x: number,
  fighterY: number,
  platforms?: PlatformFloorRect[],
  defaultFloorY: number = 500
): number {
  let floorY = defaultFloorY;
  if (!platforms || platforms.length === 0) return floorY;
  const feetApproxY = fighterY + 28;
  for (const plat of platforms) {
    if (x >= plat.x - 12 && x <= plat.x + plat.w + 12 && plat.y >= feetApproxY - 14) {
      if (plat.y < floorY) {
        floorY = plat.y;
      }
    }
  }
  return floorY;
}

/**
 * Lee el ancla de hombro calibrada de gymrat_walk (frameMeta.json) en coordenadas locales del luchador.
 */
export function getGymratWalkShoulderAnchor(
  frameIndex: number,
  charW: number = 52,
  charH: number = 74
): Point2D | null {
  const walkMeta = (frameMetaData as Record<string, any>)['gymrat_walk'];
  if (!walkMeta?.frames || walkMeta.frames.length === 0) return null;
  const safeIdx = Math.max(0, Math.min(walkMeta.frames.length - 1, Math.floor(frameIndex)));
  const f = walkMeta.frames[safeIdx];
  if (typeof f?.shoulderX !== 'number' || typeof f?.shoulderY !== 'number') return null;
  const cellW = f.cellW || 280;
  const cellH = f.cellH || 400;
  const scaleX = charW / cellW;
  const scaleY = charH / cellH;
  return {
    x: -charW / 2 + f.shoulderX * scaleX,
    y: -charH / 2 + f.shoulderY * scaleY,
  };
}

export interface Point2D {
  x: number;
  y: number;
}

export interface CharacterSkeletonMetrics {
  characterId: CharacterId;
  shoulderOffset: Point2D;
  foregripShoulderOffset: Point2D;
  upperArmLen: number;
  forearmLen: number;
  sleeveColor: string;
  forearmColor: string;
  gloveColor: string;
  cuffColor: string;
  elbowBendDir: 1 | -1;
}

export const CHARACTER_SKELETON_METRICS: Record<CharacterId, CharacterSkeletonMetrics> = {
  ninja: {
    characterId: 'ninja',
    shoulderOffset: { x: 0, y: -7 },
    foregripShoulderOffset: { x: 3, y: -6 },
    upperArmLen: 12.5,
    forearmLen: 12.5,
    sleeveColor: '#1e293b',
    forearmColor: '#334155',
    gloveColor: '#1e293b',
    cuffColor: '#334155',
    elbowBendDir: 1,
  },
  gymrat: {
    characterId: 'gymrat',
    shoulderOffset: { x: -1, y: -10 },
    foregripShoulderOffset: { x: 3, y: -9 },
    upperArmLen: 14,
    forearmLen: 13.5,
    sleeveColor: '#d99b78',
    forearmColor: '#d99b78',
    gloveColor: '#d99b78',
    cuffColor: '#e2e8f0',
    elbowBendDir: 1,
  },
  santaclo: {
    characterId: 'santaclo',
    shoulderOffset: { x: 0, y: -6 },
    foregripShoulderOffset: { x: 3, y: -5 },
    upperArmLen: 13,
    forearmLen: 12.5,
    sleeveColor: '#dc2626',
    forearmColor: '#b91c1c',
    gloveColor: '#f8fafc',
    cuffColor: '#dc2626',
    elbowBendDir: 1,
  },
};

export type UnarmedArmPoseCol = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface UnarmedArmConfig {
  characterId: CharacterId;
  imageUrl: string;
  cols: number;
  rows: number;
  cellSize: number;
  shoulderPivotX: number;
  shoulderPivotY: number;
}

export const UNARMED_ARM_CONFIGS: Record<CharacterId, UnarmedArmConfig> = {
  ninja: {
    characterId: 'ninja',
    imageUrl: '/assets/sprites/player/ninja_unarmed_arms.png',
    cols: 8,
    rows: 2,
    cellSize: 64,
    shoulderPivotX: 32,
    shoulderPivotY: 32,
  },
  gymrat: {
    characterId: 'gymrat',
    imageUrl: '/assets/sprites/player/gymrat_unarmed_arms.png',
    cols: 8,
    rows: 2,
    cellSize: 64,
    shoulderPivotX: 32,
    shoulderPivotY: 32,
  },
  santaclo: {
    characterId: 'santaclo',
    imageUrl: '/assets/sprites/player/santaclo_unarmed_arms.png',
    cols: 8,
    rows: 2,
    cellSize: 64,
    shoulderPivotX: 32,
    shoulderPivotY: 32,
  },
};

export function resolveUnarmedArmCol(opts: {
  onGround: boolean;
  isWalking: boolean;
  isRunning: boolean;
  animFrame: number;
  unarmedGuardTicks?: number;
}): UnarmedArmPoseCol {
  if (!opts.onGround) return 7;
  if (opts.isRunning) {
    return (5 + (Math.abs(Math.floor(opts.animFrame / 2)) % 2)) as UnarmedArmPoseCol;
  }
  if (opts.isWalking) {
    return (2 + (Math.abs(Math.floor(opts.animFrame)) % 3)) as UnarmedArmPoseCol;
  }
  if ((opts.unarmedGuardTicks ?? 0) > 0) return 1;
  return 0;
}

export function getCharacterSkeletonMetrics(
  characterOrFaction?: string,
  name?: string
): CharacterSkeletonMetrics {
  const key = (characterOrFaction || '').toLowerCase();
  if (key === 'gymrat') return CHARACTER_SKELETON_METRICS.gymrat;
  if (key === 'santaclo' || key === 'santa' || (name && name.toUpperCase().includes('SANTA'))) {
    return CHARACTER_SKELETON_METRICS.santaclo;
  }
  return CHARACTER_SKELETON_METRICS.ninja;
}

export interface TwoBoneIKResult {
  shoulderX: number;
  shoulderY: number;
  elbowX: number;
  elbowY: number;
  handX: number;
  handY: number;
  clamped: boolean;
}

/**
 * Solver analítico de cinemática inversa de 2 segmentos (hombro -> codo -> mano).
 * bendDir = 1 flexiona el codo hacia abajo/atrás en coordenadas de pantalla (+Y hacia abajo).
 */
export function solveTwoBoneArmIK(
  shoulderX: number,
  shoulderY: number,
  targetX: number,
  targetY: number,
  upperLen: number,
  foreLen: number,
  bendDir: 1 | -1 = 1
): TwoBoneIKResult {
  const dx = targetX - shoulderX;
  const dy = targetY - shoulderY;
  const rawDist = Math.hypot(dx, dy);

  const minReach = Math.max(1.5, Math.abs(upperLen - foreLen) + 0.25);
  const maxReach = Math.max(minReach + 0.5, upperLen + foreLen - 0.05);

  const clampedDist = Math.max(minReach, Math.min(maxReach, rawDist));
  const clamped = rawDist > maxReach || rawDist < minReach;

  const baseAngle = rawDist > 1e-4 ? Math.atan2(dy, dx) : 0;
  const cosA = Math.max(
    -1,
    Math.min(
      1,
      (upperLen * upperLen + clampedDist * clampedDist - foreLen * foreLen) /
        (2 * upperLen * clampedDist)
    )
  );
  const offsetAngle = Math.acos(cosA);
  const shoulderAngle = baseAngle + bendDir * offsetAngle;

  const elbowX = shoulderX + Math.cos(shoulderAngle) * upperLen;
  const elbowY = shoulderY + Math.sin(shoulderAngle) * upperLen;

  const handX = shoulderX + Math.cos(baseAngle) * clampedDist;
  const handY = shoulderY + Math.sin(baseAngle) * clampedDist;

  return {
    shoulderX,
    shoulderY,
    elbowX,
    elbowY,
    handX,
    handY,
    clamped,
  };
}

export interface BowChargeMetrics {
  chargeTicks: number;
  chargeRatio: number;
  drawPullbackPx: number;
  damage: number;
  projectileSpeed: number;
}

/**
 * Calcula tensión de cuerda, retroceso de mano trasera (0..12px) y daño (15..50) para Bow.
 */
export function computeBowChargeMetrics(chargeTicks: number): BowChargeMetrics {
  const minCharge = 10;
  const maxCharge = 40;
  const clampedTicks = Math.max(0, chargeTicks);
  const ratio =
    clampedTicks <= 0
      ? 0
      : Math.min(1, Math.max(0, (clampedTicks - minCharge) / (maxCharge - minCharge)));
  return {
    chargeTicks: clampedTicks,
    chargeRatio: ratio,
    drawPullbackPx: ratio * 12,
    damage: Math.round(15 + ratio * 35),
    projectileSpeed: Math.round(620 + ratio * 340),
  };
}

/**
 * Curva de ángulo de ataque melee 1M según progreso normalizado (0..1).
 * Plan §2B: Prep -55° -> Elevación -80° -> Tajo +12° -> Remate +45° -> Retorno 0°
 */
export function getOneHandMeleeSwingAngle(progress01: number, baseAimAngle: number = 0): number {
  const t = Math.max(0, Math.min(1, progress01));
  const degToRad = Math.PI / 180;
  let localRad: number;
  if (t < 0.25) {
    const k = t / 0.25;
    localRad = (-55 + (-80 - -55) * k) * degToRad;
  } else if (t < 0.55) {
    const k = (t - 0.25) / 0.3;
    localRad = (-80 + (12 - -80) * k) * degToRad;
  } else if (t < 0.8) {
    const k = (t - 0.55) / 0.25;
    localRad = (12 + (45 - 12) * k) * degToRad;
  } else {
    const k = (t - 0.8) / 0.2;
    localRad = (45 + (0 - 45) * k) * degToRad;
  }
  return clampAimAngle(localRad + baseAimAngle * 0.45);
}

/**
 * Curva de ángulo de ataque melee pesado 2M según progreso normalizado (0..1).
 * Plan §2B: -15° -> -85° -> -100° -> +68° -> +28°
 */
export function getTwoHandHeavySwingAngle(progress01: number, baseAimAngle: number = 0): number {
  const t = Math.max(0, Math.min(1, progress01));
  const degToRad = Math.PI / 180;
  let localRad: number;
  if (t < 0.25) {
    const k = t / 0.25;
    localRad = (-15 + (-85 - -15) * k) * degToRad;
  } else if (t < 0.5) {
    const k = (t - 0.25) / 0.25;
    localRad = (-85 + (-100 - -85) * k) * degToRad;
  } else if (t < 0.78) {
    const k = (t - 0.5) / 0.28;
    localRad = (-100 + (68 - -100) * k) * degToRad;
  } else {
    const k = (t - 0.78) / 0.22;
    localRad = (68 + (28 - 68) * k) * degToRad;
  }
  return localRad + baseAimAngle * 0.3;
}

/**
 * Keyframes de mano para throw_up (5 cuadros, release en frame 2/3).
 */
export function getThrowUpHandPose(frameIndex: number): Point2D {
  const keyframes: Point2D[] = [
    { x: -6, y: -6 },
    { x: -4, y: -14 },
    { x: -2, y: -18 },
    { x: 18, y: -10 },
    { x: 13, y: -3 },
  ];
  const idx = Math.max(0, Math.min(keyframes.length - 1, Math.floor(frameIndex)));
  return keyframes[idx];
}

export interface ThrowablePoseFrame {
  handOffset: Point2D;
  armAngleDeg: number;
  itemAngleRad: number;
}

/**
 * Postura idle holding_throwable: mano principal cerca del pecho con el explosivo sobre el torso (Capa 2).
 */
export function getThrowableChestHoldPose(): ThrowablePoseFrame {
  return {
    handOffset: { x: 8, y: -2 },
    armAngleDeg: 30,
    itemAngleRad: -0.15,
  };
}

/**
 * Secuencia de 6 cuadros para arrojadizas (Granada / Molotov / Baseball):
 * Frames 0-1: Wind-up atrás, Frame 2 (cuadro 3): Release adelante, Frames 3-5: Follow-through a guardia.
 */
export function getThrowableThrowPose6(frameIndex: number): ThrowablePoseFrame {
  const frames: ThrowablePoseFrame[] = [
    { handOffset: { x: -8, y: -10 }, armAngleDeg: 225, itemAngleRad: -0.55 },
    { handOffset: { x: -11, y: -14 }, armAngleDeg: 210, itemAngleRad: -0.85 },
    { handOffset: { x: 14, y: -11 }, armAngleDeg: 330, itemAngleRad: 0.2 },
    { handOffset: { x: 16, y: -4 }, armAngleDeg: 0, itemAngleRad: 0.35 },
    { handOffset: { x: 13, y: 2 }, armAngleDeg: 15, itemAngleRad: 0.2 },
    { handOffset: { x: 9, y: 0 }, armAngleDeg: 30, itemAngleRad: -0.1 },
  ];
  const idx = Math.max(0, Math.min(frames.length - 1, Math.floor(frameIndex)));
  return frames[idx];
}

/**
 * Secuencia rápida de 3 cuadros para adherir C4 o Mina al suelo/pared antes de volver a guardia.
 */
export function getC4PlantPose3(frameIndex: number): ThrowablePoseFrame {
  const frames: ThrowablePoseFrame[] = [
    { handOffset: { x: 9, y: 1 }, armAngleDeg: 30, itemAngleRad: -0.1 },
    { handOffset: { x: 15, y: 10 }, armAngleDeg: 45, itemAngleRad: 0.35 },
    { handOffset: { x: 12, y: 4 }, armAngleDeg: 30, itemAngleRad: 0.05 },
  ];
  const idx = Math.max(0, Math.min(frames.length - 1, Math.floor(frameIndex)));
  return frames[idx];
}

export interface WeaponKinematicsInput {
  characterId?: CharacterId | string;
  characterName?: string;
  weaponType: WeaponType;
  aimAngle?: number;
  isAiming?: boolean;
  isAttacking?: boolean;
  attackProgress?: number; // 0..1
  recoilProgress?: number; // 0..1 (1 = justo al disparar, 0 = reposo)
  bowChargeTicks?: number;
  animTick?: number;
  animFrame?: number;
  isWalking?: boolean;
  isRunning?: boolean;
  isCrouching?: boolean;
  fsm?: PlayerFSMState;
  overrideHandPos?: Point2D;
  overrideWeaponAngle?: number;
  overrideArmAngleDeg?: number;
  fighterY?: number;
  groundY?: number;
  platforms?: PlatformFloorRect[];
  fighterX?: number;
}

export interface WeaponKinematicsResult {
  weaponType: WeaponType;
  grip: WeaponGripConfig;
  skeleton: CharacterSkeletonMetrics;
  clampedAimAngle: number;
  adjustedAimAngle: number;
  antiClipAdjusted: boolean;
  snappedAngleDeg: number;
  weaponAngle: number;
  shoulder: Point2D;
  elbow: Point2D;
  hand: Point2D;
  atlasHand: Point2D;
  armCell: ArmAngleCell;
  armDrawPos: Point2D;
  foregripShoulder?: Point2D;
  foregripElbow?: Point2D;
  foregripHand?: Point2D;
  forearmCell?: ArmAngleCell;
  forearmDrawPos?: Point2D;
  muzzleLocal: Point2D;
  recoilKickX: number;
  recoilRotRad: number;
  bowPullbackPx: number;
  vibrationOffset: Point2D;
  isTwoHanded: boolean;
}

function getPoseShoulderAndReach(
  carryPose: CarryPose,
  grip: WeaponGripConfig,
  clampedAim: number,
  isCrouching: boolean
): { shoulderLiftY: number; reachDist: number; forwardBiasX: number; baseHandYOffset: number } {
  const crouchY = isCrouching ? 8 : 0;

  // Elevación/descenso anatómico de hombro según ángulo de mira (-85°..+85°)
  let shoulderLiftY = 0;
  if (clampedAim < -0.35) {
    // [-85° .. -20°] sube -2..-4px
    const upRatio = Math.min(1, (-clampedAim - 0.35) / (MAX_AIM_ANGLE_RAD - 0.35));
    shoulderLiftY = -(2 + upRatio * 2);
  } else if (clampedAim > 0.35) {
    // [+20° .. +85°] baja +2..+3px
    const downRatio = Math.min(1, (clampedAim - 0.35) / (MAX_AIM_ANGLE_RAD - 0.35));
    shoulderLiftY = 2 + downRatio * 1;
  }

  let reachDist = 13.5;
  let forwardBiasX = 2;
  let baseHandYOffset = crouchY;

  if (carryPose === 'pistol') {
    reachDist = 14.5;
    forwardBiasX = 2;
  } else if (carryPose === 'rifle') {
    reachDist = grip.waistMountY ? 12 : grip.shoulderMountY ? 11.5 : 12.5;
    forwardBiasX = 2;
    if (grip.shoulderMountY) {
      baseHandYOffset += grip.shoulderMountY; // Bazooka: y - 6 sobre el hombro
    } else if (grip.waistMountY) {
      baseHandYOffset += grip.waistMountY; // M60: y + 2 a la cadera
    }
  } else if (carryPose === 'two_hand_heavy') {
    reachDist = 12.5;
    forwardBiasX = 1;
  } else if (carryPose === 'one_hand_blade' || carryPose === 'one_hand_blunt') {
    reachDist = 13.5;
    forwardBiasX = 2;
  } else {
    reachDist = 11.5;
  }

  return {
    shoulderLiftY: shoulderLiftY + crouchY,
    reachDist,
    forwardBiasX,
    baseHandYOffset,
  };
}

/**
 * Resuelve la cinemática completa (hombro, codo, muñeca, mano de apoyo y boca del cañón)
 * en coordenadas locales del personaje (origen (0,0) = centro del luchador, mirando a +X).
 */
export function computeWeaponKinematics(input: WeaponKinematicsInput): WeaponKinematicsResult {
  const skeleton = getCharacterSkeletonMetrics(input.characterId, input.characterName);
  const grip = getWeaponGripConfig(input.weaponType);
  const clampedAim = clampAimAngle(input.aimAngle ?? 0);
  const recoilT = Math.max(0, Math.min(1, input.recoilProgress ?? 0));

  const recoilKickPx = (grip.recoilKickX ?? 3) * recoilT;
  const recoilRot = (grip.recoilRotRad ?? -0.15) * recoilT;
  const bowMetrics = grip.isBow ? computeBowChargeMetrics(input.bowChargeTicks ?? 0) : null;
  const bowPullbackPx = bowMetrics ? bowMetrics.drawPullbackPx : 0;

  // Vibración motosierra ±1.5px al atacar
  let vibX = 0;
  let vibY = 0;
  if (grip.chainsawVibration && input.isAttacking) {
    const tick = input.animTick ?? 0;
    const amp = grip.chainsawVibration;
    vibX = Math.sin(tick * 1.9) * amp;
    vibY = Math.cos(tick * 2.5) * amp;
  }

  // Resolución de altura local del suelo para regla anti-clipping en armas largas
  const hasFloorRef =
    input.fighterY !== undefined &&
    (input.groundY !== undefined || (input.platforms && input.platforms.length > 0));
  const resolvedGroundY = hasFloorRef
    ? input.groundY ??
      resolveSupportFloorY(input.fighterX ?? 0, input.fighterY!, input.platforms, 500)
    : undefined;
  const maxLocalMuzzleY =
    resolvedGroundY !== undefined && input.fighterY !== undefined
      ? resolvedGroundY - input.fighterY - 3
      : Number.POSITIVE_INFINITY;

  const solveForAim = (effectiveAim: number, extraLiftY: number) => {
    const { shoulderLiftY, reachDist, forwardBiasX, baseHandYOffset } = getPoseShoulderAndReach(
      grip.carryPose,
      grip,
      effectiveAim,
      Boolean(input.isCrouching)
    );

    // Anclaje de hombro sincronizado con gymrat_walk cuando camina sin apuntar
    let baseShoulderX = skeleton.shoulderOffset.x;
    let baseShoulderY = skeleton.shoulderOffset.y;
    if (
      skeleton.characterId === 'gymrat' &&
      input.isWalking &&
      !input.isRunning &&
      !input.isCrouching &&
      input.animFrame !== undefined
    ) {
      const walkAnchor = getGymratWalkShoulderAnchor(input.animFrame);
      if (walkAnchor) {
        baseShoulderX = walkAnchor.x;
        baseShoulderY = walkAnchor.y;
      }
    }

    const shoulder: Point2D = {
      x: Math.round(baseShoulderX),
      y: Math.round(baseShoulderY + shoulderLiftY - extraLiftY),
    };

    let weaponAngle =
      input.overrideWeaponAngle ??
      (input.isAiming || input.isAttacking || recoilT > 0
        ? effectiveAim + recoilRot
        : grip.idleAngle);
    if (input.isAttacking && input.attackProgress !== undefined && input.overrideWeaponAngle === undefined) {
      if (grip.carryPose === 'one_hand_blade' || grip.carryPose === 'one_hand_blunt') {
        weaponAngle = getOneHandMeleeSwingAngle(input.attackProgress, effectiveAim);
      } else if (grip.carryPose === 'two_hand_heavy') {
        weaponAngle = getTwoHandHeavySwingAngle(input.attackProgress, effectiveAim);
      }
    }

    const desiredHandX =
      input.overrideHandPos?.x ??
      shoulder.x +
        forwardBiasX +
        Math.cos(effectiveAim) * reachDist -
        Math.cos(weaponAngle) * recoilKickPx +
        vibX;

    const desiredHandY =
      input.overrideHandPos?.y ??
      shoulder.y +
        4 +
        baseHandYOffset -
        extraLiftY +
        Math.sin(effectiveAim) * reachDist -
        Math.sin(weaponAngle) * recoilKickPx +
        vibY;

    const isTwoHanded =
      grip.carryPose === 'two_hand_heavy' ||
      grip.carryPose === 'rifle' ||
      (grip.foregripX !== undefined && grip.foregripY !== undefined);

    let hand: Point2D;
    let elbow: Point2D;
    let foregripHand: Point2D | undefined;
    let foregripElbow: Point2D | undefined;
    let foregripShoulder: Point2D | undefined;

    if (grip.isBow) {
      foregripShoulder = {
        x: Math.round(skeleton.foregripShoulderOffset.x),
        y: Math.round(skeleton.foregripShoulderOffset.y + shoulderLiftY - extraLiftY),
      };

      const frontIk = solveTwoBoneArmIK(
        foregripShoulder.x,
        foregripShoulder.y,
        desiredHandX,
        desiredHandY,
        skeleton.upperArmLen + 1.5,
        skeleton.forearmLen + 1.5,
        skeleton.elbowBendDir
      );

      hand =
        input.overrideHandPos !== undefined
          ? { x: desiredHandX, y: desiredHandY }
          : { x: frontIk.handX, y: frontIk.handY };
      foregripElbow = { x: frontIk.elbowX, y: frontIk.elbowY };

      const stringTargetX = hand.x - Math.cos(weaponAngle) * bowPullbackPx;
      const stringTargetY = hand.y - Math.sin(weaponAngle) * bowPullbackPx;

      const rearIk = solveTwoBoneArmIK(
        shoulder.x,
        shoulder.y,
        stringTargetX,
        stringTargetY,
        skeleton.upperArmLen,
        skeleton.forearmLen,
        skeleton.elbowBendDir
      );

      elbow = { x: rearIk.elbowX, y: rearIk.elbowY };
      foregripHand = { x: rearIk.handX, y: rearIk.handY };
    } else {
      const ik = solveTwoBoneArmIK(
        shoulder.x,
        shoulder.y,
        desiredHandX,
        desiredHandY,
        skeleton.upperArmLen,
        skeleton.forearmLen,
        skeleton.elbowBendDir
      );

      hand = { x: ik.handX, y: ik.handY };
      elbow = { x: ik.elbowX, y: ik.elbowY };

      if (isTwoHanded && grip.foregripX !== undefined && grip.foregripY !== undefined) {
        const localFx = (grip.foregripX - grip.gripX) * grip.drawW;
        const localFy = (grip.foregripY - grip.gripY) * grip.drawH;
        const cosA = Math.cos(weaponAngle);
        const sinA = Math.sin(weaponAngle);

        const targetFx = hand.x + localFx * cosA - localFy * sinA;
        const targetFy = hand.y + localFx * sinA + localFy * cosA;

        foregripShoulder = {
          x: Math.round(skeleton.foregripShoulderOffset.x),
          y: Math.round(skeleton.foregripShoulderOffset.y + shoulderLiftY - extraLiftY),
        };

        const foreIk = solveTwoBoneArmIK(
          foregripShoulder.x,
          foregripShoulder.y,
          targetFx,
          targetFy,
          skeleton.upperArmLen + 1.5,
          skeleton.forearmLen + 1.5,
          skeleton.elbowBendDir
        );

        foregripElbow = { x: foreIk.elbowX, y: foreIk.elbowY };
        foregripHand = { x: targetFx, y: targetFy };
      }
    }

    // Selección discreta de celda del Atlas 24 ángulos (múltiplos de 15°) sin ctx.rotate
    const rawArmRad =
      input.overrideArmAngleDeg !== undefined
        ? (input.overrideArmAngleDeg * Math.PI) / 180
        : Math.atan2(hand.y - shoulder.y, hand.x - shoulder.x);
    const snappedAngleDeg = quantizeAngle15Deg(rawArmRad);
    const armCell = getArmAtlasCell(skeleton.characterId, (snappedAngleDeg * Math.PI) / 180);
    const armDrawPos: Point2D = {
      x: Math.round(shoulder.x - armCell.shoulderPivotX),
      y: Math.round(shoulder.y - armCell.shoulderPivotY),
    };
    const atlasHand: Point2D =
      input.overrideHandPos !== undefined
        ? { x: Math.round(hand.x), y: Math.round(hand.y) }
        : {
            x: Math.round(shoulder.x + armCell.gripOffsetX - Math.cos(weaponAngle) * recoilKickPx + vibX),
            y: Math.round(shoulder.y + armCell.gripOffsetY - Math.sin(weaponAngle) * recoilKickPx + vibY),
          };

    let forearmCell: ArmAngleCell | undefined;
    let forearmDrawPos: Point2D | undefined;
    if (isTwoHanded && foregripShoulder && foregripHand) {
      const fRad = Math.atan2(foregripHand.y - foregripShoulder.y, foregripHand.x - foregripShoulder.x);
      forearmCell = getArmAtlasCell(skeleton.characterId, snapAngleTo15Rad(fRad));
      forearmDrawPos = {
        x: Math.round(foregripShoulder.x - forearmCell.shoulderPivotX),
        y: Math.round(foregripShoulder.y - forearmCell.shoulderPivotY),
      };
    }

    // Boca real calculada sobre el socket del arma para mantener paridad render <-> proyectil
    const localMuzzleX = grip.muzzleX ?? Math.max(8, (1 - grip.gripX) * grip.drawW);
    const localMuzzleY = grip.muzzleY ?? -1.5;
    const cosM = Math.cos(weaponAngle);
    const sinM = Math.sin(weaponAngle);

    const muzzleLocal: Point2D = {
      x: hand.x + localMuzzleX * cosM - localMuzzleY * sinM,
      y: hand.y + localMuzzleX * sinM + localMuzzleY * cosM,
    };

    return {
      effectiveAim,
      snappedAngleDeg,
      weaponAngle,
      shoulder,
      elbow,
      hand,
      atlasHand,
      armCell,
      armDrawPos,
      foregripShoulder,
      foregripElbow,
      foregripHand,
      forearmCell,
      forearmDrawPos,
      muzzleLocal,
      isTwoHanded,
    };
  };

  let adjustedAimAngle = clampedAim;
  let antiClipAdjusted = false;
  let solved = solveForAim(adjustedAimAngle, 0);

  // Regla anti-clipping: si un arma larga apunta hacia abajo/agachado y el cañón toca el suelo,
  // rotar gradualmente hacia arriba en incrementos de 15° (y elevar ligeramente el hombro) hasta librar el piso.
  if (Number.isFinite(maxLocalMuzzleY) && (grip.isLongBarrel || solved.muzzleLocal.y > maxLocalMuzzleY)) {
    const step15 = (15 * Math.PI) / 180;
    for (let step = 1; step <= 6 && solved.muzzleLocal.y > maxLocalMuzzleY; step++) {
      antiClipAdjusted = true;
      adjustedAimAngle = clampAimAngle(clampedAim - step * step15);
      const liftY = Math.min(4, step * 0.75);
      solved = solveForAim(adjustedAimAngle, liftY);
    }
  }

  return {
    weaponType: input.weaponType,
    grip,
    skeleton,
    clampedAimAngle: clampedAim,
    adjustedAimAngle,
    antiClipAdjusted,
    snappedAngleDeg: solved.snappedAngleDeg,
    weaponAngle: solved.weaponAngle,
    shoulder: solved.shoulder,
    elbow: solved.elbow,
    hand: solved.hand,
    atlasHand: solved.atlasHand,
    armCell: solved.armCell,
    armDrawPos: solved.armDrawPos,
    foregripShoulder: solved.foregripShoulder,
    foregripElbow: solved.foregripElbow,
    foregripHand: solved.foregripHand,
    forearmCell: solved.forearmCell,
    forearmDrawPos: solved.forearmDrawPos,
    muzzleLocal: solved.muzzleLocal,
    recoilKickX: recoilKickPx,
    recoilRotRad: recoilRot,
    bowPullbackPx,
    vibrationOffset: { x: vibX, y: vibY },
    isTwoHanded: solved.isTwoHanded,
  };
}

export interface WorldMuzzleParams {
  x: number;
  y: number;
  facingRight: boolean;
  aimAngle?: number;
  weaponType: WeaponType;
  characterId?: CharacterId | string;
  characterName?: string;
  isCrouching?: boolean;
  recoilProgress?: number;
  bowChargeTicks?: number;
  groundY?: number;
  platforms?: PlatformFloorRect[];
}

export interface WorldMuzzleResult extends Point2D {
  adjustedAimAngle: number;
  antiClipAdjusted: boolean;
  snappedAngleDeg: number;
}

/**
 * Proyecta la punta real del cañón / boca del arma en coordenadas del mundo
 * aplicando la regla anti-clipping contra suelo/plataformas y devolviendo el ángulo corregido
 * para que los proyectiles salgan exactamente desde la nueva posición del cañón.
 */
export function computeWeaponMuzzleWorld(params: WorldMuzzleParams): WorldMuzzleResult {
  const kin = computeWeaponKinematics({
    characterId: params.characterId,
    characterName: params.characterName,
    weaponType: params.weaponType,
    aimAngle: params.aimAngle ?? 0,
    isAiming: true,
    isCrouching: params.isCrouching,
    recoilProgress: params.recoilProgress,
    bowChargeTicks: params.bowChargeTicks,
    fighterX: params.x,
    fighterY: params.y,
    groundY: params.groundY,
    platforms: params.platforms,
  });

  const dir = params.facingRight ? 1 : -1;
  return {
    x: params.x + dir * kin.muzzleLocal.x,
    y: params.y + kin.muzzleLocal.y,
    adjustedAimAngle: kin.adjustedAimAngle,
    antiClipAdjusted: kin.antiClipAdjusted,
    snappedAngleDeg: kin.snappedAngleDeg,
  };
}

export interface WeaponKinematicsCoverageReport {
  total: number;
  covered: number;
  missing: WeaponType[];
}

export function checkWeaponKinematicsCoverage(
  weaponTypes: WeaponType[]
): WeaponKinematicsCoverageReport {
  const missing: WeaponType[] = [];
  for (const w of weaponTypes) {
    const grip = getWeaponGripConfig(w);
    const data = getWeapon(w);
    if (!grip || !data || typeof grip.muzzleX !== 'number') {
      missing.push(w);
    }
  }
  return {
    total: weaponTypes.length,
    covered: weaponTypes.length - missing.length,
    missing,
  };
}
