// =============================================================
// LocomotionPhase.ts — Módulo puro de verdad de locomoción (Fase 3-0)
// Sin dependencias de DOM ni de renderizadores (mantiene aislamiento
// estricto entre protagonistas y bots).
//   - Perfiles medidos desde src/data/locomotionProfile.json
//   - Detección automática de frame duplicado de cierre (H3)
//   - Avance de fase por distancia recorrida: 0 patinaje (H1 + H2)
//   - Reloj de reposo (idle) calibrado por clase de masa (H4)
//   - Contrato único RootPoseTransform para Canvas y Muzzle (H6)
// =============================================================

import locomotionProfileRaw from '../../data/locomotionProfile.json';

export type MassClass = 'agile' | 'tactical' | 'heavy' | 'colossus';

export interface CycleLocomotionProfile {
  totalFrames: number;
  effectiveFrames: number;
  dupClosing: boolean;
  stridePx: number;
  footfalls: number[];
}

export interface IdleLocomotionProfile {
  totalFrames: number;
  effectiveFrames: number;
  dupClosing: boolean;
  targetCycleSec: number;
}

export interface FighterLocomotionProfile {
  massClass: MassClass;
  worldScale: number;
  soleOffsetWorldPx: number;
  walk: CycleLocomotionProfile;
  run: CycleLocomotionProfile;
  idle: IdleLocomotionProfile;
  allAnimsDupClosing: boolean;
  nonDupAnims?: string[];
  strikeTips: Record<string, [number, number][]>;
}

interface LocomotionProfileDataset {
  version: string;
  generator: string;
  players: Record<'ninja' | 'gymrat' | 'santaclo', FighterLocomotionProfile>;
  bots: Record<string, FighterLocomotionProfile>;
}

const LOCOMOTION_DATASET = locomotionProfileRaw as unknown as LocomotionProfileDataset;

export function getPlayerLocomotionProfile(
  slug: 'ninja' | 'gymrat' | 'santaclo'
): FighterLocomotionProfile {
  return LOCOMOTION_DATASET.players[slug] ?? LOCOMOTION_DATASET.players.ninja;
}

export function getBotLocomotionProfile(slug: string): FighterLocomotionProfile | null {
  if (!slug) return null;
  return LOCOMOTION_DATASET.bots[slug] ?? null;
}

/**
 * H3: Detecta automáticamente un frame duplicado de cierre.
 * Devuelve `frames.length - 1` únicamente cuando `frames.length >= 2`,
 * `last.t === first.t` y (si ambos tienen `hip`) sus coordenadas de cadera son idénticas.
 */
export function getEffectiveFrameCount(
  frames: ReadonlyArray<{ t: number; hip?: [number, number] }>
): number {
  const len = frames.length;
  if (len < 2) return len;
  const first = frames[0];
  const last = frames[len - 1];
  if (last.t !== first.t) return len;
  if (first.hip && last.hip) {
    if (last.hip[0] !== first.hip[0] || last.hip[1] !== first.hip[1]) {
      return len;
    }
  }
  return len - 1;
}

export interface AdvanceLocomotionInput {
  phase: number;            // [0, 1)
  speedPxPerSec: number;    // |velocityX|
  dtSec: number;            // 1 / 60 en simulación fija
  stridePx: number;         // de locomotionProfile.json (walk.stridePx o run.stridePx)
  effectiveFrames: number;  // 9 en walk, 6 en run
  footfalls: readonly number[];
}

export interface AdvanceLocomotionResult {
  nextPhase: number;        // [0, 1)
  frameIndex: number;       // 0 .. effectiveFrames - 1
  footfallTriggered: boolean;
  footfallFrame: number | null;
}

/**
 * H1 + H2: Avanza la fase de locomoción [0, 1) proporcionalmente a la distancia
 * física recorrida (`|v| * dt / stridePx`), evitando patinaje y detectando pisadas exactas.
 */
export function advanceLocomotionPhase(
  input: AdvanceLocomotionInput
): AdvanceLocomotionResult {
  const effFrames = Math.max(1, Math.floor(input.effectiveFrames));
  const rawPhase = Number.isFinite(input.phase) ? input.phase : 0;
  const normPrevPhase = ((rawPhase % 1) + 1) % 1;
  const speed = Number.isFinite(input.speedPxPerSec) ? Math.abs(input.speedPxPerSec) : 0;
  const dt = Number.isFinite(input.dtSec) ? Math.max(0, input.dtSec) : 0;
  const stride = Number.isFinite(input.stridePx) ? Math.max(1, input.stridePx) : 1;

  const deltaCycles = (speed * dt) / stride;
  const prevAbsFrame = Math.floor(normPrevPhase * effFrames);
  const rawNextPhase = normPrevPhase + deltaCycles;
  const nextAbsFrame = Math.floor(rawNextPhase * effFrames);
  const nextPhase = rawNextPhase % 1;
  const frameIndex = Math.floor(nextPhase * effFrames) % effFrames;

  let footfallTriggered = false;
  let footfallFrame: number | null = null;

  if (nextAbsFrame > prevAbsFrame && input.footfalls.length > 0) {
    for (let f = prevAbsFrame + 1; f <= nextAbsFrame; f++) {
      const candidate = f % effFrames;
      if (input.footfalls.includes(candidate)) {
        footfallTriggered = true;
        footfallFrame = candidate;
        break;
      }
    }
  }

  return {
    nextPhase,
    frameIndex,
    footfallTriggered,
    footfallFrame,
  };
}

/**
 * H4: Reloj de respiración/reposo (idle) calibrado por clase de masa.
 */
export function computeIdleFrameIndex(
  worldTick: number,
  effectiveFrames: number,
  targetCycleSec: number,
  ticksPerSec = 60
): number {
  const eff = Math.max(1, Math.floor(effectiveFrames));
  const rate = Number.isFinite(ticksPerSec) && ticksPerSec > 0 ? ticksPerSec : 60;
  const cycleSec = Number.isFinite(targetCycleSec) && targetCycleSec > 0 ? targetCycleSec : 1;
  const cycleTicks = Math.max(1, cycleSec * rate);
  const tick = Number.isFinite(worldTick) ? Math.max(0, worldTick) : 0;
  return Math.floor(((tick % cycleTicks) / cycleTicks) * eff) % eff;
}

// -------------------------------------------------------------
// H6: Contrato único RootPoseTransform (Canvas 2D <-> Muzzle)
// -------------------------------------------------------------

export interface RootPoseTransform {
  offsetX: number;     // cuantizado a 0.5 px
  offsetY: number;     // cuantizado a 0.5 px
  scaleX: number;      // cuantizado a 1/32
  scaleY: number;      // cuantizado a 1/32
  rotationRad: number; // rotación alrededor de (0, pivotY)
  pivotY: number;      // normalmente feetLocalY
}

export const IDENTITY_ROOT_POSE: Readonly<RootPoseTransform> = Object.freeze({
  offsetX: 0,
  offsetY: 0,
  scaleX: 1,
  scaleY: 1,
  rotationRad: 0,
  pivotY: 0,
});

function quantizeHalfPx(v: number): number {
  if (!Number.isFinite(v)) return 0;
  const q = Math.round(v * 2) / 2;
  return q === 0 ? 0 : q;
}

function quantizeScale32(v: number): number {
  if (!Number.isFinite(v)) return 1;
  const clamped = Math.min(1.5, Math.max(0.5, v));
  return Math.round(clamped * 32) / 32;
}

export function quantizeRootPoseInto(
  src: RootPoseTransform,
  out: RootPoseTransform
): void {
  out.offsetX = quantizeHalfPx(src.offsetX);
  out.offsetY = quantizeHalfPx(src.offsetY);
  out.scaleX = quantizeScale32(src.scaleX);
  out.scaleY = quantizeScale32(src.scaleY);
  out.rotationRad = Number.isFinite(src.rotationRad)
    ? (src.rotationRad === 0 ? 0 : src.rotationRad)
    : 0;
  out.pivotY = Number.isFinite(src.pivotY)
    ? (src.pivotY === 0 ? 0 : src.pivotY)
    : 0;
}

export function quantizeRootPose(pose: RootPoseTransform): RootPoseTransform {
  const out: RootPoseTransform = {
    offsetX: 0,
    offsetY: 0,
    scaleX: 1,
    scaleY: 1,
    rotationRad: 0,
    pivotY: 0,
  };
  quantizeRootPoseInto(pose, out);
  return out;
}

export function isIdentityRootPose(pose?: RootPoseTransform | null): boolean {
  if (!pose) return true;
  if (
    pose.offsetX === 0 &&
    pose.offsetY === 0 &&
    pose.scaleX === 1 &&
    pose.scaleY === 1 &&
    pose.rotationRad === 0
  ) {
    return true;
  }
  return (
    quantizeHalfPx(pose.offsetX) === 0 &&
    quantizeHalfPx(pose.offsetY) === 0 &&
    quantizeScale32(pose.scaleX) === 1 &&
    quantizeScale32(pose.scaleY) === 1 &&
    (!Number.isFinite(pose.rotationRad) || pose.rotationRad === 0)
  );
}

export function applyRootPoseToCanvas(
  ctx: CanvasRenderingContext2D,
  pose?: RootPoseTransform | null
): void {
  if (!pose || isIdentityRootPose(pose)) return;
  const offsetX = quantizeHalfPx(pose.offsetX);
  const offsetY = quantizeHalfPx(pose.offsetY);
  const scaleX = quantizeScale32(pose.scaleX);
  const scaleY = quantizeScale32(pose.scaleY);
  const rotationRad = Number.isFinite(pose.rotationRad)
    ? (pose.rotationRad === 0 ? 0 : pose.rotationRad)
    : 0;
  const pivotY = Number.isFinite(pose.pivotY)
    ? (pose.pivotY === 0 ? 0 : pose.pivotY)
    : 0;
  ctx.translate(offsetX, offsetY + pivotY);
  if (rotationRad !== 0) ctx.rotate(rotationRad);
  if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);
  ctx.translate(0, -pivotY);
}

export function applyRootPoseToPointInto(
  x: number,
  y: number,
  pose: RootPoseTransform | null | undefined,
  out: { x: number; y: number }
): void {
  if (!pose || isIdentityRootPose(pose)) {
    out.x = x;
    out.y = y;
    return;
  }
  const offsetX = quantizeHalfPx(pose.offsetX);
  const offsetY = quantizeHalfPx(pose.offsetY);
  const scaleX = quantizeScale32(pose.scaleX);
  const scaleY = quantizeScale32(pose.scaleY);
  const rotationRad = Number.isFinite(pose.rotationRad)
    ? (pose.rotationRad === 0 ? 0 : pose.rotationRad)
    : 0;
  const pivotY = Number.isFinite(pose.pivotY)
    ? (pose.pivotY === 0 ? 0 : pose.pivotY)
    : 0;
  const lx = x;
  const ly = y - pivotY;
  const sx = lx * scaleX;
  const sy = ly * scaleY;
  const cosR = Math.cos(rotationRad);
  const sinR = Math.sin(rotationRad);
  const rx = sx * cosR - sy * sinR;
  const ry = sx * sinR + sy * cosR;
  out.x = rx + offsetX;
  out.y = ry + offsetY + pivotY;
}

export function applyRootPoseToPoint(
  x: number,
  y: number,
  pose?: RootPoseTransform | null
): { x: number; y: number } {
  const out = { x, y };
  applyRootPoseToPointInto(x, y, pose, out);
  return out;
}
