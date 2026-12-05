import test from 'node:test';
import assert from 'node:assert/strict';
import { WeaponType } from '../WeaponData';
import {
  getShellCasingKind,
  MAX_SHELL_CASINGS,
  ShellCasing,
  spawnShellCasing,
  stepShellCasings,
} from './shellCasings';
import {
  computeCalibratedHitStop,
  computeFirearmCameraKick,
  computeFlinchTransform,
} from './feelConfig';

test('F7.1 getShellCasingKind distingue armas con casquillo y excluye Bow/Lazer/Flamethrower/Bazooka', () => {
  assert.equal(getShellCasingKind(WeaponType.Pistol), 'brass_small');
  assert.equal(getShellCasingKind(WeaponType.Assault), 'brass_rifle');
  assert.equal(getShellCasingKind(WeaponType.M60), 'brass_heavy');
  assert.equal(getShellCasingKind(WeaponType.Shotgun), 'shotgun_red');
  assert.equal(getShellCasingKind(WeaponType.DarkShotgun), 'shotgun_dark');

  assert.equal(getShellCasingKind(WeaponType.Bow), null);
  assert.equal(getShellCasingKind(WeaponType.Lazer), null);
  assert.equal(getShellCasingKind(WeaponType.Flamethrower), null);
  assert.equal(getShellCasingKind(WeaponType.Bazooka), null);
  assert.equal(getShellCasingKind(WeaponType.Fists), null);
});

test('F7.1 spawnShellCasing y stepShellCasings rebotan contra plataformas, disparan clink y respetan pool cap', () => {
  const casings: ShellCasing[] = [];
  const fixedRng = () => 0.5;

  const spawned = spawnShellCasing(casings, {
    x: 200,
    y: 300,
    facingRight: true,
    weaponType: WeaponType.Shotgun,
    rng: fixedRng,
  });
  assert.ok(spawned, 'Shotgun debe expulsar cartucho');
  assert.ok(spawned!.vx < 0, 'Mirando a la derecha el casquillo sale hacia atrás (vx < 0)');
  assert.ok(spawned!.vy < 0, 'El casquillo sale hacia arriba inicialmente');

  let clinkCount = 0;
  const platforms = [{ x: 0, y: 340, w: 600, h: 20 }];
  for (let tick = 0; tick < 120; tick++) {
    stepShellCasings(casings, platforms, 1 / 60, () => {
      clinkCount++;
    });
  }
  assert.equal(clinkCount, 1, 'El sonido clink se dispara exactamente en el primer rebote');
  assert.ok(casings[0].bounces >= 1, 'El casquillo debe haber rebotado al menos una vez');
  assert.ok(casings[0].y <= 340, 'El casquillo no atraviesa la plataforma');

  // Pool cap PC (70)
  for (let i = 0; i < MAX_SHELL_CASINGS + 25; i++) {
    spawnShellCasing(casings, {
      x: 200,
      y: 300,
      facingRight: true,
      weaponType: WeaponType.M60,
      rng: fixedRng,
    });
  }
  assert.equal(casings.length, MAX_SHELL_CASINGS, 'El pool de casquillos nunca supera MAX_SHELL_CASINGS');

  // Pool cap móvil (35) + settled detiene movimiento/colisiones
  const mobileCasings: ShellCasing[] = [];
  for (let i = 0; i < 60; i++) {
    spawnShellCasing(mobileCasings, {
      x: 180,
      y: 300,
      facingRight: true,
      weaponType: WeaponType.Uzi,
      rng: fixedRng,
      maxCasings: 35,
    });
  }
  assert.equal(mobileCasings.length, 35, 'En móvil el pool de casquillos nunca supera 35');

  const settledTest: ShellCasing[] = [];
  spawnShellCasing(settledTest, {
    x: 200,
    y: 335,
    facingRight: true,
    weaponType: WeaponType.Pistol,
    rng: fixedRng,
  });
  for (let tick = 0; tick < 180; tick++) {
    stepShellCasings(settledTest, platforms, 1 / 60);
  }
  assert.equal(settledTest[0].settled, true, 'El casquillo entra en estado settled');
  const frozenX = settledTest[0].x;
  const frozenY = settledTest[0].y;
  // Incluso sin plataformas, un casquillo settled no recalcula física ni colisiones
  stepShellCasings(settledTest, [], 1 / 60);
  assert.equal(settledTest[0].x, frozenX);
  assert.equal(settledTest[0].y, frozenY);
});

test('F7.2-F7.3 Calibración de CameraKick, HitStop/KO y Flinch visual', () => {
  const pistolKick = computeFirearmCameraKick(WeaponType.Pistol, 1, 0, false);
  const shotgunKick = computeFirearmCameraKick(WeaponType.Shotgun, 1, 0, false);
  const santaShotgunKick = computeFirearmCameraKick(WeaponType.Shotgun, 1, 0, true);

  assert.ok(pistolKick.kickX < 0, 'Disparar a la derecha patea la cámara a la izquierda');
  assert.ok(Math.abs(shotgunKick.kickX) > Math.abs(pistolKick.kickX), 'Escopeta patea más que pistola');
  assert.ok(Math.abs(santaShotgunKick.kickX) < Math.abs(shotgunKick.kickX), 'Santaclo Heavy Arsenal tiene menos kick');

  const uziStop = computeCalibratedHitStop({ weaponType: WeaponType.Uzi, isKO: false });
  const sniperStop = computeCalibratedHitStop({ weaponType: WeaponType.Sniper, isKO: false });
  const koStop = computeCalibratedHitStop({ weaponType: WeaponType.Pistol, isKO: true });
  assert.equal(uziStop.hitStopTicks, 1);
  assert.equal(sniperStop.hitStopTicks, 4);
  assert.equal(koStop.hitStopTicks, 6);
  assert.equal(koStop.koSlowMoTicks, 18);

  const flinch = computeFlinchTransform({
    hitstunTicks: 10,
    hitFlashTicks: 2,
    facingRight: true,
    lastHitDir: -1,
  });
  assert.equal(flinch.showWhiteFlash, true);
  assert.ok(flinch.tiltRad < 0 && flinch.offsetX < 0, 'Golpe desde la derecha inclina hacia atrás');
});
