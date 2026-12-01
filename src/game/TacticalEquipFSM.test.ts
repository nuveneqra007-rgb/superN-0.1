import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayerState } from './PlayerState';
import { WeaponType } from './WeaponData';
import { GrenadeType, createGrenadeInventory, GRENADE_MAX_CAPACITY } from './GrenadeSystem';
import {
  TACTICAL_TRANSITION_FRAMES,
  getWeaponCategoryForKey,
  getTacticalCategoryForWeapon,
  requestTacticalDrawToggle,
  stepTacticalEquipFSM,
} from './TacticalEquipFSM';

describe('TacticalEquipFSM — Desenfundado y Enfundado Táctico (M / N / C / V)', () => {
  it('mapea teclas M, N, C y V a sus categorías tácticas exactas', () => {
    assert.equal(getWeaponCategoryForKey('KeyM'), 'melee');
    assert.equal(getWeaponCategoryForKey('m'), 'melee');
    assert.equal(getWeaponCategoryForKey('KeyN'), 'ranged');
    assert.equal(getWeaponCategoryForKey('n'), 'ranged');
    assert.equal(getWeaponCategoryForKey('KeyC'), 'throwable');
    assert.equal(getWeaponCategoryForKey('c'), 'throwable');
    assert.equal(getWeaponCategoryForKey('KeyV'), 'throwable');
    assert.equal(getWeaponCategoryForKey('v'), 'throwable');
    assert.equal(getWeaponCategoryForKey('KeyF'), null);
    assert.equal(getWeaponCategoryForKey('KeyG'), null);
  });

  it('el luchador inicia desarmado (holstered, Puños) incluso con inventario lleno', () => {
    const p = createPlayerState(1, 'NINJA', false, 100, 400);
    p.inventory = {
      melee: WeaponType.Katana,
      handgun: { type: WeaponType.Pistol, ammo: 12 },
      primary: null,
      activeSlot: 'melee',
    };
    assert.equal(p.equippedWeapon, WeaponType.Fists);
    assert.equal(p.equipState, 'holstered');
    assert.equal(getTacticalCategoryForWeapon(p.equippedWeapon), null);
  });

  it('tecla M desenfunda Katana en 6 cuadros (VFX+sonido en cuadro 3) y volver a pulsar M la guarda', () => {
    const p = createPlayerState(1, 'GYMRAT', false, 100, 400);
    p.inventory = {
      melee: WeaponType.Katana,
      handgun: { type: WeaponType.Pistol, ammo: 12 },
      primary: null,
      activeSlot: 'melee',
    };

    const drawOutcome = requestTacticalDrawToggle(p, undefined, 'melee');
    assert.equal(drawOutcome, 'drawing');
    assert.equal(p.equippedWeapon, WeaponType.Katana);
    assert.equal(p.equipState, 'drawing');

    let vfxCount = 0;
    let soundCount = 0;
    for (let i = 0; i < TACTICAL_TRANSITION_FRAMES; i++) {
      const step = stepTacticalEquipFSM(p);
      if (step.shouldPlayDrawVfx) {
        vfxCount++;
        assert.equal(i, 2, 'VFX debe disparar exactamente en el cuadro 3 (tick 2)');
      }
      if (step.shouldPlayDrawSound) soundCount++;
    }
    assert.equal(vfxCount, 1);
    assert.equal(soundCount, 1);
    assert.equal(p.equipState, 'carrying');
    assert.equal(p.equippedWeapon, WeaponType.Katana);

    // Pulsar M de nuevo -> Enfundar (Holster) en 6 cuadros -> vuelve a Puños
    const holsterOutcome = requestTacticalDrawToggle(p, undefined, 'melee');
    assert.equal(holsterOutcome, 'holstering');
    assert.equal(p.equipState, 'holstering');

    for (let i = 0; i < TACTICAL_TRANSITION_FRAMES - 1; i++) {
      stepTacticalEquipFSM(p);
      assert.equal(p.equipState, 'holstering');
    }
    const lastStep = stepTacticalEquipFSM(p);
    assert.equal(lastStep.completedHolsterToFists, true);
    assert.equal(p.equipState, 'holstered');
    assert.equal(p.equippedWeapon, WeaponType.Fists);
  });

  it('cambio cruzado (Katana -> N Pistola) ejecuta holstering (6f) y luego drawing (6f) secuencialmente', () => {
    const p = createPlayerState(1, 'SANTA', false, 100, 400);
    p.inventory = {
      melee: WeaponType.Katana,
      handgun: { type: WeaponType.Pistol, ammo: 14 },
      primary: null,
      activeSlot: 'melee',
    };
    const grenades = createGrenadeInventory(GRENADE_MAX_CAPACITY, GrenadeType.Frag, 2);

    // Sacar Katana primero
    assert.equal(requestTacticalDrawToggle(p, grenades, 'melee'), 'drawing');
    for (let i = 0; i < TACTICAL_TRANSITION_FRAMES; i++) stepTacticalEquipFSM(p);
    assert.equal(p.equipState, 'carrying');
    assert.equal(p.equippedWeapon, WeaponType.Katana);

    // Presionar N mientras sostiene Katana -> Holstering secuencial
    const switchOutcome = requestTacticalDrawToggle(p, grenades, 'ranged');
    assert.equal(switchOutcome, 'switching');
    assert.equal(p.equipState, 'holstering');
    assert.equal(p.pendingDrawWeapon, WeaponType.Pistol);

    // Durante los primeros 5 ticks sigue enfundando Katana
    for (let i = 0; i < TACTICAL_TRANSITION_FRAMES - 1; i++) {
      const res = stepTacticalEquipFSM(p);
      assert.equal(res.completedSwapToWeapon, undefined);
      assert.equal(p.equipState, 'holstering');
    }

    // Tick 6 completa holster y comienza drawing de Pistola
    const swapTick = stepTacticalEquipFSM(p);
    assert.equal(swapTick.completedSwapToWeapon, WeaponType.Pistol);
    assert.equal(p.equippedWeapon, WeaponType.Pistol);
    assert.equal(p.ammo, 14);
    assert.equal(p.equipState, 'drawing');
    assert.equal(p.pendingDrawWeapon, null);

    // 6 ticks después termina drawing -> carrying Pistol
    let sawDrawVfx = false;
    for (let i = 0; i < TACTICAL_TRANSITION_FRAMES; i++) {
      const res = stepTacticalEquipFSM(p);
      if (res.shouldPlayDrawVfx) sawDrawVfx = true;
    }
    assert.equal(sawDrawVfx, true);
    assert.equal(p.equipState, 'carrying');
  });

  it('tecla C/V desenfunda granada/molotov del inventario y vuelve a guardarla al pulsar de nuevo', () => {
    const p = createPlayerState(1, 'NINJA', false, 100, 400);
    p.inventory = {
      melee: WeaponType.Fists,
      handgun: null,
      primary: null,
      activeSlot: 'melee',
    };
    const emptyGrenades = createGrenadeInventory(GRENADE_MAX_CAPACITY, GrenadeType.Frag, 0);
    assert.equal(requestTacticalDrawToggle(p, emptyGrenades, 'throwable'), 'empty');

    const grenades = createGrenadeInventory(GRENADE_MAX_CAPACITY, GrenadeType.Molotov, 2);
    assert.equal(requestTacticalDrawToggle(p, grenades, 'throwable'), 'drawing');
    for (let i = 0; i < TACTICAL_TRANSITION_FRAMES; i++) stepTacticalEquipFSM(p);
    assert.equal(p.equippedWeapon, WeaponType.Molotov);
    assert.equal(p.equipState, 'holding_throwable');

    assert.equal(requestTacticalDrawToggle(p, grenades, 'throwable'), 'holstering');
    for (let i = 0; i < TACTICAL_TRANSITION_FRAMES; i++) stepTacticalEquipFSM(p);
    assert.equal(p.equippedWeapon, WeaponType.Fists);
    assert.equal(p.equipState, 'holstered');
  });
});
