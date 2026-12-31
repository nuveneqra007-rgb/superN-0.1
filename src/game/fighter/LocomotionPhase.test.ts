import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayerState, PlayerFSMState } from '../PlayerState';
import { WeaponType } from '../WeaponData';
import { ALL_CANONICAL_BOT_SLUGS } from './botSpritePack';
import {
  advanceLocomotionPhase,
  applyRootPoseToCanvas,
  applyRootPoseToPoint,
  computeIdleFrameIndex,
  FighterLocomotionProfile,
  getBotLocomotionProfile,
  getEffectiveFrameCount,
  getPlayerLocomotionProfile,
  IDENTITY_ROOT_POSE,
  isIdentityRootPose,
  quantizeRootPose,
  RootPoseTransform,
} from './LocomotionPhase';
import {
  computePlayerRigbyMuzzleWorld,
  getPlayerRigbyAnimFrames,
  PlayerRigbySlug,
  selectPlayerRigbyFrameIndex,
} from './playerRigbyRenderer';
import {
  computeBotRigbyMuzzleWorld,
  getBotRigbyAnimFramesForSlug,
  selectBotRigbyFrameIndex,
} from './botRigbyRenderer';

const PLAYER_SLUGS: readonly PlayerRigbySlug[] = ['ninja', 'gymrat', 'santaclo'];

function getAll18Profiles(): Array<{ slug: string; kind: 'player' | 'bot'; prof: FighterLocomotionProfile }> {
  const list: Array<{ slug: string; kind: 'player' | 'bot'; prof: FighterLocomotionProfile }> = [];
  for (const slug of PLAYER_SLUGS) {
    list.push({ slug, kind: 'player', prof: getPlayerLocomotionProfile(slug) });
  }
  for (const slug of ALL_CANONICAL_BOT_SLUGS) {
    const prof = getBotLocomotionProfile(slug);
    assert.ok(prof, `Perfil faltante para bot ${slug}`);
    list.push({ slug, kind: 'bot', prof });
  }
  return list;
}

/**
 * Matriz afín 2D de referencia (DOMMatrix-like):
 *   [ a  c  e ]
 *   [ b  d  f ]
 *   [ 0  0  1 ]
 */
interface Affine2D {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

function mulAffine(m1: Affine2D, m2: Affine2D): Affine2D {
  return {
    a: m1.a * m2.a + m1.c * m2.b,
    b: m1.b * m2.a + m1.d * m2.b,
    c: m1.a * m2.c + m1.c * m2.d,
    d: m1.b * m2.c + m1.d * m2.d,
    e: m1.a * m2.e + m1.c * m2.f + m1.e,
    f: m1.b * m2.e + m1.d * m2.f + m1.f,
  };
}

function transformAffinePoint(m: Affine2D, x: number, y: number): { x: number; y: number } {
  return {
    x: m.a * x + m.c * y + m.e,
    y: m.b * x + m.d * y + m.f,
  };
}

function buildReferenceRootPoseMatrix(pose: RootPoseTransform): Affine2D {
  const q = quantizeRootPose(pose);
  let m: Affine2D = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  // Orden exacto del Canvas: translate(ox, oy + pivotY) -> rotate(r) -> scale(sx, sy) -> translate(0, -pivotY)
  m = mulAffine(m, { a: 1, b: 0, c: 0, d: 1, e: q.offsetX, f: q.offsetY + q.pivotY });
  const cosR = Math.cos(q.rotationRad);
  const sinR = Math.sin(q.rotationRad);
  m = mulAffine(m, { a: cosR, b: sinR, c: -sinR, d: cosR, e: 0, f: 0 });
  m = mulAffine(m, { a: q.scaleX, b: 0, c: 0, d: q.scaleY, e: 0, f: 0 });
  m = mulAffine(m, { a: 1, b: 0, c: 0, d: 1, e: 0, f: -q.pivotY });
  return m;
}

test('Fase 3-0 Gate 1: Cero patinaje (<= 1%) en los 18 peleadores a 60..310 px/s y visita todos los frames útiles sin duplicado de cierre', () => {
  const all18 = getAll18Profiles();
  assert.equal(all18.length, 18);

  const speeds = [60, 110, 160, 250, 310];
  const ticks = 120; // 2 segundos exactos a 60 Hz
  const dtSec = 1 / 60;

  for (const { slug, prof } of all18) {
    for (const mode of ['walk', 'run'] as const) {
      const cycle = mode === 'walk' ? prof.walk : prof.run;
      const expectedUseful = mode === 'walk' ? 9 : 6;
      assert.equal(cycle.effectiveFrames, expectedUseful, `${slug}:${mode} effectiveFrames`);

      for (const speed of speeds) {
        let phase = 0;
        let wraps = 0;
        const visited = new Set<number>([0]);

        for (let t = 0; t < ticks; t++) {
          const prevPhase = phase;
          const res = advanceLocomotionPhase({
            phase,
            speedPxPerSec: speed,
            dtSec,
            stridePx: cycle.stridePx,
            effectiveFrames: cycle.effectiveFrames,
            footfalls: cycle.footfalls,
          });
          assert.ok(res.nextPhase >= 0 && res.nextPhase < 1, `phase fuera de [0,1) en ${slug}:${mode}`);
          assert.ok(
            res.frameIndex >= 0 && res.frameIndex < cycle.effectiveFrames,
            `frameIndex ${res.frameIndex} tocó duplicado de cierre en ${slug}:${mode}`
          );
          if (res.nextPhase < prevPhase) {
            wraps += 1;
          }
          phase = res.nextPhase;
          visited.add(res.frameIndex);
        }

        const totalCycles = wraps + phase;
        const simulatedDistPx = totalCycles * cycle.stridePx;
        const expectedDistPx = speed * (ticks * dtSec);
        const relErr = Math.abs(simulatedDistPx - expectedDistPx) / expectedDistPx;

        assert.ok(
          relErr <= 0.01,
          `Error de patinaje ${(relErr * 100).toFixed(4)}% > 1% en ${slug}:${mode} @ ${speed} px/s`
        );
        assert.equal(
          visited.size,
          expectedUseful,
          `${slug}:${mode} @ ${speed} px/s no visitó todos los ${expectedUseful} frames útiles (visitó ${visited.size})`
        );
      }
    }
  }
});

test('Fase 3-0 Gate 2: Detección exacta de footfalls (2 eventos por ciclo completo en walk y run en los 18 peleadores)', () => {
  const all18 = getAll18Profiles();
  const dtSec = 1 / 60;
  const totalCyclesToTest = 3;

  for (const { slug, prof } of all18) {
    for (const mode of ['walk', 'run'] as const) {
      const cycle = mode === 'walk' ? prof.walk : prof.run;
      const speed = mode === 'walk' ? 120 : 260;
      let phase = 0;
      let wraps = 0;
      let footfallCount = 0;
      const triggeredFrames: number[] = [];
      let guardTicks = 0;

      while (wraps < totalCyclesToTest && guardTicks < 600) {
        const prevPhase = phase;
        const res = advanceLocomotionPhase({
          phase,
          speedPxPerSec: speed,
          dtSec,
          stridePx: cycle.stridePx,
          effectiveFrames: cycle.effectiveFrames,
          footfalls: cycle.footfalls,
        });
        if (res.nextPhase < prevPhase) {
          wraps += 1;
        }
        phase = res.nextPhase;
        if (res.footfallTriggered) {
          footfallCount += 1;
          assert.ok(res.footfallFrame !== null);
          assert.ok(
            cycle.footfalls.includes(res.footfallFrame),
            `Footfall inesperado ${res.footfallFrame} en ${slug}:${mode}`
          );
          triggeredFrames.push(res.footfallFrame);
        }
        guardTicks += 1;
      }

      assert.equal(wraps, totalCyclesToTest, `${slug}:${mode} no completó ${totalCyclesToTest} ciclos`);
      assert.equal(
        footfallCount,
        2 * totalCyclesToTest,
        `${slug}:${mode} disparó ${footfallCount} footfalls en ${totalCyclesToTest} ciclos (esperado ${2 * totalCyclesToTest})`
      );
      assert.equal(triggeredFrames.length, 2 * totalCyclesToTest);
    }
  }
});

test('Fase 3-0 Gate 3: getEffectiveFrameCount recorta -1 solo con cierre duplicado exacto y respeta frames distintos', () => {
  // Caso 1: last.t === first.t y hip igual -> recorta -1
  assert.equal(
    getEffectiveFrameCount([
      { t: 0, hip: [74, 79] },
      { t: 0.25, hip: [75, 78] },
      { t: 0.5, hip: [74, 80] },
      { t: 0, hip: [74, 79] },
    ]),
    3
  );

  // Caso 2: sin hip pero last.t === first.t -> recorta -1
  assert.equal(getEffectiveFrameCount([{ t: 0 }, { t: 0.5 }, { t: 0 }]), 2);

  // Caso 3: last.t !== first.t -> NO recorta
  assert.equal(
    getEffectiveFrameCount([
      { t: 0, hip: [74, 79] },
      { t: 0.5, hip: [75, 78] },
      { t: 1.0, hip: [74, 79] },
    ]),
    3
  );

  // Caso 4: last.t === first.t pero hip diferente -> NO recorta
  assert.equal(
    getEffectiveFrameCount([
      { t: 0, hip: [74, 79] },
      { t: 0.5, hip: [75, 78] },
      { t: 0, hip: [76, 79] },
    ]),
    3
  );

  // Caso 5: arrays pequeños (< 2)
  assert.equal(getEffectiveFrameCount([]), 0);
  assert.equal(getEffectiveFrameCount([{ t: 0 }]), 1);

  // Verificación sobre metadatos reales de héroes y bots
  for (const slug of PLAYER_SLUGS) {
    assert.equal(getEffectiveFrameCount(getPlayerRigbyAnimFrames(slug, 'walk')), 9);
    assert.equal(getEffectiveFrameCount(getPlayerRigbyAnimFrames(slug, 'run')), 6);
    assert.equal(getEffectiveFrameCount(getPlayerRigbyAnimFrames(slug, 'idle')), 9);
  }
  for (const slug of ALL_CANONICAL_BOT_SLUGS) {
    assert.equal(getEffectiveFrameCount(getBotRigbyAnimFramesForSlug(slug, 'walk')), 9);
    assert.equal(getEffectiveFrameCount(getBotRigbyAnimFramesForSlug(slug, 'run')), 6);
    assert.equal(getEffectiveFrameCount(getBotRigbyAnimFramesForSlug(slug, 'idle')), 9);
  }
});

test('Fase 3-0 Gate 4: Respiración idle diferenciada por clase de masa (punk/ninja más rápidos que gymrat/tank)', () => {
  const ninja = getPlayerLocomotionProfile('ninja');
  const gymrat = getPlayerLocomotionProfile('gymrat');
  const punk = getBotLocomotionProfile('punk')!;
  const tank = getBotLocomotionProfile('tank')!;

  assert.ok(punk.idle.targetCycleSec < tank.idle.targetCycleSec);
  assert.ok(ninja.idle.targetCycleSec < gymrat.idle.targetCycleSec);

  const ticksToReachLastFrame = (effectiveFrames: number, targetCycleSec: number): number => {
    for (let tick = 0; tick < 600; tick++) {
      const idx = computeIdleFrameIndex(tick, effectiveFrames, targetCycleSec, 60);
      assert.ok(idx >= 0 && idx < effectiveFrames);
      if (idx === effectiveFrames - 1) return tick;
    }
    return 9999;
  };

  const punkTicks = ticksToReachLastFrame(punk.idle.effectiveFrames, punk.idle.targetCycleSec);
  const ninjaTicks = ticksToReachLastFrame(ninja.idle.effectiveFrames, ninja.idle.targetCycleSec);
  const gymratTicks = ticksToReachLastFrame(gymrat.idle.effectiveFrames, gymrat.idle.targetCycleSec);
  const tankTicks = ticksToReachLastFrame(tank.idle.effectiveFrames, tank.idle.targetCycleSec);

  assert.ok(punkTicks < gymratTicks && punkTicks < tankTicks, `punk=${punkTicks}, gymrat=${gymratTicks}, tank=${tankTicks}`);
  assert.ok(ninjaTicks < gymratTicks && ninjaTicks < tankTicks, `ninja=${ninjaTicks}, gymrat=${gymratTicks}, tank=${tankTicks}`);

  // Verificar que los selectores de renderizador jamás exceden effectiveFrames - 1 en idle
  const dummyPlayer = createPlayerState(1, 'NINJA', false, 300, 400);
  const ninjaIdleFrames = getPlayerRigbyAnimFrames('ninja', 'idle');
  for (let tick = 0; tick < 200; tick++) {
    const pIdx = selectPlayerRigbyFrameIndex('idle', ninjaIdleFrames, dummyPlayer, tick, 0, 'ninja');
    assert.ok(pIdx >= 0 && pIdx < ninja.idle.effectiveFrames);
    const bIdx = selectBotRigbyFrameIndex('idle', tick / 60, { slug: 'punk', worldTick: tick });
    assert.ok(bIdx >= 0 && bIdx < punk.idle.effectiveFrames);
  }
});

test('Fase 3-0 Gate 5: Contrato RootPoseTransform (cuantización, paridad matriz afín y muzzle <= 0.5 px izq/der)', () => {
  // 5A. Cuantización de offsets (0.5 px) y escalas (1/32, clampeadas a [0.5, 1.5])
  assert.equal(isIdentityRootPose(null), true);
  assert.equal(isIdentityRootPose(undefined), true);
  assert.equal(isIdentityRootPose(IDENTITY_ROOT_POSE), true);

  const quantized = quantizeRootPose({
    offsetX: 2.31,
    offsetY: -1.74,
    scaleX: 1.07,
    scaleY: 0.93,
    rotationRad: 0.12,
    pivotY: 36,
  });
  assert.equal(quantized.offsetX, 2.5);
  assert.equal(quantized.offsetY, -1.5);
  assert.equal(quantized.scaleX, Math.round(1.07 * 32) / 32);
  assert.equal(quantized.scaleY, Math.round(0.93 * 32) / 32);
  assert.equal(quantized.rotationRad, 0.12);
  assert.equal(quantized.pivotY, 36);

  const clampedScale = quantizeRootPose({
    offsetX: 0,
    offsetY: 0,
    scaleX: 2.4,
    scaleY: 0.1,
    rotationRad: 0,
    pivotY: 0,
  });
  assert.equal(clampedScale.scaleX, 1.5);
  assert.equal(clampedScale.scaleY, 0.5);

  // 5B. Paridad exacta entre applyRootPoseToPoint, applyRootPoseToCanvas y matriz afín 2D de referencia
  const samplePose: RootPoseTransform = {
    offsetX: 2.5,
    offsetY: -1.5,
    scaleX: 1.0625,
    scaleY: 0.9375,
    rotationRad: 0.12,
    pivotY: 36,
  };
  assert.equal(isIdentityRootPose(samplePose), false);

  const refMat = buildReferenceRootPoseMatrix(samplePose);
  let canvasMat: Affine2D = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const fakeCtx = {
    translate(tx: number, ty: number) {
      canvasMat = mulAffine(canvasMat, { a: 1, b: 0, c: 0, d: 1, e: tx, f: ty });
    },
    rotate(rad: number) {
      const c = Math.cos(rad);
      const s = Math.sin(rad);
      canvasMat = mulAffine(canvasMat, { a: c, b: s, c: -s, d: c, e: 0, f: 0 });
    },
    scale(sx: number, sy: number) {
      canvasMat = mulAffine(canvasMat, { a: sx, b: 0, c: 0, d: sy, e: 0, f: 0 });
    },
  } as unknown as CanvasRenderingContext2D;

  applyRootPoseToCanvas(fakeCtx, samplePose);

  for (const [px, py] of [
    [0, 36],
    [18.4, -14.2],
    [-22.7, 8.5],
    [41.0, -3.5],
  ] as const) {
    const pt = applyRootPoseToPoint(px, py, samplePose);
    const refPt = transformAffinePoint(refMat, px, py);
    const canvasPt = transformAffinePoint(canvasMat, px, py);
    assert.ok(Math.hypot(pt.x - refPt.x, pt.y - refPt.y) <= 1e-6);
    assert.ok(Math.hypot(pt.x - canvasPt.x, pt.y - canvasPt.y) <= 1e-6);
  }

  // 5C. computePlayerRigbyMuzzleWorld y computeBotRigbyMuzzleWorld con rootPose no trivial (derecha e izquierda)
  for (const slug of PLAYER_SLUGS) {
    for (const facingRight of [true, false]) {
      const p = createPlayerState(1, slug.toUpperCase(), false, 420, 310);
      p.facingRight = facingRight;
      p.aimFacingRight = facingRight;
      p.isAiming = true;
      p.aimAngle = -0.22;
      p.equippedWeapon = WeaponType.Assault;
      p.fsm = PlayerFSMState.Idle;
      p.onGround = true;

      const baseWorld = computePlayerRigbyMuzzleWorld({ slug, player: p, worldTick: 12 });
      const posedWorld = computePlayerRigbyMuzzleWorld({
        slug,
        player: p,
        worldTick: 12,
        rootPose: samplePose,
      });

      const dir = facingRight ? 1 : -1;
      const localMuzzleX = (baseWorld.x - p.x) * dir;
      const localMuzzleY = baseWorld.y - p.y;
      const expectedLocal = transformAffinePoint(canvasMat, localMuzzleX, localMuzzleY);
      const expectedWorldX = p.x + dir * expectedLocal.x;
      const expectedWorldY = p.y + expectedLocal.y;

      const distErr = Math.hypot(posedWorld.x - expectedWorldX, posedWorld.y - expectedWorldY);
      assert.ok(
        distErr <= 0.5,
        `Muzzle player ${slug} facingRight=${facingRight} desalineado por ${distErr.toFixed(4)} px`
      );
      // También validar que el rootPose realmente desplaza el cañón respecto a la identidad
      assert.ok(Math.hypot(posedWorld.x - baseWorld.x, posedWorld.y - baseWorld.y) > 0.5);
    }
  }

  for (const slug of ['soldier', 'tank'] as const) {
    for (const facingRight of [true, false]) {
      const bot = {
        x: 520,
        y: 340,
        facingRight,
        aimFacingRight: facingRight,
        aimAngle: -0.18,
        isAiming: true,
        fsm: PlayerFSMState.RangedFire,
        equippedWeapon: WeaponType.Assault,
        rigbyActionAnim: 'shoot2h' as const,
        rigbyActionElapsed: 1 / 15,
        rigbyAnim: 'shoot2h' as const,
        rigbyAnimTime: 1 / 15,
      };

      const baseWorld = computeBotRigbyMuzzleWorld({ slug, bot, worldTick: 12 });
      const posedWorld = computeBotRigbyMuzzleWorld({
        slug,
        bot,
        worldTick: 12,
        rootPose: samplePose,
      });

      const dir = facingRight ? 1 : -1;
      const localMuzzleX = (baseWorld.x - bot.x) * dir;
      const localMuzzleY = baseWorld.y - bot.y;
      const expectedLocal = transformAffinePoint(canvasMat, localMuzzleX, localMuzzleY);
      const expectedWorldX = bot.x + dir * expectedLocal.x;
      const expectedWorldY = bot.y + expectedLocal.y;

      const distErr = Math.hypot(posedWorld.x - expectedWorldX, posedWorld.y - expectedWorldY);
      assert.ok(
        distErr <= 0.5,
        `Muzzle bot ${slug} facingRight=${facingRight} desalineado por ${distErr.toFixed(4)} px`
      );
      assert.ok(Math.hypot(posedWorld.x - baseWorld.x, posedWorld.y - baseWorld.y) > 0.5);
    }
  }
});
