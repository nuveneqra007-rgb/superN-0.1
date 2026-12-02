import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BotFaction } from './BotData';
import { WeaponType } from './WeaponData';
import {
  NINJA_BATON_CELL_W,
  NINJA_BATON_FRAME_DURATIONS,
  NINJA_BATON_HIT_FRAME,
  NINJA_BATON_SHEET_ID,
  NINJA_BATON_TOTAL_FRAMES,
  NINJA_KNIFE_CELL_W,
  NINJA_KNIFE_FRAME_DURATIONS,
  NINJA_KNIFE_HIT_FRAME,
  NINJA_KNIFE_SHEET_ID,
  NINJA_KNIFE_TOTAL_FRAMES,
  NINJA_MACHETE_CELL_W,
  NINJA_MACHETE_FRAME_DURATIONS,
  NINJA_MACHETE_HIT_FRAME,
  NINJA_MACHETE_SHEET_ID,
  NINJA_MACHETE_TOTAL_FRAMES,
  NINJA_SHOCKBATON_BASE_CELL_H,
  NINJA_SHOCKBATON_CELL_H,
  NINJA_SHOCKBATON_CELL_W,
  NINJA_SHOCKBATON_FRAME_DURATIONS,
  NINJA_SHOCKBATON_HIT_FRAME,
  NINJA_SHOCKBATON_SHEET_ID,
  NINJA_SHOCKBATON_TOTAL_FRAMES,
  NINJA_WHIP_BASE_CELL_H,
  NINJA_WHIP_CELL_H,
  NINJA_WHIP_CELL_W,
  NINJA_WHIP_FRAME_DURATIONS,
  NINJA_WHIP_HIT_FRAME,
  NINJA_WHIP_SHEET_ID,
  NINJA_WHIP_TOTAL_FRAMES,
  NINJA_CUESTICK_CELL_W,
  NINJA_CUESTICK_FRAME_DURATIONS,
  NINJA_CUESTICK_HIT_FRAME,
  NINJA_CUESTICK_SHEET_ID,
  NINJA_CUESTICK_TOTAL_FRAMES,
  NINJA_UNARMED_BASE_CELL_H,
  NINJA_UNARMED_CELL_H,
  NINJA_UNARMED_CELL_W,
  NINJA_UNARMED_FRAME_DURATIONS,
  NINJA_UNARMED_HIT_FRAMES,
  NINJA_UNARMED_SHEET_ID,
  NINJA_UNARMED_TOTAL_FRAMES,
  NINJA_AXE_BASE_CELL_H,
  NINJA_AXE_CELL_H,
  NINJA_AXE_CELL_W,
  NINJA_AXE_FRAME_DURATIONS,
  NINJA_AXE_HIT_FRAME,
  NINJA_AXE_SHEET_ID,
  NINJA_AXE_TOTAL_FRAMES,
  NINJA_BAT_BASE_CELL_H,
  NINJA_BAT_CELL_H,
  NINJA_BAT_CELL_W,
  NINJA_BAT_FRAME_DURATIONS,
  NINJA_BAT_HIT_FRAME,
  NINJA_BAT_SHEET_ID,
  NINJA_BAT_TOTAL_FRAMES,
  NINJA_LEADPIPE_BASE_CELL_H,
  NINJA_LEADPIPE_CELL_H,
  NINJA_LEADPIPE_CELL_W,
  NINJA_LEADPIPE_FRAME_DURATIONS,
  NINJA_LEADPIPE_HIT_FRAME,
  NINJA_LEADPIPE_SHEET_ID,
  NINJA_LEADPIPE_TOTAL_FRAMES,
  NINJA_HAMMER_BASE_CELL_H,
  NINJA_HAMMER_CELL_H,
  NINJA_HAMMER_CELL_W,
  NINJA_HAMMER_FRAME_DURATIONS,
  NINJA_HAMMER_HIT_FRAME,
  NINJA_HAMMER_SHEET_ID,
  NINJA_HAMMER_TOTAL_FRAMES,
  computeNinjaAxeCleaveVelocity,
  computeNinjaBatSwingVelocity,
  computeNinjaBatonLeapVelocity,
  computeNinjaCueStickThrustVelocity,
  computeNinjaHammerSlamVelocity,
  computeNinjaKnifeStepVelocity,
  computeNinjaLeadPipeSlamVelocity,
  computeNinjaMacheteLungeVelocity,
  computeNinjaShockBatonLeapVelocity,
  computeNinjaUnarmedDashVelocity,
  computeNinjaWhipSnapVelocity,
  getNinjaAxeCombatProfile,
  getNinjaBatCombatProfile,
  getNinjaBatonCombatProfile,
  getNinjaCueStickCombatProfile,
  getNinjaHammerCombatProfile,
  getNinjaKnifeCombatProfile,
  getNinjaLeadPipeCombatProfile,
  getNinjaMacheteCombatProfile,
  getNinjaShockBatonCombatProfile,
  getNinjaUnarmedHitProfile,
  getNinjaWhipCombatProfile,
  resolveNinjaOneHandAnimSpec,
  resolveNinjaTwoHandAnimSpec,
  resolveNinjaUnarmedAnimSpec,
} from './NinjaMacheteAnim';

test('Ninja con Machete resuelve el set exclusivo ninja_machete_attack de 3 frames con impacto en frame 1', () => {
  const spec = resolveNinjaOneHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Machete,
    faction: BotFaction.Ninja,
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
  });

  assert.equal(spec.isUniqueMachete, true);
  assert.equal(spec.isUniqueKnife, false);
  assert.equal(spec.isUniqueBaton, false);
  assert.equal(spec.isUniqueKatana, false);
  assert.equal(spec.metaKey, NINJA_MACHETE_SHEET_ID);
  assert.equal(spec.totalFrames, NINJA_MACHETE_TOTAL_FRAMES);
  assert.equal(spec.cols, 3);
  assert.equal(spec.rows, 1);
  assert.equal(spec.hitFrame, NINJA_MACHETE_HIT_FRAME);
  assert.equal(spec.skipProceduralOverlay, true);
  assert.equal(spec.emberTrailEnabled, true);
  assert.ok(Math.abs(spec.drawWidthRatio - NINJA_MACHETE_CELL_W / 210) < 0.0001);
});

test('Ninja con Knife resuelve el set exclusivo ninja_knife_attack de 3 frames ultrarrápidos con impacto en frame 1', () => {
  const spec = resolveNinjaOneHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Knife,
    faction: BotFaction.Ninja,
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
  });

  assert.equal(spec.isUniqueKnife, true);
  assert.equal(spec.isUniqueMachete, false);
  assert.equal(spec.isUniqueBaton, false);
  assert.equal(spec.isUniqueKatana, false);
  assert.equal(spec.metaKey, NINJA_KNIFE_SHEET_ID);
  assert.equal(spec.totalFrames, NINJA_KNIFE_TOTAL_FRAMES);
  assert.equal(spec.cols, 3);
  assert.equal(spec.rows, 1);
  assert.equal(spec.hitFrame, NINJA_KNIFE_HIT_FRAME);
  assert.equal(spec.skipProceduralOverlay, true);
  assert.equal(spec.emberTrailEnabled, true);
  assert.ok(Math.abs(spec.drawWidthRatio - NINJA_KNIFE_CELL_W / 210) < 0.0001);
});

test('Ninja con Baton resuelve el set exclusivo ninja_baton_attack de 4 frames con impacto en frame 2', () => {
  const spec = resolveNinjaOneHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Baton,
    faction: BotFaction.Ninja,
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
  });

  assert.equal(spec.isUniqueBaton, true);
  assert.equal(spec.isUniqueMachete, false);
  assert.equal(spec.isUniqueKnife, false);
  assert.equal(spec.isUniqueShockBaton, false);
  assert.equal(spec.isUniqueKatana, false);
  assert.equal(spec.metaKey, NINJA_BATON_SHEET_ID);
  assert.equal(spec.totalFrames, NINJA_BATON_TOTAL_FRAMES);
  assert.equal(spec.cols, 4);
  assert.equal(spec.rows, 1);
  assert.equal(spec.hitFrame, NINJA_BATON_HIT_FRAME);
  assert.equal(spec.skipProceduralOverlay, true);
  assert.equal(spec.emberTrailEnabled, true);
  assert.ok(Math.abs(spec.drawWidthRatio - NINJA_BATON_CELL_W / 210) < 0.0001);
});

test('Ninja con ShockBaton resuelve el set exclusivo ninja_shockbaton_attack de 3 frames con impacto en frame 1', () => {
  const spec = resolveNinjaOneHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.ShockBaton,
    faction: BotFaction.Ninja,
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
    hasShockBatonSheetLoaded: true,
  });

  assert.equal(spec.isUniqueShockBaton, true);
  assert.equal(spec.isUniqueMachete, false);
  assert.equal(spec.isUniqueKnife, false);
  assert.equal(spec.isUniqueBaton, false);
  assert.equal(spec.isUniqueWhip, false);
  assert.equal(spec.isUniqueKatana, false);
  assert.equal(spec.metaKey, NINJA_SHOCKBATON_SHEET_ID);
  assert.equal(spec.totalFrames, NINJA_SHOCKBATON_TOTAL_FRAMES);
  assert.equal(spec.cols, 3);
  assert.equal(spec.rows, 1);
  assert.equal(spec.hitFrame, NINJA_SHOCKBATON_HIT_FRAME);
  assert.equal(spec.skipProceduralOverlay, true);
  assert.equal(spec.emberTrailEnabled, true);
  const expectedRatio =
    (NINJA_SHOCKBATON_CELL_W / 210) *
    (NINJA_SHOCKBATON_BASE_CELL_H / NINJA_SHOCKBATON_CELL_H);
  assert.ok(Math.abs(spec.drawWidthRatio - expectedRatio) < 0.0001);
});

test('Ninja con Whip resuelve el set exclusivo ninja_whip_attack de 3 frames con impacto en frame 1', () => {
  const spec = resolveNinjaOneHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Whip,
    faction: BotFaction.Ninja,
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
    hasShockBatonSheetLoaded: true,
    hasWhipSheetLoaded: true,
  });

  assert.equal(spec.isUniqueWhip, true);
  assert.equal(spec.isUniqueShockBaton, false);
  assert.equal(spec.isUniqueMachete, false);
  assert.equal(spec.isUniqueKnife, false);
  assert.equal(spec.isUniqueBaton, false);
  assert.equal(spec.isUniqueKatana, false);
  assert.equal(spec.metaKey, NINJA_WHIP_SHEET_ID);
  assert.equal(spec.totalFrames, NINJA_WHIP_TOTAL_FRAMES);
  assert.equal(spec.cols, 3);
  assert.equal(spec.rows, 1);
  assert.equal(spec.hitFrame, NINJA_WHIP_HIT_FRAME);
  assert.equal(spec.skipProceduralOverlay, true);
  assert.equal(spec.emberTrailEnabled, true);
  const expectedRatio =
    (NINJA_WHIP_CELL_W / 210) *
    (NINJA_WHIP_BASE_CELL_H / NINJA_WHIP_CELL_H);
  assert.ok(Math.abs(spec.drawWidthRatio - expectedRatio) < 0.0001);
});

test('Ninja con CueStick resuelve el set exclusivo ninja_cuestick_attack de 3 frames con impacto en frame 1', () => {
  const spec = resolveNinjaOneHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.CueStick,
    faction: BotFaction.Ninja,
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
    hasShockBatonSheetLoaded: true,
    hasWhipSheetLoaded: true,
    hasCueStickSheetLoaded: true,
  });

  assert.equal(spec.isUniqueCueStick, true);
  assert.equal(spec.isUniqueWhip, false);
  assert.equal(spec.isUniqueShockBaton, false);
  assert.equal(spec.isUniqueMachete, false);
  assert.equal(spec.isUniqueKnife, false);
  assert.equal(spec.isUniqueBaton, false);
  assert.equal(spec.isUniqueKatana, false);
  assert.equal(spec.metaKey, NINJA_CUESTICK_SHEET_ID);
  assert.equal(spec.totalFrames, NINJA_CUESTICK_TOTAL_FRAMES);
  assert.equal(spec.cols, 3);
  assert.equal(spec.rows, 1);
  assert.equal(spec.hitFrame, NINJA_CUESTICK_HIT_FRAME);
  assert.equal(spec.skipProceduralOverlay, true);
  assert.equal(spec.emberTrailEnabled, true);
  assert.ok(Math.abs(spec.drawWidthRatio - NINJA_CUESTICK_CELL_W / 210) < 0.0001);
});

test('Gymrat, Santa Claus y otros bots NO usan los sets exclusivos del Ninja (Machete, Knife, Baton, ShockBaton, Whip o CueStick)', () => {
  const gymratMachete = resolveNinjaOneHandAnimSpec({
    charPrefix: 'gymrat_',
    equippedWeapon: WeaponType.Machete,
    faction: BotFaction.Gymrat,
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
    hasShockBatonSheetLoaded: true,
  });
  assert.equal(gymratMachete.isUniqueMachete, false);
  assert.equal(gymratMachete.metaKey, 'gymrat_one_hand_attack');
  assert.equal(gymratMachete.skipProceduralOverlay, false);

  const gymratKnife = resolveNinjaOneHandAnimSpec({
    charPrefix: 'gymrat_',
    equippedWeapon: WeaponType.Knife,
    faction: BotFaction.Gymrat,
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
    hasShockBatonSheetLoaded: true,
  });
  assert.equal(gymratKnife.isUniqueKnife, false);
  assert.equal(gymratKnife.metaKey, 'gymrat_one_hand_attack');

  const gymratBaton = resolveNinjaOneHandAnimSpec({
    charPrefix: 'gymrat_',
    equippedWeapon: WeaponType.Baton,
    faction: BotFaction.Gymrat,
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
    hasShockBatonSheetLoaded: true,
  });
  assert.equal(gymratBaton.isUniqueBaton, false);
  assert.equal(gymratBaton.metaKey, 'gymrat_one_hand_attack');

  const gymratShock = resolveNinjaOneHandAnimSpec({
    charPrefix: 'gymrat_',
    equippedWeapon: WeaponType.ShockBaton,
    faction: BotFaction.Gymrat,
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
    hasShockBatonSheetLoaded: true,
  });
  assert.equal(gymratShock.isUniqueShockBaton, false);
  assert.equal(gymratShock.metaKey, 'gymrat_one_hand_attack');

  const santaKnife = resolveNinjaOneHandAnimSpec({
    charPrefix: 'santaclo_',
    equippedWeapon: WeaponType.Knife,
    faction: BotFaction.Santa,
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
    hasShockBatonSheetLoaded: true,
  });
  assert.equal(santaKnife.isUniqueKnife, false);
  assert.equal(santaKnife.metaKey, 'santaclo_one_hand_attack');

  const santaBaton = resolveNinjaOneHandAnimSpec({
    charPrefix: 'santaclo_',
    equippedWeapon: WeaponType.Baton,
    faction: BotFaction.Santa,
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
    hasShockBatonSheetLoaded: true,
  });
  assert.equal(santaBaton.isUniqueBaton, false);
  assert.equal(santaBaton.metaKey, 'santaclo_one_hand_attack');

  const santaShock = resolveNinjaOneHandAnimSpec({
    charPrefix: 'santaclo_',
    equippedWeapon: WeaponType.ShockBaton,
    faction: BotFaction.Santa,
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
    hasShockBatonSheetLoaded: true,
  });
  assert.equal(santaShock.isUniqueShockBaton, false);
  assert.equal(santaShock.metaKey, 'santaclo_one_hand_attack');

  const thugBaton = resolveNinjaOneHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Baton,
    faction: BotFaction.Thug,
    fighterName: 'MATÓN',
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
    hasShockBatonSheetLoaded: true,
  });
  assert.equal(thugBaton.isUniqueBaton, false);

  const thugShock = resolveNinjaOneHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.ShockBaton,
    faction: BotFaction.Thug,
    fighterName: 'MATÓN',
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
    hasShockBatonSheetLoaded: true,
  });
  assert.equal(thugShock.isUniqueShockBaton, false);

  const gymratCue = resolveNinjaOneHandAnimSpec({
    charPrefix: 'gymrat_',
    equippedWeapon: WeaponType.CueStick,
    faction: BotFaction.Gymrat,
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
    hasShockBatonSheetLoaded: true,
    hasWhipSheetLoaded: true,
    hasCueStickSheetLoaded: true,
  });
  assert.equal(gymratCue.isUniqueCueStick, false);
  assert.equal(gymratCue.metaKey, 'gymrat_one_hand_attack');

  const santaWhipAndCue = resolveNinjaOneHandAnimSpec({
    charPrefix: 'santaclo_',
    equippedWeapon: WeaponType.CueStick,
    faction: BotFaction.Santa,
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
    hasShockBatonSheetLoaded: true,
    hasWhipSheetLoaded: true,
    hasCueStickSheetLoaded: true,
  });
  assert.equal(santaWhipAndCue.isUniqueCueStick, false);
  assert.equal(santaWhipAndCue.metaKey, 'santaclo_one_hand_attack');

  const thugCue = resolveNinjaOneHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.CueStick,
    faction: BotFaction.Thug,
    fighterName: 'MATÓN',
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
    hasShockBatonSheetLoaded: true,
    hasWhipSheetLoaded: true,
    hasCueStickSheetLoaded: true,
  });
  assert.equal(thugCue.isUniqueCueStick, false);
});

test('Ninja con Katana conserva su animacion exclusiva ninja_katana_attack de 5 frames', () => {
  const katanaSpec = resolveNinjaOneHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Katana,
    faction: BotFaction.Ninja,
    hasKatanaSheetLoaded: true,
    hasMacheteSheetLoaded: true,
    hasKnifeSheetLoaded: true,
    hasBatonSheetLoaded: true,
    defaultHitFrame: 2,
  });
  assert.equal(katanaSpec.isUniqueKatana, true);
  assert.equal(katanaSpec.isUniqueMachete, false);
  assert.equal(katanaSpec.isUniqueKnife, false);
  assert.equal(katanaSpec.isUniqueBaton, false);
  assert.equal(katanaSpec.metaKey, 'ninja_katana_attack');
  assert.equal(katanaSpec.totalFrames, 5);
  assert.equal(katanaSpec.hitFrame, 2);
});

test('Impulsos hacia adelante de Machete, Knife y Baton solo ocurren en sus frames de arremetida', () => {
  assert.equal(computeNinjaMacheteLungeVelocity(0, true), 0);
  assert.ok(computeNinjaMacheteLungeVelocity(1, true) > 150);
  assert.ok(computeNinjaMacheteLungeVelocity(1, false) < -150);
  assert.equal(computeNinjaMacheteLungeVelocity(2, true), 0);

  assert.equal(computeNinjaKnifeStepVelocity(0, true), 0);
  assert.ok(computeNinjaKnifeStepVelocity(1, true) > 120);
  assert.ok(computeNinjaKnifeStepVelocity(1, false) < -120);
  assert.equal(computeNinjaKnifeStepVelocity(2, true), 0);

  assert.equal(computeNinjaBatonLeapVelocity(0, true), 0);
  assert.ok(computeNinjaBatonLeapVelocity(1, true) > 100);
  assert.ok(computeNinjaBatonLeapVelocity(2, true) > 130);
  assert.ok(computeNinjaBatonLeapVelocity(2, false) < -130);
  assert.equal(computeNinjaBatonLeapVelocity(3, true), 0);

  assert.equal(computeNinjaShockBatonLeapVelocity(0, true), 0);
  assert.ok(computeNinjaShockBatonLeapVelocity(1, true) > 180);
  assert.ok(computeNinjaShockBatonLeapVelocity(1, false) < -180);
  assert.equal(computeNinjaShockBatonLeapVelocity(2, true), 0);

  assert.equal(computeNinjaWhipSnapVelocity(0, true), 0);
  assert.ok(computeNinjaWhipSnapVelocity(1, true) > 160);
  assert.ok(computeNinjaWhipSnapVelocity(1, false) < -160);
  assert.equal(computeNinjaWhipSnapVelocity(2, true), 0);

  assert.equal(computeNinjaCueStickThrustVelocity(0, true), 0);
  assert.ok(computeNinjaCueStickThrustVelocity(1, true) > 180);
  assert.ok(computeNinjaCueStickThrustVelocity(1, false) < -180);
  assert.equal(computeNinjaCueStickThrustVelocity(2, true), 0);
});

test('Perfiles de combate y duraciones de los sets exclusivos del Ninja coinciden con frameMeta.json', () => {
  const macheteProfile = getNinjaMacheteCombatProfile(18);
  assert.ok(macheteProfile.reachX >= 75);
  assert.ok(macheteProfile.baseDamage >= 20);
  assert.equal(macheteProfile.sparkColor, '#fb923c');

  const knifeProfile = getNinjaKnifeCombatProfile(8);
  assert.ok(knifeProfile.reachX >= 58);
  assert.ok(knifeProfile.baseDamage >= 10);
  assert.equal(knifeProfile.prefix, '¡ESTOCADA SOMBRÍA! ');

  const batonProfile = getNinjaBatonCombatProfile(12);
  assert.ok(batonProfile.reachX >= 68);
  assert.ok(batonProfile.baseDamage >= 14);
  assert.equal(batonProfile.prefix, '¡PORRAZO SOMBRÍO! ');
  assert.equal(batonProfile.sparkColor, '#fb923c');

  const shockProfile = getNinjaShockBatonCombatProfile(14);
  assert.ok(shockProfile.reachX >= 84);
  assert.ok(shockProfile.baseDamage >= 20);
  assert.equal(shockProfile.prefix, '¡RELÁMPAGO SHINOBI! ');
  assert.equal(shockProfile.sparkColor, '#38bdf8');

  const whipProfile = getNinjaWhipCombatProfile(15);
  assert.ok(whipProfile.reachX >= 120);
  assert.ok(whipProfile.baseDamage >= 20);
  assert.equal(whipProfile.guardBreak, true);
  assert.equal(whipProfile.prefix, '¡LATIGAZO SHINOBI! ');
  assert.equal(whipProfile.sparkColor, '#fb923c');

  const cueProfile = getNinjaCueStickCombatProfile(14);
  assert.ok(cueProfile.reachX >= 100);
  assert.ok(cueProfile.baseDamage >= 18);
  assert.equal(cueProfile.armorPierceRatio, 0.25);
  assert.equal(cueProfile.prefix, '¡ESTOQUE SHINOBI! ');
  assert.equal(cueProfile.sparkColor, '#fb923c');

  const metaPath = path.resolve(process.cwd(), 'src/data/frameMeta.json');
  const frameMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Record<
    string,
    { totalFrames: number; hitFrame: number; frameDurations: number[]; width: number; height: number }
  >;
  const macheteEntry = frameMeta[NINJA_MACHETE_SHEET_ID];
  assert.ok(macheteEntry);
  assert.equal(macheteEntry.totalFrames, 3);
  assert.equal(macheteEntry.hitFrame, 1);
  assert.deepEqual(macheteEntry.frameDurations, [...NINJA_MACHETE_FRAME_DURATIONS]);
  assert.equal(macheteEntry.width, 1620);
  assert.equal(macheteEntry.height, 290);

  const knifeEntry = frameMeta[NINJA_KNIFE_SHEET_ID];
  assert.ok(knifeEntry);
  assert.equal(knifeEntry.totalFrames, 3);
  assert.equal(knifeEntry.hitFrame, 1);
  assert.deepEqual(knifeEntry.frameDurations, [...NINJA_KNIFE_FRAME_DURATIONS]);
  assert.equal(knifeEntry.width, 1260);
  assert.equal(knifeEntry.height, 290);

  const batonEntry = frameMeta[NINJA_BATON_SHEET_ID];
  assert.ok(batonEntry);
  assert.equal(batonEntry.totalFrames, 4);
  assert.equal(batonEntry.hitFrame, 2);
  assert.deepEqual(batonEntry.frameDurations, [...NINJA_BATON_FRAME_DURATIONS]);
  assert.equal(batonEntry.width, 1680);
  assert.equal(batonEntry.height, 290);

  const shockEntry = frameMeta[NINJA_SHOCKBATON_SHEET_ID];
  assert.ok(shockEntry);
  assert.equal(shockEntry.totalFrames, 3);
  assert.equal(shockEntry.hitFrame, 1);
  assert.deepEqual(shockEntry.frameDurations, [...NINJA_SHOCKBATON_FRAME_DURATIONS]);
  assert.equal(shockEntry.width, 1500);
  assert.equal(shockEntry.height, 340);

  const whipEntry = frameMeta[NINJA_WHIP_SHEET_ID];
  assert.ok(whipEntry);
  assert.equal(whipEntry.totalFrames, 3);
  assert.equal(whipEntry.hitFrame, 1);
  assert.deepEqual(whipEntry.frameDurations, [...NINJA_WHIP_FRAME_DURATIONS]);
  assert.equal(whipEntry.width, 1680);
  assert.equal(whipEntry.height, 340);

  const cueEntry = frameMeta[NINJA_CUESTICK_SHEET_ID];
  assert.ok(cueEntry);
  assert.equal(cueEntry.totalFrames, 3);
  assert.equal(cueEntry.hitFrame, 1);
  assert.deepEqual(cueEntry.frameDurations, [...NINJA_CUESTICK_FRAME_DURATIONS]);
  assert.equal(cueEntry.width, 1620);
  assert.equal(cueEntry.height, 290);

  const unarmedEntry = frameMeta[NINJA_UNARMED_SHEET_ID];
  assert.ok(unarmedEntry);
  assert.equal(unarmedEntry.totalFrames, 5);
  assert.deepEqual(unarmedEntry.frameDurations, [...NINJA_UNARMED_FRAME_DURATIONS]);
  assert.equal(unarmedEntry.width, 2400);
  assert.equal(unarmedEntry.height, 340);
});

test('Ninja desarmado resuelve ninja_unarmed_attack (5 frames, doble impacto aéreo) y no afecta a Gymrat, Santa ni bots Thug', () => {
  const ninjaUnarmed = resolveNinjaUnarmedAnimSpec({
    charPrefix: 'ninja_',
    faction: BotFaction.Ninja,
    hasUnarmedSheetLoaded: true,
  });
  assert.equal(ninjaUnarmed.isUniqueUnarmed, true);
  assert.equal(ninjaUnarmed.metaKey, NINJA_UNARMED_SHEET_ID);
  assert.equal(ninjaUnarmed.totalFrames, NINJA_UNARMED_TOTAL_FRAMES);
  assert.deepEqual([...ninjaUnarmed.hitFrames], [...NINJA_UNARMED_HIT_FRAMES]);
  assert.equal(ninjaUnarmed.skipProceduralOverlay, true);
  const expectedRatio =
    (NINJA_UNARMED_CELL_W / 210) * (NINJA_UNARMED_BASE_CELL_H / NINJA_UNARMED_CELL_H);
  assert.ok(Math.abs(ninjaUnarmed.drawWidthRatio - expectedRatio) < 0.0001);

  const gymratUnarmed = resolveNinjaUnarmedAnimSpec({
    charPrefix: 'gymrat_',
    faction: BotFaction.Gymrat,
    hasUnarmedSheetLoaded: true,
  });
  assert.equal(gymratUnarmed.isUniqueUnarmed, false);
  assert.equal(gymratUnarmed.metaKey, 'gymrat_melee');

  const santaUnarmed = resolveNinjaUnarmedAnimSpec({
    charPrefix: 'santaclo_',
    faction: BotFaction.Santa,
    hasUnarmedSheetLoaded: true,
  });
  assert.equal(santaUnarmed.isUniqueUnarmed, false);
  assert.equal(santaUnarmed.metaKey, 'santaclo_melee');

  const thugUnarmed = resolveNinjaUnarmedAnimSpec({
    charPrefix: 'ninja_',
    faction: BotFaction.Thug,
    fighterName: 'MATÓN',
    hasUnarmedSheetLoaded: true,
  });
  assert.equal(thugUnarmed.isUniqueUnarmed, false);
  assert.equal(thugUnarmed.metaKey, 'ninja_melee');

  assert.equal(computeNinjaUnarmedDashVelocity(0, true), 0);
  assert.ok(computeNinjaUnarmedDashVelocity(1, true) > 180);
  assert.ok(computeNinjaUnarmedDashVelocity(2, true) > computeNinjaUnarmedDashVelocity(1, true));
  assert.ok(computeNinjaUnarmedDashVelocity(2, false) < -200);
  assert.ok(computeNinjaUnarmedDashVelocity(3, true) > 0);
  assert.equal(computeNinjaUnarmedDashVelocity(4, true), 0);

  const kickProfile = getNinjaUnarmedHitProfile(1);
  assert.equal(kickProfile.guardBreak, true);
  assert.equal(kickProfile.causedKnockdown, false);
  assert.equal(kickProfile.prefix, '¡PATADA VOLADORA SHINOBI! ');

  const fistProfile = getNinjaUnarmedHitProfile(2);
  assert.equal(fistProfile.causedKnockdown, true);
  assert.ok(fistProfile.baseDamage > kickProfile.baseDamage);
  assert.equal(fistProfile.prefix, '¡PUÑO RELÁMPAGO SHINOBI! ');
});

test('Ninja con Axe resuelve ninja_axe_attack (3 frames, hachazo ígneo) sin alterar Gymrat, Santa, bots ni otras armas de 2 manos', () => {
  const ninjaAxe = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Axe,
    faction: BotFaction.Ninja,
    hasAxeSheetLoaded: true,
  });
  assert.equal(ninjaAxe.isUniqueAxe, true);
  assert.equal(ninjaAxe.metaKey, NINJA_AXE_SHEET_ID);
  assert.equal(ninjaAxe.totalFrames, NINJA_AXE_TOTAL_FRAMES);
  assert.equal(ninjaAxe.cols, 3);
  assert.equal(ninjaAxe.rows, 1);
  assert.equal(ninjaAxe.hitFrame, NINJA_AXE_HIT_FRAME);
  assert.equal(ninjaAxe.skipProceduralOverlay, true);
  const expectedRatio =
    (NINJA_AXE_CELL_W / 210) * (NINJA_AXE_BASE_CELL_H / NINJA_AXE_CELL_H);
  assert.ok(Math.abs(ninjaAxe.drawWidthRatio - expectedRatio) < 0.0001);

  const ninjaPipe = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Pipe,
    faction: BotFaction.Ninja,
    hasAxeSheetLoaded: true,
  });
  assert.equal(ninjaPipe.isUniqueAxe, false);
  assert.equal(ninjaPipe.metaKey, 'ninja_two_hand_attack');
  assert.equal(ninjaPipe.skipProceduralOverlay, false);

  const gymratAxe = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'gymrat_',
    equippedWeapon: WeaponType.Axe,
    faction: BotFaction.Gymrat,
    hasAxeSheetLoaded: true,
  });
  assert.equal(gymratAxe.isUniqueAxe, false);
  assert.equal(gymratAxe.metaKey, 'gymrat_two_hand_attack');
  assert.equal(gymratAxe.skipProceduralOverlay, false);

  const santaAxe = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'santaclo_',
    equippedWeapon: WeaponType.Axe,
    faction: BotFaction.Santa,
    hasAxeSheetLoaded: true,
    fallbackTotalFrames: 5,
  });
  assert.equal(santaAxe.isUniqueAxe, false);
  assert.equal(santaAxe.metaKey, 'santaclo_two_hand_attack');
  assert.equal(santaAxe.totalFrames, 5);

  const thugAxe = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Axe,
    faction: BotFaction.Thug,
    fighterName: 'MATÓN',
    hasAxeSheetLoaded: true,
  });
  assert.equal(thugAxe.isUniqueAxe, false);

  assert.equal(computeNinjaAxeCleaveVelocity(0, true), 0);
  assert.ok(computeNinjaAxeCleaveVelocity(1, true) > 180);
  assert.ok(computeNinjaAxeCleaveVelocity(1, false) < -180);
  assert.equal(computeNinjaAxeCleaveVelocity(2, true), 0);

  const axeProfile = getNinjaAxeCombatProfile(28);
  assert.ok(axeProfile.reachX >= 105);
  assert.ok(axeProfile.baseDamage >= 35);
  assert.equal(axeProfile.causedKnockdown, true);
  assert.equal(axeProfile.guardBreak, true);
  assert.equal(axeProfile.armorPierceRatio, 0.3);
  assert.equal(axeProfile.prefix, '¡HACHAZO ÍGNEO SHINOBI! ');
  assert.equal(axeProfile.sparkColor, '#fb923c');

  const metaPath = path.resolve(process.cwd(), 'src/data/frameMeta.json');
  const frameMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Record<
    string,
    { totalFrames: number; hitFrame: number; frameDurations: number[]; width: number; height: number }
  >;
  const axeEntry = frameMeta[NINJA_AXE_SHEET_ID];
  assert.ok(axeEntry);
  assert.equal(axeEntry.totalFrames, 3);
  assert.equal(axeEntry.hitFrame, 1);
  assert.deepEqual(axeEntry.frameDurations, [...NINJA_AXE_FRAME_DURATIONS]);
  assert.equal(axeEntry.width, 1500);
  assert.equal(axeEntry.height, 360);
});

test('Ninja con Bat resuelve ninja_bat_attack (3 frames, batazo Home Run) sin alterar Gymrat, Santa, bots ni otras armas de 2 manos', () => {
  const ninjaBat = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Bat,
    faction: BotFaction.Ninja,
    hasAxeSheetLoaded: true,
    hasBatSheetLoaded: true,
  });
  assert.equal(ninjaBat.isUniqueBat, true);
  assert.equal(ninjaBat.isUniqueAxe, false);
  assert.equal(ninjaBat.metaKey, NINJA_BAT_SHEET_ID);
  assert.equal(ninjaBat.totalFrames, NINJA_BAT_TOTAL_FRAMES);
  assert.equal(ninjaBat.cols, 3);
  assert.equal(ninjaBat.rows, 1);
  assert.equal(ninjaBat.hitFrame, NINJA_BAT_HIT_FRAME);
  assert.equal(ninjaBat.skipProceduralOverlay, true);
  const expectedRatio =
    (NINJA_BAT_CELL_W / 210) * (NINJA_BAT_BASE_CELL_H / NINJA_BAT_CELL_H);
  assert.ok(Math.abs(ninjaBat.drawWidthRatio - expectedRatio) < 0.0001);

  const ninjaPipe = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Pipe,
    faction: BotFaction.Ninja,
    hasAxeSheetLoaded: true,
    hasBatSheetLoaded: true,
    hasLeadPipeSheetLoaded: true,
  });
  assert.equal(ninjaPipe.isUniqueBat, false);
  assert.equal(ninjaPipe.isUniqueLeadPipe, false);
  assert.equal(ninjaPipe.metaKey, 'ninja_two_hand_attack');
  assert.equal(ninjaPipe.skipProceduralOverlay, false);

  const gymratBat = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'gymrat_',
    equippedWeapon: WeaponType.Bat,
    faction: BotFaction.Gymrat,
    hasAxeSheetLoaded: true,
    hasBatSheetLoaded: true,
  });
  assert.equal(gymratBat.isUniqueBat, false);
  assert.equal(gymratBat.metaKey, 'gymrat_two_hand_attack');
  assert.equal(gymratBat.skipProceduralOverlay, false);

  const santaBat = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'santaclo_',
    equippedWeapon: WeaponType.Bat,
    faction: BotFaction.Santa,
    hasAxeSheetLoaded: true,
    hasBatSheetLoaded: true,
    fallbackTotalFrames: 5,
  });
  assert.equal(santaBat.isUniqueBat, false);
  assert.equal(santaBat.metaKey, 'santaclo_two_hand_attack');
  assert.equal(santaBat.totalFrames, 5);

  const thugBat = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Bat,
    faction: BotFaction.Thug,
    fighterName: 'MATÓN',
    hasAxeSheetLoaded: true,
    hasBatSheetLoaded: true,
  });
  assert.equal(thugBat.isUniqueBat, false);

  assert.equal(computeNinjaBatSwingVelocity(0, true), 0);
  assert.ok(computeNinjaBatSwingVelocity(1, true) > 180);
  assert.ok(computeNinjaBatSwingVelocity(1, false) < -180);
  assert.equal(computeNinjaBatSwingVelocity(2, true), 0);

  const batProfile = getNinjaBatCombatProfile(25);
  assert.ok(batProfile.reachX >= 95);
  assert.ok(batProfile.baseDamage >= 30);
  assert.ok(batProfile.kbX >= 450);
  assert.equal(batProfile.causedKnockdown, true);
  assert.equal(batProfile.guardBreak, true);
  assert.equal(batProfile.prefix, '¡HOME RUN SHINOBI! ');
  assert.equal(batProfile.sparkColor, '#fb923c');

  const metaPath = path.resolve(process.cwd(), 'src/data/frameMeta.json');
  const frameMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Record<
    string,
    { totalFrames: number; hitFrame: number; frameDurations: number[]; width: number; height: number }
  >;
  const batEntry = frameMeta[NINJA_BAT_SHEET_ID];
  assert.ok(batEntry);
  assert.equal(batEntry.totalFrames, 3);
  assert.equal(batEntry.hitFrame, 1);
  assert.deepEqual(batEntry.frameDurations, [...NINJA_BAT_FRAME_DURATIONS]);
  assert.equal(batEntry.width, 1380);
  assert.equal(batEntry.height, 340);
});

test('Ninja con LeadPipe resuelve ninja_leadpipe_attack (3 frames, slam sísmico) sin alterar Gymrat, Santa, bots ni otras armas de 2 manos', () => {
  const ninjaLeadPipe = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.LeadPipe,
    faction: BotFaction.Ninja,
    hasAxeSheetLoaded: true,
    hasBatSheetLoaded: true,
    hasLeadPipeSheetLoaded: true,
  });
  assert.equal(ninjaLeadPipe.isUniqueLeadPipe, true);
  assert.equal(ninjaLeadPipe.isUniqueAxe, false);
  assert.equal(ninjaLeadPipe.isUniqueBat, false);
  assert.equal(ninjaLeadPipe.metaKey, NINJA_LEADPIPE_SHEET_ID);
  assert.equal(ninjaLeadPipe.totalFrames, NINJA_LEADPIPE_TOTAL_FRAMES);
  assert.equal(ninjaLeadPipe.cols, 3);
  assert.equal(ninjaLeadPipe.rows, 1);
  assert.equal(ninjaLeadPipe.hitFrame, NINJA_LEADPIPE_HIT_FRAME);
  assert.equal(ninjaLeadPipe.skipProceduralOverlay, true);
  const expectedRatio =
    (NINJA_LEADPIPE_CELL_W / 210) * (NINJA_LEADPIPE_BASE_CELL_H / NINJA_LEADPIPE_CELL_H);
  assert.ok(Math.abs(ninjaLeadPipe.drawWidthRatio - expectedRatio) < 0.0001);

  const ninjaPipeFallback = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Pipe,
    faction: BotFaction.Ninja,
    hasAxeSheetLoaded: true,
    hasBatSheetLoaded: true,
    hasLeadPipeSheetLoaded: true,
  });
  assert.equal(ninjaPipeFallback.isUniqueLeadPipe, false);
  assert.equal(ninjaPipeFallback.metaKey, 'ninja_two_hand_attack');
  assert.equal(ninjaPipeFallback.skipProceduralOverlay, false);

  const gymratLeadPipe = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'gymrat_',
    equippedWeapon: WeaponType.LeadPipe,
    faction: BotFaction.Gymrat,
    hasLeadPipeSheetLoaded: true,
  });
  assert.equal(gymratLeadPipe.isUniqueLeadPipe, false);
  assert.equal(gymratLeadPipe.metaKey, 'gymrat_two_hand_attack');
  assert.equal(gymratLeadPipe.skipProceduralOverlay, false);

  const santaLeadPipe = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'santaclo_',
    equippedWeapon: WeaponType.LeadPipe,
    faction: BotFaction.Santa,
    hasLeadPipeSheetLoaded: true,
    fallbackTotalFrames: 5,
  });
  assert.equal(santaLeadPipe.isUniqueLeadPipe, false);
  assert.equal(santaLeadPipe.metaKey, 'santaclo_two_hand_attack');
  assert.equal(santaLeadPipe.totalFrames, 5);

  const thugLeadPipe = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.LeadPipe,
    faction: BotFaction.Thug,
    fighterName: 'MATÓN',
    hasLeadPipeSheetLoaded: true,
  });
  assert.equal(thugLeadPipe.isUniqueLeadPipe, false);

  assert.equal(computeNinjaLeadPipeSlamVelocity(0, true), 0);
  assert.ok(computeNinjaLeadPipeSlamVelocity(1, true) > 180);
  assert.ok(computeNinjaLeadPipeSlamVelocity(1, false) < -180);
  assert.equal(computeNinjaLeadPipeSlamVelocity(2, true), 0);

  const pipeProfile = getNinjaLeadPipeCombatProfile(28);
  assert.ok(pipeProfile.reachX >= 95);
  assert.ok(pipeProfile.baseDamage >= 35);
  assert.ok(pipeProfile.kbX >= 340);
  assert.equal(pipeProfile.causedKnockdown, true);
  assert.equal(pipeProfile.guardBreak, true);
  assert.equal(pipeProfile.armorPierceRatio, 0.25);
  assert.equal(pipeProfile.prefix, '¡TUBO SÍSMICO SHINOBI! ');
  assert.equal(pipeProfile.sparkColor, '#fb923c');

  const metaPath = path.resolve(process.cwd(), 'src/data/frameMeta.json');
  const frameMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Record<
    string,
    { totalFrames: number; hitFrame: number; frameDurations: number[]; width: number; height: number }
  >;
  const pipeEntry = frameMeta[NINJA_LEADPIPE_SHEET_ID];
  assert.ok(pipeEntry);
  assert.equal(pipeEntry.totalFrames, 3);
  assert.equal(pipeEntry.hitFrame, 1);
  assert.deepEqual(pipeEntry.frameDurations, [...NINJA_LEADPIPE_FRAME_DURATIONS]);
  assert.equal(pipeEntry.width, 1440);
  assert.equal(pipeEntry.height, 360);
});

test('Ninja con Hammer resuelve ninja_hammer_attack (3 frames, martillazo sísmico) sin alterar Gymrat, Santa, bots ni otras armas de 2 manos', () => {
  const ninjaHammer = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Hammer,
    faction: BotFaction.Ninja,
    hasAxeSheetLoaded: true,
    hasBatSheetLoaded: true,
    hasLeadPipeSheetLoaded: true,
    hasHammerSheetLoaded: true,
  });
  assert.equal(ninjaHammer.isUniqueHammer, true);
  assert.equal(ninjaHammer.isUniqueAxe, false);
  assert.equal(ninjaHammer.isUniqueBat, false);
  assert.equal(ninjaHammer.isUniqueLeadPipe, false);
  assert.equal(ninjaHammer.metaKey, NINJA_HAMMER_SHEET_ID);
  assert.equal(ninjaHammer.totalFrames, NINJA_HAMMER_TOTAL_FRAMES);
  assert.equal(ninjaHammer.cols, 3);
  assert.equal(ninjaHammer.rows, 1);
  assert.equal(ninjaHammer.hitFrame, NINJA_HAMMER_HIT_FRAME);
  assert.equal(ninjaHammer.skipProceduralOverlay, true);
  const expectedRatio =
    (NINJA_HAMMER_CELL_W / 210) * (NINJA_HAMMER_BASE_CELL_H / NINJA_HAMMER_CELL_H);
  assert.ok(Math.abs(ninjaHammer.drawWidthRatio - expectedRatio) < 0.0001);

  const ninjaChair = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Chair,
    faction: BotFaction.Ninja,
    hasAxeSheetLoaded: true,
    hasBatSheetLoaded: true,
    hasLeadPipeSheetLoaded: true,
    hasHammerSheetLoaded: true,
  });
  assert.equal(ninjaChair.isUniqueHammer, false);
  assert.equal(ninjaChair.metaKey, 'ninja_two_hand_attack');
  assert.equal(ninjaChair.skipProceduralOverlay, false);

  const gymratHammer = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'gymrat_',
    equippedWeapon: WeaponType.Hammer,
    faction: BotFaction.Gymrat,
    hasHammerSheetLoaded: true,
  });
  assert.equal(gymratHammer.isUniqueHammer, false);
  assert.equal(gymratHammer.metaKey, 'gymrat_two_hand_attack');
  assert.equal(gymratHammer.skipProceduralOverlay, false);

  const santaHammer = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'santaclo_',
    equippedWeapon: WeaponType.Hammer,
    faction: BotFaction.Santa,
    hasHammerSheetLoaded: true,
    fallbackTotalFrames: 5,
  });
  assert.equal(santaHammer.isUniqueHammer, false);
  assert.equal(santaHammer.metaKey, 'santaclo_two_hand_attack');
  assert.equal(santaHammer.totalFrames, 5);

  const thugHammer = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Hammer,
    faction: BotFaction.Thug,
    fighterName: 'MATÓN',
    hasHammerSheetLoaded: true,
  });
  assert.equal(thugHammer.isUniqueHammer, false);

  assert.equal(computeNinjaHammerSlamVelocity(0, true), 0);
  assert.ok(computeNinjaHammerSlamVelocity(1, true) > 180);
  assert.ok(computeNinjaHammerSlamVelocity(1, false) < -180);
  assert.equal(computeNinjaHammerSlamVelocity(2, true), 0);

  const hammerProfile = getNinjaHammerCombatProfile(40);
  assert.ok(hammerProfile.reachX >= 100);
  assert.ok(hammerProfile.baseDamage >= 44);
  assert.ok(hammerProfile.kbX >= 380);
  assert.equal(hammerProfile.stunTicks, 45);
  assert.equal(hammerProfile.causedKnockdown, true);
  assert.equal(hammerProfile.guardBreak, true);
  assert.equal(hammerProfile.armorPierceRatio, 0.25);
  assert.equal(hammerProfile.prefix, '¡MARTILLAZO SÍSMICO SHINOBI! ');
  assert.equal(hammerProfile.sparkColor, '#fb923c');

  const metaPath = path.resolve(process.cwd(), 'src/data/frameMeta.json');
  const frameMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Record<
    string,
    { totalFrames: number; hitFrame: number; frameDurations: number[]; width: number; height: number }
  >;
  const hammerEntry = frameMeta[NINJA_HAMMER_SHEET_ID];
  assert.ok(hammerEntry);
  assert.equal(hammerEntry.totalFrames, 3);
  assert.equal(hammerEntry.hitFrame, 1);
  assert.deepEqual(hammerEntry.frameDurations, [...NINJA_HAMMER_FRAME_DURATIONS]);
  assert.equal(hammerEntry.width, 1440);
  assert.equal(hammerEntry.height, 380);
});
