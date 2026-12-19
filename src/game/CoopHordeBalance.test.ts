import test from 'node:test';
import assert from 'node:assert/strict';
import { BotFaction } from './BotData';
import { WeaponType } from './WeaponData';
import {
  COOP_INTERMISSION_TICKS,
  COOP_REINFORCEMENT_COOLDOWN_TICKS,
  COOP_WAVE_START_INVULN_TICKS,
  COOP_MEDKITS_PER_SUPPLY_DROP,
  computeCoopProtagonistBuffs,
  computeCoopWaveHealHealth,
  getCoopGlobalShotStaggerTicks,
  getCoopMaxSimultaneous,
  getCoopSlotCooldownOffset,
  getCoopWaveBotCount,
  getCoopWaveBotSpec,
  getCoopWaveDifficulty,
  getCoopWaveStatMultipliers,
  isCoopBossFaction,
  isCoopWaveCompleted,
  splitCoopWaveDeployment,
} from './CoopHordeBalance';

test('Modo Horda: dificultad progresiva 1-2 normal, 3-4 hard, 5+ expert', () => {
  assert.equal(getCoopWaveDifficulty(1), 'normal');
  assert.equal(getCoopWaveDifficulty(2), 'normal');
  assert.equal(getCoopWaveDifficulty(3), 'hard');
  assert.equal(getCoopWaveDifficulty(4), 'hard');
  assert.equal(getCoopWaveDifficulty(5), 'expert');
  assert.equal(getCoopWaveDifficulty(9), 'expert');
});

test('Modo Horda: escalado justo de HP, daño y velocidad por oleada', () => {
  const w1 = getCoopWaveStatMultipliers(1);
  assert.equal(w1.hpMultiplier, 1.0);
  assert.equal(w1.dmgMultiplier, 1.0);
  assert.equal(w1.speedScale, 1.0);

  const w4 = getCoopWaveStatMultipliers(4);
  assert.equal(w4.hpMultiplier, 1.3);
  assert.equal(w4.dmgMultiplier, 1.18);
  assert.equal(w4.speedScale, 1.075);

  const w10 = getCoopWaveStatMultipliers(10);
  assert.equal(w10.hpMultiplier, 1.9);
  assert.equal(w10.dmgMultiplier, 1.54);
  assert.equal(w10.speedScale, 1.12); // Tope +12%
});

test('Modo Horda: jefes separados, prohibidos en oleadas 1-3 y máximo 1 jefe en oleada 4+', () => {
  for (let wave = 1; wave <= 10; wave++) {
    const count = getCoopWaveBotCount(wave);
    const specs = Array.from({ length: count }, (_, idx) => getCoopWaveBotSpec(wave, idx, count));
    const bosses = specs.filter((s) => isCoopBossFaction(s.faction));
    if (wave <= 3) {
      assert.equal(bosses.length, 0, `Wave ${wave} no debe tener jefes`);
    } else {
      assert.equal(bosses.length, 1, `Wave ${wave} debe tener exactamente 1 jefe`);
      assert.ok(
        bosses[0].faction === BotFaction.Boss_Berserker || bosses[0].faction === BotFaction.Boss_Tank
      );
    }
  }
});

test('Modo Horda: progresión de armamento y granadas por oleada', () => {
  // Oleada 1: puños y máximo 1 pistola, 0 granadas
  const w1Count = getCoopWaveBotCount(1);
  assert.equal(w1Count, 3);
  const w1Specs = Array.from({ length: w1Count }, (_, idx) => getCoopWaveBotSpec(1, idx, w1Count));
  assert.equal(w1Specs.filter((s) => s.weapon === WeaponType.Pistol).length, 1);
  assert.equal(w1Specs.filter((s) => s.weapon === WeaponType.Fists).length, 2);
  assert.equal(w1Specs.reduce((acc, s) => acc + s.fragGrenades, 0), 0);

  // Oleada 2: cuerpo a cuerpo (bate/cuchillo) y pistolas/revólveres, 0 granadas
  const w2Count = getCoopWaveBotCount(2);
  assert.equal(w2Count, 4);
  const w2Allowed = new Set([WeaponType.Bat, WeaponType.Knife, WeaponType.Pistol, WeaponType.Revolver]);
  const w2Specs = Array.from({ length: w2Count }, (_, idx) => getCoopWaveBotSpec(2, idx, w2Count));
  for (const s of w2Specs) {
    assert.ok(w2Allowed.has(s.weapon), `Arma inesperada en oleada 2: ${s.weapon}`);
    assert.equal(s.fragGrenades, 0);
  }

  // Oleada 3: máximo 2 bots con Carbine/Shotgun, resto melee/pistola, 0 granadas
  const w3Count = getCoopWaveBotCount(3);
  assert.equal(w3Count, 5);
  const w3Specs = Array.from({ length: w3Count }, (_, idx) => getCoopWaveBotSpec(3, idx, w3Count));
  const w3MediumLong = w3Specs.filter(
    (s) => s.weapon === WeaponType.Carbine || s.weapon === WeaponType.Shotgun
  );
  assert.ok(w3MediumLong.length <= 2 && w3MediumLong.length >= 1);
  const w3FallbackAllowed = new Set([
    WeaponType.Bat,
    WeaponType.Knife,
    WeaponType.Pistol,
    WeaponType.Revolver,
    WeaponType.Carbine,
    WeaponType.Shotgun,
  ]);
  for (const s of w3Specs) {
    assert.ok(w3FallbackAllowed.has(s.weapon));
    assert.equal(s.fragGrenades, 0);
  }

  // Oleada 4: armas altas graduales y Frag solo en 1 bot
  const w4Count = getCoopWaveBotCount(4);
  assert.equal(w4Count, 7);
  const w4Allowed = new Set([
    WeaponType.Rifle,
    WeaponType.Assault,
    WeaponType.Carbine,
    WeaponType.Katana,
    WeaponType.Shotgun,
  ]);
  const w4Specs = Array.from({ length: w4Count }, (_, idx) => getCoopWaveBotSpec(4, idx, w4Count));
  for (const s of w4Specs) {
    assert.ok(w4Allowed.has(s.weapon));
  }
  assert.equal(w4Specs.filter((s) => s.fragGrenades > 0).length, 1);

  // Oleada 5+: Frag en máximo 2 bots (nunca en todos)
  const w5Count = getCoopWaveBotCount(5);
  assert.equal(w5Count, 8);
  const w5Specs = Array.from({ length: w5Count }, (_, idx) => getCoopWaveBotSpec(5, idx, w5Count));
  const w5Grenadiers = w5Specs.filter((s) => s.fragGrenades > 0).length;
  assert.ok(w5Grenadiers >= 1 && w5Grenadiers <= 2);
  assert.ok(w5Grenadiers < w5Count);
});

test('Modo Horda: despliegue escalonado, máximos simultáneos y condición de fin de oleada', () => {
  assert.equal(getCoopMaxSimultaneous(1), 3);
  assert.equal(getCoopMaxSimultaneous(3), 3);
  assert.equal(getCoopMaxSimultaneous(4), 4);
  assert.equal(getCoopMaxSimultaneous(5), 4);
  assert.equal(getCoopMaxSimultaneous(6), 5);
  assert.equal(getCoopMaxSimultaneous(10), 5);

  const w4Split = splitCoopWaveDeployment([1, 2, 3, 4, 5, 6, 7], 4);
  assert.equal(w4Split.active.length, 4);
  assert.equal(w4Split.queue.length, 3);

  const w6Split = splitCoopWaveDeployment([1, 2, 3, 4, 5, 6, 7, 8], 6);
  assert.equal(w6Split.active.length, 5);
  assert.equal(w6Split.queue.length, 3);

  assert.equal(isCoopWaveCompleted(3, 0, 2), false);
  assert.equal(isCoopWaveCompleted(3, 1, 0), false);
  assert.equal(isCoopWaveCompleted(0, 0, 0), false);
  assert.equal(isCoopWaveCompleted(5, 0, 0), true);
});

test('Modo Horda: escalonamiento de disparo, descanso, curación y buffs acumulables del protagonista', () => {
  for (let slot = 1; slot <= 8; slot++) {
    const stagger = getCoopGlobalShotStaggerTicks(slot);
    assert.ok(stagger >= 18 && stagger <= 24, `Stagger fuera de [18,24]: ${stagger}`);
    const offset = getCoopSlotCooldownOffset(slot);
    assert.ok(offset >= 0 && offset <= 12);
  }

  assert.equal(COOP_INTERMISSION_TICKS, 300);
  assert.equal(COOP_REINFORCEMENT_COOLDOWN_TICKS, 75);
  assert.equal(COOP_WAVE_START_INVULN_TICKS, 90);
  assert.equal(COOP_MEDKITS_PER_SUPPLY_DROP, 2);

  // Curación +35% sin pasar de maxHealth
  assert.equal(computeCoopWaveHealHealth(50, 100), 85);
  assert.equal(computeCoopWaveHealHealth(90, 100), 100);
  assert.equal(computeCoopWaveHealHealth(40, 120), 82);

  // Buffs progresivos (+5% daño hasta +25%, +3% velocidad hasta +15%)
  const b1 = computeCoopProtagonistBuffs(1.0, 1.0, 1);
  assert.equal(b1.damageDealtModifier, 1.05);
  assert.equal(b1.speedModifier, 1.03);

  const b3 = computeCoopProtagonistBuffs(1.0, 1.0, 3);
  assert.equal(b3.damageDealtModifier, 1.15);
  assert.equal(b3.speedModifier, 1.09);

  const b8 = computeCoopProtagonistBuffs(1.0, 1.0, 8);
  assert.equal(b8.damageDealtModifier, 1.25);
  assert.equal(b8.speedModifier, 1.15);
});
