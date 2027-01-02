// =============================================================
// CombatPrecision.ts — Módulo Puro de Combate Profundo (Subfase 4A)
// 100 % determinista, sin DOM, CERO allocations en bucle 60 Hz mediante helpers `*Into`:
//   - Zonas espaciales de impacto y Headshots dependientes de postura (Stand/Crouch/Roll/KD)
//   - Multiplicadores balanceados por arma (Sniper 1.75×, precisión 1.65×, perdigones 1.30×)
//   - Crítico aéreo cuerpo a cuerpo (1.35×)
//   - Clash simultáneo y Parry Perfecto reactivo (conectado a isParryWindowActive de Fase 3B)
// =============================================================

import { PlayerFSMState, PlayerState } from './PlayerState';
import { WeaponType } from './WeaponData';

export const HEADSHOT_COOLDOWN_TICKS = 6;
export const DODGE_FX_COOLDOWN_TICKS = 18;
export const CLASH_PAIR_COOLDOWN_TICKS = 22;

export interface ProjectileHitZoneParams {
  projX: number;
  projY: number;
  targetX: number;
  targetY: number;
  targetFsm: PlayerFSMState;
  weaponType?: WeaponType;
  ballisticType?: string;
  isFlame?: boolean;
  isExplosive?: boolean;
}

export interface ProjectileHitZoneResult {
  didHit: boolean;
  isHeadshot: boolean;
  damageMultiplier: number;
}

export function createProjectileHitZoneScratch(): ProjectileHitZoneResult {
  return {
    didHit: false,
    isHeadshot: false,
    damageMultiplier: 1.0,
  };
}

/**
 * Multiplicador de Headshot balanceado por arma y tipo balístico.
 * Excluye explícitamente lanzallamas, bengalas, lanzacohetes, lanzagranadas, granadas y fuego/explosivos.
 */
export function getHeadshotMultiplier(
  weaponType?: WeaponType,
  ballisticType?: string,
  isFlame?: boolean,
  isExplosive?: boolean
): number {
  if (isFlame || isExplosive) return 1.0;

  if (
    weaponType === WeaponType.Flamethrower ||
    weaponType === WeaponType.FlareGun ||
    weaponType === WeaponType.Bazooka ||
    weaponType === WeaponType.GLauncher ||
    weaponType === WeaponType.Grenade ||
    weaponType === WeaponType.Molotov ||
    weaponType === WeaponType.C4 ||
    weaponType === WeaponType.Mine
  ) {
    return 1.0;
  }

  if (weaponType === WeaponType.Sniper) {
    return 1.75;
  }

  if (ballisticType === 'pellet_spread') {
    return 1.3;
  }

  return 1.65;
}

/**
 * Evalúa impacto corporal y zona espacial de Headshot según postura real del objetivo (0 allocs).
 */
export function evaluateProjectileHitZoneInto(
  out: ProjectileHitZoneResult,
  params: ProjectileHitZoneParams
): ProjectileHitZoneResult {
  const dx = Math.abs(params.projX - params.targetX);
  const fsm = params.targetFsm;

  let topOffset = 28;
  let bottomOffset = 28;
  let headTopOffset = 28;
  let headBottomOffset = 12;
  let headHalfW = 15;
  let headshotAllowed = true;

  if (fsm === PlayerFSMState.Crouch || fsm === PlayerFSMState.CrouchSlide) {
    topOffset = 17;
    bottomOffset = 17;
    headTopOffset = 17;
    headBottomOffset = 8;
    headHalfW = 13;
  } else if (
    fsm === PlayerFSMState.Roll ||
    fsm === PlayerFSMState.KnockedDown ||
    fsm === PlayerFSMState.GetUp ||
    fsm === PlayerFSMState.Dead
  ) {
    topOffset = 17;
    bottomOffset = 17;
    headshotAllowed = false;
  }

  const top = params.targetY - topOffset;
  const bottom = params.targetY + bottomOffset;

  if (dx >= 18 || params.projY < top || params.projY > bottom) {
    out.didHit = false;
    out.isHeadshot = false;
    out.damageMultiplier = 1.0;
    return out;
  }

  out.didHit = true;

  if (
    headshotAllowed &&
    dx <= headHalfW &&
    params.projY >= params.targetY - headTopOffset &&
    params.projY <= params.targetY - headBottomOffset
  ) {
    const mult = getHeadshotMultiplier(
      params.weaponType,
      params.ballisticType,
      params.isFlame,
      params.isExplosive
    );
    out.isHeadshot = mult > 1.0;
    out.damageMultiplier = mult;
    return out;
  }

  out.isHeadshot = false;
  out.damageMultiplier = 1.0;
  return out;
}

export interface MeleeCriticalResult {
  isCritical: boolean;
  damageMultiplier: number;
  label: string;
}

export function createMeleeCriticalScratch(): MeleeCriticalResult {
  return {
    isCritical: false,
    damageMultiplier: 1.0,
    label: '',
  };
}

/**
 * Crítico aéreo cuerpo a cuerpo: atacante en caída activa (`!onGround && velocityY > 140`),
 * ataque con daño real (`!allowZeroDamage`) y no bloqueado por guardia (`!isGuarded`).
 */
export function evaluateMeleeCriticalInto(
  out: MeleeCriticalResult,
  attacker: Pick<PlayerState, 'onGround' | 'velocityY'>,
  allowZeroDamage: boolean = false,
  isGuarded: boolean = false
): MeleeCriticalResult {
  if (!attacker.onGround && attacker.velocityY > 140 && !allowZeroDamage && !isGuarded) {
    out.isCritical = true;
    out.damageMultiplier = 1.35;
    out.label = '¡CRÍTICO!';
    return out;
  }
  out.isCritical = false;
  out.damageMultiplier = 1.0;
  out.label = '';
  return out;
}

export function evaluateMeleeCritical(
  attacker: Pick<PlayerState, 'onGround' | 'velocityY'>,
  allowZeroDamage: boolean = false,
  isGuarded: boolean = false
): MeleeCriticalResult {
  return evaluateMeleeCriticalInto(
    createMeleeCriticalScratch(),
    attacker,
    allowZeroDamage,
    isGuarded
  );
}

export type MeleeClashKind = 'none' | 'clash' | 'perfect_parry';

export interface MeleeClashResult {
  kind: MeleeClashKind;
  clashX: number;
  clashY: number;
  attackerKbX: number;
  defenderKbX: number;
  kbY: number;
  attackerStunTicks: number;
  defenderInvulnTicks: number;
  hitStopTicks: number;
}

export interface MeleeClashParams {
  attacker: PlayerState;
  target: PlayerState;
  allowZeroDamage: boolean;
  targetParryWindowActive: boolean;
  cooldownRemainingTicks: number;
  attackerActionAgeTicks?: number;
  targetActionAgeTicks?: number;
}

export function createMeleeClashScratch(): MeleeClashResult {
  return {
    kind: 'none',
    clashX: 0,
    clashY: 0,
    attackerKbX: 0,
    defenderKbX: 0,
    kbY: 0,
    attackerStunTicks: 0,
    defenderInvulnTicks: 0,
    hitStopTicks: 0,
  };
}

function isBladeParryWeapon(weaponType: WeaponType): boolean {
  return (
    weaponType === WeaponType.Katana ||
    weaponType === WeaponType.Sword ||
    weaponType === WeaponType.Machete ||
    weaponType === WeaponType.Knife ||
    weaponType === WeaponType.Axe ||
    weaponType === WeaponType.Chainsaw
  );
}

function isUnarmedOrBluntWeapon(weaponType: WeaponType): boolean {
  return (
    weaponType === WeaponType.Fists ||
    weaponType === WeaponType.Bat ||
    weaponType === WeaponType.Baton ||
    weaponType === WeaponType.ShockBaton ||
    weaponType === WeaponType.LeadPipe ||
    weaponType === WeaponType.Pipe ||
    weaponType === WeaponType.Hammer ||
    weaponType === WeaponType.Chair ||
    weaponType === WeaponType.Bottle ||
    weaponType === WeaponType.Chain ||
    weaponType === WeaponType.Whip ||
    weaponType === WeaponType.CueStick ||
    weaponType === WeaponType.Teapot ||
    weaponType === WeaponType.Pillow ||
    weaponType === WeaponType.Flagpole
  );
}

/**
 * Comprueba si el combatiente tiene activa una ventana melee justa para Clash o Parry Perfecto.
 * Combina la señal `isParryWindowActive` de Fase 3B (`CombatFXStore`) con las ventanas activas de ataque.
 */
export function isFighterActiveMeleeWindow(
  fighter: PlayerState,
  parryWindowActive: boolean
): boolean {
  if (parryWindowActive) return true;
  if (fighter.isMeleeComboAttacking && !fighter.meleeHasHit && (fighter.meleeAnimFrame ?? 0) <= 2) {
    return true;
  }
  if (fighter.isOneHandAttacking && !fighter.oneHandHasHit && (fighter.oneHandAnimFrame ?? 0) <= 2) {
    return true;
  }
  if (fighter.isSwordAttacking && !fighter.swordHasHit && (fighter.swordAnimFrame ?? 0) <= 2) {
    return true;
  }
  if (fighter.isTwoHandAttacking && !fighter.twoHandHasHit && (fighter.twoHandAnimFrame ?? 0) <= 2) {
    return true;
  }
  if (
    (fighter.rigbyActionAnim === 'melee1h' ||
      fighter.rigbyActionAnim === 'melee2h' ||
      fighter.rigbyActionAnim === 'unarmed') &&
    (fighter.rigbyActionElapsed ?? 0) <= 0.16
  ) {
    return true;
  }
  return false;
}

/**
 * Estima la edad en ticks (60 Hz) del ataque melee actual para distinguir Parry reactivo vs Clash simultáneo.
 */
export function getFighterMeleeActionAgeTicks(fighter: PlayerState): number {
  if (fighter.isMeleeComboAttacking) {
    return (fighter.meleeAnimFrame ?? 0) * 3 + (fighter.meleeAnimTimer ?? 0);
  }
  if (fighter.isOneHandAttacking) {
    return (fighter.oneHandAnimFrame ?? 0) * 3 + (fighter.oneHandAnimTimer ?? 0);
  }
  if (fighter.isSwordAttacking) {
    return (fighter.swordAnimFrame ?? 0) * 3 + (fighter.swordAnimTimer ?? 0);
  }
  if (fighter.isTwoHandAttacking) {
    return (fighter.twoHandAnimFrame ?? 0) * 3 + (fighter.twoHandAnimTimer ?? 0);
  }
  if (
    fighter.rigbyActionAnim === 'melee1h' ||
    fighter.rigbyActionAnim === 'melee2h' ||
    fighter.rigbyActionAnim === 'unarmed'
  ) {
    return Math.round((fighter.rigbyActionElapsed ?? 0) * 60);
  }
  return fighter.stateTicks;
}

/**
 * Clave numérica única sin allocations para pares de luchadores `(minId, maxId)`.
 */
export function makeFighterPairKey(idA: number, idB: number): number {
  const lo = idA < idB ? idA : idB;
  const hi = idA < idB ? idB : idA;
  return lo * 1024 + hi;
}

/**
 * Evalúa si un impacto cuerpo a cuerpo produce Clash simultáneo o Parry Perfecto (0 allocs).
 */
export function evaluateMeleeClashInto(
  out: MeleeClashResult,
  params: MeleeClashParams
): MeleeClashResult {
  out.kind = 'none';
  out.clashX = 0;
  out.clashY = 0;
  out.attackerKbX = 0;
  out.defenderKbX = 0;
  out.kbY = 0;
  out.attackerStunTicks = 0;
  out.defenderInvulnTicks = 0;
  out.hitStopTicks = 0;

  const { attacker, target } = params;
  if (!target.isAlive || target.isGrabbed || params.allowZeroDamage) {
    return out;
  }
  if (params.cooldownRemainingTicks > 0) {
    return out;
  }

  // Ambos combatientes deben enfrentarse mutuamente
  const attackerFacingDir = attacker.facingRight ? 1 : -1;
  const targetFacingDir = target.facingRight ? 1 : -1;
  const attackerFacesTarget = (target.x - attacker.x) * attackerFacingDir > 0;
  const targetFacesAttacker = (attacker.x - target.x) * targetFacingDir > 0;
  if (!attackerFacesTarget || !targetFacesAttacker) {
    return out;
  }

  if (!isFighterActiveMeleeWindow(target, params.targetParryWindowActive)) {
    return out;
  }

  const attackerAge =
    params.attackerActionAgeTicks !== undefined
      ? params.attackerActionAgeTicks
      : getFighterMeleeActionAgeTicks(attacker);
  const targetAge =
    params.targetActionAgeTicks !== undefined
      ? params.targetActionAgeTicks
      : getFighterMeleeActionAgeTicks(target);

  const attackerWeapon =
    attacker.isTwoHandAttacking && attacker.twoHandAttackWeapon
      ? attacker.twoHandAttackWeapon
      : attacker.equippedWeapon;
  const targetWeapon =
    target.isTwoHandAttacking && target.twoHandAttackWeapon
      ? target.twoHandAttackWeapon
      : target.equippedWeapon;

  const reactiveAdvantage = targetAge <= 8 && targetAge < attackerAge;
  const bladeAdvantage =
    isBladeParryWeapon(targetWeapon) && isUnarmedOrBluntWeapon(attackerWeapon);

  out.clashX = (attacker.x + target.x) * 0.5;
  out.clashY = (attacker.y + target.y) * 0.5 - 6;

  if (reactiveAdvantage || bladeAdvantage) {
    out.kind = 'perfect_parry';
    out.attackerKbX = -attackerFacingDir * 240;
    out.defenderKbX = attackerFacingDir * 45;
    out.kbY = -70;
    out.attackerStunTicks = 18;
    out.defenderInvulnTicks = 12;
    out.hitStopTicks = 7;
    return out;
  }

  out.kind = 'clash';
  out.attackerKbX = -attackerFacingDir * 210;
  out.defenderKbX = attackerFacingDir * 210;
  out.kbY = -55;
  out.attackerStunTicks = 0;
  out.defenderInvulnTicks = 0;
  out.hitStopTicks = 6;
  return out;
}
