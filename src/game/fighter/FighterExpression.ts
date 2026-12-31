// =============================================================
// FighterExpression.ts — Expresión Procedural, Gestos de Equipar/Enfundar,
// Poses de Victoria/Derrota y Balanceo Desarmado con Inercia (Subfase 3C)
//
// Invariantes estrictas:
//  - 100 % puro y determinista (testeable en Node sin DOM).
//  - CERO asignaciones de memoria en rutas calientes (stepInto).
//  - Contrato muzzle <= 0.5 px: cualquier gesto de desenfunde/enfunde se
//    cancela instantáneamente (drawProgress === 1, offsets === 0) si el
//    luchador apunta, dispara o tiene lockedAim activo.
// =============================================================

import { WeaponType } from '../WeaponData';
import { getWeaponGripConfig } from '../WeaponGripData';

export const EXPRESSION_MAX_SLOTS = 24;
export const DRAW_GESTURE_TICKS = 6;
export const HOLSTER_GESTURE_TICKS = 5;
const DEFAULT_INERTIA_ALPHA_60HZ = 1 - Math.exp(-12.0 / 60);

export type EquipGestureMode = 'none' | 'draw' | 'holster';
export type FighterPoseMode = 'normal' | 'victory' | 'defeat';
export type FighterMatchPhase = 'fighting' | 'victory' | 'defeat';

export interface FighterExpressionPose {
  // Gesto de equipar / enfundar (siempre 0 si isAiming || isFiring || hasLockedAim)
  equipGestureMode: EquipGestureMode;
  drawProgress: number;
  weaponDrawOffsetX: number;
  weaponDrawOffsetY: number;
  weaponDrawRotRad: number;

  // Pose de victoria / derrota (solo vivo al fin de ronda)
  poseMode: FighterPoseMode;
  poseElapsedSec: number;
  exprTorsoRad: number;
  exprHeadRad: number;
  overrideNearHand: boolean;
  nearHandRelX: number;
  nearHandRelY: number;
  overrideFarHand: boolean;
  farHandRelX: number;
  farHandRelY: number;

  // Balanceo procedural de brazos desarmados (coordenadas relativas a shoulderR / shoulderL)
  unarmedNearHandX: number;
  unarmedNearHandY: number;
  unarmedFarHandX: number;
  unarmedFarHandY: number;
}

export interface StepFighterExpressionInput {
  id: number;
  slug: string;
  dtSec: number;
  worldTick: number;
  vx: number;
  vy: number;
  onGround: boolean;
  facingRight: boolean;
  isAlive: boolean;
  isRolling: boolean;
  hitstunTicks: number;
  weaponType: WeaponType;
  isHolstered: boolean;
  weaponPickupAnimTicks: number;
  isAiming: boolean;
  isFiring: boolean;
  hasLockedAim: boolean;
  isMeleeAttacking: boolean;
  locomotionPhase: number;
  locomotionMode: 'idle' | 'walk' | 'run';
  matchPhase: FighterMatchPhase;
}

interface FighterExpressionSlot {
  id: number;
  active: boolean;
  initialized: boolean;
  rawSlug: string;
  slug: string;
  prevWeapon: WeaponType;
  prevHolstered: boolean;
  prevPickupTicks: number;
  gestureMode: EquipGestureMode;
  gestureTicksRemaining: number;
  gestureTotalTicks: number;
  poseMode: FighterPoseMode;
  poseElapsedSec: number;
  smoothSpeed: number;
  lastSwingPhase: number;
  readonly pose: FighterExpressionPose;
}

function createEmptyPose(): FighterExpressionPose {
  return {
    equipGestureMode: 'none',
    drawProgress: 1,
    weaponDrawOffsetX: 0,
    weaponDrawOffsetY: 0,
    weaponDrawRotRad: 0,
    poseMode: 'normal',
    poseElapsedSec: 0,
    exprTorsoRad: 0,
    exprHeadRad: 0,
    overrideNearHand: false,
    nearHandRelX: 0,
    nearHandRelY: 0,
    overrideFarHand: false,
    farHandRelX: 0,
    farHandRelY: 0,
    unarmedNearHandX: 10,
    unarmedNearHandY: 10,
    unarmedFarHandX: 4,
    unarmedFarHandY: 12,
  };
}

function createEmptySlot(): FighterExpressionSlot {
  return {
    id: -1,
    active: false,
    initialized: false,
    rawSlug: '',
    slug: '',
    prevWeapon: WeaponType.Fists,
    prevHolstered: false,
    prevPickupTicks: 0,
    gestureMode: 'none',
    gestureTicksRemaining: 0,
    gestureTotalTicks: DRAW_GESTURE_TICKS,
    poseMode: 'normal',
    poseElapsedSec: 0,
    smoothSpeed: 0,
    lastSwingPhase: 0,
    pose: createEmptyPose(),
  };
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  if (v < min) return min;
  if (v > max) return max;
  return v;
}

function easeOutBack(t: number): number {
  const x = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const u = x - 1;
  return 1 + c3 * u * u * u + c1 * u * u;
}

function classifyEquipCategory(weaponType: WeaponType): 'pistol' | 'rifle' | 'melee' | 'throwable' {
  if (weaponType === WeaponType.Fists) return 'melee';
  const grip = getWeaponGripConfig(weaponType);
  if (grip.carryPose === 'pistol') return 'pistol';
  if (grip.carryPose === 'throwable') return 'throwable';
  if (
    grip.carryPose === 'rifle' ||
    grip.isBow ||
    weaponType === WeaponType.Bow ||
    weaponType === WeaponType.Bazooka ||
    weaponType === WeaponType.M60 ||
    weaponType === WeaponType.Flamethrower ||
    weaponType === WeaponType.GLauncher
  ) {
    return 'rifle';
  }
  return 'melee';
}

export class FighterExpressionStore {
  private readonly slots: FighterExpressionSlot[];
  private slotCount = 0;
  private cachedBreatheTick = -1;
  private cachedBreatheVal = 0;

  constructor() {
    this.slots = new Array<FighterExpressionSlot>(EXPRESSION_MAX_SLOTS);
    for (let i = 0; i < EXPRESSION_MAX_SLOTS; i++) {
      this.slots[i] = createEmptySlot();
    }
  }

  public reset(): void {
    for (let i = 0; i < this.slotCount; i++) {
      const s = this.slots[i];
      s.id = -1;
      s.active = false;
      s.initialized = false;
      s.rawSlug = '';
      s.slug = '';
      s.prevWeapon = WeaponType.Fists;
      s.prevHolstered = false;
      s.prevPickupTicks = 0;
      s.gestureMode = 'none';
      s.gestureTicksRemaining = 0;
      s.gestureTotalTicks = DRAW_GESTURE_TICKS;
      s.poseMode = 'normal';
      s.poseElapsedSec = 0;
      s.smoothSpeed = 0;
      s.lastSwingPhase = 0;
      const p = s.pose;
      p.equipGestureMode = 'none';
      p.drawProgress = 1;
      p.weaponDrawOffsetX = 0;
      p.weaponDrawOffsetY = 0;
      p.weaponDrawRotRad = 0;
      p.poseMode = 'normal';
      p.poseElapsedSec = 0;
      p.exprTorsoRad = 0;
      p.exprHeadRad = 0;
      p.overrideNearHand = false;
      p.nearHandRelX = 0;
      p.nearHandRelY = 0;
      p.overrideFarHand = false;
      p.farHandRelX = 0;
      p.farHandRelY = 0;
    }
    this.slotCount = 0;
  }

  public getPose(fighterId: number): FighterExpressionPose | undefined {
    for (let i = 0; i < this.slotCount; i++) {
      const s = this.slots[i];
      if (s.id === fighterId && s.active) return s.pose;
    }
    return undefined;
  }

  private getOrCreateSlot(fighterId: number): FighterExpressionSlot {
    for (let i = 0; i < this.slotCount; i++) {
      if (this.slots[i].id === fighterId) {
        return this.slots[i];
      }
    }
    const idx = this.slotCount < EXPRESSION_MAX_SLOTS ? this.slotCount++ : EXPRESSION_MAX_SLOTS - 1;
    const slot = this.slots[idx];
    slot.id = fighterId;
    slot.active = true;
    slot.initialized = false;
    return slot;
  }

  public stepInto(input: StepFighterExpressionInput): FighterExpressionPose {
    const slot = this.getOrCreateSlot(input.id);
    const pose = slot.pose;
    let slug = slot.slug;
    if (input.slug !== slot.rawSlug || !slug) {
      slot.rawSlug = input.slug || '';
      slug = input.slug ? input.slug.trim().toLowerCase() : 'ninja';
      slot.slug = slug;
    }
    const dt = clamp(input.dtSec, 1 / 240, 1 / 20);
    const tick = Number.isFinite(input.worldTick) ? input.worldTick : 0;
    const timeSec = tick / 60;

    if (!slot.initialized) {
      slot.initialized = true;
      slot.prevWeapon = input.weaponType;
      slot.prevHolstered = input.isHolstered;
      slot.prevPickupTicks = input.weaponPickupAnimTicks;
      slot.gestureMode = 'none';
      slot.gestureTicksRemaining = 0;
      slot.gestureTotalTicks = DRAW_GESTURE_TICKS;
      slot.poseMode = 'normal';
      slot.poseElapsedSec = 0;
      slot.smoothSpeed = Math.abs(Number.isFinite(input.vx) ? input.vx : 0);
      slot.lastSwingPhase = 0;
    }

    const combatInterrupt = Boolean(
      !input.isAlive ||
        input.isRolling ||
        input.hitstunTicks > 0 ||
        input.isAiming ||
        input.isFiring ||
        input.hasLockedAim ||
        input.isMeleeAttacking
    );

    // ── 1. GESTOS DE DESENFUNDE / ENFUNDE (6 ticks draw / 5 ticks holster) ──
    const weaponSwitched =
      input.weaponType !== slot.prevWeapon && input.weaponType !== WeaponType.Fists;
    const pickupTriggered =
      input.weaponPickupAnimTicks > 0 &&
      slot.prevPickupTicks <= 0 &&
      input.weaponType !== WeaponType.Fists;
    const unholstered =
      slot.prevHolstered && !input.isHolstered && input.weaponType !== WeaponType.Fists;
    const holsteredNow =
      !slot.prevHolstered && input.isHolstered && input.weaponType !== WeaponType.Fists;

    if (combatInterrupt) {
      // Garantía muzzle <= 0.5 px: cancelación instantánea al apuntar/disparar/atacar/rodar
      slot.gestureMode = 'none';
      slot.gestureTicksRemaining = 0;
    } else if (weaponSwitched || pickupTriggered || unholstered) {
      slot.gestureMode = 'draw';
      slot.gestureTicksRemaining = DRAW_GESTURE_TICKS;
      slot.gestureTotalTicks = DRAW_GESTURE_TICKS;
    } else if (holsteredNow) {
      slot.gestureMode = 'holster';
      slot.gestureTicksRemaining = HOLSTER_GESTURE_TICKS;
      slot.gestureTotalTicks = HOLSTER_GESTURE_TICKS;
    }

    slot.prevWeapon = input.weaponType;
    slot.prevHolstered = input.isHolstered;
    slot.prevPickupTicks = input.weaponPickupAnimTicks;

    let exprTorsoRad = 0;
    let exprHeadRad = 0;

    if (slot.gestureMode !== 'none' && slot.gestureTicksRemaining > 0 && !combatInterrupt) {
      const total = Math.max(1, slot.gestureTotalTicks);
      const stepIndex = total - slot.gestureTicksRemaining; // 0 .. total-1
      const rawP = clamp((stepIndex + 1) / total, 0, 1);
      const eased = easeOutBack(rawP);
      const rem = 1 - eased;
      const cat = classifyEquipCategory(input.weaponType);

      if (slot.gestureMode === 'draw') {
        pose.equipGestureMode = 'draw';
        pose.drawProgress = rawP;
        if (cat === 'pistol') {
          pose.weaponDrawOffsetX = -6.5 * rem;
          pose.weaponDrawOffsetY = 9.5 * rem;
          pose.weaponDrawRotRad = 0.62 * rem;
          exprTorsoRad += 0.045 * rem;
        } else if (cat === 'rifle') {
          pose.weaponDrawOffsetX = -9.0 * rem;
          pose.weaponDrawOffsetY = 12.0 * rem;
          pose.weaponDrawRotRad = 0.78 * rem;
          exprTorsoRad += 0.07 * rem;
          exprHeadRad += 0.04 * rem;
        } else if (cat === 'throwable') {
          pose.weaponDrawOffsetX = -4.5 * rem;
          pose.weaponDrawOffsetY = 7.5 * rem;
          pose.weaponDrawRotRad = -0.45 * rem;
          exprTorsoRad += 0.03 * rem;
        } else {
          // blade / melee unsheathe arc
          pose.weaponDrawOffsetX = -8.0 * rem;
          pose.weaponDrawOffsetY = 8.5 * rem;
          pose.weaponDrawRotRad = -0.95 * rem;
          exprTorsoRad -= 0.06 * rem;
        }
      } else {
        // holster: progresa hacia atrás/cintura
        const tuck = rawP;
        pose.equipGestureMode = 'holster';
        pose.drawProgress = 1 - rawP;
        pose.weaponDrawOffsetX = -7.5 * tuck;
        pose.weaponDrawOffsetY = 10.0 * tuck;
        pose.weaponDrawRotRad = 0.55 * tuck;
        exprTorsoRad += 0.05 * tuck;
      }

      slot.gestureTicksRemaining--;
      if (slot.gestureTicksRemaining <= 0) {
        slot.gestureMode = 'none';
      }
    } else {
      slot.gestureMode = 'none';
      slot.gestureTicksRemaining = 0;
      pose.equipGestureMode = 'none';
      pose.drawProgress = 1;
      pose.weaponDrawOffsetX = 0;
      pose.weaponDrawOffsetY = 0;
      pose.weaponDrawRotRad = 0;
    }

    // ── 2. POSES DE VICTORIA / DERROTA (solo vivo al fin de ronda sin combate activo) ──
    const canShowEndPose =
      input.isAlive &&
      !input.isRolling &&
      input.hitstunTicks <= 0 &&
      !input.isAiming &&
      !input.isFiring &&
      !input.isMeleeAttacking &&
      (input.matchPhase === 'victory' || input.matchPhase === 'defeat');

    const desiredPoseMode: FighterPoseMode = canShowEndPose
      ? input.matchPhase === 'victory'
        ? 'victory'
        : 'defeat'
      : 'normal';
    if (desiredPoseMode !== slot.poseMode) {
      slot.poseMode = desiredPoseMode;
      slot.poseElapsedSec = 0;
    } else if (desiredPoseMode !== 'normal') {
      slot.poseElapsedSec += dt;
    } else {
      slot.poseElapsedSec = 0;
    }

    pose.poseMode = slot.poseMode;
    pose.poseElapsedSec = slot.poseElapsedSec;
    pose.overrideNearHand = false;
    pose.overrideFarHand = false;
    pose.nearHandRelX = 0;
    pose.nearHandRelY = 0;
    pose.farHandRelX = 0;
    pose.farHandRelY = 0;

    if (slot.poseMode === 'victory') {
      const t = slot.poseElapsedSec;
      const slowBreath = Math.sin(t * 2.6);
      const pridePulse = Math.sin(t * 4.0);
      if (slug === 'ninja') {
        // Guardia shinobi serena
        exprTorsoRad += -0.04 + slowBreath * 0.014;
        exprHeadRad += 0.08 - slowBreath * 0.012;
        pose.overrideNearHand = true;
        pose.nearHandRelX = 11.0;
        pose.nearHandRelY = -1.5 + slowBreath * 0.8;
        pose.overrideFarHand = true;
        pose.farHandRelX = -6.5;
        pose.farHandRelY = 9.0 + slowBreath * 0.5;
      } else if (slug === 'gymrat') {
        // Doble bíceps con pulso de orgullo
        exprTorsoRad += -0.07 + pridePulse * 0.018;
        exprHeadRad += -0.04;
        pose.overrideNearHand = true;
        pose.nearHandRelX = 11.5;
        pose.nearHandRelY = -13.5 + pridePulse * 1.4;
        pose.overrideFarHand = true;
        pose.farHandRelX = -10.5;
        pose.farHandRelY = -13.0 + pridePulse * 1.4;
      } else if (slug === 'santaclo') {
        // Saludo militar táctico a la sien
        exprTorsoRad += -0.03 + slowBreath * 0.01;
        exprHeadRad += -0.02;
        pose.overrideNearHand = true;
        pose.nearHandRelX = 5.0;
        pose.nearHandRelY = -14.0 + slowBreath * 0.3;
        pose.overrideFarHand = true;
        pose.farHandRelX = -5.5;
        pose.farHandRelY = 12.0;
      } else if (
        slug === 'tank' ||
        slug === 'berserker' ||
        slug === 'mutant' ||
        slug === 'biker'
      ) {
        // Colosos / pesados: ambos puños en alto
        exprTorsoRad += -0.08 + pridePulse * 0.02;
        exprHeadRad += -0.05;
        pose.overrideNearHand = true;
        pose.nearHandRelX = 10.5;
        pose.nearHandRelY = -15.5 + pridePulse * 1.5;
        pose.overrideFarHand = true;
        pose.farHandRelX = -9.5;
        pose.farHandRelY = -14.5 + pridePulse * 1.5;
      } else if (
        slug === 'agent' ||
        slug === 'cowboy' ||
        slug === 'sniper' ||
        slug === 'assassin'
      ) {
        // Arquetipos tácticos/fríos: postura sobria confiada
        exprTorsoRad += -0.02 + slowBreath * 0.01;
        exprHeadRad += 0.06;
        pose.overrideNearHand = true;
        pose.nearHandRelX = 9.0;
        pose.nearHandRelY = 6.5 + slowBreath * 0.6;
        pose.overrideFarHand = true;
        pose.farHandRelX = -6.0;
        pose.farHandRelY = 11.5;
      } else {
        // Otros bots: puño derecho alzado en victoria
        exprTorsoRad += -0.05 + pridePulse * 0.015;
        exprHeadRad += -0.03;
        pose.overrideNearHand = true;
        pose.nearHandRelX = 10.5;
        pose.nearHandRelY = -14.5 + pridePulse * 1.3;
        pose.overrideFarHand = true;
        pose.farHandRelX = -4.5;
        pose.farHandRelY = 11.0;
      }
    } else if (slot.poseMode === 'defeat') {
      const t = slot.poseElapsedSec;
      const sigh = Math.sin(t * 2.1);
      exprTorsoRad += 0.16 + sigh * 0.018;
      exprHeadRad += 0.22 + sigh * 0.015;
      pose.overrideNearHand = true;
      pose.nearHandRelX = 5.0;
      pose.nearHandRelY = 15.0 + sigh * 0.7;
      pose.overrideFarHand = true;
      pose.farHandRelX = -2.5;
      pose.farHandRelY = 16.0 + sigh * 0.7;
    }

    pose.exprTorsoRad = clamp(exprTorsoRad, -0.35, 0.35);
    pose.exprHeadRad = clamp(exprHeadRad, -0.4, 0.4);

    // ── 3. BALANCEO PROCEDURAL DESARMADO CON INERCIA DE VELOCIDAD ──
    const rawSpeed = Math.abs(Number.isFinite(input.vx) ? input.vx : 0);
    const inertiaAlpha =
      Math.abs(dt - 1 / 60) < 1e-4 ? DEFAULT_INERTIA_ALPHA_60HZ : 1 - Math.exp(-12.0 * dt);
    slot.smoothSpeed += (rawSpeed - slot.smoothSpeed) * inertiaAlpha;
    if (slot.smoothSpeed < 0.25 && rawSpeed < 0.25) {
      slot.smoothSpeed = 0;
    }

    // Guardia base viva por héroe (en reposo desarmado)
    let idleNearX = 11.0;
    let idleNearY = 6.5;
    let idleFarX = 5.5;
    let idleFarY = 9.0;
    if (slug === 'gymrat') {
      idleNearX = 12.5;
      idleNearY = 5.5;
      idleFarX = 6.5;
      idleFarY = 8.5;
    } else if (slug === 'santaclo') {
      idleNearX = 10.5;
      idleNearY = 7.5;
      idleFarX = 5.0;
      idleFarY = 10.0;
    }

    let breathe: number;
    if (this.cachedBreatheTick === tick) {
      breathe = this.cachedBreatheVal;
    } else {
      breathe = Math.sin(timeSec * 3.8) * 0.85;
      this.cachedBreatheTick = tick;
      this.cachedBreatheVal = breathe;
    }

    if (!input.onGround) {
      // Equilibrio aéreo atlético en salto / caída
      const vyNorm = clamp((Number.isFinite(input.vy) ? input.vy : 0) / 360, -1, 1);
      pose.unarmedNearHandX = 10.5 - vyNorm * 1.8;
      pose.unarmedNearHandY = -2.5 + vyNorm * 5.0;
      pose.unarmedFarHandX = -8.5 + vyNorm * 1.5;
      pose.unarmedFarHandY = -1.0 + vyNorm * 4.5;
    } else if (input.locomotionMode !== 'idle' || slot.smoothSpeed > 4) {
      if (input.locomotionMode !== 'idle') {
        slot.lastSwingPhase = input.locomotionPhase * Math.PI * 2;
      } else {
        // Al frenar, desacelera suavemente hacia la guardia de reposo
        slot.lastSwingPhase += dt * 4.5;
      }
      const isRun = input.locomotionMode === 'run' || slot.smoothSpeed > 155;
      const speedBlend = clamp(slot.smoothSpeed / (isRun ? 210 : 120), 0, 1.15);
      const ampX = (isRun ? 11.2 : 7.0) * speedBlend;
      const liftY = (isRun ? 4.4 : 2.6) * speedBlend;
      const s = Math.sin(slot.lastSwingPhase);

      const walkCenterNearX = isRun ? 5.0 : 4.5;
      const walkCenterNearY = isRun ? 9.5 : 11.5;
      const walkCenterFarX = isRun ? 2.5 : 2.0;
      const walkCenterFarY = isRun ? 10.5 : 12.2;

      const mix = clamp(speedBlend * 1.25, 0, 1);
      const swNearX = walkCenterNearX + s * ampX;
      const swNearY = walkCenterNearY - Math.abs(s) * liftY;
      const swFarX = walkCenterFarX - s * ampX;
      const swFarY = walkCenterFarY - Math.abs(s) * liftY;

      pose.unarmedNearHandX = idleNearX + (swNearX - idleNearX) * mix;
      pose.unarmedNearHandY = idleNearY + breathe * (1 - mix) + (swNearY - idleNearY) * mix;
      pose.unarmedFarHandX = idleFarX + (swFarX - idleFarX) * mix;
      pose.unarmedFarHandY = idleFarY + breathe * 0.7 * (1 - mix) + (swFarY - idleFarY) * mix;
    } else {
      pose.unarmedNearHandX = idleNearX;
      pose.unarmedNearHandY = idleNearY + breathe;
      pose.unarmedFarHandX = idleFarX;
      pose.unarmedFarHandY = idleFarY + breathe * 0.75;
    }

    return pose;
  }
}
