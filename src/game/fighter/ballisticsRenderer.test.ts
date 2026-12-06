// ==============================================================================
// ballisticsRenderer.test.ts — Pruebas unitarias de fuego automático continuo
// y renderizado balístico/fogonazos realistas (sin colores neón ni shadowBlur)
// ==============================================================================

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getAutoFireIntervalTicks,
  isAutomaticFirearm,
  isBallisticAutoFirearm,
  WeaponType,
} from '../WeaponData';
import { fireWeaponProjectiles } from '../WeaponFireSystem';
import {
  getBallisticVisualStyle,
  MuzzleFlashEffect,
  renderBallisticProjectile,
  renderMuzzleFlashes,
  spawnMuzzleFlash,
  stepMuzzleFlashes,
} from './ballisticsRenderer';

/**
 * Verifica que un color hex pertenezca a una paleta balística realista cálida/metálica/neutra
 * (sin azules, verdes, morados, rosas ni cianes neón).
 */
function isRealisticBallisticHex(hex: string): boolean {
  const match = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return false;
  const val = parseInt(match[1], 16);
  const r = (val >> 16) & 0xff;
  const g = (val >> 8) & 0xff;
  const b = val & 0xff;

  // Neutros/metálicos/blancos/humo (R, G y B equilibrados)
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  if (maxC - minC <= 32) return true;

  // Paleta cálida realista (latón, oro, ámbar, naranja pólvora, blanco-caliente, brasa roja):
  // Rojo siempre dominante o igual que verde, y azul nunca supera a rojo ni a verde en tonos saturados
  return r >= g && r >= b && b <= g;
}

describe('Fuego Automático Continuo Real (60 Hz)', () => {
  const EXPECTED_AUTO_INTERVALS: [WeaponType, number][] = [
    [WeaponType.Uzi, 4],
    [WeaponType.SilencedUzi, 4],
    [WeaponType.MachinePistol, 4],
    [WeaponType.SMG, 5],
    [WeaponType.MP50, 5],
    [WeaponType.TommyGun, 5],
    [WeaponType.Assault, 6],
    [WeaponType.Rifle, 6],
    [WeaponType.M60, 6],
    [WeaponType.Carbine, 7],
  ];

  const STRICT_SEMI_AUTO_FIREARMS: WeaponType[] = [
    WeaponType.Pistol,
    WeaponType.Pistol45,
    WeaponType.SilencedPistol,
    WeaponType.Revolver,
    WeaponType.Magnum,
    WeaponType.Shotgun,
    WeaponType.SawedOff,
    WeaponType.DarkShotgun,
    WeaponType.Sniper,
    WeaponType.Bazooka,
    WeaponType.GLauncher,
    WeaponType.FlareGun,
    WeaponType.Bow,
  ];

  it('separa exactamente armas automáticas reales con cadencia calibrada a 60 Hz', () => {
    for (const [weapon, expectedTicks] of EXPECTED_AUTO_INTERVALS) {
      assert.equal(isAutomaticFirearm(weapon), true, `${weapon} debe ser automática`);
      assert.equal(isBallisticAutoFirearm(weapon), true, `${weapon} debe ser automática balística`);
      assert.equal(
        getAutoFireIntervalTicks(weapon),
        expectedTicks,
        `${weapon} debe disparar cada ${expectedTicks} ticks`
      );
    }

    // Flamethrower y Lazer mantienen emisión continua dedicada
    assert.equal(isAutomaticFirearm(WeaponType.Flamethrower), true);
    assert.equal(isBallisticAutoFirearm(WeaponType.Flamethrower), false);
    assert.equal(getAutoFireIntervalTicks(WeaponType.Flamethrower), 4);

    assert.equal(isAutomaticFirearm(WeaponType.Lazer), true);
    assert.equal(isBallisticAutoFirearm(WeaponType.Lazer), false);
    assert.equal(getAutoFireIntervalTicks(WeaponType.Lazer), 2);
  });

  it('mantiene todas las armas semiautomáticas y especiales como estrictamente 1 tiro por pulsación', () => {
    for (const weapon of STRICT_SEMI_AUTO_FIREARMS) {
      assert.equal(isAutomaticFirearm(weapon), false, `${weapon} NO debe ser automática`);
      assert.equal(isBallisticAutoFirearm(weapon), false, `${weapon} NO debe usar auto-fire`);
      assert.equal(
        getAutoFireIntervalTicks(weapon),
        0,
        `${weapon} debe retornar intervalo 0 (1 tiro por pulsación)`
      );
    }
  });
});

describe('Paleta Balística Realista y Fogonazos sin shadowBlur', () => {
  const STANDARD_FIREARMS: WeaponType[] = [
    WeaponType.Pistol,
    WeaponType.Pistol45,
    WeaponType.SilencedPistol,
    WeaponType.Revolver,
    WeaponType.Magnum,
    WeaponType.MachinePistol,
    WeaponType.Uzi,
    WeaponType.SilencedUzi,
    WeaponType.TommyGun,
    WeaponType.SMG,
    WeaponType.MP50,
    WeaponType.Rifle,
    WeaponType.Assault,
    WeaponType.Carbine,
    WeaponType.M60,
    WeaponType.Shotgun,
    WeaponType.SawedOff,
    WeaponType.DarkShotgun,
    WeaponType.Sniper,
  ];

  it('todas las armas de fuego estándar usan paleta realista cálida/metálica (cero colores neón/arcoíris)', () => {
    for (const weapon of STANDARD_FIREARMS) {
      const style = getBallisticVisualStyle(weapon);
      assert.ok(
        isRealisticBallisticHex(style.tipColor),
        `tipColor no realista en ${weapon}: ${style.tipColor}`
      );
      assert.ok(
        isRealisticBallisticHex(style.bodyColor),
        `bodyColor no realista en ${weapon}: ${style.bodyColor}`
      );
      assert.ok(
        isRealisticBallisticHex(style.muzzleCoreColor),
        `muzzleCoreColor no realista en ${weapon}: ${style.muzzleCoreColor}`
      );
      assert.ok(
        isRealisticBallisticHex(style.muzzleSpikeColor),
        `muzzleSpikeColor no realista en ${weapon}: ${style.muzzleSpikeColor}`
      );
      assert.ok(
        isRealisticBallisticHex(style.muzzleOuterColor),
        `muzzleOuterColor no realista en ${weapon}: ${style.muzzleOuterColor}`
      );

      // Verificar también que WeaponFireSystem no inyecta colores arcoíris/morados (ej. DarkShotgun)
      let nextId = 1;
      const fireRes = fireWeaponProjectiles({
        weaponType: weapon,
        shooterId: 1,
        muzzleX: 100,
        muzzleY: 100,
        dir: 1,
        damageMultiplier: 1,
        nextEntityId: () => nextId++,
        bulletColor: '#00ffff', // Aunque alguien pase neón, debe ignorarse en armas estándar
      });
      assert.ok(fireRes.projectiles.length >= 1);
      for (const proj of fireRes.projectiles) {
        assert.ok(
          isRealisticBallisticHex(proj.color),
          `proyectil de ${weapon} filtró color no realista: ${proj.color}`
        );
      }
      assert.ok(
        isRealisticBallisticHex(fireRes.sparkColor),
        `chispas de ${weapon} filtraron color no realista: ${fireRes.sparkColor}`
      );
    }
  });

  it('clasifica correctamente silenciadas, rifles, alto calibre, escopetas, sniper y especiales', () => {
    assert.equal(getBallisticVisualStyle(WeaponType.SilencedPistol).visualClass, 'silenced_tracer');
    assert.equal(getBallisticVisualStyle(WeaponType.SilencedUzi).visualClass, 'silenced_tracer');
    assert.equal(getBallisticVisualStyle(WeaponType.Assault).visualClass, 'rifle_tracer');
    assert.equal(getBallisticVisualStyle(WeaponType.M60).visualClass, 'rifle_tracer');
    assert.equal(getBallisticVisualStyle(WeaponType.Magnum).visualClass, 'heavy_caliber');
    assert.equal(getBallisticVisualStyle(WeaponType.DarkShotgun).visualClass, 'pellet');
    assert.equal(getBallisticVisualStyle(WeaponType.Sniper).visualClass, 'sniper_supersonic');
    assert.equal(getBallisticVisualStyle(WeaponType.Flamethrower).visualClass, 'flame');
    assert.equal(getBallisticVisualStyle(WeaponType.Bazooka).visualClass, 'rocket');
    assert.equal(getBallisticVisualStyle(WeaponType.GLauncher).visualClass, 'launcher_round');
    assert.equal(getBallisticVisualStyle(WeaponType.FlareGun).visualClass, 'flare');
    assert.equal(getBallisticVisualStyle(WeaponType.Bow).visualClass, 'arrow');
    assert.equal(getBallisticVisualStyle(WeaponType.Lazer).visualClass, 'laser');
  });

  it('ciclo de vida y renderizado de fogonazos y proyectiles opera sin shadowBlur ni filter', () => {
    const flashes: MuzzleFlashEffect[] = [];

    // El arco no produce fogonazo
    spawnMuzzleFlash(flashes, {
      x: 100,
      y: 100,
      angle: 0,
      facingRight: true,
      weaponType: WeaponType.Bow,
    });
    assert.equal(flashes.length, 0);

    // Arma silenciada dura 1 tick; rifle dura 2 ticks
    spawnMuzzleFlash(flashes, {
      x: 100,
      y: 100,
      angle: 0,
      facingRight: true,
      weaponType: WeaponType.SilencedUzi,
    });
    spawnMuzzleFlash(flashes, {
      x: 120,
      y: 100,
      angle: 0.1,
      facingRight: true,
      weaponType: WeaponType.Assault,
    });
    assert.equal(flashes.length, 2);

    let usedShadowBlur = false;
    let usedFilter = false;
    let drawCalls = 0;

    const mockCtx = {
      fillStyle: '#000',
      globalAlpha: 1,
      set shadowBlur(_v: number) {
        usedShadowBlur = true;
      },
      set filter(_v: string) {
        usedFilter = true;
      },
      save() {},
      restore() {},
      translate() {},
      rotate() {},
      beginPath() {},
      moveTo() {},
      lineTo() {},
      closePath() {},
      fill() {
        drawCalls++;
      },
      fillRect() {
        drawCalls++;
      },
    } as unknown as CanvasRenderingContext2D;

    renderMuzzleFlashes(mockCtx, flashes);

    const allRenderedWeapons: WeaponType[] = [
      ...STANDARD_FIREARMS,
      WeaponType.Flamethrower,
      WeaponType.Bazooka,
      WeaponType.GLauncher,
      WeaponType.FlareGun,
      WeaponType.Bow,
      WeaponType.Lazer,
    ];
    for (const weapon of allRenderedWeapons) {
      renderBallisticProjectile(mockCtx, {
        x: 200,
        y: 150,
        vx: 900,
        vy: 0,
        weaponType: weapon,
        lifeTicks: 3,
        maxLifeTicks: 40,
      });
    }

    assert.equal(usedShadowBlur, false, 'No se debe usar ctx.shadowBlur');
    assert.equal(usedFilter, false, 'No se debe usar ctx.filter');
    assert.ok(drawCalls > 40, 'Debe ejecutar llamadas de dibujo pixel-art');

    // Avance de 1 tick: se apaga la silenciada y queda frame 2 del rifle
    stepMuzzleFlashes(flashes);
    assert.equal(flashes.length, 1);
    assert.equal(flashes[0].weaponType, WeaponType.Assault);

    // Avance de otro tick: se apaga el rifle
    stepMuzzleFlashes(flashes);
    assert.equal(flashes.length, 0);
  });
});
