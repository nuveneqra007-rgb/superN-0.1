// =============================================================
// WeaponRenderer.ts — Renderizado modular en 4 capas (Capa 0..3)
// - Brazos modulares pixel-art en atlas de 24 ángulos (15°) sin ctx.rotate
// - Porte visible permanente (idle/walk/run/jump/crouch) + desenfunde/enfunde
// - Postura holding_throwable / throwing (6f) / planting_c4 (3f) en Capa 2
// - VFX de desenfundado en Capa 3 (destello 3x3-5x5 + líneas de movimiento)
// =============================================================

import { ArmAngleCell, getArmAtlasCell } from './ArmAtlasData';
import { CharacterHandProfile, CharacterHandStyle, CharacterId, HandAnchor } from './CharacterData';
import { PlayerFSMState, WeaponEquipState } from './PlayerState';
import { WeaponType, getWeapon, getWeaponBallisticType, isThrowableWeapon } from './WeaponData';
import { CarryPose, getWeaponGripConfig } from './WeaponGripData';
import {
  CharacterSkeletonMetrics,
  PlatformFloorRect,
  Point2D,
  UNARMED_ARM_CONFIGS,
  WeaponKinematicsResult,
  computeWeaponKinematics,
  getC4PlantPose3,
  getCharacterSkeletonMetrics,
  getGymratWalkShoulderAnchor,
  getThrowableChestHoldPose,
  getThrowableThrowPose6,
  resolveUnarmedArmCol,
} from './WeaponKinematics';

export type ArmAtlasImages = Partial<Record<CharacterId, HTMLImageElement | null>>;
export type UnarmedArmSheets = Partial<Record<CharacterId, HTMLImageElement | null>>;

export interface WeaponRenderPose {
  fsm: PlayerFSMState;
  animFrame: number;
  velocityY: number;
  onGround: boolean;
  isWalking: boolean;
  isRunning: boolean;
  isRolling: boolean;
  isCrouching: boolean;
  visualFacingRight?: boolean;
  fighterX?: number;
  fighterY?: number;
  platforms?: PlatformFloorRect[];
  getUpTicks?: number;
  pickupAnimTicks?: number;
  isUsingWeapon?: boolean;
  isAiming?: boolean;
  aimAngle?: number;
  weaponGuardTicks?: number;
  equipState?: WeaponEquipState;
  equipTransitionTicks?: number;
  debugGrip?: boolean;
  characterId?: string;
  characterName?: string;
  recoilProgress?: number;
  bowChargeTicks?: number;
  attackProgress?: number;
  isThrowing?: boolean;
  throwAnimFrame?: number;
  throwHasReleased?: boolean;
  isC4Planting?: boolean;
  c4PlantTicks?: number;
  isInteractingHideWeapon?: boolean;
  drawVfxTicks?: number;
  drawVfxOriginX?: number;
  drawVfxOriginY?: number;
  drawVfxTargetX?: number;
  drawVfxTargetY?: number;
  armAtlases?: ArmAtlasImages;
  unarmedArmSheets?: UnarmedArmSheets;
  unarmedGuardTicks?: number;
}

const POSE_OFFSET_BY_CARRY: Record<CarryPose, { x: number; y: number }> = {
  one_hand_blade: { x: 0, y: 0 },
  one_hand_blunt: { x: 0, y: 1 },
  two_hand_heavy: { x: -1, y: 1 },
  pistol: { x: 1, y: -1 },
  rifle: { x: -2, y: 2 },
  throwable: { x: -1, y: 2 },
};

/**
 * Determina si el arma debe ocultarse visualmente en este tick
 * (desarmado, rodada, interacción/escalera, cuadros 1-2 de drawing o cuadro 3+ de holstering).
 */
export function isWeaponVisuallyHidden(
  weaponType: WeaponType,
  pose: WeaponRenderPose,
  profile: CharacterHandProfile
): boolean {
  if (weaponType === WeaponType.Fists) return true;
  if (pose.isInteractingHideWeapon) return true;
  if (pose.isRolling && profile.hideOnRoll) return true;
  if (pose.fsm === PlayerFSMState.Dead) return true;
  if (pose.equipState === 'holstered') return true;
  if (pose.equipState === 'drawing') {
    // El arma aparece exactamente en el Cuadro 3 (tick/frame >= 2)
    return (pose.equipTransitionTicks ?? 2) < 2;
  }
  if (pose.equipState === 'holstering') {
    // Al enfundar, el arma desaparece en el Cuadro 3 (tick/frame >= 2)
    return (pose.equipTransitionTicks ?? 2) >= 2;
  }
  return false;
}

/**
 * Resuelve la posición y ángulo de la mano principal según el perfil del personaje y su pose.
 * Mantiene el arma equipada visible también en Idle, Walk, Run, Jump y Crouch.
 */
export function resolveHandAnchor(
  profile: CharacterHandProfile,
  pose: WeaponRenderPose
): HandAnchor | null {
  if (pose.isRolling && profile.hideOnRoll) {
    return null;
  }
  if (pose.isInteractingHideWeapon || pose.equipState === 'holstered') {
    return null;
  }
  if (pose.equipState === 'drawing' && (pose.equipTransitionTicks ?? 2) < 2) {
    return null;
  }
  if (pose.equipState === 'holstering' && (pose.equipTransitionTicks ?? 2) >= 2) {
    return null;
  }

  if (pose.fsm === PlayerFSMState.KnockedDown) {
    return { x: 4, y: 14, angle: -Math.PI / 2 };
  }

  if (pose.fsm === PlayerFSMState.GetUp) {
    const remaining = Math.max(0, pose.getUpTicks || 0);
    const progress = Math.min(1, Math.max(0, 1 - remaining / 16));
    return {
      x: profile.idle.x * progress + 4 * (1 - progress),
      y: profile.idle.y * progress + 14 * (1 - progress),
      angle: (-Math.PI / 2) * (1 - progress),
    };
  }

  if (pose.isCrouching) {
    return profile.crouch;
  }

  if (!pose.onGround) {
    return pose.velocityY < -40 ? profile.jump : profile.fall;
  }

  if (pose.isRunning && profile.run.length > 0) {
    const idx = Math.abs(Math.floor(pose.animFrame / 2)) % profile.run.length;
    return profile.run[idx];
  }

  if (pose.isWalking && profile.walk.length > 0) {
    const idx = Math.abs(Math.floor(pose.animFrame)) % profile.walk.length;
    return profile.walk[idx];
  }

  const breathY = Math.sin(pose.animFrame * 0.08) * 0.6;
  return {
    x: profile.idle.x,
    y: profile.idle.y + breathY,
    angle: profile.idle.angle,
  };
}

/**
 * Dibuja un brazo modular desde el Atlas único del personaje (24 ángulos x 15°)
 * usando selección discreta de celda y pixel-snapping, SIN ctx.rotate.
 */
export function drawModularArmFromAtlas(
  ctx: CanvasRenderingContext2D,
  atlasImg: HTMLImageElement | null | undefined,
  cell: ArmAngleCell,
  drawPos: Point2D
): boolean {
  if (!atlasImg || !atlasImg.complete || atlasImg.naturalWidth <= 0) {
    return false;
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    atlasImg,
    cell.sx,
    cell.sy,
    cell.sw,
    cell.sh,
    Math.round(drawPos.x),
    Math.round(drawPos.y),
    cell.sw,
    cell.sh
  );
  ctx.restore();
  return true;
}

/**
 * Dibuja el puño/guante envolvente sobre el punto de agarre de la empuñadura.
 */
export function drawGripHand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  style: CharacterHandStyle,
  scale: number = 1
): void {
  const r = style.radius * scale;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  ctx.fillStyle = style.cuffColor;
  ctx.fillRect(-r * 1.15, -r * 0.55, r * 0.75, r * 1.1);

  ctx.fillStyle = style.gloveColor;
  ctx.strokeStyle = style.borderColor;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.arc(r * 0.2, -r * 0.28, r * 0.42, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Respaldo vectorial 2-Bone IK en caso de que el atlas aún no haya cargado.
 */
export function drawIKArmSegment(
  ctx: CanvasRenderingContext2D,
  shoulder: Point2D,
  elbow: Point2D,
  hand: Point2D,
  skeleton: CharacterSkeletonMetrics,
  style: CharacterHandStyle,
  handScale: number = 1
): void {
  const armWidth = Math.max(4.4, style.radius * 1.42 * handScale);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeStyle = style.borderColor;
  ctx.lineWidth = armWidth + 2.0;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y);
  ctx.lineTo(elbow.x, elbow.y);
  ctx.lineTo(hand.x, hand.y);
  ctx.stroke();

  ctx.strokeStyle = skeleton.sleeveColor;
  ctx.lineWidth = armWidth;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y);
  ctx.lineTo(elbow.x, elbow.y);
  ctx.stroke();

  ctx.strokeStyle = skeleton.forearmColor;
  ctx.lineWidth = Math.max(3.6, armWidth * 0.9);
  ctx.beginPath();
  ctx.moveTo(elbow.x, elbow.y);
  ctx.lineTo(hand.x, hand.y);
  ctx.stroke();

  drawGripHand(ctx, hand.x, hand.y, style, handScale);

  ctx.restore();
}

/**
 * Dibuja un arma en una coordenada/ángulo específico usando su pivote real (gripX, gripY).
 */
export function renderWeaponAtHand(
  ctx: CanvasRenderingContext2D,
  weaponImg: HTMLImageElement,
  weaponType: WeaponType,
  profile: CharacterHandProfile,
  handX: number,
  handY: number,
  angle: number,
  options?: {
    scale?: number;
    includeForegrip?: boolean;
    debugGrip?: boolean;
    bowPullbackPx?: number;
    drawHands?: boolean;
  }
): void {
  const grip = getWeaponGripConfig(weaponType);
  const offsetX = -grip.gripX * grip.drawW;
  const offsetY = -grip.gripY * grip.drawH;
  const scale = options?.scale ?? 1;
  const drawHands = options?.drawHands ?? true;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(handX), Math.round(handY));
  ctx.rotate(angle);
  if (scale !== 1) {
    ctx.scale(scale, scale);
  }

  if (grip.isBow && (options?.bowPullbackPx ?? 0) > 0.2) {
    const pull = options!.bowPullbackPx!;
    const topY = -grip.drawH * 0.42;
    const botY = grip.drawH * 0.42;
    const nockX = -pull;
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-2, topY);
    ctx.lineTo(nockX, 0);
    ctx.lineTo(-2, botY);
    ctx.stroke();

    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(nockX, 0);
    ctx.lineTo(grip.muzzleX + 4, 0);
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(grip.muzzleX + 6, 0);
    ctx.lineTo(grip.muzzleX + 1, -2.2);
    ctx.lineTo(grip.muzzleX + 1, 2.2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.drawImage(weaponImg, Math.round(offsetX), Math.round(offsetY), grip.drawW, grip.drawH);

  if (drawHands) {
    drawGripHand(ctx, 0, 0, profile.handStyle, 1);
  }

  const showForegrip = options?.includeForegrip ?? true;
  if (showForegrip && grip.foregripX !== undefined && grip.foregripY !== undefined) {
    const fx = (grip.foregripX - grip.gripX) * grip.drawW;
    const fy = (grip.foregripY - grip.gripY) * grip.drawH;
    if (drawHands && !grip.isBow) {
      drawGripHand(ctx, fx, fy, profile.handStyle, 0.86);
    }

    if (options?.debugGrip) {
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(fx - 1.5, fy - 1.5, 3, 3);
    }
  }

  if (options?.debugGrip) {
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(-1.5, -1.5, 3, 3);
  }

  ctx.restore();
}

/**
 * Dibuja la retícula / línea de mira o arco parabólico desde la boca exacta del cañón.
 */
function renderAimReticle(
  ctx: CanvasRenderingContext2D,
  weaponType: WeaponType,
  muzzleX: number,
  muzzleY: number,
  aimAngle: number
): void {
  const ballistic = getWeaponBallisticType(weaponType);

  ctx.save();

  if (ballistic === 'grenade_launcher' || ballistic === 'arrow' || ballistic === 'flare') {
    const wpn = getWeapon(weaponType);
    const speed = wpn.projectileSpeed || (ballistic === 'arrow' ? 760 : 540);
    const grav = ballistic === 'grenade_launcher' ? 540 : ballistic === 'arrow' ? 300 : 220;
    const elev = ballistic === 'grenade_launcher' ? -0.28 : ballistic === 'arrow' ? -0.06 : -0.08;
    const launchAngle = aimAngle + elev;
    const vx = speed * Math.cos(launchAngle);
    const vy = speed * Math.sin(launchAngle);

    ctx.fillStyle = ballistic === 'flare' ? 'rgba(239, 68, 68, 0.78)' : 'rgba(250, 204, 21, 0.75)';
    for (let step = 1; step <= 8; step++) {
      const t = step * 0.065;
      const px = muzzleX + vx * t;
      const py = muzzleY + vy * t + 0.5 * grav * t * t;
      const r = Math.max(1.2, 2.6 - step * 0.16);
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  const isLaserSight = ballistic === 'sniper_pierce' || ballistic === 'laser_beam';
  const sightLen = isLaserSight ? 250 : 155;
  const endX = muzzleX + Math.cos(aimAngle) * sightLen;
  const endY = muzzleY + Math.sin(aimAngle) * sightLen;

  if (isLaserSight) {
    ctx.strokeStyle = ballistic === 'laser_beam' ? 'rgba(34, 211, 238, 0.65)' : 'rgba(239, 68, 68, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(muzzleX, muzzleY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.fillStyle = ballistic === 'laser_beam' ? '#22d3ee' : '#ef4444';
    ctx.beginPath();
    ctx.arc(endX, endY, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(muzzleX, muzzleY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(endX - 4, endY);
    ctx.lineTo(endX + 4, endY);
    ctx.moveTo(endX, endY - 4);
    ctx.lineTo(endX, endY + 4);
    ctx.stroke();
  }

  ctx.restore();
}

function getAtlasImageForCharacter(
  armAtlases: ArmAtlasImages | undefined,
  characterId: CharacterId
): HTMLImageElement | null {
  if (!armAtlases) return null;
  return armAtlases[characterId] ?? null;
}

function resolveCarryPoseKinematicsOptions(
  weaponType: WeaponType,
  profile: CharacterHandProfile,
  pose: WeaponRenderPose
): {
  aimAngle: number;
  overrideHandPos?: Point2D;
  overrideWeaponAngle?: number;
  overrideArmAngleDeg?: number;
  hideWeaponItem?: boolean;
  scale: number;
} {
  const grip = getWeaponGripConfig(weaponType);
  const pickupT = Math.min(1, Math.max(0, (pose.pickupAnimTicks || 0) / 6));
  const pickupScale = 1 + 0.14 * pickupT;
  const pickupAngle = -0.25 * pickupT;

  // Estados específicos de Arrojadizas y C4 (Capa 2)
  if (isThrowableWeapon(weaponType)) {
    const isPlanting = Boolean(pose.isC4Planting) || pose.equipState === 'planting_c4';
    if (isPlanting) {
      const f = Math.min(2, Math.max(0, pose.c4PlantTicks ?? 0));
      const c4Pose = getC4PlantPose3(f);
      return {
        aimAngle: 0,
        overrideArmAngleDeg: c4Pose.armAngleDeg,
        overrideHandPos: {
          x: c4Pose.handOffset.x,
          y: c4Pose.handOffset.y + (pose.isCrouching ? 8 : 0),
        },
        overrideWeaponAngle: c4Pose.itemAngleRad,
        hideWeaponItem: f >= 2,
        scale: 0.92,
      };
    }

    if (pose.isThrowing || pose.equipState === 'throwing') {
      const f = Math.min(5, Math.max(0, pose.throwAnimFrame ?? 0));
      const thPose = getThrowableThrowPose6(f);
      return {
        aimAngle: 0,
        overrideArmAngleDeg: thPose.armAngleDeg,
        overrideHandPos: {
          x: thPose.handOffset.x,
          y: thPose.handOffset.y + (pose.isCrouching ? 8 : 0),
        },
        overrideWeaponAngle: thPose.itemAngleRad,
        hideWeaponItem: Boolean(pose.throwHasReleased) || f >= 2,
        scale: 0.92,
      };
    }

    // Idle / Caminata / Guardia cerca del pecho (holding_throwable): postura fija neutral, no usa aimAngle
    const chestPose = getThrowableChestHoldPose();
    const walkBob = pose.isWalking ? Math.sin(pose.animFrame * 0.9) * 1.2 : 0;
    return {
      aimAngle: 0,
      overrideArmAngleDeg: chestPose.armAngleDeg,
      overrideHandPos: {
        x: chestPose.handOffset.x,
        y: chestPose.handOffset.y + walkBob + (pose.isCrouching ? 8 : 0),
      },
      overrideWeaponAngle: chestPose.itemAngleRad + pickupAngle,
      scale: 0.95 * pickupScale,
    };
  }

  // Modo apuntado o ataque activo: activa los brazos modulares de 24 ángulos (15°) hacia aimAngle
  if (pose.isAiming || pose.isUsingWeapon) {
    return {
      aimAngle: pose.aimAngle ?? 0,
      scale: pickupScale,
    };
  }

  // Postura neutral fija al caminar / correr / quieto con arma desenfundada (NO usa los 24 ángulos de mira)
  const walkPhase = pose.animFrame * 1.05;
  if (grip.walkStance === 'firearm_upright') {
    const isPistolCarry = grip.carryPose === 'pistol';
    const baseTilt = isPistolCarry
      ? 0.56
      : grip.shoulderMountY
      ? -0.08
      : grip.isBow
      ? 0.12
      : 0.28;
    const bobAngle = pose.isRunning
      ? Math.sin(walkPhase) * 0.06
      : pose.isWalking
      ? Math.sin(walkPhase) * 0.035
      : Math.sin(pose.animFrame * 0.08) * 0.015;
    const neutralAngle = baseTilt + bobAngle + pickupAngle;
    return {
      aimAngle: baseTilt,
      overrideArmAngleDeg: isPistolCarry ? 45 : 30,
      overrideWeaponAngle: neutralAngle,
      scale: pickupScale,
    };
  }

  // Armas cuerpo a cuerpo: porte neutral apuntando hacia abajo/suelo con balanceo suave al caminar
  const anchor = resolveHandAnchor(profile, pose);
  const carryOffset = POSE_OFFSET_BY_CARRY[grip.carryPose];
  const meleeSwing = pose.isRunning
    ? Math.sin(walkPhase) * 0.22
    : pose.isWalking
    ? Math.sin(walkPhase) * 0.14
    : Math.sin(pose.animFrame * 0.08) * 0.025;
  const baseMeleeCarryAngle = grip.carryPose === 'two_hand_heavy' ? 0.34 : 0.62;

  return {
    aimAngle: baseMeleeCarryAngle,
    overrideArmAngleDeg: grip.carryPose === 'two_hand_heavy' ? 30 : 60,
    overrideHandPos: anchor
      ? {
          x: anchor.x + carryOffset.x,
          y: anchor.y + carryOffset.y + (pose.isWalking ? Math.abs(Math.sin(walkPhase)) * 1.2 : 0),
        }
      : undefined,
    overrideWeaponAngle: baseMeleeCarryAngle + pickupAngle + meleeSwing,
    scale: pickupScale,
  };
}

/**
 * Calcula la cinemática modular unificada para todas las capas de un luchador.
 */
export function computeRenderWeaponKinematics(
  weaponType: WeaponType,
  profile: CharacterHandProfile,
  pose: WeaponRenderPose,
  explicitOptions?: {
    overrideHandPos?: Point2D;
    overrideWeaponAngle?: number;
    isAttacking?: boolean;
  }
): {
  kin: WeaponKinematicsResult;
  hideWeaponItem: boolean;
  scale: number;
} {
  const carryOpts = resolveCarryPoseKinematicsOptions(weaponType, profile, pose);
  const kin = computeWeaponKinematics({
    characterId: pose.characterId ?? profile.characterId,
    characterName: pose.characterName,
    weaponType,
    aimAngle: carryOpts.aimAngle,
    isAiming: Boolean(pose.isAiming),
    isAttacking: explicitOptions?.isAttacking,
    attackProgress: pose.attackProgress,
    recoilProgress: pose.recoilProgress ?? 0,
    bowChargeTicks: pose.bowChargeTicks ?? 0,
    animTick: pose.animFrame,
    animFrame: pose.animFrame,
    isWalking: pose.isWalking,
    isRunning: pose.isRunning,
    isCrouching: pose.isCrouching,
    fsm: pose.fsm,
    overrideHandPos: explicitOptions?.overrideHandPos ?? carryOpts.overrideHandPos,
    overrideWeaponAngle: explicitOptions?.overrideWeaponAngle ?? carryOpts.overrideWeaponAngle,
    overrideArmAngleDeg: carryOpts.overrideArmAngleDeg,
    fighterX: pose.fighterX,
    fighterY: pose.fighterY,
    platforms: pose.platforms,
  });

  return {
    kin,
    hideWeaponItem: Boolean(carryOpts.hideWeaponItem),
    scale: carryOpts.scale,
  };
}

/**
 * Capa 0 (detrás del torso):
 * - Mirando a la derecha (+X): dibuja brazo secundario de apoyo (2 manos) detrás del cuerpo.
 * - Mirando a la izquierda (-X): dibuja brazo principal + arma detrás del cuerpo
 *   (EXCEPTO arrojadizas/C4 que permanecen siempre en Capa 2 sobre el torso).
 */
export function renderFighterWeaponLayer0(
  ctx: CanvasRenderingContext2D,
  weaponImg: HTMLImageElement | null,
  weaponType: WeaponType,
  profile: CharacterHandProfile,
  pose: WeaponRenderPose,
  kinResult?: { kin: WeaponKinematicsResult; hideWeaponItem: boolean; scale: number }
): void {
  if (isWeaponVisuallyHidden(weaponType, pose, profile)) return;
  const resolved = kinResult ?? computeRenderWeaponKinematics(weaponType, profile, pose);
  const { kin, hideWeaponItem, scale } = resolved;
  const facingRight = pose.visualFacingRight ?? true;
  const atlasImg = getAtlasImageForCharacter(pose.armAtlases, kin.skeleton.characterId);
  const isThrowable = isThrowableWeapon(weaponType);

  if (facingRight) {
    // Brazo trasero / apoyo detrás del torso al mirar a la derecha
    if (kin.isTwoHanded && kin.foregripShoulder && kin.forearmCell && kin.forearmDrawPos) {
      const drawn = drawModularArmFromAtlas(ctx, atlasImg, kin.forearmCell, kin.forearmDrawPos);
      if (!drawn && kin.foregripElbow && kin.foregripHand) {
        drawIKArmSegment(
          ctx,
          kin.foregripShoulder,
          kin.foregripElbow,
          kin.foregripHand,
          kin.skeleton,
          profile.handStyle,
          0.88
        );
      }
    }
    return;
  }

  // Mirando a la izquierda (-X): arrojadizas siempre van en Capa 2
  if (isThrowable) return;

  // Arma y brazo principal en Capa 0 (detrás del cuerpo) al mirar a la izquierda
  const atlasDrawn = drawModularArmFromAtlas(ctx, atlasImg, kin.armCell, kin.armDrawPos);
  if (!atlasDrawn) {
    const rearHandPos = kin.grip.isBow && kin.foregripHand ? kin.foregripHand : kin.hand;
    drawIKArmSegment(ctx, kin.shoulder, kin.elbow, rearHandPos, kin.skeleton, profile.handStyle, 1);
  }

  if (weaponImg && !hideWeaponItem) {
    const gripPos = atlasDrawn ? kin.atlasHand : kin.hand;
    renderWeaponAtHand(ctx, weaponImg, weaponType, profile, gripPos.x, gripPos.y, kin.weaponAngle, {
      scale,
      includeForegrip: false,
      debugGrip: pose.debugGrip,
      bowPullbackPx: kin.bowPullbackPx,
      drawHands: !atlasDrawn && !kin.grip.isBow,
    });
  }
}

/**
 * Capa 2 (frente al torso):
 * - Mirando a la derecha (+X): dibuja brazo principal 15° + arma/arrojadiza + retícula.
 * - Mirando a la izquierda (-X): dibuja arrojadizas/C4 en Capa 2 (siempre visibles sobre el torso)
 *   o el brazo delantero de apoyo en armas de 2 manos + retícula.
 */
export function renderFighterWeaponLayer2(
  ctx: CanvasRenderingContext2D,
  weaponImg: HTMLImageElement | null,
  weaponType: WeaponType,
  profile: CharacterHandProfile,
  pose: WeaponRenderPose,
  kinResult?: { kin: WeaponKinematicsResult; hideWeaponItem: boolean; scale: number },
  options?: { hideReticle?: boolean }
): WeaponKinematicsResult | null {
  if (isWeaponVisuallyHidden(weaponType, pose, profile)) return null;
  const resolved = kinResult ?? computeRenderWeaponKinematics(weaponType, profile, pose);
  const { kin, hideWeaponItem, scale } = resolved;
  const facingRight = pose.visualFacingRight ?? true;
  const atlasImg = getAtlasImageForCharacter(pose.armAtlases, kin.skeleton.characterId);
  const isThrowable = isThrowableWeapon(weaponType);

  if (pose.isAiming && !options?.hideReticle) {
    renderAimReticle(ctx, weaponType, kin.muzzleLocal.x, kin.muzzleLocal.y, kin.adjustedAimAngle);
  }

  if (facingRight || isThrowable) {
    const atlasDrawn = drawModularArmFromAtlas(ctx, atlasImg, kin.armCell, kin.armDrawPos);
    if (!atlasDrawn) {
      const rearHandPos = kin.grip.isBow && kin.foregripHand ? kin.foregripHand : kin.hand;
      drawIKArmSegment(ctx, kin.shoulder, kin.elbow, rearHandPos, kin.skeleton, profile.handStyle, 1);
    }

    if (weaponImg && !hideWeaponItem) {
      const gripPos = atlasDrawn ? kin.atlasHand : kin.hand;
      renderWeaponAtHand(ctx, weaponImg, weaponType, profile, gripPos.x, gripPos.y, kin.weaponAngle, {
        scale,
        includeForegrip: false,
        debugGrip: pose.debugGrip,
        bowPullbackPx: kin.bowPullbackPx,
        drawHands: !atlasDrawn && !kin.grip.isBow,
      });
    }

    // Para el arco mirando a la derecha, mano delantera sostiene cuerpo del arco al frente
    if (facingRight && kin.grip.isBow && kin.foregripShoulder && kin.forearmCell && kin.forearmDrawPos) {
      const fDrawn = drawModularArmFromAtlas(ctx, atlasImg, kin.forearmCell, kin.forearmDrawPos);
      if (!fDrawn && kin.foregripElbow) {
        drawIKArmSegment(
          ctx,
          kin.foregripShoulder,
          kin.foregripElbow,
          kin.hand,
          kin.skeleton,
          profile.handStyle,
          0.88
        );
      }
    }
  } else {
    // Mirando a la izquierda (-X) con arma de 2 manos: mano de apoyo en Capa 2 (frente)
    if (kin.isTwoHanded && kin.foregripShoulder && kin.forearmCell && kin.forearmDrawPos) {
      const fDrawn = drawModularArmFromAtlas(ctx, atlasImg, kin.forearmCell, kin.forearmDrawPos);
      if (!fDrawn && kin.foregripElbow && kin.foregripHand) {
        drawIKArmSegment(
          ctx,
          kin.foregripShoulder,
          kin.foregripElbow,
          kin.grip.isBow ? kin.hand : kin.foregripHand,
          kin.skeleton,
          profile.handStyle,
          0.88
        );
      }
    }
  }

  if (pose.debugGrip) {
    ctx.save();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(kin.shoulder.x - 1.5, kin.shoulder.y - 1.5, 3, 3);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(kin.atlasHand.x - 1.5, kin.atlasHand.y - 1.5, 3, 3);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(kin.muzzleLocal.x - 2, kin.muzzleLocal.y - 2, 4, 4);
    ctx.restore();
  }

  return kin;
}

/**
 * Capa 3 (por encima de cuerpo, brazos y arma):
 * Destello blanco/amarillo pálido de 3x3 o 5x5 px en (gripX, gripY)
 * + 2-3 líneas de movimiento blancas desde cintura/espalda hasta la mano,
 * disparado exclusivamente en el Cuadro 3 del desenfundado durante 1-2 frames.
 */
export function renderFighterDrawVfxLayer3(
  ctx: CanvasRenderingContext2D,
  pose: WeaponRenderPose,
  kin?: WeaponKinematicsResult | null
): void {
  const ticks = pose.drawVfxTicks ?? 0;
  if (ticks <= 0) return;

  const targetX = Math.round(kin?.atlasHand.x ?? pose.drawVfxTargetX ?? 10);
  const targetY = Math.round(kin?.atlasHand.y ?? pose.drawVfxTargetY ?? -4);
  const originX = Math.round(pose.drawVfxOriginX ?? -6);
  const originY = Math.round(pose.drawVfxOriginY ?? 8);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // 2-3 líneas rápidas de movimiento pixel-art desde cintura/espalda al socket
  const lineOffsets = [
    { ox: -1, oy: -2, tx: -1, ty: -1 },
    { ox: 0, oy: 0, tx: 0, ty: 0 },
    { ox: 1, oy: 2, tx: -2, ty: 1 },
  ];
  for (let i = 0; i < lineOffsets.length; i++) {
    const o = lineOffsets[i];
    ctx.strokeStyle = i === 1 ? '#ffffff' : '#fef08a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(originX + o.ox, originY + o.oy);
    ctx.lineTo(targetX + o.tx, targetY + o.ty);
    ctx.stroke();
  }

  // Destello pixel-art 5x5 en frame 1 (ticks >= 2) y 3x3 en frame 2 (ticks === 1)
  if (ticks >= 2) {
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(targetX - 2, targetY - 2, 5, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(targetX - 1, targetY - 1, 3, 3);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(targetX - 1, targetY - 1, 3, 3);
  }

  ctx.restore();
}

/**
 * Renderiza arma + brazo modular (usado en secuencias de disparo/ataque y compatibilidad).
 */
export function renderWeaponWithKinematics(
  ctx: CanvasRenderingContext2D,
  weaponImg: HTMLImageElement | null,
  weaponType: WeaponType,
  profile: CharacterHandProfile,
  pose: WeaponRenderPose,
  options?: {
    overrideHandPos?: Point2D;
    overrideWeaponAngle?: number;
    scale?: number;
    hideReticle?: boolean;
    isAttacking?: boolean;
  }
): WeaponKinematicsResult {
  const kin = computeWeaponKinematics({
    characterId: pose.characterId ?? profile.characterId,
    characterName: pose.characterName,
    weaponType,
    aimAngle: pose.aimAngle ?? 0,
    isAiming: Boolean(pose.isAiming),
    isAttacking: options?.isAttacking,
    attackProgress: pose.attackProgress,
    recoilProgress: pose.recoilProgress ?? 0,
    bowChargeTicks: pose.bowChargeTicks ?? 0,
    animTick: pose.animFrame,
    animFrame: pose.animFrame,
    isWalking: pose.isWalking,
    isRunning: pose.isRunning,
    isCrouching: pose.isCrouching,
    fsm: pose.fsm,
    overrideHandPos: options?.overrideHandPos,
    overrideWeaponAngle: options?.overrideWeaponAngle,
    fighterX: pose.fighterX,
    fighterY: pose.fighterY,
    platforms: pose.platforms,
  });

  if (pose.isAiming && !options?.hideReticle) {
    renderAimReticle(ctx, weaponType, kin.muzzleLocal.x, kin.muzzleLocal.y, kin.adjustedAimAngle);
  }

  const atlasImg = getAtlasImageForCharacter(pose.armAtlases, kin.skeleton.characterId);
  const atlasDrawn = drawModularArmFromAtlas(ctx, atlasImg, kin.armCell, kin.armDrawPos);

  if (!atlasDrawn) {
    const rearHandPos = kin.grip.isBow && kin.foregripHand ? kin.foregripHand : kin.hand;
    drawIKArmSegment(ctx, kin.shoulder, kin.elbow, rearHandPos, kin.skeleton, profile.handStyle, 1);
  }

  if (weaponImg) {
    const gripPos = atlasDrawn ? kin.atlasHand : kin.hand;
    renderWeaponAtHand(ctx, weaponImg, weaponType, profile, gripPos.x, gripPos.y, kin.weaponAngle, {
      scale: options?.scale ?? 1,
      includeForegrip: false,
      debugGrip: pose.debugGrip,
      bowPullbackPx: kin.bowPullbackPx,
      drawHands: !atlasDrawn && !kin.grip.isBow,
    });
  }

  if (kin.isTwoHanded && kin.foregripShoulder && kin.forearmCell && kin.forearmDrawPos) {
    const fDrawn = drawModularArmFromAtlas(ctx, atlasImg, kin.forearmCell, kin.forearmDrawPos);
    if (!fDrawn && kin.foregripElbow && kin.foregripHand) {
      const frontHandPos = kin.grip.isBow ? kin.hand : kin.foregripHand;
      drawIKArmSegment(
        ctx,
        kin.foregripShoulder,
        kin.foregripElbow,
        frontHandPos,
        kin.skeleton,
        profile.handStyle,
        0.88
      );
    }
  }

  if (pose.debugGrip) {
    ctx.save();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(kin.shoulder.x - 1.5, kin.shoulder.y - 1.5, 3, 3);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(kin.atlasHand.x - 1.5, kin.atlasHand.y - 1.5, 3, 3);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(kin.muzzleLocal.x - 2, kin.muzzleLocal.y - 2, 4, 4);
    ctx.restore();
  }

  return kin;
}

/**
 * Dibuja el arma equipada en todo momento salvo desarmado, rodada, interacción
 * o cuadros ocultos de desenfunde/enfunde.
 */
export function renderEquippedWeaponIdle(
  ctx: CanvasRenderingContext2D,
  weaponImg: HTMLImageElement,
  weaponType: WeaponType,
  profile: CharacterHandProfile,
  pose: WeaponRenderPose
): void {
  if (isWeaponVisuallyHidden(weaponType, pose, profile)) {
    return;
  }

  const resolved = computeRenderWeaponKinematics(weaponType, profile, pose);
  renderFighterWeaponLayer2(ctx, weaponImg, weaponType, profile, pose, resolved, {
    hideReticle: !pose.isAiming,
  });
}

function drawUnarmedArmCell(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement | null | undefined,
  characterId: CharacterId,
  col: number,
  row: 0 | 1,
  shoulderX: number,
  shoulderY: number
): boolean {
  if (!sheet || !sheet.complete || sheet.naturalWidth <= 0) {
    return false;
  }
  const cfg = UNARMED_ARM_CONFIGS[characterId];
  const sx = col * cfg.cellSize;
  const sy = row * cfg.cellSize;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    sheet,
    sx,
    sy,
    cfg.cellSize,
    cfg.cellSize,
    Math.round(shoulderX - cfg.shoulderPivotX),
    Math.round(shoulderY - cfg.shoulderPivotY),
    cfg.cellSize,
    cfg.cellSize
  );
  ctx.restore();
  return true;
}

function resolveUnarmedShoulderPositions(
  pose: WeaponRenderPose,
  skeleton: CharacterSkeletonMetrics
): { back: Point2D; front: Point2D } {
  const crouchY = pose.isCrouching ? 8 : 0;
  let frontX = skeleton.shoulderOffset.x;
  let frontY = skeleton.shoulderOffset.y;
  if (
    skeleton.characterId === 'gymrat' &&
    pose.isWalking &&
    !pose.isRunning &&
    !pose.isCrouching
  ) {
    const walkAnchor = getGymratWalkShoulderAnchor(pose.animFrame);
    if (walkAnchor) {
      frontX = walkAnchor.x;
      frontY = walkAnchor.y;
    }
  }
  const breathY = !pose.isWalking && !pose.isRunning && pose.onGround ? Math.sin(pose.animFrame * 0.08) * 0.5 : 0;
  return {
    back: {
      x: Math.round(skeleton.foregripShoulderOffset.x),
      y: Math.round(skeleton.foregripShoulderOffset.y + crouchY + breathY),
    },
    front: {
      x: Math.round(frontX),
      y: Math.round(frontY + crouchY + breathY),
    },
  };
}

/**
 * Capa 0 desarmado (Puños): dibuja el brazo lejano (row 0) detrás del cuerpo armless.
 */
export function renderUnarmedArmsLayer0(
  ctx: CanvasRenderingContext2D,
  profile: CharacterHandProfile,
  pose: WeaponRenderPose
): void {
  const skeleton = getCharacterSkeletonMetrics(pose.characterId ?? profile.characterId, pose.characterName);
  const sheet = pose.unarmedArmSheets?.[skeleton.characterId] ?? null;
  const col = resolveUnarmedArmCol({
    onGround: pose.onGround,
    isWalking: pose.isWalking,
    isRunning: pose.isRunning,
    animFrame: pose.animFrame,
    unarmedGuardTicks: pose.unarmedGuardTicks,
  });
  const shoulders = resolveUnarmedShoulderPositions(pose, skeleton);
  const drawn = drawUnarmedArmCell(ctx, sheet, skeleton.characterId, col, 0, shoulders.back.x, shoulders.back.y);
  if (!drawn) {
    drawIKArmSegment(
      ctx,
      shoulders.back,
      { x: shoulders.back.x + 4, y: shoulders.back.y + 6 },
      { x: shoulders.back.x + 8, y: shoulders.back.y + 10 },
      skeleton,
      profile.handStyle,
      0.9
    );
  }
}

/**
 * Capa 2 desarmado (Puños): dibuja el brazo cercano (row 1) frente al cuerpo armless.
 */
export function renderUnarmedArmsLayer2(
  ctx: CanvasRenderingContext2D,
  profile: CharacterHandProfile,
  pose: WeaponRenderPose
): void {
  const skeleton = getCharacterSkeletonMetrics(pose.characterId ?? profile.characterId, pose.characterName);
  const sheet = pose.unarmedArmSheets?.[skeleton.characterId] ?? null;
  const col = resolveUnarmedArmCol({
    onGround: pose.onGround,
    isWalking: pose.isWalking,
    isRunning: pose.isRunning,
    animFrame: pose.animFrame,
    unarmedGuardTicks: pose.unarmedGuardTicks,
  });
  const shoulders = resolveUnarmedShoulderPositions(pose, skeleton);
  const drawn = drawUnarmedArmCell(ctx, sheet, skeleton.characterId, col, 1, shoulders.front.x, shoulders.front.y);
  if (!drawn) {
    drawIKArmSegment(
      ctx,
      shoulders.front,
      { x: shoulders.front.x - 2, y: shoulders.front.y + 7 },
      { x: shoulders.front.x + 3, y: shoulders.front.y + 12 },
      skeleton,
      profile.handStyle,
      1
    );
  }
}

// Re-export Gymrat walk shoulder helper for consumers
export { getGymratWalkShoulderAnchor };
