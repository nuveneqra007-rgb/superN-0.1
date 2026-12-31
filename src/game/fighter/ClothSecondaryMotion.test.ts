import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { WeaponType } from '../WeaponData';
import {
  BIOME_WIND_PROFILES,
  CLOTH_MAX_NODES,
  CLOTH_PROFILES,
  ClothSecondaryMotionStore,
  getBiomeWind,
  getClothProfile,
  renderClothSecondaryMotion,
  type StepClothInput,
} from './ClothSecondaryMotion';
import {
  FighterExpressionStore,
  type StepFighterExpressionInput,
} from './FighterExpression';

const CLOTH_SLUGS = [
  'ninja',
  'gymrat',
  'santaclo',
  'mutant',
  'agent',
  'assassin',
  'cowboy',
  'berserker',
] as const;

const NO_CLOTH_SLUGS = [
  'thug',
  'police',
  'soldier',
  'sniper',
  'tank',
  'biker',
  'punk',
  'gangster',
  'metrocop',
  'zombie',
] as const;

const WORLD_IDS = [
  'classic',
  'puerto',
  'fundicion',
  'cyberpunk',
  'toxico',
  'foso',
  'azotea',
  'training',
] as const;

function createMockCtx() {
  let shadowBlurTouched = false;
  let filterTouched = false;
  let strokeCalls = 0;
  let fillRectCalls = 0;

  const ctx = {
    lineCap: 'butt',
    lineJoin: 'miter',
    lineWidth: 1,
    strokeStyle: '#000000',
    fillStyle: '#000000',
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {
      strokeCalls++;
    },
    fillRect() {
      fillRectCalls++;
    },
  } as Record<string, unknown>;

  Object.defineProperty(ctx, 'shadowBlur', {
    get: () => 0,
    set: (v: number) => {
      if (v !== 0) shadowBlurTouched = true;
    },
  });
  Object.defineProperty(ctx, 'filter', {
    get: () => 'none',
    set: (v: string) => {
      if (v !== 'none') filterTouched = true;
    },
  });

  return {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    getStats: () => ({ shadowBlurTouched, filterTouched, strokeCalls, fillRectCalls }),
  };
}

// =============================================================
// GATE A — Perfiles, Vientos por Bioma y Estabilidad Verlet 2D
// =============================================================

test('Gate A1: exactamente 8 peleadores tienen perfil de tela y los otros 10 retornan null', () => {
  assert.equal(Object.keys(CLOTH_PROFILES).length, 8);
  for (const slug of CLOTH_SLUGS) {
    const prof = getClothProfile(slug);
    assert.ok(prof, `Se esperaba perfil de tela para ${slug}`);
    assert.equal(prof.slug, slug);
    assert.ok(prof.strands.length >= 1 && prof.strands.length <= 2);
    for (const st of prof.strands) {
      assert.ok(st.nodeCount >= 4 && st.nodeCount <= CLOTH_MAX_NODES);
      assert.equal(st.outlineColor, '#09090b');
    }
  }
  assert.equal(getClothProfile('agent')?.layer, 'front');
  for (const slug of CLOTH_SLUGS) {
    if (slug !== 'agent') {
      assert.equal(getClothProfile(slug)?.layer, 'back');
    }
  }
  for (const slug of NO_CLOTH_SLUGS) {
    assert.equal(getClothProfile(slug), null, `${slug} no debe tener tela`);
  }
});

test('Gate A2: los 8 biomas tienen vientos finitos y ordenados (azotea > puerto > classic, fundicion wy < 0, training == 0)', () => {
  const out = { wx: 0, wy: 0 };
  for (const worldId of WORLD_IDS) {
    assert.ok(BIOME_WIND_PROFILES[worldId], `Falta perfil de viento para ${worldId}`);
    for (let t = 0; t <= 4; t += 0.5) {
      getBiomeWind(worldId, t, out);
      assert.ok(Number.isFinite(out.wx) && Number.isFinite(out.wy));
    }
  }

  for (let t = 0; t <= 6; t += 0.4) {
    const classic = getBiomeWind('classic', t, { wx: 0, wy: 0 });
    const puerto = getBiomeWind('puerto', t, { wx: 0, wy: 0 });
    const azotea = getBiomeWind('azotea', t, { wx: 0, wy: 0 });
    const fundicion = getBiomeWind('fundicion', t, { wx: 0, wy: 0 });
    const training = getBiomeWind('training', t, { wx: 0, wy: 0 });

    assert.ok(
      Math.abs(azotea.wx) > Math.abs(puerto.wx) && Math.abs(puerto.wx) > Math.abs(classic.wx),
      `Orden horizontal esperado en t=${t}: |${azotea.wx}| > |${puerto.wx}| > |${classic.wx}|`
    );
    assert.ok(fundicion.wy < 0, `Fundición debe tener corriente ascendente wy < 0 en t=${t}, got ${fundicion.wy}`);
    assert.equal(training.wx, 0);
    assert.equal(training.wy, 0);
  }
});

test('Gate A3: estabilidad Verlet en 120 ticks (segmentos ±1.5 px, y <= groundY, teleport > 60 px y KO drape)', () => {
  const store = new ClothSecondaryMotionStore();
  const groundY = 501;
  const input: StepClothInput = {
    id: 1,
    slug: 'ninja',
    worldId: 'azotea',
    worldTick: 0,
    dtSec: 1 / 60,
    x: 240,
    y: 468,
    vx: 220,
    vy: 0,
    facingRight: true,
    isAlive: true,
    isRolling: false,
    groundY,
    liveHeadDx: 0,
    liveHeadDy: 0,
    liveTorsoDx: 0,
    liveTorsoDy: 0,
  };

  for (let tick = 0; tick < 120; tick++) {
    input.worldTick = tick;
    input.x += input.vx * input.dtSec * 0.2;
    input.isRolling = tick >= 40 && tick < 55;
    // Teletransporte brusco > 60 px en tick 70
    if (tick === 70) {
      input.x += 180;
    }
    // KO drape en los últimos 25 ticks
    if (tick >= 95) {
      input.isAlive = false;
      input.vx = 0;
    }

    const slot = store.stepInto(input);
    assert.ok(slot && slot.profile);
    for (let sIdx = 0; sIdx < slot.strandCount; sIdx++) {
      const cfg = slot.profile.strands[sIdx];
      const n = slot.nodeCounts[sIdx];
      const base = sIdx * CLOTH_MAX_NODES;
      for (let i = 0; i < n; i++) {
        const cx = slot.x[base + i];
        const cy = slot.y[base + i];
        assert.ok(Number.isFinite(cx) && Number.isFinite(cy), `NaN/Inf en tick ${tick}`);
        assert.ok(cy <= groundY, `Nodo penetró suelo: y=${cy} > groundY=${groundY}`);
        if (i > 0) {
          const dist = Math.hypot(cx - slot.x[base + i - 1], cy - slot.y[base + i - 1]);
          assert.ok(
            Math.abs(dist - cfg.segLenPx) <= 1.5,
            `Segmento fuera de tolerancia en tick ${tick}: dist=${dist.toFixed(3)} vs ${cfg.segLenPx}`
          );
        }
      }
    }
  }
});

// =============================================================
// GATE B — Zero Allocations, Benchmark (< 0.15 ms/frame) y Render Limpio
// =============================================================

test('Gate B1: 600 ticks x 8 peleadores (tela + expresión) conservan identidad === y corren < 0.15 ms/frame', () => {
  const clothStore = new ClothSecondaryMotionStore();
  const exprStore = new FighterExpressionStore();

  const clothIn: StepClothInput = {
    id: 0,
    slug: 'ninja',
    worldId: 'puerto',
    worldTick: 0,
    dtSec: 1 / 60,
    x: 200,
    y: 468,
    vx: 150,
    vy: 0,
    facingRight: true,
    isAlive: true,
    isRolling: false,
    groundY: 501,
    liveHeadDx: 0,
    liveHeadDy: 0,
    liveTorsoDx: 0,
    liveTorsoDy: 0,
  };

  const exprIn: StepFighterExpressionInput = {
    id: 0,
    slug: 'ninja',
    dtSec: 1 / 60,
    worldTick: 0,
    vx: 150,
    vy: 0,
    onGround: true,
    facingRight: true,
    isAlive: true,
    isRolling: false,
    hitstunTicks: 0,
    weaponType: WeaponType.Fists,
    isHolstered: false,
    weaponPickupAnimTicks: 0,
    isAiming: false,
    isFiring: false,
    hasLockedAim: false,
    isMeleeAttacking: false,
    locomotionPhase: 0,
    locomotionMode: 'run',
    matchPhase: 'fighting',
  };

  // Warmup (200 ticks = 1,600 llamadas para compilar JIT TurboFan antes de medir) y capturar referencias
  const firstClothSlots = new Array<unknown>(CLOTH_SLUGS.length);
  const firstExprPoses = new Array<unknown>(CLOTH_SLUGS.length);
  for (let w = 0; w < 200; w++) {
    for (let i = 0; i < CLOTH_SLUGS.length; i++) {
      clothIn.id = i + 1;
      clothIn.slug = CLOTH_SLUGS[i];
      clothIn.worldTick = w;
      clothIn.x = 120 + i * 70;
      const cSlot = clothStore.stepInto(clothIn);

      exprIn.id = i + 1;
      exprIn.slug = CLOTH_SLUGS[i];
      exprIn.worldTick = w;
      const ePose = exprStore.stepInto(exprIn);

      if (w === 0) {
        firstClothSlots[i] = cSlot;
        firstExprPoses[i] = ePose;
      }
    }
  }

  let clothIdentityBroken = false;
  let exprIdentityBroken = false;
  const t0 = performance.now();
  const TICKS = 600;
  for (let tick = 200; tick < 200 + TICKS; tick++) {
    for (let i = 0; i < CLOTH_SLUGS.length; i++) {
      const slug = CLOTH_SLUGS[i];
      clothIn.id = i + 1;
      clothIn.slug = slug;
      clothIn.worldTick = tick;
      clothIn.x = 120 + i * 70 + Math.sin(tick * 0.05 + i) * 30;
      clothIn.vx = Math.cos(tick * 0.05 + i) * 180;
      if (clothStore.stepInto(clothIn) !== firstClothSlots[i]) {
        clothIdentityBroken = true;
      }

      exprIn.id = i + 1;
      exprIn.slug = slug;
      exprIn.worldTick = tick;
      exprIn.vx = clothIn.vx;
      exprIn.locomotionPhase = (tick * 0.04) % 1;
      if (exprStore.stepInto(exprIn) !== firstExprPoses[i]) {
        exprIdentityBroken = true;
      }
    }
  }
  const elapsedMs = performance.now() - t0;
  const msPerFrame = elapsedMs / TICKS;
  assert.equal(clothIdentityBroken, false, 'ClothSlot debe reutilizarse por identidad ===');
  assert.equal(exprIdentityBroken, false, 'FighterExpressionPose debe reutilizarse por identidad ===');
  assert.ok(
    msPerFrame < 0.15,
    `Presupuesto excedido: ${msPerFrame.toFixed(4)} ms/frame >= 0.15 ms/frame`
  );
});

test('Gate B2: renderClothSecondaryMotion dibuja back y front sin tocar shadowBlur ni filter', () => {
  const store = new ClothSecondaryMotionStore();
  const input: StepClothInput = {
    id: 1,
    slug: 'ninja',
    worldId: 'azotea',
    worldTick: 10,
    dtSec: 1 / 60,
    x: 200,
    y: 468,
    vx: 120,
    vy: 0,
    facingRight: true,
    isAlive: true,
    isRolling: false,
    groundY: 501,
    liveHeadDx: 0,
    liveHeadDy: 0,
    liveTorsoDx: 0,
    liveTorsoDy: 0,
  };
  store.stepInto(input);
  input.id = 2;
  input.slug = 'agent';
  input.x = 340;
  store.stepInto(input);

  const mock = createMockCtx();
  renderClothSecondaryMotion(mock.ctx, store, 'back');
  renderClothSecondaryMotion(mock.ctx, store, 'front');
  const stats = mock.getStats();
  assert.equal(stats.shadowBlurTouched, false, 'Nunca debe usar ctx.shadowBlur');
  assert.equal(stats.filterTouched, false, 'Nunca debe usar ctx.filter');
  assert.ok(stats.strokeCalls > 0, 'Debe dibujar segmentos de tela');
  assert.ok(stats.fillRectCalls > 0, 'Debe dibujar remate pixel-locked');
});
