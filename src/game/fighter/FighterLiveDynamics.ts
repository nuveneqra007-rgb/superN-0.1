// =============================================================
// FighterLiveDynamics.ts — Cinemática Física Real y Cero Allocations (Fase 3A v2.0)
// Módulo 100 % puro y determinista (sin DOM, sin allocations por tick en stepInto):
//   - Masa física continua (55..145 kg) para los 18 peleadores + curvas monotónicas
//   - Trayectoria aérea analítica bajo gravedad asimétrica real (GRAVITY_RISE / GRAVITY_FALL)
//   - Resorte vertical Symplectic Euler con conservación de volumen e impulso continuo C⁰
//   - Inclinación inercial (lean), detección de derrape (skid) y vaivén de cadera
//   - Roll acoplado a distancia real recorrida y tangente exacta al suelo
//   - Latigazo direccional (whiplash) + ring-buffer circular de 4 floats para head-lag
//   - Caída KO física (péndulo invertido bajo GRAVITY_FALL + rebote inelástico)
//   - 18 firmas de personalidad por luchador (sniper, zombie, berserker, punk, metrocop, agent, colossus)
// =============================================================

import { PLAYER_CONFIG } from '../PlayerController';
import type { PhysicsRect } from '../PhysicsStep';
import { PlayerFSMState } from '../PlayerState';
import { GameConstants } from '../GameConstants';
import {
  MassClass,
  RootPoseTransform,
  quantizeRootPoseInto,
  applyRootPoseToPointInto,
  getBotLocomotionProfile,
  getPlayerLocomotionProfile,
} from './LocomotionPhase';

export const MASS_MIN_KG = 55;
export const MASS_MAX_KG = 145;
export const MASS_REF_KG = 80;

const DEFAULT_GROUND_Y = 501;

const FIGHTER_MASS_KG_MAP: Readonly<Record<string, number>> = Object.freeze({
  // agile
  assassin: 58,
  punk: 60,
  ninja: 64,
  gangster: 66,
  agent: 68,
  // tactical
  sniper: 74,
  zombie: 74,
  cowboy: 76,
  thug: 78,
  police: 80,
  soldier: 82,
  metrocop: 84,
  santaclo: 88,
  // heavy
  biker: 100,
  gymrat: 108,
  mutant: 116,
  // colossus
  berserker: 132,
  tank: 145,
});

export function clampMassKg(massKg: number): number {
  if (!Number.isFinite(massKg)) return MASS_REF_KG;
  if (massKg < MASS_MIN_KG) return MASS_MIN_KG;
  if (massKg > MASS_MAX_KG) return MASS_MAX_KG;
  return massKg;
}

function fallbackMassFromClass(massClass?: MassClass): number {
  if (massClass === 'agile') return 63;
  if (massClass === 'tactical') return MASS_REF_KG;
  if (massClass === 'heavy') return 108;
  if (massClass === 'colossus') return 138;
  return MASS_REF_KG;
}

export function getFighterMassKg(slug: string, fallbackMassClass?: MassClass): number {
  const key = slug ? slug.trim().toLowerCase() : '';
  const direct = FIGHTER_MASS_KG_MAP[key];
  if (direct !== undefined) return direct;
  if (key === 'ninja' || key === 'gymrat' || key === 'santaclo') {
    const prof = getPlayerLocomotionProfile(key);
    return fallbackMassFromClass(prof.massClass);
  }
  const botProf = getBotLocomotionProfile(key);
  if (botProf) {
    return fallbackMassFromClass(botProf.massClass);
  }
  return fallbackMassFromClass(fallbackMassClass);
}

export interface MassPhysicsParams {
  massKg: number;
  massRatio: number;
  omegaN: number;
  zeta: number;
  maxSquash: number;
  maxJumpStretch: number;
  leanGain: number;
  hipSwayAmpPx: number;
  whiplashGain: number;
  koRestitution: number;
  koPendulumLengthPx: number;
}

export function computeMassPhysicsParams(
  massKg: number,
  out: MassPhysicsParams
): MassPhysicsParams {
  const m = clampMassKg(massKg);
  const ratio = m / MASS_REF_KG;
  const t = (m - MASS_MIN_KG) / (MASS_MAX_KG - MASS_MIN_KG); // 0..1

  out.massKg = m;
  out.massRatio = ratio;
  out.omegaN = 19.5 * Math.pow(MASS_REF_KG / m, 0.42);
  out.zeta = 0.56 + 0.24 * t;
  out.maxSquash = 0.11 + 0.11 * t;
  out.maxJumpStretch = 0.14 - 0.06 * t;
  out.leanGain = 0.14 - 0.06 * t;
  out.hipSwayAmpPx = 0.8 + 1.2 * t;
  out.whiplashGain = 1.15 * Math.pow(MASS_REF_KG / m, 0.45);
  out.koRestitution = 0.26 - 0.14 * t;
  out.koPendulumLengthPx = 22 + 12 * t;
  return out;
}

export interface AirTrajectoryPrediction {
  groundY: number;
  groundPlatMinX: number;
  groundPlatMaxX: number;
  heightAboveGround: number;
  timeToApexSec: number;
  apexHeightPx: number;
  predictedImpactVy: number;
  timeToImpactSec: number;
  nextTickX: number;
  nextTickY: number;
}

export function computeAirTrajectoryInto(
  x: number,
  y: number,
  vx: number,
  vy: number,
  feetY: number,
  platforms: readonly PhysicsRect[],
  out: AirTrajectoryPrediction
): AirTrajectoryPrediction {
  let groundY = DEFAULT_GROUND_Y;
  let platMinX = -10000;
  let platMaxX = 10000;

  for (let i = 0; i < platforms.length; i++) {
    const plat = platforms[i];
    if (x >= plat.x - 10 && x <= plat.x + plat.w + 10 && plat.y >= feetY - 8) {
      if (plat.y < groundY) {
        groundY = plat.y;
        platMinX = plat.x;
        platMaxX = plat.x + plat.w;
      }
    }
  }

  const gRise = PLAYER_CONFIG.GRAVITY_RISE;
  const gFall = PLAYER_CONFIG.GRAVITY_FALL;
  const vTerm = PLAYER_CONFIG.TERMINAL_VELOCITY;
  const tickDt = 1 / 60;

  const heightAboveGround = groundY > feetY ? groundY - feetY : 0;
  const gNow = vy < 0 ? gRise : gFall;
  const nextVy = Math.min(vTerm, vy + gNow * tickDt);

  out.groundY = groundY;
  out.groundPlatMinX = platMinX;
  out.groundPlatMaxX = platMaxX;
  out.heightAboveGround = heightAboveGround;
  out.nextTickX = x + vx * tickDt;
  out.nextTickY = y + nextVy * tickDt;

  if (heightAboveGround <= 0 && vy >= 0) {
    out.timeToApexSec = 0;
    out.apexHeightPx = 0;
    out.predictedImpactVy = vy > 0 ? Math.min(vTerm, vy) : 0;
    out.timeToImpactSec = 0;
    return out;
  }

  let tRise = 0;
  let fallDist = heightAboveGround;
  let vyStartFall = vy > 0 ? Math.min(vTerm, vy) : 0;

  if (vy < 0) {
    tRise = -vy / gRise;
    const dRise = (vy * vy) / (2 * gRise);
    fallDist = heightAboveGround + dRise;
    vyStartFall = 0;
  }

  out.timeToApexSec = tRise;
  out.apexHeightPx = fallDist;

  const dToTerm = (vTerm * vTerm - vyStartFall * vyStartFall) / (2 * gFall);
  let tFall = 0;
  let vImpact = vyStartFall;

  if (vyStartFall >= vTerm) {
    tFall = fallDist / vTerm;
    vImpact = vTerm;
  } else if (fallDist <= dToTerm) {
    vImpact = Math.sqrt(vyStartFall * vyStartFall + 2 * gFall * fallDist);
    tFall = (vImpact - vyStartFall) / gFall;
  } else {
    const tToTerm = (vTerm - vyStartFall) / gFall;
    const tRem = (fallDist - dToTerm) / vTerm;
    tFall = tToTerm + tRem;
    vImpact = vTerm;
  }

  out.predictedImpactVy = vImpact;
  out.timeToImpactSec = tRise + tFall;
  return out;
}

export interface RollPoseState {
  active: boolean;
  angleRad: number;
  liftY: number;
  frameIndex: number;
  groundY: number;
  groundedRoll: boolean;
}

export interface LiveFighterPose {
  rootPose: RootPoseTransform;
  extraTorsoRad: number;
  extraHeadRad: number;
  hipSwayX: number;
  deathFallProgress: number;
  deathFallAngleRad: number;
  skidDust: boolean;
  landingDust: boolean;
  landingIntensity: number;
  landingTremor: number;
  koBounceDust: boolean;
  rollState: RollPoseState;
  headWorldDelta: { x: number; y: number };
  torsoWorldDelta: { x: number; y: number };
  trajectory: AirTrajectoryPrediction;
}

export interface StepFighterDynamicsInput {
  id: number;
  slug: string;
  massClass?: MassClass;
  dtSec: number;
  worldTick: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  facingRight: boolean;
  isAlive: boolean;
  fsm: PlayerFSMState;
  isRolling: boolean;
  rollProgress: number;
  isAiming: boolean;
  hasLockedAim: boolean;
  hitstunTicks: number;
  hitFlashTicks: number;
  lastHitDir: number;
  health: number;
  maxHealth: number;
  locomotionPhase: number;
  locomotionMode: 'idle' | 'walk' | 'run';
  reduceImpactFlashes: boolean;
  platforms: readonly PhysicsRect[];
  feetLocalY?: number;
  combatLungeX?: number;
}

interface FighterDynamicsSlot {
  initialized: boolean;
  slug: string;
  worldScale: number;
  params: MassPhysicsParams;
  // Vertical squash/stretch spring
  squash: number;
  squashVel: number;
  maxAirVy: number;
  breathPhase: number;
  // Lean & skid spring
  leanRad: number;
  leanVel: number;
  skidTicks: number;
  hipSwaySmoothed: number;
  // Directional whiplash
  whiplashRad: number;
  whiplashVel: number;
  whiplashOffsetX: number;
  // 4-float circular head-lag ring buffer (zero arrays)
  hl0: number;
  hl1: number;
  hl2: number;
  hl3: number;
  hlWriteIdx: number;
  // Roll state
  wasRolling: boolean;
  prevRollProgress: number;
  rollAngle: number;
  rollAngVel: number;
  // KO inverted pendulum state
  koActive: boolean;
  koAngleRad: number;
  koAngVel: number;
  koBounced: boolean;
  // Previous tick kinematics
  prevX: number;
  prevY: number;
  prevVx: number;
  prevVy: number;
  prevOnGround: boolean;
  prevHitFlashTicks: number;
  prevHitstunTicks: number;
  // Pre-allocated scratch & output pose (never reallocated per tick)
  rawRootPose: RootPoseTransform;
  tmpPt: { x: number; y: number };
  pose: LiveFighterPose;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function resolveFighterWorldScale(slug: string): number {
  const key = slug ? slug.trim().toLowerCase() : 'ninja';
  if (key === 'ninja' || key === 'gymrat' || key === 'santaclo') {
    return getPlayerLocomotionProfile(key).worldScale;
  }
  const botProf = getBotLocomotionProfile(key);
  return botProf ? botProf.worldScale : 0.74;
}

function createFighterSlot(slug: string, massClass?: MassClass): FighterDynamicsSlot {
  const params: MassPhysicsParams = {
    massKg: MASS_REF_KG,
    massRatio: 1,
    omegaN: 19.5,
    zeta: 0.62,
    maxSquash: 0.14,
    maxJumpStretch: 0.12,
    leanGain: 0.12,
    hipSwayAmpPx: 1.1,
    whiplashGain: 1.15,
    koRestitution: 0.22,
    koPendulumLengthPx: 25,
  };
  computeMassPhysicsParams(getFighterMassKg(slug, massClass), params);

  return {
    initialized: false,
    slug,
    worldScale: resolveFighterWorldScale(slug),
    params,
    squash: 0,
    squashVel: 0,
    maxAirVy: 0,
    breathPhase: 0,
    leanRad: 0,
    leanVel: 0,
    skidTicks: 0,
    hipSwaySmoothed: 0,
    whiplashRad: 0,
    whiplashVel: 0,
    whiplashOffsetX: 0,
    hl0: 0,
    hl1: 0,
    hl2: 0,
    hl3: 0,
    hlWriteIdx: 0,
    wasRolling: false,
    prevRollProgress: 0,
    rollAngle: 0,
    rollAngVel: 0,
    koActive: false,
    koAngleRad: 0,
    koAngVel: 0,
    koBounced: false,
    prevX: 0,
    prevY: 0,
    prevVx: 0,
    prevVy: 0,
    prevOnGround: true,
    prevHitFlashTicks: 0,
    prevHitstunTicks: 0,
    rawRootPose: {
      offsetX: 0,
      offsetY: 0,
      scaleX: 1,
      scaleY: 1,
      rotationRad: 0,
      pivotY: 0,
    },
    tmpPt: { x: 0, y: 0 },
    pose: {
      rootPose: {
        offsetX: 0,
        offsetY: 0,
        scaleX: 1,
        scaleY: 1,
        rotationRad: 0,
        pivotY: 0,
      },
      extraTorsoRad: 0,
      extraHeadRad: 0,
      hipSwayX: 0,
      deathFallProgress: 0,
      deathFallAngleRad: 0,
      skidDust: false,
      landingDust: false,
      landingIntensity: 0,
      landingTremor: 0,
      koBounceDust: false,
      rollState: {
        active: false,
        angleRad: 0,
        liftY: 0,
        frameIndex: 0,
        groundY: DEFAULT_GROUND_Y,
        groundedRoll: false,
      },
      headWorldDelta: { x: 0, y: 0 },
      torsoWorldDelta: { x: 0, y: 0 },
      trajectory: {
        groundY: DEFAULT_GROUND_Y,
        groundPlatMinX: -10000,
        groundPlatMaxX: 10000,
        heightAboveGround: 0,
        timeToApexSec: 0,
        apexHeightPx: 0,
        predictedImpactVy: 0,
        timeToImpactSec: 0,
        nextTickX: 0,
        nextTickY: 0,
      },
    },
  };
}

function readRing4(slot: FighterDynamicsSlot, idx: number): number {
  const i = idx & 3;
  if (i === 0) return slot.hl0;
  if (i === 1) return slot.hl1;
  if (i === 2) return slot.hl2;
  return slot.hl3;
}

function writeRing4(slot: FighterDynamicsSlot, idx: number, value: number): void {
  const i = idx & 3;
  if (i === 0) slot.hl0 = value;
  else if (i === 1) slot.hl1 = value;
  else if (i === 2) slot.hl2 = value;
  else slot.hl3 = value;
}

export class FighterDynamicsStore {
  private readonly slots = new Map<number, FighterDynamicsSlot>();

  public reset(): void {
    this.slots.clear();
  }

  public getPose(id: number): LiveFighterPose | undefined {
    const slot = this.slots.get(id);
    return slot ? slot.pose : undefined;
  }

  public stepInto(input: StepFighterDynamicsInput): LiveFighterPose {
    let slot = this.slots.get(input.id);
    const normSlug = input.slug ? input.slug.toLowerCase() : 'ninja';
    if (!slot) {
      slot = createFighterSlot(normSlug, input.massClass);
      this.slots.set(input.id, slot);
    } else if (slot.slug !== normSlug) {
      slot.slug = normSlug;
      slot.worldScale = resolveFighterWorldScale(normSlug);
      computeMassPhysicsParams(getFighterMassKg(normSlug, input.massClass), slot.params);
    }

    const dt = Number.isFinite(input.dtSec) ? clamp(input.dtSec, 1 / 240, 1 / 30) : 1 / 60;
    const params = slot.params;
    const pose = slot.pose;

    if (!slot.initialized) {
      slot.initialized = true;
      slot.prevX = input.x;
      slot.prevY = input.y;
      slot.prevVx = input.vx;
      slot.prevVy = input.vy;
      slot.prevOnGround = input.onGround;
      slot.prevHitFlashTicks = input.hitFlashTicks;
      slot.prevHitstunTicks = input.hitstunTicks;
    }

    // Reset one-shot event flags
    pose.skidDust = false;
    pose.landingDust = false;
    pose.landingIntensity = 0;
    pose.landingTremor = 0;
    pose.koBounceDust = false;

    const isCrouched =
      input.fsm === PlayerFSMState.Crouch ||
      input.fsm === PlayerFSMState.CrouchSlide ||
      input.isRolling;
    const feetLocalY =
      input.feetLocalY !== undefined
        ? input.feetLocalY
        : isCrouched
          ? GameConstants.HitboxCrouch.y * 0.5
          : GameConstants.HitboxStand.y * 0.5;
    const feetY = input.y + feetLocalY;

    // 1) Analytical air trajectory under real asymmetric gravity
    computeAirTrajectoryInto(
      input.x,
      input.y,
      input.vx,
      input.vy,
      feetY,
      input.platforms,
      pose.trajectory
    );

    const isLowHp = input.maxHealth > 0 && input.health / input.maxHealth < 0.5;
    const isBerserkerRage = normSlug === 'berserker' && isLowHp;

    // 2) Vertical squash & stretch spring (Symplectic Euler, C⁰ continuity on landing)
    if (input.isAlive) {
      // Takeoff detection: smooth stretch kick via velocity
      if (slot.prevOnGround && !input.onGround && input.vy < -100) {
        const takeoffNorm = Math.min(1, Math.abs(input.vy) / PLAYER_CONFIG.JUMP_FORCE);
        slot.squashVel -= takeoffNorm * params.omegaN * params.maxJumpStretch * 1.4;
      }

      // Landing detection: impulse strictly on velocity (never position jump)
      if (!slot.prevOnGround && input.onGround) {
        const impactVy = Math.max(0, slot.maxAirVy, slot.prevVy);
        if (impactVy > 95) {
          const momentumFactor = params.massRatio * (impactVy / PLAYER_CONFIG.TERMINAL_VELOCITY);
          const normMomentum = Math.min(1.6, momentumFactor);
          slot.squashVel += normMomentum * params.omegaN * params.maxSquash * 2.15;
          if (impactVy > 180) {
            pose.landingDust = true;
          }
          pose.landingIntensity = Math.min(1, impactVy / PLAYER_CONFIG.TERMINAL_VELOCITY);
          if (params.massKg >= 125 && momentumFactor > 0.78) {
            pose.landingTremor = input.reduceImpactFlashes ? 0.8 : 2.0;
          }
        }
        slot.maxAirVy = 0;
      } else if (!input.onGround) {
        if (input.vy > slot.maxAirVy) {
          slot.maxAirVy = input.vy;
        }
      } else {
        slot.maxAirVy = 0;
      }

      // Breathing clock
      const baseBreathFreq = 2.6 / Math.sqrt(params.massRatio);
      const breathFreq = isBerserkerRage ? baseBreathFreq * 1.45 : baseBreathFreq;
      slot.breathPhase += dt * breathFreq;

      // Target squash
      let squashTarget = 0;
      if (!input.onGround) {
        if (input.vy < 0) {
          squashTarget =
            -params.maxJumpStretch *
            Math.min(1, Math.abs(input.vy) / PLAYER_CONFIG.JUMP_FORCE);
        } else {
          squashTarget =
            -params.maxJumpStretch *
            0.55 *
            Math.min(1, input.vy / PLAYER_CONFIG.TERMINAL_VELOCITY);
          // Smooth landing prep when < 80 ms to impact
          if (pose.trajectory.timeToImpactSec < 0.08 && input.vy > 110) {
            const prep = 1 - pose.trajectory.timeToImpactSec / 0.08;
            squashTarget = squashTarget * (1 - prep) + 0.025 * prep;
          }
        }
      } else if (input.locomotionMode === 'idle' && !input.isRolling) {
        let breathAmp = 0.012;
        if (normSlug === 'sniper' && (input.isAiming || input.hasLockedAim)) {
          breathAmp *= 0.15; // Sniper holds breath while aiming
        } else if (isBerserkerRage) {
          breathAmp *= 1.3; // Berserker rage breathing under 50% HP
        }
        squashTarget = Math.sin(slot.breathPhase) * breathAmp;
      }

      // Symplectic Euler integration
      const k = params.omegaN * params.omegaN;
      const c = 2 * params.zeta * params.omegaN;
      const accel = -k * (slot.squash - squashTarget) - c * slot.squashVel;
      slot.squashVel += accel * dt;
      slot.squash += slot.squashVel * dt;

      const minSq = -params.maxJumpStretch * 1.3;
      const maxSq = params.maxSquash * 1.4;
      if (slot.squash < minSq) {
        slot.squash = minSq;
        if (slot.squashVel < 0) slot.squashVel = 0;
      } else if (slot.squash > maxSq) {
        slot.squash = maxSq;
        if (slot.squashVel > 0) slot.squashVel = 0;
      }
    } else {
      slot.squash *= 0.8;
      slot.squashVel *= 0.7;
      slot.maxAirVy = 0;
    }

    // Volume-preserving squash & stretch
    const scaleX = 1 + slot.squash;
    const scaleY = 1 - slot.squash;

    // 3) Lean, skid & hip sway
    const facingSign = input.facingRight ? 1 : -1;
    const ax = (input.vx - slot.prevVx) / dt;

    if (input.isAlive && input.onGround && !input.isRolling) {
      const prevAbsVx = Math.abs(slot.prevVx);
      const curAbsVx = Math.abs(input.vx);
      const reversed = input.vx * slot.prevVx < 0 && prevAbsVx > 130;
      const hardBrake = prevAbsVx > 170 && curAbsVx < prevAbsVx * 0.45 && Math.abs(ax) > 1200;
      if (reversed || hardBrake) {
        slot.skidTicks = 3;
        pose.skidDust = true;
      }
    }
    if (slot.skidTicks > 0) {
      slot.skidTicks--;
    }

    let leanGainEff = params.leanGain;
    if (normSlug === 'agent') {
      leanGainEff *= 0.55; // Agent maintains composed upright posture
    }

    let leanTarget = 0;
    if (input.isAlive && !input.isRolling) {
      const localVx = input.vx * facingSign;
      const velLean = clamp(localVx / PLAYER_CONFIG.RUN_SPEED, -1.2, 1.2) * leanGainEff;
      const accelLean = clamp((ax * facingSign) / 2400, -1, 1) * leanGainEff * 0.35;
      leanTarget = velLean + accelLean;
      if (slot.skidTicks > 0) {
        const skidDir = slot.prevVx * facingSign >= 0 ? -1 : 1;
        leanTarget += skidDir * 0.085;
      }
      if (input.isAiming || input.hasLockedAim) {
        leanTarget *= 0.35;
      }
    }

    const omegaLean = 14;
    const zetaLean = 0.85;
    const leanAccel = -omegaLean * omegaLean * (slot.leanRad - leanTarget) - 2 * zetaLean * omegaLean * slot.leanVel;
    slot.leanVel += leanAccel * dt;
    slot.leanRad = clamp(slot.leanRad + slot.leanVel * dt, -0.26, 0.26);

    let hipSwayTarget = 0;
    if (input.isAlive && input.onGround && input.locomotionMode !== 'idle' && !input.isRolling) {
      const phaseRad = input.locomotionPhase * Math.PI * 2;
      if (normSlug === 'zombie') {
        hipSwayTarget =
          Math.sin(phaseRad) * params.hipSwayAmpPx * 1.35 +
          Math.sin(phaseRad * 2 + 0.6) * params.hipSwayAmpPx * 0.45;
      } else {
        const modeScale = input.locomotionMode === 'run' ? 1.0 : 0.65;
        hipSwayTarget = Math.sin(phaseRad) * params.hipSwayAmpPx * modeScale;
      }
    }
    slot.hipSwaySmoothed += (hipSwayTarget - slot.hipSwaySmoothed) * Math.min(1, dt * 16);
    pose.hipSwayX = slot.hipSwaySmoothed;

    // 4) Directional whiplash + 4-float circular head-lag ring buffer
    const newHit =
      input.isAlive &&
      (input.hitFlashTicks > slot.prevHitFlashTicks ||
        (input.hitstunTicks > 0 && slot.prevHitstunTicks === 0));
    if (newHit) {
      const hitDirWorld = input.lastHitDir === 0 ? -facingSign : Math.sign(input.lastHitDir);
      const localHitDir = hitDirWorld * facingSign;
      const flashScale = input.reduceImpactFlashes ? 0.4 : 1.0;
      slot.whiplashVel += localHitDir * 4.2 * params.whiplashGain * flashScale;
      slot.whiplashOffsetX = clamp(
        slot.whiplashOffsetX + localHitDir * 3.5 * params.whiplashGain * flashScale,
        -6,
        6
      );
    }

    if (input.isAlive) {
      const omegaW = 24;
      const zetaW = 0.55;
      const wAccel = -omegaW * omegaW * slot.whiplashRad - 2 * zetaW * omegaW * slot.whiplashVel;
      slot.whiplashVel += wAccel * dt;
      slot.whiplashRad = clamp(slot.whiplashRad + slot.whiplashVel * dt, -0.34, 0.34);
      slot.whiplashOffsetX *= Math.pow(0.72, dt * 60);
      if (Math.abs(slot.whiplashOffsetX) < 0.05) slot.whiplashOffsetX = 0;
    } else {
      slot.whiplashRad *= 0.7;
      slot.whiplashVel = 0;
      slot.whiplashOffsetX = 0;
    }

    const curTorsoRad = slot.leanRad + slot.whiplashRad * 0.65;
    const lagTicks = normSlug === 'zombie' ? 4 : 2;
    const readIdx = (slot.hlWriteIdx - lagTicks + 4) & 3;
    const delayedTorsoRad = readRing4(slot, readIdx);
    writeRing4(slot, slot.hlWriteIdx, curTorsoRad);
    slot.hlWriteIdx = (slot.hlWriteIdx + 1) & 3;

    let metrocopScanRad = 0;
    if (
      normSlug === 'metrocop' &&
      input.isAlive &&
      input.onGround &&
      input.locomotionMode === 'idle' &&
      !input.isAiming &&
      !input.hasLockedAim &&
      !input.isRolling
    ) {
      metrocopScanRad = Math.sin(input.worldTick * 0.045) * 0.08;
    }

    const lagGain = normSlug === 'zombie' ? 0.85 : 0.55;
    pose.extraTorsoRad = clamp(curTorsoRad, -0.32, 0.32);
    pose.extraHeadRad = clamp(
      (delayedTorsoRad - curTorsoRad) * lagGain + slot.whiplashRad * 0.45 + metrocopScanRad,
      -0.38,
      0.38
    );

    // Punk idle micro-bounce (±0.5 px)
    let punkOffsetY = 0;
    if (
      normSlug === 'punk' &&
      input.isAlive &&
      input.onGround &&
      input.locomotionMode === 'idle' &&
      !input.isRolling
    ) {
      punkOffsetY = Math.sin(input.worldTick * 0.24) * 0.5;
    }

    // 5) Ground-referenced Roll (angleRad coupled to displacement + exact ground tangency liftY)
    const rs = pose.rollState;
    rs.groundY = pose.trajectory.groundY;
    if (!input.isRolling || !input.isAlive) {
      rs.active = false;
      rs.angleRad = 0;
      rs.liftY = 0;
      rs.frameIndex = 0;
      rs.groundedRoll = false;
      slot.wasRolling = false;
      slot.prevRollProgress = 0;
      slot.rollAngle = 0;
      slot.rollAngVel = 0;
    } else {
      const p = clamp(input.rollProgress, 0, 1);
      if (!slot.wasRolling || p < slot.prevRollProgress - 0.5) {
        slot.wasRolling = true;
        slot.rollAngle = 0;
        slot.rollAngVel = 0;
      }
      rs.active = true;
      rs.groundedRoll = input.onGround;

      if (p < 0.14) {
        rs.frameIndex = 0;
        rs.angleRad = 0;
        rs.liftY = 0;
        slot.rollAngle = 0;
        slot.rollAngVel = 0;
      } else if (p <= 0.78) {
        const spinT = (p - 0.14) / (0.78 - 0.14);
        rs.frameIndex = spinT < 0.34 ? 1 : spinT < 0.67 ? 2 : 3;
        const forwardDx = (input.x - slot.prevX) * facingSign;
        const rollRadiusPx = 15 + (params.massRatio - 1) * 2.5;

        if (input.onGround) {
          if (Math.abs(forwardDx) < 0.25) {
            // Blocked against wall: brake rotation to 0
            slot.rollAngVel *= 0.6;
            if (Math.abs(slot.rollAngVel) < 0.2) slot.rollAngVel = 0;
          } else {
            const dThetaDist = Math.max(0, forwardDx) / rollRadiusPx;
            const targetAngle = spinT * Math.PI * 2;
            const catchup = Math.max(0, targetAngle - slot.rollAngle);
            const blend = 0.25 + spinT * 0.55;
            const dTheta = Math.max(0, dThetaDist * (1 - spinT * 0.4) + catchup * blend);
            const nextAngle = Math.min(Math.PI * 2, slot.rollAngle + dTheta);
            slot.rollAngVel = (nextAngle - slot.rollAngle) / dt;
            slot.rollAngle = nextAngle;
          }

          // Exact tangency of real tucked sprite to groundY (matches renderer pivotY = feetLocalY - 23 * worldScale)
          const ballEnv = Math.sin(spinT * Math.PI);
          const rx = 33 * slot.worldScale * (1 - 0.10 * ballEnv);
          const ry = 19 * slot.worldScale;
          const sinA = Math.sin(slot.rollAngle);
          const cosA = Math.cos(slot.rollAngle);
          const reachDown = Math.sqrt(rx * rx * sinA * sinA + ry * ry * cosA * cosA);
          const pivotWorldY = input.y + feetLocalY - 23 * slot.worldScale;
          const pivotHeightAboveGround = Math.max(1, pose.trajectory.groundY - pivotWorldY);
          rs.liftY = Math.max(0, reachDown - pivotHeightAboveGround);
        } else {
          // Airborne roll: keep angular momentum, no ground lift
          const nominalAirVel = (Math.PI * 2) / (PLAYER_CONFIG.ROLL_DURATION * 0.64);
          const airVel = slot.rollAngVel > 2 ? slot.rollAngVel : nominalAirVel;
          slot.rollAngVel = airVel;
          slot.rollAngle = Math.min(Math.PI * 2, slot.rollAngle + airVel * dt);
          rs.liftY = 0;
        }
        rs.angleRad = slot.rollAngle;
      } else {
        // Exit / recovery phase: NEVER rotated backward
        rs.frameIndex = p < 0.89 ? 4 : 5;
        rs.angleRad = 0;
        rs.liftY = 0;
      }
      slot.prevRollProgress = p;
    }

    // 6) Physical KO inverted-pendulum fall under GRAVITY_FALL + inelastic bounce
    if (input.isAlive) {
      slot.koActive = false;
      slot.koAngleRad = 0;
      slot.koAngVel = 0;
      slot.koBounced = false;
      pose.deathFallAngleRad = 0;
      pose.deathFallProgress = 0;
    } else {
      if (!slot.koActive) {
        slot.koActive = true;
        slot.koAngleRad = 0.06;
        slot.koAngVel = 1.6 + Math.min(2.4, Math.abs(input.vx) / 220);
        slot.koBounced = false;
      }
      const halfPi = Math.PI * 0.5;
      if (slot.koAngleRad < halfPi || slot.koAngVel !== 0) {
        const clampedAngle = clamp(slot.koAngleRad, 0.05, halfPi);
        const alpha = (PLAYER_CONFIG.GRAVITY_FALL / params.koPendulumLengthPx) * Math.sin(clampedAngle);
        slot.koAngVel += alpha * dt;
        slot.koAngleRad += slot.koAngVel * dt;

        if (slot.koAngleRad >= halfPi) {
          slot.koAngleRad = halfPi;
          if (!slot.koBounced && slot.koAngVel > 0.8) {
            slot.koBounced = true;
            slot.koAngVel = -slot.koAngVel * params.koRestitution;
            pose.koBounceDust = true;
          } else if (slot.koAngVel > 0) {
            slot.koAngVel = -slot.koAngVel * params.koRestitution * 0.45;
            if (Math.abs(slot.koAngVel) < 0.35) {
              slot.koAngVel = 0;
            }
          }
        }
      }
      pose.deathFallAngleRad = clamp(slot.koAngleRad, 0, halfPi);
      pose.deathFallProgress = clamp(pose.deathFallAngleRad / halfPi, 0, 1);
    }

    // 7) Assemble raw RootPoseTransform, quantize in-place & compute world deltas for Emissives
    const raw = slot.rawRootPose;
    if (input.isRolling || !input.isAlive) {
      raw.offsetX = 0;
      raw.offsetY = 0;
      raw.scaleX = 1;
      raw.scaleY = 1;
      raw.rotationRad = 0;
      raw.pivotY = feetLocalY;
    } else {
      const combatLungeX =
        input.combatLungeX !== undefined && Number.isFinite(input.combatLungeX)
          ? input.combatLungeX
          : 0;
      raw.offsetX = slot.whiplashOffsetX + slot.hipSwaySmoothed * 0.35 + combatLungeX;
      raw.offsetY = punkOffsetY;
      raw.scaleX = scaleX;
      raw.scaleY = scaleY;
      raw.rotationRad = slot.leanRad * 0.35 + slot.whiplashRad * 0.65;
      raw.pivotY = feetLocalY;
    }

    quantizeRootPoseInto(raw, pose.rootPose);

    const headLocalY = -feetLocalY * 0.72;
    const torsoLocalY = -feetLocalY * 0.15;
    applyRootPoseToPointInto(0, headLocalY, pose.rootPose, slot.tmpPt);
    pose.headWorldDelta.x = slot.tmpPt.x * facingSign;
    pose.headWorldDelta.y = slot.tmpPt.y - headLocalY;

    applyRootPoseToPointInto(0, torsoLocalY, pose.rootPose, slot.tmpPt);
    pose.torsoWorldDelta.x = slot.tmpPt.x * facingSign;
    pose.torsoWorldDelta.y = slot.tmpPt.y - torsoLocalY;

    // 8) Persist previous tick history
    slot.prevX = input.x;
    slot.prevY = input.y;
    slot.prevVx = input.vx;
    slot.prevVy = input.vy;
    slot.prevOnGround = input.onGround;
    slot.prevHitFlashTicks = input.hitFlashTicks;
    slot.prevHitstunTicks = input.hitstunTicks;

    return pose;
  }
}
