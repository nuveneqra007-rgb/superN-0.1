import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  WeaponDatabase,
  WeaponType,
  getWeapon,
  getWeaponBallisticType,
  getWeaponSoundProfile,
  slotForWeapon,
} from './WeaponData';
import { getWeaponGripConfig } from './WeaponGripData';
import {
  MAX_AIM_ANGLE_RAD,
  checkWeaponKinematicsCoverage,
  clampAimAngle,
  computeBowChargeMetrics,
  computeWeaponKinematics,
  computeWeaponMuzzleWorld,
  getOneHandMeleeSwingAngle,
  getThrowUpHandPose,
  getTwoHandHeavySwingAngle,
  solveTwoBoneArmIK,
} from './WeaponKinematics';
import { fireWeaponProjectiles } from './WeaponFireSystem';

const ALL_WEAPON_TYPES = Object.values(WeaponType) as WeaponType[];

test('Cobertura total de las 53 armas en WeaponDatabase, grips, balística, sonido y ranuras', () => {
  assert.equal(ALL_WEAPON_TYPES.length, 53);

  const report = checkWeaponKinematicsCoverage(ALL_WEAPON_TYPES);
  assert.equal(report.total, 53);
  assert.equal(report.covered, 53);
  assert.deepEqual(report.missing, []);

  for (const wType of ALL_WEAPON_TYPES) {
    const data = getWeapon(wType);
    const grip = getWeaponGripConfig(wType);
    const ballistic = getWeaponBallisticType(wType);
    const sound = getWeaponSoundProfile(wType);
    const slot = slotForWeapon(wType);

    assert.equal(data.type, wType);
    assert.ok(WeaponDatabase[wType], `Falta WeaponDatabase[${wType}]`);
    assert.ok(grip.drawW > 0 && grip.drawH > 0, `Dimensiones inválidas en ${wType}`);
    assert.ok(Number.isFinite(grip.muzzleX) && Number.isFinite(grip.muzzleY), `muzzle inválido en ${wType}`);
    assert.ok(Boolean(ballistic), `Balística faltante en ${wType}`);
    assert.ok(Boolean(sound), `Perfil sonoro faltante en ${wType}`);
    assert.ok(slot !== null, `slotForWeapon nulo para ${wType}`);
  }
});

test('solveTwoBoneArmIK respeta longitudes de hueso sin colapso ni NaN', () => {
  const upper = 13;
  const fore = 12.5;

  const reachable = solveTwoBoneArmIK(0, -6, 15, -2, upper, fore, 1);
  assert.equal(reachable.clamped, false);
  const dUpper = Math.hypot(reachable.elbowX - reachable.shoulderX, reachable.elbowY - reachable.shoulderY);
  const dFore = Math.hypot(reachable.handX - reachable.elbowX, reachable.handY - reachable.elbowY);
  assert.ok(Math.abs(dUpper - upper) < 0.05);
  assert.ok(Math.abs(dFore - fore) < 0.05);

  const stretched = solveTwoBoneArmIK(0, -6, 80, 0, upper, fore, 1);
  assert.equal(stretched.clamped, true);
  assert.ok(Math.hypot(stretched.handX - stretched.shoulderX, stretched.handY - stretched.shoulderY) <= upper + fore);
  assert.ok(Number.isFinite(stretched.elbowX) && Number.isFinite(stretched.elbowY));
});

test('computeWeaponKinematics y computeWeaponMuzzleWorld para Ninja, Gymrat y Santa en rango [-85°, +85°]', () => {
  assert.equal(clampAimAngle(Math.PI), MAX_AIM_ANGLE_RAD);
  assert.equal(clampAimAngle(-Math.PI), -MAX_AIM_ANGLE_RAD);

  const chars = ['ninja', 'gymrat', 'santaclo'] as const;
  const angles = [
    (-85 * Math.PI) / 180,
    (-45 * Math.PI) / 180,
    0,
    (45 * Math.PI) / 180,
    (85 * Math.PI) / 180,
  ];
  const sampleWeapons: WeaponType[] = [
    WeaponType.Pistol,
    WeaponType.Katana,
    WeaponType.Assault,
    WeaponType.Bazooka,
    WeaponType.M60,
    WeaponType.Bow,
    WeaponType.Axe,
  ];

  for (const characterId of chars) {
    for (const weaponType of sampleWeapons) {
      for (const aimAngle of angles) {
        const kin = computeWeaponKinematics({
          characterId,
          weaponType,
          aimAngle,
          isAiming: true,
        });
        assert.ok(Number.isFinite(kin.hand.x) && Number.isFinite(kin.hand.y));
        assert.ok(Number.isFinite(kin.elbow.x) && Number.isFinite(kin.elbow.y));
        assert.ok(Number.isFinite(kin.muzzleLocal.x) && Number.isFinite(kin.muzzleLocal.y));

        const worldRight = computeWeaponMuzzleWorld({
          x: 200,
          y: 300,
          facingRight: true,
          aimAngle,
          weaponType,
          characterId,
        });
        const worldLeft = computeWeaponMuzzleWorld({
          x: 200,
          y: 300,
          facingRight: false,
          aimAngle,
          weaponType,
          characterId,
        });

        assert.ok(worldRight.x > 200, `${characterId}/${weaponType} derecha debe quedar adelante`);
        assert.ok(worldLeft.x < 200, `${characterId}/${weaponType} izquierda debe quedar espejado`);

        if (aimAngle < -0.5) {
          assert.ok(worldRight.y < 300, `Apuntado arriba debe subir la boca en ${weaponType}`);
        } else if (aimAngle > 0.5) {
          assert.ok(worldRight.y > 295, `Apuntado abajo debe bajar la boca en ${weaponType}`);
        }
      }

      // Agachado debe descender hombro y mano
      const standing = computeWeaponKinematics({
        characterId,
        weaponType,
        aimAngle: 0,
        isAiming: true,
        isCrouching: false,
      });
      const crouching = computeWeaponKinematics({
        characterId,
        weaponType,
        aimAngle: 0,
        isAiming: true,
        isCrouching: true,
      });
      assert.ok(crouching.shoulder.y > standing.shoulder.y);
      assert.ok(crouching.hand.y > standing.hand.y);
    }
  }
});

test('Curvas de carga de Bow, curvas melee 1M/2M, retroceso y throw_up keyframes', () => {
  const bow0 = computeBowChargeMetrics(0);
  const bowMin = computeBowChargeMetrics(10);
  const bowMid = computeBowChargeMetrics(25);
  const bowMax = computeBowChargeMetrics(40);
  const bowOver = computeBowChargeMetrics(90);

  assert.equal(bow0.damage, 15);
  assert.equal(bow0.drawPullbackPx, 0);
  assert.equal(bowMin.damage, 15);
  assert.equal(bowMid.damage, 33);
  assert.equal(bowMax.damage, 50);
  assert.equal(bowMax.drawPullbackPx, 12);
  assert.equal(bowOver.damage, 50);

  for (const characterId of ['ninja', 'gymrat', 'santaclo'] as const) {
    for (const chargeTicks of [0, 40]) {
      const bowKin = computeWeaponKinematics({
        characterId,
        weaponType: WeaponType.Bow,
        aimAngle: 0,
        isAiming: true,
        bowChargeTicks: chargeTicks,
      });
      assert.ok(bowKin.foregripShoulder && bowKin.foregripElbow && bowKin.foregripHand);
      if (chargeTicks === 40) {
        assert.ok(bowKin.foregripHand.x < bowKin.hand.x - 10, `${characterId} Bow debe tensar cuerda atrás`);
      }
      // Brazo trasero (cuerda): shoulder -> elbow -> foregripHand
      const rearUpper = Math.hypot(bowKin.elbow.x - bowKin.shoulder.x, bowKin.elbow.y - bowKin.shoulder.y);
      const rearFore = Math.hypot(bowKin.foregripHand.x - bowKin.elbow.x, bowKin.foregripHand.y - bowKin.elbow.y);
      assert.ok(Math.abs(rearUpper - bowKin.skeleton.upperArmLen) < 0.05);
      assert.ok(Math.abs(rearFore - bowKin.skeleton.forearmLen) < 0.05);

      // Brazo delantero (arco): foregripShoulder -> foregripElbow -> hand
      const frontUpper = Math.hypot(
        bowKin.foregripElbow.x - bowKin.foregripShoulder.x,
        bowKin.foregripElbow.y - bowKin.foregripShoulder.y
      );
      const frontFore = Math.hypot(
        bowKin.hand.x - bowKin.foregripElbow.x,
        bowKin.hand.y - bowKin.foregripElbow.y
      );
      assert.ok(Math.abs(frontUpper - (bowKin.skeleton.upperArmLen + 1.5)) < 0.05);
      assert.ok(Math.abs(frontFore - (bowKin.skeleton.forearmLen + 1.5)) < 0.05);
    }
  }

  const restPistol = computeWeaponKinematics({
    characterId: 'gymrat',
    weaponType: WeaponType.Magnum,
    aimAngle: 0,
    isAiming: true,
    recoilProgress: 0,
  });
  const firedPistol = computeWeaponKinematics({
    characterId: 'gymrat',
    weaponType: WeaponType.Magnum,
    aimAngle: 0,
    isAiming: true,
    recoilProgress: 1,
  });
  assert.ok(firedPistol.weaponAngle < restPistol.weaponAngle);
  assert.ok(firedPistol.recoilKickX > 0);

  // Curvas melee 1M / 2M y throw_up
  assert.ok(getOneHandMeleeSwingAngle(0.25) < 0);
  assert.ok(getOneHandMeleeSwingAngle(0.8) > 0);
  assert.ok(getTwoHandHeavySwingAngle(0.5) < -1.4);
  assert.ok(getTwoHandHeavySwingAngle(0.78) > 1.0);
  assert.equal(getThrowUpHandPose(2).y, -18);
  assert.equal(getThrowUpHandPose(3).x, 18);
});

test('fireWeaponProjectiles aplica reglas especiales de Bow, Lazer, FlareGun, DarkShotgun, SawedOff, Magnum y Sniper', () => {
  let idCounter = 1;
  const nextId = () => idCounter++;

  const bowMax = fireWeaponProjectiles({
    weaponType: WeaponType.Bow,
    shooterId: 1,
    muzzleX: 100,
    muzzleY: 200,
    dir: 1,
    damageMultiplier: 1,
    nextEntityId: nextId,
    bowChargeTicks: 40,
  });
  assert.equal(bowMax.projectiles.length, 1);
  assert.equal(bowMax.projectiles[0].damage, 50);
  assert.equal(bowMax.projectiles[0].isStealth, true);

  const lazer = fireWeaponProjectiles({
    weaponType: WeaponType.Lazer,
    shooterId: 1,
    muzzleX: 100,
    muzzleY: 200,
    dir: 1,
    damageMultiplier: 1,
    nextEntityId: nextId,
  });
  assert.equal(lazer.projectiles[0].damage, 2);
  assert.equal(lazer.projectiles[0].isLaser, true);

  const flare = fireWeaponProjectiles({
    weaponType: WeaponType.FlareGun,
    shooterId: 1,
    muzzleX: 100,
    muzzleY: 200,
    dir: 1,
    damageMultiplier: 1,
    nextEntityId: nextId,
  });
  assert.equal(flare.projectiles[0].isFlare, true);
  assert.equal(flare.projectiles[0].onFireDuration, 300);
  assert.ok(Math.abs((flare.projectiles[0].burnDamagePerTick ?? 0) - 10 / 60) < 1e-6);

  const darkShotgun = fireWeaponProjectiles({
    weaponType: WeaponType.DarkShotgun,
    shooterId: 1,
    muzzleX: 100,
    muzzleY: 200,
    dir: 1,
    damageMultiplier: 1,
    nextEntityId: nextId,
  });
  assert.equal(darkShotgun.projectiles.length, 6);
  assert.equal(darkShotgun.projectiles[0].lifestealRatio, 0.5);

  const sawedOff = fireWeaponProjectiles({
    weaponType: WeaponType.SawedOff,
    shooterId: 1,
    muzzleX: 100,
    muzzleY: 200,
    dir: 1,
    damageMultiplier: 1,
    nextEntityId: nextId,
  });
  assert.equal(sawedOff.projectiles.length, 6);
  assert.equal(sawedOff.projectiles[0].damage, 15);
  assert.equal(sawedOff.projectiles[0].knockbackOverrideX, 290);

  const magnum = fireWeaponProjectiles({
    weaponType: WeaponType.Magnum,
    shooterId: 1,
    muzzleX: 100,
    muzzleY: 200,
    dir: 1,
    damageMultiplier: 1,
    nextEntityId: nextId,
  });
  assert.equal(magnum.projectiles[0].pierceRemaining, 2);

  const sniper = fireWeaponProjectiles({
    weaponType: WeaponType.Sniper,
    shooterId: 1,
    muzzleX: 100,
    muzzleY: 200,
    dir: 1,
    damageMultiplier: 1,
    nextEntityId: nextId,
  });
  assert.equal(sniper.projectiles[0].pierceRemaining, 99);
});

test('Sprites refinados (6 cuadros) existen como PNG válidos y frameMeta.json coincide con sus dimensiones', () => {
  const frameMetaPath = path.resolve(process.cwd(), 'src/data/frameMeta.json');
  const frameMeta = JSON.parse(fs.readFileSync(frameMetaPath, 'utf8')) as Record<
    string,
    {
      image: string;
      totalFrames: number;
      width: number;
      height: number;
      frameDurations: number[];
    }
  >;

  const requiredAnimations = [
    'ninja_walk',
    'ninja_run',
    'ninja_jump',
    'ninja_roll',
    'ninja_katana_attack',
    'ninja_machete_attack',
    'ninja_knife_attack',
    'ninja_baton_attack',
    'ninja_shockbaton_attack',
    'ninja_whip_attack',
    'ninja_cuestick_attack',
    'ninja_unarmed_attack',
    'ninja_axe_attack',
    'ninja_bat_attack',
    'ninja_leadpipe_attack',
    'ninja_hammer_attack',
    'ninja_chainsaw_attack',
    'ninja_chain_attack',
    'ninja_flagpole_attack',
    'ninja_chair_attack',
    'ninja_pipe_attack',
    'ninja_bottle_attack',
    'ninja_teapot_attack',
    'ninja_pillow_attack',
    'gymrat_walk',
    'gymrat_run',
    'gymrat_jump',
    'gymrat_roll',
    'gymrat_melee',
    'gymrat_one_hand_attack',
    'gymrat_two_hand_attack',
    'gymrat_pistol_shoot',
    'gymrat_rifle_shoot',
    'gymrat_throw_up',
    'santaclo_walk',
    'santaclo_run',
    'santaclo_jump',
    'santaclo_roll',
    'santaclo_melee',
    'santaclo_one_hand_attack',
    'santaclo_two_hand_attack',
    'santaclo_pistol_shoot',
    'santaclo_rifle_shoot',
    'santaclo_throw_up',
  ];

  for (const key of requiredAnimations) {
    const entry = frameMeta[key];
    assert.ok(entry, `Falta entrada ${key} en src/data/frameMeta.json`);
    assert.equal(entry.frameDurations.length, entry.totalFrames, `frameDurations desincronizado en ${key}`);

    const pngRelPath = entry.image.replace(/^\//, '');
    const pngPath = path.resolve(process.cwd(), 'public', pngRelPath);
    assert.ok(fs.existsSync(pngPath), `Archivo PNG faltante: ${pngPath}`);

    const buf = fs.readFileSync(pngPath);
    // Cabecera PNG: 8 bytes mágicos + IHDR chunk con width (offset 16) y height (offset 20)
    assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    const pngW = buf.readUInt32BE(16);
    const pngH = buf.readUInt32BE(20);
    assert.equal(pngW, entry.width, `Ancho PNG (${pngW}) != frameMeta (${entry.width}) en ${key}`);
    assert.equal(pngH, entry.height, `Alto PNG (${pngH}) != frameMeta (${entry.height}) en ${key}`);
    for (const fr of entry.frames || []) {
      assert.ok(
        fr.x >= fr.cellX && fr.x + fr.w <= fr.cellX + fr.cellW + 2,
        `Coordenada x (${fr.x}) fuera de su celda [${fr.cellX}..${fr.cellX + fr.cellW}] en ${key} frame ${fr.index}`
      );
    }
    assert.ok(pngW >= 64 && pngH >= 64, `Dimensiones sospechosamente pequeñas en ${key}`);
    const frames = (entry as unknown as { frames?: Array<Record<string, unknown>> }).frames;
    if (Array.isArray(frames) && frames.length > 0) {
      for (const f of frames) {
        assert.equal(typeof f.cellX, 'number', `Falta cellX numérico en ${key}`);
        assert.equal(typeof f.cellY, 'number', `Falta cellY numérico en ${key}`);
        assert.equal(typeof f.cellW, 'number', `Falta cellW numérico en ${key}`);
        assert.equal(typeof f.cellH, 'number', `Falta cellH numérico en ${key}`);
      }
    }
  }
});

test('frameMeta.json existe únicamente en src/data/frameMeta.json (fuente única de verdad)', () => {
  assert.ok(
    fs.existsSync(path.resolve(process.cwd(), 'src/data/frameMeta.json')),
    'Debe existir src/data/frameMeta.json'
  );
  assert.ok(
    !fs.existsSync(path.resolve(process.cwd(), 'src/game/frameMeta.json')),
    'No debe existir copia duplicada en src/game/frameMeta.json'
  );
  assert.ok(
    !fs.existsSync(path.resolve(process.cwd(), 'public/assets/sprites/player/frameMeta.json')),
    'No debe existir copia duplicada en public/assets/sprites/player/frameMeta.json'
  );
});
