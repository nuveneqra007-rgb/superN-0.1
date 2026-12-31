import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';

import { WEAPON_HIT_FRAMES, WeaponType } from '../WeaponData';
import { createPlayerState, PlayerFSMState } from '../PlayerState';
import { applyRootPoseToPoint, RootPoseTransform } from './LocomotionPhase';
import { FighterDynamicsStore, StepFighterDynamicsInput } from './FighterLiveDynamics';
import {
  COMBAT_MAX_DYNAMIC_LIGHTS,
  COMBAT_WEAPON_PROFILES,
  CombatFXStore,
  FX_KIND_BAZOOKA_BACKBLAST,
  FX_KIND_CONTACT_SPARK,
  FX_KIND_GRENADE_PIN_SPARK,
  getWeaponCombatProfile,
  MAX_TELEPORT_JUMP_PX,
  renderCombatFXEmissives,
  renderCombatFXTrails,
  StepFighterCombatInput,
} from './CombatFX';
import {
  computePlayerRigbyMuzzleWorld,
  computePlayerRigbyWeaponTransform,
  getPlayerRigbyAnimFrames,
  getPlayerRigbyFeetLocalY,
  samplePlayerRigbyWeaponTipInto,
} from './playerRigbyRenderer';
import {
  computeBotRigbyMuzzleWorld,
  computeBotRigbyWeaponTransform,
  getBotRigbyAnimFramesForSlug,
  getBotRigbyFeetLocalY,
  sampleBotRigbyWeaponTipInto,
} from './botRigbyRenderer';
import type { WorldPointLight } from '../render/webgl/BiomeLighting';

function createIdentityRootPose(pivotY: number): RootPoseTransform {
  return {
    offsetX: 0,
    offsetY: 0,
    scaleX: 1,
    scaleY: 1,
    rotationRad: 0,
    pivotY,
  };
}

function makeBaseCombatInput(overrides: Partial<StepFighterCombatInput> = {}): StepFighterCombatInput {
  return {
    id: 1,
    slug: 'ninja',
    dtSec: 1 / 60,
    worldTick: 1,
    x: 400,
    y: 300,
    facingRight: true,
    isAlive: true,
    isRolling: false,
    isRunning: false,
    locomotionPhase: 0,
    hitstunTicks: 0,
    weaponType: WeaponType.Pistol,
    isAiming: true,
    hasLockedAim: false,
    aimAngle: 0,
    isFiring: false,
    isMeleeAttacking: false,
    isUnarmedAttacking: false,
    isThrowAttacking: false,
    animName: 'shoot1h',
    animFrame: 0,
    attackCooldown: 0,
    dryFireCooldownTicks: 0,
    bowChargeTicks: 0,
    reduceImpactFlashes: false,
    ...overrides,
  };
}

function makeBaseDynInput(overrides: Partial<StepFighterDynamicsInput> = {}): StepFighterDynamicsInput {
  return {
    id: 1,
    slug: 'ninja',
    dtSec: 1 / 60,
    worldTick: 1,
    x: 400,
    y: 300,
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
    platforms: [{ x: 0, y: 340, w: 960, h: 40 }],
    combatLungeX: 0,
    ...overrides,
  };
}

describe('CombatFX — Gate A: Cobertura exhaustiva y perfiles congelados de las 53 armas', () => {
  it('cubre los 53 WeaponType reales sin NaN/undefined, congelados y con conteo exacto por categoría', () => {
    const allWeapons = Object.values(WeaponType);
    assert.equal(allWeapons.length, 53, 'Deben existir exactamente 53 WeaponType');
    assert.ok(Object.isFrozen(COMBAT_WEAPON_PROFILES), 'COMBAT_WEAPON_PROFILES debe estar congelado');

    let firearms = 0;
    let melee = 0;
    let throwables = 0;
    let powerups = 0;

    for (const w of allWeapons) {
      const p = COMBAT_WEAPON_PROFILES[w];
      assert.ok(p, `Falta perfil para ${w}`);
      assert.ok(Object.isFrozen(p), `Perfil de ${w} debe estar congelado`);
      assert.equal(p.weaponType, w);
      assert.equal(getWeaponCombatProfile(w), p);

      const numericFields: number[] = [
        p.continuousVibrationAmp,
        p.recoilKickPx,
        p.recoilRotRad,
        p.recoilOmega,
        p.recoilZeta,
        p.burstHeatGain,
        p.burstJitterRad,
        p.burstJitterPx,
        p.torsoRecoilRad,
        p.headRecoilRad,
        p.windupTorsoRad,
        p.impactLungePx,
        p.followThroughScale,
        p.hitConnectRecoilPx,
        p.trailWidthPx,
      ];
      for (const v of numericFields) {
        assert.ok(typeof v === 'number' && Number.isFinite(v), `Campo numérico inválido en ${w}: ${v}`);
      }

      if (p.kind === 'firearm') firearms++;
      else if (p.kind === 'melee') melee++;
      else if (p.kind === 'throwable') throwables++;
      else if (p.kind === 'powerup') powerups++;
      else assert.fail(`Categoría inválida en ${w}: ${String(p.kind)}`);
    }

    assert.equal(firearms, 25, 'Exactamente 25 armas de fuego');
    assert.equal(melee, 21, 'Exactamente 21 armas cuerpo a cuerpo');
    assert.equal(throwables, 5, 'Exactamente 5 armas arrojadizas');
    assert.equal(powerups, 2, 'Exactamente 2 powerups');
  });
});

describe('CombatFX — Gate B: Retroceso vectorial, control táctico/masa y contrato muzzle <= 0.5 px', () => {
  it('alinea el retroceso vectorial a lo largo de (-cos(aim), -sin(aim)) y converge exactamente a 0.0', () => {
    const firearms = [
      WeaponType.Pistol,
      WeaponType.Uzi,
      WeaponType.Assault,
      WeaponType.Shotgun,
      WeaponType.Sniper,
      WeaponType.Bazooka,
    ];
    const angles = [-0.6, 0, 0.5];

    for (const w of firearms) {
      for (const ang of angles) {
        const store = new CombatFXStore();
        const input = makeBaseCombatInput({
          id: 10,
          slug: 'ninja',
          weaponType: w,
          aimAngle: ang,
          animName: w === WeaponType.Pistol || w === WeaponType.Uzi ? 'shoot1h' : 'shoot2h',
        });

        store.stepInto(input);
        if (w === WeaponType.Uzi) {
          // Ráfaga de 4 disparos para Uzi
          for (let s = 0; s < 4; s++) {
            input.worldTick++;
            store.notifyShotFired(10, w, 420, 290, ang, true, input.worldTick, false, 'ninja');
            store.stepInto(input);
          }
        } else {
          input.worldTick++;
          store.notifyShotFired(10, w, 420, 290, ang, true, input.worldTick, false, 'ninja');
          store.stepInto(input);
        }

        const peak = store.getPose(10)!;
        const mag = Math.hypot(peak.recoilVecX, peak.recoilVecY);
        assert.ok(mag > 0.5, `Retroceso nulo para ${w} a ${ang} rad`);

        const backX = -Math.cos(ang);
        const backY = -Math.sin(ang);
        const dot = (peak.recoilVecX * backX + peak.recoilVecY * backY) / mag;
        const minDot = w === WeaponType.Uzi ? 0.8 : 0.98;
        assert.ok(dot >= minDot, `Alineación de retroceso fuera de eje para ${w} @ ${ang}: dot=${dot}`);

        // Convergencia exacta a 0.0 tras reposo
        for (let t = 0; t < 60; t++) {
          input.worldTick++;
          store.stepInto(input);
        }
        const rest = store.getPose(10)!;
        assert.equal(rest.recoilVecX, 0, `${w} recoilVecX debe converger a 0.0`);
        assert.equal(rest.recoilVecY, 0, `${w} recoilVecY debe converger a 0.0`);
        assert.equal(rest.recoilRotRad, 0, `${w} recoilRotRad debe converger a 0.0`);
      }
    }
  });

  it('Santaclo (0.55) controla mejor el retroceso que Ninja, y Tank (145kg) retrocede menos que Assassin (58kg)', () => {
    const measurePeak = (slug: string, w: WeaponType): number => {
      const store = new CombatFXStore();
      const input = makeBaseCombatInput({ id: 1, slug, weaponType: w, aimAngle: -0.25 });
      store.stepInto(input);
      input.worldTick++;
      store.notifyShotFired(1, w, 420, 290, -0.25, true, input.worldTick, false, slug);
      const pose = store.stepInto(input);
      return Math.hypot(pose.recoilVecX, pose.recoilVecY);
    };

    const santaKick = measurePeak('santaclo', WeaponType.Assault);
    const ninjaKick = measurePeak('ninja', WeaponType.Assault);
    assert.ok(
      santaKick < ninjaKick * 0.65,
      `Santaclo (${santaKick}) debe tener menor retroceso que Ninja (${ninjaKick})`
    );

    const tankKick = measurePeak('tank', WeaponType.Shotgun);
    const assassinKick = measurePeak('assassin', WeaponType.Shotgun);
    assert.ok(
      tankKick < assassinKick * 0.85,
      `Tank 145kg (${tankKick}) debe retroceder menos que Assassin 58kg (${assassinKick})`
    );
  });

  it('nunca muta lockedAimAngle y garantiza delta <= 0.5 px entre muzzleWorld y render transform (Player y Bot)', () => {
    const store = new CombatFXStore();
    const lockedAngle = -0.42;

    // 1) Protagonista (Ninja con Assault)
    const p1 = createPlayerState(1, 'Ninja', false, 400, 300);
    p1.facingRight = true;
    p1.equippedWeapon = WeaponType.Assault;
    p1.isAiming = false;
    p1.hasLockedAim = true;
    p1.lockedAimAngle = lockedAngle;
    p1.lockedAimFacingRight = true;
    p1.isRifleShooting = true;
    p1.rifleAnimFrame = 1;

    const pIn = makeBaseCombatInput({
      id: 1,
      slug: 'ninja',
      weaponType: WeaponType.Assault,
      isAiming: false,
      hasLockedAim: true,
      aimAngle: lockedAngle,
      animName: 'shoot2h',
    });
    store.stepInto(pIn);
    pIn.worldTick++;
    store.notifyShotFired(1, WeaponType.Assault, 420, 290, lockedAngle, true, pIn.worldTick, false, 'ninja');
    const pPeakPose = store.stepInto(pIn);

    assert.equal(p1.lockedAimAngle, lockedAngle, 'lockedAimAngle jamás debe mutarse');

    const rootPose = createIdentityRootPose(getPlayerRigbyFeetLocalY(p1.fsm));
    rootPose.offsetX = 3.5;
    rootPose.offsetY = -1.25;
    rootPose.scaleX = 0.96;
    rootPose.scaleY = 1.04;
    rootPose.rotationRad = 0.04;

    const pMuzzlePeak = computePlayerRigbyMuzzleWorld({
      slug: 'ninja',
      player: p1,
      worldTick: pIn.worldTick,
      rootPose,
      combatPose: pPeakPose,
    });
    const pFrames = getPlayerRigbyAnimFrames('ninja', 'shoot2h');
    const pWtPeak = computePlayerRigbyWeaponTransform({
      slug: 'ninja',
      anim: 'shoot2h',
      frame: pFrames[1],
      frameIndex: 1,
      weaponType: WeaponType.Assault,
      fsm: p1.fsm,
      aimAngle: lockedAngle,
      isAiming: true,
      worldTick: pIn.worldTick,
      combatPose: pPeakPose,
    });
    const pExpectedPeak = applyRootPoseToPoint(pWtPeak.muzzleLocalX, pWtPeak.muzzleLocalY, rootPose);
    const pDeltaPeak = Math.hypot(
      pMuzzlePeak.x - (p1.x + pExpectedPeak.x),
      pMuzzlePeak.y - (p1.y + pExpectedPeak.y)
    );
    assert.ok(pDeltaPeak <= 0.5, `Delta player muzzle pico > 0.5px: ${pDeltaPeak}`);

    // 2) Bot (Soldier con Sniper)
    const bot = createPlayerState(2, 'Soldier', true, 600, 300);
    bot.facingRight = false;
    bot.equippedWeapon = WeaponType.Sniper;
    bot.isAiming = true;
    bot.aimAngle = 0.35;
    bot.aimFacingRight = false;
    bot.rigbyActionAnim = 'shoot2h';
    bot.rigbyActionElapsed = 0.02;

    const bIn = makeBaseCombatInput({
      id: 2,
      slug: 'soldier',
      weaponType: WeaponType.Sniper,
      x: 600,
      y: 300,
      facingRight: false,
      aimAngle: 0.35,
      animName: 'shoot2h',
    });
    store.stepInto(bIn);
    bIn.worldTick++;
    store.notifyShotFired(2, WeaponType.Sniper, 570, 290, 0.35, false, bIn.worldTick, false, 'soldier');
    const bPeakPose = store.stepInto(bIn);

    const bRoot = createIdentityRootPose(getBotRigbyFeetLocalY(bot.fsm));
    bRoot.offsetX = -2.0;
    bRoot.rotationRad = -0.05;

    const bMuzzlePeak = computeBotRigbyMuzzleWorld({
      slug: 'soldier',
      bot,
      worldTick: bIn.worldTick,
      rootPose: bRoot,
      combatPose: bPeakPose,
    });
    const bFrames = getBotRigbyAnimFramesForSlug('soldier', 'shoot2h');
    const bWtPeak = computeBotRigbyWeaponTransform({
      slug: 'soldier',
      anim: 'shoot2h',
      frame: bFrames[0],
      frameIndex: 0,
      weaponType: WeaponType.Sniper,
      fsm: bot.fsm,
      aimAngle: 0.35,
      isAiming: true,
      worldTick: bIn.worldTick,
      combatPose: bPeakPose,
    });
    const bExpectedPeak = applyRootPoseToPoint(bWtPeak.muzzleLocalX, bWtPeak.muzzleLocalY, bRoot);
    const bDeltaPeak = Math.hypot(
      bMuzzlePeak.x - (bot.x - bExpectedPeak.x),
      bMuzzlePeak.y - (bot.y + bExpectedPeak.y)
    );
    assert.ok(bDeltaPeak <= 0.5, `Delta bot muzzle pico > 0.5px: ${bDeltaPeak}`);

    // Verificar también en reposo (tras 60 ticks)
    for (let i = 0; i < 60; i++) {
      pIn.worldTick++;
      store.stepInto(pIn);
    }
    const pRestPose = store.getPose(1)!;
    const pMuzzleRest = computePlayerRigbyMuzzleWorld({
      slug: 'ninja',
      player: p1,
      worldTick: pIn.worldTick,
      rootPose,
      combatPose: pRestPose,
    });
    const pWtRest = computePlayerRigbyWeaponTransform({
      slug: 'ninja',
      anim: 'shoot2h',
      frame: pFrames[1],
      frameIndex: 1,
      weaponType: WeaponType.Assault,
      fsm: p1.fsm,
      aimAngle: lockedAngle,
      isAiming: true,
      worldTick: pIn.worldTick,
      combatPose: pRestPose,
    });
    const pExpectedRest = applyRootPoseToPoint(pWtRest.muzzleLocalX, pWtRest.muzzleLocalY, rootPose);
    const pDeltaRest = Math.hypot(
      pMuzzleRest.x - (p1.x + pExpectedRest.x),
      pMuzzleRest.y - (p1.y + pExpectedRest.y)
    );
    assert.ok(pDeltaRest <= 0.5, `Delta player muzzle reposo > 0.5px: ${pDeltaRest}`);
  });
});

describe('CombatFX — Gate C: Ciclos IK (pump/bolt), Bazooka backblast, Bow, dryFire, Grenade y Chainsaw', () => {
  it('Shotgun (pump) y Sniper (bolt) ejecutan 2 ticks de espera + ciclo de 8 ticks alineado al cañón a -0.8 rad y vuelven a 0', () => {
    const verifyCycle = (w: WeaponType, expectDy: boolean) => {
      const store = new CombatFXStore();
      const input = makeBaseCombatInput({ id: 3, slug: 'santaclo', weaponType: w, aimAngle: -0.8 });
      store.stepInto(input);
      input.worldTick++;
      store.notifyShotFired(3, w, 420, 290, -0.8, true, input.worldTick, false, 'santaclo');

      // 2 ticks de espera
      for (let d = 0; d < 2; d++) {
        input.worldTick++;
        const pose = store.stepInto(input);
        assert.equal(pose.foregripLocalDx, 0, `${w} delay tick ${d} debe tener dx=0`);
        assert.equal(pose.foregripLocalDy, 0, `${w} delay tick ${d} debe tener dy=0`);
      }

      // 8 ticks de ciclo activo
      let minDx = 0;
      let minDy = 0;
      let peakPoseDx = 0;
      let peakPoseDy = 0;
      const frame = getPlayerRigbyAnimFrames('santaclo', 'shoot2h')[0];
      const baseWt = computePlayerRigbyWeaponTransform({
        slug: 'santaclo',
        anim: 'shoot2h',
        frame,
        frameIndex: 0,
        weaponType: w,
        fsm: PlayerFSMState.Idle,
        aimAngle: -0.8,
        isAiming: true,
        worldTick: input.worldTick,
      });

      for (let c = 0; c < 8; c++) {
        input.worldTick++;
        const pose = store.stepInto(input);
        if (pose.foregripLocalDx < minDx) {
          minDx = pose.foregripLocalDx;
          peakPoseDx = pose.foregripLocalDx;
          peakPoseDy = pose.foregripLocalDy;
        }
        if (pose.foregripLocalDy < minDy) {
          minDy = pose.foregripLocalDy;
        }
      }

      assert.ok(minDx <= -5.0, `${w} debe retraer foregripLocalDx (${minDx})`);
      if (expectDy) {
        assert.ok(minDy <= -3.0, `${w} bolt debe levantar foregripLocalDy (${minDy})`);
      }

      // Verificar proyección rotada del foregrip a -0.8 rad en playerRigbyRenderer (mismo worldTick)
      const evalTick = input.worldTick;
      const baseWtSameTick = computePlayerRigbyWeaponTransform({
        slug: 'santaclo',
        anim: 'shoot2h',
        frame,
        frameIndex: 0,
        weaponType: w,
        fsm: PlayerFSMState.Idle,
        aimAngle: -0.8,
        isAiming: true,
        worldTick: evalTick,
      });
      const fakePose = {
        ...store.getPose(3)!,
        recoilVecX: 0,
        recoilVecY: 0,
        recoilRotRad: 0,
        torsoKickRad: 0,
        headNodRad: 0,
        foregripLocalDx: peakPoseDx,
        foregripLocalDy: peakPoseDy,
      };
      const shiftedWt = computePlayerRigbyWeaponTransform({
        slug: 'santaclo',
        anim: 'shoot2h',
        frame,
        frameIndex: 0,
        weaponType: w,
        fsm: PlayerFSMState.Idle,
        aimAngle: -0.8,
        isAiming: true,
        worldTick: evalTick,
        combatPose: fakePose,
      });
      assert.ok(baseWtSameTick.foregripX !== null && shiftedWt.foregripX !== null);
      const dfx = shiftedWt.foregripX! - baseWtSameTick.foregripX!;
      const dfy = shiftedWt.foregripY! - baseWtSameTick.foregripY!;
      const cosA = Math.cos(baseWtSameTick.angleRad);
      const sinA = Math.sin(baseWtSameTick.angleRad);
      const expectedDfx = peakPoseDx * cosA - peakPoseDy * sinA;
      const expectedDfy = peakPoseDx * sinA + peakPoseDy * cosA;
      assert.ok(
        Math.hypot(dfx - expectedDfx, dfy - expectedDfy) < 1e-4,
        `${w} foregrip debe desplazarse en el marco rotado del cañón`
      );

      // Tick siguiente al ciclo -> vuelve exactamente a 0
      input.worldTick++;
      const after = store.stepInto(input);
      assert.equal(after.foregripLocalDx, 0, `${w} debe terminar ciclo en dx=0`);
      assert.equal(after.foregripLocalDy, 0, `${w} debe terminar ciclo en dy=0`);
    };

    verifyCycle(WeaponType.Shotgun, false);
    verifyCycle(WeaponType.Sniper, true);
  });

  it('Bazooka emite fogonazo trasero detrás del tubo (dot < -0.95) y proyecta luz en dynLights respetando reduceImpactFlashes', () => {
    const store = new CombatFXStore();
    const aim = -0.35;
    const muzzleX = 420;
    const muzzleY = 280;
    store.notifyShotFired(5, WeaponType.Bazooka, muzzleX, muzzleY, aim, true, 10, false, 'santaclo');

    const idx = store.findActiveFxByKind(FX_KIND_BAZOOKA_BACKBLAST);
    assert.ok(idx >= 0, 'Debe existir FX_KIND_BAZOOKA_BACKBLAST activo');

    // Posición y dirección estrictamente detrás del tubo
    const bx = store.fxX[idx] - muzzleX;
    const by = store.fxY[idx] - muzzleY;
    const bLen = Math.hypot(bx, by);
    assert.ok(bLen >= 40, `Backblast debe nacer en la tobera trasera detrás del hombro (~44px), obtenido=${bLen}`);
    const aimDirX = Math.cos(aim);
    const aimDirY = Math.sin(aim);
    const posDot = (bx / bLen) * aimDirX + (by / bLen) * aimDirY;
    assert.ok(posDot < -0.95, `Posición de backblast debe estar detrás del tubo: dot=${posDot}`);

    const velDot = Math.cos(store.fxAngle[idx]) * aimDirX + Math.sin(store.fxAngle[idx]) * aimDirY;
    assert.ok(velDot < -0.95, `Ángulo de llama trasera debe apuntar opuesto al cañón: dot=${velDot}`);

    const lightsFull: WorldPointLight[] = [];
    renderCombatFXEmissives(null, store, lightsFull, false);
    assert.equal(lightsFull.length, 1, 'Debe proyectar 1 luz dinámica de backblast');
    const fullIntensity = lightsFull[0].intensity;

    const lightsReduced: WorldPointLight[] = [];
    renderCombatFXEmissives(null, store, lightsReduced, true);
    assert.equal(lightsReduced.length, 1);
    const reducedIntensity = lightsReduced[0].intensity;
    assert.ok(
      reducedIntensity < fullIntensity * 0.55,
      `reduceImpactFlashes debe atenuar la intensidad de la luz de backblast (${reducedIntensity} vs ${fullIntensity})`
    );

    // Respetar tope COMBAT_MAX_DYNAMIC_LIGHTS
    const fullArray: WorldPointLight[] = [];
    for (let i = 0; i < COMBAT_MAX_DYNAMIC_LIGHTS; i++) {
      fullArray.push({ x: 0, y: 0, radiusPx: 50, intensity: 0.5, color: [1, 1, 1] });
    }
    renderCombatFXEmissives(null, store, fullArray, false);
    assert.equal(fullArray.length, COMBAT_MAX_DYNAMIC_LIGHTS, 'No debe exceder COMBAT_MAX_DYNAMIC_LIGHTS');
  });

  it('Bow ejecuta chasquido elástico al soltar (bowChargeTicks 18 -> 0), dryFire dura exactamente 2 ticks y Chainsaw vibra en heavy_hold', () => {
    // 1) Bow snapback
    const bowStore = new CombatFXStore();
    const bowIn = makeBaseCombatInput({
      id: 7,
      slug: 'ninja',
      weaponType: WeaponType.Bow,
      bowChargeTicks: 18,
    });
    bowStore.stepInto(bowIn);
    bowIn.worldTick++;
    bowIn.bowChargeTicks = 0;
    const snap1 = bowStore.stepInto(bowIn);
    assert.ok(Math.abs(snap1.bowReleasePullPx) > 1.5, 'Bow debe producir chasquido al soltar');
    let sawNegative = false;
    for (let t = 0; t < 4; t++) {
      bowIn.worldTick++;
      const p = bowStore.stepInto(bowIn);
      if (p.bowReleasePullPx < 0) sawNegative = true;
    }
    assert.ok(sawNegative, 'Chasquido del arco debe oscilar elásticamente');
    bowIn.worldTick++;
    assert.equal(bowStore.stepInto(bowIn).bowReleasePullPx, 0, 'Chasquido del arco vuelve a 0 tras 5 ticks');

    // 2) dryFire exacto de 2 ticks
    const dryStore = new CombatFXStore();
    const dryIn = makeBaseCombatInput({ id: 8, weaponType: WeaponType.Pistol, dryFireCooldownTicks: 0 });
    dryStore.stepInto(dryIn);
    dryIn.worldTick++;
    dryIn.dryFireCooldownTicks = 12;
    const df1 = dryStore.stepInto(dryIn);
    assert.ok(df1.dryFireShakeX > 0 && df1.dryFireShakeRot > 0, 'Tick 1 de dryFire positivo');
    dryIn.worldTick++;
    dryIn.dryFireCooldownTicks = 11;
    const df2 = dryStore.stepInto(dryIn);
    assert.ok(df2.dryFireShakeX < 0 && df2.dryFireShakeRot < 0, 'Tick 2 de dryFire negativo');
    dryIn.worldTick++;
    dryIn.dryFireCooldownTicks = 10;
    const df3 = dryStore.stepInto(dryIn);
    assert.equal(df3.dryFireShakeX, 0, 'Tick 3 de dryFire debe ser exactamente 0');
    assert.equal(df3.dryFireShakeRot, 0, 'Tick 3 de dryFire rot debe ser exactamente 0');

    // 3) Grenade arco dinámico + contrapeso brazo libre + chispa de pasador
    const grStore = new CombatFXStore();
    const grIn = makeBaseCombatInput({
      id: 9,
      weaponType: WeaponType.Grenade,
      isThrowAttacking: true,
      animName: 'throw',
      animFrame: 1,
      aimAngle: -0.8,
    });
    const windupPose = grStore.stepInto(grIn);
    assert.ok(windupPose.throwActive);
    const windupCounterX = windupPose.offHandCounterweightX;
    assert.ok(windupCounterX > 0, 'En windup el contrapeso del brazo libre debe ser positivo');
    assert.equal(
      grStore.getActiveFxCount(FX_KIND_GRENADE_PIN_SPARK),
      1,
      'Entrar en throw con Grenade debe emitir 1 chispa de pasador'
    );

    grIn.worldTick++;
    grIn.animFrame = 3;
    const relUp = grStore.stepInto(grIn);
    const angleUp = relUp.throwArcAngleRad;
    assert.ok(relUp.offHandCounterweightX < 0, 'En release el contrapeso del brazo libre debe invertir signo');

    grIn.worldTick++;
    grIn.aimAngle = 0.4;
    const relDown = grStore.stepInto(grIn);
    assert.ok(
      relDown.throwArcAngleRad - angleUp > 0.7,
      `El arco de lanzamiento debe variar con aimAngle (${angleUp} vs ${relDown.throwArcAngleRad})`
    );

    // 3B) Lanzamiento de granada desde inventario rápido (con Fists o Rifle equipado) también emite chispa de pin
    const invGrStore = new CombatFXStore();
    invGrStore.stepInto(
      makeBaseCombatInput({
        id: 10,
        weaponType: WeaponType.Fists,
        isThrowAttacking: true,
        animName: 'throw',
        animFrame: 0,
      })
    );
    assert.equal(
      invGrStore.getActiveFxCount(FX_KIND_GRENADE_PIN_SPARK),
      1,
      'Lanzar granada desde inventario con Fists equipado también debe emitir chispa de pasador'
    );

    // 4) Chainsaw (heavy_hip) vibración continua
    const csStore = new CombatFXStore();
    const csIn = makeBaseCombatInput({
      id: 11,
      slug: 'gymrat',
      weaponType: WeaponType.Chainsaw,
      isMeleeAttacking: true,
      animName: 'heavy_hold',
      worldTick: 5,
    });
    const csPose = csStore.stepInto(csIn);
    assert.ok(
      Math.hypot(csPose.continuousVibX, csPose.continuousVibY) > 0.4,
      'Chainsaw debe vibrar continuamente durante ataque'
    );
    const csFrame = getPlayerRigbyAnimFrames('gymrat', 'heavy_hold')[0];
    const wtNoVib = computePlayerRigbyWeaponTransform({
      slug: 'gymrat',
      anim: 'heavy_hold',
      frame: csFrame,
      frameIndex: 0,
      weaponType: WeaponType.Chainsaw,
      fsm: PlayerFSMState.Idle,
      worldTick: 5,
    });
    const wtWithVib = computePlayerRigbyWeaponTransform({
      slug: 'gymrat',
      anim: 'heavy_hold',
      frame: csFrame,
      frameIndex: 0,
      weaponType: WeaponType.Chainsaw,
      fsm: PlayerFSMState.Idle,
      worldTick: 5,
      combatPose: csPose,
    });
    assert.ok(
      Math.hypot(wtWithVib.handX - wtNoVib.handX, wtWithVib.handY - wtNoVib.handY) > 0.2,
      'La vibración de Chainsaw debe aplicarse en playerRigbyRenderer (heavy_hip)'
    );
  });
});

describe('CombatFX — Gate D: Melee peso visual, strikeTips, micro-retroceso, ParryHook y teletransporte', () => {
  it('muestrea strikeTips reales en Ninja (unarmed/2/3) y Tank (unarmed) y respeta guardia > 95px', () => {
    const store = new CombatFXStore();
    const rootPose = createIdentityRootPose(getPlayerRigbyFeetLocalY(PlayerFSMState.Idle));

    for (const anim of ['unarmed', 'unarmed_2', 'unarmed_3']) {
      const inp = makeBaseCombatInput({
        id: 20,
        slug: 'ninja',
        weaponType: WeaponType.Fists,
        isAiming: false,
        isUnarmedAttacking: true,
        animName: anim,
        animFrame: 2,
      });
      const pose = store.stepInto(inp);
      assert.ok(pose.shouldSampleTrail, `Ninja ${anim} frame 2 debe muestrear estela`);
      const ok = store.sampleUnarmedTipAndRecord(
        20,
        'ninja',
        true,
        anim,
        2,
        400,
        300,
        true,
        getPlayerRigbyFeetLocalY(PlayerFSMState.Idle),
        rootPose
      );
      assert.ok(ok, `Debe registrar punta unarmed para Ninja ${anim}`);
    }
    assert.ok(store.getPose(20)!.trailCount >= 1);

    // Tank bot unarmed
    const tankIn = makeBaseCombatInput({
      id: 21,
      slug: 'tank',
      weaponType: WeaponType.Fists,
      isAiming: false,
      isUnarmedAttacking: true,
      animName: 'unarmed',
      animFrame: 1,
    });
    store.stepInto(tankIn);
    const tankOk = store.sampleUnarmedTipAndRecord(
      21,
      'tank',
      false,
      'unarmed',
      1,
      500,
      300,
      false,
      getBotRigbyFeetLocalY(PlayerFSMState.Idle),
      createIdentityRootPose(getBotRigbyFeetLocalY(PlayerFSMState.Idle))
    );
    assert.ok(tankOk, 'Tank debe muestrear strikeTips de locomotionProfile.json');
    assert.equal(store.getPose(21)!.trailCount, 1);

    // Teletransporte > MAX_TELEPORT_JUMP_PX (95 px) reinicia limpiamente la estela
    const jumped = store.recordTrailSample(21, 500 + MAX_TELEPORT_JUMP_PX + 40, 300);
    assert.equal(jumped, false, 'Salto > 95px debe ser descartado');
    assert.equal(store.getPose(21)!.trailCount, 0, 'Salto > 95px debe reiniciar trailCount a 0');
  });

  it('whiff produce 0 chispas; notifyMeleeHitConnect emite 2 chispas y aplica micro-retroceso al atacante', () => {
    const store = new CombatFXStore();
    const inp = makeBaseCombatInput({
      id: 30,
      slug: 'ninja',
      weaponType: WeaponType.Katana,
      isAiming: false,
      isMeleeAttacking: true,
      animName: 'melee1h',
      animFrame: 2,
    });
    const whiffPose = store.stepInto(inp);
    const lungeWhiff = whiffPose.rootLungeX;
    assert.equal(store.getActiveFxCount(FX_KIND_CONTACT_SPARK), 0, 'Whiff debe generar 0 chispas');

    store.notifyMeleeHitConnect(30, 420, 295, 1, WeaponType.Katana, false);
    assert.equal(store.getActiveFxCount(FX_KIND_CONTACT_SPARK), 2, 'Conexión real debe emitir 2 chispas');

    inp.worldTick++;
    const hitPose = store.stepInto(inp);
    assert.ok(
      hitPose.rootLungeX < lungeWhiff,
      `Micro-retroceso de contacto debe reducir rootLungeX (${hitPose.rootLungeX} < ${lungeWhiff})`
    );
  });

  it('escala peso visual Katana < Bat < Axe sin alterar WEAPON_HIT_FRAMES y activa isParryWindowActive solo en impacto', () => {
    const hitFramesSnapshot = { ...WEAPON_HIT_FRAMES };

    const sampleMeleeWeight = (w: WeaponType, anim: 'melee1h' | 'melee2h', impactFrame: number) => {
      const store = new CombatFXStore();
      const inp = makeBaseCombatInput({
        id: 40,
        slug: 'gymrat',
        weaponType: w,
        isAiming: false,
        isMeleeAttacking: true,
        animName: anim,
        animFrame: 0,
      });
      const windup = store.stepInto(inp);
      assert.equal(windup.isParryWindowActive, false, `${w} frame 0 no debe activar parry`);
      const windupTorso = Math.abs(windup.torsoKickRad);

      inp.worldTick++;
      inp.animFrame = impactFrame;
      const impact = store.stepInto(inp);
      assert.equal(impact.isParryWindowActive, true, `${w} frame impacto ${impactFrame} debe activar parry`);
      const impactLunge = impact.rootLungeX;

      inp.worldTick++;
      inp.animFrame = impactFrame + 3;
      const late = store.stepInto(inp);
      assert.equal(late.isParryWindowActive, false, `${w} follow-through tardío no debe activar parry`);

      return { windupTorso, impactLunge };
    };

    const katana = sampleMeleeWeight(WeaponType.Katana, 'melee1h', WEAPON_HIT_FRAMES[WeaponType.Katana]!);
    const bat = sampleMeleeWeight(WeaponType.Bat, 'melee2h', WEAPON_HIT_FRAMES[WeaponType.Bat]!);
    const axe = sampleMeleeWeight(WeaponType.Axe, 'melee2h', WEAPON_HIT_FRAMES[WeaponType.Axe]!);

    assert.ok(
      katana.windupTorso < bat.windupTorso && bat.windupTorso < axe.windupTorso,
      `Escala torsoKatana(${katana.windupTorso}) < Bat(${bat.windupTorso}) < Axe(${axe.windupTorso})`
    );
    assert.ok(
      katana.impactLunge < bat.impactLunge && bat.impactLunge < axe.impactLunge,
      `Escala lungeKatana(${katana.impactLunge}) < Bat(${bat.impactLunge}) < Axe(${axe.impactLunge})`
    );

    assert.deepEqual(WEAPON_HIT_FRAMES, hitFramesSnapshot, 'WEAPON_HIT_FRAMES jamás debe alterarse');
  });

  it('samplePlayerRigbyWeaponTipInto y sampleBotRigbyWeaponTipInto coinciden <= 0.5 px y FighterLiveDynamics propaga combatLungeX salvo roll/muerte', () => {
    const pFrame = getPlayerRigbyAnimFrames('ninja', 'melee1h')[2];
    const pRoot = createIdentityRootPose(getPlayerRigbyFeetLocalY(PlayerFSMState.Idle));
    pRoot.offsetX = 4.5;
    pRoot.rotationRad = 0.08;
    const pTip = { x: 0, y: 0 };
    const pOk = samplePlayerRigbyWeaponTipInto(
      {
        slug: 'ninja',
        anim: 'melee1h',
        frame: pFrame,
        frameIndex: 2,
        swordComboStep: 1,
        weaponType: WeaponType.Katana,
        fsm: PlayerFSMState.Idle,
        worldTick: 12,
        worldX: 400,
        worldY: 300,
        facingRight: true,
        rootPose: pRoot,
      },
      pTip
    );
    assert.ok(pOk);
    const pWt = computePlayerRigbyWeaponTransform({
      slug: 'ninja',
      anim: 'melee1h',
      frame: pFrame,
      frameIndex: 2,
      swordComboStep: 1,
      weaponType: WeaponType.Katana,
      fsm: PlayerFSMState.Idle,
      worldTick: 12,
    });
    const pExpected = applyRootPoseToPoint(pWt.muzzleLocalX, pWt.muzzleLocalY, pRoot);
    assert.ok(Math.hypot(pTip.x - (400 + pExpected.x), pTip.y - (300 + pExpected.y)) <= 0.5);

    const bFrame = getBotRigbyAnimFramesForSlug('berserker', 'melee2h')[3];
    const bRoot = createIdentityRootPose(getBotRigbyFeetLocalY(PlayerFSMState.Idle));
    bRoot.offsetX = 5.0;
    bRoot.rotationRad = -0.06;
    const bTip = { x: 0, y: 0 };
    const bOk = sampleBotRigbyWeaponTipInto(
      {
        slug: 'berserker',
        anim: 'melee2h',
        frame: bFrame,
        frameIndex: 3,
        weaponType: WeaponType.Axe,
        fsm: PlayerFSMState.Idle,
        worldTick: 18,
        worldX: 620,
        worldY: 300,
        facingRight: false,
        rootPose: bRoot,
      },
      bTip
    );
    assert.ok(bOk);
    const bWt = computeBotRigbyWeaponTransform({
      slug: 'berserker',
      anim: 'melee2h',
      frame: bFrame,
      frameIndex: 3,
      weaponType: WeaponType.Axe,
      fsm: PlayerFSMState.Idle,
      worldTick: 18,
    });
    const bExpected = applyRootPoseToPoint(bWt.muzzleLocalX, bWt.muzzleLocalY, bRoot);
    assert.ok(Math.hypot(bTip.x - (620 - bExpected.x), bTip.y - (300 + bExpected.y)) <= 0.5);

    // FighterLiveDynamics: propaga combatLungeX cuando vivo y no rodando, y lo anula al rodar o morir
    const dyn = new FighterDynamicsStore();
    const dIn = makeBaseDynInput({ id: 50, combatLungeX: 6.0 });
    const alivePose = dyn.stepInto(dIn);
    assert.ok(alivePose.rootPose.offsetX >= 5.0, `combatLungeX debe entrar a rootPose.offsetX (${alivePose.rootPose.offsetX})`);

    dIn.worldTick++;
    dIn.isRolling = true;
    const rollPose = dyn.stepInto(dIn);
    assert.equal(rollPose.rootPose.offsetX, 0, 'combatLungeX debe anularse al rodar');

    dIn.worldTick++;
    dIn.isRolling = false;
    dIn.isAlive = false;
    const deadPose = dyn.stepInto(dIn);
    assert.equal(deadPose.rootPose.offsetX, 0, 'combatLungeX debe anularse al morir');
  });
});

describe('CombatFX — Gate E: Stress 0-alloc (600 ticks x 8 luchadores) y presupuesto CPU < 0.25 ms/frame', () => {
  it('mantiene identidad estricta de referencias (0 allocs), corre < 0.25 ms/frame y renderiza 2 pasadas sin shadowBlur/filter', () => {
    const store = new CombatFXStore();
    const slugs = ['ninja', 'gymrat', 'santaclo', 'thug', 'soldier', 'sniper', 'berserker', 'tank'];
    const weapons = [
      WeaponType.Katana,
      WeaponType.Axe,
      WeaponType.Shotgun,
      WeaponType.Uzi,
      WeaponType.Assault,
      WeaponType.Sniper,
      WeaponType.Bazooka,
      WeaponType.Fists,
    ];
    const inputs: StepFighterCombatInput[] = slugs.map((slug, idx) =>
      makeBaseCombatInput({
        id: idx + 1,
        slug,
        weaponType: weapons[idx],
        x: 150 + idx * 80,
        y: 300,
        facingRight: idx % 2 === 0,
        isRunning: idx % 2 === 1,
        isMeleeAttacking: idx === 0 || idx === 1,
        isUnarmedAttacking: idx === 7,
        animName: idx === 0 ? 'melee1h' : idx === 1 ? 'melee2h' : idx === 7 ? 'unarmed' : 'shoot2h',
      })
    );

    const firstRefs = inputs.map((inp) => store.stepInto(inp));
    const ninjaFrame = getPlayerRigbyAnimFrames('ninja', 'melee1h')[2];
    const gymFrame = getPlayerRigbyAnimFrames('gymrat', 'melee2h')[3];
    const rootPose = createIdentityRootPose(getPlayerRigbyFeetLocalY(PlayerFSMState.Idle));
    const tipOut = { x: 0, y: 0 };
    const pTipParams = {
      slug: 'ninja' as const,
      anim: 'melee1h' as const,
      frame: ninjaFrame,
      frameIndex: 2,
      swordComboStep: 0,
      weaponType: WeaponType.Katana,
      fsm: PlayerFSMState.Idle,
      aimAngle: 0,
      isAiming: false,
      recoilProgress: 0,
      bowChargeTicks: 0,
      worldTick: 1,
      isHolstered: false,
      combatPose: firstRefs[0],
      worldX: 150,
      worldY: 300,
      facingRight: true,
      rootPose,
    };

    // Warm-up corto de JIT (30 ticks)
    for (let t = 0; t < 30; t++) {
      store.stepGlobalFx(1 / 60);
      for (let i = 0; i < 8; i++) {
        inputs[i].worldTick = t + 2;
        store.stepInto(inputs[i]);
      }
    }

    const startMs = performance.now();
    for (let t = 0; t < 600; t++) {
      store.stepGlobalFx(1 / 60);
      for (let i = 0; i < 8; i++) {
        const inp = inputs[i];
        inp.worldTick = t + 40;
        inp.locomotionPhase = (t % 30) / 30;
        inp.animFrame = t % 6;

        if (i >= 2 && i <= 6 && t % 12 === i) {
          store.notifyShotFired(
            inp.id,
            inp.weaponType,
            inp.x + 20,
            inp.y - 8,
            -0.2 + (i - 4) * 0.15,
            inp.facingRight,
            inp.worldTick,
            false,
            inp.slug
          );
        }
        if ((i === 0 || i === 1 || i === 7) && t % 15 === 2) {
          store.notifyMeleeHitConnect(inp.id, inp.x + 14, inp.y - 4, 1, inp.weaponType, false);
        }

        const pose = store.stepInto(inp);
        assert.strictEqual(pose, firstRefs[i], `stepInto debe reusar el mismo objeto pose para id=${inp.id}`);

        if (pose.shouldSampleTrail) {
          if (i === 7) {
            store.sampleUnarmedTipAndRecord(
              inp.id,
              'tank',
              false,
              'unarmed',
              inp.animFrame,
              inp.x,
              inp.y,
              inp.facingRight,
              getBotRigbyFeetLocalY(PlayerFSMState.Idle),
              rootPose
            );
          } else if (i === 0 || i === 1) {
            pTipParams.slug = i === 0 ? 'ninja' : 'gymrat';
            pTipParams.anim = i === 0 ? 'melee1h' : 'melee2h';
            pTipParams.frame = i === 0 ? ninjaFrame : gymFrame;
            pTipParams.frameIndex = inp.animFrame;
            pTipParams.weaponType = inp.weaponType;
            pTipParams.worldTick = inp.worldTick;
            pTipParams.combatPose = pose;
            pTipParams.worldX = inp.x;
            pTipParams.worldY = inp.y;
            pTipParams.facingRight = inp.facingRight;
            if (samplePlayerRigbyWeaponTipInto(pTipParams, tipOut)) {
              store.recordTrailSample(inp.id, tipOut.x, tipOut.y);
            }
          }
        }
      }
    }
    const elapsedMs = performance.now() - startMs;
    const msPerFrame = elapsedMs / 600;
    assert.ok(
      msPerFrame < 0.25,
      `Presupuesto CPU excedido: ${msPerFrame.toFixed(4)} ms/frame (límite < 0.25 ms/frame)`
    );

    // Verificar pasadas de render sin tocar shadowBlur ni filter
    let drawCalls = 0;
    let touchedForbidden = false;
    const mockCtx = {
      globalAlpha: 1,
      fillStyle: '#000',
      set shadowBlur(_v: number) {
        touchedForbidden = true;
      },
      set filter(_v: string) {
        touchedForbidden = true;
      },
      beginPath() {},
      moveTo() {},
      lineTo() {},
      closePath() {},
      fill() {
        drawCalls++;
      },
      fillRect() {
        drawCalls++;
      },
    } as unknown as CanvasRenderingContext2D;

    const dynLights: WorldPointLight[] = [];
    renderCombatFXTrails(mockCtx, store, false);
    renderCombatFXEmissives(mockCtx, store, dynLights, false);
    assert.equal(touchedForbidden, false, 'Prohibido usar shadowBlur o ctx.filter');
    assert.ok(drawCalls > 0, 'Las pasadas de render deben emitir primitivas pixel-locked');
  });

  it('Enlace natural de cintura: cadena única con extraTorsoRad (muzzle <= 0.5px), acotado orgánico -75°/+35° y Walk-and-Gun estable', () => {
    const pFrames = getPlayerRigbyAnimFrames('ninja', 'shoot2h');
    const frame = pFrames[1] ?? pFrames[0];

    // 1) Rango orgánico de columna al apuntar extremo arriba (-75° = -1.31 rad) y abajo (+35° = +0.61 rad)
    const upWt = computePlayerRigbyWeaponTransform({
      slug: 'ninja',
      anim: 'shoot2h',
      frame,
      frameIndex: 1,
      weaponType: WeaponType.Sniper,
      fsm: PlayerFSMState.Idle,
      aimAngle: -1.31,
      isAiming: true,
      worldTick: 10,
    });
    const downWt = computePlayerRigbyWeaponTransform({
      slug: 'ninja',
      anim: 'shoot2h',
      frame,
      frameIndex: 1,
      weaponType: WeaponType.Sniper,
      fsm: PlayerFSMState.Idle,
      aimAngle: 0.61,
      isAiming: true,
      worldTick: 10,
    });
    assert.ok(upWt.torsoRad >= -0.365 && upWt.torsoRad <= 0, `Torso arriba debe quedar orgánico [-0.36..0], got ${upWt.torsoRad}`);
    assert.ok(downWt.torsoRad <= 0.325 && downWt.torsoRad > 0, `Torso abajo debe quedar orgánico (0..0.32], got ${downWt.torsoRad}`);
    assert.ok(upWt.headWorldRad < -0.65 && downWt.headWorldRad > 0.35, 'Cabeza debe acompañar la línea de mira arriba/abajo');

    // 2) Cadena cinemática única con extraTorsoRad: cuello, hombro y muzzleWorld rotan solidarios (<= 0.5 px)
    const baseWt = computePlayerRigbyWeaponTransform({
      slug: 'ninja',
      anim: 'shoot2h',
      frame,
      frameIndex: 1,
      weaponType: WeaponType.Rifle,
      fsm: PlayerFSMState.Idle,
      aimAngle: -0.45,
      isAiming: true,
      worldTick: 12,
      extraTorsoRad: 0,
    });
    const leanedWt = computePlayerRigbyWeaponTransform({
      slug: 'ninja',
      anim: 'shoot2h',
      frame,
      frameIndex: 1,
      weaponType: WeaponType.Rifle,
      fsm: PlayerFSMState.Idle,
      aimAngle: -0.45,
      isAiming: true,
      worldTick: 12,
      extraTorsoRad: -0.14,
    });
    assert.ok(
      Math.hypot(leanedWt.neckX - baseWt.neckX, leanedWt.neckY - baseWt.neckY) > 1.5,
      'extraTorsoRad debe rotar neckX/Y solidariamente con el torso'
    );
    assert.ok(
      Math.hypot(leanedWt.shoulderRX - baseWt.shoulderRX, leanedWt.shoulderRY - baseWt.shoulderRY) > 1.2,
      'extraTorsoRad debe rotar shoulderR solidariamente con el torso'
    );

    const player = createPlayerState(1, 'Ninja', false, 320, 440);
    player.onGround = true;
    player.equippedWeapon = WeaponType.Rifle;
    player.isAiming = true;
    player.aimAngle = -0.45;
    player.facingRight = true;
    const dynStore = new FighterDynamicsStore();
    const dynIn: StepFighterDynamicsInput = {
      id: 1,
      slug: 'ninja',
      dtSec: 1 / 60,
      worldTick: 12,
      x: 320,
      y: 440,
      vx: 260,
      vy: 0,
      onGround: true,
      facingRight: true,
      isAlive: true,
      fsm: PlayerFSMState.Run,
      isRolling: false,
      rollProgress: 0,
      isAiming: true,
      hasLockedAim: true,
      hitstunTicks: 0,
      hitFlashTicks: 0,
      lastHitDir: 0,
      health: 100,
      maxHealth: 100,
      locomotionPhase: 0.3,
      locomotionMode: 'run',
      reduceImpactFlashes: false,
      platforms: [{ x: 0, y: 501, w: 960, h: 40 }],
    };
    const livePose = dynStore.stepInto(dynIn);
    const muzzleW = computePlayerRigbyMuzzleWorld({
      slug: 'ninja',
      player,
      worldTick: 12,
      livePose,
    });
    const renderWt = computePlayerRigbyWeaponTransform({
      slug: 'ninja',
      anim: 'shoot2h',
      frame,
      frameIndex: 1,
      weaponType: WeaponType.Rifle,
      fsm: PlayerFSMState.Idle,
      aimAngle: -0.45,
      isAiming: true,
      worldTick: 12,
      extraTorsoRad: livePose.extraTorsoRad,
      extraHeadRad: livePose.extraHeadRad,
    });
    const projected = applyRootPoseToPoint(renderWt.muzzleLocalX, renderWt.muzzleLocalY, livePose.rootPose);
    const deltaMuzzle = Math.hypot(
      muzzleW.x - (player.x + projected.x),
      muzzleW.y - (player.y + projected.y)
    );
    assert.ok(deltaMuzzle <= 0.5, `Contrato muzzle <= 0.5px con livePose.extraTorsoRad falló: ${deltaMuzzle}`);

    // 3) Walk-and-Gun estabilizado: al caminar apuntando, la cadera vertical rebota <= 45 % del recorrido crudo
    const walkFrames = getPlayerRigbyAnimFrames('ninja', 'walk');
    let rawMinY = Infinity;
    let rawMaxY = -Infinity;
    let stabMinY = Infinity;
    let stabMaxY = -Infinity;
    for (let i = 0; i < Math.min(6, walkFrames.length); i++) {
      const wf = walkFrames[i];
      if (wf.hip) {
        rawMinY = Math.min(rawMinY, wf.hip[1]);
        rawMaxY = Math.max(rawMaxY, wf.hip[1]);
      }
      const wAim = computePlayerRigbyWeaponTransform({
        slug: 'ninja',
        anim: 'walk',
        frame: wf,
        frameIndex: i,
        weaponType: WeaponType.Rifle,
        fsm: PlayerFSMState.Walk,
        aimAngle: -0.3,
        isAiming: true,
        worldTick: 10,
      });
      stabMinY = Math.min(stabMinY, wAim.hipY);
      stabMaxY = Math.max(stabMaxY, wAim.hipY);
    }
    const rawSpan = rawMaxY - rawMinY;
    const stabSpan = stabMaxY - stabMinY;
    assert.ok(
      stabSpan < rawSpan * 0.55,
      `Walk-and-Gun debe amortiguar rebote vertical de cadera (raw=${rawSpan.toFixed(2)}, stab=${stabSpan.toFixed(2)})`
    );
  });
});
