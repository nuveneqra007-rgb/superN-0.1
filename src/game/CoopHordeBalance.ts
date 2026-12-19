// =============================================================
// CoopHordeBalance.ts — Reglas puras de balanceo para Modo Horda (Co-op Waves)
// =============================================================

import { BotFaction } from './BotData';
import {
  WeaponType,
  getWeapon,
  isOneHandWeapon,
  isPistolWeapon,
  isRifleWeapon,
  isTwoHandWeapon,
} from './WeaponData';

export type CoopBotDifficulty = 'normal' | 'hard' | 'expert';
export type CoopWeaponStance =
  | 'desarmado'
  | 'pistola'
  | 'rifle'
  | 'arma_una_mano'
  | 'arma_dos_manos';

export const COOP_INTERMISSION_TICKS = 300; // 5 segundos a 60 Hz
export const COOP_REINFORCEMENT_COOLDOWN_TICKS = 75; // 1.25 segundos a 60 Hz
export const COOP_WAVE_START_INVULN_TICKS = 90; // 1.5 segundos a 60 Hz
export const COOP_HEAL_FRACTION = 0.35; // +35% maxHealth
export const COOP_DAMAGE_BUFF_PER_WAVE = 0.05; // +5% daño por oleada superada
export const COOP_DAMAGE_BUFF_CAP = 0.25; // tope +25%
export const COOP_SPEED_BUFF_PER_WAVE = 0.03; // +3% velocidad por oleada superada
export const COOP_SPEED_BUFF_CAP = 0.15; // tope +15%
export const COOP_MEDKITS_PER_SUPPLY_DROP = 2;

export const COOP_REGULAR_FACTIONS: readonly BotFaction[] = [
  BotFaction.Thug,
  BotFaction.Punk,
  BotFaction.Police,
  BotFaction.Gangster,
  BotFaction.MetroCop,
  BotFaction.Soldier,
  BotFaction.Biker,
  BotFaction.Mutant,
  BotFaction.Assassin,
  BotFaction.Sniper,
];

export const COOP_BOSS_FACTIONS: readonly BotFaction[] = [
  BotFaction.Boss_Berserker,
  BotFaction.Boss_Tank,
];

export function isCoopBossFaction(faction: BotFaction): boolean {
  return faction === BotFaction.Boss_Berserker || faction === BotFaction.Boss_Tank;
}

export function getCoopWaveBotCount(wave: number): number {
  const w = Math.max(1, Math.floor(wave));
  if (w === 1) return 3;
  if (w === 2) return 4;
  if (w === 3) return 5;
  return Math.min(8, 3 + w);
}

export function getCoopMaxSimultaneous(wave: number): number {
  const w = Math.max(1, Math.floor(wave));
  if (w <= 3) return 3;
  if (w <= 5) return 4;
  return 5;
}

export function getCoopWaveDifficulty(wave: number): CoopBotDifficulty {
  const w = Math.max(1, Math.floor(wave));
  if (w <= 2) return 'normal';
  if (w <= 4) return 'hard';
  return 'expert';
}

export interface CoopWaveStatMultipliers {
  hpMultiplier: number;
  dmgMultiplier: number;
  speedScale: number;
}

export function getCoopWaveStatMultipliers(wave: number): CoopWaveStatMultipliers {
  const w = Math.max(1, Math.floor(wave));
  return {
    hpMultiplier: Number((1.0 + (w - 1) * 0.1).toFixed(4)),
    dmgMultiplier: Number((1.0 + (w - 1) * 0.06).toFixed(4)),
    speedScale: Number((1.0 + Math.min(0.12, (w - 1) * 0.025)).toFixed(4)),
  };
}

export interface CoopWaveBotSpec {
  faction: BotFaction;
  isBoss: boolean;
  weapon: WeaponType;
  ammo: number;
  stance: CoopWeaponStance;
  fragGrenades: number;
}

export function resolveCoopWeaponStance(weapon: WeaponType): CoopWeaponStance {
  if (weapon === WeaponType.Fists) return 'desarmado';
  if (isRifleWeapon(weapon)) return 'rifle';
  if (isPistolWeapon(weapon)) return 'pistola';
  if (isTwoHandWeapon(weapon)) return 'arma_dos_manos';
  if (isOneHandWeapon(weapon)) return 'arma_una_mano';
  return 'desarmado';
}

export function getCoopWaveBotSpec(
  wave: number,
  idx: number,
  totalCount: number
): CoopWaveBotSpec {
  const w = Math.max(1, Math.floor(wave));
  const isBoss = w >= 4 && idx === totalCount - 1;
  const faction = isBoss
    ? COOP_BOSS_FACTIONS[(w - 4) % COOP_BOSS_FACTIONS.length]
    : COOP_REGULAR_FACTIONS[(idx + (w - 1) * 2) % COOP_REGULAR_FACTIONS.length];

  let weapon: WeaponType;
  if (w === 1) {
    // Oleada 1: puños y máximo 1 pistola
    weapon = idx === 0 ? WeaponType.Pistol : WeaponType.Fists;
  } else if (w === 2) {
    // Oleada 2: cuerpo a cuerpo (bate/cuchillo) y pistolas/revólveres
    const wave2Weapons = [
      WeaponType.Bat,
      WeaponType.Pistol,
      WeaponType.Knife,
      WeaponType.Revolver,
    ];
    weapon = wave2Weapons[idx % wave2Weapons.length];
  } else if (w === 3) {
    // Oleada 3: máximo 2 bots con Carbine/Shotgun; resto cuerpo a cuerpo o pistola
    if (idx === 0) {
      weapon = WeaponType.Carbine;
    } else if (idx === 1) {
      weapon = WeaponType.Shotgun;
    } else {
      const wave3Fallback = [
        WeaponType.Bat,
        WeaponType.Pistol,
        WeaponType.Knife,
        WeaponType.Revolver,
      ];
      weapon = wave3Fallback[(idx - 2) % wave3Fallback.length];
    }
  } else {
    // Oleada 4+: armas altas graduales
    const highWeapons = [
      WeaponType.Carbine,
      WeaponType.Shotgun,
      WeaponType.Katana,
      WeaponType.Rifle,
      WeaponType.Assault,
    ];
    weapon = highWeapons[idx % highWeapons.length];
  }

  const wData = getWeapon(weapon);
  let ammo = 0;
  if (w === 1 && weapon === WeaponType.Pistol) {
    ammo = 8;
  } else if (wData && wData.magSize > 0) {
    ammo = wData.magSize;
  }

  let fragGrenades = 0;
  if (w === 4) {
    fragGrenades = idx === 0 ? 1 : 0;
  } else if (w >= 5) {
    fragGrenades = idx === 0 || idx === 2 ? 1 : 0;
  }

  return {
    faction,
    isBoss,
    weapon,
    ammo,
    stance: resolveCoopWeaponStance(weapon),
    fragGrenades,
  };
}

export function splitCoopWaveDeployment<T>(
  allWaveBots: T[],
  wave: number
): { active: T[]; queue: T[]; maxActive: number } {
  const maxActive = getCoopMaxSimultaneous(wave);
  return {
    active: allWaveBots.slice(0, maxActive),
    queue: allWaveBots.slice(maxActive),
    maxActive,
  };
}

export function isCoopWaveCompleted(
  deployedEnemyCount: number,
  aliveEnemyCount: number,
  queuedCount: number
): boolean {
  return deployedEnemyCount > 0 && aliveEnemyCount === 0 && queuedCount === 0;
}

export function getCoopGlobalShotStaggerTicks(slot: number): number {
  return 18 + (Math.abs(Math.floor(slot)) % 4) * 2; // 18, 20, 22 o 24 ticks
}

export function getCoopSlotCooldownOffset(slot: number): number {
  return (Math.abs(Math.floor(slot)) % 3) * 6; // 0, 6 o 12 ticks
}

export interface CoopProtagonistBuffResult {
  damageBonus: number;
  speedBonus: number;
  damageDealtModifier: number;
  speedModifier: number;
}

export function computeCoopProtagonistBuffs(
  baseDamageModifier: number,
  baseSpeedModifier: number,
  wavesCleared: number
): CoopProtagonistBuffResult {
  const cleared = Math.max(0, Math.floor(wavesCleared));
  const damageBonus = Math.min(COOP_DAMAGE_BUFF_CAP, cleared * COOP_DAMAGE_BUFF_PER_WAVE);
  const speedBonus = Math.min(COOP_SPEED_BUFF_CAP, cleared * COOP_SPEED_BUFF_PER_WAVE);
  return {
    damageBonus: Number(damageBonus.toFixed(4)),
    speedBonus: Number(speedBonus.toFixed(4)),
    damageDealtModifier: Number((baseDamageModifier * (1 + damageBonus)).toFixed(4)),
    speedModifier: Number((baseSpeedModifier * (1 + speedBonus)).toFixed(4)),
  };
}

export function computeCoopWaveHealHealth(currentHealth: number, maxHealth: number): number {
  const safeMax = Math.max(1, maxHealth);
  return Math.min(safeMax, Math.round(currentHealth + safeMax * COOP_HEAL_FRACTION));
}
