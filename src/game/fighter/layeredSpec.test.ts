import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeWorldPointFromShoulder,
  extractMarkersFromCell,
  MARKER_PALETTE,
} from './layeredSpec';
import {
  computeLayeredNinjaFirearmAnchorsWorld,
  GYMRAT_LAYERED_ARMS_META,
  NINJA_LAYERED_ARMS_META,
  SANTACLO_LAYERED_ARMS_META,
} from './layeredRenderer';

function setPx(buf: Uint8Array, w: number, x: number, y: number, rgb: readonly [number, number, number]) {
  const i = (y * w + x) * 4;
  buf[i] = rgb[0];
  buf[i + 1] = rgb[1];
  buf[i + 2] = rgb[2];
  buf[i + 3] = 255;
}

test('extractMarkersFromCell detecta centroides de shoulder/grip/muzzle/eject/foot y borra los píxeles guía', () => {
  const w = 100;
  const h = 100;
  const buf = new Uint8Array(w * h * 4);

  setPx(buf, w, 20, 40, MARKER_PALETTE.shoulder);
  setPx(buf, w, 21, 40, MARKER_PALETTE.shoulder);
  setPx(buf, w, 45, 40, MARKER_PALETTE.grip);
  setPx(buf, w, 72, 38, MARKER_PALETTE.muzzle);
  setPx(buf, w, 52, 36, MARKER_PALETTE.eject);
  setPx(buf, w, 50, 95, MARKER_PALETTE.foot);
  // Píxel normal del arte (negro) que NO debe borrarse
  setPx(buf, w, 10, 10, [10, 10, 10]);

  const res = extractMarkersFromCell(buf, w, 0, 0, w, h, 0, true);
  assert.equal(res.strippedPixelCount, 6);
  assert.deepEqual(res.anchors.shoulder, { x: 20.5, y: 40 });
  assert.deepEqual(res.anchors.grip, { x: 45, y: 40 });
  assert.deepEqual(res.anchors.muzzle, { x: 72, y: 38 });
  assert.deepEqual(res.anchors.eject, { x: 52, y: 36 });
  assert.deepEqual(res.anchors.foot, { x: 50, y: 95 });

  // Los píxeles guía quedan transparentes y el píxel negro intacto
  assert.equal(buf[(40 * w + 20) * 4 + 3], 0);
  assert.equal(buf[(38 * w + 72) * 4 + 3], 0);
  assert.equal(buf[(10 * w + 10) * 4 + 3], 255);
});

test('computeWorldPointFromShoulder alinea muzzle exactamente a 0°, ±45° y ±85° mirando derecha e izquierda', () => {
  const shoulderWorld = { x: 300, y: 200 };
  const shoulderLocal = { x: 100, y: 120 };
  const muzzleLocal = { x: 160, y: 120 }; // 60 px en hoja → 30 px en mundo con scale 0.5
  const scale = 0.5;
  const expectedRadius = 30;

  for (const deg of [0, 45, -45, 85, -85]) {
    const rad = (deg * Math.PI) / 180;
    for (const facingRight of [true, false]) {
      const dir = facingRight ? 1 : -1;
      const world = computeWorldPointFromShoulder({
        shoulderWorld,
        shoulderLocal,
        pointLocal: muzzleLocal,
        aimAngleRad: rad,
        facingRight,
        scaleX: scale,
        scaleY: scale,
      });

      const expectedX = shoulderWorld.x + dir * expectedRadius * Math.cos(rad);
      const expectedY = shoulderWorld.y + expectedRadius * Math.sin(rad);
      assert.ok(Math.abs(world.x - expectedX) < 1e-6, `X mismatch a ${deg}° (right=${facingRight})`);
      assert.ok(Math.abs(world.y - expectedY) < 1e-6, `Y mismatch a ${deg}° (right=${facingRight})`);
    }
  }
});

test('F3-F4 Todas las armas de fuego del Ninja por capas (25 entradas): PNGs existen, coinciden con meta y muzzle rota con precisión < 1px', () => {
  const bodyPng = path.resolve(process.cwd(), 'public/assets/sprites/player/ninja_aim_body.png');
  const bodyMetaPath = path.resolve(process.cwd(), 'public/assets/sprites/player/ninja_aim_body.meta.json');
  assert.ok(fs.existsSync(bodyPng) && fs.existsSync(bodyMetaPath), 'Falta ninja_aim_body');

  const entries = Object.entries(NINJA_LAYERED_ARMS_META);
  assert.ok(entries.length >= 25, `Se esperan al menos 25 entradas de armas de fuego, hay ${entries.length}`);

  for (const [weaponKey, meta] of entries) {
    const pngRel = meta.image.replace(/^\//, '');
    const pngPath = path.resolve(process.cwd(), 'public', pngRel);
    assert.ok(fs.existsSync(pngPath), `Falta PNG para ${weaponKey}: ${pngPath}`);
    const buf = fs.readFileSync(pngPath);
    assert.equal(buf.readUInt32BE(16), meta.width, `width PNG != meta en ${weaponKey}`);
    assert.equal(buf.readUInt32BE(20), meta.height, `height PNG != meta en ${weaponKey}`);

    const base = computeLayeredNinjaFirearmAnchorsWorld({
      x: 400,
      y: 460,
      facingRight: true,
      weaponType: weaponKey,
      aimAngle: 0,
      charH: 74,
      bodyFrame: 0,
      armFrame: 0,
    });
    assert.ok(base.shoulder.x < base.muzzle.x, `muzzle debe estar delante del hombro en ${weaponKey}`);

    const rBase = Math.hypot(base.muzzle.x - base.shoulder.x, base.muzzle.y - base.shoulder.y);
    for (const deg of [-85, -45, 0, 45, 85]) {
      for (const facingRight of [true, false]) {
        const a = computeLayeredNinjaFirearmAnchorsWorld({
          x: 400,
          y: 460,
          facingRight,
          weaponType: weaponKey,
          aimAngle: (deg * Math.PI) / 180,
          charH: 74,
          bodyFrame: 0,
          armFrame: 0,
        });
        const r = Math.hypot(a.muzzle.x - a.shoulder.x, a.muzzle.y - a.shoulder.y);
        assert.ok(Math.abs(r - rBase) < 0.01, `Radio shoulder->muzzle debe ser constante en ${weaponKey} a ${deg}°`);
      }
    }
  }
});

test('F6 Todas las armas de fuego del Gymrat por capas (25 entradas): PNGs existen, coinciden con meta y muzzle rota con precisión < 1px', () => {
  const bodyPng = path.resolve(process.cwd(), 'public/assets/sprites/player/gymrat_aim_body.png');
  const body2hPng = path.resolve(process.cwd(), 'public/assets/sprites/player/gymrat_aim_body_2h.png');
  assert.ok(fs.existsSync(bodyPng) && fs.existsSync(body2hPng), 'Falta gymrat_aim_body / 2h');

  const entries = Object.entries(GYMRAT_LAYERED_ARMS_META);
  assert.ok(entries.length >= 25, `Se esperan al menos 25 entradas de armas de fuego para Gymrat, hay ${entries.length}`);

  for (const [weaponKey, meta] of entries) {
    const pngRel = meta.image.replace(/^\//, '');
    const pngPath = path.resolve(process.cwd(), 'public', pngRel);
    assert.ok(fs.existsSync(pngPath), `Falta PNG Gymrat para ${weaponKey}: ${pngPath}`);
    const buf = fs.readFileSync(pngPath);
    assert.equal(buf.readUInt32BE(16), meta.width, `width PNG != meta en Gymrat ${weaponKey}`);
    assert.equal(buf.readUInt32BE(20), meta.height, `height PNG != meta en Gymrat ${weaponKey}`);

    const base = computeLayeredNinjaFirearmAnchorsWorld({
      charId: 'gymrat',
      x: 400,
      y: 460,
      facingRight: true,
      weaponType: weaponKey,
      aimAngle: 0,
      charH: 74,
      bodyFrame: 0,
      armFrame: 0,
    });
    assert.ok(base.shoulder.x < base.muzzle.x, `muzzle Gymrat debe estar delante del hombro en ${weaponKey}`);

    const rBase = Math.hypot(base.muzzle.x - base.shoulder.x, base.muzzle.y - base.shoulder.y);
    for (const deg of [-85, -45, 0, 45, 85]) {
      for (const facingRight of [true, false]) {
        const a = computeLayeredNinjaFirearmAnchorsWorld({
          charId: 'gymrat',
          x: 400,
          y: 460,
          facingRight,
          weaponType: weaponKey,
          aimAngle: (deg * Math.PI) / 180,
          charH: 74,
          bodyFrame: 0,
          armFrame: 0,
        });
        const r = Math.hypot(a.muzzle.x - a.shoulder.x, a.muzzle.y - a.shoulder.y);
        assert.ok(Math.abs(r - rBase) < 0.01, `Radio shoulder->muzzle debe ser constante en Gymrat ${weaponKey} a ${deg}°`);
      }
    }
  }
});

test('F6 Todas las armas de fuego de Santaclo por capas (25 entradas): PNGs existen, coinciden con meta y muzzle rota con precisión < 1px', () => {
  const bodyPng = path.resolve(process.cwd(), 'public/assets/sprites/player/santaclo_aim_body.png');
  const body2hPng = path.resolve(process.cwd(), 'public/assets/sprites/player/santaclo_aim_body_2h.png');
  assert.ok(fs.existsSync(bodyPng) && fs.existsSync(body2hPng), 'Falta santaclo_aim_body / 2h');

  const entries = Object.entries(SANTACLO_LAYERED_ARMS_META);
  assert.ok(entries.length >= 25, `Se esperan al menos 25 entradas de armas de fuego para Santaclo, hay ${entries.length}`);

  for (const [weaponKey, meta] of entries) {
    const pngRel = meta.image.replace(/^\//, '');
    const pngPath = path.resolve(process.cwd(), 'public', pngRel);
    assert.ok(fs.existsSync(pngPath), `Falta PNG Santaclo para ${weaponKey}: ${pngPath}`);
    const buf = fs.readFileSync(pngPath);
    assert.equal(buf.readUInt32BE(16), meta.width, `width PNG != meta en Santaclo ${weaponKey}`);
    assert.equal(buf.readUInt32BE(20), meta.height, `height PNG != meta en Santaclo ${weaponKey}`);

    const base = computeLayeredNinjaFirearmAnchorsWorld({
      charId: 'santaclo',
      x: 400,
      y: 460,
      facingRight: true,
      weaponType: weaponKey,
      aimAngle: 0,
      charH: 82,
      bodyFrame: 0,
      armFrame: 0,
    });
    assert.ok(base.shoulder.x < base.muzzle.x, `muzzle Santaclo debe estar delante del hombro en ${weaponKey}`);

    const rBase = Math.hypot(base.muzzle.x - base.shoulder.x, base.muzzle.y - base.shoulder.y);
    for (const deg of [-85, -45, 0, 45, 85]) {
      for (const facingRight of [true, false]) {
        const a = computeLayeredNinjaFirearmAnchorsWorld({
          charId: 'santaclo',
          x: 400,
          y: 460,
          facingRight,
          weaponType: weaponKey,
          aimAngle: (deg * Math.PI) / 180,
          charH: 82,
          bodyFrame: 0,
          armFrame: 0,
        });
        const r = Math.hypot(a.muzzle.x - a.shoulder.x, a.muzzle.y - a.shoulder.y);
        assert.ok(Math.abs(r - rBase) < 0.01, `Radio shoulder->muzzle debe ser constante en Santaclo ${weaponKey} a ${deg}°`);
      }
    }
  }
});
