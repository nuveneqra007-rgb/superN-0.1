import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { WORLDS } from './WorldData';
import {
  getMapHdScrimColor,
  renderMapStaticToCache,
  renderMapAmbientLayer,
  renderPixelCrate,
  renderPixelBarrel,
} from './world/mapRenderer';

function createMockCtx() {
  let fillRectCalls = 0;
  let drawImageCalls = 0;
  let forbiddenCalls: string[] = [];
  let shadowBlurTouched = false;
  let filterTouched = false;
  let _imageSmoothingEnabled = true;

  const ctx = {
    fillStyle: '',
    font: '',
    textAlign: 'left',
    get imageSmoothingEnabled() {
      return _imageSmoothingEnabled;
    },
    set imageSmoothingEnabled(v: boolean) {
      _imageSmoothingEnabled = v;
    },
    set shadowBlur(_v: number) {
      shadowBlurTouched = true;
      forbiddenCalls.push('shadowBlur');
    },
    set filter(_v: string) {
      filterTouched = true;
      forbiddenCalls.push('filter');
    },
    setTransform() {},
    clearRect() {},
    drawImage() {
      drawImageCalls++;
    },
    fillText() {},
    fillRect() {
      fillRectCalls++;
    },
    createLinearGradient() {
      forbiddenCalls.push('createLinearGradient');
      return { addColorStop() {} };
    },
    createRadialGradient() {
      forbiddenCalls.push('createRadialGradient');
      return { addColorStop() {} };
    },
    beginPath() {
      forbiddenCalls.push('beginPath');
    },
    arc() {
      forbiddenCalls.push('arc');
    },
  };

  return {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    getFillRectCalls: () => fillRectCalls,
    getDrawImageCalls: () => drawImageCalls,
    getForbiddenCalls: () => forbiddenCalls,
    wasShadowBlurTouched: () => shadowBlurTouched,
    wasFilterTouched: () => filterTouched,
    getImageSmoothing: () => _imageSmoothingEnabled,
    reset() {
      fillRectCalls = 0;
      drawImageCalls = 0;
      forbiddenCalls = [];
      shadowBlurTouched = false;
      filterTouched = false;
    },
  };
}

test('Los 8 mapas tienen geometría válida y coberturas tácticas sin bloquear spawns', () => {
  const expectedIds = [
    'classic',
    'puerto',
    'fundicion',
    'cyberpunk',
    'toxico',
    'foso',
    'azotea',
    'training',
  ];
  assert.deepEqual(
    WORLDS.map((w) => w.id),
    expectedIds
  );

  for (const world of WORLDS) {
    assert.ok(world.platforms.length >= 4, `${world.id} debe tener plataformas`);
    assert.ok(world.spawns.length >= 2, `${world.id} debe tener al menos 2 spawns`);

    for (const h of world.hazards) {
      if (h.type === 'destructible_crate' || h.type === 'explosive_barrel') {
        const bottom = h.y + h.h;
        // Verificar que descansa exactamente sobre una plataforma válida
        const supported = world.platforms.some(
          (p) =>
            Math.abs(p.y - bottom) <= 1 &&
            h.x >= p.x &&
            h.x + h.w <= p.x + p.w
        );
        assert.ok(
          supported,
          `${world.id}/${h.id} debe apoyarse completamente sobre una plataforma`
        );

        // Verificar que no solapa los spawns de combatientes (margen de 36px)
        for (const sp of world.spawns) {
          const cx = h.x + h.w / 2;
          const cy = h.y + h.h / 2;
          const dist = Math.hypot(cx - sp.x, cy - sp.y);
          assert.ok(
            dist >= 36,
            `${world.id}/${h.id} está demasiado cerca del spawn (${sp.x},${sp.y}): dist=${dist.toFixed(1)}`
          );
        }
      }
    }
  }
});

function readWebpDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 30) return null;
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null;
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8X' && buf.length >= 30) {
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { width, height };
  }
  if (chunk === 'VP8 ' && buf.length >= 30) {
    const width = (buf[26] | (buf[27] << 8)) & 0x3fff;
    const height = (buf[28] | (buf[29] << 8)) & 0x3fff;
    return { width, height };
  }
  if (chunk === 'VP8L' && buf.length >= 25) {
    const bits = buf.readUInt32LE(21);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >> 14) & 0x3fff) + 1;
    return { width, height };
  }
  return null;
}

test('Los 8 mapas enlazan a sus fondos Pixel-Art HD (.webp) existentes en disco con 960x540 y presupuesto ligero', () => {
  let totalBytes = 0;
  for (const world of WORLDS) {
    const expectedUrl = `/assets/backgrounds/${world.id}.webp`;
    assert.equal(world.preview, expectedUrl, `${world.id}.preview debe apuntar a ${expectedUrl}`);
    const bgLayer = world.parallaxLayers.find((l) => l.type === 'image');
    assert.ok(bgLayer, `${world.id} debe definir capa de imagen de fondo`);
    assert.equal(bgLayer.imageUrl, expectedUrl, `${world.id} parallaxLayer debe apuntar a ${expectedUrl}`);

    const diskPath = path.resolve(process.cwd(), 'public', 'assets', 'backgrounds', `${world.id}.webp`);
    assert.ok(fs.existsSync(diskPath), `Debe existir el archivo en disco: ${diskPath}`);
    const buf = fs.readFileSync(diskPath);
    totalBytes += buf.length;
    assert.ok(buf.length > 1000, `${world.id}.webp debe ser una imagen válida no vacía`);
    assert.ok(buf.length <= 95 * 1024, `${world.id}.webp (${Math.round(buf.length / 1024)} KB) excede presupuesto de 95 KB`);
    const dims = readWebpDimensions(buf);
    assert.ok(dims, `${world.id}.webp debe tener cabecera WebP válida`);
    assert.equal(dims.width, 960, `${world.id}.webp ancho debe ser 960 px`);
    assert.equal(dims.height, 540, `${world.id}.webp alto debe ser 540 px`);
    assert.ok(getMapHdScrimColor(world.id).startsWith('rgba('), `${world.id} debe definir scrim atmosférico`);
  }
  assert.ok(totalBytes <= 700 * 1024, `Peso total de los 8 fondos (${Math.round(totalBytes / 1024)} KB) excede 700 KB`);
});

test('renderMapStaticToCache renderiza los 8 mapas en modo HD (.webp) y fallback procedural sin shadowBlur ni filter', () => {
  const mock = createMockCtx();
  const fakeLoadedBg = {
    complete: true,
    naturalWidth: 960,
    naturalHeight: 540,
  } as unknown as HTMLImageElement;

  for (const world of WORLDS) {
    // 1. Modo Pixel-Art HD (.webp cargado)
    mock.reset();
    renderMapStaticToCache(mock.ctx, world, 960, 540, fakeLoadedBg);
    assert.equal(mock.getImageSmoothing(), false, `${world.id} (HD) debe desactivar imageSmoothingEnabled`);
    assert.equal(mock.getDrawImageCalls(), 1, `${world.id} (HD) debe dibujar su fondo .webp una sola vez en caché`);
    assert.ok(mock.getFillRectCalls() > 10, `${world.id} (HD) debe dibujar scrim y plataformas detalladas`);
    assert.equal(mock.wasShadowBlurTouched(), false, `${world.id} (HD) no debe usar shadowBlur`);
    assert.equal(mock.wasFilterTouched(), false, `${world.id} (HD) no debe usar filter`);
    assert.deepEqual(mock.getForbiddenCalls(), [], `${world.id} (HD) no debe llamar APIs prohibidas`);

    // 2. Modo fallback procedural (bgImage = null)
    mock.reset();
    renderMapStaticToCache(mock.ctx, world, 960, 540, null);
    assert.equal(mock.getImageSmoothing(), false, `${world.id} debe desactivar imageSmoothingEnabled`);
    assert.equal(mock.getDrawImageCalls(), 0, `${world.id} (fallback) no debe invocar drawImage sin imagen`);
    assert.ok(mock.getFillRectCalls() > 30, `${world.id} debe renderizar detalles arquitectónicos`);
    assert.equal(mock.wasShadowBlurTouched(), false, `${world.id} no debe usar shadowBlur`);
    assert.equal(mock.wasFilterTouched(), false, `${world.id} no debe usar filter`);
    assert.deepEqual(
      mock.getForbiddenCalls(),
      [],
      `${world.id} static cache no debe llamar APIs prohibidas`
    );
  }
});

test('renderMapAmbientLayer usa exclusivamente fillRect y reduce partículas en móvil', () => {
  const mock = createMockCtx();
  const particleMaps = ['classic', 'puerto', 'fundicion', 'cyberpunk', 'toxico', 'foso', 'azotea'];

  for (const world of WORLDS) {
    // Tick 6 cae dentro del ciclo de chispa de cyberpunk (cycle < 18) y activa todos los efectos
    mock.reset();
    renderMapAmbientLayer(mock.ctx, world, 6, false);
    const pcCalls = mock.getFillRectCalls();
    assert.ok(pcCalls > 0, `${world.id} debe dibujar elementos ambientales`);
    assert.deepEqual(
      mock.getForbiddenCalls(),
      [],
      `${world.id} ambient layer debe usar estrictamente fillRect`
    );

    mock.reset();
    renderMapAmbientLayer(mock.ctx, world, 6, true);
    const mobileCalls = mock.getFillRectCalls();
    assert.deepEqual(mock.getForbiddenCalls(), []);

    if (particleMaps.includes(world.id)) {
      assert.ok(
        mobileCalls < pcCalls,
        `${world.id} debe reducir partículas ambientales en móvil (PC=${pcCalls}, Móvil=${mobileCalls})`
      );
    }
  }

  // Verificar helpers pixel-art de cajas y barriles
  mock.reset();
  renderPixelCrate(mock.ctx, 100, 100, 32, 32, 15, 25);
  renderPixelBarrel(mock.ctx, 200, 100, 24, 32, 20, 30);
  assert.ok(mock.getFillRectCalls() > 20);
  assert.deepEqual(mock.getForbiddenCalls(), []);
});
