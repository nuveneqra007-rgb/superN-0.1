import test from 'node:test';
import assert from 'node:assert/strict';
import { WeaponType } from '../WeaponData';
import { createPlayerState, PlayerFSMState } from '../PlayerState';
import {
  DRAW_GESTURE_TICKS,
  FighterExpressionStore,
  HOLSTER_GESTURE_TICKS,
  type StepFighterExpressionInput,
} from './FighterExpression';
import {
  computePlayerRigbyMuzzleWorld,
  shouldUseUnarmedArticulatedBody,
  type PlayerRigbyAnimName,
  type PlayerRigbySlug,
} from './playerRigbyRenderer';
import { computeBotRigbyMuzzleWorld } from './botRigbyRenderer';
import { ClothSecondaryMotionStore, type StepClothInput } from './ClothSecondaryMotion';
import { FighterDynamicsStore, type StepFighterDynamicsInput } from './FighterLiveDynamics';
import { CombatFXStore, type StepFighterCombatInput } from './CombatFX';
import { renderDebugOverlayBanner, renderFighterDebugOverlay } from './debugOverlay';

function makeBaseExprInput(overrides: Partial<StepFighterExpressionInput> = {}): StepFighterExpressionInput {
  return {
    id: 1,
    slug: 'ninja',
    dtSec: 1 / 60,
    worldTick: 1,
    vx: 0,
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
    locomotionMode: 'idle',
    matchPhase: 'fighting',
    ...overrides,
  };
}

function createMockDebugCtx() {
  let shadowBlurTouched = false;
  let filterTouched = false;
  let drawOps = 0;

  const ctx = {
    strokeStyle: '#000',
    fillStyle: '#000',
    lineWidth: 1,
    font: '10px monospace',
    save() {},
    restore() {},
    setLineDash() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    stroke() {
      drawOps++;
    },
    fill() {
      drawOps++;
    },
    strokeRect() {
      drawOps++;
    },
    fillRect() {
      drawOps++;
    },
    fillText() {
      drawOps++;
    },
    measureText(s: string) {
      return { width: s.length * 6 };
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
    getStats: () => ({ shadowBlurTouched, filterTouched, drawOps }),
  };
}

// =============================================================
// GATE C — Gestos Equipar/Enfundar, Contrato muzzle <= 0.5 px y Poses
// =============================================================

test('Gate C1: draw (6 ticks) y holster (5 ticks) progresan suavemente y se cancelan instantáneamente al apuntar/disparar', () => {
  const store = new FighterExpressionStore();
  const input = makeBaseExprInput({ weaponType: WeaponType.Fists });
  store.stepInto(input);

  // Cambiar a pistola dispara draw de 6 ticks
  input.weaponType = WeaponType.Pistol;
  input.worldTick = 2;
  const p1 = store.stepInto(input);
  assert.equal(p1.equipGestureMode, 'draw');
  assert.ok(p1.drawProgress > 0 && p1.drawProgress < 1);
  assert.ok(Math.abs(p1.weaponDrawOffsetY) > 0.1 || Math.abs(p1.weaponDrawRotRad) > 0.01);

  for (let i = 1; i < DRAW_GESTURE_TICKS; i++) {
    input.worldTick++;
    store.stepInto(input);
  }
  input.worldTick++;
  const pDone = store.stepInto(input);
  assert.equal(pDone.equipGestureMode, 'none');
  assert.equal(pDone.drawProgress, 1);
  assert.equal(pDone.weaponDrawOffsetX, 0);
  assert.equal(pDone.weaponDrawOffsetY, 0);
  assert.equal(pDone.weaponDrawRotRad, 0);

  // Enfundar dispara holster de 5 ticks
  input.isHolstered = true;
  input.worldTick++;
  const h1 = store.stepInto(input);
  assert.equal(h1.equipGestureMode, 'holster');
  for (let i = 1; i < HOLSTER_GESTURE_TICKS; i++) {
    input.worldTick++;
    store.stepInto(input);
  }
  input.worldTick++;
  const hDone = store.stepInto(input);
  assert.equal(hDone.equipGestureMode, 'none');
  assert.equal(hDone.drawProgress, 1);

  // Desenfundar de nuevo y cancelar instantáneamente al apuntar
  input.isHolstered = false;
  input.worldTick++;
  const dMid = store.stepInto(input);
  assert.equal(dMid.equipGestureMode, 'draw');

  input.isAiming = true;
  input.worldTick++;
  const cancelled = store.stepInto(input);
  assert.equal(cancelled.equipGestureMode, 'none');
  assert.equal(cancelled.drawProgress, 1);
  assert.equal(cancelled.weaponDrawOffsetX, 0);
  assert.equal(cancelled.weaponDrawOffsetY, 0);
  assert.equal(cancelled.weaponDrawRotRad, 0);
});

test('Gate C2: contrato muzzle <= 0.5 px preservado al 100 % en protagonista y bot durante apuntado', () => {
  const store = new FighterExpressionStore();
  // Protagonista apuntando tras cambio de arma
  const p = createPlayerState(1, 'NINJA', false, 260, 468);
  p.equippedWeapon = WeaponType.Rifle;
  p.isAiming = true;
  p.aimAngle = -0.25;
  p.facingRight = true;
  p.aimFacingRight = true;

  const pExprIn = makeBaseExprInput({ id: 1, slug: 'ninja', weaponType: WeaponType.Fists });
  store.stepInto(pExprIn);
  pExprIn.weaponType = WeaponType.Rifle;
  pExprIn.isAiming = true;
  pExprIn.worldTick = 2;
  const pExprPose = store.stepInto(pExprIn);

  const mBase = computePlayerRigbyMuzzleWorld({ slug: 'ninja', player: p, worldTick: 2 });
  const mWithExpr = computePlayerRigbyMuzzleWorld({
    slug: 'ninja',
    player: p,
    worldTick: 2,
    expressionPose: pExprPose,
  });
  const playerDelta = Math.hypot(mWithExpr.x - mBase.x, mWithExpr.y - mBase.y);
  assert.ok(playerDelta <= 0.5, `Delta muzzle protagonista excedido: ${playerDelta}`);

  // Bot apuntando tras cambio de arma
  const b = createPlayerState(2, 'COWBOY', true, 640, 468);
  b.equippedWeapon = WeaponType.Magnum;
  b.isAiming = true;
  b.aimAngle = 0.18;
  b.facingRight = false;
  b.aimFacingRight = false;

  const bExprIn = makeBaseExprInput({ id: 2, slug: 'cowboy', weaponType: WeaponType.Fists });
  store.stepInto(bExprIn);
  bExprIn.weaponType = WeaponType.Magnum;
  bExprIn.isAiming = true;
  bExprIn.worldTick = 2;
  const bExprPose = store.stepInto(bExprIn);

  const bmBase = computeBotRigbyMuzzleWorld({ slug: 'cowboy', bot: b, worldTick: 2 });
  const bmWithExpr = computeBotRigbyMuzzleWorld({
    slug: 'cowboy',
    bot: b,
    worldTick: 2,
    expressionPose: bExprPose,
  });
  const botDelta = Math.hypot(bmWithExpr.x - bmBase.x, bmWithExpr.y - bmBase.y);
  assert.ok(botDelta <= 0.5, `Delta muzzle bot excedido: ${botDelta}`);
});

test('Gate C3: poses diferenciadas de victoria (ninja, gymrat, santaclo, tank, cowboy) y derrota + inercia desarmada', () => {
  const store = new FighterExpressionStore();
  const victorySlugs = ['ninja', 'gymrat', 'santaclo', 'tank', 'cowboy'] as const;
  const signatures = new Set<string>();

  for (let i = 0; i < victorySlugs.length; i++) {
    const slug = victorySlugs[i];
    const inp = makeBaseExprInput({
      id: 10 + i,
      slug,
      matchPhase: 'victory',
    });
    let pose = store.stepInto(inp);
    for (let t = 0; t < 20; t++) {
      inp.worldTick++;
      pose = store.stepInto(inp);
    }
    assert.equal(pose.poseMode, 'victory');
    assert.equal(pose.overrideNearHand, true);
    assert.equal(pose.overrideFarHand, true);
    const sig = `${Math.round(pose.nearHandRelX)},${Math.round(pose.nearHandRelY)},${Math.round(pose.farHandRelX)},${Math.round(pose.farHandRelY)}`;
    signatures.add(sig);
  }
  assert.equal(signatures.size, victorySlugs.length, 'Las 5 poses de victoria deben ser geométricamente distintas');

  // Pose de derrota
  const defeatIn = makeBaseExprInput({ id: 99, slug: 'ninja', matchPhase: 'defeat' });
  let defeatPose = store.stepInto(defeatIn);
  for (let t = 0; t < 15; t++) {
    defeatIn.worldTick++;
    defeatPose = store.stepInto(defeatIn);
  }
  assert.equal(defeatPose.poseMode, 'defeat');
  assert.ok(defeatPose.exprTorsoRad > 0.1, 'Derrota debe encorvar torso hacia adelante');
  assert.ok(defeatPose.exprHeadRad > 0.15, 'Derrota debe bajar cabeza');

  // Balanceo desarmado en carrera y convergencia inercial al frenar vx -> 0
  const swingIn = makeBaseExprInput({ id: 50, slug: 'gymrat', vx: 220, locomotionMode: 'run', locomotionPhase: 0.25 });
  const runPoseA = store.stepInto(swingIn);
  const runNearA = runPoseA.unarmedNearHandX;
  const runFarA = runPoseA.unarmedFarHandX;
  assert.ok(runNearA > runFarA + 4, 'Brazos desarmados en carrera deben balancear en antifase');

  swingIn.vx = 0;
  swingIn.locomotionMode = 'idle';
  for (let t = 0; t < 45; t++) {
    swingIn.worldTick++;
    store.stepInto(swingIn);
  }
  const settled = store.stepInto(swingIn);
  assert.ok(
    Math.abs(settled.unarmedNearHandX - 12.5) < 0.5,
    `Al frenar, la mano cercana debe converger a la guardia idle de gymrat, got ${settled.unarmedNearHandX}`
  );
});

// =============================================================
// GATE D — A/B Cuerpo Articulado Desarmado y ?rigDebug=1
// =============================================================

test('Gate D1: shouldUseUnarmedArticulatedBody respeta tabla de verdad y overrides A/B', () => {
  const heroes: PlayerRigbySlug[] = ['ninja', 'gymrat', 'santaclo'];
  const allowed: PlayerRigbyAnimName[] = ['idle', 'walk', 'run', 'jump'];
  const forbidden: PlayerRigbyAnimName[] = ['unarmed', 'unarmed_2', 'unarmed_3', 'grab', 'roll', 'throw'];

  for (const hero of heroes) {
    for (const anim of allowed) {
      assert.equal(shouldUseUnarmedArticulatedBody(hero, anim), true);
      assert.equal(shouldUseUnarmedArticulatedBody(hero, anim, false), false);
      assert.equal(shouldUseUnarmedArticulatedBody(hero, anim, true), true);
    }
    for (const anim of forbidden) {
      assert.equal(shouldUseUnarmedArticulatedBody(hero, anim), false);
      assert.equal(shouldUseUnarmedArticulatedBody(hero, anim, true), false, `${anim} nunca debe usar articulado desarmado`);
    }
  }
});

test('Gate D2: renderFighterDebugOverlay + banner con rigDebug=true operan limpios sin shadowBlur ni filter', () => {
  const fighter = createPlayerState(1, 'NINJA', false, 280, 440);
  fighter.equippedWeapon = WeaponType.Rifle;
  fighter.isAiming = true;
  fighter.locomotionMode = 'run';
  fighter.locomotionPhase = 0.04;
  fighter.onGround = true;

  const dynStore = new FighterDynamicsStore();
  const dynIn: StepFighterDynamicsInput = {
    id: 1,
    slug: 'ninja',
    dtSec: 1 / 60,
    worldTick: 12,
    x: fighter.x,
    y: fighter.y,
    vx: 180,
    vy: 0,
    onGround: true,
    facingRight: true,
    isAlive: true,
    fsm: PlayerFSMState.Run,
    isRolling: false,
    rollProgress: 0,
    isAiming: true,
    hasLockedAim: false,
    hitstunTicks: 0,
    hitFlashTicks: 0,
    lastHitDir: 0,
    health: 100,
    maxHealth: 100,
    locomotionPhase: 0.04,
    locomotionMode: 'run',
    reduceImpactFlashes: false,
    platforms: [{ x: 0, y: 501, w: 960, h: 40, isOneWay: false }],
    combatLungeX: 0,
  };
  const livePose = dynStore.stepInto(dynIn);

  const combatStore = new CombatFXStore();
  const combatIn: StepFighterCombatInput = {
    id: 1,
    slug: 'ninja',
    dtSec: 1 / 60,
    worldTick: 12,
    x: fighter.x,
    y: fighter.y,
    facingRight: true,
    isAlive: true,
    isRolling: false,
    isRunning: true,
    locomotionPhase: 0.04,
    hitstunTicks: 0,
    weaponType: WeaponType.Rifle,
    isAiming: true,
    hasLockedAim: false,
    aimAngle: -0.1,
    isFiring: true,
    isMeleeAttacking: false,
    isUnarmedAttacking: false,
    isThrowAttacking: false,
    animName: 'shoot2h',
    animFrame: 1,
    attackCooldown: 10,
    dryFireCooldownTicks: 0,
    bowChargeTicks: 0,
    reduceImpactFlashes: false,
  };
  combatStore.notifyShotFired(1, 'ninja', WeaponType.Rifle, fighter.x + 20, fighter.y, -0.1, true, false);
  const combatPose = combatStore.stepInto(combatIn);

  const exprStore = new FighterExpressionStore();
  const expressionPose = exprStore.stepInto(makeBaseExprInput({ id: 1, slug: 'ninja', matchPhase: 'victory' }));

  const clothStore = new ClothSecondaryMotionStore();
  const clothIn: StepClothInput = {
    id: 1,
    slug: 'ninja',
    worldId: 'azotea',
    worldTick: 12,
    dtSec: 1 / 60,
    x: fighter.x,
    y: fighter.y,
    vx: 180,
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
  clothStore.stepInto(clothIn);

  const mock = createMockDebugCtx();
  renderFighterDebugOverlay({
    ctx: mock.ctx,
    fighter,
    charId: 'ninja',
    charW: 52,
    charH: 74,
    rigDebug: true,
    slug: 'ninja',
    livePose,
    combatPose,
    expressionPose,
    clothStore,
    worldId: 'azotea',
    worldTick: 12,
  });
  renderDebugOverlayBanner(mock.ctx, { rigDebug: true, worldId: 'azotea', worldTick: 12 });

  const stats = mock.getStats();
  assert.equal(stats.shadowBlurTouched, false, 'debugOverlay nunca debe usar shadowBlur');
  assert.equal(stats.filterTouched, false, 'debugOverlay nunca debe usar filter');
  assert.ok(stats.drawOps > 25, 'Debe dibujar todos los elementos diagnósticos de ?rigDebug=1');
});
