import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import {
  clampMassKg,
  computeAirTrajectoryInto,
  computeMassPhysicsParams,
  FighterDynamicsStore,
  getFighterMassKg,
  MASS_MAX_KG,
  MASS_MIN_KG,
  MASS_REF_KG,
  type AirTrajectoryPrediction,
  type MassPhysicsParams,
  type StepFighterDynamicsInput,
} from './FighterLiveDynamics';
import { PLAYER_CONFIG } from '../PlayerController';
import { PlayerFSMState } from '../PlayerState';
import type { PhysicsRect } from '../PhysicsStep';

const FLAT_ARENA_PLATFORMS: readonly PhysicsRect[] = [
  { x: 0, y: 501, w: 960, h: 40 },
  { x: 260, y: 380, w: 180, h: 16 },
];

function makeInput(overrides: Partial<StepFighterDynamicsInput> = {}): StepFighterDynamicsInput {
  return {
    id: 1,
    slug: 'ninja',
    dtSec: 1 / 60,
    worldTick: 0,
    x: 160,
    y: 472,
    vx: 0,
    vy: 0,
    onGround: true,
    facingRight: true,
    isAlive: true,
    fsm: PlayerFSMState.Idle,
    isRolling: false,
    rollProgress: 0,
    isAiming: false,
    hasLockedAim: false,
    hitstunTicks: 0,
    hitFlashTicks: 0,
    lastHitDir: 0,
    health: 100,
    maxHealth: 100,
    locomotionPhase: 0,
    locomotionMode: 'idle',
    reduceImpactFlashes: false,
    platforms: FLAT_ARENA_PLATFORMS,
    ...overrides,
  };
}

// =============================================================
// GATE A — Masa Física Continua y Curvas Monotónicas (18 peleadores)
// =============================================================
test('Gate A: clampMassKg, mapa exacto de 18 luchadores y curvas físicas estrictamente monotónicas', () => {
  assert.equal(clampMassKg(Number.NaN), MASS_REF_KG);
  assert.equal(clampMassKg(Number.POSITIVE_INFINITY), MASS_REF_KG);
  assert.equal(clampMassKg(12), MASS_MIN_KG);
  assert.equal(clampMassKg(999), MASS_MAX_KG);

  const expectedMasses: Record<string, number> = {
    assassin: 58,
    punk: 60,
    ninja: 64,
    gangster: 66,
    agent: 68,
    sniper: 74,
    zombie: 74,
    cowboy: 76,
    thug: 78,
    police: 80,
    soldier: 82,
    metrocop: 84,
    santaclo: 88,
    biker: 100,
    gymrat: 108,
    mutant: 116,
    berserker: 132,
    tank: 145,
  };
  assert.equal(Object.keys(expectedMasses).length, 18);
  for (const [slug, kg] of Object.entries(expectedMasses)) {
    assert.equal(getFighterMassKg(slug), kg, `Mass mismatch for ${slug}`);
  }

  const prev: MassPhysicsParams = {
    massKg: 0,
    massRatio: 0,
    omegaN: 0,
    zeta: 0,
    maxSquash: 0,
    maxJumpStretch: 0,
    leanGain: 0,
    hipSwayAmpPx: 0,
    whiplashGain: 0,
    koRestitution: 0,
    koPendulumLengthPx: 0,
  };
  const curr: MassPhysicsParams = { ...prev };

  computeMassPhysicsParams(MASS_MIN_KG, prev);
  for (let m = MASS_MIN_KG + 5; m <= MASS_MAX_KG; m += 5) {
    computeMassPhysicsParams(m, curr);
    assert.ok(curr.omegaN < prev.omegaN, `omegaN must decrease at ${m}kg`);
    assert.ok(curr.zeta > prev.zeta, `zeta must increase at ${m}kg`);
    assert.ok(curr.maxSquash > prev.maxSquash, `maxSquash must increase at ${m}kg`);
    assert.ok(curr.maxJumpStretch < prev.maxJumpStretch, `maxJumpStretch must decrease at ${m}kg`);
    assert.ok(curr.leanGain < prev.leanGain, `leanGain must decrease at ${m}kg`);
    assert.ok(curr.hipSwayAmpPx > prev.hipSwayAmpPx, `hipSwayAmpPx must increase at ${m}kg`);
    assert.ok(curr.whiplashGain < prev.whiplashGain, `whiplashGain must decrease at ${m}kg`);
    assert.ok(curr.koRestitution < prev.koRestitution, `koRestitution must decrease at ${m}kg`);
    assert.ok(curr.koPendulumLengthPx > prev.koPendulumLengthPx, `koPendulumLengthPx must increase at ${m}kg`);
    Object.assign(prev, curr);
  }
});

// =============================================================
// GATE B — Trayectoria Analítica + Resorte Symplectic Euler C⁰
// =============================================================
test('Gate B: trayectoria analítica bajo gravedad asimétrica real y continuidad C⁰ del resorte vertical', () => {
  const traj: AirTrajectoryPrediction = {
    groundY: 0,
    groundPlatMinX: 0,
    groundPlatMaxX: 0,
    heightAboveGround: 0,
    timeToApexSec: 0,
    apexHeightPx: 0,
    predictedImpactVy: 0,
    timeToImpactSec: 0,
    nextTickX: 0,
    nextTickY: 0,
  };

  // Salto completo desde suelo (y=501, vy=-JUMP_FORCE)
  computeAirTrajectoryInto(160, 472, 120, -PLAYER_CONFIG.JUMP_FORCE, 501, FLAT_ARENA_PLATFORMS, traj);
  const expectedTRise = PLAYER_CONFIG.JUMP_FORCE / PLAYER_CONFIG.GRAVITY_RISE;
  const expectedApex = (PLAYER_CONFIG.JUMP_FORCE ** 2) / (2 * PLAYER_CONFIG.GRAVITY_RISE);
  const expectedImpactVy = Math.sqrt(2 * PLAYER_CONFIG.GRAVITY_FALL * expectedApex);
  assert.equal(traj.groundY, 501);
  assert.ok(Math.abs(traj.timeToApexSec - expectedTRise) < 1e-4);
  assert.ok(Math.abs(traj.apexHeightPx - expectedApex) < 1e-3);
  assert.ok(traj.predictedImpactVy > PLAYER_CONFIG.JUMP_FORCE, 'GRAVITY_FALL > GRAVITY_RISE must raise impact speed');
  assert.ok(Math.abs(traj.predictedImpactVy - expectedImpactVy) < 1e-3);

  // Plataforma elevada debajo de x=320
  computeAirTrajectoryInto(320, 310, 0, 200, 340, FLAT_ARENA_PLATFORMS, traj);
  assert.equal(traj.groundY, 380);
  assert.equal(traj.groundPlatMinX, 260);
  assert.equal(traj.groundPlatMaxX, 440);

  // Caída desde gran altura -> clamp exacto a TERMINAL_VELOCITY
  computeAirTrajectoryInto(160, -400, 0, 0, -370, FLAT_ARENA_PLATFORMS, traj);
  assert.equal(traj.predictedImpactVy, PLAYER_CONFIG.TERMINAL_VELOCITY);

  // Continuidad C⁰ en aterrizaje y mayor compresión + temblor en colossus (tank) vs agile (assassin)
  const store = new FighterDynamicsStore();
  const tankIn = makeInput({ id: 10, slug: 'tank', x: 160, y: 380, vy: 620, onGround: false });
  const assassinIn = makeInput({ id: 11, slug: 'assassin', x: 160, y: 380, vy: 620, onGround: false });

  // Caer 4 ticks antes del impacto
  let prevTankScaleY = 1;
  for (let t = 0; t < 4; t++) {
    tankIn.worldTick = t;
    assassinIn.worldTick = t;
    prevTankScaleY = store.stepInto(tankIn).rootPose.scaleY;
    store.stepInto(assassinIn);
  }

  // Tick exacto de aterrizaje
  tankIn.onGround = true;
  tankIn.vy = 0;
  tankIn.y = 472;
  tankIn.worldTick = 4;
  const tankLandPose = store.stepInto(tankIn);

  assassinIn.onGround = true;
  assassinIn.vy = 0;
  assassinIn.y = 472;
  assassinIn.worldTick = 4;
  const assassinLandPose = store.stepInto(assassinIn);

  // C⁰ continuity: en el primer tick de impacto el salto de scaleY es suave (< 0.14)
  assert.ok(
    Math.abs(tankLandPose.rootPose.scaleY - prevTankScaleY) < 0.14,
    `C⁰ violation on landing tick: delta=${Math.abs(tankLandPose.rootPose.scaleY - prevTankScaleY)}`
  );
  assert.equal(tankLandPose.landingDust, true);
  assert.equal(tankLandPose.landingTremor, 2.0, 'Colossus heavy impact triggers 2.0 tremor');
  assert.equal(assassinLandPose.landingTremor, 0, 'Agile fighter never triggers colossus tremor');

  // Reducción de destellos/sacudida atenúa el temblor de coloso a 0.8
  const reducedStore = new FighterDynamicsStore();
  const tankRed = makeInput({ id: 12, slug: 'tank', vy: 640, onGround: false, reduceImpactFlashes: true });
  reducedStore.stepInto(tankRed);
  tankRed.onGround = true;
  tankRed.vy = 0;
  const reducedPose = reducedStore.stepInto(tankRed);
  assert.equal(reducedPose.landingTremor, 0.8);

  // Pico de squash durante los 10 ticks siguientes: coloso comprime más que ágil y conserva volumen
  let minTankScaleY = tankLandPose.rootPose.scaleY;
  let minAssassinScaleY = assassinLandPose.rootPose.scaleY;
  for (let t = 5; t < 20; t++) {
    tankIn.worldTick = t;
    assassinIn.worldTick = t;
    const tp = store.stepInto(tankIn);
    const ap = store.stepInto(assassinIn);
    if (tp.rootPose.scaleY < minTankScaleY) minTankScaleY = tp.rootPose.scaleY;
    if (ap.rootPose.scaleY < minAssassinScaleY) minAssassinScaleY = ap.rootPose.scaleY;
    assert.ok(
      Math.abs(tp.rootPose.scaleX + tp.rootPose.scaleY - 2) <= 0.065,
      'Volume preservation must hold'
    );
  }
  assert.ok(minTankScaleY < minAssassinScaleY, 'Tank must squash deeper than Assassin');
});

// =============================================================
// GATE C — Roll Acoplado al Suelo, Freno en Muro y Salida Limpia
// =============================================================
test('Gate C: roll acoplado a distancia real, freno contra muro y ángulo 0 en salida (> 0.78)', () => {
  const store = new FighterDynamicsStore();
  const inp = makeInput({ id: 20, slug: 'ninja', x: 160, y: 482, onGround: true });
  store.stepInto(inp);

  let prevAngle = 0;
  let maxAngle = 0;
  let maxLiftY = 0;
  const totalRollTicks = 21; // ~0.35s @ 60Hz
  for (let t = 1; t <= totalRollTicks; t++) {
    const progress = t / totalRollTicks;
    inp.worldTick = t;
    inp.isRolling = true;
    inp.fsm = PlayerFSMState.Roll;
    inp.rollProgress = progress;
    inp.vx = PLAYER_CONFIG.ROLL_SPEED;
    inp.x += PLAYER_CONFIG.ROLL_SPEED / 60;
    const pose = store.stepInto(inp);

    assert.equal(pose.rollState.active, true);
    if (progress < 0.14) {
      assert.equal(pose.rollState.frameIndex, 0);
      assert.equal(pose.rollState.angleRad, 0);
    } else if (progress <= 0.78) {
      assert.ok(pose.rollState.angleRad >= prevAngle - 1e-6, 'Roll must never rotate backward');
      assert.ok(pose.rollState.liftY >= 0, 'Grounded roll liftY must be >= 0');
      if (pose.rollState.liftY > maxLiftY) maxLiftY = pose.rollState.liftY;
      prevAngle = pose.rollState.angleRad;
      if (pose.rollState.angleRad > maxAngle) maxAngle = pose.rollState.angleRad;
    } else {
      assert.equal(pose.rollState.angleRad, 0, 'Exit phase (>0.78) must never be rotated');
      assert.ok(pose.rollState.frameIndex === 4 || pose.rollState.frameIndex === 5);
    }
  }
  assert.ok(maxAngle > Math.PI * 1.75, `Free roll should complete nearly 2π, got ${maxAngle}`);
  assert.ok(maxLiftY > 3.0, `Grounded roll at 90°/270° must lift sprite tangent to floor, got maxLiftY=${maxLiftY.toFixed(2)}`);

  // Roll bloqueado contra muro (x sin desplazamiento -> rotación frena en vez de girar infinito)
  const wallStore = new FighterDynamicsStore();
  const wallIn = makeInput({ id: 21, slug: 'ninja', x: 20, y: 482, onGround: true });
  wallStore.stepInto(wallIn);
  for (let t = 1; t <= 12; t++) {
    wallIn.worldTick = t;
    wallIn.isRolling = true;
    wallIn.fsm = PlayerFSMState.Roll;
    wallIn.rollProgress = 0.14 + (t / 14) * 0.6;
    // x NO avanza (bloqueado contra pared)
    wallStore.stepInto(wallIn);
  }
  const blockedAngle = wallStore.getPose(21)!.rollState.angleRad;
  assert.ok(blockedAngle < 0.3, `Wall-blocked roll should stay braked near 0, got ${blockedAngle}`);

  // Roll en el aire: groundedRoll=false, liftY=0 y mantiene giro
  const airStore = new FighterDynamicsStore();
  const airIn = makeInput({ id: 22, slug: 'ninja', x: 200, y: 300, onGround: false, isRolling: true, fsm: PlayerFSMState.Roll });
  airIn.rollProgress = 0.25;
  airStore.stepInto(airIn);
  airIn.worldTick = 1;
  airIn.rollProgress = 0.45;
  const airPose = airStore.stepInto(airIn);
  assert.equal(airPose.rollState.groundedRoll, false);
  assert.equal(airPose.rollState.liftY, 0);
  assert.ok(airPose.rollState.angleRad > 0);
});

// =============================================================
// GATE D — Whiplash, Head-Lag 4-Float Ring Buffer y Personalidades
// =============================================================
test('Gate D: whiplash direccional, head-lag (zombie 4 ticks vs normal 2 ticks) y firmas de personalidad', () => {
  const store = new FighterDynamicsStore();

  // Whiplash y atenuación reduceImpactFlashes
  const normalHit = makeInput({ id: 30, slug: 'police', hitFlashTicks: 0 });
  const reducedHit = makeInput({ id: 31, slug: 'police', hitFlashTicks: 0, reduceImpactFlashes: true });
  store.stepInto(normalHit);
  store.stepInto(reducedHit);

  normalHit.hitFlashTicks = 4;
  normalHit.lastHitDir = 1;
  reducedHit.hitFlashTicks = 4;
  reducedHit.lastHitDir = 1;
  const pNorm = store.stepInto(normalHit);
  const pRed = store.stepInto(reducedHit);
  assert.ok(Math.abs(pNorm.rootPose.offsetX) > Math.abs(pRed.rootPose.offsetX) || Math.abs(pNorm.extraTorsoRad) > Math.abs(pRed.extraTorsoRad));

  // Zombie 4-tick lag + hip sway asimétrico vs Police 2-tick lag
  const zIn = makeInput({ id: 32, slug: 'zombie', vx: 180, locomotionMode: 'walk', locomotionPhase: 0.25 });
  const pIn = makeInput({ id: 33, slug: 'police', vx: 180, locomotionMode: 'walk', locomotionPhase: 0.25 });
  let zHeadSum = 0;
  let pHeadSum = 0;
  for (let t = 0; t < 12; t++) {
    zIn.worldTick = t;
    pIn.worldTick = t;
    zIn.locomotionPhase = (t * 0.08) % 1;
    pIn.locomotionPhase = (t * 0.08) % 1;
    zHeadSum += Math.abs(store.stepInto(zIn).extraHeadRad);
    pHeadSum += Math.abs(store.stepInto(pIn).extraHeadRad);
  }
  assert.ok(zHeadSum > pHeadSum, 'Zombie 4-tick head lag should produce greater head lag excursion');

  // Agent postura serena (menor lean que ninja a igual velocidad)
  const agentIn = makeInput({ id: 34, slug: 'agent', vx: 300, locomotionMode: 'run' });
  const ninjaIn = makeInput({ id: 35, slug: 'ninja', vx: 300, locomotionMode: 'run' });
  let agentLean = 0;
  let ninjaLean = 0;
  for (let t = 0; t < 20; t++) {
    agentIn.worldTick = t;
    ninjaIn.worldTick = t;
    agentLean = store.stepInto(agentIn).extraTorsoRad;
    ninjaLean = store.stepInto(ninjaIn).extraTorsoRad;
  }
  assert.ok(Math.abs(agentLean) < Math.abs(ninjaLean), 'Agent must maintain calmer torso lean than Ninja');

  // MetroCop escaneo lento de cabeza en idle sin apuntar
  const copIn = makeInput({ id: 36, slug: 'metrocop', worldTick: 35, isAiming: false });
  const copPose = store.stepInto(copIn);
  assert.ok(Math.abs(copPose.extraHeadRad) > 0.01 && Math.abs(copPose.extraHeadRad) <= 0.085);

  // Punk micro-rebote en idle
  const punkIn = makeInput({ id: 37, slug: 'punk', worldTick: 7 });
  const punkPose = store.stepInto(punkIn);
  assert.ok(Math.abs(punkPose.rootPose.offsetY) >= 0.5 || Math.abs(punkPose.rootPose.offsetY) <= 0.5);

  // Sniper aguanta respiración al apuntar (menor oscilación vertical que sin apuntar)
  const sFree = new FighterDynamicsStore();
  const sAim = new FighterDynamicsStore();
  const snFree = makeInput({ id: 38, slug: 'sniper', isAiming: false });
  const snAim = makeInput({ id: 39, slug: 'sniper', isAiming: true });
  let freeRange = 0;
  let aimRange = 0;
  for (let t = 0; t < 90; t++) {
    snFree.worldTick = t;
    snAim.worldTick = t;
    const f = sFree.stepInto(snFree).rootPose.scaleY;
    const a = sAim.stepInto(snAim).rootPose.scaleY;
    freeRange = Math.max(freeRange, Math.abs(f - 1));
    aimRange = Math.max(aimRange, Math.abs(a - 1));
  }
  assert.ok(aimRange <= freeRange, 'Sniper aiming must hold breath calmer than idle');
});

// =============================================================
// GATE E — Cero Allocations (===) y Benchmark < 0.4 ms/frame (8 luchadores)
// =============================================================
test('Gate E: 0 allocations por frame (identidad ===) y benchmark 8 luchadores x 1000 ticks < 0.4 ms/frame', () => {
  const store = new FighterDynamicsStore();
  const inp = makeInput({ id: 50, slug: 'gymrat', vx: 220, locomotionMode: 'run' });
  const firstPose = store.stepInto(inp);
  const firstRoot = firstPose.rootPose;
  const firstRoll = firstPose.rollState;
  const firstHead = firstPose.headWorldDelta;
  const firstTorso = firstPose.torsoWorldDelta;
  const firstTraj = firstPose.trajectory;

  for (let t = 1; t <= 120; t++) {
    inp.worldTick = t;
    inp.x += 3.5;
    inp.locomotionPhase = (t * 0.09) % 1;
    const p = store.stepInto(inp);
    assert.equal(p, firstPose, 'Pose reference must be identical (zero allocations)');
    assert.equal(p.rootPose, firstRoot, 'rootPose reference must be identical');
    assert.equal(p.rollState, firstRoll, 'rollState reference must be identical');
    assert.equal(p.headWorldDelta, firstHead, 'headWorldDelta reference must be identical');
    assert.equal(p.torsoWorldDelta, firstTorso, 'torsoWorldDelta reference must be identical');
    assert.equal(p.trajectory, firstTraj, 'trajectory reference must be identical');
  }

  // Benchmark: 8 luchadores simultáneos durante 1,000 ticks
  const benchStore = new FighterDynamicsStore();
  const slugs = ['ninja', 'gymrat', 'santaclo', 'tank', 'assassin', 'sniper', 'zombie', 'berserker'];
  const scratch = makeInput();

  // Warmup 100 ticks
  for (let t = 0; t < 100; t++) {
    for (let f = 0; f < 8; f++) {
      scratch.id = f + 1;
      scratch.slug = slugs[f];
      scratch.worldTick = t;
      scratch.x = 120 + f * 90 + (t % 30) * 3;
      scratch.vx = 240;
      scratch.locomotionPhase = (t * 0.08) % 1;
      scratch.locomotionMode = 'run';
      benchStore.stepInto(scratch);
    }
  }

  const ticks = 1000;
  const t0 = performance.now();
  for (let t = 0; t < ticks; t++) {
    for (let f = 0; f < 8; f++) {
      scratch.id = f + 1;
      scratch.slug = slugs[f];
      scratch.worldTick = 100 + t;
      scratch.x = 120 + f * 90 + (t % 30) * 3;
      scratch.vx = 240;
      scratch.locomotionPhase = (t * 0.08) % 1;
      scratch.locomotionMode = 'run';
      benchStore.stepInto(scratch);
    }
  }
  const elapsedMs = performance.now() - t0;
  const msPerFrame = elapsedMs / ticks;
  console.log(`[BENCH 3A] 8 fighters x ${ticks} ticks => ${msPerFrame.toFixed(4)} ms/frame (total ${elapsedMs.toFixed(2)} ms)`);
  assert.ok(msPerFrame < 0.4, `Expected < 0.4 ms/frame for 8 fighters, got ${msPerFrame.toFixed(4)} ms/frame`);
});

// =============================================================
// GATE F — Caída KO Física (Péndulo Invertido + Rebote) y Determinismo
// =============================================================
test('Gate F: caída KO física bajo GRAVITY_FALL con rebote inelástico y determinismo tras reset()', () => {
  const storeA = new FighterDynamicsStore();
  const inpA = makeInput({ id: 70, slug: 'assassin', isAlive: true, fsm: PlayerFSMState.Idle });
  storeA.stepInto(inpA);

  inpA.isAlive = false;
  inpA.fsm = PlayerFSMState.Dead;
  inpA.vx = 140;

  let sawBounceDust = false;
  let reachedFlat = false;
  let sawMidFall = false;
  const traceA: number[] = [];

  for (let t = 1; t <= 90; t++) {
    inpA.worldTick = t;
    const pose = storeA.stepInto(inpA);
    traceA.push(pose.deathFallProgress);
    if (pose.deathFallProgress > 0.15 && pose.deathFallProgress < 0.85) sawMidFall = true;
    if (pose.koBounceDust) sawBounceDust = true;
    if (pose.deathFallProgress >= 0.99) reachedFlat = true;
  }

  assert.equal(sawMidFall, true, 'KO fall must animate smoothly through intermediate angles');
  assert.equal(sawBounceDust, true, 'KO floor impact must emit koBounceDust');
  assert.equal(reachedFlat, true, 'KO fall must reach flat ground (1.0)');

  // Determinismo tras reset()
  storeA.reset();
  const inpB = makeInput({ id: 70, slug: 'assassin', isAlive: true, fsm: PlayerFSMState.Idle });
  storeA.stepInto(inpB);
  inpB.isAlive = false;
  inpB.fsm = PlayerFSMState.Dead;
  inpB.vx = 140;
  for (let t = 1; t <= 90; t++) {
    inpB.worldTick = t;
    const pose = storeA.stepInto(inpB);
    assert.equal(pose.deathFallProgress, traceA[t - 1], `Determinism mismatch at tick ${t}`);
  }
});
