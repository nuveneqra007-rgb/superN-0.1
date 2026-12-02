// =============================================================
// NinjaMacheteAnim.ts — Lógica pura de animación y ataque único
// del Ninja con Machete (3 cuadros) y Cuchillo / Knife (3 cuadros)
// =============================================================

import { BotFaction } from './BotData';
import { WeaponType } from './WeaponData';

export const NINJA_MACHETE_SHEET_ID = 'ninja_machete_attack' as const;
export const NINJA_MACHETE_SHEET_URL = '/assets/sprites/player/ninja_machete_attack.png';
export const NINJA_MACHETE_COLS = 3;
export const NINJA_MACHETE_ROWS = 1;
export const NINJA_MACHETE_TOTAL_FRAMES = 3;
export const NINJA_MACHETE_HIT_FRAME = 1;
export const NINJA_MACHETE_CELL_W = 540;
export const NINJA_MACHETE_CELL_H = 290;
export const NINJA_MACHETE_BASE_WALK_CELL_W = 210;
export const NINJA_MACHETE_FRAME_DURATIONS = [3, 4, 4] as const;

export const NINJA_KNIFE_SHEET_ID = 'ninja_knife_attack' as const;
export const NINJA_KNIFE_SHEET_URL = '/assets/sprites/player/ninja_knife_attack.png';
export const NINJA_KNIFE_COLS = 3;
export const NINJA_KNIFE_ROWS = 1;
export const NINJA_KNIFE_TOTAL_FRAMES = 3;
export const NINJA_KNIFE_HIT_FRAME = 1;
export const NINJA_KNIFE_CELL_W = 420;
export const NINJA_KNIFE_CELL_H = 290;
export const NINJA_KNIFE_FRAME_DURATIONS = [2, 3, 2] as const;

export const NINJA_BATON_SHEET_ID = 'ninja_baton_attack' as const;
export const NINJA_BATON_SHEET_URL = '/assets/sprites/player/ninja_baton_attack.png';
export const NINJA_BATON_COLS = 4;
export const NINJA_BATON_ROWS = 1;
export const NINJA_BATON_TOTAL_FRAMES = 4;
export const NINJA_BATON_HIT_FRAME = 2;
export const NINJA_BATON_CELL_W = 420;
export const NINJA_BATON_CELL_H = 290;
export const NINJA_BATON_FRAME_DURATIONS = [2, 2, 4, 3] as const;

export interface NinjaOneHandAnimResolution {
  isUniqueMachete: boolean;
  isUniqueKnife: boolean;
  isUniqueBaton: boolean;
  isUniqueKatana: boolean;
  metaKey: string;
  cols: number;
  rows: number;
  totalFrames: number;
  hitFrame: number;
  drawWidthRatio: number;
  skipProceduralOverlay: boolean;
  lungeVelocityX: number;
  emberTrailEnabled: boolean;
}

export function isNinjaFighterIdentity(
  charPrefix: string,
  faction?: BotFaction | string,
  name?: string
): boolean {
  if (charPrefix === 'gymrat_' || charPrefix === 'santaclo_') return false;
  if (faction === BotFaction.Ninja) return true;
  if (charPrefix === 'ninja_') {
    if (!faction || faction === BotFaction.Ninja) return true;
  }
  return Boolean(name && name.toUpperCase().includes('NINJA'));
}

export function resolveNinjaOneHandAnimSpec(params: {
  charPrefix: string;
  equippedWeapon: WeaponType;
  faction?: BotFaction | string;
  fighterName?: string;
  hasKatanaSheetLoaded: boolean;
  hasMacheteSheetLoaded: boolean;
  hasKnifeSheetLoaded?: boolean;
  hasBatonSheetLoaded?: boolean;
  fallbackTotalFrames?: number;
  fallbackCols?: number;
  fallbackRows?: number;
  defaultHitFrame?: number;
}): NinjaOneHandAnimResolution {
  const isNinja = isNinjaFighterIdentity(params.charPrefix, params.faction, params.fighterName);

  if (isNinja && params.equippedWeapon === WeaponType.Machete && params.hasMacheteSheetLoaded) {
    return {
      isUniqueMachete: true,
      isUniqueKnife: false,
      isUniqueBaton: false,
      isUniqueKatana: false,
      metaKey: NINJA_MACHETE_SHEET_ID,
      cols: NINJA_MACHETE_COLS,
      rows: NINJA_MACHETE_ROWS,
      totalFrames: NINJA_MACHETE_TOTAL_FRAMES,
      hitFrame: NINJA_MACHETE_HIT_FRAME,
      drawWidthRatio: NINJA_MACHETE_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W,
      skipProceduralOverlay: true,
      lungeVelocityX: 220,
      emberTrailEnabled: true,
    };
  }

  if (isNinja && params.equippedWeapon === WeaponType.Knife && params.hasKnifeSheetLoaded) {
    return {
      isUniqueMachete: false,
      isUniqueKnife: true,
      isUniqueBaton: false,
      isUniqueKatana: false,
      metaKey: NINJA_KNIFE_SHEET_ID,
      cols: NINJA_KNIFE_COLS,
      rows: NINJA_KNIFE_ROWS,
      totalFrames: NINJA_KNIFE_TOTAL_FRAMES,
      hitFrame: NINJA_KNIFE_HIT_FRAME,
      drawWidthRatio: NINJA_KNIFE_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W,
      skipProceduralOverlay: true,
      lungeVelocityX: 165,
      emberTrailEnabled: true,
    };
  }

  if (isNinja && params.equippedWeapon === WeaponType.Baton && params.hasBatonSheetLoaded) {
    return {
      isUniqueMachete: false,
      isUniqueKnife: false,
      isUniqueBaton: true,
      isUniqueKatana: false,
      metaKey: NINJA_BATON_SHEET_ID,
      cols: NINJA_BATON_COLS,
      rows: NINJA_BATON_ROWS,
      totalFrames: NINJA_BATON_TOTAL_FRAMES,
      hitFrame: NINJA_BATON_HIT_FRAME,
      drawWidthRatio: NINJA_BATON_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W,
      skipProceduralOverlay: true,
      lungeVelocityX: 165,
      emberTrailEnabled: true,
    };
  }

  if (isNinja && params.equippedWeapon === WeaponType.Katana && params.hasKatanaSheetLoaded) {
    return {
      isUniqueMachete: false,
      isUniqueKnife: false,
      isUniqueBaton: false,
      isUniqueKatana: true,
      metaKey: 'ninja_katana_attack',
      cols: 5,
      rows: 1,
      totalFrames: 5,
      hitFrame: params.defaultHitFrame ?? 2,
      drawWidthRatio: 320 / 210,
      skipProceduralOverlay: true,
      lungeVelocityX: 0,
      emberTrailEnabled: false,
    };
  }

  return {
    isUniqueMachete: false,
    isUniqueKnife: false,
    isUniqueBaton: false,
    isUniqueKatana: false,
    metaKey: `${params.charPrefix}one_hand_attack`,
    cols: params.fallbackCols ?? 5,
    rows: params.fallbackRows ?? 1,
    totalFrames: params.fallbackTotalFrames ?? 5,
    hitFrame: params.defaultHitFrame ?? 2,
    drawWidthRatio: 1,
    skipProceduralOverlay: false,
    lungeVelocityX: 0,
    emberTrailEnabled: false,
  };
}

export function computeNinjaMacheteLungeVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 215;
  }
  return 0;
}

export function computeNinjaKnifeStepVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 165;
  }
  return 0;
}

export function computeNinjaBatonLeapVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 135;
  }
  if (frameIndex === 2) {
    return dir * 165;
  }
  return 0;
}

export interface NinjaMacheteCombatProfile {
  reachX: number;
  reachY: number;
  baseDamage: number;
  kbX: number;
  kbY?: number;
  stunTicks: number;
  hitStop: number;
  screenShake: number;
  causedKnockdown: boolean;
  prefix: string;
  sparkColor: string;
}

export function getNinjaMacheteCombatProfile(baseWeaponDamage: number = 18): NinjaMacheteCombatProfile {
  return {
    reachX: 80,
    reachY: 42,
    baseDamage: Math.round(baseWeaponDamage * 1.15),
    kbX: 235,
    kbY: -78,
    stunTicks: 22,
    hitStop: 5,
    screenShake: 11,
    causedKnockdown: false,
    prefix: '¡TAJO ÍGNEO! ',
    sparkColor: '#fb923c',
  };
}

export function getNinjaKnifeCombatProfile(baseWeaponDamage: number = 8): NinjaMacheteCombatProfile {
  return {
    reachX: 60,
    reachY: 36,
    baseDamage: Math.round(baseWeaponDamage * 1.35),
    kbX: 120,
    kbY: -35,
    stunTicks: 16,
    hitStop: 3,
    screenShake: 6,
    causedKnockdown: false,
    prefix: '¡ESTOCADA SOMBRÍA! ',
    sparkColor: '#fb923c',
  };
}

export function getNinjaBatonCombatProfile(baseWeaponDamage: number = 12): NinjaMacheteCombatProfile {
  return {
    reachX: 70,
    reachY: 44,
    baseDamage: Math.round(baseWeaponDamage * 1.25),
    kbX: 195,
    kbY: -65,
    stunTicks: 22,
    hitStop: 4,
    screenShake: 9,
    causedKnockdown: false,
    prefix: '¡PORRAZO SOMBRÍO! ',
    sparkColor: '#fb923c',
  };
}
