// =============================================================
// botSpritePack.ts — Registro y caché de spritesheets aislados
// para los 15 bots canónicos (F8.0).
//
// GARANTÍA DE AISLAMIENTO:
//   - Protagonistas (Ninja, Gymrat, Santaclo) → SIEMPRE retornan null aquí.
//   - Bots enemigos → SIEMPRE usan public/assets/sprites/bot/sheets/bot_<slug>_<anim>.png
//     y claves de frameMeta `bot_<slug>_<anim>`, jamás hojas de player/.
// =============================================================

import { BotFaction } from '../BotData';

export type BotSpriteSlug =
  | 'thug'
  | 'punk'
  | 'biker'
  | 'gangster'
  | 'police'
  | 'metrocop'
  | 'mutant'
  | 'zombie'
  | 'soldier'
  | 'agent'
  | 'assassin'
  | 'cowboy'
  | 'sniper'
  | 'berserker'
  | 'tank';

export type BotAnimKind = 'walk' | 'run' | 'jump' | 'roll' | 'melee' | 'sword';

export interface BotAnimSheetSpec {
  url: string;
  metaKey: string;
  cols: number;
  rows: number;
  totalFrames: number;
  cellW: number;
  cellH: number;
}

export interface BotSpritePackSpec {
  slug: BotSpriteSlug;
  idleUrl: string;
  walk: BotAnimSheetSpec;
  run: BotAnimSheetSpec;
  jump: BotAnimSheetSpec;
  roll: BotAnimSheetSpec;
  melee: BotAnimSheetSpec;
  sword: BotAnimSheetSpec;
}

export const CANONICAL_BOT_FACTION_TO_SLUG: Readonly<Record<string, BotSpriteSlug>> = {
  [BotFaction.Thug]: 'thug',
  [BotFaction.Punk]: 'punk',
  [BotFaction.Biker]: 'biker',
  [BotFaction.Gangster]: 'gangster',
  [BotFaction.Police]: 'police',
  [BotFaction.MetroCop]: 'metrocop',
  [BotFaction.Mutant]: 'mutant',
  [BotFaction.Zombie]: 'zombie',
  [BotFaction.Soldier]: 'soldier',
  [BotFaction.Agent]: 'agent',
  [BotFaction.Assassin]: 'assassin',
  [BotFaction.Cowboy]: 'cowboy',
  [BotFaction.Sniper]: 'sniper',
  [BotFaction.Boss_Berserker]: 'berserker',
  [BotFaction.Boss_Tank]: 'tank',
  // Alias normalizados en minúsculas / sin prefijo
  thug: 'thug',
  punk: 'punk',
  biker: 'biker',
  gangster: 'gangster',
  police: 'police',
  metrocop: 'metrocop',
  mutant: 'mutant',
  zombie: 'zombie',
  soldier: 'soldier',
  agent: 'agent',
  assassin: 'assassin',
  cowboy: 'cowboy',
  sniper: 'sniper',
  berserker: 'berserker',
  tank: 'tank',
};

const PROTAGONIST_FACTIONS = new Set<string>([
  BotFaction.Ninja,
  BotFaction.Gymrat,
  BotFaction.Santa,
  'ninja',
  'gymrat',
  'santa',
  'santaclo',
]);

/**
 * Resuelve el slug aislado del bot (thug..tank).
 * Retorna null para protagonistas (Ninja, Gymrat, Santaclo) garantizando aislamiento total.
 */
export function getBotSpriteSlug(faction: BotFaction | string | undefined): BotSpriteSlug | null {
  if (!faction || typeof faction !== 'string') return null;
  if (PROTAGONIST_FACTIONS.has(faction) || PROTAGONIST_FACTIONS.has(faction.toLowerCase())) {
    return null;
  }
  return (
    CANONICAL_BOT_FACTION_TO_SLUG[faction] ||
    CANONICAL_BOT_FACTION_TO_SLUG[faction.toLowerCase()] ||
    null
  );
}

function makeAnimSpec(
  slug: BotSpriteSlug,
  anim: BotAnimKind,
  cols: number,
  cellW: number,
  cellH: number
): BotAnimSheetSpec {
  const metaKey = `bot_${slug}_${anim}`;
  return {
    url: `/assets/sprites/bot/sheets/${metaKey}.png`,
    metaKey,
    cols,
    rows: 1,
    totalFrames: cols,
    cellW,
    cellH,
  };
}

export function getBotSpritePackSpec(faction: BotFaction | string | undefined): BotSpritePackSpec | null {
  const slug = getBotSpriteSlug(faction);
  if (!slug) return null;
  return {
    slug,
    idleUrl: `/assets/sprites/bot/${slug}.png`,
    walk: makeAnimSpec(slug, 'walk', 6, 120, 120),
    run: makeAnimSpec(slug, 'run', 6, 120, 120),
    jump: makeAnimSpec(slug, 'jump', 4, 120, 120),
    roll: makeAnimSpec(slug, 'roll', 4, 120, 120),
    melee: makeAnimSpec(slug, 'melee', 4, 140, 120),
    sword: makeAnimSpec(slug, 'sword', 4, 168, 120),
  };
}

// Caché perezoso de HTMLImageElement por clave `bot_<slug>_<anim>` (legado F8.0 — mantenido solo para compatibilidad de pruebas)
const botSheetImageCache: Record<string, HTMLImageElement> = {};

export function getBotSheetImage(slug: BotSpriteSlug | null, anim: BotAnimKind): HTMLImageElement | null {
  if (!slug || typeof Image === 'undefined') return null;
  const key = `bot_${slug}_${anim}`;
  const cached = botSheetImageCache[key];
  if (cached) return cached;
  const img = new Image();
  img.src = `/assets/sprites/bot/sheets/${key}.png`;
  botSheetImageCache[key] = img;
  return img;
}

export const ALL_CANONICAL_BOT_SLUGS: readonly BotSpriteSlug[] = [
  'thug',
  'punk',
  'biker',
  'gangster',
  'police',
  'metrocop',
  'mutant',
  'zombie',
  'soldier',
  'agent',
  'assassin',
  'cowboy',
  'sniper',
  'berserker',
  'tank',
];

/**
 * Retorna la ruta del atlas Rigby2D unificado (`bot_<slug>.png`, 85 frames, 12 animaciones)
 * para un bot canónico. Devuelve null para los 3 protagonistas (Ninja, Gymrat, Santaclo).
 */
export function getBotRigbyAtlasUrl(faction: BotFaction | string | undefined): string | null {
  const slug = getBotSpriteSlug(faction);
  if (!slug) return null;
  return `/assets/sprites/bot/rigby/bot_${slug}.png`;
}
