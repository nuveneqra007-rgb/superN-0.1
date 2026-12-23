// =============================================================
// BotData.ts — Arquetipos de bots y facciones
// Ground Truth: BotExtended (NearHuscarl/BotExtended)
// =============================================================

import { GameConstants } from './GameConstants';
import { WeaponType } from './WeaponData';

export enum BotFaction {
  Ninja = 'Ninja',
  Gymrat = 'Gymrat',
  Santa = 'Santa',
  Thug = 'Thug',
  Punk = 'Punk',
  Biker = 'Biker',
  Gangster = 'Gangster',
  Police = 'Police',
  MetroCop = 'MetroCop',
  Zombie = 'Zombie',
  Soldier = 'Soldier',
  Agent = 'Agent',
  Assassin = 'Assassin',
  Sniper = 'Sniper',
  Cowboy = 'Cowboy',
  Mutant = 'Mutant',
  Boss_Berserker = 'Boss_Berserker',
  Boss_Tank = 'Boss_Tank',
}

export enum BotAIType {
  Grunt = 'Grunt',
  Hulk = 'Hulk',
  Hard = 'Hard',
  Soldier = 'Soldier',
  AssassinMelee = 'AssassinMelee',
  AssassinRange = 'AssassinRange',
  Cowboy = 'Cowboy',
  Zombie = 'Zombie',
}

export const MAX_BOTS = 5;

export interface BotSlotConfig {
  faction: BotFaction | 'RANDOM';
  difficulty: 'easy' | 'normal' | 'hard';
  team: 'independent';
}

export interface BotArchetypeData {
  faction: BotFaction;
  name: string;
  aiType: BotAIType;
  maxHealth: number;
  speedModifier: number;
  damageDealtModifier: number;
  damageTakenModifier: number;
  meleeForceModifier: number;
  lifestealOnHit?: number;
  equipWeaponChance: number;
  preferredWeapon?: WeaponType;
  description: string;
  spriteUrl?: string;
}

export const BotArchetypeDatabase: Record<BotFaction, BotArchetypeData> = {
  [BotFaction.Thug]: {
    faction: BotFaction.Thug,
    name: 'Matón',
    aiType: BotAIType.Grunt,
    maxHealth: GameConstants.Health_BelowNormal, // 80 HP
    speedModifier: GameConstants.Speed_Normal, // 1.00
    damageDealtModifier: GameConstants.DD_BelowNormal, // 0.90
    damageTakenModifier: GameConstants.DT_Normal, // 1.00
    meleeForceModifier: 1.0,
    equipWeaponChance: 0.7,
    preferredWeapon: WeaponType.Bat,
    description: 'Matón callejero oportunista experto en bate, botellas, tuberías y pistolas baratas.',
    spriteUrl: '/assets/sprites/bot/thug.png',
  },
  [BotFaction.Punk]: {
    faction: BotFaction.Punk,
    name: 'Punk',
    aiType: BotAIType.Grunt,
    maxHealth: GameConstants.Health_BelowNormal, // 80 HP
    speedModifier: GameConstants.Speed_Normal, // 1.00
    damageDealtModifier: GameConstants.DD_BelowNormal, // 0.90
    damageTakenModifier: GameConstants.DT_Normal, // 1.00
    meleeForceModifier: 1.0,
    equipWeaponChance: 1.0,
    preferredWeapon: WeaponType.Chain,
    description: 'Rebelde veloz especialista en cadena, navaja, barridas agresivas y Uzi.',
    spriteUrl: '/assets/sprites/bot/punk.png',
  },
  [BotFaction.Biker]: {
    faction: BotFaction.Biker,
    name: 'Motero',
    aiType: BotAIType.Grunt,
    maxHealth: GameConstants.Health_BelowNormal, // 80 HP
    speedModifier: GameConstants.Speed_Normal, // 1.00
    damageDealtModifier: GameConstants.DD_BelowNormal, // 0.90
    damageTakenModifier: GameConstants.DT_Normal, // 1.00
    meleeForceModifier: 1.1,
    lifestealOnHit: 4,
    equipWeaponChance: 0.8,
    preferredWeapon: WeaponType.SawedOff,
    description: 'Brawler temerario con escopeta recortada y cadena; carga de frente y roba 4 HP por golpe.',
    spriteUrl: '/assets/sprites/bot/biker.png',
  },
  [BotFaction.Gangster]: {
    faction: BotFaction.Gangster,
    name: 'Gánster',
    aiType: BotAIType.Grunt,
    maxHealth: GameConstants.Health_BelowNormal, // 80 HP
    speedModifier: GameConstants.Speed_Normal, // 1.00
    damageDealtModifier: GameConstants.DD_BelowNormal, // 0.90
    damageTakenModifier: GameConstants.DT_Normal, // 1.00
    meleeForceModifier: 1.0,
    equipWeaponChance: 1.0,
    preferredWeapon: WeaponType.TommyGun,
    description: 'Mafioso urbano experto en Tommy Gun, Pistola .45 y duelo rápido a media distancia.',
    spriteUrl: '/assets/sprites/bot/gangster.png',
  },
  [BotFaction.Police]: {
    faction: BotFaction.Police,
    name: 'Policía',
    aiType: BotAIType.Grunt,
    maxHealth: GameConstants.Health_BelowNormal, // 80 HP
    speedModifier: GameConstants.Speed_Normal, // 1.00
    damageDealtModifier: GameConstants.DD_BelowNormal, // 0.90
    damageTakenModifier: GameConstants.DT_Normal, // 1.00
    meleeForceModifier: 1.0,
    equipWeaponChance: 1.0,
    preferredWeapon: WeaponType.Pistol,
    description: 'Oficial reglamentario con pistola de servicio, porra y guardia táctica de contraataque.',
    spriteUrl: '/assets/sprites/bot/police.png',
  },
  [BotFaction.MetroCop]: {
    faction: BotFaction.MetroCop,
    name: 'MetroCop',
    aiType: BotAIType.Grunt,
    maxHealth: GameConstants.Health_BelowNormal, // 80 HP
    speedModifier: GameConstants.Speed_Normal, // 1.00
    damageDealtModifier: GameConstants.DD_BelowNormal, // 0.90
    damageTakenModifier: GameConstants.DT_Normal, // 1.00
    meleeForceModifier: 1.0,
    equipWeaponChance: 1.0,
    preferredWeapon: WeaponType.Shotgun,
    description: 'Unidad antidisturbios con escopeta, MP50, porra eléctrica y bloqueo firme de brecha.',
    spriteUrl: '/assets/sprites/bot/metrocop.png',
  },
  [BotFaction.Mutant]: {
    faction: BotFaction.Mutant,
    name: 'Mutante',
    aiType: BotAIType.Hulk,
    maxHealth: GameConstants.Health_Strong, // 150 HP
    speedModifier: GameConstants.Speed_Slow, // 0.80
    damageDealtModifier: GameConstants.DD_AboveNormal, // 1.10
    damageTakenModifier: GameConstants.DT_Normal, // 1.00
    meleeForceModifier: 1.5,
    equipWeaponChance: 0.3,
    preferredWeapon: WeaponType.Hammer,
    description: 'Coloso descomunal experto en martillo pesado, hacha y embestidas sin retroceso.',
    spriteUrl: '/assets/sprites/bot/mutant.png',
  },
  [BotFaction.Zombie]: {
    faction: BotFaction.Zombie,
    name: 'Zombi',
    aiType: BotAIType.Zombie,
    maxHealth: GameConstants.Health_Weak, // 65 HP
    speedModifier: GameConstants.Speed_VerySlow, // 0.70
    damageDealtModifier: GameConstants.DD_BelowNormal, // 0.90
    damageTakenModifier: GameConstants.DT_Normal, // 1.00
    meleeForceModifier: 0.9,
    equipWeaponChance: 0.0,
    preferredWeapon: WeaponType.Fists,
    description: 'Muerto viviente implacable que acecha con zarpazos constantes y jamás usa armas de fuego.',
    spriteUrl: '/assets/sprites/bot/zombie.png',
  },
  [BotFaction.Soldier]: {
    faction: BotFaction.Soldier,
    name: 'Soldado',
    aiType: BotAIType.Soldier,
    maxHealth: GameConstants.Health_BelowNormal, // 80 HP
    speedModifier: GameConstants.Speed_Normal, // 1.00
    damageDealtModifier: GameConstants.DD_BelowNormal, // 0.90
    damageTakenModifier: GameConstants.DT_Normal, // 1.00
    meleeForceModifier: 1.0,
    equipWeaponChance: 1.0,
    preferredWeapon: WeaponType.Assault,
    description: 'Infantería táctica maestra en rifle de asalto, carabina, granadas y CQC disciplinado.',
    spriteUrl: '/assets/sprites/bot/soldier.png',
  },
  [BotFaction.Agent]: {
    faction: BotFaction.Agent,
    name: 'Agente',
    aiType: BotAIType.Hard,
    maxHealth: GameConstants.Health_BelowNormal, // 80 HP
    speedModifier: GameConstants.Speed_AboveNormal, // 1.10
    damageDealtModifier: GameConstants.DD_BelowNormal, // 0.90
    damageTakenModifier: GameConstants.DT_Normal, // 1.00
    meleeForceModifier: 1.0,
    equipWeaponChance: 1.0,
    preferredWeapon: WeaponType.SilencedPistol,
    description: 'Agente de élite experto en pistola silenciada, MP50, contraataque marcial y evasión.',
    spriteUrl: '/assets/sprites/bot/agent.png',
  },
  [BotFaction.Assassin]: {
    faction: BotFaction.Assassin,
    name: 'Asesino',
    aiType: BotAIType.AssassinMelee,
    maxHealth: GameConstants.Health_BelowNormal, // 80 HP
    speedModifier: GameConstants.Speed_VeryFast, // 1.35
    damageDealtModifier: GameConstants.DD_BelowNormal, // 0.90
    damageTakenModifier: GameConstants.DT_Normal, // 1.00
    meleeForceModifier: 1.2,
    equipWeaponChance: 0.9,
    preferredWeapon: WeaponType.Katana,
    description: 'Flanqueador letal maestro en katana y armas silenciadas que rueda tras la espalda rival.',
    spriteUrl: '/assets/sprites/bot/assassin.png',
  },
  [BotFaction.Cowboy]: {
    faction: BotFaction.Cowboy,
    name: 'Pistolero',
    aiType: BotAIType.Cowboy,
    maxHealth: GameConstants.Health_BelowNormal, // 80 HP
    speedModifier: GameConstants.Speed_AboveNormal, // 1.10
    damageDealtModifier: GameConstants.DD_AboveNormal, // 1.10
    damageTakenModifier: GameConstants.DT_Normal, // 1.00
    meleeForceModifier: 0.9,
    equipWeaponChance: 1.0,
    preferredWeapon: WeaponType.Revolver,
    description: 'Duelista del viejo oeste experto en revólver, Magnum .44, látigo y disparo rápido.',
    spriteUrl: '/assets/sprites/bot/cowboy.png',
  },
  [BotFaction.Sniper]: {
    faction: BotFaction.Sniper,
    name: 'Francotirador',
    aiType: BotAIType.Hard,
    maxHealth: GameConstants.Health_Weak, // 65 HP
    speedModifier: GameConstants.Speed_Slow, // 0.80
    damageDealtModifier: GameConstants.DD_AboveNormal, // 1.10
    damageTakenModifier: GameConstants.DT_Normal, // 1.00
    meleeForceModifier: 0.8,
    equipWeaponChance: 1.0,
    preferredWeapon: WeaponType.Sniper,
    description: 'Tirador de precisión experto en rifle francotirador y arco que evade el cuerpo a cuerpo.',
    spriteUrl: '/assets/sprites/bot/sniper.png',
  },
  [BotFaction.Boss_Berserker]: {
    faction: BotFaction.Boss_Berserker,
    name: 'Jefe Berserker',
    aiType: BotAIType.Hulk,
    maxHealth: GameConstants.Health_AboveNormal, // 125 HP
    speedModifier: GameConstants.Speed_VeryFast, // 1.35
    damageDealtModifier: GameConstants.DD_High, // 1.25
    damageTakenModifier: GameConstants.DT_Resistant, // 0.75
    meleeForceModifier: 2.2,
    lifestealOnHit: 5,
    equipWeaponChance: 1.0,
    preferredWeapon: WeaponType.Chainsaw,
    description: 'Jefe frenético maestro en motosierra, hacha y lanzallamas; arrolla sin pausa y roba 5 HP.',
    spriteUrl: '/assets/sprites/bot/berserker.png',
  },
  [BotFaction.Boss_Tank]: {
    faction: BotFaction.Boss_Tank,
    name: 'Jefe Tanque',
    aiType: BotAIType.Hulk,
    maxHealth: GameConstants.Health_VeryStrong, // 200 HP
    speedModifier: GameConstants.Speed_VerySlow, // 0.70
    damageDealtModifier: GameConstants.DD_AboveNormal, // 1.10
    damageTakenModifier: GameConstants.DT_VeryResistant, // 0.50 (deflects projectiles)
    meleeForceModifier: 2.5,
    equipWeaponChance: 0.8,
    preferredWeapon: WeaponType.M60,
    description: 'Coloso acorazado maestro en M60, bazooka y martillo; reduce daño un 50% y aplasta de frente.',
    spriteUrl: '/assets/sprites/bot/tank.png',
  },
  [BotFaction.Ninja]: {
    faction: BotFaction.Ninja,
    name: 'Ninja',
    aiType: BotAIType.Grunt,
    maxHealth: 100,
    speedModifier: 1.15,
    damageDealtModifier: 1.0,
    damageTakenModifier: 1.0,
    meleeForceModifier: 1.0,
    equipWeaponChance: 1.0,
    preferredWeapon: WeaponType.Katana,
    description: 'Guerrero sigiloso de las sombras. Rápido, letal y disciplinado con traje negro y detalles ámbar.',
    spriteUrl: '/assets/sprites/player/ninja.png',
  },
  [BotFaction.Gymrat]: {
    faction: BotFaction.Gymrat,
    name: 'Gymrat',
    aiType: BotAIType.Hulk,
    maxHealth: 120,
    speedModifier: 1.05,
    damageDealtModifier: 1.15,
    damageTakenModifier: 0.90,
    meleeForceModifier: 1.35,
    equipWeaponChance: 0.9,
    preferredWeapon: WeaponType.Machete,
    description: 'Brawler urbano con fuerza descomunal, golpes pesados demoledores y gran resistencia corporal.',
    spriteUrl: '/assets/sprites/player/gymrat.png',
  },
  [BotFaction.Santa]: {
    faction: BotFaction.Santa,
    name: 'Santa Claus',
    aiType: BotAIType.Soldier,
    maxHealth: 110,
    speedModifier: 1.0,
    damageDealtModifier: 1.05,
    damageTakenModifier: 0.95,
    meleeForceModifier: 1.1,
    equipWeaponChance: 1.0,
    preferredWeapon: WeaponType.Shotgun,
    description: 'Santa Claus superviviente con espíritu de combate. Experto en escopetas, pistolas y explosivos.',
    spriteUrl: '/assets/sprites/player/santaclo.png',
  },
};

/**
 * Las 15 facciones canónicas exclusivas de bots rivales (IA estática)
 */
export const CANONICAL_BOT_FACTIONS: BotFaction[] = [
  BotFaction.Thug,
  BotFaction.Punk,
  BotFaction.Biker,
  BotFaction.Gangster,
  BotFaction.Police,
  BotFaction.MetroCop,
  BotFaction.Mutant,
  BotFaction.Zombie,
  BotFaction.Soldier,
  BotFaction.Agent,
  BotFaction.Assassin,
  BotFaction.Cowboy,
  BotFaction.Sniper,
  BotFaction.Boss_Berserker,
  BotFaction.Boss_Tank,
];

export function getBotArchetype(faction: BotFaction): BotArchetypeData {
  return BotArchetypeDatabase[faction] || BotArchetypeDatabase[BotFaction.Ninja];
}
