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
  NINJA_CHAINSAW_BASE_CELL_H,
  NINJA_CHAINSAW_CELL_H,
  NINJA_CHAINSAW_CELL_W,
  NINJA_CHAINSAW_FRAME_DURATIONS,
  NINJA_CHAINSAW_HIT_FRAME,
  NINJA_CHAINSAW_SHEET_ID,
  NINJA_CHAINSAW_TOTAL_FRAMES,
  NINJA_CHAIN_BASE_CELL_H,
  NINJA_CHAIN_CELL_H,
  NINJA_CHAIN_CELL_W,
  NINJA_CHAIN_FRAME_DURATIONS,
  NINJA_CHAIN_HIT_FRAME,
  NINJA_CHAIN_SHEET_ID,
  NINJA_CHAIN_TOTAL_FRAMES,
  NINJA_FLAGPOLE_BASE_CELL_H,
  NINJA_FLAGPOLE_CELL_H,
  NINJA_FLAGPOLE_CELL_W,
  NINJA_FLAGPOLE_FRAME_DURATIONS,
  NINJA_FLAGPOLE_HIT_FRAME,
  NINJA_FLAGPOLE_SHEET_ID,
  NINJA_FLAGPOLE_TOTAL_FRAMES,
  NINJA_CHAIR_BASE_CELL_H,
  NINJA_CHAIR_CELL_H,
  NINJA_CHAIR_CELL_W,
  NINJA_CHAIR_FRAME_DURATIONS,
  NINJA_CHAIR_HIT_FRAME,
  NINJA_CHAIR_SHEET_ID,
  NINJA_CHAIR_TOTAL_FRAMES,
  NINJA_PIPE_BASE_CELL_H,
  NINJA_PIPE_CELL_H,
  NINJA_PIPE_CELL_W,
  NINJA_PIPE_FRAME_DURATIONS,
  NINJA_PIPE_HIT_FRAME,
  NINJA_PIPE_SHEET_ID,
  NINJA_PIPE_TOTAL_FRAMES,
  NINJA_BOTTLE_BASE_CELL_H,
  NINJA_BOTTLE_CELL_H,
  NINJA_BOTTLE_CELL_W,
  NINJA_BOTTLE_FRAME_DURATIONS,
  NINJA_BOTTLE_HIT_FRAME,
  NINJA_BOTTLE_SHEET_ID,
  NINJA_BOTTLE_TOTAL_FRAMES,
  NINJA_TEAPOT_BASE_CELL_H,
  NINJA_TEAPOT_CELL_H,
  NINJA_TEAPOT_CELL_W,
  NINJA_TEAPOT_FRAME_DURATIONS,
  NINJA_TEAPOT_HIT_FRAME,
  NINJA_TEAPOT_SHEET_ID,
  NINJA_TEAPOT_TOTAL_FRAMES,
  NINJA_PILLOW_BASE_CELL_H,
  NINJA_PILLOW_CELL_H,
  NINJA_PILLOW_CELL_W,
  NINJA_PILLOW_FRAME_DURATIONS,
  NINJA_PILLOW_HIT_FRAME,
  NINJA_PILLOW_SHEET_ID,
  NINJA_PILLOW_TOTAL_FRAMES,
  computeNinjaAxeCleaveVelocity,
  computeNinjaBatSwingVelocity,
  computeNinjaBatonLeapVelocity,
  computeNinjaBottleSmashVelocity,
  computeNinjaChainWhipVelocity,
  computeNinjaChainsawSurgeVelocity,
  computeNinjaChairSlamVelocity,
  computeNinjaCueStickThrustVelocity,
  computeNinjaFlagpoleThrustVelocity,
  computeNinjaHammerSlamVelocity,
  computeNinjaKnifeStepVelocity,
  computeNinjaLeadPipeSlamVelocity,
  computeNinjaMacheteLungeVelocity,
  computeNinjaPillowSmashVelocity,
  computeNinjaPipeSwingVelocity,
  computeNinjaShockBatonLeapVelocity,
  computeNinjaTeapotSplashVelocity,
  computeNinjaUnarmedDashVelocity,
  computeNinjaWhipSnapVelocity,
  getNinjaAxeCombatProfile,
  getNinjaBatCombatProfile,
  getNinjaBatonCombatProfile,
  getNinjaBottleCombatProfile,
  getNinjaChainCombatProfile,
  getNinjaChainsawCombatProfile,
  getNinjaChairCombatProfile,
  getNinjaCueStickCombatProfile,
  getNinjaFlagpoleCombatProfile,
  getNinjaHammerCombatProfile,
  getNinjaKnifeCombatProfile,
  getNinjaLeadPipeCombatProfile,
  getNinjaMacheteCombatProfile,
  getNinjaPillowCombatProfile,
  getNinjaPipeCombatProfile,
  getNinjaShockBatonCombatProfile,
  getNinjaTeapotCombatProfile,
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

test('Ninja con Chainsaw resuelve ninja_chainsaw_attack (3 frames, sierra shinobi) sin alterar Gymrat, Santa, bots ni otras armas de 2 manos', () => {
  const ninjaChainsaw = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Chainsaw,
    faction: BotFaction.Ninja,
    hasAxeSheetLoaded: true,
    hasBatSheetLoaded: true,
    hasLeadPipeSheetLoaded: true,
    hasHammerSheetLoaded: true,
    hasChainsawSheetLoaded: true,
  });
  assert.equal(ninjaChainsaw.isUniqueChainsaw, true);
  assert.equal(ninjaChainsaw.isUniqueHammer, false);
  assert.equal(ninjaChainsaw.isUniqueAxe, false);
  assert.equal(ninjaChainsaw.metaKey, NINJA_CHAINSAW_SHEET_ID);
  assert.equal(ninjaChainsaw.totalFrames, NINJA_CHAINSAW_TOTAL_FRAMES);
  assert.equal(ninjaChainsaw.cols, 3);
  assert.equal(ninjaChainsaw.rows, 1);
  assert.equal(ninjaChainsaw.hitFrame, NINJA_CHAINSAW_HIT_FRAME);
  assert.equal(ninjaChainsaw.skipProceduralOverlay, true);
  const expectedRatio =
    (NINJA_CHAINSAW_CELL_W / 210) * (NINJA_CHAINSAW_BASE_CELL_H / NINJA_CHAINSAW_CELL_H);
  assert.ok(Math.abs(ninjaChainsaw.drawWidthRatio - expectedRatio) < 0.0001);

  const ninjaChair = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Chair,
    faction: BotFaction.Ninja,
    hasChainsawSheetLoaded: true,
  });
  assert.equal(ninjaChair.isUniqueChainsaw, false);
  assert.equal(ninjaChair.metaKey, 'ninja_two_hand_attack');
  assert.equal(ninjaChair.skipProceduralOverlay, false);

  const gymratChainsaw = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'gymrat_',
    equippedWeapon: WeaponType.Chainsaw,
    faction: BotFaction.Gymrat,
    hasChainsawSheetLoaded: true,
  });
  assert.equal(gymratChainsaw.isUniqueChainsaw, false);
  assert.equal(gymratChainsaw.metaKey, 'gymrat_two_hand_attack');
  assert.equal(gymratChainsaw.skipProceduralOverlay, false);

  const santaChainsaw = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'santaclo_',
    equippedWeapon: WeaponType.Chainsaw,
    faction: BotFaction.Santa,
    hasChainsawSheetLoaded: true,
    fallbackTotalFrames: 5,
  });
  assert.equal(santaChainsaw.isUniqueChainsaw, false);
  assert.equal(santaChainsaw.metaKey, 'santaclo_two_hand_attack');
  assert.equal(santaChainsaw.totalFrames, 5);

  const thugChainsaw = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Chainsaw,
    faction: BotFaction.Thug,
    fighterName: 'MATÓN',
    hasChainsawSheetLoaded: true,
  });
  assert.equal(thugChainsaw.isUniqueChainsaw, false);

  assert.equal(computeNinjaChainsawSurgeVelocity(0, true), 0);
  assert.ok(computeNinjaChainsawSurgeVelocity(1, true) > 140);
  assert.ok(computeNinjaChainsawSurgeVelocity(1, false) < -140);
  assert.equal(computeNinjaChainsawSurgeVelocity(2, true), 0);

  const sawProfile = getNinjaChainsawCombatProfile(18);
  assert.ok(sawProfile.reachX >= 85);
  assert.ok(sawProfile.baseDamage >= 20);
  assert.equal(sawProfile.guardBreak, true);
  assert.equal(sawProfile.armorPierceRatio, 0.2);
  assert.equal(sawProfile.prefix, '¡SIERRA SHINOBI! ');
  assert.equal(sawProfile.sparkColor, '#fb923c');

  const metaPath = path.resolve(process.cwd(), 'src/data/frameMeta.json');
  const frameMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Record<
    string,
    { totalFrames: number; hitFrame: number; frameDurations: number[]; width: number; height: number }
  >;
  const sawEntry = frameMeta[NINJA_CHAINSAW_SHEET_ID];
  assert.ok(sawEntry);
  assert.equal(sawEntry.totalFrames, 3);
  assert.equal(sawEntry.hitFrame, 1);
  assert.deepEqual(sawEntry.frameDurations, [...NINJA_CHAINSAW_FRAME_DURATIONS]);
  assert.equal(sawEntry.width, 1500);
  assert.equal(sawEntry.height, 290);
});

test('Ninja con Chain resuelve ninja_chain_attack (3 frames, cadenazo shinobi) sin alterar Gymrat, Santa, bots ni otras armas de 2 manos', () => {
  const ninjaChain = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Chain,
    faction: BotFaction.Ninja,
    hasAxeSheetLoaded: true,
    hasBatSheetLoaded: true,
    hasLeadPipeSheetLoaded: true,
    hasHammerSheetLoaded: true,
    hasChainsawSheetLoaded: true,
    hasChainSheetLoaded: true,
  });
  assert.equal(ninjaChain.isUniqueChain, true);
  assert.equal(ninjaChain.isUniqueChainsaw, false);
  assert.equal(ninjaChain.isUniqueHammer, false);
  assert.equal(ninjaChain.metaKey, NINJA_CHAIN_SHEET_ID);
  assert.equal(ninjaChain.totalFrames, NINJA_CHAIN_TOTAL_FRAMES);
  assert.equal(ninjaChain.cols, 3);
  assert.equal(ninjaChain.rows, 1);
  assert.equal(ninjaChain.hitFrame, NINJA_CHAIN_HIT_FRAME);
  assert.equal(ninjaChain.skipProceduralOverlay, true);
  const expectedRatio =
    (NINJA_CHAIN_CELL_W / 210) * (NINJA_CHAIN_BASE_CELL_H / NINJA_CHAIN_CELL_H);
  assert.ok(Math.abs(ninjaChain.drawWidthRatio - expectedRatio) < 0.0001);

  const ninjaChair = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Chair,
    faction: BotFaction.Ninja,
    hasChainSheetLoaded: true,
  });
  assert.equal(ninjaChair.isUniqueChain, false);
  assert.equal(ninjaChair.metaKey, 'ninja_two_hand_attack');
  assert.equal(ninjaChair.skipProceduralOverlay, false);

  const gymratChain = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'gymrat_',
    equippedWeapon: WeaponType.Chain,
    faction: BotFaction.Gymrat,
    hasChainSheetLoaded: true,
  });
  assert.equal(gymratChain.isUniqueChain, false);
  assert.equal(gymratChain.metaKey, 'gymrat_two_hand_attack');
  assert.equal(gymratChain.skipProceduralOverlay, false);

  const santaChain = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'santaclo_',
    equippedWeapon: WeaponType.Chain,
    faction: BotFaction.Santa,
    hasChainSheetLoaded: true,
    fallbackTotalFrames: 5,
  });
  assert.equal(santaChain.isUniqueChain, false);
  assert.equal(santaChain.metaKey, 'santaclo_two_hand_attack');
  assert.equal(santaChain.totalFrames, 5);

  const thugChain = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Chain,
    faction: BotFaction.Thug,
    fighterName: 'MATÓN',
    hasChainSheetLoaded: true,
  });
  assert.equal(thugChain.isUniqueChain, false);

  assert.equal(computeNinjaChainWhipVelocity(0, true), 0);
  assert.ok(computeNinjaChainWhipVelocity(1, true) > 190);
  assert.ok(computeNinjaChainWhipVelocity(1, false) < -190);
  assert.equal(computeNinjaChainWhipVelocity(2, true), 0);

  const chainProfile = getNinjaChainCombatProfile(16);
  assert.ok(chainProfile.reachX >= 110);
  assert.ok(chainProfile.baseDamage >= 20);
  assert.equal(chainProfile.causedKnockdown, true);
  assert.equal(chainProfile.guardBreak, true);
  assert.equal(chainProfile.armorPierceRatio, 0.25);
  assert.equal(chainProfile.prefix, '¡CADENAZO SHINOBI! ');
  assert.equal(chainProfile.sparkColor, '#fde047');

  const metaPath = path.resolve(process.cwd(), 'src/data/frameMeta.json');
  const frameMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Record<
    string,
    { totalFrames: number; hitFrame: number; frameDurations: number[]; width: number; height: number }
  >;
  const chainEntry = frameMeta[NINJA_CHAIN_SHEET_ID];
  assert.ok(chainEntry);
  assert.equal(chainEntry.totalFrames, 3);
  assert.equal(chainEntry.hitFrame, 1);
  assert.deepEqual(chainEntry.frameDurations, [...NINJA_CHAIN_FRAME_DURATIONS]);
  assert.equal(chainEntry.width, 1680);
  assert.equal(chainEntry.height, 380);
});

test('Ninja con Flagpole resuelve ninja_flagpole_attack (3 frames, astazo shinobi) sin alterar Gymrat, Santa, bots ni otras armas de 2 manos', () => {
  const ninjaFlagpole = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Flagpole,
    faction: BotFaction.Ninja,
    hasAxeSheetLoaded: true,
    hasBatSheetLoaded: true,
    hasLeadPipeSheetLoaded: true,
    hasHammerSheetLoaded: true,
    hasChainsawSheetLoaded: true,
    hasChainSheetLoaded: true,
    hasFlagpoleSheetLoaded: true,
  });
  assert.equal(ninjaFlagpole.isUniqueFlagpole, true);
  assert.equal(ninjaFlagpole.isUniqueChain, false);
  assert.equal(ninjaFlagpole.isUniqueAxe, false);
  assert.equal(ninjaFlagpole.metaKey, NINJA_FLAGPOLE_SHEET_ID);
  assert.equal(ninjaFlagpole.totalFrames, NINJA_FLAGPOLE_TOTAL_FRAMES);
  assert.equal(ninjaFlagpole.cols, 3);
  assert.equal(ninjaFlagpole.rows, 1);
  assert.equal(ninjaFlagpole.hitFrame, NINJA_FLAGPOLE_HIT_FRAME);
  assert.equal(ninjaFlagpole.skipProceduralOverlay, true);
  const expectedRatio =
    (NINJA_FLAGPOLE_CELL_W / 210) * (NINJA_FLAGPOLE_BASE_CELL_H / NINJA_FLAGPOLE_CELL_H);
  assert.ok(Math.abs(ninjaFlagpole.drawWidthRatio - expectedRatio) < 0.0001);

  const ninjaChair = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Chair,
    faction: BotFaction.Ninja,
    hasFlagpoleSheetLoaded: true,
  });
  assert.equal(ninjaChair.isUniqueFlagpole, false);
  assert.equal(ninjaChair.metaKey, 'ninja_two_hand_attack');
  assert.equal(ninjaChair.skipProceduralOverlay, false);

  const gymratFlagpole = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'gymrat_',
    equippedWeapon: WeaponType.Flagpole,
    faction: BotFaction.Gymrat,
    hasFlagpoleSheetLoaded: true,
  });
  assert.equal(gymratFlagpole.isUniqueFlagpole, false);
  assert.equal(gymratFlagpole.metaKey, 'gymrat_two_hand_attack');
  assert.equal(gymratFlagpole.skipProceduralOverlay, false);

  const santaFlagpole = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'santaclo_',
    equippedWeapon: WeaponType.Flagpole,
    faction: BotFaction.Santa,
    hasFlagpoleSheetLoaded: true,
    fallbackTotalFrames: 5,
  });
  assert.equal(santaFlagpole.isUniqueFlagpole, false);
  assert.equal(santaFlagpole.metaKey, 'santaclo_two_hand_attack');
  assert.equal(santaFlagpole.totalFrames, 5);

  const thugFlagpole = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Flagpole,
    faction: BotFaction.Thug,
    fighterName: 'MATÓN',
    hasFlagpoleSheetLoaded: true,
  });
  assert.equal(thugFlagpole.isUniqueFlagpole, false);

  assert.equal(computeNinjaFlagpoleThrustVelocity(0, true), 0);
  assert.ok(computeNinjaFlagpoleThrustVelocity(1, true) > 200);
  assert.ok(computeNinjaFlagpoleThrustVelocity(1, false) < -200);
  assert.equal(computeNinjaFlagpoleThrustVelocity(2, true), 0);

  const flagpoleProfile = getNinjaFlagpoleCombatProfile(18);
  assert.ok(flagpoleProfile.reachX >= 120);
  assert.ok(flagpoleProfile.baseDamage >= 22);
  assert.equal(flagpoleProfile.causedKnockdown, true);
  assert.equal(flagpoleProfile.guardBreak, true);
  assert.equal(flagpoleProfile.armorPierceRatio, 0.25);
  assert.equal(flagpoleProfile.prefix, '¡ASTAZO SHINOBI! ');
  assert.equal(flagpoleProfile.sparkColor, '#fb923c');

  const metaPath = path.resolve(process.cwd(), 'src/data/frameMeta.json');
  const frameMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Record<
    string,
    { totalFrames: number; hitFrame: number; frameDurations: number[]; width: number; height: number }
  >;
  const flagpoleEntry = frameMeta[NINJA_FLAGPOLE_SHEET_ID];
  assert.ok(flagpoleEntry);
  assert.equal(flagpoleEntry.totalFrames, 3);
  assert.equal(flagpoleEntry.hitFrame, 1);
  assert.deepEqual(flagpoleEntry.frameDurations, [...NINJA_FLAGPOLE_FRAME_DURATIONS]);
  assert.equal(flagpoleEntry.width, 1680);
  assert.equal(flagpoleEntry.height, 360);
});

test('Ninja con Chair resuelve ninja_chair_attack (3 frames, sillazo shinobi) sin alterar Gymrat, Santa, bots ni otras armas de 2 manos', () => {
  const ninjaChair = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Chair,
    faction: BotFaction.Ninja,
    hasAxeSheetLoaded: true,
    hasBatSheetLoaded: true,
    hasLeadPipeSheetLoaded: true,
    hasHammerSheetLoaded: true,
    hasChainsawSheetLoaded: true,
    hasChainSheetLoaded: true,
    hasFlagpoleSheetLoaded: true,
    hasChairSheetLoaded: true,
  });
  assert.equal(ninjaChair.isUniqueChair, true);
  assert.equal(ninjaChair.isUniqueFlagpole, false);
  assert.equal(ninjaChair.isUniqueHammer, false);
  assert.equal(ninjaChair.metaKey, NINJA_CHAIR_SHEET_ID);
  assert.equal(ninjaChair.totalFrames, NINJA_CHAIR_TOTAL_FRAMES);
  assert.equal(ninjaChair.cols, 3);
  assert.equal(ninjaChair.rows, 1);
  assert.equal(ninjaChair.hitFrame, NINJA_CHAIR_HIT_FRAME);
  assert.equal(ninjaChair.skipProceduralOverlay, true);
  const expectedRatio =
    (NINJA_CHAIR_CELL_W / 210) * (NINJA_CHAIR_BASE_CELL_H / NINJA_CHAIR_CELL_H);
  assert.ok(Math.abs(ninjaChair.drawWidthRatio - expectedRatio) < 0.0001);

  const ninjaPillowFallback = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Pillow,
    faction: BotFaction.Ninja,
    hasChairSheetLoaded: true,
  });
  assert.equal(ninjaPillowFallback.isUniqueChair, false);
  assert.equal(ninjaPillowFallback.metaKey, 'ninja_two_hand_attack');
  assert.equal(ninjaPillowFallback.skipProceduralOverlay, false);

  const gymratChair = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'gymrat_',
    equippedWeapon: WeaponType.Chair,
    faction: BotFaction.Gymrat,
    hasChairSheetLoaded: true,
  });
  assert.equal(gymratChair.isUniqueChair, false);
  assert.equal(gymratChair.metaKey, 'gymrat_two_hand_attack');
  assert.equal(gymratChair.skipProceduralOverlay, false);

  const santaChair = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'santaclo_',
    equippedWeapon: WeaponType.Chair,
    faction: BotFaction.Santa,
    hasChairSheetLoaded: true,
    fallbackTotalFrames: 5,
  });
  assert.equal(santaChair.isUniqueChair, false);
  assert.equal(santaChair.metaKey, 'santaclo_two_hand_attack');
  assert.equal(santaChair.totalFrames, 5);

  const thugChair = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Chair,
    faction: BotFaction.Thug,
    fighterName: 'MATÓN',
    hasChairSheetLoaded: true,
  });
  assert.equal(thugChair.isUniqueChair, false);

  assert.equal(computeNinjaChairSlamVelocity(0, true), 0);
  assert.ok(computeNinjaChairSlamVelocity(1, true) > 190);
  assert.ok(computeNinjaChairSlamVelocity(1, false) < -190);
  assert.equal(computeNinjaChairSlamVelocity(2, true), 0);

  const chairProfile = getNinjaChairCombatProfile(20);
  assert.ok(chairProfile.reachX >= 105);
  assert.ok(chairProfile.baseDamage >= 24);
  assert.ok(chairProfile.kbX >= 380);
  assert.equal(chairProfile.causedKnockdown, true);
  assert.equal(chairProfile.guardBreak, true);
  assert.equal(chairProfile.armorPierceRatio, 0.2);
  assert.equal(chairProfile.prefix, '¡SILLAZO SHINOBI! ');
  assert.equal(chairProfile.sparkColor, '#fb923c');

  const metaPath = path.resolve(process.cwd(), 'src/data/frameMeta.json');
  const frameMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Record<
    string,
    { totalFrames: number; hitFrame: number; frameDurations: number[]; width: number; height: number }
  >;
  const chairEntry = frameMeta[NINJA_CHAIR_SHEET_ID];
  assert.ok(chairEntry);
  assert.equal(chairEntry.totalFrames, 3);
  assert.equal(chairEntry.hitFrame, 1);
  assert.deepEqual(chairEntry.frameDurations, [...NINJA_CHAIR_FRAME_DURATIONS]);
  assert.equal(chairEntry.width, 1680);
  assert.equal(chairEntry.height, 400);
});

test('Ninja con Pipe resuelve ninja_pipe_attack (3 frames, tubazo ígneo ascendente) sin alterar Gymrat, Santa, bots ni otras armas de 2 manos', () => {
  const ninjaPipe = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Pipe,
    faction: BotFaction.Ninja,
    hasAxeSheetLoaded: true,
    hasBatSheetLoaded: true,
    hasLeadPipeSheetLoaded: true,
    hasHammerSheetLoaded: true,
    hasChainsawSheetLoaded: true,
    hasChainSheetLoaded: true,
    hasFlagpoleSheetLoaded: true,
    hasChairSheetLoaded: true,
    hasPipeSheetLoaded: true,
  });
  assert.equal(ninjaPipe.isUniquePipe, true);
  assert.equal(ninjaPipe.isUniqueLeadPipe, false);
  assert.equal(ninjaPipe.isUniqueChair, false);
  assert.equal(ninjaPipe.metaKey, NINJA_PIPE_SHEET_ID);
  assert.equal(ninjaPipe.totalFrames, NINJA_PIPE_TOTAL_FRAMES);
  assert.equal(ninjaPipe.cols, 3);
  assert.equal(ninjaPipe.rows, 1);
  assert.equal(ninjaPipe.hitFrame, NINJA_PIPE_HIT_FRAME);
  assert.equal(ninjaPipe.skipProceduralOverlay, true);
  const expectedRatio =
    (NINJA_PIPE_CELL_W / 210) * (NINJA_PIPE_BASE_CELL_H / NINJA_PIPE_CELL_H);
  assert.ok(Math.abs(ninjaPipe.drawWidthRatio - expectedRatio) < 0.0001);

  const ninjaPillowFallback = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Pillow,
    faction: BotFaction.Ninja,
    hasPipeSheetLoaded: true,
  });
  assert.equal(ninjaPillowFallback.isUniquePipe, false);
  assert.equal(ninjaPillowFallback.metaKey, 'ninja_two_hand_attack');
  assert.equal(ninjaPillowFallback.skipProceduralOverlay, false);

  const gymratPipe = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'gymrat_',
    equippedWeapon: WeaponType.Pipe,
    faction: BotFaction.Gymrat,
    hasPipeSheetLoaded: true,
  });
  assert.equal(gymratPipe.isUniquePipe, false);
  assert.equal(gymratPipe.metaKey, 'gymrat_two_hand_attack');
  assert.equal(gymratPipe.skipProceduralOverlay, false);

  const santaPipe = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'santaclo_',
    equippedWeapon: WeaponType.Pipe,
    faction: BotFaction.Santa,
    hasPipeSheetLoaded: true,
    fallbackTotalFrames: 5,
  });
  assert.equal(santaPipe.isUniquePipe, false);
  assert.equal(santaPipe.metaKey, 'santaclo_two_hand_attack');
  assert.equal(santaPipe.totalFrames, 5);

  const thugPipe = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Pipe,
    faction: BotFaction.Thug,
    fighterName: 'MATÓN',
    hasPipeSheetLoaded: true,
  });
  assert.equal(thugPipe.isUniquePipe, false);

  assert.equal(computeNinjaPipeSwingVelocity(0, true), 0);
  assert.ok(computeNinjaPipeSwingVelocity(1, true) > 190);
  assert.ok(computeNinjaPipeSwingVelocity(1, false) < -190);
  assert.equal(computeNinjaPipeSwingVelocity(2, true), 0);

  const pipeProfile = getNinjaPipeCombatProfile(22);
  assert.ok(pipeProfile.reachX >= 90);
  assert.ok(pipeProfile.baseDamage >= 26);
  assert.ok(pipeProfile.kbX >= 320);
  assert.equal(pipeProfile.causedKnockdown, true);
  assert.equal(pipeProfile.guardBreak, true);
  assert.equal(pipeProfile.prefix, '¡TUBAZO ÍGNEO SHINOBI! ');
  assert.equal(pipeProfile.sparkColor, '#fb923c');

  const metaPath = path.resolve(process.cwd(), 'src/data/frameMeta.json');
  const frameMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Record<
    string,
    { totalFrames: number; hitFrame: number; frameDurations: number[]; width: number; height: number }
  >;
  const pipeEntry = frameMeta[NINJA_PIPE_SHEET_ID];
  assert.ok(pipeEntry);
  assert.equal(pipeEntry.totalFrames, 3);
  assert.equal(pipeEntry.hitFrame, 1);
  assert.deepEqual(pipeEntry.frameDurations, [...NINJA_PIPE_FRAME_DURATIONS]);
  assert.equal(pipeEntry.width, 1440);
  assert.equal(pipeEntry.height, 360);
});

test('Ninja con Bottle resuelve ninja_bottle_attack (3 frames, botellazo shinobi con ruptura) sin alterar Gymrat, Santa, bots ni otras armas de 2 manos', () => {
  const ninjaBottle = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Bottle,
    faction: BotFaction.Ninja,
    hasAxeSheetLoaded: true,
    hasBatSheetLoaded: true,
    hasLeadPipeSheetLoaded: true,
    hasHammerSheetLoaded: true,
    hasChainsawSheetLoaded: true,
    hasChainSheetLoaded: true,
    hasFlagpoleSheetLoaded: true,
    hasChairSheetLoaded: true,
    hasPipeSheetLoaded: true,
    hasBottleSheetLoaded: true,
  });
  assert.equal(ninjaBottle.isUniqueBottle, true);
  assert.equal(ninjaBottle.isUniquePipe, false);
  assert.equal(ninjaBottle.isUniqueChair, false);
  assert.equal(ninjaBottle.metaKey, NINJA_BOTTLE_SHEET_ID);
  assert.equal(ninjaBottle.totalFrames, NINJA_BOTTLE_TOTAL_FRAMES);
  assert.equal(ninjaBottle.cols, 3);
  assert.equal(ninjaBottle.rows, 1);
  assert.equal(ninjaBottle.hitFrame, NINJA_BOTTLE_HIT_FRAME);
  assert.equal(ninjaBottle.skipProceduralOverlay, true);
  const expectedRatio =
    (NINJA_BOTTLE_CELL_W / 210) * (NINJA_BOTTLE_BASE_CELL_H / NINJA_BOTTLE_CELL_H);
  assert.ok(Math.abs(ninjaBottle.drawWidthRatio - expectedRatio) < 0.0001);

  const ninjaPillowFallback = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Pillow,
    faction: BotFaction.Ninja,
    hasBottleSheetLoaded: true,
  });
  assert.equal(ninjaPillowFallback.isUniqueBottle, false);
  assert.equal(ninjaPillowFallback.metaKey, 'ninja_two_hand_attack');
  assert.equal(ninjaPillowFallback.skipProceduralOverlay, false);

  const gymratBottle = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'gymrat_',
    equippedWeapon: WeaponType.Bottle,
    faction: BotFaction.Gymrat,
    hasBottleSheetLoaded: true,
  });
  assert.equal(gymratBottle.isUniqueBottle, false);
  assert.equal(gymratBottle.metaKey, 'gymrat_two_hand_attack');
  assert.equal(gymratBottle.skipProceduralOverlay, false);

  const santaBottle = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'santaclo_',
    equippedWeapon: WeaponType.Bottle,
    faction: BotFaction.Santa,
    hasBottleSheetLoaded: true,
    fallbackTotalFrames: 5,
  });
  assert.equal(santaBottle.isUniqueBottle, false);
  assert.equal(santaBottle.metaKey, 'santaclo_two_hand_attack');
  assert.equal(santaBottle.totalFrames, 5);

  const thugBottle = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Bottle,
    faction: BotFaction.Thug,
    fighterName: 'MATÓN',
    hasBottleSheetLoaded: true,
  });
  assert.equal(thugBottle.isUniqueBottle, false);

  assert.equal(computeNinjaBottleSmashVelocity(0, true), 0);
  assert.ok(computeNinjaBottleSmashVelocity(1, true) > 190);
  assert.ok(computeNinjaBottleSmashVelocity(1, false) < -190);
  assert.equal(computeNinjaBottleSmashVelocity(2, true), 0);

  const bottleProfile = getNinjaBottleCombatProfile(18);
  assert.ok(bottleProfile.reachX >= 85);
  assert.ok(bottleProfile.baseDamage >= 22);
  assert.ok(bottleProfile.kbX >= 280);
  assert.equal(bottleProfile.causedKnockdown, false);
  assert.equal(bottleProfile.guardBreak, true);
  assert.equal(bottleProfile.prefix, '¡BOTELLAZO SHINOBI! ');
  assert.equal(bottleProfile.sparkColor, '#4ade80');

  const metaPath = path.resolve(process.cwd(), 'src/data/frameMeta.json');
  const frameMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Record<
    string,
    { totalFrames: number; hitFrame: number; frameDurations: number[]; width: number; height: number }
  >;
  const bottleEntry = frameMeta[NINJA_BOTTLE_SHEET_ID];
  assert.ok(bottleEntry);
  assert.equal(bottleEntry.totalFrames, 3);
  assert.equal(bottleEntry.hitFrame, 1);
  assert.deepEqual(bottleEntry.frameDurations, [...NINJA_BOTTLE_FRAME_DURATIONS]);
  assert.equal(bottleEntry.width, 1560);
  assert.equal(bottleEntry.height, 360);
});

test('Ninja con Teapot resuelve ninja_teapot_attack (3 frames, greca hirviendo shinobi) sin alterar Gymrat, Santa, bots ni otras armas de 2 manos', () => {
  const ninjaTeapot = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Teapot,
    faction: BotFaction.Ninja,
    hasAxeSheetLoaded: true,
    hasBatSheetLoaded: true,
    hasLeadPipeSheetLoaded: true,
    hasHammerSheetLoaded: true,
    hasChainsawSheetLoaded: true,
    hasChainSheetLoaded: true,
    hasFlagpoleSheetLoaded: true,
    hasChairSheetLoaded: true,
    hasPipeSheetLoaded: true,
    hasBottleSheetLoaded: true,
    hasTeapotSheetLoaded: true,
  });
  assert.equal(ninjaTeapot.isUniqueTeapot, true);
  assert.equal(ninjaTeapot.isUniqueBottle, false);
  assert.equal(ninjaTeapot.isUniquePipe, false);
  assert.equal(ninjaTeapot.metaKey, NINJA_TEAPOT_SHEET_ID);
  assert.equal(ninjaTeapot.totalFrames, NINJA_TEAPOT_TOTAL_FRAMES);
  assert.equal(ninjaTeapot.cols, 3);
  assert.equal(ninjaTeapot.rows, 1);
  assert.equal(ninjaTeapot.hitFrame, NINJA_TEAPOT_HIT_FRAME);
  assert.equal(ninjaTeapot.skipProceduralOverlay, true);
  const expectedRatio =
    (NINJA_TEAPOT_CELL_W / 210) * (NINJA_TEAPOT_BASE_CELL_H / NINJA_TEAPOT_CELL_H);
  assert.ok(Math.abs(ninjaTeapot.drawWidthRatio - expectedRatio) < 0.0001);

  const ninjaPillowFallback = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Pillow,
    faction: BotFaction.Ninja,
    hasTeapotSheetLoaded: true,
  });
  assert.equal(ninjaPillowFallback.isUniqueTeapot, false);
  assert.equal(ninjaPillowFallback.metaKey, 'ninja_two_hand_attack');
  assert.equal(ninjaPillowFallback.skipProceduralOverlay, false);

  const gymratTeapot = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'gymrat_',
    equippedWeapon: WeaponType.Teapot,
    faction: BotFaction.Gymrat,
    hasTeapotSheetLoaded: true,
  });
  assert.equal(gymratTeapot.isUniqueTeapot, false);
  assert.equal(gymratTeapot.metaKey, 'gymrat_two_hand_attack');
  assert.equal(gymratTeapot.skipProceduralOverlay, false);

  const santaTeapot = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'santaclo_',
    equippedWeapon: WeaponType.Teapot,
    faction: BotFaction.Santa,
    hasTeapotSheetLoaded: true,
    fallbackTotalFrames: 5,
  });
  assert.equal(santaTeapot.isUniqueTeapot, false);
  assert.equal(santaTeapot.metaKey, 'santaclo_two_hand_attack');
  assert.equal(santaTeapot.totalFrames, 5);

  const thugTeapot = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Teapot,
    faction: BotFaction.Thug,
    fighterName: 'MATÓN',
    hasTeapotSheetLoaded: true,
  });
  assert.equal(thugTeapot.isUniqueTeapot, false);

  assert.equal(computeNinjaTeapotSplashVelocity(0, true), 0);
  assert.ok(computeNinjaTeapotSplashVelocity(1, true) > 190);
  assert.ok(computeNinjaTeapotSplashVelocity(1, false) < -190);
  assert.equal(computeNinjaTeapotSplashVelocity(2, true), 0);

  const teapotProfile = getNinjaTeapotCombatProfile(15);
  assert.ok(teapotProfile.reachX >= 92);
  assert.ok(teapotProfile.baseDamage >= 18);
  assert.ok(teapotProfile.kbX >= 240);
  assert.equal(teapotProfile.causedKnockdown, false);
  assert.equal(teapotProfile.guardBreak, true);
  assert.equal(teapotProfile.prefix, '¡GRECA HIRVIENDO SHINOBI! ');
  assert.equal(teapotProfile.sparkColor, '#fb923c');

  const metaPath = path.resolve(process.cwd(), 'src/data/frameMeta.json');
  const frameMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Record<
    string,
    { totalFrames: number; hitFrame: number; frameDurations: number[]; width: number; height: number }
  >;
  const teapotEntry = frameMeta[NINJA_TEAPOT_SHEET_ID];
  assert.ok(teapotEntry);
  assert.equal(teapotEntry.totalFrames, 3);
  assert.equal(teapotEntry.hitFrame, 1);
  assert.deepEqual(teapotEntry.frameDurations, [...NINJA_TEAPOT_FRAME_DURATIONS]);
  assert.equal(teapotEntry.width, 1680);
  assert.equal(teapotEntry.height, 360);
});

test('Ninja con Pillow resuelve el set exclusivo ninja_pillow_attack de 3 frames con impacto en frame 1 sin afectar a Gymrat ni Santa', () => {
  const ninjaPillow = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Pillow,
    faction: BotFaction.Ninja,
    hasPillowSheetLoaded: true,
  });
  assert.equal(ninjaPillow.isUniquePillow, true);
  assert.equal(ninjaPillow.isUniqueTeapot, false);
  assert.equal(ninjaPillow.isUniqueBottle, false);
  assert.equal(ninjaPillow.metaKey, NINJA_PILLOW_SHEET_ID);
  assert.equal(ninjaPillow.totalFrames, NINJA_PILLOW_TOTAL_FRAMES);
  assert.equal(ninjaPillow.hitFrame, NINJA_PILLOW_HIT_FRAME);
  assert.equal(ninjaPillow.skipProceduralOverlay, true);
  assert.ok(ninjaPillow.lungeVelocityX >= 200);
  assert.ok(
    Math.abs(
      ninjaPillow.drawWidthRatio -
        (NINJA_PILLOW_CELL_W / 210) * (NINJA_PILLOW_BASE_CELL_H / NINJA_PILLOW_CELL_H)
    ) < 1e-6
  );

  const ninjaPillowNoSheet = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Pillow,
    faction: BotFaction.Ninja,
    hasPillowSheetLoaded: false,
  });
  assert.equal(ninjaPillowNoSheet.isUniquePillow, false);
  assert.equal(ninjaPillowNoSheet.metaKey, 'ninja_two_hand_attack');
  assert.equal(ninjaPillowNoSheet.skipProceduralOverlay, false);

  const gymratPillow = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'gymrat_',
    equippedWeapon: WeaponType.Pillow,
    faction: BotFaction.Gymrat,
    hasPillowSheetLoaded: true,
  });
  assert.equal(gymratPillow.isUniquePillow, false);
  assert.equal(gymratPillow.metaKey, 'gymrat_two_hand_attack');
  assert.equal(gymratPillow.skipProceduralOverlay, false);

  const santaPillow = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'santaclo_',
    equippedWeapon: WeaponType.Pillow,
    faction: BotFaction.Santa,
    hasPillowSheetLoaded: true,
    fallbackTotalFrames: 5,
  });
  assert.equal(santaPillow.isUniquePillow, false);
  assert.equal(santaPillow.metaKey, 'santaclo_two_hand_attack');
  assert.equal(santaPillow.totalFrames, 5);

  const thugPillow = resolveNinjaTwoHandAnimSpec({
    charPrefix: 'ninja_',
    equippedWeapon: WeaponType.Pillow,
    faction: BotFaction.Thug,
    fighterName: 'MATÓN',
    hasPillowSheetLoaded: true,
  });
  assert.equal(thugPillow.isUniquePillow, false);

  assert.equal(computeNinjaPillowSmashVelocity(0, true), 0);
  assert.ok(computeNinjaPillowSmashVelocity(1, true) > 200);
  assert.ok(computeNinjaPillowSmashVelocity(1, false) < -200);
  assert.equal(computeNinjaPillowSmashVelocity(2, true), 0);

  const pillowProfile = getNinjaPillowCombatProfile();
  assert.ok(pillowProfile.reachX >= 92);
  assert.equal(pillowProfile.baseDamage, 0);
  assert.equal(pillowProfile.allowZeroDamage, true);
  assert.ok(pillowProfile.kbX >= 520);
  assert.equal(pillowProfile.causedKnockdown, true);
  assert.equal(pillowProfile.guardBreak, true);
  assert.equal(pillowProfile.prefix, '¡ALMOHADAZO SHINOBI! ');
  assert.equal(pillowProfile.sparkColor, '#f8fafc');

  const metaPath = path.resolve(process.cwd(), 'src/data/frameMeta.json');
  const frameMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Record<
    string,
    { totalFrames: number; hitFrame: number; frameDurations: number[]; width: number; height: number }
  >;
  const pillowEntry = frameMeta[NINJA_PILLOW_SHEET_ID];
  assert.ok(pillowEntry);
  assert.equal(pillowEntry.totalFrames, 3);
  assert.equal(pillowEntry.hitFrame, 1);
  assert.deepEqual(pillowEntry.frameDurations, [...NINJA_PILLOW_FRAME_DURATIONS]);
  assert.equal(pillowEntry.width, 1620);
  assert.equal(pillowEntry.height, 320);
});
