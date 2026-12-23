import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BotFaction } from '../BotData';
import { PlayerFSMState } from '../PlayerState';
import { WeaponType } from '../WeaponData';
import { getWeaponGripConfig } from '../WeaponGripData';
import { clampAimAngle } from '../WeaponKinematics';
import {
  ALL_CANONICAL_BOT_SLUGS,
  getBotRigbyAtlasUrl,
  getBotSpriteSlug,
} from './botSpritePack';
import {
  ALL_BOT_RIGBY_ANIMS,
  BOT_RIGBY_META,
  BotRigbyAnimName,
  computeBotRigbyMuzzleWorld,
  computeBotRigbyWeaponTransform,
  getBotRigbyAnimFrames,
  isBotRigbyAimableWeapon,
  resolveBotRigbyAnim,
  resolveBotRigbyAttackAnim,
  stepBotRigbyAction,
} from './botRigbyRenderer';

const ALL_15_CANONICAL_BOTS: BotFaction[] = [
  BotFaction.Thug,
  BotFaction.Punk,
  BotFaction.Biker,
  BotFaction.Gangster,
  BotFaction.Police,
  BotFaction.MetroCop,
  BotFaction.Mutant,
  BotFaction.Zombie,
  BotFaction.Soldier,
  BotFaction.Agent,
  BotFaction.Assassin,
  BotFaction.Cowboy,
  BotFaction.Sniper,
  BotFaction.Boss_Berserker,
  BotFaction.Boss_Tank,
];

test('Rigby2D Aislamiento estricto: protagonistas retornan null y los 15 bots resuelven atlas Rigby2D', () => {
  for (const hero of [BotFaction.Ninja, BotFaction.Gymrat, BotFaction.Santa, 'ninja', 'gymrat', 'santaclo']) {
    assert.equal(getBotSpriteSlug(hero), null, `Protagonista ${hero} no debe resolver slug de bot`);
    assert.equal(getBotRigbyAtlasUrl(hero), null, `Protagonista ${hero} no debe resolver atlas Rigby2D`);
  }

  assert.equal(ALL_CANONICAL_BOT_SLUGS.length, 15);
  for (const faction of ALL_15_CANONICAL_BOTS) {
    const slug = getBotSpriteSlug(faction);
    assert.ok(slug, `Bot ${faction} debe resolver slug`);
    const url = getBotRigbyAtlasUrl(faction);
    assert.equal(url, `/assets/sprites/bot/rigby/bot_${slug}.png`);
    assert.equal(BOT_RIGBY_META.bots[slug].sheetUrl, url);
  }
});

test('Rigby2D Integridad de los 15 atlas PNG en disco y los 85 frames de las 12 animaciones', () => {
  assert.equal(BOT_RIGBY_META.frameWidth, 148);
  assert.equal(BOT_RIGBY_META.frameHeight, 157);
  assert.deepEqual(BOT_RIGBY_META.origin, [74, 112]);
  assert.equal(BOT_RIGBY_META.fps, 15);
  assert.equal(ALL_BOT_RIGBY_ANIMS.length, 12);

  let totalFrames = 0;
  for (const anim of ALL_BOT_RIGBY_ANIMS) {
    const frames = getBotRigbyAnimFrames(anim);
    assert.ok(frames.length > 0, `Animación ${anim} no puede estar vacía`);
    totalFrames += frames.length;
  }
  assert.equal(totalFrames, 85, 'Rigby2D debe contener exactamente 85 frames en las 12 animaciones');

  for (const slug of ALL_CANONICAL_BOT_SLUGS) {
    const entry = BOT_RIGBY_META.bots[slug];
    assert.ok(entry, `Falta entrada Rigby2D para ${slug}`);
    assert.ok(entry.handColor.startsWith('#'), `handColor inválido en ${slug}`);
    if (slug === 'tank' || slug === 'berserker') {
      assert.equal(entry.scale, 1.08, `${slug} debe tener scale 1.08`);
    } else {
      assert.equal(entry.scale, 1.0, `${slug} debe tener scale 1.0`);
    }

    const diskPath = path.resolve(process.cwd(), 'public', entry.sheetUrl.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Falta PNG Rigby2D en disco: ${diskPath}`);
    const buf = fs.readFileSync(diskPath);
    assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `PNG inválido: ${diskPath}`);
    const pngW = buf.readUInt32BE(16);
    const pngH = buf.readUInt32BE(20);

    for (const anim of ALL_BOT_RIGBY_ANIMS) {
      for (const fr of getBotRigbyAnimFrames(anim)) {
        const [sx, sy, sw, sh] = fr.rect;
        assert.ok(sx >= 0 && sy >= 0 && sx + sw <= pngW && sy + sh <= pngH, `Rect fuera de rango en ${slug}:${anim}`);
      }
    }
  }
});

test('Rigby2D resolveBotRigbyAnim mapea las 53 armas y todos los estados de locomoción', () => {
  const allWeapons = Object.values(WeaponType);
  assert.equal(allWeapons.length, 53, 'Debe cubrir exactamente las 53 armas de SuperN');

  const attackingState = {
    fsm: PlayerFSMState.MeleeAttack,
    onGround: true,
    velocityX: 0,
  };

  for (const wpn of allWeapons) {
    const anim = resolveBotRigbyAnim(attackingState, wpn);
    const grip = getWeaponGripConfig(wpn);
    let expected: BotRigbyAnimName;
    if (wpn === WeaponType.Fists) {
      expected = 'unarmed';
    } else if (
      wpn === WeaponType.Chainsaw ||
      wpn === WeaponType.Flamethrower ||
      wpn === WeaponType.M60 ||
      (grip.chainsawVibration ?? 0) > 0 ||
      (grip.waistMountY ?? 0) !== 0
    ) {
      expected = 'heavy_hold';
    } else if (grip.carryPose === 'one_hand_blade' || grip.carryPose === 'one_hand_blunt') {
      expected = 'melee1h';
    } else if (grip.carryPose === 'two_hand_heavy') {
      expected = 'melee2h';
    } else if (grip.carryPose === 'pistol') {
      expected = 'shoot1h';
    } else if (grip.carryPose === 'rifle') {
      expected = 'shoot2h';
    } else {
      expected = 'throw';
    }
    assert.equal(anim, expected, `Arma ${wpn} (pose=${grip.carryPose}) debería mapear a ${expected} y obtuvo ${anim}`);
  }

  // Sin arma / null / 'None'
  assert.equal(resolveBotRigbyAttackAnim(null), 'unarmed');
  assert.equal(resolveBotRigbyAttackAnim('None'), 'unarmed');

  // Prioridad de estados de locomoción y acciones especiales
  assert.equal(
    resolveBotRigbyAnim({ fsm: PlayerFSMState.Roll, onGround: true, velocityX: 250, rollTicks: 10 }, WeaponType.Assault),
    'roll'
  );
  assert.equal(
    resolveBotRigbyAnim({ fsm: PlayerFSMState.Idle, onGround: true, velocityX: 0, isThrowing: true }, WeaponType.Assault),
    'throw'
  );
  assert.equal(
    resolveBotRigbyAnim({ fsm: PlayerFSMState.Jump, onGround: false, velocityX: 120 }, WeaponType.Pistol),
    'jump'
  );
  assert.equal(
    resolveBotRigbyAnim({ fsm: PlayerFSMState.Run, onGround: true, velocityX: 240 }, WeaponType.Katana),
    'run'
  );
  assert.equal(
    resolveBotRigbyAnim({ fsm: PlayerFSMState.Walk, onGround: true, velocityX: 90, isMovingHorizontally: true }, WeaponType.Katana),
    'walk'
  );
  assert.equal(
    resolveBotRigbyAnim({ fsm: PlayerFSMState.Idle, onGround: true, velocityX: 0 }, WeaponType.Katana),
    'idle'
  );
});

test('Rigby2D weapon_socket respeta Bazooka (shoulderMountY sin puño encima), Chainsaw vibration, aimAngle y roll', () => {
  const shootFrame = getBotRigbyAnimFrames('shoot2h')[1];
  const bazookaTf = computeBotRigbyWeaponTransform({
    slug: 'tank',
    anim: 'shoot2h',
    frame: shootFrame,
    weaponType: WeaponType.Bazooka,
    fsm: PlayerFSMState.RangedFire,
    aimAngle: -0.35,
  });
  const assaultTf = computeBotRigbyWeaponTransform({
    slug: 'tank',
    anim: 'shoot2h',
    frame: shootFrame,
    weaponType: WeaponType.Assault,
    fsm: PlayerFSMState.RangedFire,
    aimAngle: -0.35,
  });
  assert.equal(bazookaTf.showWeapon, true);
  assert.equal(bazookaTf.drawFistOverlay, false, 'Bazooka al hombro no debe tapar el tubo con puño');
  assert.ok(bazookaTf.handY < assaultTf.handY, 'Bazooka debe aplicar shoulderMountY negativo');
  assert.equal(assaultTf.drawFistOverlay, true, 'Assault debe dibujar puño pixel-art sobre el mango');
  assert.equal(assaultTf.handColor, BOT_RIGBY_META.bots.tank.handColor);

  // aimAngle combinado con angleDeg en disparos
  const straightTf = computeBotRigbyWeaponTransform({
    slug: 'soldier',
    anim: 'shoot2h',
    frame: shootFrame,
    weaponType: WeaponType.Assault,
    fsm: PlayerFSMState.RangedFire,
    aimAngle: 0,
  });
  assert.ok(Math.abs(assaultTf.angleRad - (straightTf.angleRad - 0.35)) < 1e-6);

  // Micro-vibración en heavy_hold durante impact
  const heavyImpact = getBotRigbyAnimFrames('heavy_hold')[1];
  assert.equal(heavyImpact.event, 'impact');
  const vibA = computeBotRigbyWeaponTransform({
    slug: 'berserker',
    anim: 'heavy_hold',
    frame: heavyImpact,
    weaponType: WeaponType.Chainsaw,
    fsm: PlayerFSMState.MeleeAttack,
    worldTick: 1,
  });
  const vibB = computeBotRigbyWeaponTransform({
    slug: 'berserker',
    anim: 'heavy_hold',
    frame: heavyImpact,
    weaponType: WeaponType.Chainsaw,
    fsm: PlayerFSMState.MeleeAttack,
    worldTick: 2,
  });
  assert.notEqual(vibA.handX, vibB.handX, 'Chainsaw en heavy_hold impact debe vibrar');

  // Roll oculta arma
  const rollTf = computeBotRigbyWeaponTransform({
    slug: 'soldier',
    anim: 'roll',
    frame: getBotRigbyAnimFrames('roll')[2],
    weaponType: WeaponType.Assault,
    fsm: PlayerFSMState.Roll,
  });
  assert.equal(rollTf.showWeapon, false);

  // Muzzle world reflejado correctamente según facingRight
  const baseBot = {
    x: 400,
    y: 300,
    facingRight: true,
    aimFacingRight: true,
    aimAngle: 0,
    fsm: PlayerFSMState.RangedFire,
    equippedWeapon: WeaponType.Assault,
    rigbyActionAnim: 'shoot2h' as const,
    rigbyActionElapsed: 1 / 15,
    rigbyAnim: 'shoot2h' as const,
    rigbyAnimTime: 1 / 15,
  };
  const mRight = computeBotRigbyMuzzleWorld({ slug: 'soldier', bot: baseBot });
  const mLeft = computeBotRigbyMuzzleWorld({
    slug: 'soldier',
    bot: { ...baseBot, facingRight: false, aimFacingRight: false },
  });
  assert.ok(mRight.x > 400 && mLeft.x < 400);
  assert.ok(Math.abs((mRight.x - 400) + (mLeft.x - 400)) < 1e-6, 'Muzzle debe ser simétrico al espejar');
});

test('Rigby2D stepBotRigbyAction reproduce secuencia completa desde frame 0 y dispara evento exactamente una vez', () => {
  const cases: Array<{ anim: BotRigbyAnimName; expectedEvent: 'impact' | 'fire' | 'release' }> = [
    { anim: 'unarmed', expectedEvent: 'impact' },
    { anim: 'melee1h', expectedEvent: 'impact' },
    { anim: 'melee2h', expectedEvent: 'impact' },
    { anim: 'heavy_hold', expectedEvent: 'impact' },
    { anim: 'shoot1h', expectedEvent: 'fire' },
    { anim: 'shoot2h', expectedEvent: 'fire' },
    { anim: 'throw', expectedEvent: 'release' },
  ];

  for (const c of cases) {
    let elapsed = 0;
    let triggered = false;
    let triggerCount = 0;
    let triggerFrame = -1;
    let completed = false;
    let ticks = 0;

    while (!completed && ticks < 120) {
      const res = stepBotRigbyAction(c.anim, elapsed, 1 / 60, triggered);
      elapsed = res.nextElapsedSec;
      if (res.eventFired) {
        assert.equal(res.eventFired, c.expectedEvent);
        triggered = true;
        triggerCount++;
        triggerFrame = res.frameIndex;
      }
      completed = res.completed;
      ticks++;
    }

    assert.equal(completed, true, `${c.anim} debe completar su secuencia`);
    assert.equal(triggerCount, 1, `${c.anim} debe disparar su evento exactamente 1 vez (cero daño fantasma)`);
    assert.ok(triggerFrame >= 1, `${c.anim} debe tener al menos 1 frame de anticipación antes del evento`);
  }
});

test('Rigby2D apuntado unificado: isAiming resuelve postura de apuntado solo en armas a distancia y respeta prioridades', () => {
  // Clasificación de armas que apuntan con renderAimPointer
  for (const ranged of [
    WeaponType.Pistol,
    WeaponType.Assault,
    WeaponType.Sniper,
    WeaponType.Bazooka,
    WeaponType.Lazer,
    WeaponType.Flamethrower,
    WeaponType.M60,
    WeaponType.Bow,
  ]) {
    assert.equal(isBotRigbyAimableWeapon(ranged), true, `${ranged} debe considerarse arma a distancia apuntable`);
  }
  for (const nonRanged of [WeaponType.Fists, WeaponType.Katana, WeaponType.Chainsaw, WeaponType.Grenade, null, 'None']) {
    assert.equal(isBotRigbyAimableWeapon(nonRanged), false, `${String(nonRanged)} no debe activar puntero de apuntado`);
  }

  // En Idle y Walk con isAiming=true -> postura de apuntado según arma
  assert.equal(
    resolveBotRigbyAnim({ fsm: PlayerFSMState.Idle, onGround: true, velocityX: 0, isAiming: true }, WeaponType.Pistol),
    'shoot1h'
  );
  assert.equal(
    resolveBotRigbyAnim(
      { fsm: PlayerFSMState.Walk, onGround: true, velocityX: 90, isMovingHorizontally: true, isAiming: true },
      WeaponType.Sniper
    ),
    'shoot2h'
  );
  assert.equal(
    resolveBotRigbyAnim({ fsm: PlayerFSMState.Idle, onGround: true, velocityX: 0, isAiming: true }, WeaponType.Bazooka),
    'shoot2h'
  );
  assert.equal(
    resolveBotRigbyAnim({ fsm: PlayerFSMState.Idle, onGround: true, velocityX: 0, isAiming: true }, WeaponType.M60),
    'heavy_hold'
  );
  assert.equal(
    resolveBotRigbyAnim({ fsm: PlayerFSMState.Idle, onGround: true, velocityX: 0, isAiming: true }, WeaponType.Flamethrower),
    'heavy_hold'
  );

  // Con Fists o Melee + isAiming=true -> mantiene locomoción normal
  assert.equal(
    resolveBotRigbyAnim({ fsm: PlayerFSMState.Idle, onGround: true, velocityX: 0, isAiming: true }, WeaponType.Fists),
    'idle'
  );
  assert.equal(
    resolveBotRigbyAnim(
      { fsm: PlayerFSMState.Walk, onGround: true, velocityX: 90, isMovingHorizontally: true, isAiming: true },
      WeaponType.Katana
    ),
    'walk'
  );

  // Prioridades superiores (Roll / KnockedDown / Throwing) prevalecen sobre isAiming=true
  assert.equal(
    resolveBotRigbyAnim({ fsm: PlayerFSMState.Roll, onGround: true, velocityX: 250, rollTicks: 8, isAiming: true }, WeaponType.Sniper),
    'roll'
  );
  assert.equal(
    resolveBotRigbyAnim({ fsm: PlayerFSMState.KnockedDown, onGround: true, velocityX: 0, isAiming: true }, WeaponType.Sniper),
    'idle'
  );
  assert.equal(
    resolveBotRigbyAnim({ fsm: PlayerFSMState.Idle, onGround: true, velocityX: 0, isThrowing: true, isAiming: true }, WeaponType.Sniper),
    'throw'
  );
});

test('Rigby2D computeBotRigbyWeaponTransform aplica clampAimAngle con isAiming=true y actualiza boca del cañón', () => {
  const idleFrame = getBotRigbyAnimFrames('idle')[0];
  const baseTf = computeBotRigbyWeaponTransform({
    slug: 'sniper',
    anim: 'idle',
    frame: idleFrame,
    weaponType: WeaponType.Sniper,
    fsm: PlayerFSMState.Idle,
    aimAngle: -0.45,
    isAiming: false,
  });
  const aimedTf = computeBotRigbyWeaponTransform({
    slug: 'sniper',
    anim: 'idle',
    frame: idleFrame,
    weaponType: WeaponType.Sniper,
    fsm: PlayerFSMState.Idle,
    aimAngle: -0.45,
    isAiming: true,
  });
  const clampedExtremeTf = computeBotRigbyWeaponTransform({
    slug: 'sniper',
    anim: 'idle',
    frame: idleFrame,
    weaponType: WeaponType.Sniper,
    fsm: PlayerFSMState.Idle,
    aimAngle: 2.5,
    isAiming: true,
  });

  // Sin isAiming en idle no aplica rotación de apuntado; con isAiming sí aplica clampAimAngle
  assert.ok(Math.abs(aimedTf.angleRad - (baseTf.angleRad - 0.45)) < 1e-6);
  assert.ok(Math.abs(clampedExtremeTf.angleRad - (baseTf.angleRad + clampAimAngle(2.5))) < 1e-6);
  // Al apuntar hacia arriba (-0.45 rad), muzzleLocalY sube (menor Y) respecto a apuntar recto
  assert.ok(aimedTf.muzzleLocalY < baseTf.muzzleLocalY, 'muzzleLocalY debe subir al apuntar hacia arriba');

  // Coherencia en coordenadas de mundo al sostener apuntado en Idle
  const aimBotBase = {
    x: 500,
    y: 320,
    facingRight: true,
    aimFacingRight: true,
    aimAngle: 0,
    isAiming: true,
    fsm: PlayerFSMState.Idle,
    equippedWeapon: WeaponType.Sniper,
    rigbyAnim: 'shoot2h' as const,
    rigbyAnimTime: 0,
  };
  const muzzleFlat = computeBotRigbyMuzzleWorld({ slug: 'sniper', bot: aimBotBase });
  const muzzleUp = computeBotRigbyMuzzleWorld({
    slug: 'sniper',
    bot: { ...aimBotBase, aimAngle: -0.5 },
  });
  assert.ok(muzzleUp.y < muzzleFlat.y, 'La boca del cañón en mundo debe elevarse al apuntar hacia arriba');
});

