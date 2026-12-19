import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  CAMPAIGN_COOP_BOSS_HP_MULT,
  CAMPAIGN_COOP_ENEMY_HP_MULT,
  CAMPAIGN_COOP_ENEMY_MIN_ID,
  CAMPAIGN_MAX_SIMULTANEOUS_BOTS,
  CAMPAIGN_STORAGE_KEY,
  CAMPAIGN_WORLDS,
  StorageLike,
  computeCampaignBossPower,
  computeCampaignEnemyPower,
  createDefaultCampaignProgress,
  filterCampaignEnemyBots,
  getCampaignBossMaxHealth,
  getCampaignEnemyMaxHealth,
  getCampaignWorldById,
  getCampaignWorldByIndex,
  isCampaignCompleted,
  isCampaignDefeated,
  isCampaignEnemyBotId,
  isWorldCompleted,
  isWorldUnlocked,
  loadCampaignProgress,
  recordCampaignDefeat,
  recordCampaignVictory,
  recordCampaignWorldClear,
  resetCampaignProgress,
} from './CampaignData';
import { BATTLE_WORLDS, getWorldConfig } from './WorldData';
import { BotFaction, CANONICAL_BOT_FACTIONS, getBotArchetype } from './BotData';
import { getWeapon } from './WeaponData';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

describe('CampaignData — 7 Mundos, Arquetipos y Escalado', () => {
  it('define exactamente 7 mundos válidos en formato 1v1 secuencial (CAMPAIGN_MAX_SIMULTANEOUS_BOTS === 1)', () => {
    assert.equal(CAMPAIGN_MAX_SIMULTANEOUS_BOTS, 1);
    assert.equal(CAMPAIGN_WORLDS.length, 7);

    const battleWorldIds = new Set(BATTLE_WORLDS.map((w) => w.id));
    const expectedOrder = ['classic', 'puerto', 'fundicion', 'cyberpunk', 'toxico', 'foso', 'azotea'];

    CAMPAIGN_WORLDS.forEach((world, idx) => {
      assert.equal(world.index, idx);
      assert.equal(world.worldNumber, idx + 1);
      assert.equal(world.worldId, expectedOrder[idx]);
      assert.ok(battleWorldIds.has(world.worldId), `worldId "${world.worldId}" debe existir en BATTLE_WORLDS`);
      assert.equal(getWorldConfig(world.worldId).id, world.worldId);
      assert.equal(world.intensity, idx + 1);
      assert.equal(
        world.maxSimultaneous,
        1,
        `maxSimultaneous en mundo ${world.worldNumber} debe ser exactamente 1 (Gauntlet 1v1)`
      );
    });
  });

  it('usa exclusivamente arquetipos BotFaction válidos y armas reales para enemigos y jefes', () => {
    const validFactions = new Set(Object.values(BotFaction));

    for (const world of CAMPAIGN_WORLDS) {
      assert.ok(world.stageEnemies.length >= 1, `Mundo ${world.worldNumber} debe tener enemigos`);

      for (const enemy of world.stageEnemies) {
        assert.ok(validFactions.has(enemy.faction), `Facción inválida en enemigo: ${enemy.faction}`);
        const arch = getBotArchetype(enemy.faction);
        assert.equal(arch.faction, enemy.faction);
        if (enemy.weapon) {
          assert.ok(getWeapon(enemy.weapon), `Arma inválida en enemigo: ${enemy.weapon}`);
        }
      }

      assert.ok(validFactions.has(world.boss.faction), `Facción inválida en jefe: ${world.boss.faction}`);
      const bossArch = getBotArchetype(world.boss.faction);
      assert.equal(bossArch.faction, world.boss.faction);
      assert.ok(world.boss.hpMultiplier >= 1.3, `Jefe ${world.boss.name} debe tener escala de vida >= 1.3x`);
      assert.ok(world.boss.name.trim().length > 0);
      if (world.boss.weapon) {
        assert.ok(getWeapon(world.boss.weapon), `Arma inválida en jefe: ${world.boss.weapon}`);
      }
    }
  });

  it('mantiene progresión ascendente de cantidad de bots (1→2→2→2→3→3→4) y jefe supremo Titán Blindado', () => {
    const counts = CAMPAIGN_WORLDS.map((w) => w.stageEnemies.length);
    assert.deepEqual(counts, [1, 2, 2, 2, 3, 3, 4]);

    for (let i = 1; i < counts.length; i++) {
      assert.ok(counts[i] >= counts[i - 1], 'La cantidad de bots nunca debe decrecer al avanzar de mundo');
    }

    const finalWorld = getCampaignWorldByIndex(6);
    assert.equal(finalWorld.worldId, 'azotea');
    assert.equal(finalWorld.boss.name, 'TITÁN BLINDADO');
    assert.equal(finalWorld.boss.faction, BotFaction.Boss_Tank);
    assert.equal(finalWorld.boss.hpMultiplier, 2.3);
    assert.equal(finalWorld.boss.difficulty, 'expert');
  });

  it('no repite ningún jefe final en los 7 mundos y su poder escala estrictamente de M1 a M7', () => {
    const uniqueBossFactions = new Set(CAMPAIGN_WORLDS.map((w) => w.boss.faction));
    assert.equal(uniqueBossFactions.size, 7, 'Debe haber exactamente 7 jefes distintos (0 repetidos)');

    const bossPowers = CAMPAIGN_WORLDS.map((w) => computeCampaignBossPower(w.boss));
    for (let i = 1; i < bossPowers.length; i++) {
      const prev = CAMPAIGN_WORLDS[i - 1];
      const curr = CAMPAIGN_WORLDS[i];
      assert.ok(
        bossPowers[i] > bossPowers[i - 1],
        `El jefe de Mundo ${curr.worldNumber} (${curr.boss.name}: ${bossPowers[i].toFixed(1)}) debe superar al de Mundo ${prev.worldNumber} (${prev.boss.name}: ${bossPowers[i - 1].toFixed(1)})`
      );
    }
  });

  it('ordena los subordinados de cada mundo de menor a mayor (<=) y siempre estrictamente por debajo del Jefe', () => {
    for (const world of CAMPAIGN_WORLDS) {
      const powers = world.stageEnemies.map((enemy) => computeCampaignEnemyPower(enemy));
      for (let i = 1; i < powers.length; i++) {
        assert.ok(
          powers[i] >= powers[i - 1],
          `Mundo ${world.worldNumber} (${world.name}): rival #${i + 1} (${powers[i].toFixed(1)}) debe ser >= rival #${i} (${powers[i - 1].toFixed(1)})`
        );
      }
      const bossPower = computeCampaignBossPower(world.boss);
      const strongestRegular = powers[powers.length - 1];
      assert.ok(
        bossPower > strongestRegular,
        `Mundo ${world.worldNumber} (${world.name}): el Jefe ${world.boss.name} (${bossPower.toFixed(1)}) debe superar al último rival normal (${strongestRegular.toFixed(1)})`
      );
    }
  });

  it('cubre los 15 arquetipos canónicos del juego con al menos 1 debut nuevo en cada uno de los 7 mundos', () => {
    const seen = new Set<BotFaction>();

    for (const world of CAMPAIGN_WORLDS) {
      const worldFactions = [
        ...world.stageEnemies.map((e) => e.faction),
        world.boss.faction,
      ];
      const debuts = new Set<BotFaction>();
      for (const faction of worldFactions) {
        if (!seen.has(faction)) {
          debuts.add(faction);
          seen.add(faction);
        }
      }
      assert.ok(
        debuts.size >= 1,
        `Mundo ${world.worldNumber} (${world.name}) debe estrenar al menos 1 arquetipo nuevo`
      );
    }

    assert.equal(CANONICAL_BOT_FACTIONS.length, 15);
    for (const canonical of CANONICAL_BOT_FACTIONS) {
      assert.ok(seen.has(canonical), `Falta el arquetipo canónico "${canonical}" en la campaña de 7 mundos`);
    }
    assert.equal(seen.size, CANONICAL_BOT_FACTIONS.length);
  });

  it('permite consultar mundos por índice (con clamping seguro) y por ID', () => {
    assert.equal(getCampaignWorldByIndex(-3).worldId, 'classic');
    assert.equal(getCampaignWorldByIndex(99).worldId, 'azotea');
    assert.equal(getCampaignWorldById('fundicion')?.boss.name, 'PISTOLERO DE LA FORJA');
    assert.equal(getCampaignWorldById('inexistente'), undefined);
  });
});

describe('CampaignData — Persistencia y Desbloqueo en localStorage', () => {
  it('inicia con solo el Mundo 1 desbloqueado y 0 mundos completados', () => {
    const storage = createMemoryStorage();
    const progress = loadCampaignProgress(storage);

    assert.deepEqual(progress, createDefaultCampaignProgress());
    assert.equal(isWorldUnlocked(progress, 0), true);
    assert.equal(isWorldUnlocked(progress, 1), false);
    assert.equal(isCampaignCompleted(progress), false);
  });

  it('desbloquea el siguiente mundo al superar un mundo y acumula mejor puntuación y racha', () => {
    const storage = createMemoryStorage();

    const p1 = recordCampaignWorldClear(0, 750, storage);
    assert.equal(p1.unlockedWorldIndex, 1);
    assert.equal(isWorldCompleted(p1, 'classic'), true);
    assert.equal(isWorldUnlocked(p1, 1), true);
    assert.equal(isWorldUnlocked(p1, 2), false);
    assert.equal(p1.currentStreak, 1);
    assert.equal(p1.bestStreak, 1);
    assert.equal(p1.worldBestScores.classic, 750);

    const p2 = recordCampaignWorldClear(1, 1200, storage);
    assert.equal(p2.unlockedWorldIndex, 2);
    assert.equal(p2.currentStreak, 2);
    assert.equal(p2.bestStreak, 2);
    assert.equal(p2.bestScore, 1950);

    // Persiste realmente en storage y se recarga igual
    const reloaded = loadCampaignProgress(storage);
    assert.deepEqual(reloaded, p2);
    assert.ok(storage.getItem(CAMPAIGN_STORAGE_KEY));

    // Una derrota reinicia currentStreak pero preserva bestStreak y mundos desbloqueados
    const afterDefeat = recordCampaignDefeat(storage);
    assert.equal(afterDefeat.currentStreak, 0);
    assert.equal(afterDefeat.bestStreak, 2);
    assert.equal(afterDefeat.unlockedWorldIndex, 2);
  });

  it('marca la campaña como completada tras superar los 7 mundos y permite reiniciar progreso', () => {
    const storage = createMemoryStorage();
    let progress = loadCampaignProgress(storage);

    for (let i = 0; i < CAMPAIGN_WORLDS.length; i++) {
      progress = recordCampaignWorldClear(i, 1000 + i * 250, storage);
    }

    assert.equal(progress.unlockedWorldIndex, 6);
    assert.equal(progress.completedWorldIds.length, 7);
    assert.equal(isCampaignCompleted(progress), true);

    const reset = resetCampaignProgress(storage);
    assert.equal(reset.unlockedWorldIndex, 0);
    assert.equal(reset.completedWorldIds.length, 0);
    assert.equal(isCampaignCompleted(reset), false);
  });

  it('tolera JSON corrupto en localStorage sin lanzar excepciones', () => {
    const storage = createMemoryStorage();
    storage.setItem(CAMPAIGN_STORAGE_KEY, '{corrupto!!!');
    const loaded = loadCampaignProgress(storage);
    assert.deepEqual(loaded, createDefaultCampaignProgress());
  });
});

describe('CampaignData — Modo Extremo Cooperativo (2P)', () => {
  it('escala vida de rivales de escalera en 1.35x y jefes en 1.55x en campaignCoop sin alterar solo', () => {
    assert.equal(CAMPAIGN_COOP_ENEMY_HP_MULT, 1.35);
    assert.equal(CAMPAIGN_COOP_BOSS_HP_MULT, 1.55);

    // Mundo 1 rival 1: Thug base 80 HP * 1.0 -> 80 solo, 108 coop
    assert.equal(getCampaignEnemyMaxHealth(80, 1.0, false), 80);
    assert.equal(getCampaignEnemyMaxHealth(80, 1.0, true), 108);

    // Mundo 1 jefe: 100 HP * 1.35 -> 135 solo, 209 coop (round(100 * 1.35 * 1.55) = 209)
    assert.equal(getCampaignBossMaxHealth(100, 1.35, false), 135);
    assert.equal(getCampaignBossMaxHealth(100, 1.35, true), 209);

    // Mundo 7 jefe: Titán Blindado base 200 HP * 2.3 -> 460 solo, 713 coop
    assert.equal(getCampaignBossMaxHealth(200, 2.3, false), 460);
    assert.equal(getCampaignBossMaxHealth(200, 2.3, true), 713);
  });

  it('filtra enemigos estrictamente con id >= 3 en campaignCoop para no contar a J2 (id === 2)', () => {
    assert.equal(CAMPAIGN_COOP_ENEMY_MIN_ID, 3);
    assert.equal(isCampaignEnemyBotId(2, true), false);
    assert.equal(isCampaignEnemyBotId(3, true), true);
    assert.equal(isCampaignEnemyBotId(10, true), true);
    assert.equal(isCampaignEnemyBotId(2, false), true);

    const mixedBots = [
      { id: 2, label: 'P2' },
      { id: 3, label: 'Enemy1' },
      { id: 10, label: 'Boss' },
    ];
    assert.deepEqual(
      filterCampaignEnemyBots(mixedBots, true).map((b) => b.id),
      [3, 10]
    );
    assert.deepEqual(
      filterCampaignEnemyBots(mixedBots, false).map((b) => b.id),
      [2, 3, 10]
    );
  });

  it('declara derrota en campaignCoop únicamente cuando caen ambos jugadores (J1 y J2)', () => {
    assert.equal(isCampaignDefeated(true, true, true), false);
    assert.equal(isCampaignDefeated(false, true, true), false);
    assert.equal(isCampaignDefeated(true, false, true), false);
    assert.equal(isCampaignDefeated(false, false, true), true);

    // En modo solo basta con que caiga J1
    assert.equal(isCampaignDefeated(false, true, false), true);
    assert.equal(isCampaignDefeated(true, false, false), false);
  });

  it('guarda progreso y desbloquea el siguiente mundo con recordCampaignVictory', () => {
    const storage = createMemoryStorage();
    const afterWin = recordCampaignVictory(0, 950, storage);
    assert.equal(afterWin.unlockedWorldIndex, 1);
    assert.equal(isWorldCompleted(afterWin, 'classic'), true);
    assert.equal(afterWin.worldBestScores.classic, 950);
  });
});
