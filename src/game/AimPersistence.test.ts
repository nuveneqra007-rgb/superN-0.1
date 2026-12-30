import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayerState, PlayerFSMState } from './PlayerState';
import { WeaponType } from './WeaponData';
import { clampAimAngle } from './WeaponKinematics';
import {
  clearFighterLockedAim,
  isAimPersistableWeapon,
  lockFighterAim,
  resolveEffectiveAimState,
  shouldReleaseLockedAim,
} from './AimPersistence';

test('isAimPersistableWeapon distingue armas apuntables de puños, melee y arrojadizas', () => {
  assert.equal(isAimPersistableWeapon(WeaponType.Pistol), true);
  assert.equal(isAimPersistableWeapon(WeaponType.SMG), true);
  assert.equal(isAimPersistableWeapon(WeaponType.Assault), true);
  assert.equal(isAimPersistableWeapon(WeaponType.Sniper), true);
  assert.equal(isAimPersistableWeapon(WeaponType.Shotgun), true);
  assert.equal(isAimPersistableWeapon(WeaponType.Bow), true);
  assert.equal(isAimPersistableWeapon(WeaponType.Bazooka), true);
  assert.equal(isAimPersistableWeapon(WeaponType.GLauncher), true);
  assert.equal(isAimPersistableWeapon(WeaponType.Flamethrower), true);
  assert.equal(isAimPersistableWeapon(WeaponType.Lazer), true);
  assert.equal(isAimPersistableWeapon(WeaponType.FlareGun), true);

  assert.equal(isAimPersistableWeapon(WeaponType.Fists), false);
  assert.equal(isAimPersistableWeapon(WeaponType.Katana), false);
  assert.equal(isAimPersistableWeapon(WeaponType.Chainsaw), false);
  assert.equal(isAimPersistableWeapon(WeaponType.Bat), false);
  assert.equal(isAimPersistableWeapon(WeaponType.Grenade), false);
  assert.equal(isAimPersistableWeapon(WeaponType.Molotov), false);
  assert.equal(isAimPersistableWeapon(WeaponType.C4), false);
});

test('lockFighterAim fija ángulo acotado y orientación extrema incluso tras soltar la tecla de apuntado', () => {
  const p = createPlayerState(1, 'NINJA', false, 240, 440);
  p.equippedWeapon = WeaponType.Assault;
  p.facingRight = true;

  // Fijar mira hacia arriba-izquierda en ángulo extremo
  lockFighterAim(p, -1.25, false);
  assert.equal(p.hasLockedAim, true);
  assert.equal(p.lockedAimAngle, clampAimAngle(-1.25));
  assert.equal(p.lockedAimFacingRight, false);
  assert.equal(p.aimAngle, clampAimAngle(-1.25));
  assert.equal(p.aimFacingRight, false);

  // Soltar apuntado activo: la mira fija pasiva debe persistir sin bloquear movimiento
  p.isAiming = false;
  const passive = resolveEffectiveAimState(p);
  assert.equal(passive.isAimHeld, false);
  assert.equal(passive.hasLockedAim, true);
  assert.equal(passive.isAimVisualActive, true);
  assert.equal(passive.aimAngle, clampAimAngle(-1.25));
  assert.equal(passive.aimFacingRight, false);

  // Fijar ángulo excesivo debe acotarse con clampAimAngle
  lockFighterAim(p, 2.9, true);
  assert.equal(p.lockedAimAngle, clampAimAngle(2.9));
  assert.equal(p.lockedAimFacingRight, true);
});

test('resolveEffectiveAimState prioriza aimAngle activo cuando isAiming es true y limpia con clearFighterLockedAim', () => {
  const p = createPlayerState(1, 'NINJA', false, 240, 440);
  p.equippedWeapon = WeaponType.Pistol;
  lockFighterAim(p, 0.85, false);

  p.isAiming = true;
  p.aimAngle = -0.6;
  p.aimFacingRight = true;
  const active = resolveEffectiveAimState(p);
  assert.equal(active.isAimHeld, true);
  assert.equal(active.hasLockedAim, true);
  assert.equal(active.isAimVisualActive, true);
  assert.equal(active.aimAngle, clampAimAngle(-0.6));
  assert.equal(active.aimFacingRight, true);

  clearFighterLockedAim(p);
  p.isAiming = false;
  assert.equal(p.hasLockedAim, false);
  assert.equal(p.lockedAimAngle, undefined);
  assert.equal(p.lockedAimFacingRight, undefined);
  assert.equal(p.aimAngle, 0);
  assert.equal(p.aimFacingRight, undefined);

  const cleared = resolveEffectiveAimState(p);
  assert.equal(cleared.isAimHeld, false);
  assert.equal(cleared.hasLockedAim, false);
  assert.equal(cleared.isAimVisualActive, false);
  assert.equal(cleared.aimAngle, 0);
  assert.equal(cleared.aimFacingRight, p.facingRight);
});

test('shouldReleaseLockedAim libera la mira al cambiar de arma, equipar melee/arrojadiza o entrar en estados disruptivos', () => {
  const p = createPlayerState(1, 'NINJA', false, 240, 440);
  p.equippedWeapon = WeaponType.Sniper;
  lockFighterAim(p, -0.9, true);

  // Estado normal caminando/corriendo/saltando NO libera la mira (run-and-gun)
  p.fsm = PlayerFSMState.Walk;
  assert.equal(shouldReleaseLockedAim(p, WeaponType.Sniper), false);
  p.fsm = PlayerFSMState.Run;
  assert.equal(shouldReleaseLockedAim(p, WeaponType.Sniper), false);
  p.fsm = PlayerFSMState.Jump;
  assert.equal(shouldReleaseLockedAim(p, WeaponType.Sniper), false);
  p.fsm = PlayerFSMState.Shoot;
  assert.equal(shouldReleaseLockedAim(p, WeaponType.Sniper), false);

  // Cambio de arma libera la mira
  assert.equal(shouldReleaseLockedAim(p, WeaponType.Pistol), true);

  // Estados disruptivos liberan la mira
  for (const state of [
    PlayerFSMState.Roll,
    PlayerFSMState.KnockedDown,
    PlayerFSMState.GetUp,
    PlayerFSMState.Hitstun,
    PlayerFSMState.Dead,
  ]) {
    p.fsm = state;
    assert.equal(shouldReleaseLockedAim(p, WeaponType.Sniper), true, `Expected release in FSM ${state}`);
    assert.equal(resolveEffectiveAimState(p).hasLockedAim, false, `Expected inactive lock in FSM ${state}`);
  }

  // Agarre libera la mira
  p.fsm = PlayerFSMState.Idle;
  p.isGrappling = true;
  assert.equal(shouldReleaseLockedAim(p, WeaponType.Sniper), true);
  p.isGrappling = false;

  // Muerte libera la mira
  p.isAlive = false;
  assert.equal(shouldReleaseLockedAim(p, WeaponType.Sniper), true);
  p.isAlive = true;

  // Arma melee o puños libera la mira
  p.equippedWeapon = WeaponType.Katana;
  assert.equal(shouldReleaseLockedAim(p, WeaponType.Katana), true);
  assert.equal(resolveEffectiveAimState(p).isAimVisualActive, false);

  p.equippedWeapon = WeaponType.Fists;
  assert.equal(shouldReleaseLockedAim(p, WeaponType.Fists), true);
});
