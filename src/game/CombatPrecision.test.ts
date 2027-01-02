import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';

import {
  PLAYER_CONFIG,
  PlayerController,
  PlayerState as ControllerState,
  type PlatformCollider,
} from './PlayerController';
import { PlayerFSM } from './PlayerFSM';
import { PlayerFSMState, createPlayerState } from './PlayerState';
import { CombatSystem } from './CombatSystem';
import { GameConstants } from './GameConstants';
import { WeaponType } from './WeaponData';
import { CombatMetricsTracker } from './CombatMetrics';
import {
  CLASH_PAIR_COOLDOWN_TICKS,
  DODGE_FX_COOLDOWN_TICKS,
  HEADSHOT_COOLDOWN_TICKS,
  createMeleeClashScratch,
  createMeleeCriticalScratch,
  createProjectileHitZoneScratch,
  evaluateMeleeClashInto,
  evaluateMeleeCritical,
  evaluateMeleeCriticalInto,
  evaluateProjectileHitZoneInto,
  getHeadshotMultiplier,
  makeFighterPairKey,
  type ProjectileHitZoneParams,
} from './CombatPrecision';

const FLAT_FLOOR: PlatformCollider[] = [
  { x: 0, y: 400, w: 1200, h: 40, isOneWay: false },
];

function createGroundedController(x = 200): PlayerController {
  // Centro en y = 400 - HITBOX_HEIGHT_STAND / 2 = 368 para apoyar pies en y = 400
  const ctrl = new PlayerController(x, 400 - PLAYER_CONFIG.HITBOX_HEIGHT_STAND / 2, true, 1);
  // Asentar sobre el suelo 1 tick
  ctrl.update(
    1 / 60,
    { moveDir: 0, run: false, jump: false, jumpHeld: false, roll: false },
    FLAT_FLOOR
  );
  return ctrl;
}

// =========================================================================
// GATE ROLL-A — Cero congelamiento en PlayerController + i-frames (0.31s)
// =========================================================================
test('Gate Roll-A: cancelRoll(true) limpia Roll preservando feetY y setPosition resetea a Idle', () => {
  assert.equal(PLAYER_CONFIG.ROLL_INVULNERABLE_DURATION, 0.31);

  const ctrl = createGroundedController(240);
  assert.equal(ctrl.isOnFloor, true);
  assert.equal(ctrl.isActivelyRolling, false);

  // Disparar Roll hacia la derecha
  ctrl.update(
    1 / 60,
    { moveDir: 1, run: false, jump: false, jumpHeld: false, roll: true },
    FLAT_FLOOR
  );

  assert.equal(ctrl.state, ControllerState.Roll);
  assert.equal(ctrl.isActivelyRolling, true);
  assert.equal(ctrl.isInvulnerable, true);
  assert.equal(ctrl.currentHitboxHeight, PLAYER_CONFIG.HITBOX_HEIGHT_ROLL);

  const feetYBeforeCancel = ctrl.y + ctrl.currentHitboxHeight / 2;

  // Cancelar Roll simulando impacto/interrupción externa
  ctrl.cancelRoll(true);

  assert.equal(ctrl.isActivelyRolling, false);
  assert.notEqual(ctrl.state, ControllerState.Roll);
  assert.equal(ctrl.rollProgress, 0);
  assert.equal(ctrl.isInvulnerable, false);
  assert.equal(ctrl.currentHitboxHeight, PLAYER_CONFIG.HITBOX_HEIGHT_STAND);

  const feetYAfterCancel = ctrl.y + ctrl.currentHitboxHeight / 2;
  assert.ok(
    Math.abs(feetYAfterCancel - feetYBeforeCancel) < 0.001,
    `feetY debe preservarse tras cancelRoll(true): antes=${feetYBeforeCancel}, después=${feetYAfterCancel}`
  );

  // Disparar otro Roll mediante triggerRoll y resetear con setPosition
  ctrl.triggerRoll(-1);
  assert.equal(ctrl.isActivelyRolling, true);
  assert.equal(ctrl.state, ControllerState.Roll);

  ctrl.setPosition(300, 368);
  assert.equal(ctrl.state, ControllerState.Idle);
  assert.equal(ctrl.isActivelyRolling, false);
  assert.equal(ctrl.isInvulnerable, false);
  assert.equal(ctrl.currentHitboxHeight, PLAYER_CONFIG.HITBOX_HEIGHT_STAND);
});

// =========================================================================
// GATE ROLL-B — FSM Roll -> KnockedDown/Hitstun y Watchdog anti-congelado
// =========================================================================
test('Gate Roll-B: PlayerFSM permite Roll -> KnockedDown, applyHit limpia contadores y watchdog sale de Roll', () => {
  assert.equal(PlayerFSM.canTransition(PlayerFSMState.Roll, PlayerFSMState.KnockedDown), true);
  assert.equal(PlayerFSM.canTransition(PlayerFSMState.Roll, PlayerFSMState.Hitstun), true);

  // Caso 1: golpe con derribo interrumpe Roll y limpia rollTicks/slideTicks
  const targetKd = createPlayerState(1, 'J1', false, 200, 360);
  PlayerFSM.tryTransition(targetKd, PlayerFSMState.Roll);
  targetKd.rollTicks = 15;
  targetKd.slideTicks = 10;
  targetKd.isSliding = true;

  CombatSystem.applyHit(targetKd, {
    damage: 18,
    kbX: 160,
    kbY: -80,
    causedKnockdown: true,
  });

  assert.equal(targetKd.fsm, PlayerFSMState.KnockedDown);
  assert.equal(targetKd.rollTicks, 0);
  assert.equal(targetKd.slideTicks, 0);
  assert.equal(targetKd.isSliding, false);

  // Caso 2: golpe normal (sin knockdown) interrumpe Roll hacia Hitstun
  const targetHit = createPlayerState(2, 'BOT', true, 260, 360);
  PlayerFSM.tryTransition(targetHit, PlayerFSMState.Roll);
  targetHit.rollTicks = 12;

  CombatSystem.applyHit(targetHit, {
    damage: 10,
    kbX: 90,
    stunTicks: 10,
    causedKnockdown: false,
  });

  assert.equal(targetHit.fsm, PlayerFSMState.Hitstun);
  assert.equal(targetHit.rollTicks, 0);

  // Caso 3: Watchdog de PlayerFSM.tick fuerza salida incluso si rollTicks fue corrompido
  const stuck = createPlayerState(3, 'STUCK', false, 300, 360);
  PlayerFSM.tryTransition(stuck, PlayerFSMState.Roll);
  stuck.rollTicks = 999;

  const maxAllowedTicks = GameConstants.RollDurationTicks + 3;
  for (let i = 0; i < maxAllowedTicks; i++) {
    PlayerFSM.tick(stuck);
    if (stuck.fsm !== PlayerFSMState.Roll) break;
  }

  assert.equal(stuck.fsm, PlayerFSMState.Idle);
  assert.equal(stuck.rollTicks, 0);
});

// =========================================================================
// GATE HEADSHOT-C — Zonas espaciales, multiplicadores y crítico aéreo melee
// =========================================================================
test('Gate Headshot-C: zonas de impacto dependientes de postura, multiplicadores y crítico aéreo', () => {
  const scratch = createProjectileHitZoneScratch();
  const baseParams: ProjectileHitZoneParams = {
    projX: 100,
    projY: 280,
    targetX: 100,
    targetY: 300,
    targetFsm: PlayerFSMState.Idle,
    weaponType: WeaponType.Rifle,
    ballisticType: 'precision',
    isFlame: false,
    isExplosive: false,
  };

  // Stand: cabeza (-28..-12, |dx| <= 15) -> Headshot 1.65x
  const standHead = evaluateProjectileHitZoneInto(scratch, baseParams);
  assert.equal(standHead, scratch);
  assert.equal(standHead.didHit, true);
  assert.equal(standHead.isHeadshot, true);
  assert.equal(standHead.damageMultiplier, 1.65);

  // Stand: torso (projY = targetY) -> impacto corporal 1.0x
  baseParams.projY = 300;
  evaluateProjectileHitZoneInto(scratch, baseParams);
  assert.equal(scratch.didHit, true);
  assert.equal(scratch.isHeadshot, false);
  assert.equal(scratch.damageMultiplier, 1.0);

  // Stand: piernas (projY = targetY + 20) -> impacto corporal 1.0x
  baseParams.projY = 320;
  evaluateProjectileHitZoneInto(scratch, baseParams);
  assert.equal(scratch.didHit, true);
  assert.equal(scratch.isHeadshot, false);
  assert.equal(scratch.damageMultiplier, 1.0);

  // Crouch: cabeza (-17..-8, |dx| <= 13) -> Headshot Sniper 1.75x
  baseParams.targetFsm = PlayerFSMState.Crouch;
  baseParams.weaponType = WeaponType.Sniper;
  baseParams.projX = 112;
  baseParams.projY = 288; // targetY - 12
  evaluateProjectileHitZoneInto(scratch, baseParams);
  assert.equal(scratch.didHit, true);
  assert.equal(scratch.isHeadshot, true);
  assert.equal(scratch.damageMultiplier, 1.75);

  // Crouch: disparo demasiado alto (targetY - 22) falla limpiamente por encima
  baseParams.projY = 278;
  evaluateProjectileHitZoneInto(scratch, baseParams);
  assert.equal(scratch.didHit, false);
  assert.equal(scratch.isHeadshot, false);

  // Roll / KnockedDown: headshot siempre desactivado (1.0x)
  for (const lowState of [PlayerFSMState.Roll, PlayerFSMState.KnockedDown, PlayerFSMState.GetUp]) {
    baseParams.targetFsm = lowState;
    baseParams.projX = 100;
    baseParams.projY = 288;
    evaluateProjectileHitZoneInto(scratch, baseParams);
    assert.equal(scratch.didHit, true);
    assert.equal(scratch.isHeadshot, false);
    assert.equal(scratch.damageMultiplier, 1.0);
  }

  // Multiplicadores por tipo de arma y exclusiones
  assert.equal(getHeadshotMultiplier(WeaponType.Pistol), 1.65);
  assert.equal(getHeadshotMultiplier(WeaponType.Rifle), 1.65);
  assert.equal(getHeadshotMultiplier(WeaponType.Sniper), 1.75);
  assert.equal(getHeadshotMultiplier(WeaponType.Shotgun, 'pellet_spread'), 1.3);
  assert.equal(getHeadshotMultiplier(WeaponType.Flamethrower), 1.0);
  assert.equal(getHeadshotMultiplier(WeaponType.FlareGun), 1.0);
  assert.equal(getHeadshotMultiplier(WeaponType.Bazooka), 1.0);
  assert.equal(getHeadshotMultiplier(WeaponType.GLauncher), 1.0);
  assert.equal(getHeadshotMultiplier(WeaponType.Grenade), 1.0);
  assert.equal(getHeadshotMultiplier(WeaponType.Rifle, undefined, true, false), 1.0);
  assert.equal(getHeadshotMultiplier(WeaponType.Rifle, undefined, false, true), 1.0);

  // Arma explosiva impactando cabeza: didHit true, pero isHeadshot false
  baseParams.targetFsm = PlayerFSMState.Idle;
  baseParams.weaponType = WeaponType.Bazooka;
  baseParams.projX = 100;
  baseParams.projY = 280;
  evaluateProjectileHitZoneInto(scratch, baseParams);
  assert.equal(scratch.didHit, true);
  assert.equal(scratch.isHeadshot, false);
  assert.equal(scratch.damageMultiplier, 1.0);

  // Crítico aéreo cuerpo a cuerpo (1.35x)
  const critScratch = createMeleeCriticalScratch();
  const aerialHit = evaluateMeleeCriticalInto(
    critScratch,
    { onGround: false, velocityY: 185 },
    false,
    false
  );
  assert.equal(aerialHit, critScratch);
  assert.equal(aerialHit.isCritical, true);
  assert.equal(aerialHit.damageMultiplier, 1.35);
  assert.equal(aerialHit.label, '¡CRÍTICO!');

  // Casos negativos del crítico aéreo
  assert.equal(evaluateMeleeCritical({ onGround: true, velocityY: 220 }).isCritical, false);
  assert.equal(evaluateMeleeCritical({ onGround: false, velocityY: 100 }).isCritical, false);
  assert.equal(evaluateMeleeCritical({ onGround: false, velocityY: 220 }, true, false).isCritical, false);
  assert.equal(evaluateMeleeCritical({ onGround: false, velocityY: 220 }, false, true).isCritical, false);
});

// =========================================================================
// GATE CLASH/PARRY-D — Clash, Parry Perfecto y benchmark 0-alloc < 0.05 ms
// =========================================================================
test('Gate Clash/Parry-D: Parry Perfecto reactivo, Clash simultáneo, guardas y benchmark 0-alloc', () => {
  assert.equal(HEADSHOT_COOLDOWN_TICKS, 6);
  assert.equal(DODGE_FX_COOLDOWN_TICKS, 18);
  assert.equal(CLASH_PAIR_COOLDOWN_TICKS, 22);
  assert.equal(makeFighterPairKey(1, 4), makeFighterPairKey(4, 1));

  const attacker = createPlayerState(1, 'J1', false, 200, 360);
  const defender = createPlayerState(2, 'BOT', true, 240, 360);
  attacker.facingRight = true;
  defender.facingRight = false;
  attacker.equippedWeapon = WeaponType.Fists;
  defender.equippedWeapon = WeaponType.Fists;

  const clashScratch = createMeleeClashScratch();

  // 1) Parry Perfecto reactivo: defensor abre ventana justo antes del impacto (edad 2 < edad 7)
  const parryRes = evaluateMeleeClashInto(clashScratch, {
    attacker,
    target: defender,
    allowZeroDamage: false,
    targetParryWindowActive: true,
    cooldownRemainingTicks: 0,
    attackerActionAgeTicks: 7,
    targetActionAgeTicks: 2,
  });

  assert.equal(parryRes, clashScratch);
  assert.equal(parryRes.kind, 'perfect_parry');
  assert.equal(parryRes.attackerStunTicks, 18);
  assert.equal(parryRes.defenderInvulnTicks, 12);
  assert.equal(parryRes.hitStopTicks, 7);
  assert.ok(parryRes.attackerKbX < 0, 'Atacante mirando a la derecha debe ser repelido hacia la izquierda');

  // 2) Clash simultáneo: edades iguales y armas equivalentes -> empuje simétrico ±210
  const clashRes = evaluateMeleeClashInto(clashScratch, {
    attacker,
    target: defender,
    allowZeroDamage: false,
    targetParryWindowActive: true,
    cooldownRemainingTicks: 0,
    attackerActionAgeTicks: 4,
    targetActionAgeTicks: 4,
  });

  assert.equal(clashRes.kind, 'clash');
  assert.equal(clashRes.attackerKbX, -210);
  assert.equal(clashRes.defenderKbX, 210);
  assert.equal(clashRes.attackerKbX, -clashRes.defenderKbX);
  assert.equal(clashRes.attackerStunTicks, 0);
  assert.equal(clashRes.hitStopTicks, 6);

  // 3) Ventaja de hoja (Katana vs Fists) incluso en choque simultáneo -> Parry Perfecto
  defender.equippedWeapon = WeaponType.Katana;
  evaluateMeleeClashInto(clashScratch, {
    attacker,
    target: defender,
    allowZeroDamage: false,
    targetParryWindowActive: true,
    cooldownRemainingTicks: 0,
    attackerActionAgeTicks: 5,
    targetActionAgeTicks: 5,
  });
  assert.equal(clashScratch.kind, 'perfect_parry');
  defender.equippedWeapon = WeaponType.Fists;

  // 4) Rechaza si no están frente a frente
  defender.facingRight = true;
  evaluateMeleeClashInto(clashScratch, {
    attacker,
    target: defender,
    allowZeroDamage: false,
    targetParryWindowActive: true,
    cooldownRemainingTicks: 0,
    attackerActionAgeTicks: 7,
    targetActionAgeTicks: 2,
  });
  assert.equal(clashScratch.kind, 'none');
  defender.facingRight = false;

  // 5) Rechaza si el cooldown anti-bucle del par está activo
  evaluateMeleeClashInto(clashScratch, {
    attacker,
    target: defender,
    allowZeroDamage: false,
    targetParryWindowActive: true,
    cooldownRemainingTicks: 5,
    attackerActionAgeTicks: 7,
    targetActionAgeTicks: 2,
  });
  assert.equal(clashScratch.kind, 'none');

  // 6) Benchmark 0-alloc: 200 ticks warmup JIT + 600 frames × 8 luchadores (< 0.05 ms / frame)
  const hitScratch = createProjectileHitZoneScratch();
  const hitParams: ProjectileHitZoneParams = {
    projX: 240,
    projY: 342,
    targetX: 240,
    targetY: 360,
    targetFsm: PlayerFSMState.Idle,
    weaponType: WeaponType.Rifle,
    ballisticType: 'precision',
    isFlame: false,
    isExplosive: false,
  };
  const clashParams = {
    attacker,
    target: defender,
    allowZeroDamage: false,
    targetParryWindowActive: true,
    cooldownRemainingTicks: 0,
    attackerActionAgeTicks: 6,
    targetActionAgeTicks: 2,
  };

  for (let w = 0; w < 200; w++) {
    for (let f = 0; f < 8; f++) {
      const r1 = evaluateProjectileHitZoneInto(hitScratch, hitParams);
      const r2 = evaluateMeleeClashInto(clashScratch, clashParams);
      assert.equal(r1, hitScratch);
      assert.equal(r2, clashScratch);
    }
  }

  const frames = 600;
  let checksum = 0;
  const t0 = performance.now();
  for (let frame = 0; frame < frames; frame++) {
    for (let f = 0; f < 8; f++) {
      hitParams.projY = 340 + (f & 3) * 4;
      const hz = evaluateProjectileHitZoneInto(hitScratch, hitParams);
      const cl = evaluateMeleeClashInto(clashScratch, clashParams);
      checksum += hz.damageMultiplier + cl.hitStopTicks;
    }
  }
  const elapsedMs = performance.now() - t0;
  const msPerFrame = elapsedMs / frames;

  assert.ok(checksum > 0);
  assert.ok(
    msPerFrame < 0.05,
    `Subfase 4A excede presupuesto de 0.05 ms/frame (8 luchadores): ${msPerFrame.toFixed(4)} ms/frame`
  );
});

// =========================================================================
// GATE METRICS-E — Extensión CombatMetrics (headshots, parries, rollDodges)
// =========================================================================
test('Gate Metrics-E: CombatMetricsTracker registra headshots, parries y rollDodges en ronda y partida', () => {
  const tracker = new CombatMetricsTracker();
  tracker.registerFighter({
    id: 1,
    name: 'RIGBY',
    color: '#38bdf8',
    isPlayer: true,
  });

  tracker.recordHeadshot(1);
  tracker.recordHeadshot(1);
  tracker.recordParry(1);
  tracker.recordRollDodge(1);
  tracker.recordRollDodge(1);
  tracker.recordRollDodge(1);

  const roundBefore = tracker.buildSummary('round', 1, 'RIGBY', '#38bdf8');
  assert.equal(roundBefore.rows[0].headshots, 2);
  assert.equal(roundBefore.rows[0].parries, 1);
  assert.equal(roundBefore.rows[0].rollDodges, 3);

  const matchBefore = tracker.buildSummary('match', 1, 'RIGBY', '#38bdf8');
  assert.equal(matchBefore.rows[0].headshots, 2);
  assert.equal(matchBefore.rows[0].parries, 1);
  assert.equal(matchBefore.rows[0].rollDodges, 3);

  // Al reiniciar ronda, roundStats vuelve a 0 pero matchStats conserva el acumulado
  tracker.resetRound();

  const roundAfter = tracker.buildSummary('round', 2, 'RIGBY', '#38bdf8');
  assert.equal(roundAfter.rows[0].headshots, 0);
  assert.equal(roundAfter.rows[0].parries, 0);
  assert.equal(roundAfter.rows[0].rollDodges, 0);

  const matchAfter = tracker.buildSummary('match', 2, 'RIGBY', '#38bdf8');
  assert.equal(matchAfter.rows[0].headshots, 2);
  assert.equal(matchAfter.rows[0].parries, 1);
  assert.equal(matchAfter.rows[0].rollDodges, 3);
});
