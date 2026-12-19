// =============================================================
// CampaignData.ts — MODO EXTREMO (Escalera 1v1 + Jefes por 7 Mundos)
// Progresión oficial en duelos secuenciales con Jefes Finales por mundo
// =============================================================

import { BotFaction, getBotArchetype } from './BotData';
import { WeaponType, getWeapon } from './WeaponData';

export type CampaignDifficulty = 'easy' | 'normal' | 'hard' | 'expert';

export interface CampaignEnemySpec {
  faction: BotFaction;
  difficulty: CampaignDifficulty;
  weapon?: WeaponType;
  hpMultiplier?: number;
}

export interface CampaignBossSpec {
  name: string;
  title: string;
  faction: BotFaction;
  hpMultiplier: number;
  damageMultiplier: number;
  difficulty: CampaignDifficulty;
  weapon?: WeaponType;
  grenades?: number;
  badgeColor: string;
  taunt: string;
}

export interface CampaignWorldDef {
  index: number; // 0..6
  worldNumber: number; // 1..7
  worldId: string; // ID exacto en WorldData.ts (BATTLE_WORLDS)
  name: string;
  subtitle: string;
  intensity: number; // 1..7 estrellas
  maxSimultaneous: number; // Tope simultáneo en pantalla (<= 3 para 60 FPS en móvil)
  stageEnemies: CampaignEnemySpec[];
  boss: CampaignBossSpec;
  baseClearScore: number;
}

export interface CampaignProgress {
  unlockedWorldIndex: number; // Índice más alto desbloqueado (0..6)
  completedWorldIds: string[];
  bestScore: number;
  currentStreak: number;
  bestStreak: number;
  worldBestScores: Record<string, number>;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export const CAMPAIGN_STORAGE_KEY = 'supern_campaign_progress_v1';
export const CAMPAIGN_MAX_SIMULTANEOUS_BOTS = 1;
export const CAMPAIGN_COOP_ENEMY_HP_MULT = 1.35;
export const CAMPAIGN_COOP_BOSS_HP_MULT = 1.55;
export const CAMPAIGN_COOP_ENEMY_MIN_ID = 3;

export function getCampaignEnemyMaxHealth(
  baseMaxHealth: number,
  specHpMultiplier: number = 1,
  isCoopCampaign: boolean = false
): number {
  const coopMult = isCoopCampaign ? CAMPAIGN_COOP_ENEMY_HP_MULT : 1;
  return Math.round(baseMaxHealth * specHpMultiplier * coopMult);
}

export function getCampaignBossMaxHealth(
  baseMaxHealth: number,
  bossHpMultiplier: number,
  isCoopCampaign: boolean = false
): number {
  const coopMult = isCoopCampaign ? CAMPAIGN_COOP_BOSS_HP_MULT : 1;
  return Math.round(baseMaxHealth * bossHpMultiplier * coopMult);
}

export function isCampaignEnemyBotId(botId: number, isCoopCampaign: boolean): boolean {
  return isCoopCampaign ? botId >= CAMPAIGN_COOP_ENEMY_MIN_ID : botId >= 2;
}

export function filterCampaignEnemyBots<T extends { id: number }>(
  bots: readonly T[],
  isCoopCampaign: boolean
): T[] {
  return bots.filter((b) => isCampaignEnemyBotId(b.id, isCoopCampaign));
}

export function isCampaignDefeated(
  p1Alive: boolean,
  p2Alive: boolean,
  isCoopCampaign: boolean
): boolean {
  return isCoopCampaign ? !p1Alive && !p2Alive : !p1Alive;
}

const DIFFICULTY_POWER_WEIGHT: Record<CampaignDifficulty, number> = {
  easy: 0.85,
  normal: 1.0,
  hard: 1.18,
  expert: 1.35,
};

function computeWeaponPowerBonus(weaponType?: WeaponType): number {
  if (!weaponType || weaponType === WeaponType.Fists) return 0;
  const weapon = getWeapon(weaponType);
  if (weapon.category === 'Firearm') return 18;
  const isEliteMelee =
    Boolean(weapon.bleedDamagePerSec) ||
    Boolean(weapon.guardBreak) ||
    Boolean(weapon.aoeRadius) ||
    weapon.damage >= 30;
  return isEliteMelee ? 16 : 8;
}

/**
 * Calcula un índice objetivo de poder de combate para verificar que cada mundo
 * ordena sus duelos 1v1 estrictamente del rival más débil al más fuerte hasta el Jefe
 * y que los 7 jefes finales escalan de forma estrictamente ascendente.
 */
export function computeCampaignEnemyPower(enemy: CampaignEnemySpec): number {
  const arch = getBotArchetype(enemy.faction);
  const effectiveHp = arch.maxHealth * (enemy.hpMultiplier ?? 1);
  const weapon = enemy.weapon ? getWeapon(enemy.weapon) : undefined;
  const isMeleeLoadout = !weapon || weapon.category === 'Melee';
  const offenseModifier = isMeleeLoadout
    ? arch.damageDealtModifier * (0.45 + arch.meleeForceModifier * 0.55)
    : arch.damageDealtModifier;
  const mobilityFactor = 0.45 + arch.speedModifier * 0.55;
  const combatFactor = (offenseModifier * mobilityFactor) / Math.max(0.4, arch.damageTakenModifier);
  return effectiveHp * combatFactor * DIFFICULTY_POWER_WEIGHT[enemy.difficulty] + computeWeaponPowerBonus(enemy.weapon);
}

export function computeCampaignBossPower(boss: CampaignBossSpec): number {
  const arch = getBotArchetype(boss.faction);
  const effectiveHp = arch.maxHealth * boss.hpMultiplier;
  const weapon = boss.weapon ? getWeapon(boss.weapon) : undefined;
  const isMeleeLoadout = !weapon || weapon.category === 'Melee';
  const offenseModifier = isMeleeLoadout
    ? arch.damageDealtModifier * (0.45 + arch.meleeForceModifier * 0.55)
    : arch.damageDealtModifier;
  const mobilityFactor = 0.45 + arch.speedModifier * 0.55;
  const combatFactor =
    (offenseModifier * boss.damageMultiplier * mobilityFactor) / Math.max(0.4, arch.damageTakenModifier);
  const grenadeBonus = (boss.grenades ?? 0) * 6;
  return (
    effectiveHp * combatFactor * DIFFICULTY_POWER_WEIGHT[boss.difficulty] +
    computeWeaponPowerBonus(boss.weapon) +
    grenadeBonus
  );
}

export const CAMPAIGN_WORLDS: readonly CampaignWorldDef[] = [
  {
    index: 0,
    worldNumber: 1,
    worldId: 'classic',
    name: 'Arena Clásica',
    subtitle: 'Almacén industrial · Iniciación',
    intensity: 1,
    maxSimultaneous: 1,
    stageEnemies: [
      { faction: BotFaction.Thug, difficulty: 'easy', weapon: WeaponType.Fists, hpMultiplier: 1.0 },
    ],
    boss: {
      name: 'EL CAPO CALLEJERO',
      title: 'JEFE DEL ALMACÉN',
      faction: BotFaction.Biker,
      hpMultiplier: 1.35,
      damageMultiplier: 1.05,
      difficulty: 'normal',
      weapon: WeaponType.Pistol,
      grenades: 0,
      badgeColor: '#dc2626',
      taunt: '¡ESTE ALMACÉN TIENE DUEÑO!',
    },
    baseClearScore: 500,
  },
  {
    index: 1,
    worldNumber: 2,
    worldId: 'puerto',
    name: 'Puerto Maldito',
    subtitle: 'Muelles nocturnos · Contrabando',
    intensity: 2,
    maxSimultaneous: 1,
    stageEnemies: [
      { faction: BotFaction.Punk, difficulty: 'easy', weapon: WeaponType.Bat, hpMultiplier: 1.0 },
      { faction: BotFaction.Gangster, difficulty: 'normal', weapon: WeaponType.Pistol, hpMultiplier: 1.05 },
    ],
    boss: {
      name: 'SARGENTO DEL MUELLE',
      title: 'COMANDANTE PORTUARIO',
      faction: BotFaction.Police,
      hpMultiplier: 1.45,
      damageMultiplier: 1.1,
      difficulty: 'normal',
      weapon: WeaponType.Revolver,
      grenades: 1,
      badgeColor: '#dc2626',
      taunt: '¡NADIE SALE VIVO DEL MUELLE!',
    },
    baseClearScore: 900,
  },
  {
    index: 2,
    worldNumber: 3,
    worldId: 'fundicion',
    name: 'Fundición Roja',
    subtitle: 'Acería ardiente · Prensa hidráulica',
    intensity: 3,
    maxSimultaneous: 1,
    stageEnemies: [
      { faction: BotFaction.MetroCop, difficulty: 'normal', weapon: WeaponType.SMG, hpMultiplier: 1.0 },
      { faction: BotFaction.Soldier, difficulty: 'normal', weapon: WeaponType.Carbine, hpMultiplier: 1.08 },
    ],
    boss: {
      name: 'PISTOLERO DE LA FORJA',
      title: 'TIRADOR IMPLACABLE',
      faction: BotFaction.Cowboy,
      hpMultiplier: 1.55,
      damageMultiplier: 1.12,
      difficulty: 'hard',
      weapon: WeaponType.Magnum,
      grenades: 1,
      badgeColor: '#dc2626',
      taunt: '¡AQUÍ MANDA EL PLOMO!',
    },
    baseClearScore: 1400,
  },
  {
    index: 3,
    worldNumber: 4,
    worldId: 'cyberpunk',
    name: 'Metro Neón',
    subtitle: 'Andén subterráneo · Comando táctico',
    intensity: 4,
    maxSimultaneous: 1,
    stageEnemies: [
      { faction: BotFaction.Sniper, difficulty: 'normal', weapon: WeaponType.Carbine, hpMultiplier: 1.0 },
      { faction: BotFaction.Agent, difficulty: 'hard', weapon: WeaponType.SilencedPistol, hpMultiplier: 1.08 },
    ],
    boss: {
      name: 'SOMBRA DEL ANDÉN',
      title: 'ESPECTRO LETAL',
      faction: BotFaction.Assassin,
      hpMultiplier: 1.65,
      damageMultiplier: 1.18,
      difficulty: 'hard',
      weapon: WeaponType.Katana,
      grenades: 1,
      badgeColor: '#dc2626',
      taunt: '¡NO VERÁS EL CORTE VENIR!',
    },
    baseClearScore: 2000,
  },
  {
    index: 4,
    worldNumber: 5,
    worldId: 'toxico',
    name: 'Laboratorio Tóxico',
    subtitle: 'Zona de cuarentena · Escalera mutante',
    intensity: 5,
    maxSimultaneous: 1,
    stageEnemies: [
      { faction: BotFaction.Zombie, difficulty: 'normal', weapon: WeaponType.Fists, hpMultiplier: 1.0 },
      { faction: BotFaction.Zombie, difficulty: 'hard', weapon: WeaponType.Pipe, hpMultiplier: 1.12 },
      { faction: BotFaction.Soldier, difficulty: 'hard', weapon: WeaponType.Rifle, hpMultiplier: 1.08 },
    ],
    boss: {
      name: 'SUJETO ZERO',
      title: 'EXPERIMENTO ALFA',
      faction: BotFaction.Mutant,
      hpMultiplier: 1.75,
      damageMultiplier: 1.22,
      difficulty: 'hard',
      weapon: WeaponType.Hammer,
      grenades: 1,
      badgeColor: '#dc2626',
      taunt: '¡CONTENCIÓN ROTA!',
    },
    baseClearScore: 2800,
  },
  {
    index: 5,
    worldNumber: 6,
    worldId: 'foso',
    name: 'Foso "БОЙ!"',
    subtitle: 'Coliseo clandestino · Élite armada',
    intensity: 6,
    maxSimultaneous: 1,
    stageEnemies: [
      { faction: BotFaction.Agent, difficulty: 'hard', weapon: WeaponType.MP50, hpMultiplier: 1.08 },
      { faction: BotFaction.Cowboy, difficulty: 'hard', weapon: WeaponType.Magnum, hpMultiplier: 1.12 },
      { faction: BotFaction.Assassin, difficulty: 'expert', weapon: WeaponType.Katana, hpMultiplier: 1.15 },
    ],
    boss: {
      name: 'CAMPEÓN DEL FOSO',
      title: 'FURIA DEL COLISEO',
      faction: BotFaction.Boss_Berserker,
      hpMultiplier: 1.9,
      damageMultiplier: 1.28,
      difficulty: 'expert',
      weapon: WeaponType.Axe,
      grenades: 1,
      badgeColor: '#dc2626',
      taunt: '¡SOLO UNO SOBREVIVE EN EL FOSO!',
    },
    baseClearScore: 3700,
  },
  {
    index: 6,
    worldNumber: 7,
    worldId: 'azotea',
    name: 'Azotea Hotel',
    subtitle: 'Clímax final · Gauntlet supremo',
    intensity: 7,
    maxSimultaneous: 1,
    stageEnemies: [
      { faction: BotFaction.Sniper, difficulty: 'hard', weapon: WeaponType.Sniper, hpMultiplier: 1.05 },
      { faction: BotFaction.Soldier, difficulty: 'hard', weapon: WeaponType.Assault, hpMultiplier: 1.08 },
      { faction: BotFaction.Assassin, difficulty: 'expert', weapon: WeaponType.Katana, hpMultiplier: 1.15 },
      { faction: BotFaction.Mutant, difficulty: 'expert', weapon: WeaponType.Shotgun, hpMultiplier: 1.1 },
    ],
    boss: {
      name: 'TITÁN BLINDADO',
      title: 'JEFE FINAL SUPREMO',
      faction: BotFaction.Boss_Tank,
      hpMultiplier: 2.3,
      damageMultiplier: 1.38,
      difficulty: 'expert',
      weapon: WeaponType.M60,
      grenades: 2,
      badgeColor: '#dc2626',
      taunt: '¡PROTOCOLO DE EXTERMINIO ACTIVADO!',
    },
    baseClearScore: 5500,
  },
] as const;

export function createDefaultCampaignProgress(): CampaignProgress {
  return {
    unlockedWorldIndex: 0,
    completedWorldIds: [],
    bestScore: 0,
    currentStreak: 0,
    bestStreak: 0,
    worldBestScores: {},
  };
}

function resolveStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function sanitizeCampaignProgress(raw: unknown): CampaignProgress {
  const def = createDefaultCampaignProgress();
  if (!raw || typeof raw !== 'object') return def;

  const obj = raw as Partial<CampaignProgress>;
  const validWorldIds = new Set(CAMPAIGN_WORLDS.map((w) => w.worldId));

  const completedSet = new Set<string>();
  if (Array.isArray(obj.completedWorldIds)) {
    for (const id of obj.completedWorldIds) {
      if (typeof id === 'string' && validWorldIds.has(id)) {
        completedSet.add(id);
      }
    }
  }

  // Asegurar coherencia entre mundos completados y el índice desbloqueado
  let highestCompletedIdx = -1;
  for (const w of CAMPAIGN_WORLDS) {
    if (completedSet.has(w.worldId)) {
      highestCompletedIdx = Math.max(highestCompletedIdx, w.index);
    }
  }

  const rawUnlocked =
    typeof obj.unlockedWorldIndex === 'number' && Number.isFinite(obj.unlockedWorldIndex)
      ? Math.floor(obj.unlockedWorldIndex)
      : 0;
  const maxIndex = CAMPAIGN_WORLDS.length - 1;
  const unlockedWorldIndex = Math.max(
    0,
    Math.min(maxIndex, Math.max(rawUnlocked, Math.min(maxIndex, highestCompletedIdx + 1)))
  );

  const worldBestScores: Record<string, number> = {};
  if (obj.worldBestScores && typeof obj.worldBestScores === 'object') {
    for (const [k, v] of Object.entries(obj.worldBestScores)) {
      if (validWorldIds.has(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        worldBestScores[k] = Math.floor(v);
      }
    }
  }

  const bestScore =
    typeof obj.bestScore === 'number' && Number.isFinite(obj.bestScore) && obj.bestScore >= 0
      ? Math.floor(obj.bestScore)
      : 0;
  const currentStreak =
    typeof obj.currentStreak === 'number' && Number.isFinite(obj.currentStreak) && obj.currentStreak >= 0
      ? Math.floor(obj.currentStreak)
      : 0;
  const bestStreak =
    typeof obj.bestStreak === 'number' && Number.isFinite(obj.bestStreak) && obj.bestStreak >= 0
      ? Math.max(currentStreak, Math.floor(obj.bestStreak))
      : currentStreak;

  return {
    unlockedWorldIndex,
    completedWorldIds: Array.from(completedSet),
    bestScore,
    currentStreak,
    bestStreak,
    worldBestScores,
  };
}

export function loadCampaignProgress(storage?: StorageLike | null): CampaignProgress {
  const store = resolveStorage(storage);
  if (!store) return createDefaultCampaignProgress();
  try {
    const raw = store.getItem(CAMPAIGN_STORAGE_KEY);
    if (!raw) return createDefaultCampaignProgress();
    return sanitizeCampaignProgress(JSON.parse(raw));
  } catch {
    return createDefaultCampaignProgress();
  }
}

export function saveCampaignProgress(progress: CampaignProgress, storage?: StorageLike | null): CampaignProgress {
  const clean = sanitizeCampaignProgress(progress);
  const store = resolveStorage(storage);
  if (store) {
    try {
      store.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignorar errores de cuota/modo privado
    }
  }
  return clean;
}

export function recordCampaignWorldClear(
  worldIndex: number,
  runScore: number,
  storage?: StorageLike | null
): CampaignProgress {
  const current = loadCampaignProgress(storage);
  const world = getCampaignWorldByIndex(worldIndex);
  const score = Math.max(0, Math.floor(Number.isFinite(runScore) ? runScore : 0));

  const completedSet = new Set(current.completedWorldIds);
  completedSet.add(world.worldId);

  const nextUnlocked = Math.min(CAMPAIGN_WORLDS.length - 1, Math.max(current.unlockedWorldIndex, world.index + 1));
  const nextStreak = current.currentStreak + 1;
  const nextBestStreak = Math.max(current.bestStreak, nextStreak);

  const worldBestScores = {
    ...current.worldBestScores,
    [world.worldId]: Math.max(current.worldBestScores[world.worldId] ?? 0, score),
  };

  const totalCampaignScore = Object.values(worldBestScores).reduce((acc, v) => acc + v, 0);
  const bestScore = Math.max(current.bestScore, totalCampaignScore, score);

  return saveCampaignProgress(
    {
      unlockedWorldIndex: nextUnlocked,
      completedWorldIds: Array.from(completedSet),
      bestScore,
      currentStreak: nextStreak,
      bestStreak: nextBestStreak,
      worldBestScores,
    },
    storage
  );
}

export const recordCampaignVictory = recordCampaignWorldClear;

export function recordCampaignDefeat(storage?: StorageLike | null): CampaignProgress {
  const current = loadCampaignProgress(storage);
  return saveCampaignProgress(
    {
      ...current,
      currentStreak: 0,
    },
    storage
  );
}

export function resetCampaignProgress(storage?: StorageLike | null): CampaignProgress {
  const def = createDefaultCampaignProgress();
  const store = resolveStorage(storage);
  if (store) {
    try {
      if (store.removeItem) {
        store.removeItem(CAMPAIGN_STORAGE_KEY);
      } else {
        store.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(def));
      }
    } catch {
      // Ignorar errores de almacenamiento
    }
  }
  return def;
}

export function getCampaignWorldByIndex(index: number): CampaignWorldDef {
  const clamped = Math.max(0, Math.min(CAMPAIGN_WORLDS.length - 1, Math.floor(index)));
  return CAMPAIGN_WORLDS[clamped];
}

export function getCampaignWorldById(worldId: string): CampaignWorldDef | undefined {
  return CAMPAIGN_WORLDS.find((w) => w.worldId === worldId);
}

export function isWorldUnlocked(progress: CampaignProgress, worldIndex: number): boolean {
  if (worldIndex < 0 || worldIndex >= CAMPAIGN_WORLDS.length) return false;
  return worldIndex <= progress.unlockedWorldIndex;
}

export function isWorldCompleted(progress: CampaignProgress, worldId: string): boolean {
  return progress.completedWorldIds.includes(worldId);
}

export function isCampaignCompleted(progress: CampaignProgress): boolean {
  return CAMPAIGN_WORLDS.every((w) => progress.completedWorldIds.includes(w.worldId));
}
