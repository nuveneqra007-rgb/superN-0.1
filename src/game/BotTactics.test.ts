import test from 'node:test';
import assert from 'node:assert/strict';
import { BotAIType, BotArchetypeDatabase, BotFaction, CANONICAL_BOT_FACTIONS } from './BotData';
import { BotAI, BotAIState, createBotFSMData } from './BotFSM';
import {
  BOT_TACTICAL_PROFILES,
  computeBotAim,
  computeBotCombatTuning,
  computeSquadFlankBias,
  evaluateHazardThreat,
  findExplosiveBarrelOpportunity,
  findPlatformStepToward,
  getBotWeaponMastery,
  getWeaponEffectiveRange,
  hasLineOfSight,
  isProjectileThreatening,
  isTelegraphedSightlineWeapon,
  selectBestWorldWeaponForBot,
  stepSmoothedAimAngle,
} from './BotTactics';
import { createPlayerState, PlayerFSMState } from './PlayerState';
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

test('bot a corta distancia al mismo nivel NO hace pogo-jump y pelea activamente', () => {
  const floorPlatforms = [{ x: 0, y: 501, w: 960, h: 40, isOneWay: false }];
  // Incluso un arquetipo muy ágil (Assassin, flankJumpTendency 0.88) NO debe brincar en CQC
  const bot = createPlayerState(2, 'Asesino', true, 400, 460, BotFaction.Assassin);
  bot.onGround = true;
  const rival = createPlayerState(3, 'Matón', true, 452, 460, BotFaction.Thug);
  rival.onGround = true;

  const ai = createBotFSMData(BotAIType.Ninja, 'hard', BotFaction.Assassin);
  let jumpCount = 0;
  let meleeCount = 0;
  let dodgeCount = 0;

  for (let tick = 0; tick < 120; tick++) {
    // Simular pequeños brincos del rival (-30 px) que antes disparaban el pogo-jump
    rival.y = tick % 20 < 8 ? 430 : 460;
    rival.onGround = rival.y === 460;
    const state = BotAI.evaluate(bot, ai, rival, false, 9999, { platforms: floorPlatforms });
    const inp = BotAI.computeInput(bot, ai, rival, state, null, floorPlatforms);

    if (inp.jump) jumpCount++;
    if (inp.melee) meleeCount++;
    if (state === BotAIState.Dodge) dodgeCount++;
    assert.equal(inp.aimFacingRight, true, 'El bot debe encarar siempre al rival en CQC');
  }

  assert.equal(jumpCount, 0, 'En corta distancia al mismo nivel JAMÁS debe hacer pogo-jump');
  assert.ok(meleeCount > 40 || dodgeCount > 0, 'Debe comprometerse activamente a melee o rodar');
});

test('bot nunca se queda paralizado en Idle cuando existe un enemigo vivo en la arena', () => {
  const floorPlatforms = [{ x: 0, y: 501, w: 960, h: 40, isOneWay: false }];
  const bot = createPlayerState(2, 'Matón', true, 60, 460, BotFaction.Thug);
  bot.onGround = true;
  // Enemigo muy lejos (> AI_DetectionRange * 1.45)
  const farEnemy = createPlayerState(1, 'P1', false, 910, 460, BotFaction.Ninja);
  farEnemy.isAlive = true;

  const ai = createBotFSMData(BotAIType.Grunt, 'normal', BotFaction.Thug);
  assert.equal(ai.currentState, BotAIState.Idle);

  let idleTicks = 0;
  let movingTicks = 0;
  for (let tick = 0; tick < 90; tick++) {
    const state = BotAI.evaluate(bot, ai, farEnemy, false, 9999, { platforms: floorPlatforms });
    const inp = BotAI.computeInput(bot, ai, farEnemy, state, null, floorPlatforms);
    if (state === BotAIState.Idle) idleTicks++;
    if (Math.abs(inp.moveX) > 0.1) movingTicks++;
  }

  assert.equal(idleTicks, 0, 'No debe permanecer en Idle si existe un enemigo vivo');
  assert.equal(movingTicks, 90, 'Debe patrullar/avanzar activamente sin congelarse');
});

test('compromiso CQC: tirador/sniper rueda para reposicionarse y nunca dispara de espalda', () => {
  const floorPlatforms = [{ x: 0, y: 501, w: 960, h: 40, isOneWay: false }];
  const sniper = createPlayerState(2, 'Francotirador', true, 480, 460, BotFaction.Sniper);
  sniper.onGround = true;
  sniper.equippedWeapon = WeaponType.Sniper;
  sniper.ammo = 5;

  const enemyLeft = createPlayerState(1, 'P1', false, 420, 460, BotFaction.Ninja);
  enemyLeft.velocityX = 280; // moviéndose rápido hacia el bot
  enemyLeft.onGround = true;

  const ai = createBotFSMData(BotAIType.Sniper, 'hard', BotFaction.Sniper);
  const state = BotAI.evaluate(sniper, ai, enemyLeft, false, 9999, { platforms: floorPlatforms });
  const inp = BotAI.computeInput(sniper, ai, enemyLeft, state, null, floorPlatforms);

  assert.equal(state, BotAIState.Dodge, 'Sniper en < 85px debe ejecutar rodada táctica para reposicionarse');
  assert.equal(inp.crouch, true, 'La rodada táctica en suelo activa crouch + dirección');
  assert.ok(inp.moveX > 0, 'Debe rodar alejándose del rival a su izquierda');
  assert.equal(inp.jump, false, 'No debe saltar en CQC');
  assert.equal(inp.aimFacingRight, false, 'Nunca debe orientar el arma de espalda al enemigo');
});

test('evaluateHazardThreat evade barril dañado (< 50% HP) y prensa hidráulica descendiendo, e ignora hazards seguros', () => {
  const bot = createPlayerState(2, 'Soldado', true, 440, 470, BotFaction.Soldier);
  bot.onGround = true;

  // Caso 1: Barril sano (25/30 HP >= 50%) -> seguro
  const safeBarrel = { id: 'b1', x: 468, y: 469, w: 24, h: 32, health: 25, maxHealth: 30, explosionRadius: 90 };
  const safeRes = evaluateHazardThreat(bot, [], { barrels: [safeBarrel], presses: [] });
  assert.equal(safeRes.isThreatened, false);
  assert.equal(safeRes.avoidDirX, 0);
  assert.equal(safeRes.shouldDodge, false);

  // Caso 2: Barril dañado (10/30 HP < 50%) cerca del bot (bot a la izquierda del barril) -> evade hacia la izquierda (-1)
  const damagedBarrel = { ...safeBarrel, health: 10 };
  const barrelRes = evaluateHazardThreat(bot, [], { barrels: [damagedBarrel], presses: [] });
  assert.equal(barrelRes.isThreatened, true);
  assert.equal(barrelRes.reason, 'explosive_barrel');
  assert.equal(barrelRes.avoidDirX, -1);
  assert.equal(barrelRes.shouldDodge, true);

  // Caso 3: Prensa hidráulica en reposo (tick 40) -> segura
  const idlePress = {
    id: 'p1',
    x: 420,
    baseY: 340,
    currentY: 340,
    w: 60,
    h: 24,
    tick: 40,
    cycle: 180,
    maxDrop: 100,
    hasSlammedThisCycle: false,
  };
  const idlePressRes = evaluateHazardThreat(bot, [], { barrels: [], presses: [idlePress] });
  assert.equal(idlePressRes.isThreatened, false);

  // Caso 4: Prensa hidráulica descendiendo sobre el bot (tick 116) -> evade con dodge
  const fallingPress = { ...idlePress, tick: 116, currentY: 380 };
  const botRightOfPressCenter = createPlayerState(2, 'Soldado', true, 462, 460, BotFaction.Soldier);
  const pressRes = evaluateHazardThreat(botRightOfPressCenter, [], { barrels: [], presses: [fallingPress] });
  assert.equal(pressRes.isThreatened, true);
  assert.equal(pressRes.reason, 'hydraulic_press');
  assert.equal(pressRes.avoidDirX, 1);
  assert.equal(pressRes.shouldDodge, true);

  // Integración en BotAI.evaluate: prioriza Dodge alejándose del barril dañado
  const target = createPlayerState(1, 'P1', false, 700, 470, BotFaction.Ninja);
  const ai = createBotFSMData(BotAIType.Soldier, 'normal', BotFaction.Soldier);
  const state = BotAI.evaluate(bot, ai, target, false, 9999, {
    platforms: [{ x: 0, y: 501, w: 960, h: 40, isOneWay: false }],
    activeHazards: { barrels: [damagedBarrel], presses: [] },
  });
  const inp = BotAI.computeInput(bot, ai, target, state, null);
  assert.equal(state, BotAIState.Dodge);
  assert.equal(inp.moveX, -1);
  assert.equal(inp.crouch, true);
});

test('findExplosiveBarrelOpportunity detecta barril junto al objetivo (<= 78px) con LOS libre para bots tácticos', () => {
  const openPlatforms = [{ x: 0, y: 501, w: 960, h: 40, isOneWay: false }];
  const blockedPlatforms = [
    { x: 0, y: 501, w: 960, h: 40, isOneWay: false },
    { x: 340, y: 380, w: 28, h: 121, isOneWay: false },
  ];

  const soldier = createPlayerState(2, 'Soldado', true, 180, 470, BotFaction.Soldier);
  soldier.equippedWeapon = WeaponType.Assault;
  soldier.ammo = 20;

  const targetNearBarrel = createPlayerState(1, 'P1', false, 530, 475, BotFaction.Ninja);
  const barrel = { id: 'classic_barrel_center', x: 468, y: 469, w: 24, h: 32, health: 30, maxHealth: 30, explosionRadius: 90 };

  // Con LOS libre y objetivo a ~50px del centro del barril (480, 485) -> detecta oportunidad
  const opp = findExplosiveBarrelOpportunity(soldier, targetNearBarrel, [barrel], openPlatforms);
  assert.ok(opp, 'Soldado con LOS libre debe detectar oportunidad de barril');
  assert.equal(opp.barrelId, 'classic_barrel_center');
  assert.ok(opp.enemyDist <= 78);

  // Con muro sólido bloqueando LOS -> null
  const blockedOpp = findExplosiveBarrelOpportunity(soldier, targetNearBarrel, [barrel], blockedPlatforms);
  assert.equal(blockedOpp, null, 'No debe apuntar al barril si un muro bloquea la línea de visión');

  // Enemigo lejos del barril (> 78px) -> null
  const targetFarFromBarrel = createPlayerState(1, 'P1', false, 640, 475, BotFaction.Ninja);
  assert.equal(findExplosiveBarrelOpportunity(soldier, targetFarFromBarrel, [barrel], openPlatforms), null);

  // Arquetipo no táctico (Zombie / Thug) -> null
  const thug = createPlayerState(3, 'Matón', true, 180, 470, BotFaction.Thug);
  thug.equippedWeapon = WeaponType.Pistol;
  thug.ammo = 10;
  assert.equal(findExplosiveBarrelOpportunity(thug, targetNearBarrel, [barrel], openPlatforms), null);

  // Integración en BotAI: asigna ai.barrelTarget y apunta hacia el barril en Strafe
  const ai = createBotFSMData(BotAIType.Soldier, 'hard', BotFaction.Soldier);
  ai.currentState = BotAIState.Strafe;
  ai.aimSettleTicks = 0;
  ai.turnConfirmTicks = 0;
  BotAI.evaluate(soldier, ai, targetNearBarrel, false, 9999, {
    platforms: openPlatforms,
    activeHazards: { barrels: [barrel], presses: [] },
  });
  assert.ok(ai.barrelTarget, 'BotFSM debe almacenar barrelTarget cuando detecta oportunidad');
  const inp = BotAI.computeInput(soldier, ai, targetNearBarrel, BotAIState.Strafe, null, openPlatforms);
  assert.equal(inp.aimFacingRight, true);
});

test('computeSquadFlankBias evita apilamiento cuando hay bots aliados pegados (< 44px) al mismo objetivo', () => {
  const target = createPlayerState(1, 'P1', false, 600, 460, BotFaction.Ninja);
  const leadBot = createPlayerState(2, 'Soldado 1', true, 490, 460, BotFaction.Soldier);
  const secondaryAgile = createPlayerState(3, 'Asesino', true, 465, 460, BotFaction.Assassin);
  const secondaryHeavy = createPlayerState(4, 'Tanque', true, 465, 460, BotFaction.Boss_Tank);
  const farAlly = createPlayerState(5, 'Agente', true, 220, 460, BotFaction.Agent);

  // Bot líder (más cercano al objetivo) mantiene presión directa sin ceder paso
  const leadBias = computeSquadFlankBias(leadBot, [secondaryAgile], target);
  assert.equal(leadBias.isCrowded, true);
  assert.equal(leadBias.isSecondary, false);
  assert.equal(leadBias.flankDirX, 0);

  // Bot secundario ágil (Assassin, flankJumpTendency 0.88 >= 0.4) aplica flanqueo y prefiere salto a plataforma
  const agileBias = computeSquadFlankBias(secondaryAgile, [leadBot], target);
  assert.equal(agileBias.isCrowded, true);
  assert.equal(agileBias.isSecondary, true);
  assert.notEqual(agileBias.flankDirX, 0);
  assert.equal(agileBias.preferPlatformJump, true);
  assert.ok(agileBias.preferredTargetX > target.x, 'Debe apuntar a cruzar al lado opuesto del objetivo');

  // Bot secundario pesado (Boss_Tank, flankJumpTendency 0.25 < 0.4) flanquea sin saltar a plataformas
  const heavyBias = computeSquadFlankBias(secondaryHeavy, [leadBot], target);
  assert.equal(heavyBias.isSecondary, true);
  assert.equal(heavyBias.preferPlatformJump, false);

  // Si el aliado está lejos (>= 44px en X) no hay apilamiento
  const uncrowded = computeSquadFlankBias(secondaryAgile, [farAlly], target);
  assert.equal(uncrowded.isCrowded, false);
  assert.equal(uncrowded.isSecondary, false);

  // Integración en BotAI: bot secundario ágil en Chase salta a una plataforma superior alcanzable para flanquear
  const platformsWithStep = [
    { x: 0, y: 501, w: 960, h: 40, isOneWay: false },
    { x: 410, y: 370, w: 200, h: 14, isOneWay: true },
  ];
  secondaryAgile.onGround = true;
  const ai = createBotFSMData(BotAIType.Ninja, 'hard', BotFaction.Assassin);
  ai.currentState = BotAIState.Chase;
  ai.jumpCooldown = 0;
  BotAI.evaluate(secondaryAgile, ai, target, false, 9999, {
    platforms: platformsWithStep,
    allyBots: [leadBot],
  });
  const inp = BotAI.computeInput(secondaryAgile, ai, target, BotAIState.Chase, null, platformsWithStep);
  assert.equal(inp.jump, true, 'El bot secundario ágil debe saltar a la plataforma para flanquear en lugar de apilarse');
});

test('isTelegraphedSightlineWeapon identifica Sniper, Bazooka y Lazer para línea guía táctica', () => {
  assert.equal(isTelegraphedSightlineWeapon(WeaponType.Sniper), true);
  assert.equal(isTelegraphedSightlineWeapon(WeaponType.Bazooka), true);
  assert.equal(isTelegraphedSightlineWeapon(WeaponType.Lazer), true);
  assert.equal(isTelegraphedSightlineWeapon(WeaponType.Pistol), false);
  assert.equal(isTelegraphedSightlineWeapon(WeaponType.Uzi), false);
});

test('los 15 bots canónicos tienen meleeStyle, signatureFirearms, signatureMelees y maestría coherente', () => {
  assert.equal(CANONICAL_BOT_FACTIONS.length, 15);
  for (const faction of CANONICAL_BOT_FACTIONS) {
    const profile = BOT_TACTICAL_PROFILES[faction];
    assert.ok(profile.meleeStyle, `Falta meleeStyle para ${faction}`);
    assert.ok(Array.isArray(profile.signatureFirearms), `Falta signatureFirearms para ${faction}`);
    assert.ok(profile.signatureMelees.length > 0, `Falta signatureMelees para ${faction}`);

    // preferredWeapon en BotData debe ser coherente con sus armas firma
    const arch = BotArchetypeDatabase[faction];
    assert.ok(arch.preferredWeapon, `Falta preferredWeapon en BotData para ${faction}`);
    const prefMastery = getBotWeaponMastery(faction, arch.preferredWeapon);
    assert.equal(
      prefMastery.tier,
      'signature',
      `preferredWeapon (${arch.preferredWeapon}) de ${faction} debe ser tier 'signature'`
    );
  }

  // Assassin: firma con SilencedPistol/SilencedUzi/Katana, unfamiliar con Bazooka
  const assassinSp = getBotWeaponMastery(BotFaction.Assassin, WeaponType.SilencedPistol);
  assert.equal(assassinSp.tier, 'signature');
  assert.equal(assassinSp.spreadMult, 0.72);
  assert.equal(assassinSp.aimAcquireMult, 0.78);
  assert.equal(assassinSp.damageMult, 1.12);
  assert.equal(assassinSp.meleeCooldownMult, 0.86);
  assert.equal(assassinSp.pickupPriority, 100);
  assert.equal(getBotWeaponMastery(BotFaction.Assassin, WeaponType.SilencedUzi).tier, 'signature');
  assert.equal(getBotWeaponMastery(BotFaction.Assassin, WeaponType.Katana).tier, 'signature');
  const assassinBazooka = getBotWeaponMastery(BotFaction.Assassin, WeaponType.Bazooka);
  assert.equal(assassinBazooka.tier, 'unfamiliar');
  assert.equal(assassinBazooka.spreadMult, 1.28);
  assert.equal(assassinBazooka.pickupPriority, 20);

  // Zombie: forbidsFirearms = true y cualquier arma de fuego es 'forbidden' (pickupPriority = 0)
  assert.equal(BOT_TACTICAL_PROFILES[BotFaction.Zombie].forbidsFirearms, true);
  const zombiePistol = getBotWeaponMastery(BotFaction.Zombie, WeaponType.Pistol);
  assert.equal(zombiePistol.tier, 'forbidden');
  assert.equal(zombiePistol.pickupPriority, 0);
  assert.equal(getBotWeaponMastery(BotFaction.Zombie, WeaponType.Assault).tier, 'forbidden');
  assert.equal(getBotWeaponMastery(BotFaction.Zombie, WeaponType.Fists).tier, 'signature');

  // Cowboy: signature con Revolver / Magnum, proficient con Shotgun, unfamiliar con Bazooka
  assert.equal(getBotWeaponMastery(BotFaction.Cowboy, WeaponType.Revolver).tier, 'signature');
  assert.equal(getBotWeaponMastery(BotFaction.Cowboy, WeaponType.Magnum).tier, 'signature');
  assert.equal(getBotWeaponMastery(BotFaction.Cowboy, WeaponType.Shotgun).tier, 'proficient');
  assert.equal(getBotWeaponMastery(BotFaction.Cowboy, WeaponType.Bazooka).tier, 'unfamiliar');

  // Boss_Tank: signature con M60 y Bazooka
  assert.equal(getBotWeaponMastery(BotFaction.Boss_Tank, WeaponType.M60).tier, 'signature');
  assert.equal(getBotWeaponMastery(BotFaction.Boss_Tank, WeaponType.Bazooka).tier, 'signature');
});

test('selectBestWorldWeaponForBot prioriza armas firma sobre genéricas y descarta armas prohibidas en Zombie', () => {
  // Cowboy con Pistol (proficient, cargada) elige Revolver (signature) aunque un Bazooka (unfamiliar) esté más cerca
  const cowboyPick = selectBestWorldWeaponForBot(
    BotFaction.Cowboy,
    WeaponType.Pistol,
    12,
    400,
    460,
    [
      { id: 1, weaponType: WeaponType.Bazooka, x: 430, y: 460 },
      { id: 2, weaponType: WeaponType.Revolver, x: 540, y: 460 },
    ]
  );
  assert.ok(cowboyPick, 'Cowboy debe buscar su Revolver firma incluso cargando una pistola genérica');
  assert.equal(cowboyPick.pickup.weaponType, WeaponType.Revolver);
  assert.equal(cowboyPick.mastery.tier, 'signature');
  assert.equal(cowboyPick.isUpgrade, true);

  // Assassin desarmado prefiere Katana (signature) a 150px antes que Bazooka (unfamiliar) a 40px
  const assassinPick = selectBestWorldWeaponForBot(
    BotFaction.Assassin,
    WeaponType.Fists,
    0,
    300,
    460,
    [
      { id: 3, weaponType: WeaponType.Bazooka, x: 340, y: 460 },
      { id: 4, weaponType: WeaponType.Katana, x: 450, y: 460 },
    ]
  );
  assert.ok(assassinPick);
  assert.equal(assassinPick.pickup.weaponType, WeaponType.Katana);

  // Zombie ignora todas las armas de fuego tiradas en el suelo
  const zombieFirearmsOnly = selectBestWorldWeaponForBot(
    BotFaction.Zombie,
    WeaponType.Fists,
    0,
    400,
    460,
    [
      { id: 5, weaponType: WeaponType.M60, x: 420, y: 460 },
      { id: 6, weaponType: WeaponType.Shotgun, x: 435, y: 460 },
    ]
  );
  assert.equal(zombieFirearmsOnly, null, 'Zombie jamás debe seleccionar armas de fuego');

  // Zombie sí puede recoger su arma melee firma (LeadPipe) mientras ignora armas de fuego más cercanas
  const zombieWithPipe = selectBestWorldWeaponForBot(
    BotFaction.Zombie,
    WeaponType.Fists,
    0,
    400,
    460,
    [
      { id: 7, weaponType: WeaponType.Pistol, x: 415, y: 460 },
      { id: 8, weaponType: WeaponType.LeadPipe, x: 480, y: 460 },
    ]
  );
  assert.ok(zombieWithPipe);
  assert.equal(zombieWithPipe.pickup.weaponType, WeaponType.LeadPipe);
});

test('estilos CQC diferenciados producen decisiones distintas en BotFSM (flank_assassin, kite_evade, counter_guard, berserk_frenzy, quickdraw_duelist, relentless_swarm)', () => {
  const floorPlatforms = [{ x: 0, y: 501, w: 960, h: 40, isOneWay: false }];

  // 1. flank_assassin (Assassin): en CQC con dodge disponible rueda ATRAVESANDO al enemigo hacia su espalda
  const assassin = createPlayerState(2, 'Asesino', true, 400, 460, BotFaction.Assassin);
  assassin.onGround = true;
  assassin.equippedWeapon = WeaponType.Katana;
  const targetRight = createPlayerState(1, 'P1', false, 455, 460, BotFaction.Ninja);
  targetRight.onGround = true;
  const assassinAi = createBotFSMData(BotAIType.AssassinMelee, 'hard', BotFaction.Assassin);
  const assassinState = BotAI.evaluate(assassin, assassinAi, targetRight, false, 9999, {
    platforms: floorPlatforms,
  });
  const assassinInput = BotAI.computeInput(assassin, assassinAi, targetRight, assassinState, null, floorPlatforms);
  assert.equal(assassinState, BotAIState.Dodge);
  assert.ok(assassinInput.moveX > 0, 'flank_assassin debe rodar HACIA el enemigo para flanquear su espalda');
  assert.equal(assassinInput.crouch, true);

  // 2. kite_evade (Sniper): en CQC rueda ALEJÁNDOSE del enemigo (dirección opuesta a flank_assassin)
  const sniper = createPlayerState(3, 'Francotirador', true, 400, 460, BotFaction.Sniper);
  sniper.onGround = true;
  sniper.equippedWeapon = WeaponType.Sniper;
  sniper.ammo = 4;
  const sniperAi = createBotFSMData(BotAIType.Hard, 'hard', BotFaction.Sniper);
  const sniperState = BotAI.evaluate(sniper, sniperAi, targetRight, false, 9999, {
    platforms: floorPlatforms,
  });
  const sniperInput = BotAI.computeInput(sniper, sniperAi, targetRight, sniperState, null, floorPlatforms);
  assert.equal(sniperState, BotAIState.Dodge);
  assert.ok(sniperInput.moveX < 0, 'kite_evade debe rodar ALEJÁNDOSE del rival');

  // 3. counter_guard (Police): ante ataque melee cercano del rival activa guardia/bloqueo táctico (block=true)
  const police = createPlayerState(4, 'Policía', true, 400, 460, BotFaction.Police);
  police.onGround = true;
  police.equippedWeapon = WeaponType.Baton;
  const attackingTarget = createPlayerState(1, 'P1', false, 452, 460, BotFaction.Ninja);
  attackingTarget.onGround = true;
  attackingTarget.fsm = PlayerFSMState.MeleeAttack;
  const policeAi = createBotFSMData(BotAIType.Grunt, 'normal', BotFaction.Police);
  const policeState = BotAI.evaluate(police, policeAi, attackingTarget, false, 9999, {
    platforms: floorPlatforms,
  });
  const policeGuardInput = BotAI.computeInput(
    police,
    policeAi,
    attackingTarget,
    policeState,
    null,
    floorPlatforms
  );
  assert.equal(policeState, BotAIState.Attack);
  assert.equal(policeGuardInput.block, true, 'counter_guard debe levantar guardia cuando el rival ataca de cerca');
  assert.equal(policeGuardInput.melee, false);

  // Cuando el rival ya no ataca, Police contraataca
  attackingTarget.fsm = PlayerFSMState.Idle;
  const policeCounterInput = BotAI.computeInput(
    police,
    policeAi,
    attackingTarget,
    BotAIState.Attack,
    null,
    floorPlatforms
  );
  assert.equal(policeCounterInput.block, false);
  assert.equal(policeCounterInput.melee, true, 'counter_guard debe contraatacar en la ventana libre');

  // 4. berserk_frenzy (Boss_Berserker): presión frontal sin bloquear ni retroceder incluso con currentComboPause > 0
  const berserker = createPlayerState(5, 'Jefe Berserker', true, 400, 460, BotFaction.Boss_Berserker);
  berserker.onGround = true;
  berserker.equippedWeapon = WeaponType.Chainsaw;
  const berserkerAi = createBotFSMData(BotAIType.Hulk, 'hard', BotFaction.Boss_Berserker);
  berserkerAi.currentComboPause = 4;
  const berserkerInput = BotAI.computeInput(
    berserker,
    berserkerAi,
    targetRight,
    BotAIState.Attack,
    null,
    floorPlatforms
  );
  assert.equal(berserkerInput.block, false, 'berserk_frenzy jamás bloquea');
  assert.ok(berserkerInput.moveX > 0, 'berserk_frenzy mantiene presión frontal hacia el rival');
  assert.ok(berserkerAi.currentComboPause < 4, 'berserk_frenzy reduce agresivamente currentComboPause');

  // 5. quickdraw_duelist (Cowboy): da un golpe seco y en el siguiente tick retrocede para abrir duelo
  const cowboy = createPlayerState(6, 'Pistolero', true, 400, 460, BotFaction.Cowboy);
  cowboy.onGround = true;
  cowboy.equippedWeapon = WeaponType.Revolver;
  cowboy.ammo = 6;
  const cowboyAi = createBotFSMData(BotAIType.Cowboy, 'normal', BotFaction.Cowboy);
  const cowboyStrike = BotAI.computeInput(cowboy, cowboyAi, targetRight, BotAIState.Attack, null, floorPlatforms);
  assert.equal(cowboyStrike.melee, true, 'quickdraw_duelist lanza golpe seco en CQC');
  const cowboyStepBack = BotAI.computeInput(cowboy, cowboyAi, targetRight, BotAIState.Attack, null, floorPlatforms);
  assert.equal(cowboyStepBack.melee, false);
  assert.ok(cowboyStepBack.moveX < 0, 'quickdraw_duelist retrocede tras el golpe para recuperar distancia de duelo');

  // 6. relentless_swarm (Zombie): persigue y golpea sin pausa y no entra a Pickup por armas de fuego
  const zombie = createPlayerState(7, 'Zombi', true, 300, 460, BotFaction.Zombie);
  zombie.onGround = true;
  const zombieAi = createBotFSMData(BotAIType.Zombie, 'normal', BotFaction.Zombie);
  const farTarget = createPlayerState(1, 'P1', false, 650, 460, BotFaction.Ninja);
  const zombieState = BotAI.evaluate(zombie, zombieAi, farTarget, false, 40, {
    platforms: floorPlatforms,
    nearestWeaponType: WeaponType.Shotgun,
    worldWeapons: [{ id: 9, weaponType: WeaponType.Shotgun, x: 330, y: 460 }],
  });
  assert.notEqual(zombieState, BotAIState.Pickup, 'Zombie nunca entra en Pickup por armas de fuego');
  const zombieAttack = BotAI.computeInput(zombie, zombieAi, targetRight, BotAIState.Attack, null, floorPlatforms);
  assert.equal(zombieAttack.melee, true);
  assert.ok(zombieAttack.moveX > 0);
  assert.equal(zombieAttack.block, false);
});



