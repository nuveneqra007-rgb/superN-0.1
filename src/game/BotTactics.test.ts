import test from 'node:test';
import assert from 'node:assert/strict';
import { BotAIType, BotFaction, CANONICAL_BOT_FACTIONS } from './BotData';
import { BotAI, BotAIState, createBotFSMData } from './BotFSM';
import {
  BOT_TACTICAL_PROFILES,
  computeBotAim,
  findPlatformStepToward,
  getWeaponEffectiveRange,
  hasLineOfSight,
  isProjectileThreatening,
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

test('hasLineOfSight detecta paredes sólidas e ignora plataformas atravesables', () => {
  const platforms = [
    { x: 400, y: 380, w: 30, h: 120, isOneWay: false }, // muro sólido en medio
    { x: 350, y: 340, w: 140, h: 12, isOneWay: true }, // plataforma one-way
  ];
  assert.equal(hasLineOfSight(200, 440, 650, 440, platforms), false);
  assert.equal(hasLineOfSight(200, 300, 650, 300, platforms), true);
});

test('bot en Strafe no dispara si no tiene línea de visión o está en pausa de ráfaga', () => {
  const bot = createPlayerState(2, 'Gánster', true, 200, 460, BotFaction.Gangster);
  bot.equippedWeapon = WeaponType.Uzi;
  bot.ammo = 25;
  const target = createPlayerState(1, 'P1', false, 450, 460, BotFaction.Ninja);

  const ai = createBotFSMData(BotAIType.Grunt, 'hard', BotFaction.Gangster);
  ai.currentState = BotAIState.Strafe;
  ai.aimSettleTicks = 0;
  ai.turnConfirmTicks = 0;

  // Caso 1: Muro sólido bloquea la línea de visión -> NO dispara ni gasta balas
  const blockedPlatforms = [{ x: 310, y: 360, w: 24, h: 140, isOneWay: false }];
  BotAI.evaluate(bot, ai, target, false, 9999, { platforms: blockedPlatforms });
  const inputBlocked = BotAI.computeInput(bot, ai, target, BotAIState.Strafe, null, blockedPlatforms);
  assert.equal(inputBlocked.fire, false);

  // Caso 2: Línea libre y rango óptimo -> dispara orientado hacia el enemigo
  const openPlatforms = [{ x: 0, y: 501, w: 960, h: 40, isOneWay: false }];
  BotAI.evaluate(bot, ai, target, false, 9999, { platforms: openPlatforms });
  ai.currentState = BotAIState.Strafe;
  ai.aimSettleTicks = 0;
  ai.turnConfirmTicks = 0;
  const inputClear = BotAI.computeInput(bot, ai, target, BotAIState.Strafe, null, openPlatforms);
  assert.equal(inputClear.fire, true);
  assert.equal(inputClear.aimFacingRight, true);

  // Al completar la ráfaga del Gánster (4 disparos), entra en pausa táctica para no vaciar el cargador
  for (let s = 0; s < 3; s++) {
    BotAI.computeInput(bot, ai, target, BotAIState.Strafe, null, openPlatforms);
  }
  assert.ok(ai.burstCooldownTicks > 0, 'Debe activar pausa entre ráfagas para conservar munición');
  const inputPaused = BotAI.computeInput(bot, ai, target, BotAIState.Strafe, null, openPlatforms);
  assert.equal(inputPaused.fire, false);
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
