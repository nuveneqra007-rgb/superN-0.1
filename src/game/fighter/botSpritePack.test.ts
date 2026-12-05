import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BotFaction } from '../BotData';
import { frameMetaData, getFighterSheetConfig } from '../CharacterData';
import {
  BotAnimKind,
  getBotSpritePackSpec,
  getBotSpriteSlug,
} from './botSpritePack';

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

const ANIMS: BotAnimKind[] = ['walk', 'run', 'jump', 'roll', 'melee', 'sword'];

test('F8.0 Aislamiento bidireccional: protagonistas jamás usan BotSpritePack y bots jamás usan player/', () => {
  for (const hero of [BotFaction.Ninja, BotFaction.Gymrat, BotFaction.Santa]) {
    assert.equal(getBotSpriteSlug(hero), null, `Protagonista ${hero} no debe resolver slug de bot`);
    assert.equal(getBotSpritePackSpec(hero), null);
  }

  for (const faction of ALL_15_CANONICAL_BOTS) {
    const cfg = getFighterSheetConfig(faction);
    const urls = [
      cfg.idleUrl,
      cfg.walkSheetUrl,
      cfg.runSheetUrl,
      cfg.jumpSheetUrl,
      cfg.rollSheetUrl,
      cfg.meleeSheetUrl,
      cfg.swordSheetUrl,
    ].filter(Boolean) as string[];

    assert.ok(urls.length >= 7, `${faction} debe tener idle + 6 hojas propias`);
    for (const url of urls) {
      assert.ok(
        !url.includes('/player/') && !url.includes('ninja') && !url.includes('gymrat') && !url.includes('santaclo'),
        `Fuga de sprite protagonista detectada en ${faction}: ${url}`
      );
    }
  }
});

test('F8.0 Los 15 bots canónicos tienen sus 90 hojas PNG válidas y metadata absoluta en frameMeta.json', () => {
  const metaMap = frameMetaData as Record<
    string,
    {
      cols: number;
      rows: number;
      cellW: number;
      cellH: number;
      sheetW: number;
      sheetH: number;
      frameDurations?: number[];
      frames: Array<{ x: number; y: number; w: number; h: number; cellX: number; centerX: number }>;
    }
  >;

  let verifiedCount = 0;
  for (const faction of ALL_15_CANONICAL_BOTS) {
    const pack = getBotSpritePackSpec(faction);
    assert.ok(pack, `Falta BotSpritePack para ${faction}`);

    for (const anim of ANIMS) {
      const spec = pack[anim];
      const diskPath = path.resolve(process.cwd(), 'public', spec.url.replace(/^\//, ''));
      assert.ok(fs.existsSync(diskPath), `Falta PNG en disco: ${diskPath}`);

      const buf = fs.readFileSync(diskPath);
      assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `PNG inválido: ${diskPath}`);
      const pngW = buf.readUInt32BE(16);
      const pngH = buf.readUInt32BE(20);

      const meta = metaMap[spec.metaKey];
      assert.ok(meta, `Falta entrada en frameMeta.json: ${spec.metaKey}`);
      assert.equal(meta.sheetW, pngW, `sheetW no coincide en ${spec.metaKey}`);
      assert.equal(meta.sheetH, pngH, `sheetH no coincide en ${spec.metaKey}`);
      assert.equal(meta.frames.length, spec.totalFrames, `totalFrames no coincide en ${spec.metaKey}`);
      assert.ok(Array.isArray(meta.frameDurations) && meta.frameDurations.length === spec.totalFrames);

      for (const fr of meta.frames) {
        assert.ok(fr.x >= fr.cellX, `Coordenada x no es absoluta en ${spec.metaKey}`);
        assert.ok(fr.centerX >= fr.cellX, `centerX no es absoluto en ${spec.metaKey}`);
        assert.ok(fr.w > 0 && fr.h > 0, `Frame vacío en ${spec.metaKey}`);
      }
      verifiedCount++;
    }
  }

  assert.equal(verifiedCount, 90);
});
