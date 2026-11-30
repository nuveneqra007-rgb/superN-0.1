import test from 'node:test';
import assert from 'node:assert/strict';
import { BotAIType, BotFaction, CANONICAL_BOT_FACTIONS } from './BotData';
import { BotAI, BotAIState, createBotFSMData } from './BotFSM';
import {
  BOT_TACTICAL_PROFILES,
  computeBotAim,
  computeBotCombatTuning,
  findPlatformStepToward,
  getWeaponEffectiveRange,
  hasLineOfSight,
  isProjectileThreatening,
  stepSmoothedAimAngle,
} from './BotTactics';
import { createPlayerState } from './PlayerState';
import { WeaponType } from './WeaponData';

test('los 15 arquetipos canónicos tienen perfil táctico diferenciado', () => {
  assert.equal(CANONICAL_BOT_FACTIONS.length, 15);
  for (const faction of CANONICAL_BOT_FACTIONS) {
    const profile = BOT_TACTICAL_PROFILES[faction];
    assert.ok(profile, `Falta perfil táctico para ${faction}`);
    assert.ok(profile.styleLabel.length > 0);
  }
  assert.equal(BOT_TACTICAL_PROFILES[BotFaction.Zombie].firearmAffinity, 0);
  assert.ok(
    BOT_TACTICAL_PROFILES[BotFaction.Sniper].preferredMinDist >
      BOT_TACTICAL_PROFILES[BotFaction.Assassin].preferredMaxDist
  );
});

test('jerarquía escalada de 15 niveles del Matón al Jefe Tanque modulada por dificultad', () => {
  let prevSkill = 0;
  for (let i = 0; i < CANONICAL_BOT_FACTIONS.length; i++) {
    const faction = CANONICAL_BOT_FACTIONS[i];
    const tNormal = computeBotCombatTuning(faction, 'normal');
    assert.equal(tNormal.tier, i + 1);
    assert.ok(
      tNormal.skillRating > prevSkill,
      `Tier ${tNormal.tier} (${faction}) debe superar al nivel anterior`
    );
    prevSkill = tNormal.skillRating;
    // Ningún bot tiene aimError = 0 (cero aimbot perfecto)
    assert.ok(tNormal.aimError >= 0.065);
  }

  const matonEasy = computeBotCombatTuning(BotFaction.Thug, 'easy');
  const matonNormal = computeBotCombatTuning(BotFaction.Thug, 'normal');
  const matonHard = computeBotCombatTuning(BotFaction.Thug, 'hard');
  const tanqueHard = computeBotCombatTuning(BotFaction.Boss_Tank, 'hard');

  assert.ok(matonEasy.skillRating < matonNormal.skillRating);
  assert.ok(matonNormal.skillRating < matonHard.skillRating);
  assert.ok(matonHard.aimError > tanqueHard.aimError);
  assert.ok(matonNormal.reactionTicks > tanqueHard.reactionTicks);
});

test('computeBotAim siempre orienta aimFacingRight hacia el enemigo (nunca de espalda)', () => {
  // Bot a la izquierda (x=200), Jugador 1 a la derecha (x=620)
  const botLeft = createPlayerState(2, 'BOT', true, 200, 460, BotFaction.Soldier);
  const p1Right = createPlayerState(1, 'P1', false, 620, 460, BotFaction.Ninja);
  const aimRight = computeBotAim(botLeft, p1Right, 0, 0, WeaponType.Pistol, false);
  assert.equal(aimRight.aimFacingRight, true);
  assert.ok(Math.abs(aimRight.aimAngle) < 0.15);

  // Bot a la derecha (x=760), Jugador 1 a la izquierda (x=180) y arriba (y=300)
  const botRight = createPlayerState(2, 'BOT', true, 760, 460, BotFaction.Sniper);
  const p1LeftUp = createPlayerState(1, 'P1', false, 180, 300, BotFaction.Ninja);
  const aimLeftUp = computeBotAim(botRight, p1LeftUp, 0, 0, WeaponType.Sniper, false);
  assert.equal(aimLeftUp.aimFacingRight, false);
  assert.ok(aimLeftUp.aimAngle < -0.1, 'Debe apuntar hacia arriba cuando P1 está en plataforma superior');
});

test('bot lejos del rango de combate avanza/patrulla sin disparar desde el otro extremo', () => {
  const bot = createPlayerState(2, 'Matón', true, 120, 460, BotFaction.Thug);
  bot.equippedWeapon = WeaponType.Pistol;
  bot.ammo = 12;
  const targetFar = createPlayerState(1, 'P1', false, 700, 460, BotFaction.Ninja);
  const openPlatforms = [{ x: 0, y: 501, w: 960, h: 40, isOneWay: false }];

  const ai = createBotFSMData(BotAIType.Grunt, 'normal', BotFaction.Thug);
  let state = BotAIState.Idle;
  for (let i = 0; i < 40; i++) {
    state = BotAI.evaluate(bot, ai, targetFar, false, 9999, { platforms: openPlatforms });
    const inp = BotAI.computeInput(bot, ai, targetFar, state, null, openPlatforms);
    assert.equal(inp.fire, false, 'Matón lejos del rango cercano-medio no debe disparar');
  }
  assert.equal(state, BotAIState.Chase);
});

test('hasLineOfSight detecta paredes sólidas e ignora plataformas atravesables', () => {
  const platforms = [
    { x: 400, y: 380, w: 30, h: 120, isOneWay: false }, // muro sólido en medio
    { x: 350, y: 340, w: 140, h: 12, isOneWay: true }, // plataforma one-way
  ];
  assert.equal(hasLineOfSight(200, 440, 650, 440, platforms), false);
  assert.equal(hasLineOfSight(200, 300, 650, 300, platforms), true);
});

test('bot en Strafe respeta línea de visión, inercia angular, retroceso y pausas de ráfaga', () => {
  const bot = createPlayerState(2, 'Gánster', true, 200, 460, BotFaction.Gangster);
  bot.equippedWeapon = WeaponType.Uzi;
  bot.ammo = 25;
  const target = createPlayerState(1, 'P1', false, 420, 460, BotFaction.Ninja);

  const ai = createBotFSMData(BotAIType.Grunt, 'hard', BotFaction.Gangster);
  ai.currentState = BotAIState.Strafe;
  ai.inEngageZone = true;
  ai.aimSettleTicks = 0;
  ai.turnConfirmTicks = 0;

  // Caso 1: Muro sólido bloquea la línea de visión -> NO dispara ni gasta balas
  const blockedPlatforms = [{ x: 310, y: 360, w: 24, h: 140, isOneWay: false }];
  BotAI.evaluate(bot, ai, target, false, 9999, { platforms: blockedPlatforms });
  const inputBlocked = BotAI.computeInput(bot, ai, target, BotAIState.Strafe, null, blockedPlatforms);
  assert.equal(inputBlocked.fire, false);

  // Caso 2: Línea libre y rango cercano-medio -> dispara con bloom creciente y pausa entre ráfagas
  const openPlatforms = [{ x: 0, y: 501, w: 960, h: 40, isOneWay: false }];
  BotAI.evaluate(bot, ai, target, false, 9999, { platforms: openPlatforms });
  ai.currentState = BotAIState.Strafe;
  ai.inEngageZone = true;
  ai.aimSettleTicks = 0;
  ai.turnConfirmTicks = 0;
  const inputClear = BotAI.computeInput(bot, ai, target, BotAIState.Strafe, null, openPlatforms);
  assert.equal(inputClear.fire, true);
  assert.equal(inputClear.aimFacingRight, true);
  assert.ok(ai.aimBurstBloom > 0, 'Debe acumular dispersión por retroceso al disparar');

  // Al completar la ráfaga del Gánster (4 disparos), entra en pausa táctica para no vaciar el cargador
  for (let s = 0; s < 3; s++) {
    BotAI.computeInput(bot, ai, target, BotAIState.Strafe, null, openPlatforms);
  }
  assert.ok(ai.burstCooldownTicks > 0, 'Debe activar pausa entre ráfagas para conservar munición');
  const inputPaused = BotAI.computeInput(bot, ai, target, BotAIState.Strafe, null, openPlatforms);
  assert.equal(inputPaused.fire, false);

  // Inercia angular: un cambio brusco de ángulo no salta en 1 solo tick
  const slewed = stepSmoothedAimAngle(0, -1.0, 0.08);
  assert.ok(Math.abs(slewed - -0.08) < 1e-6);
});

test('escopetas y explosivos respetan sus rangos efectivos', () => {
  const shotgunRange = getWeaponEffectiveRange(WeaponType.Shotgun);
  const bazookaRange = getWeaponEffectiveRange(WeaponType.Bazooka);
  assert.ok(shotgunRange.maxFireDist < 300);
  assert.ok(bazookaRange.minSafeDist >= 140);
});

test('findPlatformStepToward guía al bot hacia plataforma elevada alcanzable', () => {
  const platforms = [
    { x: 0, y: 501, w: 960, h: 40, isOneWay: false },
    { x: 300, y: 380, w: 180, h: 12, isOneWay: true },
  ];
  const nav = findPlatformStepToward(340, 465, 420, 345, platforms);
  assert.equal(nav.shouldJump, true);
  assert.ok(nav.moveTargetX >= 320 && nav.moveTargetX <= 460);
});

test('isProjectileThreatening solo detecta proyectiles dirigidos al bot', () => {
  const bot = { id: 2, x: 500, y: 460 };
  // Bala viniendo hacia el bot
  assert.equal(
    isProjectileThreatening(bot, { shooterId: 1, x: 380, y: 460, vx: 600, vy: 0 }),
    true
  );
  // Bala alejándose del bot
  assert.equal(
    isProjectileThreatening(bot, { shooterId: 1, x: 380, y: 460, vx: -600, vy: 0 }),
    false
  );
});
