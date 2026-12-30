import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { WeaponDatabase, WeaponType } from '../WeaponData';
import { GRENADE_DATABASE } from '../GrenadeSystem';
import {
  WEAPONS_ATLAS_META,
  getWeaponAtlasFrame,
  hasWeaponAtlasFrame,
  resolveWeaponAtlasKey,
} from './WeaponAtlas';

test('WeaponAtlas PNG y weaponsAtlas.json existen y sus dimensiones coinciden con el PNG real', () => {
  const jsonPath = path.resolve(process.cwd(), 'src/data/weaponsAtlas.json');
  const pngPath = path.resolve(process.cwd(), 'public/assets/atlases/weapons_atlas.png');

  assert.ok(fs.existsSync(jsonPath), 'Debe existir src/data/weaponsAtlas.json');
  assert.ok(fs.existsSync(pngPath), 'Debe existir public/assets/atlases/weapons_atlas.png');

  const rawJson = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  assert.equal(rawJson.atlasPath, '/assets/atlases/weapons_atlas.png');
  assert.ok(rawJson.bleed >= 1, `bleed debe ser >= 1, obtenido ${rawJson.bleed}`);

  const png = PNG.sync.read(fs.readFileSync(pngPath));
  assert.equal(rawJson.width, png.width, 'width en JSON debe coincidir con el PNG real');
  assert.equal(rawJson.height, png.height, 'height en JSON debe coincidir con el PNG real');
  assert.ok(png.width <= 1024 && png.height <= 1024, `Atlas excede 1024x1024: ${png.width}x${png.height}`);

  assert.equal(WEAPONS_ATLAS_META.width, png.width);
  assert.equal(WEAPONS_ATLAS_META.height, png.height);
  assert.equal(WEAPONS_ATLAS_META.bleed, rawJson.bleed);
});

test('Todos los PNGs de public/assets/weapons/, WeaponDatabase y GRENADE_DATABASE están en el atlas sin solapamiento (incluyendo bleed)', () => {
  const weaponsDir = path.resolve(process.cwd(), 'public/assets/weapons');
  const diskPngs = fs
    .readdirSync(weaponsDir)
    .filter((f) => f.toLowerCase().endsWith('.png'))
    .sort((a, b) => a.localeCompare(b, 'en'));

  assert.ok(diskPngs.length >= 51, `Se esperaban >= 51 PNGs en public/assets/weapons/, encontrados ${diskPngs.length}`);

  const bleed = WEAPONS_ATLAS_META.bleed;
  assert.ok(bleed >= 1, 'El atlas debe tener bleed >= 1');

  const pngPath = path.resolve(process.cwd(), 'public/assets/atlases/weapons_atlas.png');
  const atlasPng = PNG.sync.read(fs.readFileSync(pngPath));

  // 1. Verificar presencia y dimensiones de todos los PNGs del disco + extrusión de bordes
  for (const fileName of diskPngs) {
    const frame = WEAPONS_ATLAS_META.frames[fileName];
    assert.ok(frame, `Falta ${fileName} en weaponsAtlas.json`);
    assert.ok(frame.w > 0 && frame.h > 0, `Dimensiones inválidas para ${fileName}`);

    // Verificar que el rectángulo interior + bleed cabe dentro del atlas
    assert.ok(frame.x >= bleed, `${fileName}: x (${frame.x}) debe ser >= bleed (${bleed})`);
    assert.ok(frame.y >= bleed, `${fileName}: y (${frame.y}) debe ser >= bleed (${bleed})`);
    assert.ok(
      frame.x + frame.w + bleed <= WEAPONS_ATLAS_META.width,
      `${fileName}: excede ancho del atlas con bleed`
    );
    assert.ok(
      frame.y + frame.h + bleed <= WEAPONS_ATLAS_META.height,
      `${fileName}: excede alto del atlas con bleed`
    );

    // Verificar coincidencia de dimensiones con el PNG original y píxel de esquina extruida
    const srcPng = PNG.sync.read(fs.readFileSync(path.join(weaponsDir, fileName)));
    assert.equal(frame.w, srcPng.width, `${fileName}: ancho del frame no coincide con el PNG fuente`);
    assert.equal(frame.h, srcPng.height, `${fileName}: alto del frame no coincide con el PNG fuente`);

    const innerTopLeft = (frame.y * atlasPng.width + frame.x) * 4;
    const bleedTopLeft = ((frame.y - 1) * atlasPng.width + (frame.x - 1)) * 4;
    assert.deepEqual(
      Array.from(atlasPng.data.subarray(bleedTopLeft, bleedTopLeft + 4)),
      Array.from(atlasPng.data.subarray(innerTopLeft, innerTopLeft + 4)),
      `${fileName}: esquina bleed superior-izquierda debe duplicar el píxel (0,0)`
    );
  }

  // 2. Verificar que ningún par de rectángulos (incluyendo bleed de 1 px) se solapa
  const entries = Object.entries(WEAPONS_ATLAS_META.frames);
  assert.equal(entries.length, diskPngs.length, 'El número de frames debe coincidir exactamente con los PNGs en disco');

  for (let i = 0; i < entries.length; i++) {
    const [nameA, a] = entries[i];
    const ax1 = a.x - bleed;
    const ay1 = a.y - bleed;
    const ax2 = a.x + a.w + bleed;
    const ay2 = a.y + a.h + bleed;

    for (let j = i + 1; j < entries.length; j++) {
      const [nameB, b] = entries[j];
      const bx1 = b.x - bleed;
      const by1 = b.y - bleed;
      const bx2 = b.x + b.w + bleed;
      const by2 = b.y + b.h + bleed;

      const overlaps = ax1 < bx2 && ax2 > bx1 && ay1 < by2 && ay2 > by1;
      assert.equal(
        overlaps,
        false,
        `Solapamiento detectado (incluyendo bleed=${bleed}px) entre ${nameA} y ${nameB}`
      );
    }
  }

  // 3. Verificar resolución de cada iconUrl PNG en WeaponDatabase y GRENADE_DATABASE
  for (const weapon of Object.values(WeaponDatabase)) {
    if (!weapon.iconUrl) continue;
    if (weapon.iconUrl.toLowerCase().endsWith('.png')) {
      assert.ok(
        hasWeaponAtlasFrame(weapon.type),
        `WeaponType.${weapon.type} (${weapon.iconUrl}) debe resolver un frame del atlas`
      );
      assert.ok(
        getWeaponAtlasFrame(weapon.iconUrl),
        `iconUrl ${weapon.iconUrl} debe resolver un frame del atlas`
      );
    }
  }

  // Caso explícito: Sword comparte Katana.png
  assert.equal(resolveWeaponAtlasKey(WeaponType.Sword), 'Katana.png');
  assert.equal(resolveWeaponAtlasKey(WeaponType.Katana), 'Katana.png');

  for (const grenade of Object.values(GRENADE_DATABASE)) {
    if (grenade.iconUrl.toLowerCase().endsWith('.png')) {
      assert.ok(
        hasWeaponAtlasFrame(grenade.iconUrl),
        `Grenade ${grenade.type} (${grenade.iconUrl}) debe estar en el atlas`
      );
    } else if (grenade.iconUrl.toLowerCase().endsWith('.svg')) {
      assert.equal(
        hasWeaponAtlasFrame(grenade.iconUrl),
        false,
        `Grenade SVG ${grenade.iconUrl} no debe estar en el atlas PNG (usa fallback SVG)`
      );
    }
  }
});
