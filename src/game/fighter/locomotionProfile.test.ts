import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import locomotionProfileRaw from '../../data/locomotionProfile.json';
import { PLAYER_RIGBY_META, PlayerRigbySlug } from './playerRigbyRenderer';
import { BOT_RIGBY_META } from './botRigbyRenderer';
import { ALL_CANONICAL_BOT_SLUGS } from './botSpritePack';

interface CycleProfile {
  totalFrames: number;
  effectiveFrames: number;
  dupClosing: boolean;
  stridePx: number;
  footfalls: number[];
}

interface IdleProfile {
  totalFrames: number;
  effectiveFrames: number;
  dupClosing: boolean;
  targetCycleSec: number;
}

interface FighterLocomotionProfile {
  massClass: 'agile' | 'tactical' | 'heavy' | 'colossus';
  worldScale: number;
  soleOffsetWorldPx: number;
  walk: CycleProfile;
  run: CycleProfile;
  idle: IdleProfile;
  allAnimsDupClosing: boolean;
  nonDupAnims?: string[];
  strikeTips: Record<string, [number, number][]>;
}

interface LocomotionProfileDataset {
  version: string;
  generator: string;
  players: Record<PlayerRigbySlug, FighterLocomotionProfile>;
  bots: Record<string, FighterLocomotionProfile>;
}

const DATASET = locomotionProfileRaw as unknown as LocomotionProfileDataset;
const VALID_MASS_CLASSES = new Set(['agile', 'tactical', 'heavy', 'colossus']);

test('Fase 3-0: locomotionProfile.json cubre los 18 peleadores con presupuesto compacto', () => {
  const filePath = path.resolve(process.cwd(), 'src/data/locomotionProfile.json');
  const stats = fs.statSync(filePath);
  assert.ok(stats.size <= 10 * 1024, `locomotionProfile.json excede presupuesto de 10 KB (${stats.size} B)`);

  const playerSlugs: PlayerRigbySlug[] = ['ninja', 'gymrat', 'santaclo'];
  assert.equal(Object.keys(DATASET.players).length, 3);
  assert.equal(Object.keys(DATASET.bots).length, 15);

  for (const slug of playerSlugs) {
    assert.ok(DATASET.players[slug], `Falta perfil de locomoción para héroe ${slug}`);
  }
  for (const slug of ALL_CANONICAL_BOT_SLUGS) {
    assert.ok(DATASET.bots[slug], `Falta perfil de locomoción para bot ${slug}`);
  }
});

test('Fase 3-0: zancadas físicas, footfalls, effectiveFrames y strikeTips válidos en los 18 peleadores', () => {
  const checkFighter = (
    slug: string,
    prof: FighterLocomotionProfile,
    expectedWalkTotal: number,
    expectedRunTotal: number,
    expectedIdleTotal: number,
    requiredStrikeAnims: string[]
  ) => {
    assert.ok(VALID_MASS_CLASSES.has(prof.massClass), `massClass inválido en ${slug}: ${prof.massClass}`);
    assert.ok(prof.worldScale > 0.5 && prof.worldScale < 1.2, `worldScale fuera de rango en ${slug}`);
    assert.ok(
      Number.isFinite(prof.soleOffsetWorldPx) && Math.abs(prof.soleOffsetWorldPx) <= 10,
      `soleOffsetWorldPx fuera de rango en ${slug}`
    );

    // Walk
    assert.equal(prof.walk.totalFrames, expectedWalkTotal, `walk.totalFrames en ${slug}`);
    assert.equal(
      prof.walk.effectiveFrames,
      prof.walk.dupClosing ? expectedWalkTotal - 1 : expectedWalkTotal,
      `walk.effectiveFrames inconsistente en ${slug}`
    );
    assert.ok(prof.walk.stridePx >= 45 && prof.walk.stridePx <= 105, `walk.stridePx fuera de rango en ${slug}`);
    assert.equal(prof.walk.footfalls.length, 2, `walk debe tener 2 footfalls en ${slug}`);
    for (const ff of prof.walk.footfalls) {
      assert.ok(ff >= 0 && ff < prof.walk.effectiveFrames, `walk footfall ${ff} fuera de rango en ${slug}`);
    }

    // Run
    assert.equal(prof.run.totalFrames, expectedRunTotal, `run.totalFrames en ${slug}`);
    assert.equal(
      prof.run.effectiveFrames,
      prof.run.dupClosing ? expectedRunTotal - 1 : expectedRunTotal,
      `run.effectiveFrames inconsistente en ${slug}`
    );
    assert.ok(
      prof.run.stridePx > prof.walk.stridePx && prof.run.stridePx <= 130,
      `run.stridePx debe superar walk.stridePx en ${slug}`
    );
    assert.equal(prof.run.footfalls.length, 2, `run debe tener 2 footfalls en ${slug}`);
    for (const ff of prof.run.footfalls) {
      assert.ok(ff >= 0 && ff < prof.run.effectiveFrames, `run footfall ${ff} fuera de rango en ${slug}`);
    }

    // Idle
    assert.equal(prof.idle.totalFrames, expectedIdleTotal, `idle.totalFrames en ${slug}`);
    assert.ok(
      prof.idle.targetCycleSec >= 0.85 && prof.idle.targetCycleSec <= 2.2,
      `idle.targetCycleSec fuera de rango en ${slug}`
    );

    // Strike tips
    for (const anim of requiredStrikeAnims) {
      const tips = prof.strikeTips[anim];
      assert.ok(Array.isArray(tips) && tips.length >= 4, `Faltan strikeTips[${anim}] en ${slug}`);
      for (const [dx, dy] of tips) {
        assert.ok(Number.isFinite(dx) && Number.isFinite(dy), `NaN en strikeTips[${anim}] de ${slug}`);
        assert.ok(dx >= -20 && dx <= 80 && dy >= -100 && dy <= 15, `strikeTip fuera de celda en ${slug}:${anim}`);
      }
    }
  };

  for (const slug of ['ninja', 'gymrat', 'santaclo'] as PlayerRigbySlug[]) {
    const anims = PLAYER_RIGBY_META.perPlayerAnimations?.[slug] ?? PLAYER_RIGBY_META.animations;
    checkFighter(
      slug,
      DATASET.players[slug],
      anims.walk.length,
      anims.run.length,
      anims.idle.length,
      ['unarmed', 'unarmed_2', 'unarmed_3']
    );
  }

  for (const slug of ALL_CANONICAL_BOT_SLUGS) {
    const anims = BOT_RIGBY_META.perBotAnimations?.[slug] ?? BOT_RIGBY_META.animations;
    checkFighter(
      slug,
      DATASET.bots[slug],
      anims.walk.length,
      anims.run.length,
      anims.idle.length,
      ['unarmed']
    );
  }
});
