// =============================================================
// TacticalEquipFSM.ts — Máquina de estados de desenfunde/enfunde táctico
// - Tecla M: Desenfunda/Enfunda arma cuerpo a cuerpo (melee)
// - Tecla N: Desenfunda/Enfunda arma de fuego (ranged)
// - Tecla C / V: Desenfunda/Enfunda arrojadiza (throwable)
// - Cambio cruzado: Ejecuta holstering (6f) -> swap -> drawing (6f)
// =============================================================

import { GrenadeInventory, GrenadeType, getTotalGrenades } from './GrenadeSystem';
import { PlayerFSMState, PlayerState, WeaponEquipState, WeaponSlotType } from './PlayerState';
import {
  WeaponType,
  getWeapon,
  isPistolWeapon,
  isRifleWeapon,
  isThrowableWeapon,
  isTwoHandWeapon,
} from './WeaponData';

export type TacticalCategory = 'melee' | 'ranged' | 'throwable';

export const TACTICAL_TRANSITION_FRAMES = 6;

export function getWeaponCategoryForKey(codeOrKey: string): TacticalCategory | null {
  switch (codeOrKey) {
    case 'KeyM':
    case 'm':
      return 'melee';
    case 'KeyN':
    case 'n':
      return 'ranged';
    case 'KeyC':
    case 'c':
    case 'KeyV':
    case 'v':
      return 'throwable';
    default:
      return null;
  }
}

export function getTacticalCategoryForWeapon(weaponType: WeaponType): TacticalCategory | null {
  if (weaponType === WeaponType.Fists) return null;
  if (isThrowableWeapon(weaponType)) return 'throwable';
  const data = getWeapon(weaponType);
  if (data.category === 'Firearm') return 'ranged';
  if (data.category === 'Melee') return 'melee';
  return null;
}

export function resolveIdleCarryEquipStatePure(fighter: PlayerState): WeaponEquipState {
  if (fighter.equippedWeapon === WeaponType.Fists) return 'holstered';
  if (fighter.equipState === 'drawing') return 'drawing';
  if (fighter.equipState === 'holstering') return 'holstering';
  if (fighter.isC4Planting) return 'planting_c4';
  if (fighter.isThrowing) return 'throwing';
  if (isThrowableWeapon(fighter.equippedWeapon)) return 'holding_throwable';
  if (fighter.isAiming) return 'aiming';
  return 'carrying';
}

export function applyWeaponCharacterState(fighter: PlayerState, weaponType: WeaponType): void {
  if (weaponType === WeaponType.Fists) {
    fighter.characterState = 'desarmado';
    fighter.weaponState = 'desarmado';
    return;
  }
  if (isThrowableWeapon(weaponType)) {
    fighter.characterState = 'arrojadiza';
    fighter.weaponState = 'arrojadiza';
    return;
  }
  if (isRifleWeapon(weaponType)) {
    fighter.characterState = 'arma_dos_manos';
    fighter.weaponState = 'rifle';
    return;
  }
  if (isPistolWeapon(weaponType)) {
    fighter.characterState = 'arma_una_mano';
    fighter.weaponState = 'pistola';
    return;
  }
  if (isTwoHandWeapon(weaponType)) {
    fighter.characterState = 'arma_dos_manos';
    fighter.weaponState = 'arma_dos_manos';
  } else {
    fighter.characterState = 'arma_una_mano';
    fighter.weaponState = 'arma_una_mano';
  }
}

function saveActiveFirearmAmmoToInventory(fighter: PlayerState): void {
  const inv = fighter.inventory;
  if (!inv) return;
  if (inv.activeSlot === 'handgun' && inv.handgun) {
    inv.handgun.ammo = fighter.ammo;
  } else if (inv.activeSlot === 'primary' && inv.primary) {
    inv.primary.ammo = fighter.ammo;
  }
}

function resolveCandidateForCategory(
  fighter: PlayerState,
  grenades: GrenadeInventory | undefined,
  category: TacticalCategory
): { weapon: WeaponType; slot: WeaponSlotType; ammo: number } | null {
  const inv = fighter.inventory;
  if (!inv) return null;

  if (category === 'melee') {
    if (inv.melee && inv.melee !== WeaponType.Fists) {
      return { weapon: inv.melee, slot: 'melee', ammo: 0 };
    }
    return null;
  }

  if (category === 'ranged') {
    if (inv.primary) {
      return { weapon: inv.primary.type, slot: 'primary', ammo: inv.primary.ammo };
    }
    if (inv.handgun) {
      return { weapon: inv.handgun.type, slot: 'handgun', ammo: inv.handgun.ammo };
    }
    return null;
  }

  // throwable
  if (!grenades || getTotalGrenades(grenades) <= 0) return null;
  let gType = grenades.activeType;
  if ((grenades.ammo[gType] || 0) <= 0) {
    const order = Object.keys(grenades.ammo) as GrenadeType[];
    const available = order.find((t) => (grenades.ammo[t] || 0) > 0);
    if (!available) return null;
    gType = available;
    grenades.activeType = available;
  }
  const wType = gType === GrenadeType.Molotov ? WeaponType.Molotov : WeaponType.Grenade;
  return { weapon: wType, slot: 'throwable', ammo: grenades.ammo[gType] || 0 };
}

export type TacticalToggleOutcome = 'drawing' | 'holstering' | 'switching' | 'empty' | 'blocked';

function canStartTacticalToggle(fighter: PlayerState): boolean {
  if (!fighter.isAlive || !fighter.inventory) return false;
  if (
    fighter.fsm === PlayerFSMState.Hitstun ||
    fighter.fsm === PlayerFSMState.KnockedDown ||
    fighter.fsm === PlayerFSMState.GetUp ||
    fighter.fsm === PlayerFSMState.Roll ||
    fighter.fsm === PlayerFSMState.Dead
  ) {
    return false;
  }
  if (
    fighter.isSwordAttacking ||
    fighter.isMeleeComboAttacking ||
    fighter.isOneHandAttacking ||
    fighter.isTwoHandAttacking ||
    fighter.isPistolShooting ||
    fighter.isRifleShooting ||
    fighter.isThrowing ||
    fighter.isC4Planting ||
    fighter.isGrappling ||
    fighter.isChargingHeavy
  ) {
    return false;
  }
  return true;
}

/**
 * Solicita desenfundar, enfundar o cambiar secuencialmente al arma de `targetCategory`.
 */
export function requestTacticalDrawToggle(
  fighter: PlayerState,
  grenades: GrenadeInventory | undefined,
  targetCategory: TacticalCategory
): TacticalToggleOutcome {
  if (!canStartTacticalToggle(fighter)) return 'blocked';

  const currentEquipped = fighter.equippedWeapon;
  const currentCategory = getTacticalCategoryForWeapon(currentEquipped);
  const isCurrentlyHolstered =
    fighter.equipState === 'holstered' || currentEquipped === WeaponType.Fists || currentCategory === null;

  // 1. Si está enfundando hacia otra arma y presionan la misma categoría pendiente -> cancelar pendiente (volver a enfundar)
  if (fighter.equipState === 'holstering' && fighter.pendingDrawWeapon) {
    const pendingCat = getTacticalCategoryForWeapon(fighter.pendingDrawWeapon);
    if (pendingCat === targetCategory) {
      fighter.pendingDrawWeapon = null;
      fighter.pendingDrawSlot = null;
      fighter.pendingDrawAmmo = undefined;
      return 'holstering';
    }
  }

  // 2. Si ya sostiene (o está desenfundando) un arma de la MISMA categoría -> enfundar (Holster)
  if (!isCurrentlyHolstered && currentCategory === targetCategory && fighter.equipState !== 'holstering') {
    saveActiveFirearmAmmoToInventory(fighter);
    fighter.isAiming = false;
    fighter.aimAngle = 0;
    fighter.fireHoldTicks = 0;
    fighter.weaponGuardTicks = 0;
    fighter.pendingDrawWeapon = null;
    fighter.pendingDrawSlot = null;
    fighter.pendingDrawAmmo = undefined;
    fighter.equipState = 'holstering';
    fighter.equipTransitionTicks = 0;
    fighter.drawVfxTicks = 0;
    return 'holstering';
  }

  // Resolver candidato en inventario para esa categoría
  const candidate = resolveCandidateForCategory(fighter, grenades, targetCategory);
  if (!candidate) {
    return 'empty';
  }

  // 3. Si está desarmado / holstered -> desenfundado directo de 6 cuadros
  if (isCurrentlyHolstered) {
    saveActiveFirearmAmmoToInventory(fighter);
    fighter.inventory!.activeSlot = candidate.slot;
    fighter.equippedWeapon = candidate.weapon;
    fighter.ammo = candidate.ammo;
    fighter.isAiming = false;
    fighter.aimAngle = 0;
    fighter.fireHoldTicks = 0;
    fighter.weaponGuardTicks = 0;
    fighter.pendingDrawWeapon = null;
    fighter.pendingDrawSlot = null;
    fighter.pendingDrawAmmo = undefined;
    fighter.equipState = 'drawing';
    fighter.equipTransitionTicks = 0;
    fighter.drawVfxTicks = 0;
    fighter.drawSoundPlayed = false;
    fighter.weaponPickupAnimTicks = 6;
    applyWeaponCharacterState(fighter, candidate.weapon);
    return 'drawing';
  }

  // 4. Si tiene otra arma desenfundada -> encolar Holstering (6f) seguido de Drawing (6f)
  saveActiveFirearmAmmoToInventory(fighter);
  fighter.isAiming = false;
  fighter.aimAngle = 0;
  fighter.fireHoldTicks = 0;
  fighter.weaponGuardTicks = 0;
  fighter.pendingDrawWeapon = candidate.weapon;
  fighter.pendingDrawSlot = candidate.slot;
  fighter.pendingDrawAmmo = candidate.ammo;
  if (fighter.equipState !== 'holstering') {
    fighter.equipState = 'holstering';
    fighter.equipTransitionTicks = 0;
  }
  fighter.drawVfxTicks = 0;
  return 'switching';
}

export interface StepTacticalEquipResult {
  shouldPlayDrawVfx: boolean;
  shouldPlayDrawSound: boolean;
  completedSwapToWeapon?: WeaponType;
  completedHolsterToFists?: boolean;
}

/**
 * Avanza la máquina de estados `drawing` / `holstering` en un tick (6 cuadros cada fase).
 */
export function stepTacticalEquipFSM(fighter: PlayerState): StepTacticalEquipResult {
  const result: StepTacticalEquipResult = {
    shouldPlayDrawVfx: false,
    shouldPlayDrawSound: false,
  };

  if ((fighter.drawVfxTicks || 0) > 0) {
    fighter.drawVfxTicks = (fighter.drawVfxTicks || 0) - 1;
  }
  if ((fighter.bodyRecoilTicks || 0) > 0) {
    fighter.bodyRecoilTicks = (fighter.bodyRecoilTicks || 0) - 1;
  }
  if ((fighter.unarmedGuardTicks || 0) > 0) {
    fighter.unarmedGuardTicks = (fighter.unarmedGuardTicks || 0) - 1;
  }

  if (fighter.equipState === 'drawing') {
    const ticks = fighter.equipTransitionTicks ?? 0;
    if (ticks === 2) {
      result.shouldPlayDrawVfx = true;
      if (!fighter.drawSoundPlayed) {
        fighter.drawSoundPlayed = true;
        result.shouldPlayDrawSound = true;
      }
    }
    fighter.equipTransitionTicks = ticks + 1;
    if (fighter.equipTransitionTicks >= TACTICAL_TRANSITION_FRAMES) {
      fighter.equipTransitionTicks = 0;
      fighter.equipState = resolveIdleCarryEquipStatePure({ ...fighter, equipState: undefined });
    }
    return result;
  }

  if (fighter.equipState === 'holstering') {
    const ticks = (fighter.equipTransitionTicks ?? 0) + 1;
    fighter.equipTransitionTicks = ticks;
    if (ticks >= TACTICAL_TRANSITION_FRAMES) {
      fighter.equipTransitionTicks = 0;
      const pendingWeapon = fighter.pendingDrawWeapon;
      const pendingSlot = fighter.pendingDrawSlot;
      const pendingAmmo = fighter.pendingDrawAmmo;

      if (pendingWeapon && pendingSlot && fighter.inventory) {
        fighter.pendingDrawWeapon = null;
        fighter.pendingDrawSlot = null;
        fighter.pendingDrawAmmo = undefined;
        fighter.inventory.activeSlot = pendingSlot;
        fighter.equippedWeapon = pendingWeapon;
        fighter.ammo = pendingAmmo ?? 0;
        fighter.equipState = 'drawing';
        fighter.equipTransitionTicks = 0;
        fighter.drawVfxTicks = 0;
        fighter.drawSoundPlayed = false;
        fighter.weaponPickupAnimTicks = 6;
        applyWeaponCharacterState(fighter, pendingWeapon);
        result.completedSwapToWeapon = pendingWeapon;
      } else {
        fighter.pendingDrawWeapon = null;
        fighter.pendingDrawSlot = null;
        fighter.pendingDrawAmmo = undefined;
        fighter.equippedWeapon = WeaponType.Fists;
        fighter.ammo = 0;
        if (fighter.inventory) {
          fighter.inventory.activeSlot = 'melee';
        }
        fighter.equipState = 'holstered';
        applyWeaponCharacterState(fighter, WeaponType.Fists);
        result.completedHolsterToFists = true;
      }
    }
    return result;
  }

  if (fighter.equippedWeapon !== WeaponType.Fists && (!fighter.equipState || fighter.equipState === 'holstered')) {
    fighter.equipState = isThrowableWeapon(fighter.equippedWeapon) ? 'holding_throwable' : 'carrying';
  } else if (fighter.equippedWeapon === WeaponType.Fists) {
    fighter.equipState = 'holstered';
  }

  return result;
}
