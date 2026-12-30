import test from 'node:test';
import assert from 'node:assert/strict';
import { RenderSurface, computeSurfaceDimensions } from './RenderSurface';

test('computeSurfaceDimensions calcula dimensiones exactas para PC, móvil, impares y mínimos', () => {
  // PC estándar 16:9
  assert.deepEqual(computeSurfaceDimensions(960, 540), {
    sceneW: 960,
    sceneH: 540,
    emissiveW: 480,
    emissiveH: 270,
  });

  // Resoluciones móviles horizontales comunes
  assert.deepEqual(computeSurfaceDimensions(844, 390), {
    sceneW: 844,
    sceneH: 390,
    emissiveW: 422,
    emissiveH: 195,
  });
  assert.deepEqual(computeSurfaceDimensions(1170, 540), {
    sceneW: 1170,
    sceneH: 540,
    emissiveW: 585,
    emissiveH: 270,
  });

  // Dimensiones impares y decimales
  assert.deepEqual(computeSurfaceDimensions(853, 481), {
    sceneW: 853,
    sceneH: 481,
    emissiveW: 426,
    emissiveH: 240,
  });
  assert.deepEqual(computeSurfaceDimensions(961.9, 540.7), {
    sceneW: 961,
    sceneH: 540,
    emissiveW: 480,
    emissiveH: 270,
  });

  // Dimensiones mínimas y valores degenerados
  assert.deepEqual(computeSurfaceDimensions(1, 1), {
    sceneW: 1,
    sceneH: 1,
    emissiveW: 1,
    emissiveH: 1,
  });
  assert.deepEqual(computeSurfaceDimensions(2, 3), {
    sceneW: 2,
    sceneH: 3,
    emissiveW: 1,
    emissiveH: 1,
  });
  assert.deepEqual(computeSurfaceDimensions(0, -10), {
    sceneW: 1,
    sceneH: 1,
    emissiveW: 1,
    emissiveH: 1,
  });
  assert.deepEqual(computeSurfaceDimensions(Number.NaN, Number.POSITIVE_INFINITY), {
    sceneW: 1,
    sceneH: 1,
    emissiveW: 1,
    emissiveH: 1,
  });
});

test('RenderSurface en modo directo 2D ajusta tamaño solo al cambiar, fuerza pixel-art nítido y hace presentFrame no-op', () => {
  let widthWrites = 0;
  let heightWrites = 0;
  let _w = 0;
  let _h = 0;
  let transformResetCount = 0;
  let drawImageCalls = 0;
  let usedShadowBlur = false;
  let usedFilter = false;

  const mockCtx = {
    imageSmoothingEnabled: true,
    setTransform(a: number, b: number, c: number, d: number, e: number, f: number) {
      if (a === 1 && b === 0 && c === 0 && d === 1 && e === 0 && f === 0) {
        transformResetCount++;
      }
    },
    drawImage() {
      drawImageCalls++;
    },
    set shadowBlur(_v: number) {
      usedShadowBlur = true;
    },
    set filter(_v: string) {
      usedFilter = true;
    },
  };

  const mockCanvas = {
    get width() {
      return _w;
    },
    set width(v: number) {
      widthWrites++;
      _w = v;
    },
    get height() {
      return _h;
    },
    set height(v: number) {
      heightWrites++;
      _h = v;
    },
    getContext(kind: string) {
      return kind === '2d' ? mockCtx : null;
    },
  } as unknown as HTMLCanvasElement;

  const surface = new RenderSurface({ useOffscreen: false, enableEmissiveBuffer: false });

  // Frame 1: inicializa dimensiones 960x540
  const f1 = surface.beginFrame(mockCanvas, 960, 540);
  assert.ok(f1);
  assert.equal(f1.viewW, 960);
  assert.equal(f1.viewH, 540);
  assert.equal(f1.emissiveCtx, null);
  assert.equal(mockCtx.imageSmoothingEnabled, false);
  assert.equal(widthWrites, 1);
  assert.equal(heightWrites, 1);
  assert.equal(transformResetCount, 1);
  surface.presentFrame(mockCanvas);
  assert.equal(drawImageCalls, 0, 'presentFrame debe ser no-op en modo directo 2D');

  // Frame 2 con mismas dimensiones: NO debe reescribir canvas.width / canvas.height
  mockCtx.imageSmoothingEnabled = true;
  const f2 = surface.beginFrame(mockCanvas, 960, 540);
  assert.ok(f2);
  assert.equal(widthWrites, 1, 'No debe redimensionar width si no cambió');
  assert.equal(heightWrites, 1, 'No debe redimensionar height si no cambió');
  assert.equal(mockCtx.imageSmoothingEnabled, false, 'Debe restaurar imageSmoothingEnabled = false');
  assert.equal(transformResetCount, 2);
  surface.presentFrame(mockCanvas);
  assert.equal(drawImageCalls, 0);

  // Frame 3 con resolución móvil distinta: sí actualiza dimensiones
  const f3 = surface.beginFrame(mockCanvas, 1170, 540);
  assert.ok(f3);
  assert.equal(f3.viewW, 1170);
  assert.equal(f3.viewH, 540);
  assert.equal(widthWrites, 2);
  assert.equal(heightWrites, 2);
  assert.deepEqual(surface.getDimensions(), {
    sceneW: 1170,
    sceneH: 540,
    emissiveW: 585,
    emissiveH: 270,
  });

  assert.equal(usedShadowBlur, false);
  assert.equal(usedFilter, false);
});
