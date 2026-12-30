// =============================================================
// WeaponRenderer.ts — Renderizado unificado de arma empuñada
// Alinea la empuñadura (gripX, gripY), antebrazo 2-Bone IK,
// segunda mano (foregrip) y boca real del cañón para las 53 armas
// en Ninja, Gymrat y Santa Claus en ángulos [-85°, +85°].
// =============================================================

import { CharacterHandProfile, CharacterHandStyle, HandAnchor } from './CharacterData';
import { PlayerFSMState, WeaponEquipState } from './PlayerState';
import { WeaponType, getWeapon, getWeaponBallisticType } from './WeaponData';
import { CarryPose, getWeaponGripConfig } from './WeaponGripData';
import {
  CharacterSkeletonMetrics,
  Point2D,
  WeaponKinematicsResult,
  computeWeaponKinematics,
} from './WeaponKinematics';
import { drawWeaponSprite, isWeaponSpriteDrawable } from './render/WeaponAtlas';

export interface WeaponRenderPose {
  fsm: PlayerFSMState;
  animFrame: number;
  velocityY: number;
  onGround: boolean;
  isWalking: boolean;
  isRunning: boolean;
  isRolling: boolean;
  isCrouching: boolean;
  getUpTicks?: number;
  pickupAnimTicks?: number;
  isUsingWeapon?: boolean;
  isAiming?: boolean;
  hasLockedAim?: boolean;
  aimAngle?: number;
  weaponGuardTicks?: number;
  equipState?: WeaponEquipState;
  debugGrip?: boolean;
  characterId?: string;
  characterName?: string;
  recoilProgress?: number;
  bowChargeTicks?: number;
  attackProgress?: number;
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
 * Resuelve la posición y ángulo de la mano principal según el perfil del personaje y su pose.
 */
export function resolveHandAnchor(
  profile: CharacterHandProfile,
  pose: WeaponRenderPose
): HandAnchor | null {
  if (pose.isRolling && profile.hideOnRoll) {
    return null;
  }

  const effectiveAiming = Boolean(pose.isAiming || pose.hasLockedAim);

  // Enfunde táctico: si no está usando, apuntando ni en guardia post-ataque,
  // el arma permanece guardada en el inventario (HUD) sin flotar en la mano.
  if (!pose.isUsingWeapon && !effectiveAiming && (pose.weaponGuardTicks || 0) <= 0) {
    return null;
  }

  // Al correr (sprint), el arma se enfunda/oculta; reaparece al detenerse, caminar lento o disparar
  if (pose.isRunning && !pose.isUsingWeapon && !effectiveAiming) {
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
    const idx = Math.abs(Math.floor(pose.animFrame / 4)) % profile.run.length;
    return profile.run[idx];
  }

  if (pose.isWalking && profile.walk.length > 0) {
    const idx = Math.abs(Math.floor(pose.animFrame / 4)) % profile.walk.length;
    return profile.walk[idx];
  }

  // Ligera respiración en idle para que el arma no se vea congelada
  const breathY = Math.sin(pose.animFrame * 0.08) * 0.6;
  return {
    x: profile.idle.x,
    y: profile.idle.y + breathY,
    angle: profile.idle.angle,
  };
}

/**
 * Dibuja el puño/guante envolvente sobre el punto de agarre de la empuñadura.
 * Mantiene el estilo visual único de cada protagonista (Ninja, Gymrat, Santa).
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
  ctx.translate(x, y);

  // Muñequera / borde de guante detrás del puño
  ctx.fillStyle = style.cuffColor;
  ctx.fillRect(-r * 1.15, -r * 0.55, r * 0.75, r * 1.1);

  // Puño cerrado envolviendo el mango
  ctx.fillStyle = style.gloveColor;
  ctx.strokeStyle = style.borderColor;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Detalle sutil de nudillos superiores
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.beginPath();
  ctx.arc(r * 0.2, -r * 0.28, r * 0.42, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Dibuja un brazo articulado de 2 segmentos (hombro -> codo -> muñeca/puño)
 * manteniendo el estilo visual de manga, venda o guante del protagonista.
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

  // Contorno oscuro exterior para legibilidad pixel-art
  ctx.strokeStyle = style.borderColor;
  ctx.lineWidth = armWidth + 2.0;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y);
  ctx.lineTo(elbow.x, elbow.y);
  ctx.lineTo(hand.x, hand.y);
  ctx.stroke();

  // Brazo superior (hombro -> codo)
  ctx.strokeStyle = skeleton.sleeveColor;
  ctx.lineWidth = armWidth;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y);
  ctx.lineTo(elbow.x, elbow.y);
  ctx.stroke();

  // Antebrazo (codo -> muñeca)
  ctx.strokeStyle = skeleton.forearmColor;
  ctx.lineWidth = Math.max(3.6, armWidth * 0.9);
  ctx.beginPath();
  ctx.moveTo(elbow.x, elbow.y);
  ctx.lineTo(hand.x, hand.y);
  ctx.stroke();

  // Puño en la muñeca
  drawGripHand(ctx, hand.x, hand.y, style, handScale);

  ctx.restore();
}

/**
 * Dibuja un arma en una coordenada/ángulo específico usando su pivote real (gripX, gripY),
 * su escala proporcional y el puño envolvente propio del protagonista.
 * Reutilizable tanto en reposo/caminata como en frames de ataque o disparo.
 */
export function renderWeaponAtHand(
  ctx: CanvasRenderingContext2D,
  weaponImg: HTMLImageElement | null,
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
  const drawHands = options?.drawHands ?? false;

  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(angle);
  if (scale !== 1) {
    ctx.scale(scale, scale);
  }

  // Cuerda tensada dinámica y flecha preparada para el Arco (Bow)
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

    // Flecha apoyada sobre el arco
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

  // Capa 2: Sprite del arma alineado por su empuñadura (Atlas único con fallback)
  drawWeaponSprite(ctx, weaponType, weaponImg, offsetX, offsetY, grip.drawW, grip.drawH);

  // Capa 3a: Mano principal envolviendo la empuñadura
  if (drawHands) {
    drawGripHand(ctx, 0, 0, profile.handStyle, 1);
  }

  // Capa 3b: Mano de apoyo en rifles y armas pesadas a dos manos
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
 * Dibuja un puntero táctico limpio y de alto contraste (sin rayas suspensivas)
 * exactamente sobre la trayectoria real desde la boca del cañón.
 */
export function renderAimPointer(
  ctx: CanvasRenderingContext2D,
  weaponType: WeaponType,
  muzzleX: number,
  muzzleY: number,
  aimAngle: number
): void {
  const ballistic = getWeaponBallisticType(weaponType);

  let targetX: number;
  let targetY: number;

  if (ballistic === 'grenade_launcher' || ballistic === 'arrow' || ballistic === 'flare') {
    const wpn = getWeapon(weaponType);
    const speed = wpn.projectileSpeed || (ballistic === 'arrow' ? 760 : 540);
    const grav = ballistic === 'grenade_launcher' ? 540 : ballistic === 'arrow' ? 300 : 220;
    const elev = ballistic === 'grenade_launcher' ? -0.28 : ballistic === 'arrow' ? -0.06 : -0.08;
    const launchAngle = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, aimAngle + elev));
    const t = 0.24;
    targetX = muzzleX + speed * Math.cos(launchAngle) * t;
    targetY = muzzleY + speed * Math.sin(launchAngle) * t + 0.5 * grav * t * t;
  } else {
    const isLongSight = ballistic === 'sniper_pierce' || ballistic === 'laser_beam';
    const dist = isLongSight ? 185 : 135;
    targetX = muzzleX + Math.cos(aimAngle) * dist;
    targetY = muzzleY + Math.sin(aimAngle) * dist;
  }

  const rx = Math.round(targetX);
  const ry = Math.round(targetY);

  const primaryColor =
    ballistic === 'laser_beam'
      ? '#22d3ee'
      : ballistic === 'sniper_pierce' || ballistic === 'flare'
      ? '#ef4444'
      : '#facc15';

  ctx.save();
  // Contorno negro de alto contraste para visibilidad total sobre cualquier fondo
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(rx, ry, 8, 0, Math.PI * 2);
  ctx.stroke();

  // Marcas cardinales (contorno negro)
  ctx.beginPath();
  ctx.moveTo(rx - 13, ry);
  ctx.lineTo(rx - 5, ry);
  ctx.moveTo(rx + 5, ry);
  ctx.lineTo(rx + 13, ry);
  ctx.moveTo(rx, ry - 13);
  ctx.lineTo(rx, ry - 5);
  ctx.moveTo(rx, ry + 5);
  ctx.lineTo(rx, ry + 13);
  ctx.stroke();

  // Aro principal brillante
  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(rx, ry, 8, 0, Math.PI * 2);
  ctx.stroke();

  // Marcas cardinales brillantes
  ctx.beginPath();
  ctx.moveTo(rx - 12, ry);
  ctx.lineTo(rx - 6, ry);
  ctx.moveTo(rx + 6, ry);
  ctx.lineTo(rx + 12, ry);
  ctx.moveTo(rx, ry - 12);
  ctx.lineTo(rx, ry - 6);
  ctx.moveTo(rx, ry + 6);
  ctx.lineTo(rx, ry + 12);
  ctx.stroke();

  // Punto central preciso
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.arc(rx, ry, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(rx, ry, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function renderAimReticle(
  ctx: CanvasRenderingContext2D,
  weaponType: WeaponType,
  muzzleX: number,
  muzzleY: number,
  aimAngle: number
): void {
  renderAimPointer(ctx, weaponType, muzzleX, muzzleY, aimAngle);
}

/**
 * Renderiza arma + cinemática completa de 2 segmentos (hombro -> codo -> mano + foregrip)
 * y devuelve la cinemática calculada para alinear fogonazos en la boca exacta.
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
  const effectiveAiming = Boolean(pose.isAiming || pose.hasLockedAim);
  const kin = computeWeaponKinematics({
    characterId: pose.characterId ?? profile.characterId,
    characterName: pose.characterName,
    weaponType,
    aimAngle: pose.aimAngle ?? 0,
    isAiming: effectiveAiming,
    isAttacking: options?.isAttacking,
    attackProgress: pose.attackProgress,
    recoilProgress: pose.recoilProgress ?? 0,
    bowChargeTicks: pose.bowChargeTicks ?? 0,
    animTick: pose.animFrame,
    isCrouching: pose.isCrouching,
    fsm: pose.fsm,
    overrideHandPos: options?.overrideHandPos,
    overrideWeaponAngle: options?.overrideWeaponAngle,
  });

  if (effectiveAiming && !options?.hideReticle) {
    renderAimReticle(ctx, weaponType, kin.muzzleLocal.x, kin.muzzleLocal.y, kin.clampedAimAngle);
  }

  if (isWeaponSpriteDrawable(weaponType, weaponImg)) {
    renderWeaponAtHand(
      ctx,
      weaponImg,
      weaponType,
      profile,
      kin.hand.x,
      kin.hand.y,
      kin.weaponAngle,
      {
        scale: options?.scale ?? 1,
        includeForegrip: false,
        debugGrip: pose.debugGrip,
        bowPullbackPx: kin.bowPullbackPx,
        drawHands: false,
      }
    );
  }

  if (pose.debugGrip) {
    ctx.save();
    // Hombro (amarillo), Codo (magenta), Grip (verde), Foregrip (cian), Boca (rojo)
    ctx.fillStyle = '#facc15';
    ctx.fillRect(kin.shoulder.x - 1.5, kin.shoulder.y - 1.5, 3, 3);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(kin.elbow.x - 1.5, kin.elbow.y - 1.5, 3, 3);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(kin.hand.x - 1.5, kin.hand.y - 1.5, 3, 3);
    if (kin.foregripHand) {
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(kin.foregripHand.x - 1.5, kin.foregripHand.y - 1.5, 3, 3);
    }
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(kin.muzzleLocal.x - 2, kin.muzzleLocal.y - 2, 4, 4);
    ctx.restore();
  }

  return kin;
}

/**
 * Dibuja el arma equipada anclada por su empuñadura a la mano del protagonista.
 * Si está en estado holstered/holstering, no dibuja nada sobre el cuerpo
 * (el arma permanece equipada únicamente en el HUD de ranuras).
 */
export function renderEquippedWeaponIdle(
  ctx: CanvasRenderingContext2D,
  weaponImg: HTMLImageElement | null,
  weaponType: WeaponType,
  profile: CharacterHandProfile,
  pose: WeaponRenderPose
): void {
  const effectiveAiming = Boolean(pose.isAiming || pose.hasLockedAim);
  const isHolstered =
    pose.equipState === 'holstered' ||
    pose.equipState === 'holstering' ||
    (!pose.isUsingWeapon && !effectiveAiming && (pose.weaponGuardTicks || 0) <= 0);

  if (isHolstered) {
    return;
  }

  const anchor = resolveHandAnchor(profile, pose);
  if (!anchor) return;

  const grip = getWeaponGripConfig(weaponType);
  const carryOffset = POSE_OFFSET_BY_CARRY[grip.carryPose];

  // Tween corto de 6 ticks al recoger o cambiar de arma
  const pickupT = Math.min(1, Math.max(0, (pose.pickupAnimTicks || 0) / 6));
  const pickupScale = 1 + 0.18 * pickupT;
  const pickupAngle = -0.32 * pickupT;

  const isAiming = effectiveAiming;
  const aimAngle = pose.aimAngle || 0;

  if (isAiming) {
    renderWeaponWithKinematics(ctx, weaponImg, weaponType, profile, pose, {
      scale: pickupScale,
    });
    return;
  }

  const handX = anchor.x + carryOffset.x;
  const handY = anchor.y + carryOffset.y;
  const finalAngle = anchor.angle + grip.idleAngle + pickupAngle + aimAngle * 0.35;

  renderWeaponWithKinematics(ctx, weaponImg, weaponType, profile, pose, {
    overrideHandPos: { x: handX, y: handY },
    overrideWeaponAngle: finalAngle,
    scale: pickupScale,
    hideReticle: true,
  });
}
