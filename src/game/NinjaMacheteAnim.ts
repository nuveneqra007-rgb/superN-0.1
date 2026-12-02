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

export const NINJA_SHOCKBATON_SHEET_ID = 'ninja_shockbaton_attack' as const;
export const NINJA_SHOCKBATON_SHEET_URL = '/assets/sprites/player/ninja_shockbaton_attack.png';
export const NINJA_SHOCKBATON_COLS = 3;
export const NINJA_SHOCKBATON_ROWS = 1;
export const NINJA_SHOCKBATON_TOTAL_FRAMES = 3;
export const NINJA_SHOCKBATON_HIT_FRAME = 1;
export const NINJA_SHOCKBATON_CELL_W = 500;
export const NINJA_SHOCKBATON_CELL_H = 340;
export const NINJA_SHOCKBATON_BASE_CELL_H = 290;
export const NINJA_SHOCKBATON_FRAME_DURATIONS = [3, 5, 4] as const;

export const NINJA_WHIP_SHEET_ID = 'ninja_whip_attack' as const;
export const NINJA_WHIP_SHEET_URL = '/assets/sprites/player/ninja_whip_attack.png';
export const NINJA_WHIP_COLS = 3;
export const NINJA_WHIP_ROWS = 1;
export const NINJA_WHIP_TOTAL_FRAMES = 3;
export const NINJA_WHIP_HIT_FRAME = 1;
export const NINJA_WHIP_CELL_W = 560;
export const NINJA_WHIP_CELL_H = 340;
export const NINJA_WHIP_BASE_CELL_H = 290;
export const NINJA_WHIP_FRAME_DURATIONS = [3, 4, 3] as const;

export const NINJA_CUESTICK_SHEET_ID = 'ninja_cuestick_attack' as const;
export const NINJA_CUESTICK_SHEET_URL = '/assets/sprites/player/ninja_cuestick_attack.png';
export const NINJA_CUESTICK_COLS = 3;
export const NINJA_CUESTICK_ROWS = 1;
export const NINJA_CUESTICK_TOTAL_FRAMES = 3;
export const NINJA_CUESTICK_HIT_FRAME = 1;
export const NINJA_CUESTICK_CELL_W = 540;
export const NINJA_CUESTICK_CELL_H = 290;
export const NINJA_CUESTICK_FRAME_DURATIONS = [3, 4, 3] as const;

export const NINJA_UNARMED_SHEET_ID = 'ninja_unarmed_attack' as const;
export const NINJA_UNARMED_SHEET_URL = '/assets/sprites/player/ninja_unarmed_attack.png';
export const NINJA_UNARMED_COLS = 5;
export const NINJA_UNARMED_ROWS = 1;
export const NINJA_UNARMED_TOTAL_FRAMES = 5;
export const NINJA_UNARMED_HIT_FRAMES = [1, 2] as const;
export const NINJA_UNARMED_CELL_W = 480;
export const NINJA_UNARMED_CELL_H = 340;
export const NINJA_UNARMED_BASE_CELL_H = 290;
export const NINJA_UNARMED_FRAME_DURATIONS = [2, 3, 4, 3, 4] as const;

export const NINJA_AXE_SHEET_ID = 'ninja_axe_attack' as const;
export const NINJA_AXE_SHEET_URL = '/assets/sprites/player/ninja_axe_attack.png';
export const NINJA_AXE_COLS = 3;
export const NINJA_AXE_ROWS = 1;
export const NINJA_AXE_TOTAL_FRAMES = 3;
export const NINJA_AXE_HIT_FRAME = 1;
export const NINJA_AXE_CELL_W = 500;
export const NINJA_AXE_CELL_H = 360;
export const NINJA_AXE_BASE_CELL_H = 290;
export const NINJA_AXE_FRAME_DURATIONS = [4, 5, 4] as const;

export const NINJA_BAT_SHEET_ID = 'ninja_bat_attack' as const;
export const NINJA_BAT_SHEET_URL = '/assets/sprites/player/ninja_bat_attack.png';
export const NINJA_BAT_COLS = 3;
export const NINJA_BAT_ROWS = 1;
export const NINJA_BAT_TOTAL_FRAMES = 3;
export const NINJA_BAT_HIT_FRAME = 1;
export const NINJA_BAT_CELL_W = 460;
export const NINJA_BAT_CELL_H = 340;
export const NINJA_BAT_BASE_CELL_H = 290;
export const NINJA_BAT_FRAME_DURATIONS = [3, 4, 3] as const;

export const NINJA_LEADPIPE_SHEET_ID = 'ninja_leadpipe_attack' as const;
export const NINJA_LEADPIPE_SHEET_URL = '/assets/sprites/player/ninja_leadpipe_attack.png';
export const NINJA_LEADPIPE_COLS = 3;
export const NINJA_LEADPIPE_ROWS = 1;
export const NINJA_LEADPIPE_TOTAL_FRAMES = 3;
export const NINJA_LEADPIPE_HIT_FRAME = 1;
export const NINJA_LEADPIPE_CELL_W = 480;
export const NINJA_LEADPIPE_CELL_H = 360;
export const NINJA_LEADPIPE_BASE_CELL_H = 290;
export const NINJA_LEADPIPE_FRAME_DURATIONS = [4, 5, 4] as const;

export const NINJA_HAMMER_SHEET_ID = 'ninja_hammer_attack' as const;
export const NINJA_HAMMER_SHEET_URL = '/assets/sprites/player/ninja_hammer_attack.png';
export const NINJA_HAMMER_COLS = 3;
export const NINJA_HAMMER_ROWS = 1;
export const NINJA_HAMMER_TOTAL_FRAMES = 3;
export const NINJA_HAMMER_HIT_FRAME = 1;
export const NINJA_HAMMER_CELL_W = 480;
export const NINJA_HAMMER_CELL_H = 380;
export const NINJA_HAMMER_BASE_CELL_H = 290;
export const NINJA_HAMMER_FRAME_DURATIONS = [4, 5, 4] as const;

export const NINJA_CHAINSAW_SHEET_ID = 'ninja_chainsaw_attack' as const;
export const NINJA_CHAINSAW_SHEET_URL = '/assets/sprites/player/ninja_chainsaw_attack.png';
export const NINJA_CHAINSAW_COLS = 3;
export const NINJA_CHAINSAW_ROWS = 1;
export const NINJA_CHAINSAW_TOTAL_FRAMES = 3;
export const NINJA_CHAINSAW_HIT_FRAME = 1;
export const NINJA_CHAINSAW_CELL_W = 500;
export const NINJA_CHAINSAW_CELL_H = 290;
export const NINJA_CHAINSAW_BASE_CELL_H = 290;
export const NINJA_CHAINSAW_FRAME_DURATIONS = [3, 6, 4] as const;

export const NINJA_CHAIN_SHEET_ID = 'ninja_chain_attack' as const;
export const NINJA_CHAIN_SHEET_URL = '/assets/sprites/player/ninja_chain_attack.png';
export const NINJA_CHAIN_COLS = 3;
export const NINJA_CHAIN_ROWS = 1;
export const NINJA_CHAIN_TOTAL_FRAMES = 3;
export const NINJA_CHAIN_HIT_FRAME = 1;
export const NINJA_CHAIN_CELL_W = 560;
export const NINJA_CHAIN_CELL_H = 380;
export const NINJA_CHAIN_BASE_CELL_H = 290;
export const NINJA_CHAIN_FRAME_DURATIONS = [4, 5, 4] as const;

export const NINJA_FLAGPOLE_SHEET_ID = 'ninja_flagpole_attack' as const;
export const NINJA_FLAGPOLE_SHEET_URL = '/assets/sprites/player/ninja_flagpole_attack.png';
export const NINJA_FLAGPOLE_COLS = 3;
export const NINJA_FLAGPOLE_ROWS = 1;
export const NINJA_FLAGPOLE_TOTAL_FRAMES = 3;
export const NINJA_FLAGPOLE_HIT_FRAME = 1;
export const NINJA_FLAGPOLE_CELL_W = 560;
export const NINJA_FLAGPOLE_CELL_H = 360;
export const NINJA_FLAGPOLE_BASE_CELL_H = 290;
export const NINJA_FLAGPOLE_FRAME_DURATIONS = [4, 5, 4] as const;

export const NINJA_CHAIR_SHEET_ID = 'ninja_chair_attack' as const;
export const NINJA_CHAIR_SHEET_URL = '/assets/sprites/player/ninja_chair_attack.png';
export const NINJA_CHAIR_COLS = 3;
export const NINJA_CHAIR_ROWS = 1;
export const NINJA_CHAIR_TOTAL_FRAMES = 3;
export const NINJA_CHAIR_HIT_FRAME = 1;
export const NINJA_CHAIR_CELL_W = 560;
export const NINJA_CHAIR_CELL_H = 400;
export const NINJA_CHAIR_BASE_CELL_H = 290;
export const NINJA_CHAIR_FRAME_DURATIONS = [4, 5, 4] as const;

export const NINJA_PIPE_SHEET_ID = 'ninja_pipe_attack' as const;
export const NINJA_PIPE_SHEET_URL = '/assets/sprites/player/ninja_pipe_attack.png';
export const NINJA_PIPE_COLS = 3;
export const NINJA_PIPE_ROWS = 1;
export const NINJA_PIPE_TOTAL_FRAMES = 3;
export const NINJA_PIPE_HIT_FRAME = 1;
export const NINJA_PIPE_CELL_W = 480;
export const NINJA_PIPE_CELL_H = 360;
export const NINJA_PIPE_BASE_CELL_H = 290;
export const NINJA_PIPE_FRAME_DURATIONS = [3, 4, 4] as const;

export const NINJA_BOTTLE_SHEET_ID = 'ninja_bottle_attack' as const;
export const NINJA_BOTTLE_SHEET_URL = '/assets/sprites/player/ninja_bottle_attack.png';
export const NINJA_BOTTLE_COLS = 3;
export const NINJA_BOTTLE_ROWS = 1;
export const NINJA_BOTTLE_TOTAL_FRAMES = 3;
export const NINJA_BOTTLE_HIT_FRAME = 1;
export const NINJA_BOTTLE_CELL_W = 520;
export const NINJA_BOTTLE_CELL_H = 360;
export const NINJA_BOTTLE_BASE_CELL_H = 290;
export const NINJA_BOTTLE_FRAME_DURATIONS = [3, 4, 4] as const;

export const NINJA_TEAPOT_SHEET_ID = 'ninja_teapot_attack' as const;
export const NINJA_TEAPOT_SHEET_URL = '/assets/sprites/player/ninja_teapot_attack.png';
export const NINJA_TEAPOT_COLS = 3;
export const NINJA_TEAPOT_ROWS = 1;
export const NINJA_TEAPOT_TOTAL_FRAMES = 3;
export const NINJA_TEAPOT_HIT_FRAME = 1;
export const NINJA_TEAPOT_CELL_W = 560;
export const NINJA_TEAPOT_CELL_H = 360;
export const NINJA_TEAPOT_BASE_CELL_H = 290;
export const NINJA_TEAPOT_FRAME_DURATIONS = [3, 4, 4] as const;

export const NINJA_PILLOW_SHEET_ID = 'ninja_pillow_attack' as const;
export const NINJA_PILLOW_SHEET_URL = '/assets/sprites/player/ninja_pillow_attack.png';
export const NINJA_PILLOW_COLS = 3;
export const NINJA_PILLOW_ROWS = 1;
export const NINJA_PILLOW_TOTAL_FRAMES = 3;
export const NINJA_PILLOW_HIT_FRAME = 1;
export const NINJA_PILLOW_CELL_W = 540;
export const NINJA_PILLOW_CELL_H = 320;
export const NINJA_PILLOW_BASE_CELL_H = 290;
export const NINJA_PILLOW_FRAME_DURATIONS = [3, 4, 4] as const;

export interface NinjaOneHandAnimResolution {
  isUniqueMachete: boolean;
  isUniqueKnife: boolean;
  isUniqueBaton: boolean;
  isUniqueShockBaton: boolean;
  isUniqueWhip: boolean;
  isUniqueCueStick: boolean;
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
  hasShockBatonSheetLoaded?: boolean;
  hasWhipSheetLoaded?: boolean;
  hasCueStickSheetLoaded?: boolean;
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
      isUniqueShockBaton: false,
      isUniqueWhip: false,
      isUniqueCueStick: false,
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
      isUniqueShockBaton: false,
      isUniqueWhip: false,
      isUniqueCueStick: false,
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
      isUniqueShockBaton: false,
      isUniqueWhip: false,
      isUniqueCueStick: false,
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

  if (isNinja && params.equippedWeapon === WeaponType.ShockBaton && params.hasShockBatonSheetLoaded) {
    return {
      isUniqueMachete: false,
      isUniqueKnife: false,
      isUniqueBaton: false,
      isUniqueShockBaton: true,
      isUniqueWhip: false,
      isUniqueCueStick: false,
      isUniqueKatana: false,
      metaKey: NINJA_SHOCKBATON_SHEET_ID,
      cols: NINJA_SHOCKBATON_COLS,
      rows: NINJA_SHOCKBATON_ROWS,
      totalFrames: NINJA_SHOCKBATON_TOTAL_FRAMES,
      hitFrame: NINJA_SHOCKBATON_HIT_FRAME,
      drawWidthRatio:
        (NINJA_SHOCKBATON_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W) *
        (NINJA_SHOCKBATON_BASE_CELL_H / NINJA_SHOCKBATON_CELL_H),
      skipProceduralOverlay: true,
      lungeVelocityX: 235,
      emberTrailEnabled: true,
    };
  }

  if (isNinja && params.equippedWeapon === WeaponType.Whip && params.hasWhipSheetLoaded) {
    return {
      isUniqueMachete: false,
      isUniqueKnife: false,
      isUniqueBaton: false,
      isUniqueShockBaton: false,
      isUniqueWhip: true,
      isUniqueCueStick: false,
      isUniqueKatana: false,
      metaKey: NINJA_WHIP_SHEET_ID,
      cols: NINJA_WHIP_COLS,
      rows: NINJA_WHIP_ROWS,
      totalFrames: NINJA_WHIP_TOTAL_FRAMES,
      hitFrame: NINJA_WHIP_HIT_FRAME,
      drawWidthRatio:
        (NINJA_WHIP_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W) *
        (NINJA_WHIP_BASE_CELL_H / NINJA_WHIP_CELL_H),
      skipProceduralOverlay: true,
      lungeVelocityX: 205,
      emberTrailEnabled: true,
    };
  }

  if (isNinja && params.equippedWeapon === WeaponType.CueStick && params.hasCueStickSheetLoaded) {
    return {
      isUniqueMachete: false,
      isUniqueKnife: false,
      isUniqueBaton: false,
      isUniqueShockBaton: false,
      isUniqueWhip: false,
      isUniqueCueStick: true,
      isUniqueKatana: false,
      metaKey: NINJA_CUESTICK_SHEET_ID,
      cols: NINJA_CUESTICK_COLS,
      rows: NINJA_CUESTICK_ROWS,
      totalFrames: NINJA_CUESTICK_TOTAL_FRAMES,
      hitFrame: NINJA_CUESTICK_HIT_FRAME,
      drawWidthRatio: NINJA_CUESTICK_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W,
      skipProceduralOverlay: true,
      lungeVelocityX: 225,
      emberTrailEnabled: true,
    };
  }

  if (isNinja && params.equippedWeapon === WeaponType.Katana && params.hasKatanaSheetLoaded) {
    return {
      isUniqueMachete: false,
      isUniqueKnife: false,
      isUniqueBaton: false,
      isUniqueShockBaton: false,
      isUniqueWhip: false,
      isUniqueCueStick: false,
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
    isUniqueShockBaton: false,
    isUniqueWhip: false,
    isUniqueCueStick: false,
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

export function computeNinjaShockBatonLeapVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 235;
  }
  return 0;
}

export function computeNinjaWhipSnapVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 205;
  }
  return 0;
}

export function computeNinjaCueStickThrustVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 225;
  }
  return 0;
}

export interface NinjaUnarmedAnimResolution {
  isUniqueUnarmed: boolean;
  metaKey: string;
  cols: number;
  rows: number;
  totalFrames: number;
  hitFrames: readonly number[];
  drawWidthRatio: number;
  skipProceduralOverlay: boolean;
}

export function resolveNinjaUnarmedAnimSpec(params: {
  charPrefix: string;
  faction?: BotFaction | string;
  fighterName?: string;
  hasUnarmedSheetLoaded?: boolean;
  fallbackCols?: number;
  fallbackRows?: number;
  fallbackTotalFrames?: number;
}): NinjaUnarmedAnimResolution {
  const isNinja = isNinjaFighterIdentity(params.charPrefix, params.faction, params.fighterName);
  if (isNinja && params.hasUnarmedSheetLoaded) {
    return {
      isUniqueUnarmed: true,
      metaKey: NINJA_UNARMED_SHEET_ID,
      cols: NINJA_UNARMED_COLS,
      rows: NINJA_UNARMED_ROWS,
      totalFrames: NINJA_UNARMED_TOTAL_FRAMES,
      hitFrames: NINJA_UNARMED_HIT_FRAMES,
      drawWidthRatio:
        (NINJA_UNARMED_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W) *
        (NINJA_UNARMED_BASE_CELL_H / NINJA_UNARMED_CELL_H),
      skipProceduralOverlay: true,
    };
  }

  const isGymrat = params.charPrefix === 'gymrat_';
  const isSanta = params.charPrefix === 'santaclo_';
  return {
    isUniqueUnarmed: false,
    metaKey: `${params.charPrefix}melee`,
    cols: params.fallbackCols ?? 6,
    rows: params.fallbackRows ?? (isGymrat || isSanta ? 1 : 3),
    totalFrames: params.fallbackTotalFrames ?? (isGymrat ? 6 : isSanta ? 3 : 6),
    hitFrames: isGymrat ? [1, 3, 4] : isSanta ? [1, 2] : [2, 3],
    drawWidthRatio: 1,
    skipProceduralOverlay: false,
  };
}

export function computeNinjaUnarmedDashVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 210;
  }
  if (frameIndex === 2) {
    return dir * 245;
  }
  if (frameIndex === 3) {
    return dir * 65;
  }
  return 0;
}

export interface NinjaTwoHandAnimResolution {
  isUniqueAxe: boolean;
  isUniqueBat: boolean;
  isUniqueLeadPipe: boolean;
  isUniqueHammer: boolean;
  isUniqueChainsaw: boolean;
  isUniqueChain: boolean;
  isUniqueFlagpole: boolean;
  isUniqueChair: boolean;
  isUniquePipe: boolean;
  isUniqueBottle: boolean;
  isUniqueTeapot: boolean;
  isUniquePillow: boolean;
  metaKey: string;
  cols: number;
  rows: number;
  totalFrames: number;
  hitFrame: number;
  drawWidthRatio: number;
  skipProceduralOverlay: boolean;
  lungeVelocityX: number;
}

export function resolveNinjaTwoHandAnimSpec(params: {
  charPrefix: string;
  equippedWeapon: WeaponType;
  faction?: BotFaction | string;
  fighterName?: string;
  hasAxeSheetLoaded?: boolean;
  hasBatSheetLoaded?: boolean;
  hasLeadPipeSheetLoaded?: boolean;
  hasHammerSheetLoaded?: boolean;
  hasChainsawSheetLoaded?: boolean;
  hasChainSheetLoaded?: boolean;
  hasFlagpoleSheetLoaded?: boolean;
  hasChairSheetLoaded?: boolean;
  hasPipeSheetLoaded?: boolean;
  hasBottleSheetLoaded?: boolean;
  hasTeapotSheetLoaded?: boolean;
  hasPillowSheetLoaded?: boolean;
  fallbackTotalFrames?: number;
  fallbackCols?: number;
  fallbackRows?: number;
  defaultHitFrame?: number;
}): NinjaTwoHandAnimResolution {
  const isNinja = isNinjaFighterIdentity(params.charPrefix, params.faction, params.fighterName);

  if (isNinja && params.equippedWeapon === WeaponType.Axe && params.hasAxeSheetLoaded) {
    return {
      isUniqueAxe: true,
      isUniqueBat: false,
      isUniqueLeadPipe: false,
      isUniqueHammer: false,
      isUniqueChainsaw: false,
      isUniqueChain: false,
      isUniqueFlagpole: false,
      isUniqueChair: false,
      isUniquePipe: false,
      isUniqueBottle: false,
      isUniqueTeapot: false,
      isUniquePillow: false,
      metaKey: NINJA_AXE_SHEET_ID,
      cols: NINJA_AXE_COLS,
      rows: NINJA_AXE_ROWS,
      totalFrames: NINJA_AXE_TOTAL_FRAMES,
      hitFrame: NINJA_AXE_HIT_FRAME,
      drawWidthRatio:
        (NINJA_AXE_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W) *
        (NINJA_AXE_BASE_CELL_H / NINJA_AXE_CELL_H),
      skipProceduralOverlay: true,
      lungeVelocityX: 225,
    };
  }

  if (isNinja && params.equippedWeapon === WeaponType.Bat && params.hasBatSheetLoaded) {
    return {
      isUniqueAxe: false,
      isUniqueBat: true,
      isUniqueLeadPipe: false,
      isUniqueHammer: false,
      isUniqueChainsaw: false,
      isUniqueChain: false,
      isUniqueFlagpole: false,
      isUniqueChair: false,
      isUniquePipe: false,
      isUniqueBottle: false,
      isUniqueTeapot: false,
      isUniquePillow: false,
      metaKey: NINJA_BAT_SHEET_ID,
      cols: NINJA_BAT_COLS,
      rows: NINJA_BAT_ROWS,
      totalFrames: NINJA_BAT_TOTAL_FRAMES,
      hitFrame: NINJA_BAT_HIT_FRAME,
      drawWidthRatio:
        (NINJA_BAT_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W) *
        (NINJA_BAT_BASE_CELL_H / NINJA_BAT_CELL_H),
      skipProceduralOverlay: true,
      lungeVelocityX: 205,
    };
  }

  if (isNinja && params.equippedWeapon === WeaponType.LeadPipe && params.hasLeadPipeSheetLoaded) {
    return {
      isUniqueAxe: false,
      isUniqueBat: false,
      isUniqueLeadPipe: true,
      isUniqueHammer: false,
      isUniqueChainsaw: false,
      isUniqueChain: false,
      isUniqueFlagpole: false,
      isUniqueChair: false,
      isUniquePipe: false,
      isUniqueBottle: false,
      isUniqueTeapot: false,
      isUniquePillow: false,
      metaKey: NINJA_LEADPIPE_SHEET_ID,
      cols: NINJA_LEADPIPE_COLS,
      rows: NINJA_LEADPIPE_ROWS,
      totalFrames: NINJA_LEADPIPE_TOTAL_FRAMES,
      hitFrame: NINJA_LEADPIPE_HIT_FRAME,
      drawWidthRatio:
        (NINJA_LEADPIPE_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W) *
        (NINJA_LEADPIPE_BASE_CELL_H / NINJA_LEADPIPE_CELL_H),
      skipProceduralOverlay: true,
      lungeVelocityX: 215,
    };
  }

  if (isNinja && params.equippedWeapon === WeaponType.Hammer && params.hasHammerSheetLoaded) {
    return {
      isUniqueAxe: false,
      isUniqueBat: false,
      isUniqueLeadPipe: false,
      isUniqueHammer: true,
      isUniqueChainsaw: false,
      isUniqueChain: false,
      isUniqueFlagpole: false,
      isUniqueChair: false,
      isUniquePipe: false,
      isUniqueBottle: false,
      isUniqueTeapot: false,
      isUniquePillow: false,
      metaKey: NINJA_HAMMER_SHEET_ID,
      cols: NINJA_HAMMER_COLS,
      rows: NINJA_HAMMER_ROWS,
      totalFrames: NINJA_HAMMER_TOTAL_FRAMES,
      hitFrame: NINJA_HAMMER_HIT_FRAME,
      drawWidthRatio:
        (NINJA_HAMMER_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W) *
        (NINJA_HAMMER_BASE_CELL_H / NINJA_HAMMER_CELL_H),
      skipProceduralOverlay: true,
      lungeVelocityX: 205,
    };
  }

  if (isNinja && params.equippedWeapon === WeaponType.Chainsaw && params.hasChainsawSheetLoaded) {
    return {
      isUniqueAxe: false,
      isUniqueBat: false,
      isUniqueLeadPipe: false,
      isUniqueHammer: false,
      isUniqueChainsaw: true,
      isUniqueChain: false,
      isUniqueFlagpole: false,
      isUniqueChair: false,
      isUniquePipe: false,
      isUniqueBottle: false,
      isUniqueTeapot: false,
      isUniquePillow: false,
      metaKey: NINJA_CHAINSAW_SHEET_ID,
      cols: NINJA_CHAINSAW_COLS,
      rows: NINJA_CHAINSAW_ROWS,
      totalFrames: NINJA_CHAINSAW_TOTAL_FRAMES,
      hitFrame: NINJA_CHAINSAW_HIT_FRAME,
      drawWidthRatio:
        (NINJA_CHAINSAW_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W) *
        (NINJA_CHAINSAW_BASE_CELL_H / NINJA_CHAINSAW_CELL_H),
      skipProceduralOverlay: true,
      lungeVelocityX: 165,
    };
  }

  if (isNinja && params.equippedWeapon === WeaponType.Chain && params.hasChainSheetLoaded) {
    return {
      isUniqueAxe: false,
      isUniqueBat: false,
      isUniqueLeadPipe: false,
      isUniqueHammer: false,
      isUniqueChainsaw: false,
      isUniqueChain: true,
      isUniqueFlagpole: false,
      isUniqueChair: false,
      isUniquePipe: false,
      isUniqueBottle: false,
      isUniqueTeapot: false,
      isUniquePillow: false,
      metaKey: NINJA_CHAIN_SHEET_ID,
      cols: NINJA_CHAIN_COLS,
      rows: NINJA_CHAIN_ROWS,
      totalFrames: NINJA_CHAIN_TOTAL_FRAMES,
      hitFrame: NINJA_CHAIN_HIT_FRAME,
      drawWidthRatio:
        (NINJA_CHAIN_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W) *
        (NINJA_CHAIN_BASE_CELL_H / NINJA_CHAIN_CELL_H),
      skipProceduralOverlay: true,
      lungeVelocityX: 225,
    };
  }

  if (isNinja && params.equippedWeapon === WeaponType.Flagpole && params.hasFlagpoleSheetLoaded) {
    return {
      isUniqueAxe: false,
      isUniqueBat: false,
      isUniqueLeadPipe: false,
      isUniqueHammer: false,
      isUniqueChainsaw: false,
      isUniqueChain: false,
      isUniqueFlagpole: true,
      isUniqueChair: false,
      isUniquePipe: false,
      isUniqueBottle: false,
      isUniqueTeapot: false,
      isUniquePillow: false,
      metaKey: NINJA_FLAGPOLE_SHEET_ID,
      cols: NINJA_FLAGPOLE_COLS,
      rows: NINJA_FLAGPOLE_ROWS,
      totalFrames: NINJA_FLAGPOLE_TOTAL_FRAMES,
      hitFrame: NINJA_FLAGPOLE_HIT_FRAME,
      drawWidthRatio:
        (NINJA_FLAGPOLE_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W) *
        (NINJA_FLAGPOLE_BASE_CELL_H / NINJA_FLAGPOLE_CELL_H),
      skipProceduralOverlay: true,
      lungeVelocityX: 245,
    };
  }

  if (isNinja && params.equippedWeapon === WeaponType.Chair && params.hasChairSheetLoaded) {
    return {
      isUniqueAxe: false,
      isUniqueBat: false,
      isUniqueLeadPipe: false,
      isUniqueHammer: false,
      isUniqueChainsaw: false,
      isUniqueChain: false,
      isUniqueFlagpole: false,
      isUniqueChair: true,
      isUniquePipe: false,
      isUniqueBottle: false,
      isUniqueTeapot: false,
      isUniquePillow: false,
      metaKey: NINJA_CHAIR_SHEET_ID,
      cols: NINJA_CHAIR_COLS,
      rows: NINJA_CHAIR_ROWS,
      totalFrames: NINJA_CHAIR_TOTAL_FRAMES,
      hitFrame: NINJA_CHAIR_HIT_FRAME,
      drawWidthRatio:
        (NINJA_CHAIR_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W) *
        (NINJA_CHAIR_BASE_CELL_H / NINJA_CHAIR_CELL_H),
      skipProceduralOverlay: true,
      lungeVelocityX: 215,
    };
  }

  if (isNinja && params.equippedWeapon === WeaponType.Pipe && params.hasPipeSheetLoaded) {
    return {
      isUniqueAxe: false,
      isUniqueBat: false,
      isUniqueLeadPipe: false,
      isUniqueHammer: false,
      isUniqueChainsaw: false,
      isUniqueChain: false,
      isUniqueFlagpole: false,
      isUniqueChair: false,
      isUniquePipe: true,
      isUniqueBottle: false,
      isUniqueTeapot: false,
      isUniquePillow: false,
      metaKey: NINJA_PIPE_SHEET_ID,
      cols: NINJA_PIPE_COLS,
      rows: NINJA_PIPE_ROWS,
      totalFrames: NINJA_PIPE_TOTAL_FRAMES,
      hitFrame: NINJA_PIPE_HIT_FRAME,
      drawWidthRatio:
        (NINJA_PIPE_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W) *
        (NINJA_PIPE_BASE_CELL_H / NINJA_PIPE_CELL_H),
      skipProceduralOverlay: true,
      lungeVelocityX: 215,
    };
  }

  if (isNinja && params.equippedWeapon === WeaponType.Bottle && params.hasBottleSheetLoaded) {
    return {
      isUniqueAxe: false,
      isUniqueBat: false,
      isUniqueLeadPipe: false,
      isUniqueHammer: false,
      isUniqueChainsaw: false,
      isUniqueChain: false,
      isUniqueFlagpole: false,
      isUniqueChair: false,
      isUniquePipe: false,
      isUniqueBottle: true,
      isUniqueTeapot: false,
      isUniquePillow: false,
      metaKey: NINJA_BOTTLE_SHEET_ID,
      cols: NINJA_BOTTLE_COLS,
      rows: NINJA_BOTTLE_ROWS,
      totalFrames: NINJA_BOTTLE_TOTAL_FRAMES,
      hitFrame: NINJA_BOTTLE_HIT_FRAME,
      drawWidthRatio:
        (NINJA_BOTTLE_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W) *
        (NINJA_BOTTLE_BASE_CELL_H / NINJA_BOTTLE_CELL_H),
      skipProceduralOverlay: true,
      lungeVelocityX: 210,
    };
  }

  if (isNinja && params.equippedWeapon === WeaponType.Teapot && params.hasTeapotSheetLoaded) {
    return {
      isUniqueAxe: false,
      isUniqueBat: false,
      isUniqueLeadPipe: false,
      isUniqueHammer: false,
      isUniqueChainsaw: false,
      isUniqueChain: false,
      isUniqueFlagpole: false,
      isUniqueChair: false,
      isUniquePipe: false,
      isUniqueBottle: false,
      isUniqueTeapot: true,
      isUniquePillow: false,
      metaKey: NINJA_TEAPOT_SHEET_ID,
      cols: NINJA_TEAPOT_COLS,
      rows: NINJA_TEAPOT_ROWS,
      totalFrames: NINJA_TEAPOT_TOTAL_FRAMES,
      hitFrame: NINJA_TEAPOT_HIT_FRAME,
      drawWidthRatio:
        (NINJA_TEAPOT_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W) *
        (NINJA_TEAPOT_BASE_CELL_H / NINJA_TEAPOT_CELL_H),
      skipProceduralOverlay: true,
      lungeVelocityX: 205,
    };
  }

  if (isNinja && params.equippedWeapon === WeaponType.Pillow && params.hasPillowSheetLoaded) {
    return {
      isUniqueAxe: false,
      isUniqueBat: false,
      isUniqueLeadPipe: false,
      isUniqueHammer: false,
      isUniqueChainsaw: false,
      isUniqueChain: false,
      isUniqueFlagpole: false,
      isUniqueChair: false,
      isUniquePipe: false,
      isUniqueBottle: false,
      isUniqueTeapot: false,
      isUniquePillow: true,
      metaKey: NINJA_PILLOW_SHEET_ID,
      cols: NINJA_PILLOW_COLS,
      rows: NINJA_PILLOW_ROWS,
      totalFrames: NINJA_PILLOW_TOTAL_FRAMES,
      hitFrame: NINJA_PILLOW_HIT_FRAME,
      drawWidthRatio:
        (NINJA_PILLOW_CELL_W / NINJA_MACHETE_BASE_WALK_CELL_W) *
        (NINJA_PILLOW_BASE_CELL_H / NINJA_PILLOW_CELL_H),
      skipProceduralOverlay: true,
      lungeVelocityX: 215,
    };
  }

  return {
    isUniqueAxe: false,
    isUniqueBat: false,
    isUniqueLeadPipe: false,
    isUniqueHammer: false,
    isUniqueChainsaw: false,
    isUniqueChain: false,
    isUniqueFlagpole: false,
    isUniqueChair: false,
    isUniquePipe: false,
    isUniqueBottle: false,
    isUniqueTeapot: false,
    isUniquePillow: false,
    metaKey: `${params.charPrefix}two_hand_attack`,
    cols: params.fallbackCols ?? 6,
    rows: params.fallbackRows ?? 1,
    totalFrames: params.fallbackTotalFrames ?? 6,
    hitFrame: params.defaultHitFrame ?? 3,
    drawWidthRatio: 1,
    skipProceduralOverlay: false,
    lungeVelocityX: 0,
  };
}

export function computeNinjaAxeCleaveVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 225;
  }
  return 0;
}

export function computeNinjaBatSwingVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 205;
  }
  return 0;
}

export function computeNinjaLeadPipeSlamVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 215;
  }
  return 0;
}

export function computeNinjaHammerSlamVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 205;
  }
  return 0;
}

export function computeNinjaChainsawSurgeVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 165;
  }
  return 0;
}

export function computeNinjaChainWhipVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 225;
  }
  return 0;
}

export function computeNinjaFlagpoleThrustVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 245;
  }
  return 0;
}

export function computeNinjaChairSlamVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 215;
  }
  return 0;
}

export function computeNinjaPipeSwingVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 215;
  }
  return 0;
}

export function computeNinjaBottleSmashVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 210;
  }
  return 0;
}

export function computeNinjaTeapotSplashVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 205;
  }
  return 0;
}

export function computeNinjaPillowSmashVelocity(
  frameIndex: number,
  facingRight: boolean
): number {
  const dir = facingRight ? 1 : -1;
  if (frameIndex === 1) {
    return dir * 215;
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
  guardBreak?: boolean;
  armorPierceRatio?: number;
  allowZeroDamage?: boolean;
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

export function getNinjaShockBatonCombatProfile(baseWeaponDamage: number = 14): NinjaMacheteCombatProfile {
  return {
    reachX: 88,
    reachY: 54,
    baseDamage: Math.round(baseWeaponDamage * 1.45),
    kbX: 245,
    kbY: -120,
    stunTicks: 36,
    hitStop: 6,
    screenShake: 15,
    causedKnockdown: false,
    prefix: '¡RELÁMPAGO SHINOBI! ',
    sparkColor: '#38bdf8',
  };
}

export function getNinjaWhipCombatProfile(baseWeaponDamage: number = 15): NinjaMacheteCombatProfile {
  return {
    reachX: 126,
    reachY: 54,
    baseDamage: Math.round(baseWeaponDamage * 1.35),
    kbX: 255,
    kbY: -95,
    stunTicks: 34,
    hitStop: 5,
    screenShake: 13,
    causedKnockdown: false,
    guardBreak: true,
    prefix: '¡LATIGAZO SHINOBI! ',
    sparkColor: '#fb923c',
  };
}

export function getNinjaCueStickCombatProfile(baseWeaponDamage: number = 14): NinjaMacheteCombatProfile {
  return {
    reachX: 108,
    reachY: 38,
    baseDamage: Math.round(baseWeaponDamage * 1.4),
    kbX: 280,
    kbY: -75,
    stunTicks: 26,
    hitStop: 5,
    screenShake: 12,
    causedKnockdown: false,
    armorPierceRatio: 0.25,
    prefix: '¡ESTOQUE SHINOBI! ',
    sparkColor: '#fb923c',
  };
}

export function getNinjaUnarmedHitProfile(frameIndex: number): NinjaMacheteCombatProfile {
  if (frameIndex <= 1) {
    return {
      reachX: 74,
      reachY: 44,
      baseDamage: 11,
      kbX: 155,
      kbY: -120,
      stunTicks: 20,
      hitStop: 3,
      screenShake: 7,
      causedKnockdown: false,
      guardBreak: true,
      prefix: '¡PATADA VOLADORA SHINOBI! ',
      sparkColor: '#fb923c',
    };
  }
  return {
    reachX: 84,
    reachY: 44,
    baseDamage: 17,
    kbX: 255,
    kbY: -210,
    stunTicks: 30,
    hitStop: 5,
    screenShake: 12,
    causedKnockdown: true,
    prefix: '¡PUÑO RELÁMPAGO SHINOBI! ',
    sparkColor: '#fff7ed',
  };
}

export function getNinjaAxeCombatProfile(baseWeaponDamage: number = 28): NinjaMacheteCombatProfile {
  return {
    reachX: 112,
    reachY: 74,
    baseDamage: Math.round(baseWeaponDamage * 1.25),
    kbX: 390,
    kbY: -190,
    stunTicks: 38,
    hitStop: 7,
    screenShake: 20,
    causedKnockdown: true,
    guardBreak: true,
    armorPierceRatio: 0.3,
    prefix: '¡HACHAZO ÍGNEO SHINOBI! ',
    sparkColor: '#fb923c',
  };
}

export function getNinjaBatCombatProfile(baseWeaponDamage: number = 25): NinjaMacheteCombatProfile {
  return {
    reachX: 98,
    reachY: 56,
    baseDamage: Math.round(baseWeaponDamage * 1.2),
    kbX: 460,
    kbY: -245,
    stunTicks: 34,
    hitStop: 6,
    screenShake: 17,
    causedKnockdown: true,
    guardBreak: true,
    prefix: '¡HOME RUN SHINOBI! ',
    sparkColor: '#fb923c',
  };
}

export function getNinjaLeadPipeCombatProfile(baseWeaponDamage: number = 28): NinjaMacheteCombatProfile {
  return {
    reachX: 98,
    reachY: 64,
    baseDamage: Math.round(baseWeaponDamage * 1.25),
    kbX: 350,
    kbY: -165,
    stunTicks: 34,
    hitStop: 6,
    screenShake: 18,
    causedKnockdown: true,
    guardBreak: true,
    armorPierceRatio: 0.25,
    prefix: '¡TUBO SÍSMICO SHINOBI! ',
    sparkColor: '#fb923c',
  };
}

export function getNinjaHammerCombatProfile(baseWeaponDamage: number = 40): NinjaMacheteCombatProfile {
  return {
    reachX: 106,
    reachY: 74,
    baseDamage: Math.round(baseWeaponDamage * 1.15),
    kbX: 400,
    kbY: -185,
    stunTicks: 45,
    hitStop: 8,
    screenShake: 22,
    causedKnockdown: true,
    guardBreak: true,
    armorPierceRatio: 0.25,
    prefix: '¡MARTILLAZO SÍSMICO SHINOBI! ',
    sparkColor: '#fb923c',
  };
}

export function getNinjaChainsawCombatProfile(baseWeaponDamage: number = 18): NinjaMacheteCombatProfile {
  return {
    reachX: 90,
    reachY: 54,
    baseDamage: Math.round(baseWeaponDamage * 1.2),
    kbX: 115,
    kbY: -45,
    stunTicks: 16,
    hitStop: 2,
    screenShake: 10,
    causedKnockdown: false,
    guardBreak: true,
    armorPierceRatio: 0.2,
    prefix: '¡SIERRA SHINOBI! ',
    sparkColor: '#fb923c',
  };
}

export function getNinjaChainCombatProfile(baseWeaponDamage: number = 16): NinjaMacheteCombatProfile {
  return {
    reachX: 118,
    reachY: 66,
    baseDamage: Math.round(baseWeaponDamage * 1.35),
    kbX: 330,
    kbY: -175,
    stunTicks: 32,
    hitStop: 6,
    screenShake: 16,
    causedKnockdown: true,
    guardBreak: true,
    armorPierceRatio: 0.25,
    prefix: '¡CADENAZO SHINOBI! ',
    sparkColor: '#fde047',
  };
}

export function getNinjaFlagpoleCombatProfile(baseWeaponDamage: number = 18): NinjaMacheteCombatProfile {
  return {
    reachX: 124,
    reachY: 54,
    baseDamage: Math.round(baseWeaponDamage * 1.35),
    kbX: 380,
    kbY: -155,
    stunTicks: 32,
    hitStop: 5,
    screenShake: 15,
    causedKnockdown: true,
    guardBreak: true,
    armorPierceRatio: 0.25,
    prefix: '¡ASTAZO SHINOBI! ',
    sparkColor: '#fb923c',
  };
}

export function getNinjaChairCombatProfile(baseWeaponDamage: number = 20): NinjaMacheteCombatProfile {
  return {
    reachX: 112,
    reachY: 76,
    baseDamage: Math.round(baseWeaponDamage * 1.3),
    kbX: 400,
    kbY: -195,
    stunTicks: 40,
    hitStop: 7,
    screenShake: 21,
    causedKnockdown: true,
    guardBreak: true,
    armorPierceRatio: 0.2,
    prefix: '¡SILLAZO SHINOBI! ',
    sparkColor: '#fb923c',
  };
}

export function getNinjaPipeCombatProfile(baseWeaponDamage: number = 22): NinjaMacheteCombatProfile {
  return {
    reachX: 96,
    reachY: 64,
    baseDamage: Math.round(baseWeaponDamage * 1.25),
    kbX: 340,
    kbY: -185,
    stunTicks: 30,
    hitStop: 5,
    screenShake: 15,
    causedKnockdown: true,
    guardBreak: true,
    prefix: '¡TUBAZO ÍGNEO SHINOBI! ',
    sparkColor: '#fb923c',
  };
}

export function getNinjaBottleCombatProfile(baseWeaponDamage: number = 18): NinjaMacheteCombatProfile {
  return {
    reachX: 90,
    reachY: 58,
    baseDamage: Math.round(baseWeaponDamage * 1.25),
    kbX: 290,
    kbY: -125,
    stunTicks: 28,
    hitStop: 5,
    screenShake: 16,
    causedKnockdown: false,
    guardBreak: true,
    prefix: '¡BOTELLAZO SHINOBI! ',
    sparkColor: '#4ade80',
  };
}

export function getNinjaTeapotCombatProfile(baseWeaponDamage: number = 15): NinjaMacheteCombatProfile {
  return {
    reachX: 98,
    reachY: 60,
    baseDamage: Math.round(baseWeaponDamage * 1.25),
    kbX: 260,
    kbY: -95,
    stunTicks: 28,
    hitStop: 5,
    screenShake: 14,
    causedKnockdown: false,
    guardBreak: true,
    prefix: '¡GRECA HIRVIENDO SHINOBI! ',
    sparkColor: '#fb923c',
  };
}

export function getNinjaPillowCombatProfile(): NinjaMacheteCombatProfile {
  return {
    reachX: 98,
    reachY: 62,
    baseDamage: 0,
    kbX: 540,
    kbY: -245,
    stunTicks: 34,
    hitStop: 4,
    screenShake: 14,
    causedKnockdown: true,
    guardBreak: true,
    allowZeroDamage: true,
    prefix: '¡ALMOHADAZO SHINOBI! ',
    sparkColor: '#f8fafc',
  };
}
