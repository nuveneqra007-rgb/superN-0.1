import test from 'node:test';
import assert from 'node:assert/strict';
import { CombatMetricsTracker } from './CombatMetrics';
import { BotFaction } from './BotData';

test('CombatMetricsTracker registra precisión, daño, rachas y selecciona MVP', () => {
  const tracker = new CombatMetricsTracker();
  tracker.registerFighter({
    id: 1,
    name: 'NINJA',
    color: '#38bdf8',
    faction: BotFaction.Ninja,
    isPlayer: true,
  });
  tracker.registerFighter({
    id: 2,
    name: 'SOLDADO',
    color: '#f87171',
    faction: BotFaction.Soldier,
    isPlayer: false,
  });

  tracker.recordShotFired(1, 1);
  tracker.recordShotFired(1, 1);
  tracker.recordHit({
    attackerId: 1,
    victimId: 2,
    damage: 35,
    isProjectile: true,
    isMelee: false,
    causedKnockdown: false,
    causedDeath: false,
    weaponLabel: 'PISTOL',
  });
  tracker.recordHit({
    attackerId: 1,
    victimId: 2,
    damage: 45,
    isProjectile: false,
    isMelee: true,
    causedKnockdown: true,
    causedDeath: true,
    weaponLabel: 'KATANA',
  });
  tracker.recordRoundWin(1);

  assert.equal(tracker.getFighterStreak(1), 2);
  assert.equal(tracker.getFighterDamage(1), 80);
  assert.equal(tracker.getKillfeed().length, 1);
  assert.equal(tracker.getKillfeed()[0].weaponLabel, 'KATANA');

  const summary = tracker.buildSummary('round', 1, 'NINJA', '#38bdf8');
  assert.equal(summary.mvpId, 1);
  const p1Row = summary.rows.find((r) => r.id === 1);
  if (!p1Row) throw new Error('p1Row missing');
  assert.equal(p1Row.accuracy, 50); // 1 projectile hit / 2 shots fired
  assert.equal(p1Row.kills, 1);
  assert.equal(p1Row.knockdowns, 1);

  // resetRound limpia estadísticas de ronda pero conserva el acumulado de partida
  tracker.resetRound();
  assert.equal(tracker.getFighterDamage(1), 0);
  const matchSummary = tracker.buildSummary('match', 1, 'NINJA', '#38bdf8');
  const p1Match = matchSummary.rows.find((r) => r.id === 1);
  assert.equal(p1Match?.damageDealt, 80);
});
