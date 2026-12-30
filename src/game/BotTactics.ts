// =============================================================
// BotTactics.ts — Percepción espacial, perfiles de los 15 arquetipos,
// línea de visión, navegación vertical y puntería en 2 ejes
// =============================================================

import { BotFaction } from './BotData';
import { PhysicsRect } from './PhysicsStep';
import { PlayerState } from './PlayerState';
import { WeaponDatabase, WeaponType, getWeapon, getWeaponBallisticType } from './WeaponData';

export type BotMeleeStyle =
  | 'street_dirty'
  | 'slide_punk'
  | 'charge_brawler'
  | 'quickdraw_duelist'
  | 'counter_guard'
  | 'riot_breach'
  | 'martial_counter'
  | 'flank_assassin'
  | 'kite_evade'
  | 'tactical_cqc'
  | 'relentless_swarm'
  | 'colossus_smash'
  | 'berserk_frenzy'
  | 'juggernaut_smash';

export interface BotTacticalProfile {
  faction: BotFaction;
  styleLabel: string;
  meleeStyle: BotMeleeStyle;
  signatureFirearms: WeaponType[];
  signatureMelees: WeaponType[];
  forbidsFirearms?: boolean;
  preferredMinDist: number;
  preferredMaxDist: number;
  meleeAffinity: number; // 0..1
  firearmAffinity: number; // 0..1
  burstShots: number;
  burstPauseTicks: number;
  coverTendency: number; // 0..1
  flankJumpTendency: number; // 0..1
  highGroundPreference: boolean;
  slideTendency: number; // 0..1
  grenadeTendency: number; // 0..1
  dodgeMultiplier: number; // multiplicador sobre dodgeChance base
  leadMultiplier: number; // predicción de movimiento del objetivo
  fleeThresholdRatio: number; // ratio de vida para huir (0 = nunca huye)
}

export const BOT_TACTICAL_PROFILES: Record<BotFaction, BotTacticalProfile> = {
  [BotFaction.Thug]: {
    faction: BotFaction.Thug,
    styleLabel: 'Oportunista',
    meleeStyle: 'street_dirty',
    signatureFirearms: [WeaponType.Pistol, WeaponType.SawedOff, WeaponType.MachinePistol],
    signatureMelees: [WeaponType.Bat, WeaponType.Bottle, WeaponType.LeadPipe, WeaponType.Chair],
    preferredMinDist: 30,
    preferredMaxDist: 260,
    meleeAffinity: 0.72,
    firearmAffinity: 0.65,
    burstShots: 2,
    burstPauseTicks: 24,
    coverTendency: 0.25,
    flankJumpTendency: 0.35,
    highGroundPreference: false,
    slideTendency: 0.25,
    grenadeTendency: 0.3,
    dodgeMultiplier: 0.85,
    leadMultiplier: 0.4,
    fleeThresholdRatio: 0.28,
  },
  [BotFaction.Punk]: {
    faction: BotFaction.Punk,
    styleLabel: 'Pendenciero',
    meleeStyle: 'slide_punk',
    signatureFirearms: [WeaponType.Uzi, WeaponType.SawedOff, WeaponType.Molotov],
    signatureMelees: [WeaponType.Chain, WeaponType.Knife, WeaponType.Pipe, WeaponType.Bottle],
    preferredMinDist: 22,
    preferredMaxDist: 210,
    meleeAffinity: 0.9,
    firearmAffinity: 0.5,
    burstShots: 3,
    burstPauseTicks: 18,
    coverTendency: 0.1,
    flankJumpTendency: 0.55,
    highGroundPreference: false,
    slideTendency: 0.65,
    grenadeTendency: 0.4,
    dodgeMultiplier: 0.95,
    leadMultiplier: 0.35,
    fleeThresholdRatio: 0.12,
  },
  [BotFaction.Biker]: {
    faction: BotFaction.Biker,
    styleLabel: 'Brawler Vampiro',
    meleeStyle: 'charge_brawler',
    signatureFirearms: [WeaponType.SawedOff, WeaponType.Shotgun, WeaponType.Pistol45, WeaponType.Molotov],
    signatureMelees: [WeaponType.Chain, WeaponType.Bat, WeaponType.Axe, WeaponType.Hammer],
    preferredMinDist: 20,
    preferredMaxDist: 220,
    meleeAffinity: 0.88,
    firearmAffinity: 0.55,
    burstShots: 3,
    burstPauseTicks: 20,
    coverTendency: 0.15,
    flankJumpTendency: 0.45,
    highGroundPreference: false,
    slideTendency: 0.5,
    grenadeTendency: 0.35,
    dodgeMultiplier: 0.9,
    leadMultiplier: 0.45,
    fleeThresholdRatio: 0.08,
  },
  [BotFaction.Gangster]: {
    faction: BotFaction.Gangster,
    styleLabel: 'Ráfaga Móvil',
    meleeStyle: 'quickdraw_duelist',
    signatureFirearms: [WeaponType.TommyGun, WeaponType.Pistol45, WeaponType.Revolver],
    signatureMelees: [WeaponType.Bat, WeaponType.Knife, WeaponType.CueStick],
    preferredMinDist: 140,
    preferredMaxDist: 360,
    meleeAffinity: 0.35,
    firearmAffinity: 0.95,
    burstShots: 4,
    burstPauseTicks: 18,
    coverTendency: 0.4,
    flankJumpTendency: 0.5,
    highGroundPreference: false,
    slideTendency: 0.35,
    grenadeTendency: 0.55,
    dodgeMultiplier: 1.0,
    leadMultiplier: 0.65,
    fleeThresholdRatio: 0.2,
  },
  [BotFaction.Police]: {
    faction: BotFaction.Police,
    styleLabel: 'Táctico Reglamentario',
    meleeStyle: 'counter_guard',
    signatureFirearms: [WeaponType.Pistol, WeaponType.Shotgun, WeaponType.SMG],
    signatureMelees: [WeaponType.Baton, WeaponType.ShockBaton],
    preferredMinDist: 165,
    preferredMaxDist: 390,
    meleeAffinity: 0.3,
    firearmAffinity: 0.95,
    burstShots: 2,
    burstPauseTicks: 22,
    coverTendency: 0.72,
    flankJumpTendency: 0.35,
    highGroundPreference: false,
    slideTendency: 0.2,
    grenadeTendency: 0.35,
    dodgeMultiplier: 1.05,
    leadMultiplier: 0.72,
    fleeThresholdRatio: 0.18,
  },
  [BotFaction.MetroCop]: {
    faction: BotFaction.MetroCop,
    styleLabel: 'Asalto Antidisturbios',
    meleeStyle: 'riot_breach',
    signatureFirearms: [WeaponType.Shotgun, WeaponType.MP50, WeaponType.SMG],
    signatureMelees: [WeaponType.ShockBaton, WeaponType.Baton],
    preferredMinDist: 85,
    preferredMaxDist: 235,
    meleeAffinity: 0.45,
    firearmAffinity: 0.95,
    burstShots: 2,
    burstPauseTicks: 26,
    coverTendency: 0.65,
    flankJumpTendency: 0.4,
    highGroundPreference: false,
    slideTendency: 0.45,
    grenadeTendency: 0.45,
    dodgeMultiplier: 1.0,
    leadMultiplier: 0.65,
    fleeThresholdRatio: 0.12,
  },
  [BotFaction.Mutant]: {
    faction: BotFaction.Mutant,
    styleLabel: 'Coloso Imparable',
    meleeStyle: 'colossus_smash',
    signatureFirearms: [WeaponType.GLauncher, WeaponType.DarkShotgun],
    signatureMelees: [WeaponType.Hammer, WeaponType.Axe, WeaponType.LeadPipe, WeaponType.Fists],
    preferredMinDist: 18,
    preferredMaxDist: 140,
    meleeAffinity: 0.96,
    firearmAffinity: 0.25,
    burstShots: 2,
    burstPauseTicks: 28,
    coverTendency: 0.0,
    flankJumpTendency: 0.5,
    highGroundPreference: false,
    slideTendency: 0.3,
    grenadeTendency: 0.1,
    dodgeMultiplier: 0.4,
    leadMultiplier: 0.2,
    fleeThresholdRatio: 0.0,
  },
  [BotFaction.Zombie]: {
    faction: BotFaction.Zombie,
    styleLabel: 'Acechador Infecto',
    meleeStyle: 'relentless_swarm',
    signatureFirearms: [],
    signatureMelees: [WeaponType.Fists, WeaponType.Bottle, WeaponType.LeadPipe],
    forbidsFirearms: true,
    preferredMinDist: 14,
    preferredMaxDist: 65,
    meleeAffinity: 1.0,
    firearmAffinity: 0.0,
    burstShots: 0,
    burstPauseTicks: 30,
    coverTendency: 0.0,
    flankJumpTendency: 0.6,
    highGroundPreference: false,
    slideTendency: 0.1,
    grenadeTendency: 0.0,
    dodgeMultiplier: 0.15,
    leadMultiplier: 0.0,
    fleeThresholdRatio: 0.0,
  },
  [BotFaction.Soldier]: {
    faction: BotFaction.Soldier,
    styleLabel: 'Infantería Táctica',
    meleeStyle: 'tactical_cqc',
    signatureFirearms: [WeaponType.Assault, WeaponType.Carbine, WeaponType.Rifle, WeaponType.Grenade],
    signatureMelees: [WeaponType.Knife, WeaponType.Machete, WeaponType.Flagpole],
    preferredMinDist: 170,
    preferredMaxDist: 440,
    meleeAffinity: 0.35,
    firearmAffinity: 1.0,
    burstShots: 3,
    burstPauseTicks: 16,
    coverTendency: 0.78,
    flankJumpTendency: 0.55,
    highGroundPreference: true,
    slideTendency: 0.4,
    grenadeTendency: 0.75,
    dodgeMultiplier: 1.15,
    leadMultiplier: 0.85,
    fleeThresholdRatio: 0.1,
  },
  [BotFaction.Agent]: {
    faction: BotFaction.Agent,
    styleLabel: 'Élite Evasiva',
    meleeStyle: 'martial_counter',
    signatureFirearms: [WeaponType.SilencedPistol, WeaponType.Pistol45, WeaponType.MP50],
    signatureMelees: [WeaponType.Knife, WeaponType.Baton, WeaponType.Fists],
    preferredMinDist: 145,
    preferredMaxDist: 380,
    meleeAffinity: 0.5,
    firearmAffinity: 0.98,
    burstShots: 2,
    burstPauseTicks: 14,
    coverTendency: 0.55,
    flankJumpTendency: 0.78,
    highGroundPreference: false,
    slideTendency: 0.7,
    grenadeTendency: 0.5,
    dodgeMultiplier: 1.45,
    leadMultiplier: 0.92,
    fleeThresholdRatio: 0.12,
  },
  [BotFaction.Assassin]: {
    faction: BotFaction.Assassin,
    styleLabel: 'Flanqueador Letal',
    meleeStyle: 'flank_assassin',
    signatureFirearms: [WeaponType.SilencedPistol, WeaponType.SilencedUzi, WeaponType.Bow],
    signatureMelees: [WeaponType.Katana, WeaponType.Knife, WeaponType.Sword],
    preferredMinDist: 18,
    preferredMaxDist: 140,
    meleeAffinity: 0.95,
    firearmAffinity: 0.6,
    burstShots: 2,
    burstPauseTicks: 18,
    coverTendency: 0.2,
    flankJumpTendency: 0.88,
    highGroundPreference: true,
    slideTendency: 0.85,
    grenadeTendency: 0.35,
    dodgeMultiplier: 1.4,
    leadMultiplier: 0.75,
    fleeThresholdRatio: 0.08,
  },
  [BotFaction.Cowboy]: {
    faction: BotFaction.Cowboy,
    styleLabel: 'Duelista Preciso',
    meleeStyle: 'quickdraw_duelist',
    signatureFirearms: [WeaponType.Revolver, WeaponType.Magnum, WeaponType.Rifle, WeaponType.SawedOff],
    signatureMelees: [WeaponType.Whip, WeaponType.Knife, WeaponType.Bottle],
    preferredMinDist: 185,
    preferredMaxDist: 430,
    meleeAffinity: 0.28,
    firearmAffinity: 1.0,
    burstShots: 1,
    burstPauseTicks: 20,
    coverTendency: 0.45,
    flankJumpTendency: 0.45,
    highGroundPreference: false,
    slideTendency: 0.35,
    grenadeTendency: 0.3,
    dodgeMultiplier: 1.2,
    leadMultiplier: 0.95,
    fleeThresholdRatio: 0.1,
  },
  [BotFaction.Sniper]: {
    faction: BotFaction.Sniper,
    styleLabel: 'Tirador de Altura',
    meleeStyle: 'kite_evade',
    signatureFirearms: [WeaponType.Sniper, WeaponType.Bow, WeaponType.SilencedPistol, WeaponType.Rifle],
    signatureMelees: [WeaponType.Knife, WeaponType.Machete],
    preferredMinDist: 280,
    preferredMaxDist: 720,
    meleeAffinity: 0.15,
    firearmAffinity: 1.0,
    burstShots: 1,
    burstPauseTicks: 30,
    coverTendency: 0.82,
    flankJumpTendency: 0.65,
    highGroundPreference: true,
    slideTendency: 0.2,
    grenadeTendency: 0.25,
    dodgeMultiplier: 1.1,
    leadMultiplier: 1.0,
    fleeThresholdRatio: 0.2,
  },
  [BotFaction.Boss_Berserker]: {
    faction: BotFaction.Boss_Berserker,
    styleLabel: 'Jefe Implacable',
    meleeStyle: 'berserk_frenzy',
    signatureFirearms: [WeaponType.Flamethrower, WeaponType.DarkShotgun, WeaponType.SawedOff],
    signatureMelees: [WeaponType.Chainsaw, WeaponType.Axe, WeaponType.Machete, WeaponType.Sword],
    preferredMinDist: 16,
    preferredMaxDist: 130,
    meleeAffinity: 0.98,
    firearmAffinity: 0.45,
    burstShots: 3,
    burstPauseTicks: 16,
    coverTendency: 0.0,
    flankJumpTendency: 0.75,
    highGroundPreference: false,
    slideTendency: 0.75,
    grenadeTendency: 0.45,
    dodgeMultiplier: 0.9,
    leadMultiplier: 0.6,
    fleeThresholdRatio: 0.0,
  },
  [BotFaction.Boss_Tank]: {
    faction: BotFaction.Boss_Tank,
    styleLabel: 'Artillería Pesada',
    meleeStyle: 'juggernaut_smash',
    signatureFirearms: [WeaponType.M60, WeaponType.Bazooka, WeaponType.GLauncher, WeaponType.Flamethrower, WeaponType.Lazer],
    signatureMelees: [WeaponType.Hammer, WeaponType.Chainsaw, WeaponType.Axe],
    preferredMinDist: 165,
    preferredMaxDist: 480,
    meleeAffinity: 0.55,
    firearmAffinity: 0.95,
    burstShots: 2,
    burstPauseTicks: 26,
    coverTendency: 0.1,
    flankJumpTendency: 0.25,
    highGroundPreference: false,
    slideTendency: 0.15,
    grenadeTendency: 0.65,
    dodgeMultiplier: 0.35,
    leadMultiplier: 0.78,
    fleeThresholdRatio: 0.0,
  },
  [BotFaction.Ninja]: {
    faction: BotFaction.Ninja,
    styleLabel: 'Sombra Ágil',
    meleeStyle: 'flank_assassin',
    signatureFirearms: [WeaponType.SilencedPistol, WeaponType.Bow],
    signatureMelees: [WeaponType.Katana, WeaponType.Sword, WeaponType.Knife],
    preferredMinDist: 24,
    preferredMaxDist: 240,
    meleeAffinity: 0.85,
    firearmAffinity: 0.8,
    burstShots: 2,
    burstPauseTicks: 16,
    coverTendency: 0.4,
    flankJumpTendency: 0.82,
    highGroundPreference: true,
    slideTendency: 0.75,
    grenadeTendency: 0.5,
    dodgeMultiplier: 1.35,
    leadMultiplier: 0.85,
    fleeThresholdRatio: 0.1,
  },
  [BotFaction.Gymrat]: {
    faction: BotFaction.Gymrat,
    styleLabel: 'Fuerza Bruta',
    meleeStyle: 'charge_brawler',
    signatureFirearms: [WeaponType.Shotgun, WeaponType.SawedOff],
    signatureMelees: [WeaponType.Hammer, WeaponType.Bat, WeaponType.Fists],
    preferredMinDist: 20,
    preferredMaxDist: 180,
    meleeAffinity: 0.9,
    firearmAffinity: 0.6,
    burstShots: 2,
    burstPauseTicks: 22,
    coverTendency: 0.15,
    flankJumpTendency: 0.5,
    highGroundPreference: false,
    slideTendency: 0.6,
    grenadeTendency: 0.4,
    dodgeMultiplier: 0.9,
    leadMultiplier: 0.55,
    fleeThresholdRatio: 0.05,
  },
  [BotFaction.Santa]: {
    faction: BotFaction.Santa,
    styleLabel: 'Superviviente Pesado',
    meleeStyle: 'tactical_cqc',
    signatureFirearms: [WeaponType.Shotgun, WeaponType.GLauncher, WeaponType.Pistol],
    signatureMelees: [WeaponType.Axe, WeaponType.Bat],
    preferredMinDist: 130,
    preferredMaxDist: 340,
    meleeAffinity: 0.45,
    firearmAffinity: 0.92,
    burstShots: 2,
    burstPauseTicks: 20,
    coverTendency: 0.55,
    flankJumpTendency: 0.4,
    highGroundPreference: false,
    slideTendency: 0.35,
    grenadeTendency: 0.75,
    dodgeMultiplier: 1.0,
    leadMultiplier: 0.78,
    fleeThresholdRatio: 0.1,
  },
};

export const BOT_HIERARCHY_TIER: Record<BotFaction, number> = {
  [BotFaction.Thug]: 1,
  [BotFaction.Punk]: 2,
  [BotFaction.Biker]: 3,
  [BotFaction.Gangster]: 4,
  [BotFaction.Police]: 5,
  [BotFaction.MetroCop]: 6,
  [BotFaction.Mutant]: 7,
  [BotFaction.Zombie]: 8,
  [BotFaction.Soldier]: 9,
  [BotFaction.Agent]: 10,
  [BotFaction.Assassin]: 11,
  [BotFaction.Cowboy]: 12,
  [BotFaction.Sniper]: 13,
  [BotFaction.Boss_Berserker]: 14,
  [BotFaction.Boss_Tank]: 15,
  // Facciones de jugador si se usan como bot
  [BotFaction.Ninja]: 10,
  [BotFaction.Gymrat]: 9,
  [BotFaction.Santa]: 9,
};

export function getBotHierarchyTier(faction?: BotFaction): number {
  if (faction && BOT_HIERARCHY_TIER[faction] !== undefined) {
    return BOT_HIERARCHY_TIER[faction];
  }
  return 1;
}

export function getBotTacticalProfile(faction?: BotFaction): BotTacticalProfile {
  if (faction && BOT_TACTICAL_PROFILES[faction]) {
    return BOT_TACTICAL_PROFILES[faction];
  }
  return BOT_TACTICAL_PROFILES[BotFaction.Thug];
}

export interface BotCombatTuning {
  tier: number;
  skillRating: number;
  reactionTicks: number;
  aimError: number;
  maxAimTurnPerTick: number;
  recoilPerShot: number;
  maxRecoilBloom: number;
  leadFactor: number;
  dodgeChance: number;
  comboPauseTicks: number;
  burstCooldownScale: number;
  engageDist: number;
  aimAcquireTicks: number;
}

export function computeBotCombatTuning(
  faction?: BotFaction,
  difficulty?: string
): BotCombatTuning {
  const tier = getBotHierarchyTier(faction);
  const tierNorm = Math.max(0, Math.min(1, (tier - 1) / 14));
  const profile = getBotTacticalProfile(faction);
  const diff = (difficulty || 'normal').toLowerCase();

  let diffFactor = 1.0;
  if (diff === 'easy') {
    diffFactor = 0.72;
  } else if (diff === 'hard') {
    diffFactor = 1.22;
  } else if (diff === 'expert') {
    diffFactor = 1.34;
  }

  // Índice compuesto estrictamente creciente del Matón (1) al Jefe Tanque (15)
  const skillRating = Math.round((15 + tier * 5.2) * diffFactor);

  // Reacción humana: Matón lento (~27 ticks), Tanque ágil (~10 ticks), escalado por dificultad
  const reactionTicks = Math.max(6, Math.round((27 - tierNorm * 17) / diffFactor));

  // Dispersión base realista (nunca 0 aimbot): Matón ~0.31 rad (±18°), Tanque ~0.12 rad (±7°)
  const aimError = Math.max(
    0.065,
    Number(((0.31 - tierNorm * 0.19) / Math.pow(diffFactor, 0.85)).toFixed(4))
  );

  // Inercia angular de seguimiento de mira (rad/tick)
  const maxAimTurnPerTick = Number(((0.048 + tierNorm * 0.088) * diffFactor).toFixed(4));

  // Retroceso por disparo consecutivo en ráfaga
  const recoilPerShot = Math.max(
    0.022,
    Number(((0.078 - tierNorm * 0.042) / diffFactor).toFixed(4))
  );
  const maxRecoilBloom = Math.max(
    0.08,
    Number(((0.26 - tierNorm * 0.13) / diffFactor).toFixed(4))
  );

  // Predicción parcial de movimiento (nunca 1.0 robótico)
  const leadFactor = Math.min(
    0.78,
    Number(((0.10 + tierNorm * 0.56) * profile.leadMultiplier * diffFactor).toFixed(4))
  );

  // Probabilidad de esquiva reactiva modulada por perfil y nivel
  const dodgeChance = Math.min(
    0.85,
    Number(((0.18 + tierNorm * 0.52) * profile.dodgeMultiplier * diffFactor).toFixed(4))
  );

  // Pausa tras combos melee para abrir ventanas justas de contraataque
  const comboPauseTicks = Math.max(7, Math.round((30 - tierNorm * 19) / diffFactor));

  // Escala de pausa entre ráfagas
  const burstCooldownScale = Math.max(
    0.75,
    Number(((1.42 - tierNorm * 0.48) / Math.pow(diffFactor, 0.6)).toFixed(4))
  );

  // Rango cercano-medio de activación de fuego (no disparar desde la otra punta del mapa)
  const baseEngage = 255 + tierNorm * 165; // Matón ~255px .. Tanque ~420px
  const specialtyBonus =
    faction === BotFaction.Sniper ? 70 : faction === BotFaction.Soldier ? 20 : 0;
  const engageDist = Math.round(
    Math.min(500, (baseEngage + specialtyBonus) * (diff === 'easy' ? 0.9 : diff === 'hard' || diff === 'expert' ? 1.06 : 1.0))
  );

  // Tiempo breve de encare antes del primer disparo al entrar en rango
  const aimAcquireTicks = Math.max(8, Math.round((24 - tierNorm * 14) / diffFactor));

  return {
    tier,
    skillRating,
    reactionTicks,
    aimError,
    maxAimTurnPerTick,
    recoilPerShot,
    maxRecoilBloom,
    leadFactor,
    dodgeChance,
    comboPauseTicks,
    burstCooldownScale,
    engageDist,
    aimAcquireTicks,
  };
}

/**
 * Interpola el ángulo de puntería respetando la velocidad angular máxima humana por tick.
 */
export function stepSmoothedAimAngle(
  currentAngle: number,
  targetAngle: number,
  maxTurnPerTick: number
): number {
  const clampedTarget = Math.max(-1.32, Math.min(1.32, targetAngle));
  const delta = clampedTarget - currentAngle;
  if (Math.abs(delta) <= maxTurnPerTick) {
    return clampedTarget;
  }
  return Math.max(-1.32, Math.min(1.32, currentAngle + Math.sign(delta) * maxTurnPerTick));
}

export interface WeaponEffectiveRange {
  minSafeDist: number;
  optimalMin: number;
  optimalMax: number;
  maxFireDist: number;
  isExplosive: boolean;
  isFlame: boolean;
  isShotgun: boolean;
  isSniper: boolean;
}

export function getWeaponEffectiveRange(weaponType: WeaponType): WeaponEffectiveRange {
  const w = WeaponDatabase[weaponType] || getWeapon(weaponType);
  const ballistic = getWeaponBallisticType(weaponType);

  if (ballistic === 'rocket' || ballistic === 'grenade_launcher') {
    return {
      minSafeDist: 145,
      optimalMin: 180,
      optimalMax: 520,
      maxFireDist: 780,
      isExplosive: true,
      isFlame: false,
      isShotgun: false,
      isSniper: false,
    };
  }

  if (ballistic === 'flame_stream') {
    return {
      minSafeDist: 20,
      optimalMin: 45,
      optimalMax: 185,
      maxFireDist: 235,
      isExplosive: false,
      isFlame: true,
      isShotgun: false,
      isSniper: false,
    };
  }

  if (ballistic === 'pellet_spread') {
    return {
      minSafeDist: 0,
      optimalMin: 40,
      optimalMax: 180,
      maxFireDist: 265,
      isExplosive: false,
      isFlame: false,
      isShotgun: true,
      isSniper: false,
    };
  }

  if (ballistic === 'sniper_pierce' || ballistic === 'laser_beam') {
    return {
      minSafeDist: 95,
      optimalMin: 220,
      optimalMax: 680,
      maxFireDist: 920,
      isExplosive: false,
      isFlame: false,
      isShotgun: false,
      isSniper: true,
    };
  }

  if (ballistic === 'arrow' || ballistic === 'flare') {
    return {
      minSafeDist: 45,
      optimalMin: 110,
      optimalMax: 420,
      maxFireDist: 640,
      isExplosive: false,
      isFlame: false,
      isShotgun: false,
      isSniper: false,
    };
  }

  // Pistolas, revólveres, subfusiles y rifles
  const isRifleCat = (w?.projectileSpeed || 900) >= 1000 || (w?.magSize || 12) >= 20;
  return {
    minSafeDist: 0,
    optimalMin: isRifleCat ? 140 : 95,
    optimalMax: isRifleCat ? 460 : 340,
    maxFireDist: isRifleCat ? 760 : 580,
    isExplosive: false,
    isFlame: false,
    isShotgun: false,
    isSniper: false,
  };
}

/**
 * Determina si el arma de fuego equipada es apta para combate a quemarropa (CQC):
 * escopetas, lanzallamas y subfusiles (SMG) de alta cadencia.
 */
export function isCqcFirearm(weaponType: WeaponType): boolean {
  const w = WeaponDatabase[weaponType] || getWeapon(weaponType);
  if (!w || w.category !== 'Firearm') return false;
  const ballistic = getWeaponBallisticType(weaponType);
  if (
    ballistic === 'rocket' ||
    ballistic === 'grenade_launcher' ||
    ballistic === 'sniper_pierce' ||
    ballistic === 'laser_beam'
  ) {
    return false;
  }
  if (ballistic === 'pellet_spread' || ballistic === 'flame_stream') {
    return true;
  }
  return w.cooldownTicks <= 8 && w.magSize >= 18 && (w.range === 'Corto' || w.range === 'Medio');
}

/**
 * Comprueba intersección entre segmento (x1,y1)->(x2,y2) y un rectángulo AABB (Liang-Barsky).
 */
export function segmentIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let t0 = 0;
  let t1 = 1;

  const p = [-dx, dx, -dy, dy];
  const q = [x1 - rx, rx + rw - x1, y1 - ry, ry + rh - y1];

  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t0 <= t1;
}

export interface SmokeCloudLike {
  x: number;
  y: number;
  radius: number;
}

function segmentIntersectsCircle(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number,
  r: number
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) {
    return Math.hypot(cx - x1, cy - y1) <= r;
  }
  const t = Math.max(0, Math.min(1, ((cx - x1) * dx + (cy - y1) * dy) / lenSq));
  const nearX = x1 + t * dx;
  const nearY = y1 + t * dy;
  return Math.hypot(cx - nearX, cy - nearY) <= r;
}

/**
 * Evalúa si el bot tiene línea de visión libre contra plataformas sólidas (!isOneWay)
 * y nubes de humo táctico activas.
 */
export function hasLineOfSight(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  platforms: PhysicsRect[],
  smokeClouds?: ReadonlyArray<SmokeCloudLike>
): boolean {
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.isOneWay) continue;
    // Ignorar bordes exteriores del suelo si ambos puntos están por encima
    if (segmentIntersectsRect(fromX, fromY, toX, toY, p.x, p.y, p.w, p.h)) {
      return false;
    }
  }
  if (smokeClouds && smokeClouds.length > 0) {
    for (let i = 0; i < smokeClouds.length; i++) {
      const sc = smokeClouds[i];
      if (segmentIntersectsCircle(fromX, fromY, toX, toY, sc.x, sc.y, sc.radius * 0.85)) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Verifica si existe suelo/plataforma bajo una posición futura al caminar para evitar caídas a abismos.
 */
export function hasGroundAhead(
  x: number,
  y: number,
  dirX: number,
  platforms: PhysicsRect[],
  probeDist: number = 28
): boolean {
  if (!platforms || platforms.length === 0 || dirX === 0) return true;
  const probeX = x + (dirX > 0 ? probeDist : -probeDist);
  const feetY = y + 32;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.w <= 32 && p.h > 160) continue; // ignorar muros laterales verticales
    if (probeX >= p.x + 4 && probeX <= p.x + p.w - 4 && p.y >= feetY - 12 && p.y <= 535) {
      return true;
    }
  }
  return false;
}

export interface BotAimSolution {
  aimFacingRight: boolean;
  aimAngle: number;
  rawAngleToTarget: number;
}

/**
 * Calcula orientación y ángulo de apunte realista en 2 ejes hacia el objetivo.
 * Incluye predicción de movimiento por dificultad y compensación balística para proyectiles con gravedad.
 */
export function computeBotAim(
  bot: Pick<PlayerState, 'x' | 'y' | 'facingRight' | 'aimFacingRight'>,
  target: Pick<PlayerState, 'x' | 'y' | 'velocityX' | 'velocityY'>,
  aimError: number,
  leadFactor: number,
  weaponType: WeaponType,
  applyJitter: boolean = true
): BotAimSolution {
  const muzzleOriginY = bot.y - 6;
  const targetCenterY = target.y - 4;

  const rawDx = target.x - bot.x;
  const aimFacingRight =
    Math.abs(rawDx) >= 2 ? rawDx >= 0 : (bot.aimFacingRight ?? bot.facingRight);

  const wData = WeaponDatabase[weaponType] || getWeapon(weaponType);
  const projSpeed = Math.max(320, wData?.projectileSpeed || 850);
  const dist = Math.hypot(rawDx, targetCenterY - muzzleOriginY);
  const travelSec = Math.min(0.65, dist / projSpeed);

  const predictedX = target.x + target.velocityX * travelSec * leadFactor;
  const predictedY = targetCenterY + target.velocityY * travelSec * leadFactor * 0.45;

  const predDx = predictedX - bot.x;
  // Garantizar que el bot NUNCA dispare de espalda al rival por predicción de velocidad
  const effectiveFacingRight = aimFacingRight;
  const absDx = Math.max(14, Math.abs(Math.abs(rawDx) >= 4 ? predDx : rawDx));

  let dy = predictedY - muzzleOriginY;

  // Compensación de caída balística para arco/lanzagranadas/bengala
  const ballistic = getWeaponBallisticType(weaponType);
  if (ballistic === 'grenade_launcher') {
    dy -= 0.5 * 540 * travelSec * travelSec * 0.65;
  } else if (ballistic === 'arrow') {
    dy -= 0.5 * 340 * travelSec * travelSec * 0.55;
  } else if (ballistic === 'flare') {
    dy -= 0.5 * 220 * travelSec * travelSec * 0.55;
  }

  const rawAngle = Math.atan2(dy, absDx);
  const jitter = applyJitter ? (Math.random() - 0.5) * 2 * aimError : 0;
  const clampedAngle = Math.max(-1.32, Math.min(1.32, rawAngle + jitter));

  return {
    aimFacingRight: effectiveFacingRight,
    aimAngle: clampedAngle,
    rawAngleToTarget: Math.max(-1.32, Math.min(1.32, rawAngle)),
  };
}

/**
 * Encuentra un punto de salto sobre una plataforma intermedia para alcanzar un objetivo elevado.
 * Exige una diferencia vertical real (yDiff < -55) y una plataforma concreta alcanzable;
 * jamás ordena saltar en el aire si no existe un escalón real.
 */
export function findPlatformStepToward(
  botX: number,
  botY: number,
  goalX: number,
  goalY: number,
  platforms: PhysicsRect[]
): { moveTargetX: number; shouldJump: boolean } {
  const yDiff = goalY - botY;
  // Si el objetivo está al mismo nivel, apenas saltando o debajo, caminar directo sin saltar
  if (yDiff >= -55) {
    return { moveTargetX: goalX, shouldJump: false };
  }

  // Buscar plataforma alcanzable de un salto por encima del bot (24..165 px arriba)
  let bestPlat: PhysicsRect | null = null;
  let bestScore = Infinity;

  for (const p of platforms) {
    if (p.w < 40) continue;
    const heightAbove = botY - p.y;
    if (heightAbove < 24 || heightAbove > 165) continue;

    const clampedX = Math.max(p.x + 18, Math.min(p.x + p.w - 18, botX));
    const distFromBot = Math.abs(clampedX - botX);
    const distToGoal = Math.abs(clampedX - goalX);
    const score = distFromBot * 1.1 + distToGoal * 0.55;
    if (score < bestScore) {
      bestScore = score;
      bestPlat = p;
    }
  }

  if (!bestPlat) {
    // Sin plataforma superior real, aproximarse por el suelo en lugar de brincar en el sitio
    return { moveTargetX: goalX, shouldJump: false };
  }

  // Punto de despegue óptimo sobre la plataforma elegida
  const targetOnPlatX = Math.max(bestPlat.x + 20, Math.min(bestPlat.x + bestPlat.w - 20, goalX));
  const distToTakeoff = Math.abs(targetOnPlatX - botX);

  return {
    moveTargetX: targetOnPlatX,
    shouldJump: distToTakeoff < 95,
  };
}

/**
 * Evalúa si un proyectil activo representa una amenaza real hacia el hitbox del bot
 * (se dirige hacia él y pasará cerca en los próximos ~0.5s).
 */
export function isProjectileThreatening(
  bot: Pick<PlayerState, 'id' | 'x' | 'y'>,
  proj: { shooterId: number; x: number; y: number; vx: number; vy: number; isGrenade?: boolean }
): boolean {
  if (proj.shooterId === bot.id) return false;
  const relX = bot.x - proj.x;
  const relY = bot.y - proj.y;
  const dist = Math.hypot(relX, relY);

  if (proj.isGrenade) {
    return dist < 115;
  }

  if (dist > 220) return false;
  const speedSq = proj.vx * proj.vx + proj.vy * proj.vy;
  if (speedSq < 100) return dist < 60;

  // Proyección del punto más cercano a lo largo del vector de velocidad
  const dot = relX * proj.vx + relY * proj.vy;
  if (dot <= 0) return false; // Se está alejando del bot

  const tClosest = dot / speedSq;
  if (tClosest > 0.55) return false; // Más de medio segundo de distancia

  const closestX = proj.x + proj.vx * tClosest;
  const closestY = proj.y + proj.vy * tClosest;
  const perpDist = Math.hypot(bot.x - closestX, bot.y - closestY);

  return perpDist < 42;
}

// =============================================================
// FASE 3: Conciencia de Peligros, Oportunidades de Barril y Flanqueo
// =============================================================

export interface HazardStaticLike {
  id?: string;
  type: 'destructible_crate' | 'conveyor_belt' | 'explosive_barrel' | 'hydraulic_press';
  x: number;
  y: number;
  w: number;
  h: number;
  health?: number;
  maxHealth?: number;
  explosionRadius?: number;
  maxDropY?: number;
}

export interface ActiveExplosiveBarrelLike {
  id?: string;
  type?: 'explosive_barrel';
  x: number;
  y: number;
  w: number;
  h: number;
  health: number;
  maxHealth: number;
  explosionRadius?: number;
}

export interface ActiveHydraulicPressLike {
  id?: string;
  type?: 'hydraulic_press';
  x: number;
  baseY: number;
  currentY: number;
  w: number;
  h: number;
  tick: number;
  cycle: number;
  maxDrop: number;
  hasSlammedThisCycle?: boolean;
}

export interface ActiveWorldHazardsInput {
  barrels?: ActiveExplosiveBarrelLike[];
  presses?: ActiveHydraulicPressLike[];
}

export interface HazardThreatResult {
  isThreatened: boolean;
  avoidDirX: -1 | 1 | 0;
  shouldDodge: boolean;
  reason: 'none' | 'explosive_barrel' | 'hydraulic_press';
}

const ARENA_LEFT_SAFE_MARGIN = 72;
const ARENA_RIGHT_SAFE_MARGIN = 888;

function resolveSafeAvoidDirX(botX: number, threatCenterX: number, facingRight: boolean): -1 | 1 {
  const dx = botX - threatCenterX;
  let dir: -1 | 1;
  if (Math.abs(dx) >= 2) {
    dir = dx >= 0 ? 1 : -1;
  } else {
    dir = facingRight ? -1 : 1;
  }
  // Evitar acorralar al bot contra el muro lateral si hay margen del otro lado
  if (dir === -1 && botX <= ARENA_LEFT_SAFE_MARGIN && threatCenterX > ARENA_LEFT_SAFE_MARGIN) {
    return 1;
  }
  if (dir === 1 && botX >= ARENA_RIGHT_SAFE_MARGIN && threatCenterX < ARENA_RIGHT_SAFE_MARGIN) {
    return -1;
  }
  return dir;
}

/**
 * Evalúa si el bot corre peligro inminente por un barril explosivo dañado (< 50% HP)
 * o por una prensa hidráulica en fase de descenso.
 */
export function evaluateHazardThreat(
  bot: Pick<PlayerState, 'x' | 'y' | 'facingRight'>,
  hazards?: ReadonlyArray<HazardStaticLike> | null,
  activeHazards?: ActiveWorldHazardsInput | null
): HazardThreatResult {
  const cfgById = new Map<string, HazardStaticLike>();
  if (hazards) {
    for (let i = 0; i < hazards.length; i++) {
      const h = hazards[i];
      if (h.id) cfgById.set(h.id, h);
    }
  }

  // 1. Prensa hidráulica en fase de descenso (prioridad máxima: aplastamiento vertical)
  const presses = activeHazards?.presses ?? [];
  for (let i = 0; i < presses.length; i++) {
    const press = presses[i];
    const isDescending =
      !press.hasSlammedThisCycle &&
      ((press.tick >= 105 && press.tick <= 125) ||
        (press.currentY > press.baseY + 1 && press.tick <= 128));
    if (!isDescending) continue;

    const pressCenterX = press.x + press.w / 2;
    const horizDanger = press.w / 2 + 22;
    const underPressX = Math.abs(bot.x - pressCenterX) <= horizDanger;
    const underPressY =
      bot.y >= press.baseY - 12 && bot.y <= press.baseY + press.maxDrop + press.h + 45;

    if (underPressX && underPressY) {
      return {
        isThreatened: true,
        avoidDirX: resolveSafeAvoidDirX(bot.x, pressCenterX, bot.facingRight),
        shouldDodge: true,
        reason: 'hydraulic_press',
      };
    }
  }

  // 2. Barril explosivo dañado (< 50% HP) dentro del radio de explosión
  const liveBarrels: ReadonlyArray<ActiveExplosiveBarrelLike> =
    activeHazards?.barrels ??
    (hazards
      ? hazards
          .filter(
            (h): h is HazardStaticLike & { health: number; maxHealth: number } =>
              h.type === 'explosive_barrel' &&
              typeof h.health === 'number' &&
              typeof h.maxHealth === 'number'
          )
          .map((h) => ({
            id: h.id,
            x: h.x,
            y: h.y,
            w: h.w,
            h: h.h,
            health: h.health,
            maxHealth: h.maxHealth,
            explosionRadius: h.explosionRadius,
          }))
      : []);

  let closestBarrelThreat: { dist: number; centerX: number; dangerRadius: number } | null = null;

  for (let i = 0; i < liveBarrels.length; i++) {
    const barrel = liveBarrels[i];
    if (barrel.health <= 0 || barrel.maxHealth <= 0) continue;
    if (barrel.health >= barrel.maxHealth * 0.5) continue;

    const cfg = barrel.id ? cfgById.get(barrel.id) : undefined;
    const baseRadius = barrel.explosionRadius ?? cfg?.explosionRadius ?? 90;
    const dangerRadius = baseRadius + 16;

    const bx = barrel.x + barrel.w / 2;
    const by = barrel.y + barrel.h / 2;
    const dist = Math.hypot(bot.x - bx, bot.y - by);

    if (dist <= dangerRadius) {
      if (!closestBarrelThreat || dist < closestBarrelThreat.dist) {
        closestBarrelThreat = { dist, centerX: bx, dangerRadius };
      }
    }
  }

  if (closestBarrelThreat) {
    return {
      isThreatened: true,
      avoidDirX: resolveSafeAvoidDirX(bot.x, closestBarrelThreat.centerX, bot.facingRight),
      shouldDodge: closestBarrelThreat.dist <= closestBarrelThreat.dangerRadius * 0.92,
      reason: 'explosive_barrel',
    };
  }

  return {
    isThreatened: false,
    avoidDirX: 0,
    shouldDodge: false,
    reason: 'none',
  };
}

export const TACTICAL_BARREL_SHOOTER_FACTIONS: ReadonlySet<BotFaction> = new Set([
  BotFaction.Soldier,
  BotFaction.Agent,
  BotFaction.Sniper,
  BotFaction.Cowboy,
  BotFaction.Gangster,
  BotFaction.Boss_Tank,
]);

export interface ExplosiveBarrelOpportunity {
  barrelId?: string;
  x: number;
  y: number;
  enemyDist: number;
  botDist: number;
}

/**
 * Busca una oportunidad táctica para disparar a un barril explosivo cuando
 * el objetivo enemigo está a <= 78px del barril, existe LOS libre hacia el barril
 * y el bot es un arquetipo táctico con arma de fuego a distancia segura.
 */
export function findExplosiveBarrelOpportunity(
  bot: Pick<PlayerState, 'x' | 'y' | 'faction' | 'equippedWeapon' | 'ammo'>,
  target: Pick<PlayerState, 'x' | 'y' | 'isAlive'> | null,
  hazards: ReadonlyArray<ActiveExplosiveBarrelLike | HazardStaticLike> | null | undefined,
  platforms: PhysicsRect[]
): ExplosiveBarrelOpportunity | null {
  if (!target || !target.isAlive || !hazards || hazards.length === 0) return null;
  if (!bot.faction || !TACTICAL_BARREL_SHOOTER_FACTIONS.has(bot.faction)) return null;

  const wpnData = WeaponDatabase[bot.equippedWeapon];
  if (
    bot.equippedWeapon === WeaponType.Fists ||
    !wpnData ||
    wpnData.category !== 'Firearm' ||
    bot.ammo <= 0
  ) {
    return null;
  }

  const wpnRange = getWeaponEffectiveRange(bot.equippedWeapon);
  if (wpnRange.isFlame) return null;

  let best: ExplosiveBarrelOpportunity | null = null;

  for (let i = 0; i < hazards.length; i++) {
    const h = hazards[i];
    if ('type' in h && h.type !== undefined && h.type !== 'explosive_barrel') continue;
    const hp = h.health ?? 30;
    if (hp <= 0) continue;

    const bx = h.x + h.w / 2;
    const by = h.y + h.h / 2;

    const enemyDist = Math.hypot(target.x - bx, target.y - by);
    if (enemyDist > 78) continue;

    const blastRadius = h.explosionRadius ?? 90;
    const botDist = Math.hypot(bot.x - bx, bot.y - by);
    const minBotSafeDist = Math.max(blastRadius + 14, wpnRange.minSafeDist);
    if (botDist < minBotSafeDist || botDist > wpnRange.maxFireDist) continue;

    if (!hasLineOfSight(bot.x, bot.y - 6, bx, by, platforms)) continue;

    if (!best || enemyDist < best.enemyDist) {
      best = {
        barrelId: h.id,
        x: bx,
        y: by,
        enemyDist,
        botDist,
      };
    }
  }

  return best;
}

export interface SquadFlankBias {
  isCrowded: boolean;
  isSecondary: boolean;
  flankDirX: -1 | 1 | 0;
  preferPlatformJump: boolean;
  shouldCrossTarget: boolean;
  preferredTargetX: number;
}

/**
 * Evita apilamiento en Horda / Campaña 2P: cuando 2 o más bots aliados están a < 44px en X
 * al mismo nivel persiguiendo al mismo objetivo, el bot secundario aplica un sesgo táctico
 * de flanqueo (cruzar al lado opuesto o saltar a plataforma si flankJumpTendency >= 0.4).
 */
export function computeSquadFlankBias(
  bot: Pick<PlayerState, 'id' | 'x' | 'y' | 'faction' | 'isAlive'>,
  allyBots: ReadonlyArray<Pick<PlayerState, 'id' | 'x' | 'y' | 'isAlive'>> | null | undefined,
  target: Pick<PlayerState, 'id' | 'x' | 'y'> | null
): SquadFlankBias {
  if (!target || !allyBots || allyBots.length === 0) {
    return {
      isCrowded: false,
      isSecondary: false,
      flankDirX: 0,
      preferPlatformJump: false,
      shouldCrossTarget: false,
      preferredTargetX: target ? target.x : bot.x,
    };
  }

  const nearbyAllies: Array<Pick<PlayerState, 'id' | 'x' | 'y' | 'isAlive'>> = [];
  for (let i = 0; i < allyBots.length; i++) {
    const ally = allyBots[i];
    if (!ally.isAlive || ally.id === bot.id) continue;
    if (Math.abs(ally.x - bot.x) < 44 && Math.abs(ally.y - bot.y) < 48) {
      nearbyAllies.push(ally);
    }
  }

  if (nearbyAllies.length === 0) {
    return {
      isCrowded: false,
      isSecondary: false,
      flankDirX: 0,
      preferPlatformJump: false,
      shouldCrossTarget: false,
      preferredTargetX: target.x,
    };
  }

  const botDistToTarget = Math.abs(bot.x - target.x);
  let isSecondary = false;
  let avgAllyX = 0;
  for (let i = 0; i < nearbyAllies.length; i++) {
    const ally = nearbyAllies[i];
    avgAllyX += ally.x;
    const allyDistToTarget = Math.abs(ally.x - target.x);
    if (
      allyDistToTarget < botDistToTarget - 4 ||
      (Math.abs(allyDistToTarget - botDistToTarget) <= 4 && ally.id < bot.id)
    ) {
      isSecondary = true;
    }
  }
  avgAllyX /= nearbyAllies.length;

  if (!isSecondary) {
    return {
      isCrowded: true,
      isSecondary: false,
      flankDirX: 0,
      preferPlatformJump: false,
      shouldCrossTarget: false,
      preferredTargetX: target.x,
    };
  }

  const profile = getBotTacticalProfile(bot.faction);
  const preferPlatformJump = profile.flankJumpTendency >= 0.4;

  // Lado opuesto del objetivo para crear pinza sin amontonarse
  let crossDir: -1 | 1 = target.x >= bot.x ? 1 : -1;
  if (crossDir === 1 && target.x > 855) crossDir = -1;
  else if (crossDir === -1 && target.x < 105) crossDir = 1;

  const shouldCrossTarget = botDistToTarget <= 135;
  const preferredTargetX = Math.max(52, Math.min(908, target.x + crossDir * 76));

  // En media/larga distancia, abrir carril alejándose del bloque aliado; en corta, cruzar al lado opuesto
  const flankDirX: -1 | 1 = shouldCrossTarget
    ? crossDir
    : bot.x <= avgAllyX
    ? -1
    : 1;

  return {
    isCrowded: true,
    isSecondary: true,
    flankDirX,
    preferPlatformJump,
    shouldCrossTarget,
    preferredTargetX,
  };
}

/**
 * Armas de precisión / pesadas que telegrafían línea de mira 1px durante ventana de adquisición.
 */
export function isTelegraphedSightlineWeapon(weaponType: WeaponType): boolean {
  return (
    weaponType === WeaponType.Sniper ||
    weaponType === WeaponType.Bazooka ||
    weaponType === WeaponType.Lazer
  );
}

// =============================================================
// IDENTIDAD DE COMBATE: Maestría de Armas + Saqueo Inteligente
// =============================================================

export type BotWeaponMasteryTier = 'signature' | 'proficient' | 'unfamiliar' | 'forbidden';

export interface BotWeaponMastery {
  tier: BotWeaponMasteryTier;
  spreadMult: number;
  aimAcquireMult: number;
  damageMult: number;
  meleeCooldownMult: number;
  pickupPriority: number;
}

const MASTERY_PRESETS: Record<BotWeaponMasteryTier, BotWeaponMastery> = {
  signature: {
    tier: 'signature',
    spreadMult: 0.72,
    aimAcquireMult: 0.78,
    damageMult: 1.12,
    meleeCooldownMult: 0.86,
    pickupPriority: 100,
  },
  proficient: {
    tier: 'proficient',
    spreadMult: 1.0,
    aimAcquireMult: 1.0,
    damageMult: 1.0,
    meleeCooldownMult: 1.0,
    pickupPriority: 55,
  },
  unfamiliar: {
    tier: 'unfamiliar',
    spreadMult: 1.28,
    aimAcquireMult: 1.22,
    damageMult: 0.92,
    meleeCooldownMult: 1.12,
    pickupPriority: 20,
  },
  forbidden: {
    tier: 'forbidden',
    spreadMult: 1.5,
    aimAcquireMult: 1.5,
    damageMult: 0.75,
    meleeCooldownMult: 1.25,
    pickupPriority: 0,
  },
};

const SPECIALIZED_HEAVY_FIREARMS: ReadonlySet<WeaponType> = new Set([
  WeaponType.Bazooka,
  WeaponType.GLauncher,
  WeaponType.M60,
  WeaponType.Flamethrower,
  WeaponType.Lazer,
  WeaponType.Sniper,
]);

/**
 * Evalúa la maestría de un arquetipo de bot con un arma específica.
 * Determina precisión, velocidad de encare, daño, cadencia melee y prioridad de saqueo.
 */
export function getBotWeaponMastery(
  faction: BotFaction,
  weaponType: WeaponType
): BotWeaponMastery {
  const profile = getBotTacticalProfile(faction);
  const wData = WeaponDatabase[weaponType] || getWeapon(weaponType);

  if (profile.forbidsFirearms && wData.category === 'Firearm') {
    return MASTERY_PRESETS.forbidden;
  }

  if (
    profile.signatureFirearms.includes(weaponType) ||
    profile.signatureMelees.includes(weaponType)
  ) {
    return MASTERY_PRESETS.signature;
  }

  if (wData.category === 'Firearm') {
    if (profile.firearmAffinity <= 0) {
      return MASTERY_PRESETS.forbidden;
    }
    if (SPECIALIZED_HEAVY_FIREARMS.has(weaponType)) {
      return MASTERY_PRESETS.unfamiliar;
    }
    return profile.firearmAffinity >= 0.65
      ? MASTERY_PRESETS.proficient
      : MASTERY_PRESETS.unfamiliar;
  }

  if (wData.category === 'Melee') {
    if (weaponType === WeaponType.Chainsaw) {
      return profile.meleeAffinity >= 0.9
        ? MASTERY_PRESETS.proficient
        : MASTERY_PRESETS.unfamiliar;
    }
    return profile.meleeAffinity >= 0.5
      ? MASTERY_PRESETS.proficient
      : MASTERY_PRESETS.unfamiliar;
  }

  if (wData.category === 'Throwable') {
    if (profile.forbidsFirearms) {
      return MASTERY_PRESETS.forbidden;
    }
    return profile.grenadeTendency >= 0.45
      ? MASTERY_PRESETS.proficient
      : MASTERY_PRESETS.unfamiliar;
  }

  return MASTERY_PRESETS.proficient;
}

export interface WorldWeaponPickupLike {
  id?: number;
  weaponType: WeaponType;
  x: number;
  y: number;
  pickupCooldownTicks?: number;
}

export interface SelectedBotWeaponPickup<
  T extends WorldWeaponPickupLike = WorldWeaponPickupLike
> {
  pickup: T;
  dist: number;
  mastery: BotWeaponMastery;
  score: number;
  isUpgrade: boolean;
  isRefill: boolean;
}

/**
 * Selecciona la mejor arma en el suelo para un bot combinando su maestría de armas
 * (`pickupPriority`) y la distancia. Permite que el bot mejore de un arma genérica
 * hacia un arma firma superior, y garantiza que arquetipos como Zombie jamás recojan
 * armas de fuego.
 */
export function selectBestWorldWeaponForBot<T extends WorldWeaponPickupLike>(
  faction: BotFaction,
  currentWeapon: WeaponType,
  currentAmmo: number,
  botX: number,
  botY: number,
  pickups: ReadonlyArray<T>
): SelectedBotWeaponPickup<T> | null {
  if (!pickups || pickups.length === 0) return null;

  const profile = getBotTacticalProfile(faction);
  const curData = WeaponDatabase[currentWeapon] || getWeapon(currentWeapon);
  const curIsFists = currentWeapon === WeaponType.Fists;
  const curIsFirearm = !curIsFists && curData.category === 'Firearm';
  const curHasLoadedGun = curIsFirearm && currentAmmo > 0;
  const curIsMelee = !curIsFists && curData.category === 'Melee';
  const curMastery = getBotWeaponMastery(faction, currentWeapon);

  let best: SelectedBotWeaponPickup<T> | null = null;

  for (let i = 0; i < pickups.length; i++) {
    const w = pickups[i];
    if (!w || (w.pickupCooldownTicks ?? 0) > 0) continue;

    // Ignorar armas colgadas directamente sobre la cabeza fuera del alcance de salto
    const dy = w.y - botY;
    const dx = Math.abs(w.x - botX);
    if (dy < -170 && dx < 60) continue;

    const wData = WeaponDatabase[w.weaponType] || getWeapon(w.weaponType);
    const mastery = getBotWeaponMastery(faction, w.weaponType);
    if (mastery.tier === 'forbidden' || mastery.pickupPriority <= 0) continue;

    const isSameRefill =
      w.weaponType === currentWeapon &&
      curIsFirearm &&
      currentAmmo < Math.ceil(curData.magSize * 0.5);

    const isSignatureUpgrade =
      mastery.tier === 'signature' &&
      w.weaponType !== currentWeapon &&
      (curMastery.tier !== 'signature' ||
        curIsFists ||
        (curIsFirearm && currentAmmo <= 0) ||
        (curIsMelee && wData.category === 'Firearm' && profile.firearmAffinity >= 0.7));

    let eligible = false;
    let isUpgrade = false;

    if (curHasLoadedGun) {
      if (isSameRefill) {
        eligible = true;
      } else if (isSignatureUpgrade) {
        // Permite cambiar un arma de fuego genérica por un arma firma del arquetipo
        if (
          wData.category === 'Firearm' ||
          (wData.category === 'Melee' && profile.meleeAffinity >= 0.85 && curMastery.tier !== 'signature')
        ) {
          eligible = true;
          isUpgrade = true;
        }
      }
    } else if (curIsMelee) {
      if (isSignatureUpgrade) {
        if (wData.category === 'Firearm' && profile.firearmAffinity > 0) {
          eligible = true;
          isUpgrade = true;
        } else if (wData.category === 'Melee') {
          eligible = true;
          isUpgrade = true;
        }
      } else if (
        wData.category === 'Firearm' &&
        profile.firearmAffinity > 0 &&
        mastery.pickupPriority >= 55 &&
        profile.firearmAffinity >= profile.meleeAffinity * 0.75
      ) {
        eligible = true;
        isUpgrade = true;
      } else if (
        wData.category === 'Melee' &&
        mastery.pickupPriority > curMastery.pickupPriority
      ) {
        eligible = true;
        isUpgrade = true;
      }
    } else {
      // Desarmado (Fists) o arma de fuego descargada
      if (w.weaponType !== WeaponType.Fists) {
        eligible = true;
        isUpgrade = mastery.tier === 'signature';
      }
    }

    if (!eligible) continue;

    const dist = Math.hypot(w.x - botX, w.y - botY);
    const categoryAffinityBonus =
      wData.category === 'Firearm'
        ? profile.firearmAffinity * 38
        : wData.category === 'Melee'
        ? profile.meleeAffinity * 30
        : wData.category === 'Throwable'
        ? profile.grenadeTendency * 20
        : 15;
    const signatureBonus = mastery.tier === 'signature' ? 55 : 0;
    const refillBonus = isSameRefill ? 28 : 0;
    const score =
      mastery.pickupPriority +
      categoryAffinityBonus +
      signatureBonus +
      refillBonus -
      dist * 0.28;

    if (!best || score > best.score) {
      best = {
        pickup: w,
        dist,
        mastery,
        score,
        isUpgrade,
        isRefill: isSameRefill,
      };
    }
  }

  return best;
}


