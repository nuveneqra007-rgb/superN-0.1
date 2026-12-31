import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { WeaponType } from '../WeaponData';
import {
  ArticulatedDeathStore,
  DEATH_BLOOD_DROPLETS,
  DEATH_MAX_SLOTS,
  getClosedLegsWalkFrameIndex,
  renderArticulatedDeathWorldFX,
  type ArticulatedDeathPose,
  type DeathStage,
  type StepArticulatedDeathInput,
} from './ArticulatedDeath';
import {
  CLOTH_MAX_NODES,
  ClothSecondaryMotionStore,
  type StepClothInput,
} from './ClothSecondaryMotion';

const STAGE_ORDER: Record<DeathStage, number> = {
  F1: 1,
  F2: 2,
  F3: 3,
  F4: 4,
  F5: 5,
  F6: 6,
};

const ALL_18_SLUGS: readonly string[] = [
  'ninja',
  'gymrat',
  'santaclo',
  'thug',
  'gangster',
  'punk',
  'biker',
  'police',
  'soldier',
  'sniper',
  'agent',
  'metrocop',
  'cowboy',
  'assassin',
  'zombie',
  'mutant',
  'berserker',
  'tank',
];

function makeDeathInput(overrides: Partial<StepArticulatedDeathInput> = {}): StepArticulatedDeathInput {
  return {
    id: 1,
    slug: 'ninja',
    dtSec: 1 / 60,
    worldTick: 100,
    x: 420,
    y: 472,
    vx: -40,
    vy: 0,
    facingRight: true,
    isAlive: false,
    lastHitDir: -1,
    groundY: 501,
    equippedWeapon: WeaponType.Rifle,
    isHolstered: false,
    reduceImpactFlashes: false,
    ...overrides,
  };
}

function assertPoseFinite(pose: ArticulatedDeathPose): void {
  assert.ok(Number.isFinite(pose.elapsedSec), 'elapsedSec finite');
  assert.ok(Number.isFinite(pose.legAngleRad), 'legAngleRad finite');
  assert.ok(Number.isFinite(pose.torsoRelRad), 'torsoRelRad finite');
  assert.ok(Number.isFinite(pose.headRelRad), 'headRelRad finite');
  assert.ok(Number.isFinite(pose.fallProgress), 'fallProgress finite');
  assert.ok(Number.isFinite(pose.feetLiftY), 'feetLiftY finite');
  assert.ok(Number.isFinite(pose.koRestitution), 'koRestitution finite');
  assert.ok(Number.isFinite(pose.nearArmTargetX), 'nearArmTargetX finite');
  assert.ok(Number.isFinite(pose.nearArmTargetY), 'nearArmTargetY finite');
  assert.ok(Number.isFinite(pose.farArmTargetX), 'farArmTargetX finite');
  assert.ok(Number.isFinite(pose.farArmTargetY), 'farArmTargetY finite');
  assert.ok(Number.isFinite(pose.headBloodAlpha), 'headBloodAlpha finite');
  assert.ok(Number.isFinite(pose.bloodPoolProgress), 'bloodPoolProgress finite');
  assert.ok(Number.isFinite(pose.headWorldX), 'headWorldX finite');
  assert.ok(Number.isFinite(pose.headWorldY), 'headWorldY finite');
  assert.ok(Number.isFinite(pose.torsoWorldX), 'torsoWorldX finite');
  assert.ok(Number.isFinite(pose.torsoWorldY), 'torsoWorldY finite');
  for (let i = 0; i < DEATH_BLOOD_DROPLETS; i++) {
    assert.ok(Number.isFinite(pose.dropletX[i]), `dropletX[${i}] finite`);
    assert.ok(Number.isFinite(pose.dropletY[i]), `dropletY[${i}] finite`);
  }
}

test('Gate A: progresión monótona F1→F6, justHitFloor único en F4, masa y pies cerrados (18 peleadores)', () => {
  const store = new ArticulatedDeathStore();
  assert.equal(store.getSlotCount(), DEATH_MAX_SLOTS);

  // Verificar mapeo de pies cerrados para los 18 peleadores
  assert.equal(getClosedLegsWalkFrameIndex('ninja'), 7);
  for (const slug of ALL_18_SLUGS) {
    if (slug === 'ninja') continue;
    assert.equal(
      getClosedLegsWalkFrameIndex(slug),
      6,
      `slug=${slug} debe usar walk[6] para pies cerrados`
    );
  }

  const runSimulation = (id: number, slug: string) => {
    const input = makeDeathInput({ id, slug });
    const seenStages = new Set<DeathStage>();
    let prevOrder = 0;
    let justHitCount = 0;
    let justHitStage: DeathStage | null = null;
    let lastPose: ArticulatedDeathPose | null = null;

    for (let tick = 0; tick < 120; tick++) {
      input.worldTick = 200 + tick;
      const pose = store.stepInto(input);
      assert.ok(pose, `pose activa en tick ${tick} para ${slug}`);
      assertPoseFinite(pose);

      const curOrder = STAGE_ORDER[pose.stage];
      assert.ok(
        curOrder >= prevOrder,
        `${slug}: progresión no monótona en tick ${tick} (${prevOrder} -> ${curOrder})`
      );
      prevOrder = curOrder;
      seenStages.add(pose.stage);

      if (pose.justHitFloor) {
        justHitCount++;
        justHitStage = pose.stage;
      }
      lastPose = pose;
    }

    assert.equal(seenStages.size, 6, `${slug} debe visitar todas las etapas F1..F6`);
    assert.equal(justHitCount, 1, `${slug} debe emitir justHitFloor exactamente 1 tick`);
    assert.equal(justHitStage, 'F4', `${slug} debe emitir justHitFloor exactamente en F4`);
    assert.ok(lastPose);
    assert.equal(lastPose.stage, 'F6', `${slug} debe terminar en F6`);
    assert.equal(lastPose.legsFrameKind, 'closed', `${slug} debe terminar con pies cerrados`);
    assert.equal(lastPose.settled, true, `${slug} debe terminar reposado (settled=true)`);
    assert.equal(lastPose.bloodPoolProgress, 1, `${slug} debe completar bloodPoolProgress=1`);
    return lastPose;
  };

  const ninjaPose = runSimulation(1, 'ninja');
  const tankPose = runSimulation(2, 'tank');
  assert.ok(
    tankPose.koRestitution < ninjaPose.koRestitution,
    `tank.koRestitution (${tankPose.koRestitution}) debe ser menor que ninja (${ninjaPose.koRestitution})`
  );

  // Revivir limpia el slot sin allocations
  const reviveInput = makeDeathInput({ id: 1, slug: 'ninja', isAlive: true });
  assert.equal(store.stepInto(reviveInput), null);
  assert.equal(store.getPose(1), null);
});

test('Gate B: desprendimiento de arma balística (Rifle vs Fists/Holstered) y 6 gotas de sangre', () => {
  const store = new ArticulatedDeathStore();
  const groundY = 501;

  // 1. Rifle desenfundado -> gira en F1-F3, rebota 1 vez, nunca traspasa groundY, reposa en F5-F6
  const rifleIn = makeDeathInput({
    id: 10,
    slug: 'soldier',
    groundY,
    equippedWeapon: WeaponType.Rifle,
    isHolstered: false,
  });

  let initialAngle = 0;
  let sawRotation = false;
  let maxBounces = 0;
  let finalPose: ArticulatedDeathPose | null = null;

  for (let tick = 0; tick < 120; tick++) {
    rifleIn.worldTick = 50 + tick;
    const pose = store.stepInto(rifleIn);
    assert.ok(pose);
    const dw = pose.droppedWeapon;
    assert.equal(dw.active, true, 'droppedWeapon debe estar activo para Rifle');
    assert.ok(dw.y <= groundY, `arma no debe atravesar el suelo: y=${dw.y} > ${groundY}`);
    if (tick === 0) {
      initialAngle = dw.angleRad;
    } else if (Math.abs(dw.angleRad - initialAngle) > 0.25) {
      sawRotation = true;
    }
    if (dw.bounces > maxBounces) maxBounces = dw.bounces;

    for (let d = 0; d < DEATH_BLOOD_DROPLETS; d++) {
      assert.ok(
        pose.dropletY[d] <= groundY,
        `gota ${d} no debe atravesar el suelo: y=${pose.dropletY[d]}`
      );
    }
    finalPose = pose;
  }

  assert.ok(sawRotation, 'el arma desprendida debe girar durante el vuelo');
  assert.equal(maxBounces, 1, 'el arma desprendida debe rebotar 1 vez');
  assert.ok(finalPose);
  assert.equal(finalPose.droppedWeapon.settled, true, 'arma desprendida debe reposar en F5-F6');
  assert.equal(finalPose.droppedWeapon.vx, 0);
  assert.equal(finalPose.droppedWeapon.omega, 0);

  for (let d = 0; d < DEATH_BLOOD_DROPLETS; d++) {
    assert.equal(finalPose.dropletLanded[d], 1, `gota ${d} debe haber aterrizado`);
    assert.ok(finalPose.dropletY[d] <= groundY);
  }

  // 2. Puños (Fists) -> droppedWeapon inactivo
  const fistsIn = makeDeathInput({
    id: 11,
    slug: 'ninja',
    equippedWeapon: WeaponType.Fists,
    isHolstered: false,
  });
  const fistsPose = store.stepInto(fistsIn);
  assert.ok(fistsPose);
  assert.equal(fistsPose.droppedWeapon.active, false);

  // 3. Arma enfundada (isHolstered: true) -> droppedWeapon inactivo
  const holsteredIn = makeDeathInput({
    id: 12,
    slug: 'agent',
    equippedWeapon: WeaponType.Pistol,
    isHolstered: true,
  });
  const holsteredPose = store.stepInto(holsteredIn);
  assert.ok(holsteredPose);
  assert.equal(holsteredPose.droppedWeapon.active, false);
});

test('Gate C: sinergia Tela Verlet 2D en KO (ninja y santaclo) y 0 shadowBlur/filter en render', () => {
  const deathStore = new ArticulatedDeathStore();
  const clothStore = new ClothSecondaryMotionStore();
  const groundY = 501;

  for (const [id, slug] of [
    [1, 'ninja'],
    [2, 'santaclo'],
  ] as const) {
    const deathIn = makeDeathInput({ id, slug, groundY, facingRight: true, lastHitDir: -1 });
    const clothIn: StepClothInput = {
      id,
      slug,
      worldId: 'azotea',
      worldTick: 0,
      dtSec: 1 / 60,
      x: deathIn.x,
      y: deathIn.y,
      vx: 0,
      vy: 0,
      facingRight: true,
      isAlive: false,
      isRolling: false,
      groundY,
      liveHeadDx: 0,
      liveHeadDy: 0,
      liveTorsoDx: 0,
      liveTorsoDy: 0,
    };

    for (let tick = 0; tick < 120; tick++) {
      deathIn.worldTick = tick;
      clothIn.worldTick = tick;
      const dPose = deathStore.stepInto(deathIn);
      assert.ok(dPose);

      clothIn.koHeadX = dPose.headWorldX;
      clothIn.koHeadY = dPose.headWorldY;
      clothIn.koTorsoX = dPose.torsoWorldX;
      clothIn.koTorsoY = dPose.torsoWorldY;

      const cSlot = clothStore.stepInto(clothIn);
      assert.ok(cSlot && cSlot.profile, `slot de tela activo para ${slug}`);

      for (let sIdx = 0; sIdx < cSlot.strandCount; sIdx++) {
        const n = cSlot.nodeCounts[sIdx];
        const segLen = cSlot.profile.strands[sIdx].segLenPx;
        const base = sIdx * CLOTH_MAX_NODES;
        for (let k = 0; k < n; k++) {
          const nx = cSlot.x[base + k];
          const ny = cSlot.y[base + k];
          assert.ok(Number.isFinite(nx) && Number.isFinite(ny), `${slug} nodo finito`);
          assert.ok(ny <= groundY, `${slug} nodo ${k} no puede atravesar groundY (${ny} > ${groundY})`);
          if (k > 0) {
            const dx = nx - cSlot.x[base + k - 1];
            const dy = ny - cSlot.y[base + k - 1];
            const dist = Math.sqrt(dx * dx + dy * dy);
            assert.ok(
              Math.abs(dist - segLen) <= 1.5,
              `${slug} segmento ${k} fuera de tolerancia: ${dist.toFixed(2)} vs ${segLen}`
            );
          }
        }
      }
    }

    // En F6, todos los nodos de la tela deben reposar cerca del suelo
    const finalSlot = clothStore.getSlot(id);
    assert.ok(finalSlot);
    const n0 = finalSlot.nodeCounts[0];
    for (let k = 0; k < n0; k++) {
      const y = finalSlot.y[k];
      assert.ok(y >= groundY - 22 && y <= groundY, `${slug} tela F6 debe reposar en el piso (y=${y})`);
    }
  }

  // Verificar que renderArticulatedDeathWorldFX jamás toca shadowBlur ni filter
  let drawCalls = 0;
  const mockCtx = {
    imageSmoothingEnabled: true,
    globalAlpha: 1,
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    set shadowBlur(_v: number) {
      throw new Error('Prohibido usar ctx.shadowBlur en renderArticulatedDeathWorldFX');
    },
    set filter(_v: string) {
      throw new Error('Prohibido usar ctx.filter en renderArticulatedDeathWorldFX');
    },
    save() {},
    restore() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {
      drawCalls++;
    },
    fill() {
      drawCalls++;
    },
    ellipse() {},
    fillRect() {
      drawCalls++;
    },
    translate() {},
    rotate() {},
    scale() {},
    drawImage() {
      drawCalls++;
    },
  } as unknown as CanvasRenderingContext2D;

  renderArticulatedDeathWorldFX(mockCtx, deathStore, {}, false);
  renderArticulatedDeathWorldFX(mockCtx, deathStore, {}, true);
  assert.ok(drawCalls > 0, 'renderArticulatedDeathWorldFX debe emitir trazos de sangre/FX');
});

test('Gate D: < 0.10 ms/frame para 8 peleadores KO simultáneos, 0 allocations y estricto aislamiento', () => {
  const store = new ArticulatedDeathStore();
  const slugs = ['ninja', 'gymrat', 'santaclo', 'thug', 'sniper', 'agent', 'berserker', 'tank'];
  const inputs: StepArticulatedDeathInput[] = slugs.map((slug, idx) =>
    makeDeathInput({
      id: idx + 1,
      slug,
      x: 220 + idx * 85,
      equippedWeapon: idx % 2 === 0 ? WeaponType.Rifle : WeaponType.Katana,
    })
  );

  // Capturar referencias iniciales para verificar identidad estricta (0 allocations)
  const initialPoses: (ArticulatedDeathPose | null)[] = inputs.map((inp) => store.stepInto(inp));
  const initialWeapons = initialPoses.map((p) => p?.droppedWeapon ?? null);

  // Calentamiento JIT (200 ticks)
  for (let t = 0; t < 200; t++) {
    for (let i = 0; i < inputs.length; i++) {
      inputs[i].worldTick = t;
      const p = store.stepInto(inputs[i]);
      assert.strictEqual(p, initialPoses[i], '0 allocs: ArticulatedDeathPose debe mantener identidad ===');
      assert.strictEqual(
        p?.droppedWeapon,
        initialWeapons[i],
        '0 allocs: droppedWeapon debe mantener identidad ==='
      );
    }
  }

  // Medición de 600 ticks x 8 luchadores KO simultáneos (re-inicializando cada 120 ticks para ejercitar F1->F6)
  const FRAMES = 600;
  const t0 = performance.now();
  for (let frame = 0; frame < FRAMES; frame++) {
    if (frame % 120 === 0) {
      for (let i = 0; i < inputs.length; i++) {
        inputs[i].isAlive = true;
        store.stepInto(inputs[i]);
        inputs[i].isAlive = false;
      }
    }
    for (let i = 0; i < inputs.length; i++) {
      inputs[i].worldTick = 1000 + frame;
      store.stepInto(inputs[i]);
    }
  }
  const elapsedMs = performance.now() - t0;
  const msPerFrame = elapsedMs / FRAMES;

  assert.ok(
    msPerFrame < 0.1,
    `Rendimiento excedido: ${msPerFrame.toFixed(4)} ms/frame >= 0.10 ms/frame para 8 KO simultáneos`
  );

  // Verificar estricto aislamiento entre playerRigbyRenderer.ts y botRigbyRenderer.ts
  const playerRendererSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/game/fighter/playerRigbyRenderer.ts'),
    'utf8'
  );
  const botRendererSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/game/fighter/botRigbyRenderer.ts'),
    'utf8'
  );
  assert.equal(
    /from\s+['"]\.\/botRigbyRenderer['"]/.test(playerRendererSrc),
    false,
    'playerRigbyRenderer.ts jamás debe importar botRigbyRenderer.ts'
  );
  assert.equal(
    /from\s+['"]\.\/playerRigbyRenderer['"]/.test(botRendererSrc),
    false,
    'botRigbyRenderer.ts jamás debe importar playerRigbyRenderer.ts'
  );
});
