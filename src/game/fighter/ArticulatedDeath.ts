// =============================================================
// ArticulatedDeath.ts — Motor Físico-Cinemático de Muerte Realista Articulada (Subfase 3D)
// 100 % puro, determinista, testeable en Node sin DOM, CERO allocations en 60 Hz y render.
//
// Progresión monótona F1 → F6 para los 18 peleadores (3 héroes + 15 bots):
//   F1: Impacto letal / latigazo cervical (whiplash) + desprendimiento de arma + 6 gotas balísticas
//   F2: Colapso de rodillas (buckle) + pérdida de equilibrio
//   F3: Caída de péndulo invertido bajo GRAVITY_FALL (1380 px/s²) con brazos relajados
//   F4: Impacto contra el suelo (justHitFloor exacto 1 tick) + rebote inelástico según masa + polvo radial
//   F5: Asentamiento (pies cerrados walk[7]/walk[6]) + crecimiento de charco de sangre
//   F6: Reposo final articulado en el suelo + anclas headWorld/torsoWorld para tela Verlet
// =============================================================

import { WeaponType } from '../WeaponData';
import { getWeaponGripConfig } from '../WeaponGripData';
import { drawWeaponSprite, isWeaponSpriteDrawable } from '../render/WeaponAtlas';
import { getFighterMassKg, MASS_MIN_KG, MASS_MAX_KG } from './FighterLiveDynamics';

export const DEATH_MAX_SLOTS = 24;
export const DEATH_BLOOD_DROPLETS = 6;
export const DEATH_IMPACT_STREAKS = 4;

const HALF_PI = Math.PI * 0.5;
const GRAVITY_FALL = 1380;
const BLOOD_GRAVITY = 980;
const WEAPON_GRAVITY = 1250;

const F1_DURATION_SEC = 0.12;
const F2_DURATION_SEC = 0.16;
const F4_DURATION_SEC = 0.16;
const F5_DURATION_SEC = 0.22;

const BLOOD_PALETTE_FULL: readonly string[] = ['#450a0a', '#7f1d1d', '#dc2626'];
const BLOOD_PALETTE_DIM: readonly string[] = ['#3b0d0d', '#631d1d', '#8f2424'];

export type DeathStage = 'F1' | 'F2' | 'F3' | 'F4' | 'F5' | 'F6';
export type DeathLegsFrameKind = 'idle' | 'buckle' | 'closed';

/**
 * Índice del frame de `walk` donde los pies están juntos/cerrados (0 KB extra).
 * - Ninja: frame 7
 * - Resto de los 17 peleadores (2 héroes + 15 bots): frame 6
 */
export function getClosedLegsWalkFrameIndex(slug: string): number {
  if (slug === 'ninja') return 7;
  if (slug && slug.length === 5) {
    const c0 = slug.charCodeAt(0);
    if (c0 === 78 || c0 === 110) {
      if (slug.trim().toLowerCase() === 'ninja') return 7;
    }
  }
  return 6;
}

export interface DroppedWeaponState {
  active: boolean;
  weaponType: WeaponType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angleRad: number;
  omega: number;
  groundY: number;
  bounces: number;
  settled: boolean;
  facingRight: boolean;
}

export interface ArticulatedDeathPose {
  active: boolean;
  stage: DeathStage;
  elapsedSec: number;
  fallDir: 1 | -1;
  localFallSign: 1 | -1;
  facingRight: boolean;

  /** Ángulo de caída de piernas desde vertical (0 = de pie, π/2 = plano en el suelo) */
  legAngleRad: number;
  /** Ángulo relativo del torso respecto a las piernas (en espacio local mirado por el luchador) */
  torsoRelRad: number;
  /** Ángulo relativo de la cabeza respecto al torso (en espacio local mirado por el luchador) */
  headRelRad: number;
  /** Progreso normalizado de caída (0..1) */
  fallProgress: number;
  /** Frame de piernas a usar ('idle' -> idle[0], 'buckle' -> walk[1], 'closed' -> walk[7|6]) */
  legsFrameKind: DeathLegsFrameKind;
  /** Elevación vertical por rebote inelástico F4 (px >= 0) */
  feetLiftY: number;
  /** Coeficiente de restitución del luchador (inversamente proporcional a la masa) */
  koRestitution: number;

  /** Objetivos locales (relativos a cada hombro en espacio local mirado) para brazos IK relajados */
  nearArmTargetX: number;
  nearArmTargetY: number;
  farArmTargetX: number;
  farArmTargetY: number;

  /** Verdadero EXACTAMENTE 1 tick cuando el cuerpo golpea el suelo al entrar en F4 */
  justHitFloor: boolean;
  /** Verdadero cuando el cuerpo alcanza F6 completamente reposado */
  settled: boolean;

  /** Destello/polvo radial del impacto F4 */
  impactDustActive: boolean;
  impactDustTimer: number;
  impactDustDuration: number;

  /** Opacidad de herida/sangre en la sien (0..1) */
  headBloodAlpha: number;
  /** Expansión del charco de sangre bajo la cabeza (0..1) */
  bloodPoolProgress: number;

  /** Coordenadas en espacio de mundo para anclar Tela Verlet (3C) y debug */
  headWorldX: number;
  headWorldY: number;
  torsoWorldX: number;
  torsoWorldY: number;
  groundY: number;
  feetWorldX: number;

  /** 6 gotas balísticas de sangre pre-asignadas (0 allocs) */
  readonly dropletX: Float32Array;
  readonly dropletY: Float32Array;
  readonly dropletVx: Float32Array;
  readonly dropletVy: Float32Array;
  readonly dropletSize: Float32Array;
  readonly dropletColorIdx: Uint8Array;
  readonly dropletLanded: Uint8Array;
  dropletsActive: boolean;

  /** 4 trazos radiales de polvo en impacto F4 (0 allocs) */
  readonly streakDx: Float32Array;
  readonly streakDy: Float32Array;
  readonly streakLen: Float32Array;

  /** Arma desprendida con física balística propia (0 allocs) */
  readonly droppedWeapon: DroppedWeaponState;
}

export interface StepArticulatedDeathInput {
  id: number;
  slug: string;
  dtSec: number;
  worldTick: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingRight: boolean;
  isAlive: boolean;
  lastHitDir: number;
  groundY: number;
  equippedWeapon: WeaponType;
  isHolstered: boolean;
  reduceImpactFlashes: boolean;
}

interface ArticulatedDeathSlot {
  used: boolean;
  fighterId: number;
  slug: string;
  massKg: number;
  tMass: number;
  stageElapsed: number;
  legOmega: number;
  bounceAmpRad: number;
  feetLiftAmp: number;
  hasHitFloor: boolean;
  pose: ArticulatedDeathPose;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(t: number): number {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

function deterministicUnit(seed: number): number {
  // Hash entero determinista de 32 bits -> [0, 1)
  let h = (seed | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}

function createEmptyPose(): ArticulatedDeathPose {
  return {
    active: false,
    stage: 'F1',
    elapsedSec: 0,
    fallDir: -1,
    localFallSign: -1,
    facingRight: true,
    legAngleRad: 0,
    torsoRelRad: 0,
    headRelRad: 0,
    fallProgress: 0,
    legsFrameKind: 'idle',
    feetLiftY: 0,
    koRestitution: 0.22,
    nearArmTargetX: 6,
    nearArmTargetY: 16,
    farArmTargetX: 2,
    farArmTargetY: 16,
    justHitFloor: false,
    settled: false,
    impactDustActive: false,
    impactDustTimer: 0,
    impactDustDuration: 0.22,
    headBloodAlpha: 0,
    bloodPoolProgress: 0,
    headWorldX: 0,
    headWorldY: 0,
    torsoWorldX: 0,
    torsoWorldY: 0,
    groundY: 501,
    feetWorldX: 0,
    dropletX: new Float32Array(DEATH_BLOOD_DROPLETS),
    dropletY: new Float32Array(DEATH_BLOOD_DROPLETS),
    dropletVx: new Float32Array(DEATH_BLOOD_DROPLETS),
    dropletVy: new Float32Array(DEATH_BLOOD_DROPLETS),
    dropletSize: new Float32Array(DEATH_BLOOD_DROPLETS),
    dropletColorIdx: new Uint8Array(DEATH_BLOOD_DROPLETS),
    dropletLanded: new Uint8Array(DEATH_BLOOD_DROPLETS),
    dropletsActive: false,
    streakDx: new Float32Array(DEATH_IMPACT_STREAKS),
    streakDy: new Float32Array(DEATH_IMPACT_STREAKS),
    streakLen: new Float32Array(DEATH_IMPACT_STREAKS),
    droppedWeapon: {
      active: false,
      weaponType: WeaponType.Fists,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angleRad: 0,
      omega: 0,
      groundY: 501,
      bounces: 0,
      settled: false,
      facingRight: true,
    },
  };
}

function resetSlot(slot: ArticulatedDeathSlot): void {
  slot.used = false;
  slot.fighterId = -1;
  slot.slug = 'ninja';
  slot.massKg = 80;
  slot.tMass = 0.28;
  slot.stageElapsed = 0;
  slot.legOmega = 0;
  slot.bounceAmpRad = 0;
  slot.feetLiftAmp = 0;
  slot.hasHitFloor = false;

  const p = slot.pose;
  p.active = false;
  p.stage = 'F1';
  p.elapsedSec = 0;
  p.fallDir = -1;
  p.localFallSign = -1;
  p.facingRight = true;
  p.legAngleRad = 0;
  p.torsoRelRad = 0;
  p.headRelRad = 0;
  p.fallProgress = 0;
  p.legsFrameKind = 'idle';
  p.feetLiftY = 0;
  p.koRestitution = 0.22;
  p.nearArmTargetX = 6;
  p.nearArmTargetY = 16;
  p.farArmTargetX = 2;
  p.farArmTargetY = 16;
  p.justHitFloor = false;
  p.settled = false;
  p.impactDustActive = false;
  p.impactDustTimer = 0;
  p.impactDustDuration = 0.22;
  p.headBloodAlpha = 0;
  p.bloodPoolProgress = 0;
  p.headWorldX = 0;
  p.headWorldY = 0;
  p.torsoWorldX = 0;
  p.torsoWorldY = 0;
  p.groundY = 501;
  p.feetWorldX = 0;
  p.dropletsActive = false;
  for (let i = 0; i < DEATH_BLOOD_DROPLETS; i++) {
    p.dropletX[i] = 0;
    p.dropletY[i] = 0;
    p.dropletVx[i] = 0;
    p.dropletVy[i] = 0;
    p.dropletSize[i] = 2;
    p.dropletColorIdx[i] = 1;
    p.dropletLanded[i] = 0;
  }
  for (let i = 0; i < DEATH_IMPACT_STREAKS; i++) {
    p.streakDx[i] = 0;
    p.streakDy[i] = 0;
    p.streakLen[i] = 0;
  }

  const dw = p.droppedWeapon;
  dw.active = false;
  dw.weaponType = WeaponType.Fists;
  dw.x = 0;
  dw.y = 0;
  dw.vx = 0;
  dw.vy = 0;
  dw.angleRad = 0;
  dw.omega = 0;
  dw.groundY = 501;
  dw.bounces = 0;
  dw.settled = false;
  dw.facingRight = true;
}

function updateWorldAnchors(pose: ArticulatedDeathPose): void {
  const dir = pose.facingRight ? 1 : -1;
  const fallProgress = clamp(pose.legAngleRad / HALF_PI, 0, 1);
  pose.fallProgress = fallProgress;

  const lieThicknessY = 8.5 * fallProgress;
  const baseY = pose.groundY - lieThicknessY - pose.feetLiftY;
  const thetaLeg = pose.fallDir * pose.legAngleRad;
  const sinLeg = Math.sin(thetaLeg);
  const cosLeg = Math.cos(thetaLeg);

  const hipX = pose.feetWorldX + sinLeg * 25;
  const hipY = baseY - cosLeg * 25;

  const thetaTorso = thetaLeg + dir * pose.torsoRelRad;
  const sinTorso = Math.sin(thetaTorso);
  const cosTorso = Math.cos(thetaTorso);

  const thetaHead = thetaTorso + dir * pose.headRelRad;
  const sinHead = Math.sin(thetaHead);
  const cosHead = Math.cos(thetaHead);

  const maxY = pose.groundY - 2;
  const rawTorsoY = hipY - cosTorso * 12;
  const rawHeadY = hipY - cosTorso * 20 - cosHead * 8;

  pose.torsoWorldX = hipX + sinTorso * 12;
  pose.torsoWorldY = rawTorsoY > maxY ? maxY : rawTorsoY;
  pose.headWorldX = hipX + sinTorso * 20 + sinHead * 8;
  pose.headWorldY = rawHeadY > maxY ? maxY : rawHeadY;
}

function stepDroppedWeapon(dw: DroppedWeaponState, dt: number): void {
  if (!dw.active || dw.settled) return;

  dw.vy += WEAPON_GRAVITY * dt;
  dw.x += dw.vx * dt;
  dw.y += dw.vy * dt;
  dw.angleRad += dw.omega * dt;

  const floorLimit = dw.groundY - 4;
  if (dw.y >= floorLimit) {
    dw.y = floorLimit;
    if (dw.bounces === 0 && Math.abs(dw.vy) > 45) {
      dw.bounces = 1;
      dw.vy = -Math.abs(dw.vy) * 0.34;
      dw.vx *= 0.56;
      dw.omega *= 0.4;
    } else {
      dw.vy = 0;
      const dampLin = Math.exp(-9.0 * dt);
      const dampAng = Math.exp(-13.0 * dt);
      dw.vx *= dampLin;
      dw.omega *= dampAng;

      // Alinear siempre boca arriba (targetAngle = 0, volteo horizontal por facingRight)
      let normA = dw.angleRad % (Math.PI * 2);
      if (normA > Math.PI) normA -= Math.PI * 2;
      if (normA < -Math.PI) normA += Math.PI * 2;
      dw.angleRad = normA + (0 - normA) * Math.min(1, dt * 16);

      if (Math.abs(dw.vx) < 3.5 && Math.abs(dw.omega) < 0.35 && Math.abs(dw.angleRad) < 0.08) {
        dw.vx = 0;
        dw.vy = 0;
        dw.omega = 0;
        dw.angleRad = 0;
        dw.settled = true;
      }
    }
  }
}

function stepBloodDroplets(pose: ArticulatedDeathPose, dt: number): void {
  if (!pose.dropletsActive) return;
  const floorLimit = pose.groundY - 1;
  for (let i = 0; i < DEATH_BLOOD_DROPLETS; i++) {
    if (pose.dropletLanded[i] !== 0) continue;
    let vy = pose.dropletVy[i] + BLOOD_GRAVITY * dt;
    let x = pose.dropletX[i] + pose.dropletVx[i] * dt;
    let y = pose.dropletY[i] + vy * dt;
    if (y >= floorLimit) {
      y = floorLimit;
      vy = 0;
      pose.dropletVx[i] = 0;
      pose.dropletLanded[i] = 1;
    }
    pose.dropletX[i] = x;
    pose.dropletY[i] = y;
    pose.dropletVy[i] = vy;
  }
}

export class ArticulatedDeathStore {
  private readonly slots: ArticulatedDeathSlot[] = [];

  constructor() {
    for (let i = 0; i < DEATH_MAX_SLOTS; i++) {
      this.slots.push({
        used: false,
        fighterId: -1,
        slug: 'ninja',
        massKg: 80,
        tMass: 0.28,
        stageElapsed: 0,
        legOmega: 0,
        bounceAmpRad: 0,
        feetLiftAmp: 0,
        hasHitFloor: false,
        pose: createEmptyPose(),
      });
    }
  }

  public reset(): void {
    for (let i = 0; i < DEATH_MAX_SLOTS; i++) {
      resetSlot(this.slots[i]);
    }
  }

  public clearFighter(fighterId: number): void {
    for (let i = 0; i < DEATH_MAX_SLOTS; i++) {
      const slot = this.slots[i];
      if (slot.used && slot.fighterId === fighterId) {
        resetSlot(slot);
        return;
      }
    }
  }

  public getSlotCount(): number {
    return DEATH_MAX_SLOTS;
  }

  public getPoseBySlotIndex(index: number): ArticulatedDeathPose | null {
    if (index < 0 || index >= DEATH_MAX_SLOTS) return null;
    const slot = this.slots[index];
    return slot.used && slot.pose.active ? slot.pose : null;
  }

  public getPose(fighterId: number): ArticulatedDeathPose | null {
    for (let i = 0; i < DEATH_MAX_SLOTS; i++) {
      const slot = this.slots[i];
      if (slot.used && slot.fighterId === fighterId) {
        return slot.pose.active ? slot.pose : null;
      }
    }
    return null;
  }

  private findOrAllocateSlot(fighterId: number): ArticulatedDeathSlot | null {
    let firstFree: ArticulatedDeathSlot | null = null;
    for (let i = 0; i < DEATH_MAX_SLOTS; i++) {
      const slot = this.slots[i];
      if (slot.used && slot.fighterId === fighterId) {
        return slot;
      }
      if (!slot.used && firstFree === null) {
        firstFree = slot;
      }
    }
    return firstFree;
  }

  public stepInto(input: StepArticulatedDeathInput): ArticulatedDeathPose | null {
    // Si el luchador está vivo, desactivar su slot KO (0 allocs)
    if (input.isAlive) {
      for (let i = 0; i < DEATH_MAX_SLOTS; i++) {
        const slot = this.slots[i];
        if (slot.used && slot.fighterId === input.id) {
          resetSlot(slot);
          break;
        }
      }
      return null;
    }

    const slot = this.findOrAllocateSlot(input.id);
    if (!slot) return null;

    const dt =
      Number.isFinite(input.dtSec) && input.dtSec > 0
        ? input.dtSec > 0.05
          ? 0.05
          : input.dtSec
        : 1 / 60;

    const safeX = Number.isFinite(input.x) ? input.x : 0;
    const safeGroundY = Number.isFinite(input.groundY)
      ? input.groundY
      : Number.isFinite(input.y)
        ? input.y + 28
        : 501;

    const pose = slot.pose;
    // Resetear señal de un solo tick al inicio de cada paso
    pose.justHitFloor = false;

    // Inicialización en el primer tick de muerte (F1)
    if (!slot.used || !pose.active) {
      resetSlot(slot);
      slot.used = true;
      slot.fighterId = input.id;
      slot.slug = input.slug || 'ninja';

      const massKg = getFighterMassKg(slot.slug);
      const tMass = clamp((massKg - MASS_MIN_KG) / (MASS_MAX_KG - MASS_MIN_KG), 0, 1);
      slot.massKg = massKg;
      slot.tMass = tMass;
      slot.stageElapsed = 0;
      slot.legOmega = 0.75 + (1 - tMass) * 0.45;
      slot.bounceAmpRad = 0;
      slot.feetLiftAmp = 0;
      slot.hasHitFloor = false;

      const dir: 1 | -1 = input.facingRight ? 1 : -1;
      let fallDir: 1 | -1;
      if (input.lastHitDir > 0) {
        fallDir = 1;
      } else if (input.lastHitDir < 0) {
        fallDir = -1;
      } else if (Math.abs(input.vx) > 20) {
        fallDir = input.vx > 0 ? 1 : -1;
      } else {
        fallDir = (dir === 1 ? -1 : 1) as 1 | -1;
      }

      pose.active = true;
      pose.stage = 'F1';
      pose.elapsedSec = 0;
      pose.facingRight = input.facingRight;
      pose.fallDir = fallDir;
      pose.localFallSign = (fallDir === dir ? 1 : -1) as 1 | -1;
      pose.koRestitution = 0.28 - 0.16 * tMass;
      pose.legsFrameKind = 'idle';
      pose.legAngleRad = 0.04;
      pose.torsoRelRad = 0.12 * pose.localFallSign;
      pose.headRelRad = 0.22 * pose.localFallSign;
      pose.feetLiftY = 0;
      pose.settled = false;
      pose.impactDustActive = false;
      pose.impactDustTimer = 0;
      pose.impactDustDuration = 0.22;
      pose.headBloodAlpha = 0.45;
      pose.bloodPoolProgress = 0;
      pose.feetWorldX = safeX;
      pose.groundY = safeGroundY;

      updateWorldAnchors(pose);

      // Spawnear 6 gotas balísticas de sangre desde la cabeza (0 allocs)
      pose.dropletsActive = true;
      const baseSeed = ((input.id * 73) ^ (input.worldTick * 19) ^ 0x51a7) | 0;
      for (let i = 0; i < DEATH_BLOOD_DROPLETS; i++) {
        const r1 = deterministicUnit(baseSeed + i * 31);
        const r2 = deterministicUnit(baseSeed + i * 97 + 17);
        const r3 = deterministicUnit(baseSeed + i * 193 + 53);
        pose.dropletX[i] = pose.headWorldX + fallDir * (2 + r1 * 4);
        pose.dropletY[i] = pose.headWorldY - 2 + (r2 - 0.5) * 6;
        pose.dropletVx[i] = fallDir * (48 + r1 * 110) + (r3 - 0.5) * 28;
        pose.dropletVy[i] = -(55 + r2 * 105);
        pose.dropletSize[i] = r3 > 0.55 ? 3 : 2;
        pose.dropletColorIdx[i] = i % 3;
        pose.dropletLanded[i] = 0;
      }

      // Desprender el arma equipada hacia delante de las manos para que caiga limpia junto al cuerpo (sin tapar el torso)
      const dw = pose.droppedWeapon;
      if (input.equippedWeapon !== WeaponType.Fists && !input.isHolstered) {
        dw.active = true;
        dw.weaponType = input.equippedWeapon;
        dw.facingRight = input.facingRight;
        dw.groundY = safeGroundY;
        dw.x = safeX + dir * 13;
        dw.y = Math.min(safeGroundY - 14, safeGroundY - 34);
        dw.vx = dir * (44 + (1 - tMass) * 18) + clamp(input.vx * 0.2, -55, 55);
        dw.vy = -(105 + (1 - tMass) * 28);
        dw.angleRad = -0.35 * dir;
        dw.omega = dir * (6.8 + (1 - tMass) * 2.2);
        dw.bounces = 0;
        dw.settled = false;
      } else {
        dw.active = false;
        dw.settled = true;
      }
    }

    // Actualizar ancla horizontal y suelo si la física del cuerpo aún desliza levemente
    pose.feetWorldX = safeX;
    pose.groundY = safeGroundY;
    if (pose.droppedWeapon.active && !pose.droppedWeapon.settled) {
      pose.droppedWeapon.groundY = safeGroundY;
    }

    pose.elapsedSec += dt;
    slot.stageElapsed += dt;

    const sgn = pose.localFallSign;

    // Avanzar máquina de estados monótona F1 → F6
    if (pose.stage === 'F1') {
      const u = smoothstep(slot.stageElapsed / F1_DURATION_SEC);
      pose.legsFrameKind = 'idle';
      pose.legAngleRad = 0.04 + 0.12 * u;
      pose.torsoRelRad = (0.12 + 0.16 * u) * sgn;
      pose.headRelRad = (0.22 + 0.16 * u) * sgn;
      pose.feetLiftY = 0;
      pose.headBloodAlpha = 0.45 + 0.35 * u;
      pose.bloodPoolProgress = 0;
      // Brazos abiertos por shock del golpe
      pose.nearArmTargetX = -sgn * (4 + 8 * u);
      pose.nearArmTargetY = 8 - 7 * u;
      pose.farArmTargetX = sgn * (6 + 7 * u);
      pose.farArmTargetY = 6 - 6 * u;

      if (slot.stageElapsed >= F1_DURATION_SEC) {
        pose.stage = 'F2';
        slot.stageElapsed = 0;
      }
    } else if (pose.stage === 'F2') {
      const u = smoothstep(slot.stageElapsed / F2_DURATION_SEC);
      pose.legsFrameKind = 'buckle';
      pose.legAngleRad = 0.16 + 0.28 * u;
      slot.legOmega = 1.6 + 1.8 * u;
      pose.torsoRelRad = (0.28 + 0.04 * u) * sgn;
      pose.headRelRad = (0.38 - 0.10 * u) * sgn;
      pose.feetLiftY = 0;
      pose.headBloodAlpha = 0.8 + 0.12 * u;
      pose.bloodPoolProgress = 0;
      // Brazos comienzan a caer flácidos
      pose.nearArmTargetX = -sgn * (10 - 6 * u);
      pose.nearArmTargetY = 4 + 10 * u;
      pose.farArmTargetX = sgn * (11 - 4 * u);
      pose.farArmTargetY = 2 + 12 * u;

      if (slot.stageElapsed >= F2_DURATION_SEC) {
        pose.stage = 'F3';
        slot.stageElapsed = 0;
      }
    } else if (pose.stage === 'F3') {
      pose.legsFrameKind = 'buckle';
      // Péndulo invertido acelerando bajo GRAVITY_FALL
      const effectiveLenPx = 32 + 9 * slot.tMass;
      const sinTheta = Math.sin(pose.legAngleRad < 0.35 ? 0.35 : pose.legAngleRad);
      const alpha = (GRAVITY_FALL / effectiveLenPx) * sinTheta + 8.5;
      slot.legOmega += alpha * dt;
      pose.legAngleRad += slot.legOmega * dt;

      const fallT = clamp((pose.legAngleRad - 0.44) / (HALF_PI - 0.44), 0, 1);
      pose.torsoRelRad = (0.32 * (1 - fallT * 0.55)) * sgn;
      pose.headRelRad = (0.28 * (1 - fallT * 0.35)) * sgn;
      pose.feetLiftY = 0;
      pose.headBloodAlpha = 0.92 + 0.08 * fallT;
      pose.bloodPoolProgress = 0;
      // Brazos rezagados y abiertos hacia arriba/atrás por ingravidez en caída libre (F3)
      pose.nearArmTargetX = -sgn * (8 + 7 * fallT);
      pose.nearArmTargetY = 8 - 10 * fallT;
      pose.farArmTargetX = -sgn * (4 + 6 * fallT);
      pose.farArmTargetY = 6 - 11 * fallT;

      if (pose.legAngleRad >= HALF_PI) {
        pose.legAngleRad = HALF_PI;
        pose.stage = 'F4';
        pose.legsFrameKind = 'closed';
        slot.stageElapsed = 0;
        if (!slot.hasHitFloor) {
          slot.hasHitFloor = true;
          pose.justHitFloor = true;
        }
        slot.bounceAmpRad = Math.min(
          0.22,
          slot.legOmega * 0.026 * pose.koRestitution + 0.08 * pose.koRestitution
        );
        slot.feetLiftAmp = Math.min(5.0, 1.0 + 11.0 * pose.koRestitution);
        pose.impactDustActive = true;
        pose.impactDustDuration = 0.24;
        pose.impactDustTimer = 0.24;
        pose.headBloodAlpha = 1.0;

        // 4 trazos radiales deterministas de polvo al golpear el piso
        const dustDir = pose.fallDir;
        pose.streakDx[0] = dustDir * -1.0;
        pose.streakDy[0] = -0.35;
        pose.streakLen[0] = 11 + 4 * slot.tMass;

        pose.streakDx[1] = dustDir * -0.55;
        pose.streakDy[1] = -0.82;
        pose.streakLen[1] = 10 + 4 * slot.tMass;

        pose.streakDx[2] = dustDir * 0.48;
        pose.streakDy[2] = -0.85;
        pose.streakLen[2] = 11 + 4 * slot.tMass;

        pose.streakDx[3] = dustDir * 1.0;
        pose.streakDy[3] = -0.32;
        pose.streakLen[3] = 12 + 5 * slot.tMass;
      }
    } else if (pose.stage === 'F4') {
      const u = clamp(slot.stageElapsed / F4_DURATION_SEC, 0, 1);
      const bounceEnv = Math.sin(u * Math.PI);
      // Piernas ya cerradas al golpear el piso (0 penetración de botas bajo groundY)
      pose.legsFrameKind = 'closed';
      pose.legAngleRad = HALF_PI - bounceEnv * slot.bounceAmpRad;
      pose.feetLiftY = bounceEnv * slot.feetLiftAmp;
      pose.torsoRelRad = -bounceEnv * slot.bounceAmpRad * 0.55 * sgn;
      pose.headRelRad = (0.14 * bounceEnv - 0.04 * (1 - u)) * sgn;
      pose.headBloodAlpha = 1.0;
      pose.bloodPoolProgress = 0.16 * u;
      // Brazos golpean y rebotan suavemente hacia los costados del torso (sin hundirse bajo el piso)
      pose.nearArmTargetX = -sgn * (10 - 6 * u + bounceEnv * 3);
      pose.nearArmTargetY = 4 + 10 * u;
      pose.farArmTargetX = -sgn * (6 - 4.5 * u + bounceEnv * 2);
      pose.farArmTargetY = 3 + 9 * u;

      if (slot.stageElapsed >= F4_DURATION_SEC) {
        pose.stage = 'F5';
        slot.stageElapsed = 0;
      }
    } else if (pose.stage === 'F5') {
      const u = clamp(slot.stageElapsed / F5_DURATION_SEC, 0, 1);
      const microBounce = Math.sin(u * Math.PI) * slot.bounceAmpRad * 0.22 * (1 - u);
      pose.legsFrameKind = 'closed';
      pose.legAngleRad = HALF_PI - microBounce;
      pose.feetLiftY = microBounce * 5.0;
      pose.torsoRelRad = (1 - u) * 0.04 * sgn;
      pose.headRelRad = (0.04 + (1 - u) * 0.05) * sgn;
      pose.headBloodAlpha = 1.0;
      pose.bloodPoolProgress = 0.16 + 0.44 * u;
      // Brazos relajados cayendo planos junto al costado/cadera (0 penetración bajo groundY)
      pose.nearArmTargetX = -sgn * (4.0 - 1.5 * u);
      pose.nearArmTargetY = 14 + 3 * u;
      pose.farArmTargetX = -sgn * (1.5 - 1.0 * u);
      pose.farArmTargetY = 12 + 3 * u;

      if (slot.stageElapsed >= F5_DURATION_SEC) {
        pose.stage = 'F6';
        slot.stageElapsed = 0;
        pose.settled = true;
        pose.legAngleRad = HALF_PI;
        pose.feetLiftY = 0;
        pose.torsoRelRad = 0;
        pose.headRelRad = 0.04 * sgn;
      }
    } else {
      // F6: Reposo final articulado (brazos relajados al costado del torso/cadera, pies juntos al ras del piso)
      pose.legsFrameKind = 'closed';
      pose.settled = true;
      pose.legAngleRad = HALF_PI;
      pose.feetLiftY = 0;
      pose.torsoRelRad = 0;
      pose.headRelRad = 0.04 * sgn;
      pose.headBloodAlpha = 1.0;
      pose.nearArmTargetX = -sgn * 2.5;
      pose.nearArmTargetY = 17;
      pose.farArmTargetX = -sgn * 0.5;
      pose.farArmTargetY = 15;
      if (pose.bloodPoolProgress < 1) {
        pose.bloodPoolProgress = Math.min(1, pose.bloodPoolProgress + dt * 1.15);
      }
    }

    // Decaimiento del polvo radial F4
    if (pose.impactDustActive) {
      pose.impactDustTimer -= dt;
      if (pose.impactDustTimer <= 0) {
        pose.impactDustTimer = 0;
        pose.impactDustActive = false;
      }
    }

    // Actualizar anclas de mundo (para Tela Verlet 3C) + gotas de sangre + arma desprendida
    updateWorldAnchors(pose);
    stepBloodDroplets(pose, dt);
    stepDroppedWeapon(pose.droppedWeapon, dt);

    return pose;
  }
}

/**
 * Renderiza los FX de mundo de Subfase 3D en `worldCtx` (NUNCA `fighterCtx`):
 *   - Gotas balísticas de sangre (F1 → suelo)
 *   - Trazos radiales de polvo en el impacto F4
 *   - Arma desprendida con sombra de contacto y giro balístico
 *
 * CERO allocations, CERO `ctx.shadowBlur`, CERO `ctx.filter`.
 */
export function renderArticulatedDeathWorldFX(
  ctx: CanvasRenderingContext2D,
  store: ArticulatedDeathStore,
  weaponImages: Partial<Record<WeaponType, HTMLImageElement | null>>,
  reduceImpactFlashes: boolean
): void {
  const count = store.getSlotCount();
  const palette = reduceImpactFlashes ? BLOOD_PALETTE_DIM : BLOOD_PALETTE_FULL;
  const dropletAlpha = reduceImpactFlashes ? 0.62 : 0.94;
  const dustAlphaScale = reduceImpactFlashes ? 0.35 : 0.82;

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < count; i++) {
    const pose = store.getPoseBySlotIndex(i);
    if (!pose) continue;

    // 1. Gotas balísticas de sangre (pixel-locked, sin shadowBlur)
    if (pose.dropletsActive) {
      ctx.save();
      ctx.globalAlpha = dropletAlpha;
      for (let d = 0; d < DEATH_BLOOD_DROPLETS; d++) {
        const dx = Math.round(pose.dropletX[d]);
        const dy = Math.round(pose.dropletY[d]);
        const sz = pose.dropletSize[d] > 2.5 ? 3 : 2;
        const cIdx = pose.dropletColorIdx[d] % 3;
        // Micro contorno oscuro para legibilidad en cualquier arena
        ctx.fillStyle = '#290505';
        ctx.fillRect(dx - 1, dy - 1, sz + 1, sz + 1);
        ctx.fillStyle = palette[cIdx];
        ctx.fillRect(dx, dy, sz, sz - (pose.dropletLanded[d] !== 0 ? 1 : 0));
      }
      ctx.restore();
    }

    // 2. Trazos radiales de polvo de impacto F4 sobre el piso (respaldo oscuro #09090b + núcleo claro)
    if (pose.impactDustActive && pose.impactDustTimer > 0 && pose.impactDustDuration > 0) {
      const life = pose.impactDustTimer / pose.impactDustDuration; // 1 -> 0
      const expand = 1 - life;
      const originX = Math.round(pose.torsoWorldX);
      const originY = Math.round(pose.groundY - 4);
      ctx.save();
      ctx.globalAlpha = life * dustAlphaScale;
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let s = 0; s < DEATH_IMPACT_STREAKS; s++) {
        const sdx = pose.streakDx[s];
        const sdy = pose.streakDy[s];
        const sLen = pose.streakLen[s];
        const startDist = 7 + expand * 10;
        const endDist = startDist + sLen * (0.55 + 0.45 * life);
        ctx.moveTo(Math.round(originX + sdx * startDist), Math.round(originY + sdy * startDist));
        ctx.lineTo(Math.round(originX + sdx * endDist), Math.round(originY + sdy * endDist));
      }
      ctx.stroke();
      ctx.strokeStyle = reduceImpactFlashes ? '#94a3b8' : '#f8fafc';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // 3. Arma desprendida con sombra de contacto en el suelo (siempre boca arriba al asentarse)
    const dw = pose.droppedWeapon;
    if (dw.active && dw.weaponType !== WeaponType.Fists) {
      const wImg = weaponImages[dw.weaponType] ?? null;
      if (isWeaponSpriteDrawable(dw.weaponType, wImg)) {
        const grip = getWeaponGripConfig(dw.weaponType);
        const wDrawW = Math.round(grip.drawW * 0.92);
        const wDrawH = Math.round(grip.drawH * 0.92);
        const heightAboveFloor = Math.max(0, dw.groundY - dw.y);
        const shadowScale = Math.max(0.4, 1 - heightAboveFloor / 90);

        ctx.save();
        ctx.fillStyle = 'rgba(6, 8, 12, 0.36)';
        ctx.beginPath();
        ctx.ellipse(
          Math.round(dw.x),
          Math.round(dw.groundY - 1),
          Math.max(5, wDrawW * 0.34 * shadowScale),
          2.2 * shadowScale,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        ctx.translate(Math.round(dw.x), Math.round(dw.y));
        ctx.rotate(dw.angleRad);
        if (!dw.facingRight) {
          ctx.scale(-1, 1);
        }
        drawWeaponSprite(
          ctx,
          dw.weaponType,
          wImg,
          -wDrawW * 0.5,
          -wDrawH * 0.5,
          wDrawW,
          wDrawH
        );
        ctx.restore();
      }
    }
  }

  ctx.imageSmoothingEnabled = prevSmooth;
}
