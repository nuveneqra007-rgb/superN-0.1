// =============================================================
// GroundedShadow.ts — Sombra de contacto realista sin shadowBlur (Fase 3A v2.0)
//   - Anclada al suelo / plataforma real usando soleOffsetWorldPx
//   - Escalada por masa física, squash horizontal (rootScaleX) y altura
//   - Recorte horizontal exacto a los bordes de la plataforma (clipMinX..clipMaxX)
//   - Doble elipse pixel-locked (penumbra + núcleo), 0 allocations en hot path
// =============================================================

import type { PhysicsRect } from '../PhysicsStep';
import { GameConstants } from '../GameConstants';
import { PlayerFSMState } from '../PlayerState';
import {
  getBotLocomotionProfile,
  getPlayerLocomotionProfile,
} from './LocomotionPhase';
import { getFighterMassKg, MASS_REF_KG } from './FighterLiveDynamics';

const DEFAULT_GROUND_Y = 501;
const MAX_SHADOW_HEIGHT_PX = 220;
const SHADOW_COLOR_HEX = '#06080c';

export interface GroundedShadowGeometry {
  cx: number;
  cy: number;
  rxOuter: number;
  ryOuter: number;
  rxCore: number;
  ryCore: number;
  outerAlpha: number;
  coreAlpha: number;
  clipMinX: number;
  clipMaxX: number;
  visible: boolean;
}

export interface GroundedShadowParams {
  x: number;
  y: number;
  slug: string;
  onGround: boolean;
  isAlive: boolean;
  fsm: PlayerFSMState;
  isRolling?: boolean;
  rootScaleX?: number;
  platforms: readonly PhysicsRect[];
  massKg?: number;
  precomputedGroundY?: number;
  precomputedPlatMinX?: number;
  precomputedPlatMaxX?: number;
}

export function createGroundedShadowScratch(): GroundedShadowGeometry {
  return {
    cx: 0,
    cy: 0,
    rxOuter: 0,
    ryOuter: 0,
    rxCore: 0,
    ryCore: 0,
    outerAlpha: 0,
    coreAlpha: 0,
    clipMinX: -10000,
    clipMaxX: 10000,
    visible: false,
  };
}

export function computeGroundedShadowInto(
  params: GroundedShadowParams,
  out: GroundedShadowGeometry
): boolean {
  if (!params.isAlive) {
    out.visible = false;
    return false;
  }

  const normSlug = params.slug ? params.slug.trim().toLowerCase() : 'ninja';
  const prof =
    normSlug === 'ninja' || normSlug === 'gymrat' || normSlug === 'santaclo'
      ? getPlayerLocomotionProfile(normSlug)
      : getBotLocomotionProfile(normSlug);
  const soleOffset = prof ? prof.soleOffsetWorldPx : 0;

  const isCrouching =
    params.fsm === PlayerFSMState.Crouch ||
    params.fsm === PlayerFSMState.CrouchSlide ||
    Boolean(params.isRolling);
  const feetLocalY = isCrouching
    ? GameConstants.HitboxCrouch.y * 0.5
    : GameConstants.HitboxStand.y * 0.5;
  const feetY = params.y + feetLocalY + soleOffset;

  let groundY = DEFAULT_GROUND_Y;
  let clipMinX = -10000;
  let clipMaxX = 10000;

  if (params.precomputedGroundY !== undefined) {
    groundY = params.precomputedGroundY;
    clipMinX = params.precomputedPlatMinX ?? -10000;
    clipMaxX = params.precomputedPlatMaxX ?? 10000;
  } else {
    const platforms = params.platforms;
    for (let i = 0; i < platforms.length; i++) {
      const plat = platforms[i];
      if (
        params.x >= plat.x - 10 &&
        params.x <= plat.x + plat.w + 10 &&
        plat.y >= feetY - 14
      ) {
        if (plat.y < groundY) {
          groundY = plat.y;
          clipMinX = plat.x;
          clipMaxX = plat.x + plat.w;
        }
      }
    }
  }

  const dist = groundY > feetY ? groundY - feetY : 0;
  if (dist >= MAX_SHADOW_HEIGHT_PX) {
    out.visible = false;
    return false;
  }

  const massKg = params.massKg ?? getFighterMassKg(normSlug);
  const massWidthFactor = Math.sqrt(massKg / MASS_REF_KG);
  const scaleX =
    params.rootScaleX !== undefined && Number.isFinite(params.rootScaleX)
      ? Math.max(0.7, Math.min(1.4, params.rootScaleX))
      : 1;
  const rollFactor = params.isRolling ? 0.86 : 1.0;
  const heightRatio = Math.max(0, 1 - dist / MAX_SHADOW_HEIGHT_PX);
  const heightScale = Math.max(0.32, heightRatio);

  const rxOuterRaw = 19 * massWidthFactor * scaleX * rollFactor * heightScale;
  const ryOuterRaw = 5.0 * Math.pow(massWidthFactor, 0.45) * heightScale;

  out.cx = Math.round(params.x);
  out.cy = Math.round(params.onGround ? Math.min(groundY, feetY) - 1 : groundY - 1);
  out.rxOuter = Math.max(4, Math.round(rxOuterRaw * 2) / 2);
  out.ryOuter = Math.max(1.5, Math.round(ryOuterRaw * 2) / 2);
  out.rxCore = Math.max(2.5, Math.round(out.rxOuter * 0.62 * 2) / 2);
  out.ryCore = Math.max(1, Math.round(out.ryOuter * 0.62 * 2) / 2);

  const alphaScale = params.onGround ? 1.0 : heightRatio * heightRatio;
  out.outerAlpha = Math.round(0.24 * alphaScale * 1000) / 1000;
  out.coreAlpha = Math.round(0.46 * alphaScale * 1000) / 1000;
  out.clipMinX = clipMinX;
  out.clipMaxX = clipMaxX;
  out.visible = true;
  return true;
}

export function computeGroundedShadow(
  params: GroundedShadowParams
): GroundedShadowGeometry | null {
  const geom = createGroundedShadowScratch();
  return computeGroundedShadowInto(params, geom) ? geom : null;
}

export function drawGroundedShadow(
  ctx: CanvasRenderingContext2D,
  geom: GroundedShadowGeometry
): void {
  if (!geom.visible || geom.outerAlpha <= 0.005) return;

  const needsClip =
    geom.cx - geom.rxOuter < geom.clipMinX ||
    geom.cx + geom.rxOuter > geom.clipMaxX;

  ctx.save();
  if (needsClip) {
    const clipW = geom.clipMaxX - geom.clipMinX;
    if (clipW <= 0) {
      ctx.restore();
      return;
    }
    ctx.beginPath();
    ctx.rect(
      geom.clipMinX,
      geom.cy - geom.ryOuter - 4,
      clipW,
      geom.ryOuter * 2 + 8
    );
    ctx.clip();
  }

  ctx.fillStyle = SHADOW_COLOR_HEX;

  // Capa 1: Penumbra exterior
  ctx.globalAlpha = geom.outerAlpha;
  ctx.beginPath();
  ctx.ellipse(geom.cx, geom.cy, geom.rxOuter, geom.ryOuter, 0, 0, Math.PI * 2);
  ctx.fill();

  // Capa 2: Núcleo denso bajo las suelas
  ctx.globalAlpha = geom.coreAlpha;
  ctx.beginPath();
  ctx.ellipse(geom.cx, geom.cy, geom.rxCore, geom.ryCore, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
