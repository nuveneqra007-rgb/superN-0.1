// =============================================================
// CombatFX.ts — Motor Puro de Combate Vivo (Subfase 3B · SuperN)
//
// Invariantes estrictas:
//  - 100 % capa visual (CERO cambios de gameplay, hit frames, daño ni cooldowns).
//  - CERO asignaciones de memoria en rutas calientes (60 Hz + render).
//  - CERO ctx.shadowBlur / ctx.filter (pixel-locked + Dual-Kawase Emissive pass).
//  - Aislado de playerRigbyRenderer.ts y botRigbyRenderer.ts.
//  - Determinista y testeable en Node sin DOM.
// =============================================================

import { getWeaponHitFrame, WeaponType } from '../WeaponData';
import { clampAimAngle } from '../WeaponKinematics';
import {
  applyRootPoseToPointInto,
  getBotLocomotionProfile,
  getPlayerLocomotionProfile,
  RootPoseTransform,
} from './LocomotionPhase';
import { clampMassKg, getFighterMassKg, MASS_REF_KG } from './FighterLiveDynamics';
import type { WorldPointLight } from '../render/webgl/BiomeLighting';

export const TRAIL_MAX_POINTS = 6;
export const TRAIL_MAX_AGE_TICKS = 6;
export const MAX_COMBAT_FX = 48;
export const MAX_TELEPORT_JUMP_PX = 95;
export const COMBAT_MAX_DYNAMIC_LIGHTS = 8;

// Códigos compactos de micro-FX globales en arrays planos (0 allocs)
export const FX_KIND_CONTACT_SPARK = 0;
export const FX_KIND_BAZOOKA_BACKBLAST = 1;
export const FX_KIND_GRENADE_PIN_SPARK = 2;
export const FX_KIND_SMOKE_PUFF = 3;

const PALETTE_WARM_AMBER = 0;
const PALETTE_STEEL_CYAN = 1;
const PALETTE_ELECTRIC_BLUE = 2;
const PALETTE_WHITE_KINETIC = 3;
const PALETTE_SMOKE_GREY = 4;

const SPARK_PRIMARY_COLORS: readonly string[] = [
  '#fef08a', // warm amber
  '#ffffff', // steel cyan
  '#e0f2fe', // electric blue
  '#ffffff', // white kinetic
  '#94a3b8', // smoke grey
];

const SPARK_SECONDARY_COLORS: readonly string[] = [
  '#f59e0b', // warm amber
  '#93c5fd', // steel cyan
  '#38bdf8', // electric blue
  '#cbd5e1', // white kinetic
  '#64748b', // smoke grey
];

export type WeaponCombatKind = 'firearm' | 'melee' | 'throwable' | 'powerup';

export type FirearmRecoilClass =
  | 'none'
  | 'pistol'
  | 'smg'
  | 'rifle'
  | 'shotgun'
  | 'sniper'
  | 'bazooka'
  | 'continuous'
  | 'bow';

export type MeleeWeightClass = 'none' | 'unarmed' | 'light' | 'medium' | 'heavy';

export type CycleActionKind = 'none' | 'pump' | 'bolt';

export type TrailVisualStyle =
  | 'none'
  | 'kinetic'
  | 'steel'
  | 'electric'
  | 'blunt'
  | 'whip'
  | 'feather'
  | 'heavy';

export interface WeaponCombatProfile {
  readonly weaponType: WeaponType;
  readonly kind: WeaponCombatKind;
  readonly recoilClass: FirearmRecoilClass;
  readonly meleeWeight: MeleeWeightClass;
  readonly cycleKind: CycleActionKind;
  readonly hasBackblast: boolean;
  readonly continuousVibrationAmp: number;
  // Parámetros de retroceso (armas de fuego)
  readonly recoilKickPx: number;
  readonly recoilRotRad: number;
  readonly recoilOmega: number;
  readonly recoilZeta: number;
  readonly burstHeatGain: number;
  readonly burstJitterRad: number;
  readonly burstJitterPx: number;
  readonly torsoRecoilRad: number;
  readonly headRecoilRad: number;
  // Parámetros de peso visual melee
  readonly windupTorsoRad: number;
  readonly impactLungePx: number;
  readonly followThroughScale: number;
  readonly hitConnectRecoilPx: number;
  // Parámetros de estela pixel-locked
  readonly trailStyle: TrailVisualStyle;
  readonly trailColor: string;
  readonly trailSecondaryColor: string;
  readonly trailEmissiveColor: string;
  readonly trailWidthPx: number;
  readonly trailHot: boolean;
}

function makeFirearmProfile(
  weaponType: WeaponType,
  recoilClass: Exclude<FirearmRecoilClass, 'none'>,
  overrides: Partial<WeaponCombatProfile> = {}
): WeaponCombatProfile {
  return Object.freeze({
    weaponType,
    kind: 'firearm',
    recoilClass,
    meleeWeight: 'none',
    cycleKind: 'none',
    hasBackblast: false,
    continuousVibrationAmp: 0,
    recoilKickPx: 3.0,
    recoilRotRad: -0.1,
    recoilOmega: 32,
    recoilZeta: 0.9,
    burstHeatGain: 0,
    burstJitterRad: 0,
    burstJitterPx: 0,
    torsoRecoilRad: -0.08,
    headRecoilRad: -0.04,
    windupTorsoRad: 0,
    impactLungePx: 0,
    followThroughScale: 0,
    hitConnectRecoilPx: 0,
    trailStyle: 'none',
    trailColor: '',
    trailSecondaryColor: '',
    trailEmissiveColor: '',
    trailWidthPx: 0,
    trailHot: false,
    ...overrides,
  });
}

function makeMeleeProfile(
  weaponType: WeaponType,
  meleeWeight: Exclude<MeleeWeightClass, 'none'>,
  overrides: Partial<WeaponCombatProfile> = {}
): WeaponCombatProfile {
  const defaultWindup =
    meleeWeight === 'heavy'
      ? -0.2
      : meleeWeight === 'medium'
        ? -0.13
        : meleeWeight === 'light'
          ? -0.08
          : -0.06;
  const defaultLunge =
    meleeWeight === 'heavy'
      ? 6.0
      : meleeWeight === 'medium'
        ? 5.0
        : meleeWeight === 'light'
          ? 4.0
          : 4.2;
  const defaultFollow =
    meleeWeight === 'heavy'
      ? 1.0
      : meleeWeight === 'medium'
        ? 0.72
        : meleeWeight === 'light'
          ? 0.45
          : 0.4;
  const defaultHitRecoil =
    meleeWeight === 'unarmed' ? -1.5 : meleeWeight === 'heavy' ? -2.2 : -1.8;

  return Object.freeze({
    weaponType,
    kind: 'melee',
    recoilClass: 'none',
    meleeWeight,
    cycleKind: 'none',
    hasBackblast: false,
    continuousVibrationAmp: 0,
    recoilKickPx: 0,
    recoilRotRad: 0,
    recoilOmega: 28,
    recoilZeta: 0.9,
    burstHeatGain: 0,
    burstJitterRad: 0,
    burstJitterPx: 0,
    torsoRecoilRad: 0,
    headRecoilRad: 0,
    windupTorsoRad: defaultWindup,
    impactLungePx: defaultLunge,
    followThroughScale: defaultFollow,
    hitConnectRecoilPx: defaultHitRecoil,
    trailStyle: 'blunt',
    trailColor: '#f8fafc',
    trailSecondaryColor: '#fbbf24',
    trailEmissiveColor: '#fde68a',
    trailWidthPx: 4,
    trailHot: false,
    ...overrides,
  });
}

function makeThrowableProfile(weaponType: WeaponType): WeaponCombatProfile {
  return Object.freeze({
    weaponType,
    kind: 'throwable',
    recoilClass: 'none',
    meleeWeight: 'none',
    cycleKind: 'none',
    hasBackblast: false,
    continuousVibrationAmp: 0,
    recoilKickPx: 0,
    recoilRotRad: 0,
    recoilOmega: 28,
    recoilZeta: 0.9,
    burstHeatGain: 0,
    burstJitterRad: 0,
    burstJitterPx: 0,
    torsoRecoilRad: 0,
    headRecoilRad: 0,
    windupTorsoRad: -0.14,
    impactLungePx: 0,
    followThroughScale: 0.3,
    hitConnectRecoilPx: 0,
    trailStyle: 'none',
    trailColor: '',
    trailSecondaryColor: '',
    trailEmissiveColor: '',
    trailWidthPx: 0,
    trailHot: false,
  });
}

function makePowerupProfile(weaponType: WeaponType): WeaponCombatProfile {
  return Object.freeze({
    weaponType,
    kind: 'powerup',
    recoilClass: 'none',
    meleeWeight: 'none',
    cycleKind: 'none',
    hasBackblast: false,
    continuousVibrationAmp: 0,
    recoilKickPx: 0,
    recoilRotRad: 0,
    recoilOmega: 28,
    recoilZeta: 0.9,
    burstHeatGain: 0,
    burstJitterRad: 0,
    burstJitterPx: 0,
    torsoRecoilRad: 0,
    headRecoilRad: 0,
    windupTorsoRad: 0,
    impactLungePx: 0,
    followThroughScale: 0,
    hitConnectRecoilPx: 0,
    trailStyle: 'none',
    trailColor: '',
    trailSecondaryColor: '',
    trailEmissiveColor: '',
    trailWidthPx: 0,
    trailHot: false,
  });
}

/**
 * Catálogo exhaustivo y congelado para los 53 WeaponType reales del juego:
 * 25 armas de fuego + 21 armas cuerpo a cuerpo + 5 arrojadizas + 2 powerups.
 */
export const COMBAT_WEAPON_PROFILES: Readonly<Record<WeaponType, WeaponCombatProfile>> =
  Object.freeze({
    // ── MELEE: UNARMED (1) ──
    [WeaponType.Fists]: makeMeleeProfile(WeaponType.Fists, 'unarmed', {
      trailStyle: 'kinetic',
      trailColor: '#f8fafc',
      trailSecondaryColor: '#cbd5e1',
      trailEmissiveColor: '#f8fafc',
      trailWidthPx: 3,
      trailHot: false,
    }),

    // ── MELEE: LIGHT (6) ──
    [WeaponType.Knife]: makeMeleeProfile(WeaponType.Knife, 'light', {
      trailStyle: 'steel',
      trailColor: '#ffffff',
      trailSecondaryColor: '#93c5fd',
      trailEmissiveColor: '#bae6fd',
      trailWidthPx: 3,
      trailHot: true,
    }),
    [WeaponType.Katana]: makeMeleeProfile(WeaponType.Katana, 'light', {
      trailStyle: 'steel',
      trailColor: '#ffffff',
      trailSecondaryColor: '#93c5fd',
      trailEmissiveColor: '#bae6fd',
      trailWidthPx: 3.5,
      trailHot: true,
    }),
    [WeaponType.Sword]: makeMeleeProfile(WeaponType.Sword, 'light', {
      trailStyle: 'steel',
      trailColor: '#ffffff',
      trailSecondaryColor: '#93c5fd',
      trailEmissiveColor: '#bae6fd',
      trailWidthPx: 3.5,
      trailHot: true,
    }),
    [WeaponType.Whip]: makeMeleeProfile(WeaponType.Whip, 'light', {
      trailStyle: 'whip',
      trailColor: '#fef3c7',
      trailSecondaryColor: '#d97706',
      trailEmissiveColor: '#fbbf24',
      trailWidthPx: 3,
      trailHot: false,
    }),
    [WeaponType.Bottle]: makeMeleeProfile(WeaponType.Bottle, 'light', {
      trailStyle: 'steel',
      trailColor: '#ecfdf5',
      trailSecondaryColor: '#34d399',
      trailEmissiveColor: '#6ee7b7',
      trailWidthPx: 3,
      trailHot: false,
    }),
    [WeaponType.Pillow]: makeMeleeProfile(WeaponType.Pillow, 'light', {
      trailStyle: 'feather',
      trailColor: '#ffffff',
      trailSecondaryColor: '#e2e8f0',
      trailEmissiveColor: '#f1f5f9',
      trailWidthPx: 3.5,
      trailHot: false,
    }),

    // ── MELEE: MEDIUM (10) ──
    [WeaponType.Machete]: makeMeleeProfile(WeaponType.Machete, 'medium', {
      trailStyle: 'steel',
      trailColor: '#ffffff',
      trailSecondaryColor: '#93c5fd',
      trailEmissiveColor: '#bae6fd',
      trailWidthPx: 4,
      trailHot: true,
    }),
    [WeaponType.Baton]: makeMeleeProfile(WeaponType.Baton, 'medium', {
      trailStyle: 'blunt',
      trailColor: '#f8fafc',
      trailSecondaryColor: '#fbbf24',
      trailEmissiveColor: '#fde68a',
      trailWidthPx: 4,
      trailHot: false,
    }),
    [WeaponType.ShockBaton]: makeMeleeProfile(WeaponType.ShockBaton, 'medium', {
      trailStyle: 'electric',
      trailColor: '#e0f2fe',
      trailSecondaryColor: '#38bdf8',
      trailEmissiveColor: '#38bdf8',
      trailWidthPx: 4,
      trailHot: true,
    }),
    [WeaponType.CueStick]: makeMeleeProfile(WeaponType.CueStick, 'medium', {
      trailStyle: 'blunt',
      trailColor: '#f8fafc',
      trailSecondaryColor: '#fbbf24',
      trailEmissiveColor: '#fde68a',
      trailWidthPx: 3.5,
      trailHot: false,
    }),
    [WeaponType.Bat]: makeMeleeProfile(WeaponType.Bat, 'medium', {
      trailStyle: 'blunt',
      trailColor: '#f8fafc',
      trailSecondaryColor: '#fbbf24',
      trailEmissiveColor: '#fde68a',
      trailWidthPx: 4,
      trailHot: false,
    }),
    [WeaponType.LeadPipe]: makeMeleeProfile(WeaponType.LeadPipe, 'medium', {
      trailStyle: 'blunt',
      trailColor: '#f8fafc',
      trailSecondaryColor: '#fbbf24',
      trailEmissiveColor: '#fde68a',
      trailWidthPx: 4,
      trailHot: false,
    }),
    [WeaponType.Pipe]: makeMeleeProfile(WeaponType.Pipe, 'medium', {
      trailStyle: 'blunt',
      trailColor: '#f8fafc',
      trailSecondaryColor: '#fbbf24',
      trailEmissiveColor: '#fde68a',
      trailWidthPx: 4,
      trailHot: false,
    }),
    [WeaponType.Chain]: makeMeleeProfile(WeaponType.Chain, 'medium', {
      trailStyle: 'blunt',
      trailColor: '#f8fafc',
      trailSecondaryColor: '#fbbf24',
      trailEmissiveColor: '#fde68a',
      trailWidthPx: 4,
      trailHot: false,
    }),
    [WeaponType.Teapot]: makeMeleeProfile(WeaponType.Teapot, 'medium', {
      trailStyle: 'blunt',
      trailColor: '#f8fafc',
      trailSecondaryColor: '#fbbf24',
      trailEmissiveColor: '#fde68a',
      trailWidthPx: 4,
      trailHot: false,
    }),
    [WeaponType.Flagpole]: makeMeleeProfile(WeaponType.Flagpole, 'medium', {
      trailStyle: 'blunt',
      trailColor: '#f8fafc',
      trailSecondaryColor: '#fbbf24',
      trailEmissiveColor: '#fde68a',
      trailWidthPx: 4,
      trailHot: false,
    }),

    // ── MELEE: HEAVY (4) ──
    [WeaponType.Axe]: makeMeleeProfile(WeaponType.Axe, 'heavy', {
      trailStyle: 'heavy',
      trailColor: '#fff7ed',
      trailSecondaryColor: '#f59e0b',
      trailEmissiveColor: '#fb923c',
      trailWidthPx: 5,
      trailHot: true,
    }),
    [WeaponType.Hammer]: makeMeleeProfile(WeaponType.Hammer, 'heavy', {
      trailStyle: 'heavy',
      trailColor: '#fff7ed',
      trailSecondaryColor: '#f59e0b',
      trailEmissiveColor: '#fb923c',
      trailWidthPx: 5,
      trailHot: true,
    }),
    [WeaponType.Chair]: makeMeleeProfile(WeaponType.Chair, 'heavy', {
      trailStyle: 'heavy',
      trailColor: '#fff7ed',
      trailSecondaryColor: '#f59e0b',
      trailEmissiveColor: '#fb923c',
      trailWidthPx: 5,
      trailHot: true,
    }),
    [WeaponType.Chainsaw]: makeMeleeProfile(WeaponType.Chainsaw, 'heavy', {
      continuousVibrationAmp: 1.6,
      trailStyle: 'heavy',
      trailColor: '#fff7ed',
      trailSecondaryColor: '#f59e0b',
      trailEmissiveColor: '#fb923c',
      trailWidthPx: 5,
      trailHot: true,
    }),

    // ── FIREARMS: PISTOL (6) ──
    [WeaponType.Pistol]: makeFirearmProfile(WeaponType.Pistol, 'pistol', {
      recoilKickPx: 2.8,
      recoilRotRad: -0.12,
      recoilOmega: 40,
      recoilZeta: 0.9,
      torsoRecoilRad: -0.06,
      headRecoilRad: -0.035,
    }),
    [WeaponType.Pistol45]: makeFirearmProfile(WeaponType.Pistol45, 'pistol', {
      recoilKickPx: 3.4,
      recoilRotRad: -0.15,
      recoilOmega: 36,
      recoilZeta: 0.9,
      torsoRecoilRad: -0.08,
      headRecoilRad: -0.045,
    }),
    [WeaponType.SilencedPistol]: makeFirearmProfile(WeaponType.SilencedPistol, 'pistol', {
      recoilKickPx: 1.4,
      recoilRotRad: -0.05,
      recoilOmega: 44,
      recoilZeta: 0.94,
      torsoRecoilRad: -0.03,
      headRecoilRad: -0.02,
    }),
    [WeaponType.Magnum]: makeFirearmProfile(WeaponType.Magnum, 'pistol', {
      recoilKickPx: 5.2,
      recoilRotRad: -0.24,
      recoilOmega: 28,
      recoilZeta: 0.88,
      torsoRecoilRad: -0.13,
      headRecoilRad: -0.07,
    }),
    [WeaponType.Revolver]: makeFirearmProfile(WeaponType.Revolver, 'pistol', {
      recoilKickPx: 4.6,
      recoilRotRad: -0.21,
      recoilOmega: 30,
      recoilZeta: 0.88,
      torsoRecoilRad: -0.11,
      headRecoilRad: -0.06,
    }),
    [WeaponType.FlareGun]: makeFirearmProfile(WeaponType.FlareGun, 'pistol', {
      recoilKickPx: 3.2,
      recoilRotRad: -0.14,
      recoilOmega: 34,
      recoilZeta: 0.9,
      torsoRecoilRad: -0.07,
      headRecoilRad: -0.04,
    }),

    // ── FIREARMS: SMG (6) ──
    [WeaponType.MachinePistol]: makeFirearmProfile(WeaponType.MachinePistol, 'smg', {
      recoilKickPx: 2.0,
      recoilRotRad: -0.07,
      recoilOmega: 42,
      recoilZeta: 0.92,
      burstHeatGain: 0.36,
      burstJitterRad: 0.11,
      burstJitterPx: 0.65,
      torsoRecoilRad: -0.045,
      headRecoilRad: -0.025,
    }),
    [WeaponType.Uzi]: makeFirearmProfile(WeaponType.Uzi, 'smg', {
      recoilKickPx: 2.1,
      recoilRotRad: -0.08,
      recoilOmega: 44,
      recoilZeta: 0.92,
      burstHeatGain: 0.38,
      burstJitterRad: 0.12,
      burstJitterPx: 0.7,
      torsoRecoilRad: -0.045,
      headRecoilRad: -0.025,
    }),
    [WeaponType.SilencedUzi]: makeFirearmProfile(WeaponType.SilencedUzi, 'smg', {
      recoilKickPx: 1.4,
      recoilRotRad: -0.05,
      recoilOmega: 46,
      recoilZeta: 0.94,
      burstHeatGain: 0.3,
      burstJitterRad: 0.08,
      burstJitterPx: 0.5,
      torsoRecoilRad: -0.03,
      headRecoilRad: -0.02,
    }),
    [WeaponType.TommyGun]: makeFirearmProfile(WeaponType.TommyGun, 'smg', {
      recoilKickPx: 2.6,
      recoilRotRad: -0.09,
      recoilOmega: 38,
      recoilZeta: 0.92,
      burstHeatGain: 0.34,
      burstJitterRad: 0.1,
      burstJitterPx: 0.65,
      torsoRecoilRad: -0.055,
      headRecoilRad: -0.03,
    }),
    [WeaponType.SMG]: makeFirearmProfile(WeaponType.SMG, 'smg', {
      recoilKickPx: 2.2,
      recoilRotRad: -0.08,
      recoilOmega: 42,
      recoilZeta: 0.92,
      burstHeatGain: 0.32,
      burstJitterRad: 0.09,
      burstJitterPx: 0.6,
      torsoRecoilRad: -0.045,
      headRecoilRad: -0.025,
    }),
    [WeaponType.MP50]: makeFirearmProfile(WeaponType.MP50, 'smg', {
      recoilKickPx: 2.3,
      recoilRotRad: -0.08,
      recoilOmega: 40,
      recoilZeta: 0.92,
      burstHeatGain: 0.32,
      burstJitterRad: 0.095,
      burstJitterPx: 0.6,
      torsoRecoilRad: -0.048,
      headRecoilRad: -0.025,
    }),

    // ── FIREARMS: RIFLE (4) ──
    [WeaponType.Rifle]: makeFirearmProfile(WeaponType.Rifle, 'rifle', {
      recoilKickPx: 4.8,
      recoilRotRad: -0.12,
      recoilOmega: 30,
      recoilZeta: 0.9,
      torsoRecoilRad: -0.14,
      headRecoilRad: -0.06,
    }),
    [WeaponType.Assault]: makeFirearmProfile(WeaponType.Assault, 'rifle', {
      recoilKickPx: 3.6,
      recoilRotRad: -0.09,
      recoilOmega: 34,
      recoilZeta: 0.92,
      torsoRecoilRad: -0.11,
      headRecoilRad: -0.045,
    }),
    [WeaponType.Carbine]: makeFirearmProfile(WeaponType.Carbine, 'rifle', {
      recoilKickPx: 3.8,
      recoilRotRad: -0.095,
      recoilOmega: 34,
      recoilZeta: 0.92,
      torsoRecoilRad: -0.12,
      headRecoilRad: -0.05,
    }),
    [WeaponType.Lazer]: makeFirearmProfile(WeaponType.Lazer, 'rifle', {
      recoilKickPx: 0.85,
      recoilRotRad: -0.025,
      recoilOmega: 46,
      recoilZeta: 0.96,
      torsoRecoilRad: -0.025,
      headRecoilRad: -0.015,
    }),

    // ── FIREARMS: SHOTGUN (3) ──
    [WeaponType.Shotgun]: makeFirearmProfile(WeaponType.Shotgun, 'shotgun', {
      cycleKind: 'pump',
      recoilKickPx: 6.2,
      recoilRotRad: -0.2,
      recoilOmega: 26,
      recoilZeta: 0.9,
      torsoRecoilRad: -0.17,
      headRecoilRad: -0.075,
    }),
    [WeaponType.SawedOff]: makeFirearmProfile(WeaponType.SawedOff, 'shotgun', {
      cycleKind: 'pump',
      recoilKickPx: 7.0,
      recoilRotRad: -0.24,
      recoilOmega: 25,
      recoilZeta: 0.88,
      torsoRecoilRad: -0.19,
      headRecoilRad: -0.085,
    }),
    [WeaponType.DarkShotgun]: makeFirearmProfile(WeaponType.DarkShotgun, 'shotgun', {
      cycleKind: 'pump',
      recoilKickPx: 6.4,
      recoilRotRad: -0.21,
      recoilOmega: 26,
      recoilZeta: 0.9,
      torsoRecoilRad: -0.17,
      headRecoilRad: -0.075,
    }),

    // ── FIREARMS: SNIPER (1) ──
    [WeaponType.Sniper]: makeFirearmProfile(WeaponType.Sniper, 'sniper', {
      cycleKind: 'bolt',
      recoilKickPx: 6.8,
      recoilRotRad: -0.22,
      recoilOmega: 24,
      recoilZeta: 0.9,
      torsoRecoilRad: -0.18,
      headRecoilRad: -0.08,
    }),

    // ── FIREARMS: BAZOOKA / LAUNCHER (2) ──
    [WeaponType.Bazooka]: makeFirearmProfile(WeaponType.Bazooka, 'bazooka', {
      hasBackblast: true,
      recoilKickPx: 6.0,
      recoilRotRad: -0.14,
      recoilOmega: 24,
      recoilZeta: 0.92,
      torsoRecoilRad: -0.16,
      headRecoilRad: -0.07,
    }),
    [WeaponType.GLauncher]: makeFirearmProfile(WeaponType.GLauncher, 'bazooka', {
      hasBackblast: false,
      recoilKickPx: 5.2,
      recoilRotRad: -0.13,
      recoilOmega: 26,
      recoilZeta: 0.92,
      torsoRecoilRad: -0.14,
      headRecoilRad: -0.06,
    }),

    // ── FIREARMS: CONTINUOUS (2) ──
    [WeaponType.M60]: makeFirearmProfile(WeaponType.M60, 'continuous', {
      continuousVibrationAmp: 1.55,
      recoilKickPx: 2.2,
      recoilRotRad: -0.055,
      recoilOmega: 34,
      recoilZeta: 0.94,
      torsoRecoilRad: -0.08,
      headRecoilRad: -0.035,
    }),
    [WeaponType.Flamethrower]: makeFirearmProfile(WeaponType.Flamethrower, 'continuous', {
      continuousVibrationAmp: 1.05,
      recoilKickPx: 1.4,
      recoilRotRad: -0.035,
      recoilOmega: 36,
      recoilZeta: 0.94,
      torsoRecoilRad: -0.05,
      headRecoilRad: -0.025,
    }),

    // ── FIREARMS: BOW (1) ──
    [WeaponType.Bow]: makeFirearmProfile(WeaponType.Bow, 'bow', {
      recoilKickPx: 1.2,
      recoilRotRad: -0.04,
      recoilOmega: 36,
      recoilZeta: 0.92,
      torsoRecoilRad: -0.04,
      headRecoilRad: -0.02,
    }),

    // ── THROWABLES (5) ──
    [WeaponType.Grenade]: makeThrowableProfile(WeaponType.Grenade),
    [WeaponType.Molotov]: makeThrowableProfile(WeaponType.Molotov),
    [WeaponType.C4]: makeThrowableProfile(WeaponType.C4),
    [WeaponType.Mine]: makeThrowableProfile(WeaponType.Mine),
    [WeaponType.Baseball]: makeThrowableProfile(WeaponType.Baseball),

    // ── POWERUPS (2) ──
    [WeaponType.StrengthBoost]: makePowerupProfile(WeaponType.StrengthBoost),
    [WeaponType.SloMo10]: makePowerupProfile(WeaponType.SloMo10),
  });

export function getWeaponCombatProfile(weaponType: WeaponType): WeaponCombatProfile {
  return COMBAT_WEAPON_PROFILES[weaponType] ?? COMBAT_WEAPON_PROFILES[WeaponType.Fists];
}

export interface StepFighterCombatInput {
  id: number;
  slug: string;
  dtSec: number;
  worldTick: number;
  x: number;
  y: number;
  facingRight: boolean;
  isAlive: boolean;
  isRolling: boolean;
  isRunning: boolean;
  locomotionPhase: number;
  hitstunTicks: number;
  weaponType: WeaponType;
  isAiming: boolean;
  hasLockedAim: boolean;
  aimAngle: number;
  isFiring: boolean;
  isMeleeAttacking: boolean;
  isUnarmedAttacking: boolean;
  isThrowAttacking: boolean;
  animName: string;
  animFrame: number;
  attackCooldown: number;
  dryFireCooldownTicks: number;
  bowChargeTicks: number;
  reduceImpactFlashes: boolean;
}

export interface FighterCombatPose {
  rootLungeX: number;
  recoilVecX: number;
  recoilVecY: number;
  recoilRotRad: number;
  torsoKickRad: number;
  headNodRad: number;
  foregripLocalDx: number;
  foregripLocalDy: number;
  bowReleasePullPx: number;
  continuousVibX: number;
  continuousVibY: number;
  dryFireShakeX: number;
  dryFireShakeRot: number;
  throwArcAngleRad: number;
  throwActive: boolean;
  offHandCounterweightX: number;
  offHandCounterweightY: number;
  isParryWindowActive: boolean;
  shouldSampleTrail: boolean;
  // Ring-buffer plano de estela (0 allocs)
  readonly trailX: Float32Array;
  readonly trailY: Float32Array;
  readonly trailAge: Float32Array;
  trailCount: number;
  trailColor: string;
  trailSecondaryColor: string;
  trailEmissiveColor: string;
  trailWidthPx: number;
  trailHot: boolean;
}

interface FighterCombatSlot {
  initialized: boolean;
  slug: string;
  massRecoilScale: number;
  recoilControl: number;
  prevWeaponType: WeaponType;
  prevDryFireCooldownTicks: number;
  prevBowChargeTicks: number;
  wasThrowing: boolean;
  wasMeleeAttacking: boolean;
  lastMeleeProfile: WeaponCombatProfile;
  // Retroceso vectorial + ráfaga SMG
  recoilMagPx: number;
  recoilVelPx: number;
  recoilPeakRefPx: number;
  recoilRotRefRad: number;
  recoilTorsoRefRad: number;
  recoilHeadRefRad: number;
  recoilOmega: number;
  recoilZeta: number;
  lastShotAim: number;
  burstHeat: number;
  burstSign: number;
  recentFireTicks: number;
  // Ciclo IK pump/bolt (8 ticks tras 2 ticks de espera)
  cycleKind: CycleActionKind;
  cycleDelayTicks: number;
  cycleTicksRemaining: number;
  // Chasquido elástico de arco
  bowReleaseTicks: number;
  bowReleaseAmp: number;
  // Sacudida mecánica dryFire (exactamente 2 ticks)
  dryFireTicks: number;
  // Lunge visual y micro-retroceso táctil por conexión real
  lungeSmoothed: number;
  followThroughTimer: number;
  hitConnectRecoilTicks: number;
  hitConnectRecoilPx: number;
  // Control de estela
  trailAccepting: boolean;
  // Pose pre-asignada única por fighterId
  pose: FighterCombatPose;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function computeRecoilControlForSlug(slug: string): {
  massRecoilScale: number;
  recoilControl: number;
} {
  const massKg = getFighterMassKg(slug);
  const massRecoilScale = Math.pow(MASS_REF_KG / clampMassKg(massKg), 0.35);
  const recoilControl = (slug === 'santaclo' ? 0.55 : 1.0) * massRecoilScale;
  return { massRecoilScale, recoilControl };
}

function createCombatSlot(slug: string): FighterCombatSlot {
  const norm = slug ? slug.trim().toLowerCase() : 'ninja';
  const { massRecoilScale, recoilControl } = computeRecoilControlForSlug(norm);
  return {
    initialized: false,
    slug: norm,
    massRecoilScale,
    recoilControl,
    prevWeaponType: WeaponType.Fists,
    prevDryFireCooldownTicks: 0,
    prevBowChargeTicks: 0,
    wasThrowing: false,
    wasMeleeAttacking: false,
    lastMeleeProfile: COMBAT_WEAPON_PROFILES[WeaponType.Fists],
    recoilMagPx: 0,
    recoilVelPx: 0,
    recoilPeakRefPx: 1,
    recoilRotRefRad: 0,
    recoilTorsoRefRad: 0,
    recoilHeadRefRad: 0,
    recoilOmega: 32,
    recoilZeta: 0.9,
    lastShotAim: 0,
    burstHeat: 0,
    burstSign: 1,
    recentFireTicks: 0,
    cycleKind: 'none',
    cycleDelayTicks: 0,
    cycleTicksRemaining: 0,
    bowReleaseTicks: 0,
    bowReleaseAmp: 0,
    dryFireTicks: 0,
    lungeSmoothed: 0,
    followThroughTimer: 0,
    hitConnectRecoilTicks: 0,
    hitConnectRecoilPx: 0,
    trailAccepting: false,
    pose: {
      rootLungeX: 0,
      recoilVecX: 0,
      recoilVecY: 0,
      recoilRotRad: 0,
      torsoKickRad: 0,
      headNodRad: 0,
      foregripLocalDx: 0,
      foregripLocalDy: 0,
      bowReleasePullPx: 0,
      continuousVibX: 0,
      continuousVibY: 0,
      dryFireShakeX: 0,
      dryFireShakeRot: 0,
      throwArcAngleRad: 0,
      throwActive: false,
      offHandCounterweightX: 0,
      offHandCounterweightY: 0,
      isParryWindowActive: false,
      shouldSampleTrail: false,
      trailX: new Float32Array(TRAIL_MAX_POINTS),
      trailY: new Float32Array(TRAIL_MAX_POINTS),
      trailAge: new Float32Array(TRAIL_MAX_POINTS),
      trailCount: 0,
      trailColor: '',
      trailSecondaryColor: '',
      trailEmissiveColor: '',
      trailWidthPx: 0,
      trailHot: false,
    },
  };
}

function paletteForWeapon(profile: WeaponCombatProfile): number {
  if (profile.trailStyle === 'electric') return PALETTE_ELECTRIC_BLUE;
  if (profile.trailStyle === 'steel') return PALETTE_STEEL_CYAN;
  if (profile.trailStyle === 'kinetic' || profile.trailStyle === 'feather') {
    return PALETTE_WHITE_KINETIC;
  }
  return PALETTE_WARM_AMBER;
}

export class CombatFXStore {
  private readonly slots = new Map<number, FighterCombatSlot>();
  // Lista indexada para iteración 0-alloc en renderGame sin iteradores Map
  private readonly slotList: FighterCombatSlot[] = [];

  // Pool global fijo de micro-FX (MAX_COMBAT_FX = 48, 0 allocs)
  public readonly fxActive = new Uint8Array(MAX_COMBAT_FX);
  public readonly fxKind = new Uint8Array(MAX_COMBAT_FX);
  public readonly fxPalette = new Uint8Array(MAX_COMBAT_FX);
  public readonly fxReduced = new Uint8Array(MAX_COMBAT_FX);
  public readonly fxX = new Float32Array(MAX_COMBAT_FX);
  public readonly fxY = new Float32Array(MAX_COMBAT_FX);
  public readonly fxVx = new Float32Array(MAX_COMBAT_FX);
  public readonly fxVy = new Float32Array(MAX_COMBAT_FX);
  public readonly fxAngle = new Float32Array(MAX_COMBAT_FX);
  public readonly fxLife = new Float32Array(MAX_COMBAT_FX);
  public readonly fxMaxLife = new Float32Array(MAX_COMBAT_FX);
  public readonly fxSize = new Float32Array(MAX_COMBAT_FX);
  private fxCursor = 0;

  // Scratch pre-asignado para proyección de punta desarmada (0 allocs)
  private readonly tmpTipPt = { x: 0, y: 0 };

  // Luces dinámicas pre-asignadas para backblast de Bazooka (0 allocs en renderCombatFXEmissives)
  private readonly preallocLights: Array<{
    x: number;
    y: number;
    radiusPx: number;
    intensity: number;
    color: readonly [number, number, number];
  }> = [];

  constructor() {
    const backblastColor = Object.freeze([1.0, 0.48, 0.14] as const);
    for (let i = 0; i < COMBAT_MAX_DYNAMIC_LIGHTS; i++) {
      this.preallocLights.push({
        x: 0,
        y: 0,
        radiusPx: 95,
        intensity: 0.85,
        color: backblastColor,
      });
    }
  }

  public reset(): void {
    this.slots.clear();
    this.slotList.length = 0;
    this.fxActive.fill(0);
    this.fxCursor = 0;
  }

  public getPose(id: number): FighterCombatPose | undefined {
    const slot = this.slots.get(id);
    return slot ? slot.pose : undefined;
  }

  public getSlotCount(): number {
    return this.slotList.length;
  }

  public getPoseBySlotIndex(idx: number): FighterCombatPose {
    return this.slotList[idx].pose;
  }

  public getPreallocLight(idx: number): {
    x: number;
    y: number;
    radiusPx: number;
    intensity: number;
    color: readonly [number, number, number];
  } {
    return this.preallocLights[idx];
  }

  public getActiveFxCount(kindFilter?: number): number {
    let count = 0;
    for (let i = 0; i < MAX_COMBAT_FX; i++) {
      if (this.fxActive[i] === 0) continue;
      if (kindFilter === undefined || this.fxKind[i] === kindFilter) {
        count++;
      }
    }
    return count;
  }

  public findActiveFxByKind(kind: number): number {
    for (let i = 0; i < MAX_COMBAT_FX; i++) {
      if (this.fxActive[i] !== 0 && this.fxKind[i] === kind) {
        return i;
      }
    }
    return -1;
  }

  private getOrCreateSlot(id: number, slug = 'ninja'): FighterCombatSlot {
    let slot = this.slots.get(id);
    if (!slot) {
      slot = createCombatSlot(slug);
      this.slots.set(id, slot);
      this.slotList.push(slot);
    }
    return slot;
  }

  private spawnFx(
    kind: number,
    palette: number,
    x: number,
    y: number,
    vx: number,
    vy: number,
    angle: number,
    lifeTicks: number,
    size: number,
    reduced: boolean
  ): void {
    const idx = this.fxCursor;
    this.fxCursor = (this.fxCursor + 1) % MAX_COMBAT_FX;
    this.fxActive[idx] = 1;
    this.fxKind[idx] = kind;
    this.fxPalette[idx] = palette;
    this.fxReduced[idx] = reduced ? 1 : 0;
    this.fxX[idx] = x;
    this.fxY[idx] = y;
    this.fxVx[idx] = vx;
    this.fxVy[idx] = vy;
    this.fxAngle[idx] = angle;
    this.fxLife[idx] = lifeTicks;
    this.fxMaxLife[idx] = lifeTicks;
    this.fxSize[idx] = size;
  }

  public stepGlobalFx(dtSec: number): void {
    const dt = Number.isFinite(dtSec) ? clamp(dtSec, 1 / 240, 1 / 30) : 1 / 60;
    const tickScale = dt * 60;
    for (let i = 0; i < MAX_COMBAT_FX; i++) {
      if (this.fxActive[i] === 0) continue;
      this.fxLife[i] -= tickScale;
      if (this.fxLife[i] <= 0) {
        this.fxActive[i] = 0;
        this.fxLife[i] = 0;
        continue;
      }
      const kind = this.fxKind[i];
      if (kind === FX_KIND_CONTACT_SPARK || kind === FX_KIND_GRENADE_PIN_SPARK) {
        this.fxX[i] += this.fxVx[i] * dt;
        this.fxY[i] += this.fxVy[i] * dt;
        this.fxVx[i] *= 0.88;
        this.fxVy[i] = this.fxVy[i] * 0.88 + 180 * dt;
      } else if (kind === FX_KIND_SMOKE_PUFF) {
        this.fxX[i] += this.fxVx[i] * dt;
        this.fxY[i] += this.fxVy[i] * dt;
        this.fxVx[i] *= 0.91;
        this.fxVy[i] = this.fxVy[i] * 0.91 - 14 * dt;
        this.fxSize[i] += 0.25 * tickScale;
      }
    }
  }

  public notifyShotFired(
    fighterId: number,
    weaponType: WeaponType,
    muzzleWorldX: number,
    muzzleWorldY: number,
    aimAngle: number,
    facingRight: boolean,
    _worldTick: number,
    reduceImpactFlashes = false,
    slugOverride?: string
  ): void {
    const slot = this.getOrCreateSlot(fighterId, slugOverride ?? 'ninja');
    if (slugOverride) {
      const norm = slugOverride.trim().toLowerCase();
      if (slot.slug !== norm) {
        slot.slug = norm;
        const { massRecoilScale, recoilControl } = computeRecoilControlForSlug(norm);
        slot.massRecoilScale = massRecoilScale;
        slot.recoilControl = recoilControl;
      }
    }

    const profile = getWeaponCombatProfile(weaponType);
    const clampedAim = clampAimAngle(Number.isFinite(aimAngle) ? aimAngle : 0);
    slot.lastShotAim = clampedAim;
    slot.recentFireTicks = 4;

    if (profile.kind === 'firearm') {
      const scaledKick = profile.recoilKickPx * slot.recoilControl;
      const peakCap = scaledKick * 1.35;
      const nextMag = Math.min(peakCap, slot.recoilMagPx * 0.35 + scaledKick);
      slot.recoilMagPx = nextMag;
      slot.recoilVelPx = 0;
      slot.recoilPeakRefPx = Math.max(0.5, scaledKick);
      slot.recoilRotRefRad = profile.recoilRotRad * slot.recoilControl;
      slot.recoilTorsoRefRad = profile.torsoRecoilRad * slot.recoilControl;
      slot.recoilHeadRefRad = profile.headRecoilRad * slot.recoilControl;
      slot.recoilOmega = profile.recoilOmega;
      slot.recoilZeta = profile.recoilZeta;

      // SMG ráfaga acumulativa con jitter alternante acotado
      if (profile.recoilClass === 'smg') {
        slot.burstHeat = Math.min(1, slot.burstHeat + profile.burstHeatGain);
        slot.burstSign = slot.burstSign >= 0 ? -1 : 1;
      }

      // Ciclos IK de bombeo (Shotgun) y cerrojo (Sniper): 8 ticks tras 2 ticks de disparo
      if (profile.cycleKind === 'pump' || profile.cycleKind === 'bolt') {
        slot.cycleKind = profile.cycleKind;
        slot.cycleDelayTicks = 2;
        slot.cycleTicksRemaining = 8;
      }

      // Fogonazo trasero (backblast) de Bazooka en la dirección exactamente opuesta al disparo
      if (profile.hasBackblast) {
        const dirSign = facingRight ? 1 : -1;
        const fireDirX = dirSign * Math.cos(clampedAim);
        const fireDirY = Math.sin(clampedAim);
        const backDirX = -fireDirX;
        const backDirY = -fireDirY;
        const backAngle = Math.atan2(backDirY, backDirX);
        // Tubo real de Bazooka (muzzleX=30 + gripX*drawW=16.1 ≈ 46px): sitúa la tobera detrás del hombro
        const backOriginX = muzzleWorldX + backDirX * 44;
        const backOriginY = muzzleWorldY + backDirY * 44;

        this.spawnFx(
          FX_KIND_BAZOOKA_BACKBLAST,
          PALETTE_WARM_AMBER,
          backOriginX,
          backOriginY,
          0,
          0,
          backAngle,
          10,
          24,
          reduceImpactFlashes
        );

        // 3 partículas pixel-locked de humo trasero
        const perpX = -backDirY;
        const perpY = backDirX;
        for (let i = -1; i <= 1; i++) {
          const speed = 78 + (i === 0 ? 28 : 0);
          this.spawnFx(
            FX_KIND_SMOKE_PUFF,
            PALETTE_SMOKE_GREY,
            backOriginX + backDirX * 6 + perpX * i * 3,
            backOriginY + backDirY * 6 + perpY * i * 3,
            backDirX * speed + perpX * i * 26,
            backDirY * speed + perpY * i * 26,
            backAngle,
            14,
            4.5,
            reduceImpactFlashes
          );
        }
      }

      // Proyectar inmediatamente en pose por si se consulta antes del próximo stepInto
      const pose = slot.pose;
      const cosA = Math.cos(clampedAim);
      const sinA = Math.sin(clampedAim);
      const env = clamp(slot.recoilMagPx / slot.recoilPeakRefPx, 0, 1.35);
      const jitterScale =
        profile.recoilClass === 'smg' ? slot.burstHeat * slot.burstSign * slot.recoilControl : 0;
      const jitterPx = jitterScale * profile.burstJitterPx;
      const jitterRad = jitterScale * profile.burstJitterRad;
      pose.recoilVecX = -cosA * slot.recoilMagPx + -sinA * jitterPx;
      pose.recoilVecY = -sinA * slot.recoilMagPx + cosA * jitterPx;
      pose.recoilRotRad = slot.recoilRotRefRad * env + jitterRad;
    }
  }

  public notifyMeleeHitConnect(
    attackerId: number,
    contactX: number,
    contactY: number,
    facingDir: number,
    weaponType: WeaponType,
    reduceImpactFlashes = false
  ): void {
    const slot = this.getOrCreateSlot(attackerId);
    const profile = getWeaponCombatProfile(weaponType);
    const hitRecoil =
      weaponType === WeaponType.Fists
        ? -1.5
        : profile.meleeWeight === 'heavy'
          ? -2.2
          : -1.8;
    slot.hitConnectRecoilTicks = 2;
    slot.hitConnectRecoilPx = hitRecoil;

    const pal = paletteForWeapon(profile);
    const dir = facingDir >= 0 ? 1 : -1;
    const sparkSize = reduceImpactFlashes ? 2 : 3;
    // Exactamente 2 chispas pixel-locked en el punto real de contacto
    this.spawnFx(
      FX_KIND_CONTACT_SPARK,
      pal,
      contactX,
      contactY,
      -dir * 68,
      -92,
      0,
      9,
      sparkSize,
      reduceImpactFlashes
    );
    this.spawnFx(
      FX_KIND_CONTACT_SPARK,
      pal,
      contactX,
      contactY,
      dir * 42,
      -54,
      0,
      8,
      sparkSize,
      reduceImpactFlashes
    );
  }

  public recordTrailSample(fighterId: number, worldX: number, worldY: number): boolean {
    const slot = this.slots.get(fighterId);
    if (!slot || !slot.trailAccepting) return false;
    if (!Number.isFinite(worldX) || !Number.isFinite(worldY)) return false;

    const pose = slot.pose;
    const count = pose.trailCount;
    if (count > 0) {
      const last = count - 1;
      const dx = worldX - pose.trailX[last];
      const dy = worldY - pose.trailY[last];
      const distSq = dx * dx + dy * dy;
      // Guarda anti-teletransporte / respawn (> 95 px)
      if (distSq > MAX_TELEPORT_JUMP_PX * MAX_TELEPORT_JUMP_PX) {
        pose.trailCount = 0;
        return false;
      }
      if (distSq < 0.25) {
        pose.trailAge[last] = 0;
        return true;
      }
    }

    if (count >= TRAIL_MAX_POINTS) {
      for (let i = 0; i < TRAIL_MAX_POINTS - 1; i++) {
        pose.trailX[i] = pose.trailX[i + 1];
        pose.trailY[i] = pose.trailY[i + 1];
        pose.trailAge[i] = pose.trailAge[i + 1];
      }
      const tail = TRAIL_MAX_POINTS - 1;
      pose.trailX[tail] = worldX;
      pose.trailY[tail] = worldY;
      pose.trailAge[tail] = 0;
    } else {
      pose.trailX[count] = worldX;
      pose.trailY[count] = worldY;
      pose.trailAge[count] = 0;
      pose.trailCount = count + 1;
    }
    return true;
  }

  public sampleUnarmedTipAndRecord(
    fighterId: number,
    slug: string,
    isPlayer: boolean,
    animName: string,
    frameIndex: number,
    worldX: number,
    worldY: number,
    facingRight: boolean,
    feetLocalY: number,
    rootPose?: RootPoseTransform | null
  ): boolean {
    const norm = slug ? slug.trim().toLowerCase() : 'ninja';
    const prof = isPlayer
      ? getPlayerLocomotionProfile(
          norm === 'gymrat' || norm === 'santaclo' ? norm : 'ninja'
        )
      : getBotLocomotionProfile(norm);
    if (!prof) return false;

    const tips = prof.strikeTips[animName] ?? prof.strikeTips.unarmed;
    if (!tips || tips.length === 0) return false;
    const idx = clamp(Math.floor(frameIndex), 0, tips.length - 1);
    const tip = tips[idx];
    const localX = tip[0] * prof.worldScale;
    const localY = feetLocalY + tip[1] * prof.worldScale;

    applyRootPoseToPointInto(localX, localY, rootPose, this.tmpTipPt);
    const dir = facingRight ? 1 : -1;
    const wx = worldX + dir * this.tmpTipPt.x;
    const wy = worldY + this.tmpTipPt.y;
    return this.recordTrailSample(fighterId, wx, wy);
  }

  public stepInto(input: StepFighterCombatInput): FighterCombatPose {
    const normSlug = input.slug ? input.slug.trim().toLowerCase() : 'ninja';
    const slot = this.getOrCreateSlot(input.id, normSlug);
    if (slot.slug !== normSlug) {
      slot.slug = normSlug;
      const { massRecoilScale, recoilControl } = computeRecoilControlForSlug(normSlug);
      slot.massRecoilScale = massRecoilScale;
      slot.recoilControl = recoilControl;
    }

    const dt = Number.isFinite(input.dtSec) ? clamp(input.dtSec, 1 / 240, 1 / 30) : 1 / 60;
    const profile = getWeaponCombatProfile(input.weaponType);
    const pose = slot.pose;

    if (!slot.initialized) {
      slot.initialized = true;
      slot.prevWeaponType = input.weaponType;
      slot.prevDryFireCooldownTicks = 0;
      slot.prevBowChargeTicks = input.bowChargeTicks;
      slot.wasThrowing = false;
      slot.wasMeleeAttacking = input.isMeleeAttacking || input.isUnarmedAttacking;
    }

    const weaponChanged = input.weaponType !== slot.prevWeaponType;
    const interrupted =
      !input.isAlive || input.isRolling || input.hitstunTicks > 0 || weaponChanged;

    // 1) Envejecimiento y compactación in-place del ring-buffer de estela (0 allocs)
    if (weaponChanged) {
      pose.trailCount = 0;
    } else if (pose.trailCount > 0) {
      let writeIdx = 0;
      for (let i = 0; i < pose.trailCount; i++) {
        const nextAge = pose.trailAge[i] + 1;
        if (nextAge < TRAIL_MAX_AGE_TICKS) {
          pose.trailX[writeIdx] = pose.trailX[i];
          pose.trailY[writeIdx] = pose.trailY[i];
          pose.trailAge[writeIdx] = nextAge;
          writeIdx++;
        }
      }
      pose.trailCount = writeIdx;
    }

    if (interrupted) {
      slot.trailAccepting = false;
      slot.cycleDelayTicks = 0;
      slot.cycleTicksRemaining = 0;
      slot.cycleKind = 'none';
      if (weaponChanged) {
        slot.burstHeat = 0;
        slot.bowReleaseTicks = 0;
        slot.recoilMagPx = 0;
        slot.recoilVelPx = 0;
        slot.recentFireTicks = 0;
        slot.dryFireTicks = 0;
      }
    }

    // 2) Detección dryFire (flanco ascendente -> exactamente 2 ticks de sacudida mecánica)
    if (
      input.isAlive &&
      !input.isRolling &&
      input.dryFireCooldownTicks > slot.prevDryFireCooldownTicks &&
      input.dryFireCooldownTicks > 0
    ) {
      slot.dryFireTicks = 2;
    }
    if (slot.dryFireTicks === 2) {
      pose.dryFireShakeX = 1.6;
      pose.dryFireShakeRot = 0.055;
      slot.dryFireTicks = 1;
    } else if (slot.dryFireTicks === 1) {
      pose.dryFireShakeX = -1.6;
      pose.dryFireShakeRot = -0.055;
      slot.dryFireTicks = 0;
    } else {
      pose.dryFireShakeX = 0;
      pose.dryFireShakeRot = 0;
    }

    // 3) Resorte de retroceso vectorial (armas de fuego) + decaimiento burstHeat (SMG)
    if (slot.recentFireTicks > 0) {
      slot.recentFireTicks--;
    }
    if (input.isAlive && !weaponChanged && (slot.recoilMagPx > 0 || Math.abs(slot.recoilVelPx) > 0)) {
      const k = slot.recoilOmega * slot.recoilOmega;
      const c = 2 * slot.recoilZeta * slot.recoilOmega;
      const accel = -k * slot.recoilMagPx - c * slot.recoilVelPx;
      slot.recoilVelPx += accel * dt;
      slot.recoilMagPx += slot.recoilVelPx * dt;
      if (slot.recoilMagPx <= 0) {
        slot.recoilMagPx = 0;
        slot.recoilVelPx = 0;
      }
    } else {
      slot.recoilMagPx = 0;
      slot.recoilVelPx = 0;
    }

    if (slot.burstHeat > 0) {
      slot.burstHeat *= Math.pow(0.76, dt * 60);
      if (slot.burstHeat < 1e-3) slot.burstHeat = 0;
    }
    if (slot.recoilMagPx < 1e-3 && Math.abs(slot.recoilVelPx) < 1e-2) {
      slot.recoilMagPx = 0;
      slot.recoilVelPx = 0;
    }

    let torsoKickRad = 0;
    let headNodRad = 0;

    if (slot.recoilMagPx === 0 && slot.burstHeat === 0) {
      pose.recoilVecX = 0;
      pose.recoilVecY = 0;
      pose.recoilRotRad = 0;
    } else {
      const effAim = slot.lastShotAim;
      const cosA = Math.cos(effAim);
      const sinA = Math.sin(effAim);
      const env = clamp(slot.recoilMagPx / Math.max(0.5, slot.recoilPeakRefPx), 0, 1.35);
      const jitterSign =
        profile.recoilClass === 'smg' ? slot.burstHeat * slot.burstSign * slot.recoilControl : 0;
      const jitterPx = jitterSign * profile.burstJitterPx;
      const jitterRad = jitterSign * profile.burstJitterRad;
      pose.recoilVecX = -cosA * slot.recoilMagPx - sinA * jitterPx;
      pose.recoilVecY = -sinA * slot.recoilMagPx + cosA * jitterPx;
      pose.recoilRotRad = slot.recoilRotRefRad * env + jitterRad;
      torsoKickRad += slot.recoilTorsoRefRad * env;
      headNodRad += slot.recoilHeadRefRad * env;
    }

    // 4) Ciclo IK de bombeo (Shotgun) y cerrojo (Sniper): 8 ticks tras 2 ticks de disparo
    if (!interrupted && (slot.cycleDelayTicks > 0 || slot.cycleTicksRemaining > 0)) {
      if (slot.cycleDelayTicks > 0) {
        slot.cycleDelayTicks--;
        pose.foregripLocalDx = 0;
        pose.foregripLocalDy = 0;
      } else if (slot.cycleTicksRemaining > 0) {
        const step = 8 - slot.cycleTicksRemaining; // 0..7
        slot.cycleTicksRemaining--;
        if (slot.cycleKind === 'pump') {
          const t = step < 4 ? (step + 1) / 4 : 1 - (step - 3) / 4;
          pose.foregripLocalDx = -6.5 * t;
          pose.foregripLocalDy = 0;
          headNodRad += Math.sin(((step + 1) / 8) * Math.PI) * 0.045;
          torsoKickRad += Math.sin(((step + 1) / 8) * Math.PI) * 0.025;
        } else if (slot.cycleKind === 'bolt') {
          if (step < 2) {
            const p = (step + 1) / 2;
            pose.foregripLocalDy = -3.5 * p;
            pose.foregripLocalDx = -1.0 * p;
          } else if (step < 4) {
            const p = (step - 1) / 2;
            pose.foregripLocalDy = -3.5;
            pose.foregripLocalDx = -1.0 - 6.5 * p;
          } else if (step < 6) {
            const p = 1 - (step - 3) / 2;
            pose.foregripLocalDy = -3.5;
            pose.foregripLocalDx = -7.5 * p;
          } else {
            const p = 1 - (step - 5) / 2;
            pose.foregripLocalDy = -3.5 * p;
            pose.foregripLocalDx = 0;
          }
          headNodRad += Math.sin(((step + 1) / 8) * Math.PI) * 0.06;
        } else {
          pose.foregripLocalDx = 0;
          pose.foregripLocalDy = 0;
        }
        if (slot.cycleTicksRemaining === 0) {
          slot.cycleKind = 'none';
        }
      }
    } else {
      pose.foregripLocalDx = 0;
      pose.foregripLocalDy = 0;
    }

    // 5) Arco: chasquido elástico de cuerda al soltar (5 ticks subcríticos)
    if (
      input.isAlive &&
      !input.isRolling &&
      input.weaponType === WeaponType.Bow &&
      slot.prevBowChargeTicks > 0 &&
      input.bowChargeTicks === 0
    ) {
      const chargeRatio = clamp(slot.prevBowChargeTicks / 30, 0.15, 1);
      slot.bowReleaseTicks = 5;
      slot.bowReleaseAmp = 2.6 + 3.4 * chargeRatio;
    }
    if (slot.bowReleaseTicks > 0 && input.weaponType === WeaponType.Bow && input.isAlive) {
      const elapsed = 5 - slot.bowReleaseTicks;
      slot.bowReleaseTicks--;
      const env = (5 - elapsed) / 5;
      pose.bowReleasePullPx = slot.bowReleaseAmp * env * Math.cos(elapsed * 2.15);
    } else {
      pose.bowReleasePullPx = 0;
    }

    // 6) Vibración continua (M60, Flamethrower y Chainsaw en heavy_hold o melee2h)
    const isChainsawActive =
      input.weaponType === WeaponType.Chainsaw &&
      input.isAlive &&
      !input.isRolling &&
      (input.isMeleeAttacking ||
        input.isFiring ||
        input.animName === 'heavy_hold' ||
        input.animName === 'melee2h');
    const isContinuousFirearmActive =
      profile.recoilClass === 'continuous' &&
      input.isAlive &&
      !input.isRolling &&
      (input.isFiring || slot.recentFireTicks > 0);

    if (isChainsawActive || isContinuousFirearmActive) {
      const amp = profile.continuousVibrationAmp * (input.reduceImpactFlashes ? 0.55 : 1.0);
      pose.continuousVibX = Math.sin(input.worldTick * 2.45) * amp;
      pose.continuousVibY = Math.cos(input.worldTick * 3.15) * amp * 0.85;
      if (isContinuousFirearmActive) {
        torsoKickRad += profile.torsoRecoilRad * 0.65 * slot.recoilControl;
      }
    } else {
      pose.continuousVibX = 0;
      pose.continuousVibY = 0;
    }

    // 7) Run-and-Gun contragiro de estabilidad de torso
    if (
      profile.kind === 'firearm' &&
      input.isAlive &&
      !input.isRolling &&
      input.isRunning &&
      (input.isAiming || input.hasLockedAim)
    ) {
      torsoKickRad += Math.sin(input.locomotionPhase * Math.PI * 2) * 0.055;
    }

    // 8) Combate cuerpo a cuerpo: peso visual (unarmed / light / medium / heavy), lunge raíz y Parry Hook
    const isMeleeNow =
      input.isAlive &&
      !input.isRolling &&
      input.hitstunTicks <= 0 &&
      profile.kind === 'melee' &&
      (input.isMeleeAttacking || input.isUnarmedAttacking);
    const f = Math.max(0, Math.floor(input.animFrame));
    const targetHitFrame = getWeaponHitFrame(input.weaponType, 2);

    let lungeTarget = 0;
    let parryActive = false;
    let shouldSampleTrail = false;

    if (isMeleeNow) {
      slot.lastMeleeProfile = profile;
      slot.followThroughTimer = Math.round(6 * profile.followThroughScale);
      const isUnarmedNow = input.isUnarmedAttacking || input.weaponType === WeaponType.Fists;

      if (isUnarmedNow) {
        parryActive = f === 1 || f === 2;
      } else if (input.animName === 'melee1h') {
        parryActive = f === targetHitFrame || (targetHitFrame <= 2 && (f === 1 || f === 2));
      } else if (input.animName === 'melee2h' || input.animName === 'heavy_hold') {
        parryActive = f === targetHitFrame;
      } else {
        parryActive = f === targetHitFrame;
      }

      if (f === 0) {
        // Carga atrás (wind-up)
        torsoKickRad += profile.windupTorsoRad;
        lungeTarget = -profile.impactLungePx * 0.25;
      } else if (f < targetHitFrame) {
        const ramp = f / Math.max(1, targetHitFrame);
        torsoKickRad += profile.windupTorsoRad * (1 - ramp * 0.65);
        lungeTarget = profile.impactLungePx * (0.35 + 0.45 * ramp);
      } else if (f === targetHitFrame || (isUnarmedNow && (f === 1 || f === 2))) {
        // Impacto pico
        torsoKickRad += Math.abs(profile.windupTorsoRad) * 0.75;
        lungeTarget = profile.impactLungePx;
      } else {
        // Seguimiento (follow-through)
        const post = f - targetHitFrame;
        const decay = Math.max(0, 1 - post * 0.35);
        torsoKickRad += Math.abs(profile.windupTorsoRad) * 0.45 * decay * profile.followThroughScale;
        lungeTarget = profile.impactLungePx * 0.55 * decay * profile.followThroughScale;
      }

      const maxTrailFrame = isUnarmedNow ? 3 : targetHitFrame + 2;
      shouldSampleTrail = f >= 1 && f <= maxTrailFrame;
      slot.trailAccepting = shouldSampleTrail;
      if (shouldSampleTrail) {
        pose.trailColor = profile.trailColor;
        pose.trailSecondaryColor = profile.trailSecondaryColor;
        pose.trailEmissiveColor = profile.trailEmissiveColor;
        pose.trailWidthPx = profile.trailWidthPx;
        pose.trailHot = profile.trailHot;
      }
    } else {
      slot.trailAccepting = false;
      // Seguimiento elástico residual durante attackCooldown tras completar el golpe
      if (
        !interrupted &&
        slot.followThroughTimer > 0 &&
        input.attackCooldown > 0 &&
        profile.kind === 'melee'
      ) {
        const lastP = slot.lastMeleeProfile;
        const ratio = slot.followThroughTimer / Math.max(1, Math.round(6 * lastP.followThroughScale));
        torsoKickRad += Math.sin(ratio * Math.PI) * 0.06 * lastP.followThroughScale;
        lungeTarget = lastP.impactLungePx * 0.22 * ratio * lastP.followThroughScale;
        slot.followThroughTimer--;
      } else {
        slot.followThroughTimer = 0;
      }
    }

    // Suavizado del lunge visual + micro-retroceso táctil de 2 ticks al conectar golpe real
    if (!input.isAlive || input.isRolling) {
      slot.lungeSmoothed = 0;
      slot.hitConnectRecoilTicks = 0;
    } else {
      const alphaLunge = isMeleeNow ? 0.65 : 0.32;
      slot.lungeSmoothed += (lungeTarget - slot.lungeSmoothed) * alphaLunge;
      if (Math.abs(slot.lungeSmoothed) < 0.05 && lungeTarget === 0) {
        slot.lungeSmoothed = 0;
      }
    }

    let hitConnectKick = 0;
    if (slot.hitConnectRecoilTicks > 0 && input.isAlive && !input.isRolling) {
      hitConnectKick = slot.hitConnectRecoilPx * (slot.hitConnectRecoilTicks === 2 ? 1.0 : 0.55);
      slot.hitConnectRecoilTicks--;
    }

    pose.rootLungeX = slot.lungeSmoothed + hitConnectKick;
    pose.isParryWindowActive = parryActive;
    pose.shouldSampleTrail = shouldSampleTrail;

    // 9) Arrojadizas: arco dinámico en 6 frames dependiente de aimAngle + contrapeso brazo libre + chispa pin
    const isThrowingNow = input.isAlive && !input.isRolling && input.isThrowAttacking;
    if (isThrowingNow) {
      const clampedThrowAim = clamp(
        Number.isFinite(input.aimAngle) ? input.aimAngle : 0,
        -1.05,
        0.55
      );
      const tf = clamp(f, 0, 5);
      pose.throwActive = true;

      if (tf === 0) {
        pose.throwArcAngleRad = -1.8 + clampedThrowAim * 0.28;
        torsoKickRad += -0.11;
        pose.offHandCounterweightX = 6;
        pose.offHandCounterweightY = -2;
      } else if (tf === 1) {
        pose.throwArcAngleRad = -2.05 + clampedThrowAim * 0.28;
        torsoKickRad += -0.14;
        pose.offHandCounterweightX = 7;
        pose.offHandCounterweightY = -3;
      } else if (tf === 2) {
        pose.throwArcAngleRad = -0.55 + clampedThrowAim * 0.65;
        torsoKickRad += 0.08;
        headNodRad += clampedThrowAim * 0.25;
        pose.offHandCounterweightX = -4;
        pose.offHandCounterweightY = 2;
      } else if (tf === 3) {
        pose.throwArcAngleRad = clampedThrowAim * 0.85;
        torsoKickRad += 0.14;
        headNodRad += clampedThrowAim * 0.35;
        pose.offHandCounterweightX = -8;
        pose.offHandCounterweightY = 4;
      } else if (tf === 4) {
        pose.throwArcAngleRad = clampedThrowAim + 0.42;
        torsoKickRad += 0.08;
        headNodRad += clampedThrowAim * 0.2;
        pose.offHandCounterweightX = -5;
        pose.offHandCounterweightY = 3;
      } else {
        pose.throwArcAngleRad = clampedThrowAim + 0.2;
        torsoKickRad += 0.03;
        headNodRad += clampedThrowAim * 0.1;
        pose.offHandCounterweightX = -2;
        pose.offHandCounterweightY = 1;
      }

      // Al entrar en throw con Granada, Molotov o granada lanzada desde inventario rápido -> 1 chispa de pin
      if (
        !slot.wasThrowing &&
        (input.weaponType === WeaponType.Grenade ||
          input.weaponType === WeaponType.Molotov ||
          profile.kind !== 'throwable')
      ) {
        const dir = input.facingRight ? 1 : -1;
        this.spawnFx(
          FX_KIND_GRENADE_PIN_SPARK,
          PALETTE_WARM_AMBER,
          input.x + dir * 7,
          input.y - 12,
          dir * 24,
          -58,
          0,
          9,
          input.reduceImpactFlashes ? 2 : 3,
          input.reduceImpactFlashes
        );
      }
    } else {
      pose.throwActive = false;
      pose.throwArcAngleRad = 0;
      pose.offHandCounterweightX = 0;
      pose.offHandCounterweightY = 0;
    }

    pose.torsoKickRad = clamp(torsoKickRad, -0.38, 0.38);
    pose.headNodRad = clamp(headNodRad, -0.35, 0.35);

    // Persistir historial del tick previo
    slot.prevWeaponType = input.weaponType;
    slot.prevDryFireCooldownTicks = input.dryFireCooldownTicks;
    slot.prevBowChargeTicks = input.bowChargeTicks;
    slot.wasThrowing = isThrowingNow;
    slot.wasMeleeAttacking = isMeleeNow;

    return pose;
  }
}

// =============================================================
// RENDERIZADO PIXEL-LOCKED EN 2 PASADAS (worldCtx + emissiveCtx)
// CERO shadowBlur, CERO ctx.filter, CERO allocations
// =============================================================

function drawTaperedPixelTrail(
  ctx: CanvasRenderingContext2D,
  pose: FighterCombatPose,
  alphaScale: number,
  emissiveOnly: boolean
): void {
  const n = pose.trailCount;
  if (n < 2) return;

  const baseW = Math.max(2, pose.trailWidthPx);
  const outerColor = emissiveOnly ? pose.trailEmissiveColor : pose.trailSecondaryColor;
  const coreColor = emissiveOnly ? pose.trailEmissiveColor : pose.trailColor;

  for (let i = 0; i < n - 1; i++) {
    const x0 = pose.trailX[i];
    const y0 = pose.trailY[i];
    const x1 = pose.trailX[i + 1];
    const y1 = pose.trailY[i + 1];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 0.5 || len > MAX_TELEPORT_JUMP_PX) continue;

    const ageRatio = clamp(1 - pose.trailAge[i + 1] / TRAIL_MAX_AGE_TICKS, 0.1, 1);
    const t0 = i / (n - 1);
    const t1 = (i + 1) / (n - 1);
    const halfW0 = Math.max(0.5, (0.5 + (baseW * 0.5 - 0.5) * t0) * ageRatio);
    const halfW1 = Math.max(0.5, (0.5 + (baseW * 0.5 - 0.5) * t1) * ageRatio);

    const nx = -dy / len;
    const ny = dx / len;

    // Cinta poligonal pixel-locked afinada desde la cola (1px) hasta la punta activa
    const ax = Math.round(x0 + nx * halfW0);
    const ay = Math.round(y0 + ny * halfW0);
    const bx = Math.round(x1 + nx * halfW1);
    const by = Math.round(y1 + ny * halfW1);
    const cx = Math.round(x1 - nx * halfW1);
    const cy = Math.round(y1 - ny * halfW1);
    const dxp = Math.round(x0 - nx * halfW0);
    const dyp = Math.round(y0 - ny * halfW0);

    ctx.globalAlpha = clamp((0.28 + 0.58 * t1) * ageRatio * alphaScale, 0, 1);
    ctx.fillStyle = outerColor;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(cx, cy);
    ctx.lineTo(dxp, dyp);
    ctx.closePath();
    ctx.fill();

    // Núcleo interior nítido en los 2 segmentos más recientes
    if (i >= n - 3) {
      const ch0 = Math.max(0.5, halfW0 * 0.48);
      const ch1 = Math.max(0.5, halfW1 * 0.52);
      ctx.globalAlpha = clamp((0.45 + 0.5 * t1) * ageRatio * alphaScale, 0, 1);
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.moveTo(Math.round(x0 + nx * ch0), Math.round(y0 + ny * ch0));
      ctx.lineTo(Math.round(x1 + nx * ch1), Math.round(y1 + ny * ch1));
      ctx.lineTo(Math.round(x1 - nx * ch1), Math.round(y1 - ny * ch1));
      ctx.lineTo(Math.round(x0 - nx * ch0), Math.round(y0 - ny * ch0));
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawBazookaBackblastCone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  size: number,
  lifeRatio: number,
  reduced: boolean,
  emissiveOnly: boolean
): void {
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const px = -sinA;
  const py = cosA;
  const len = Math.max(6, Math.round(size * (0.55 + 0.55 * lifeRatio)));
  const spread = Math.max(3, Math.round(len * 0.42));

  // Capa 3 (humo exterior) solo en worldCtx
  if (!emissiveOnly) {
    ctx.globalAlpha = clamp(lifeRatio * (reduced ? 0.45 : 0.62), 0, 1);
    ctx.fillStyle = '#78716c';
    const smokeLen = Math.round(len * 1.18);
    const smokeSpread = Math.round(spread * 1.2);
    ctx.beginPath();
    ctx.moveTo(Math.round(x), Math.round(y));
    ctx.lineTo(Math.round(x + cosA * smokeLen + px * smokeSpread), Math.round(y + sinA * smokeLen + py * smokeSpread));
    ctx.lineTo(Math.round(x + cosA * smokeLen - px * smokeSpread), Math.round(y + sinA * smokeLen - py * smokeSpread));
    ctx.closePath();
    ctx.fill();
  }

  // Capa 2 (llama naranja)
  ctx.globalAlpha = clamp(lifeRatio * (reduced ? 0.45 : 0.88), 0, 1);
  ctx.fillStyle = '#fb923c';
  ctx.beginPath();
  ctx.moveTo(Math.round(x), Math.round(y));
  ctx.lineTo(Math.round(x + cosA * len + px * spread), Math.round(y + sinA * len + py * spread));
  ctx.lineTo(Math.round(x + cosA * len - px * spread), Math.round(y + sinA * len - py * spread));
  ctx.closePath();
  ctx.fill();

  // Capa 1 (núcleo blanco cálido, suprimido si reduceImpactFlashes)
  if (!reduced) {
    const coreLen = Math.round(len * 0.58);
    const coreSpread = Math.max(2, Math.round(spread * 0.5));
    ctx.globalAlpha = clamp(lifeRatio * 0.95, 0, 1);
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.moveTo(Math.round(x), Math.round(y));
    ctx.lineTo(Math.round(x + cosA * coreLen + px * coreSpread), Math.round(y + sinA * coreLen + py * coreSpread));
    ctx.lineTo(Math.round(x + cosA * coreLen - px * coreSpread), Math.round(y + sinA * coreLen - py * coreSpread));
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Pasada 1 (worldCtx, justo tras renderMuzzleFlashes):
 * Dibuja cintas pixel-locked de armas/puños, fogonazo trasero de Bazooka,
 * humo trasero, chispas de contacto melee y chispa de pasador de granada.
 * CERO shadowBlur, CERO ctx.filter, CERO allocations.
 */
export function renderCombatFXTrails(
  ctx: CanvasRenderingContext2D,
  store: CombatFXStore,
  reduceImpactFlashes: boolean
): void {
  const prevAlpha = ctx.globalAlpha;
  const trailAlphaScale = reduceImpactFlashes ? 0.45 : 1.0;

  // 1) Estelas pixel-locked de cada luchador activo
  const slotCount = store.getSlotCount();
  for (let i = 0; i < slotCount; i++) {
    const pose = store.getPoseBySlotIndex(i);
    if (pose.trailCount >= 2) {
      drawTaperedPixelTrail(ctx, pose, trailAlphaScale, false);
    }
  }

  // 2) Micro-FX globales (chispas de contacto, backblast de Bazooka, pin de granada, humo)
  for (let i = 0; i < MAX_COMBAT_FX; i++) {
    if (store.fxActive[i] === 0) continue;
    const kind = store.fxKind[i];
    const lifeRatio = clamp(store.fxLife[i] / Math.max(1, store.fxMaxLife[i]), 0, 1);
    const fxReduced = reduceImpactFlashes || store.fxReduced[i] !== 0;
    const x = store.fxX[i];
    const y = store.fxY[i];

    if (kind === FX_KIND_BAZOOKA_BACKBLAST) {
      drawBazookaBackblastCone(
        ctx,
        x,
        y,
        store.fxAngle[i],
        store.fxSize[i],
        lifeRatio,
        fxReduced,
        false
      );
    } else if (kind === FX_KIND_SMOKE_PUFF) {
      const sz = Math.max(2, Math.round(store.fxSize[i]));
      const half = Math.round(sz * 0.5);
      ctx.globalAlpha = clamp(lifeRatio * (fxReduced ? 0.3 : 0.48), 0, 1);
      ctx.fillStyle = '#78716c';
      ctx.fillRect(Math.round(x) - half, Math.round(y) - half, sz, sz);
    } else if (kind === FX_KIND_CONTACT_SPARK || kind === FX_KIND_GRENADE_PIN_SPARK) {
      const pal = store.fxPalette[i];
      const sz = Math.max(2, Math.round(store.fxSize[i]));
      const rx = Math.round(x);
      const ry = Math.round(y);
      ctx.globalAlpha = clamp(lifeRatio * (fxReduced ? 0.5 : 0.95), 0, 1);
      ctx.fillStyle = SPARK_SECONDARY_COLORS[pal] ?? '#f59e0b';
      ctx.fillRect(rx - 1, ry - 1, sz + 1, sz);
      if (!fxReduced) {
        ctx.fillStyle = SPARK_PRIMARY_COLORS[pal] ?? '#ffffff';
        ctx.fillRect(rx, ry, Math.max(2, sz - 1), Math.max(2, sz - 1));
      }
    }
  }

  ctx.globalAlpha = prevAlpha;
}

/**
 * Pasada 2 (emissiveCtx dentro del bloque WebGL2 Ultra):
 * Proyecta núcleos calientes (filos metálicos, arco eléctrico de ShockBaton,
 * armas pesadas, chispas de contacto y núcleo de backblast de Bazooka) para
 * Dual-Kawase Bloom POR ENCIMA de los luchadores + inyecta luz puntual de
 * backblast en `dynLights` usando objetos pre-asignados (0 allocs).
 */
export function renderCombatFXEmissives(
  emissiveCtx: CanvasRenderingContext2D | null,
  store: CombatFXStore,
  dynLights: WorldPointLight[],
  reduceImpactFlashes: boolean
): void {
  const prevAlpha = emissiveCtx ? emissiveCtx.globalAlpha : 1;
  const hotTrailAlpha = reduceImpactFlashes ? 0.15 : 0.38;

  if (emissiveCtx) {
    // 1) Estelas calientes (solo trailHot === true)
    const slotCount = store.getSlotCount();
    for (let i = 0; i < slotCount; i++) {
      const pose = store.getPoseBySlotIndex(i);
      if (pose.trailHot && pose.trailCount >= 2) {
        drawTaperedPixelTrail(emissiveCtx, pose, hotTrailAlpha, true);
      }
    }
  }

  // 2) Micro-FX emisivos + luz dinámica de fogonazo trasero de Bazooka
  let usedLightIdx = 0;
  for (let i = 0; i < MAX_COMBAT_FX; i++) {
    if (store.fxActive[i] === 0) continue;
    const kind = store.fxKind[i];
    const lifeRatio = clamp(store.fxLife[i] / Math.max(1, store.fxMaxLife[i]), 0, 1);
    const fxReduced = reduceImpactFlashes || store.fxReduced[i] !== 0;
    const x = store.fxX[i];
    const y = store.fxY[i];

    if (kind === FX_KIND_BAZOOKA_BACKBLAST) {
      if (emissiveCtx) {
        drawBazookaBackblastCone(
          emissiveCtx,
          x,
          y,
          store.fxAngle[i],
          store.fxSize[i],
          lifeRatio,
          fxReduced,
          true
        );
      }
      if (dynLights.length < COMBAT_MAX_DYNAMIC_LIGHTS && usedLightIdx < COMBAT_MAX_DYNAMIC_LIGHTS) {
        const light = store.getPreallocLight(usedLightIdx++);
        light.x = x;
        light.y = y;
        light.radiusPx = 95;
        light.intensity = (fxReduced ? 0.35 : 0.85) * lifeRatio;
        dynLights.push(light);
      }
    } else if (
      emissiveCtx &&
      (kind === FX_KIND_CONTACT_SPARK || kind === FX_KIND_GRENADE_PIN_SPARK)
    ) {
      const pal = store.fxPalette[i];
      const sz = Math.max(2, Math.round(store.fxSize[i]));
      emissiveCtx.globalAlpha = clamp(lifeRatio * (fxReduced ? 0.3 : 0.72), 0, 1);
      emissiveCtx.fillStyle = SPARK_PRIMARY_COLORS[pal] ?? '#fef08a';
      emissiveCtx.fillRect(Math.round(x) - 1, Math.round(y) - 1, sz + 1, sz + 1);
    }
  }

  if (emissiveCtx) {
    emissiveCtx.globalAlpha = prevAlpha;
  }
}
