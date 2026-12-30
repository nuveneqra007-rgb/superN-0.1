import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIOME_LIGHTING_PROFILES,
  MAX_DYNAMIC_LIGHTS,
  MAX_LIGHT_SHAFTS,
  MAX_OCCLUDERS,
  MAX_SMOKE_CLOUDS,
  buildCompositorFramePayload,
  computeImpactEnvelope,
  getBiomeLightingProfile,
  projectWorldToUV,
} from './webgl/BiomeLighting';
import {
  FULLSCREEN_VERT,
  KAWASE_DOWN_FRAG,
  KAWASE_UP_FRAG,
  MASTER_COMPOSITE_FRAG,
} from './webgl/Shaders';
import { WORLDS } from '../WorldData';

test('Todos los 8 mundos de WorldData tienen un perfil BiomeLighting dedicado y válido', () => {
  assert.equal(WORLDS.length, 8);
  for (const w of WORLDS) {
    assert.ok(
      Object.prototype.hasOwnProperty.call(BIOME_LIGHTING_PROFILES, w.id),
      `Falta perfil de iluminación WebGL2 para el mundo ${w.id}`
    );
    const prof = getBiomeLightingProfile(w.id);
    assert.equal(prof.worldId, w.id);
    assert.ok(prof.shafts.length >= 1 && prof.shafts.length <= MAX_LIGHT_SHAFTS);
    assert.ok(prof.rimStrength > 0.3 && prof.rimStrength <= 1.0);
    assert.ok(prof.bloomStrength > 0.2 && prof.bloomStrength <= 1.0);
  }
  // Fallback limpio para IDs desconocidos
  assert.equal(getBiomeLightingProfile('desconocido').worldId, 'classic');
});

test('projectWorldToUV mapea correctamente coordenadas de cámara al espacio UV WebGL (v=1 arriba, v=0 abajo)', () => {
  const cam = {
    camX: 480,
    camY: 270,
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    viewW: 960,
    viewH: 540,
  };
  const center = projectWorldToUV(480, 270, cam);
  assert.ok(Math.abs(center.u - 0.5) < 1e-6);
  assert.ok(Math.abs(center.v - 0.5) < 1e-6);

  const topLeft = projectWorldToUV(0, 0, cam);
  assert.ok(Math.abs(topLeft.u - 0.0) < 1e-6);
  assert.ok(Math.abs(topLeft.v - 1.0) < 1e-6);

  const bottomRight = projectWorldToUV(960, 540, cam);
  assert.ok(Math.abs(bottomRight.u - 1.0) < 1e-6);
  assert.ok(Math.abs(bottomRight.v - 0.0) < 1e-6);
});

test('computeImpactEnvelope reacciona a HitStop/KO/HP crítico y respeta accesibilidad reduceImpactFlashes', () => {
  const calm = computeImpactEnvelope({
    hitStopTicks: 0,
    koSlowMoTicks: 0,
    screenShake: 0,
    flashbangFlash: 0,
    explosionHeat: 0,
    p1HpRatio: 1.0,
    reduceImpactFlashes: false,
  });
  assert.equal(calm.dramaticPunch, 0);
  assert.equal(calm.chromaticAberration, 0);
  assert.equal(calm.warmPulse, 0);
  assert.equal(calm.lowHpTension, 0);

  const koNormal = computeImpactEnvelope({
    hitStopTicks: 6,
    koSlowMoTicks: 18,
    screenShake: 15,
    flashbangFlash: 0,
    explosionHeat: 0.9,
    p1HpRatio: 0.14,
    reduceImpactFlashes: false,
  });
  const koReduced = computeImpactEnvelope({
    hitStopTicks: 6,
    koSlowMoTicks: 18,
    screenShake: 15,
    flashbangFlash: 0,
    explosionHeat: 0.9,
    p1HpRatio: 0.14,
    reduceImpactFlashes: true,
  });
  assert.ok(koNormal.dramaticPunch > 0.8);
  assert.ok(koNormal.chromaticAberration > 0.7);
  assert.ok(koNormal.lowHpTension > 0.4);
  assert.ok(koReduced.dramaticPunch < koNormal.dramaticPunch * 0.35);
  assert.ok(koReduced.chromaticAberration < koNormal.chromaticAberration * 0.35);
  assert.ok(koReduced.warmPulse < koNormal.warmPulse * 0.6);
});

test('buildCompositorFramePayload acota luces, oclusores y humo dentro de los topes del shader', () => {
  const manyLights = Array.from({ length: 14 }, (_, idx) => ({
    x: 50 + idx * 60,
    y: 250,
    radiusPx: 90 + idx * 10,
    intensity: 0.5 + idx * 0.1,
    color: [1, 0.7, 0.3] as const,
  }));
  const manyPlatforms = [
    // Muro lateral alto: debe filtrarse fuera de oclusores
    { x: 0, y: 0, w: 20, h: 540, isOneWay: false },
    // Suelo inferior: debe filtrarse fuera de oclusores
    { x: -10, y: 501, w: 980, h: 40, isOneWay: false },
    // Plataformas reales elevadas
    ...Array.from({ length: 10 }, (_, idx) => ({
      x: 100 + idx * 60,
      y: 180 + (idx % 3) * 70,
      w: 120,
      h: 16,
      isOneWay: true,
    })),
  ];
  const manySmoke = Array.from({ length: 6 }, (_, idx) => ({
    x: 200 + idx * 80,
    y: 320,
    radiusPx: 75,
    alpha: 0.8,
  }));

  const payload = buildCompositorFramePayload({
    worldId: 'puerto',
    quality: 'ultra',
    timeSec: 12.5,
    camera: {
      camX: 480,
      camY: 270,
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      viewW: 960,
      viewH: 540,
    },
    lights: manyLights,
    platforms: manyPlatforms,
    smokeClouds: manySmoke,
    impactInput: {
      hitStopTicks: 0,
      koSlowMoTicks: 0,
      screenShake: 0,
      flashbangFlash: 0,
      explosionHeat: 0,
      p1HpRatio: 0.9,
      reduceImpactFlashes: false,
    },
  });

  assert.equal(payload.lights.length, MAX_DYNAMIC_LIGHTS);
  assert.equal(payload.occluders.length, MAX_OCCLUDERS);
  assert.equal(payload.smokeClouds.length, MAX_SMOKE_CLOUDS);
  assert.equal(payload.profile.reflection.enabled, true);
  assert.ok(payload.reflectionSurfaceV > 0 && payload.reflectionSurfaceV < 1);
  assert.equal(payload.pixelGridX, 480);
  assert.equal(payload.pixelGridY, 270);
});

test('Shaders GLSL ES 3.00 contienen versión 300 es, Dual-Kawase y celStep3 Pixel-Locked', () => {
  for (const src of [FULLSCREEN_VERT, KAWASE_DOWN_FRAG, KAWASE_UP_FRAG, MASTER_COMPOSITE_FRAG]) {
    assert.ok(src.startsWith('#version 300 es'), 'Cada shader debe usar GLSL ES 3.00');
  }
  assert.ok(MASTER_COMPOSITE_FRAG.includes('celStep3'));
  assert.ok(MASTER_COMPOSITE_FRAG.includes('computeShaftOcclusion'));
  assert.ok(MASTER_COMPOSITE_FRAG.includes('u_fighterTex'));
  assert.ok(MASTER_COMPOSITE_FRAG.includes('u_bloomTex'));
});
