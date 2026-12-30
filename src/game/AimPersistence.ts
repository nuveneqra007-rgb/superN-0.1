// =============================================================
// AimPersistence.ts — Lógica pura de mira fija persistente (PC P1/P2 + Móvil)
// Mantiene el ángulo y la dirección de apuntado entre disparos y en movimiento
// hasta que el luchador cambia de arma, rueda, recibe hitstun/derribo o muere.
// =============================================================

import { PlayerFSMState, PlayerState } from './PlayerState';
import { WeaponDatabase, WeaponType } from './WeaponData';
import { clampAimAngle } from './WeaponKinematics';

export interface EffectiveAimState {
  /** true solo mientras el jugador mantiene activamente el control de apuntado */
  isAimHeld: boolean;
  /** true cuando existe una mira fijada persistente válida para el estado/arma actual */
  hasLockedAim: boolean;
  /** true si el arma, brazos IK, torso y puntero visual deben renderizarse en postura de mira */
  isAimVisualActive: boolean;
  /** Ángulo efectivo en radianes (acotado con clampAimAngle) */
  aimAngle: number;
  /** Orientación horizontal efectiva para el apuntado */
  aimFacingRight: boolean;
}

/**
 * Determina si el arma equipada soporta apuntado direccional persistente
 * (pistolas, SMGs, rifles, DMR, escopetas, francotirador, arco, bazooka,
 * lanzagranadas, lanzallamas, láser, pistola de bengalas).
 * Retorna false para puños, armas cuerpo a cuerpo y arrojadizas.
 */
export function isAimPersistableWeapon(
  weaponType: WeaponType | string | null | undefined
): boolean {
  if (
    !weaponType ||
    weaponType === WeaponType.Fists ||
    weaponType === 'Fist' ||
    weaponType === 'None'
  ) {
    return false;
  }
  const wpn = WeaponDatabase[weaponType as WeaponType];
  return Boolean(wpn && wpn.category === 'Firearm');
}

/**
 * Fija la mira del luchador en el ángulo (acotado) y orientación horizontal dados.
 * Sincroniza tanto los campos de persistencia como `aimAngle` y `aimFacingRight`.
 */
export function lockFighterAim(
  fighter: PlayerState,
  aimAngle: number,
  aimFacingRight: boolean
): void {
  const clamped = clampAimAngle(Number.isFinite(aimAngle) ? aimAngle : 0);
  fighter.hasLockedAim = true;
  fighter.lockedAimAngle = clamped;
  fighter.lockedAimFacingRight = aimFacingRight;
  fighter.aimAngle = clamped;
  fighter.aimFacingRight = aimFacingRight;
}

/**
 * Libera completamente la mira persistente y restablece el ángulo de apuntado al centro.
 */
export function clearFighterLockedAim(fighter: PlayerState): void {
  fighter.hasLockedAim = false;
  fighter.lockedAimAngle = undefined;
  fighter.lockedAimFacingRight = undefined;
  fighter.aimAngle = 0;
  fighter.aimFacingRight = undefined;
}

/**
 * Indica si la mira fijada debe liberarse debido al estado actual del luchador
 * o a un cambio/descarte de arma.
 */
export function shouldReleaseLockedAim(
  fighter: PlayerState,
  prevWeapon?: WeaponType
): boolean {
  if (!fighter.isAlive) {
    return true;
  }
  if (
    fighter.fsm === PlayerFSMState.Dead ||
    fighter.fsm === PlayerFSMState.KnockedDown ||
    fighter.fsm === PlayerFSMState.GetUp ||
    fighter.fsm === PlayerFSMState.Roll ||
    fighter.fsm === PlayerFSMState.Hitstun
  ) {
    return true;
  }
  if (fighter.isGrappling) {
    return true;
  }
  if (prevWeapon !== undefined && prevWeapon !== fighter.equippedWeapon) {
    return true;
  }
  if (!isAimPersistableWeapon(fighter.equippedWeapon)) {
    return true;
  }
  return false;
}

/**
 * Resuelve el estado efectivo de apuntado (activo vs fijado pasivo) para física,
 * disparo, orientación del cuerpo, brazos 2-Bone IK y puntero de mira.
 */
export function resolveEffectiveAimState(fighter: PlayerState): EffectiveAimState {
  const blocked =
    !fighter.isAlive ||
    fighter.fsm === PlayerFSMState.Dead ||
    fighter.fsm === PlayerFSMState.KnockedDown ||
    fighter.fsm === PlayerFSMState.GetUp ||
    fighter.fsm === PlayerFSMState.Roll ||
    fighter.fsm === PlayerFSMState.Hitstun ||
    Boolean(fighter.isGrappling) ||
    !isAimPersistableWeapon(fighter.equippedWeapon);

  if (blocked) {
    return {
      isAimHeld: false,
      hasLockedAim: false,
      isAimVisualActive: false,
      aimAngle: 0,
      aimFacingRight: fighter.facingRight,
    };
  }

  const isAimHeld = Boolean(fighter.isAiming);
  const hasLockedAim = Boolean(fighter.hasLockedAim);
  const isAimVisualActive = isAimHeld || hasLockedAim;

  if (!isAimVisualActive) {
    return {
      isAimHeld: false,
      hasLockedAim: false,
      isAimVisualActive: false,
      aimAngle: 0,
      aimFacingRight: fighter.facingRight,
    };
  }

  const rawAngle = isAimHeld
    ? (fighter.aimAngle ?? fighter.lockedAimAngle ?? 0)
    : (fighter.lockedAimAngle ?? fighter.aimAngle ?? 0);

  const aimFacingRight = isAimHeld
    ? (fighter.aimFacingRight ?? fighter.lockedAimFacingRight ?? fighter.facingRight)
    : (fighter.lockedAimFacingRight ?? fighter.aimFacingRight ?? fighter.facingRight);

  return {
    isAimHeld,
    hasLockedAim,
    isAimVisualActive: true,
    aimAngle: clampAimAngle(Number.isFinite(rawAngle) ? rawAngle : 0),
    aimFacingRight,
  };
}
