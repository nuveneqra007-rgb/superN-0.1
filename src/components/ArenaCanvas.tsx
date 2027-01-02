// =============================================================
// ArenaCanvas.tsx — Motor de renderizado y loop de juego 60Hz
// Soporte multiescenario con 3 mundos y mecánicas interactivas
// =============================================================

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { BotFaction, getBotArchetype, BotSlotConfig, CANONICAL_BOT_FACTIONS, BotAIType, MAX_BOTS } from '../game/BotData';
import { BotAI, BotAIState, createBotFSMData, BotFSMData } from '../game/BotFSM';
import { BotInstance } from '../game/BotInstance';
import { CombatSystem, HitResult } from '../game/CombatSystem';
import {
  CLASH_PAIR_COOLDOWN_TICKS,
  createMeleeClashScratch,
  createMeleeCriticalScratch,
  createProjectileHitZoneScratch,
  DODGE_FX_COOLDOWN_TICKS,
  evaluateMeleeClashInto,
  evaluateMeleeCriticalInto,
  evaluateProjectileHitZoneInto,
  HEADSHOT_COOLDOWN_TICKS,
  makeFighterPairKey,
  type MeleeClashResult,
  type MeleeCriticalResult,
  type ProjectileHitZoneParams,
  type ProjectileHitZoneResult,
} from '../game/CombatPrecision';
import { GameConstants } from '../game/GameConstants';
import { PhysicsRect, PhysicsStep, separateOverlappingFighters } from '../game/PhysicsStep';
import { PlayerFSM } from '../game/PlayerFSM';
import {
  clearFighterLockedAim,
  isAimPersistableWeapon,
  lockFighterAim,
  resolveEffectiveAimState,
  shouldReleaseLockedAim,
} from '../game/AimPersistence';
import { createPlayerState, PlayerFSMState, PlayerState, WeaponSlotType, PlayerInventory } from '../game/PlayerState';
import { getWeapon, isBladeWeapon, isOneHandWeapon, isOneHandBladeWeapon, isOneHandBluntWeapon, isPistolWeapon, isRifleWeapon, isSwordWeapon, isThrowableWeapon, isTwoHandWeapon, isAutomaticFirearm, isBallisticAutoFirearm, getAutoFireIntervalTicks, SpawnableWeaponsList, WeaponCategory, WeaponDatabase, WeaponType, getWeaponStunData, slotForWeapon, WeaponSlot, getWeaponGrip, getWeaponHitFrame, getWeaponSoundProfile } from '../game/WeaponData';
import { PlayerController, PlayerInput, PlayerState as ControllerState, PLAYER_CONFIG } from '../game/PlayerController';
import { sounds } from '../game/SoundEffects';
import { getWorldConfig, WorldConfig, HazardCfg, PlatformRect } from '../game/WorldData';
import {
  CAMPAIGN_WORLDS,
  CampaignBossSpec,
  CampaignEnemySpec,
  filterCampaignEnemyBots,
  getCampaignBossMaxHealth,
  getCampaignEnemyMaxHealth,
  getCampaignWorldByIndex,
  isCampaignDefeated,
  recordCampaignDefeat,
  recordCampaignVictory,
} from '../game/CampaignData';
import {
  COOP_INTERMISSION_TICKS,
  COOP_REINFORCEMENT_COOLDOWN_TICKS,
  COOP_WAVE_START_INVULN_TICKS,
  computeCoopProtagonistBuffs,
  computeCoopWaveHealHealth,
  getCoopGlobalShotStaggerTicks,
  getCoopMaxSimultaneous,
  getCoopSlotCooldownOffset,
  getCoopWaveBotCount,
  getCoopWaveBotSpec,
  getCoopWaveDifficulty,
  getCoopWaveStatMultipliers,
  isCoopWaveCompleted,
  splitCoopWaveDeployment,
} from '../game/CoopHordeBalance';
import { GameMode } from './ModeSelectScreen';
import { FighterBar, FighterBarData, FighterSlotInfo, SHOW_ENERGY_BAR } from './FighterBar';
import { useMobileDevice } from '../hooks/useMobileDevice';
import { MobileDirectAimPayload, MobilePSPControls } from './MobilePSPControls';
import { getFighterSheetConfig, FighterSheetConfig, getCharacterDefByFaction, getUniformScaleConfig, UniformScaleAnchor, frameMetaData, getCharacterHandProfile } from '../game/CharacterData';
import { renderEquippedWeaponIdle, renderWeaponAtHand, renderWeaponWithKinematics } from '../game/WeaponRenderer';
import { renderDebugOverlayBanner, renderFighterDebugOverlay } from '../game/fighter/debugOverlay';
import {
  computeLayeredNinjaFirearmAnchorsWorld,
  isLayeredNinjaFirearm,
  LAYERED_FIREARM_PACKS,
  renderLayeredNinjaFirearm,
  resolveNinjaAimBodyFrame,
  resolveNinjaFirearmArmFrame,
} from '../game/fighter/layeredRenderer';
import { type BotSpriteSlug, getBotSpriteSlug } from '../game/fighter/botSpritePack';
import {
  computeBotRigbyMuzzleWorld,
  getBotRigbyAnimFramesForSlug,
  getBotRigbyFeetLocalY,
  preloadBotRigbySheet,
  renderBotRigby,
  renderDeadBotRigby,
  resolveBotRigbyAnim,
  resolveBotRigbyAttackAnim,
  sampleBotRigbyWeaponTipInto,
  type SampleBotRigbyWeaponTipParams,
  selectBotRigbyFrameIndex,
  stepBotRigbyAction,
} from '../game/fighter/botRigbyRenderer';
import {
  computePlayerRigbyMuzzleWorld,
  getPlayerRigbyAnimFrames,
  getPlayerRigbyFeetLocalY,
  preloadPlayerRigbySheet,
  renderDeadPlayerRigby,
  renderPlayerRigby,
  resolvePlayerRigbyAnim,
  samplePlayerRigbyWeaponTipInto,
  type SamplePlayerRigbyWeaponTipParams,
  selectPlayerRigbyFrameIndex,
  toPlayerRigbySlug,
} from '../game/fighter/playerRigbyRenderer';
import {
  advanceLocomotionPhase,
  getBotLocomotionProfile,
  getPlayerLocomotionProfile,
} from '../game/fighter/LocomotionPhase';
import {
  FighterDynamicsStore,
  getFighterMassKg,
  StepFighterDynamicsInput,
} from '../game/fighter/FighterLiveDynamics';
import {
  CombatFXStore,
  renderCombatFXEmissives,
  renderCombatFXTrails,
  type StepFighterCombatInput,
} from '../game/fighter/CombatFX';
import {
  ClothSecondaryMotionStore,
  renderClothSecondaryMotion,
  type StepClothInput,
} from '../game/fighter/ClothSecondaryMotion';
import {
  FighterExpressionStore,
  type FighterMatchPhase,
  type StepFighterExpressionInput,
} from '../game/fighter/FighterExpression';
import {
  ArticulatedDeathStore,
  renderArticulatedDeathWorldFX,
  type StepArticulatedDeathInput,
} from '../game/fighter/ArticulatedDeath';
import {
  computeGroundedShadowInto,
  createGroundedShadowScratch,
  drawGroundedShadow,
  GroundedShadowGeometry,
  GroundedShadowParams,
} from '../game/fighter/GroundedShadow';
import {
  MAX_SHELL_CASINGS,
  MOBILE_MAX_SHELL_CASINGS,
  renderShellCasings,
  ShellCasing,
  spawnShellCasing,
  stepShellCasings,
} from '../game/fighter/shellCasings';
import {
  MAX_MUZZLE_FLASHES,
  MuzzleFlashEffect,
  renderBallisticProjectile,
  renderMuzzleFlashes,
  spawnMuzzleFlash,
  stepMuzzleFlashes,
} from '../game/fighter/ballisticsRenderer';
import {
  computeCalibratedHitStop,
  computeFirearmCameraKick,
  computeFlinchTransform,
} from '../game/fighter/feelConfig';
import {
  clampAimAngle,
  computeBowChargeMetrics,
  computeWeaponKinematics,
  computeWeaponMuzzleWorld,
  getOneHandMeleeSwingAngle,
  getThrowUpHandPose,
  getTwoHandHeavySwingAngle,
} from '../game/WeaponKinematics';
import { fireWeaponProjectiles, FiredProjectileSpec } from '../game/WeaponFireSystem';
import {
  drawWeaponSprite,
  hasWeaponAtlasFrame,
  isWeaponSpriteDrawable,
  preloadWeaponsAtlas,
} from '../game/render/WeaponAtlas';
import { RenderSurface } from '../game/render/RenderSurface';
import {
  buildCompositorFramePayload,
  WorldPointLight,
  WorldSmokeCircle,
} from '../game/render/webgl/BiomeLighting';
import {
  GrenadeType,
  GrenadeConfig,
  GRENADE_DATABASE,
  GRENADE_MAX_CAPACITY,
  GRENADE_INITIAL_COUNT,
  ALL_GRENADE_TYPES,
  GrenadeInventory,
  createGrenadeInventory,
  getTotalGrenades,
  canAddGrenade,
  addGrenades,
  cycleGrenadeType,
  consumeGrenade,
  GrenadePickupEntity,
} from '../game/GrenadeSystem';
import { CONTROLS, isAnyPressed, CONTROLS_TEXT } from '../game/Controls';
import { ArsenalView } from './ArsenalView';
import {
  getBotWeaponMastery,
  isProjectileThreatening,
  selectBestWorldWeaponForBot,
} from '../game/BotTactics';
import {
  CombatMetricsTracker,
  KillfeedEntry,
  RoundSummarySnapshot,
  formatWeaponKillLabel,
} from '../game/CombatMetrics';
import { ArenaLiveOverlays, MatchScoreboard } from './MatchScoreboard';
import {
  GameSettings,
  computeArenaCameraTransform,
  createDefaultGameSettings,
  loadGameSettings,
  saveGameSettings,
} from '../game/GameSettings';
import {
  NINJA_AXE_SHEET_URL,
  NINJA_BATON_SHEET_URL,
  NINJA_BAT_SHEET_URL,
  NINJA_BOTTLE_SHEET_URL,
  NINJA_CHAINSAW_SHEET_URL,
  NINJA_CHAIN_SHEET_URL,
  NINJA_CHAIR_SHEET_URL,
  NINJA_CUESTICK_SHEET_URL,
  NINJA_FLAGPOLE_SHEET_URL,
  NINJA_HAMMER_SHEET_URL,
  NINJA_KNIFE_SHEET_URL,
  NINJA_LEADPIPE_SHEET_URL,
  NINJA_MACHETE_SHEET_URL,
  NINJA_PILLOW_SHEET_URL,
  NINJA_PIPE_SHEET_URL,
  NINJA_SHOCKBATON_SHEET_URL,
  NINJA_TEAPOT_SHEET_URL,
  NINJA_UNARMED_SHEET_URL,
  NINJA_WHIP_SHEET_URL,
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
  isNinjaFighterIdentity,
  resolveNinjaOneHandAnimSpec,
  resolveNinjaTwoHandAnimSpec,
  resolveNinjaUnarmedAnimSpec,
} from '../game/NinjaMacheteAnim';
import { SettingsModal } from './SettingsModal';
import { MobileHudEditor } from './MobileHudEditor';
import {
  renderMapStaticToCache,
  renderMapAmbientLayer,
  renderPixelCrate,
  renderPixelBarrel,
} from '../game/world/mapRenderer';
import {
  EmissiveFighterSnapshot,
  renderFighterEmissives,
} from '../game/render/FighterEmissives';

export interface TutorialStepInfo {
  title: string;
  description: string;
  goalText: string;
}

export const PRACTICE_TUTORIAL_STEPS: TutorialStepInfo[] = [
  {
    title: 'MOVIMIENTO',
    description: 'PC: Usa A/D o Flechas (Shift = correr). Móvil: Desliza el stick izquierdo (al borde corres, abajo te agachas).',
    goalText: 'Muévete a izquierda y derecha para continuar.',
  },
  {
    title: 'SALTO Y PLATAFORMAS',
    description: 'PC: Pulsa W, Flecha Arriba o Espacio. Móvil: Pulsa el botón Salto en el arco derecho.',
    goalText: 'Salta para alcanzar una plataforma elevada.',
  },
  {
    title: 'RODADA EVASIVA (ROLL)',
    description: 'PC: Pulsa Abajo + Dirección (S + A/D). Móvil: Toca el botón Roll encima del stick izquierdo para esquivar con invulnerabilidad.',
    goalText: 'Ejecuta una rodada evasiva.',
  },
  {
    title: 'COMBATE CUERPO A CUERPO',
    description: 'PC: Pulsa N varias veces para encadenar el combo de 3 golpes. Móvil: Toca el botón Melee a la izquierda de Fuego.',
    goalText: 'Golpea al Dummy de entrenamiento para continuar.',
  },
  {
    title: 'ARMERÍA DE PRÁCTICA',
    description: 'Acércate al estante de armas de la izquierda y pulsa [E] en PC o el botón Arma (⇄) en móvil para equipar cualquier arma.',
    goalText: 'Abre el estante de armas y equipa un arma.',
  },
  {
    title: 'APUNTADO Y DISPARO 360°',
    description: 'PC: Tap M dispara recto; mantén M + flechas para apuntar. Móvil: Tap en Fuego·Mira dispara; arrastra para apuntar 360° sin dejar de moverte (borde = ráfaga).',
    goalText: 'Dispara al dummy con tu arma equipada.',
  },
  {
    title: 'EXPLOSIVOS TÁCTICOS',
    description: 'PC: Pulsa Coma (,) o L para lanzar granadas/Molotov/C4. Móvil: Toca el botón Bomba arriba de Fuego.',
    goalText: 'Lanza una granada o explosivo.',
  },
  {
    title: 'ENTRENAMIENTO LIBRE',
    description: '¡Listo! Abre Pausa [ESC] en cualquier momento para ver Controles, ajustar Sensibilidad/HUD o cambiar la IA del Dummy.',
    goalText: '¡Entrenamiento libre disponible!',
  },
];

export const ENGINE_MAX_BOTS = MAX_BOTS;
export const START_WITH_GRENADES = false;

// El Ninja usa el combo real Taijutsu Shinobi de 3 golpes (ninja_melee 6×3) en lugar del bucle único antiguo
const USE_LEGACY_SINGLE_UNARMED: boolean = false;

export const getPlayerFactionPortrait = (faction: BotFaction | string): string => {
  const charDef = getCharacterDefByFaction(faction);
  if (charDef?.portraitUrl) return charDef.portraitUrl;
  const arch = getBotArchetype(faction as BotFaction);
  return arch?.spriteUrl || '/assets/sprites/player/ninja.png';
};

export const getPlayerFactionColor = (faction: BotFaction | string): string => {
  const charDef = getCharacterDefByFaction(faction);
  if (charDef?.accentColor) return charDef.accentColor;
  return '#38bdf8';
};

export const getGrenadeIconUrl = (gType: GrenadeType): string => {
  return GRENADE_DATABASE[gType]?.iconUrl || '/assets/weapons/Grenade.png';
};

export const getWeaponIconUrl = (wType: WeaponType): string => {
  if (wType === WeaponType.Fists) return '/assets/weapons/Fist.png';
  const w = getWeapon(wType);
  return w?.iconUrl || '/assets/weapons/Fist.png';
};

/**
 * Calcula los puntos de spawn para todos los luchadores (J1 + N bots).
 * Si el mundo tiene suficientes puntos, los usa directamente.
 * Si hay más luchadores que puntos de spawn, los reparte equiespaciadamente sobre el suelo,
 * garantizando una distancia mínima de al menos 80px entre cada dos luchadores.
 */
export const computeFighterSpawns = (
  worldCfg: WorldConfig,
  totalFighters: number
): Array<{ x: number; y: number }> => {
  if (worldCfg.spawns.length >= totalFighters) {
    return worldCfg.spawns.slice(0, totalFighters);
  }

  const groundY = worldCfg.spawns[0]?.y ?? 460;
  const leftMargin = 120;
  const rightMargin = 840;
  const availableWidth = rightMargin - leftMargin;
  const step = availableWidth / Math.max(1, totalFighters - 1);

  const spawns: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < totalFighters; i++) {
    spawns.push({
      x: Math.round(leftMargin + i * step),
      y: groundY,
    });
  }
  return spawns;
};

export const buildFighterBarData = (
  fighter: PlayerState,
  color: string,
  portrait: string | undefined,
  score: number,
  grenades: GrenadeInventory
): FighterBarData => {
  const inv = fighter.inventory;
  const isAlive = fighter.isAlive;
  const activeSlot = inv
    ? inv.activeSlot
    : (() => {
        const wSlot = slotForWeapon(fighter.equippedWeapon);
        if (wSlot === 'handgun') return 'handgun' as const;
        if (wSlot === 'primary') return 'primary' as const;
        if (wSlot === 'throwable') return 'throwable' as const;
        return 'melee' as const;
      })();

  let meleeSlot: FighterSlotInfo;
  let handgunSlot: FighterSlotInfo;
  let primarySlot: FighterSlotInfo;

  if (inv) {
    meleeSlot = {
      weaponType: inv.melee,
      iconUrl: getWeaponIconUrl(inv.melee),
      isEmpty: false,
    };
    handgunSlot = inv.handgun
      ? {
          weaponType: inv.handgun.type,
          iconUrl: getWeaponIconUrl(inv.handgun.type),
          ammo: inv.activeSlot === 'handgun' ? fighter.ammo : inv.handgun.ammo,
          isEmpty: false,
        }
      : {
          iconUrl: '',
          isEmpty: true,
        };
    primarySlot = inv.primary
      ? {
          weaponType: inv.primary.type,
          iconUrl: getWeaponIconUrl(inv.primary.type),
          ammo: inv.activeSlot === 'primary' ? fighter.ammo : inv.primary.ammo,
          isEmpty: false,
        }
      : {
          iconUrl: '',
          isEmpty: true,
        };
  } else {
    const wSlot = slotForWeapon(fighter.equippedWeapon);
    if (wSlot === 'handgun') {
      meleeSlot = { weaponType: WeaponType.Fists, iconUrl: '/assets/weapons/Fist.png', isEmpty: false };
      handgunSlot = {
        weaponType: fighter.equippedWeapon,
        iconUrl: getWeaponIconUrl(fighter.equippedWeapon),
        ammo: fighter.ammo,
        isEmpty: false,
      };
      primarySlot = { iconUrl: '', isEmpty: true };
    } else if (wSlot === 'primary') {
      meleeSlot = { weaponType: WeaponType.Fists, iconUrl: '/assets/weapons/Fist.png', isEmpty: false };
      handgunSlot = { iconUrl: '', isEmpty: true };
      primarySlot = {
        weaponType: fighter.equippedWeapon,
        iconUrl: getWeaponIconUrl(fighter.equippedWeapon),
        ammo: fighter.ammo,
        isEmpty: false,
      };
    } else if (wSlot === 'throwable') {
      meleeSlot = { weaponType: WeaponType.Fists, iconUrl: '/assets/weapons/Fist.png', isEmpty: false };
      handgunSlot = { iconUrl: '', isEmpty: true };
      primarySlot = { iconUrl: '', isEmpty: true };
    } else {
      meleeSlot = {
        weaponType: fighter.equippedWeapon,
        iconUrl: getWeaponIconUrl(fighter.equippedWeapon),
        isEmpty: false,
      };
      handgunSlot = { iconUrl: '', isEmpty: true };
      primarySlot = { iconUrl: '', isEmpty: true };
    }
  }

  const gActive = grenades.activeType;
  const gCount = grenades.ammo[gActive] || 0;
  const totalG = getTotalGrenades(grenades);
  const throwableSlot: FighterSlotInfo = {
    weaponType: gActive,
    iconUrl: getGrenadeIconUrl(gActive),
    count: gCount,
    isEmpty: totalG <= 0 && gCount <= 0,
  };

  return {
    id: fighter.id,
    name: fighter.name,
    color,
    portrait,
    health: fighter.health,
    maxHealth: fighter.maxHealth,
    energy: fighter.stamina,
    isAlive,
    score,
    activeSlot,
    slots: {
      melee: meleeSlot,
      handgun: handgunSlot,
      primary: primarySlot,
      throwable: throwableSlot,
    },
  };
};

interface ArenaCanvasProps {
  gameMode?: GameMode;
  playerFaction?: BotFaction;
  p2Faction?: BotFaction;
  botFaction: BotFaction;
  botSlots?: BotSlotConfig[];
  maxRounds: number;
  worldId?: string;
  campaignWorldIndex?: number;
  onCampaignNextWorld?: (nextWorldIndex: number) => void;
  onExitToMenu: () => void;
  onMatchComplete?: (playerWon: boolean) => void;
}

/**
 * Interfaz unificada de Spritesheets por Facción / Personaje.
 * Lee única y exclusivamente desde CharacterData.ts y WeaponData.ts como Fuente Única de Verdad (Fase 2).
 */
export type SpritesheetDef = FighterSheetConfig;

export function getCharacterSpritesheetDef(faction?: BotFaction | string): FighterSheetConfig {
  return getFighterSheetConfig(faction || BotFaction.Ninja);
}

/**
 * Función de renderizado inteligente con corrección de escala uniforme y anclaje de pivote:
 * Si la hoja de sprites fue renderizada a una escala menor (ej. animaciones de disparo con armas de 2 manos),
 * aplica el factor de escala uniforme para igualar exactamente la altura de la animación base (idle/walk),
 * y ancla los pies en la línea del suelo para mantener la cabeza y los pies estables sin saltos visuales.
 */
export function drawSheetFrame(
  ctx: CanvasRenderingContext2D,
  sheetImg: HTMLImageElement,
  sheetId: string,
  frameIndex: number,
  fallbackCols: number,
  fallbackRows: number,
  drawX: number,
  drawY: number,
  charW: number,
  charH: number
): void {
  const sheetMeta = (frameMetaData as Record<string, any>)[sheetId];
  const uniformCfg = getUniformScaleConfig(sheetId);

  if (sheetMeta && sheetMeta.frames && sheetMeta.frames[frameIndex]) {
    const f = sheetMeta.frames[frameIndex];
    const cellW = f.cellW || Math.floor(sheetImg.naturalWidth / (fallbackCols || 1)) || 1;
    const cellH = f.cellH || Math.floor(sheetImg.naturalHeight / (fallbackRows || 1)) || 1;
    const scaleX = charW / cellW;
    const scaleY = charH / cellH;

    if (uniformCfg) {
      // 1. Escalado Uniforme (ancho y alto proporcionales para no deformar píxeles)
      const uScale = uniformCfg.scaleFactor;
      const destW = f.w * scaleX * uScale;
      const destH = f.h * scaleY * uScale;

      // 2. Anclaje del Pivote vertical (los pies permanecen fijos en el suelo o conservan su elevación aérea relativa a groundY)
      const targetGroundY = drawY + charH * uniformCfg.feetYRatio;
      let destY: number;
      if (uniformCfg.preserveCellOffsetY) {
        const cellGroundY = f.groundY ?? cellH;
        const localBottom = (f.y - f.cellY) + f.h;
        const destBottom = targetGroundY - (cellGroundY - localBottom) * scaleY * uScale;
        destY = destBottom - destH;
      } else {
        destY = targetGroundY - destH;
      }

      // 3. Alineación horizontal (los pies y centro de masa quedan alineados con el centro x=0)
      let destX: number;
      if (uniformCfg.feetCenterXInCell !== undefined) {
        const localX = f.x - f.cellX;
        const offsetFromCenter = uniformCfg.feetCenterXInCell - localX;
        destX = 0 - offsetFromCenter * scaleX * uScale;
      } else {
        destX = drawX + (f.x - f.cellX) * scaleX * uScale;
      }

      ctx.drawImage(sheetImg, f.x, f.y, f.w, f.h, destX, destY, destW, destH);
    } else {
      const destW = f.w * scaleX;
      const destH = f.h * scaleY;
      const destX = drawX + (f.x - f.cellX) * scaleX;
      const destY = drawY + (f.y - f.cellY) * scaleY;
      ctx.drawImage(sheetImg, f.x, f.y, f.w, f.h, destX, destY, destW, destH);
    }
  } else {
    const cols = fallbackCols || 1;
    const rows = fallbackRows || 1;
    const frameW = sheetImg.naturalWidth / cols;
    const frameH = sheetImg.naturalHeight / rows;
    const safeFrame = Math.max(0, Math.min(cols * rows - 1, frameIndex));
    const col = safeFrame % cols;
    const row = Math.floor(safeFrame / cols);

    if (uniformCfg) {
      const uScale = uniformCfg.scaleFactor;
      const destW = charW * uScale;
      const destH = charH * uScale;
      const targetGroundY = drawY + charH * uniformCfg.feetYRatio;
      const destY = targetGroundY - destH;
      const destX = drawX - (destW - charW) / 2;
      ctx.drawImage(sheetImg, col * frameW, row * frameH, frameW, frameH, destX, destY, destW, destH);
    } else {
      ctx.drawImage(sheetImg, col * frameW, row * frameH, frameW, frameH, drawX, drawY, charW, charH);
    }
  }
}

/**
 * Obtiene la duración exacta en ticks de un frame según frameMeta.json (Fase 3):
 * Permite que los golpes pesados de Santa se sientan lentos y contundentes,
 * y los ataques con espadas y armas rápidas se sientan veloces y ágiles.
 */
export function getFrameDuration(sheetId: string, frameIndex: number, defaultTicks: number = 4): number {
  const meta = (frameMetaData as Record<string, any>)[sheetId];
  if (meta?.frameDurations && meta.frameDurations[frameIndex] !== undefined) {
    return meta.frameDurations[frameIndex];
  }
  if (meta?.frames && meta.frames[frameIndex]?.durationTicks !== undefined) {
    return meta.frames[frameIndex].durationTicks;
  }
  return defaultTicks;
}

interface ProjectileEntity extends FiredProjectileSpec {
  isMolotov?: boolean;
  isThrowable?: boolean;
  fuseTicks?: number;
  isStuck?: boolean;
  stuckSurface?: 'floor' | 'wall' | 'ceiling';
}

interface SmokeCloudEntity {
  id: number;
  x: number;
  y: number;
  radius: number;
  remainingTicks: number;
  maxTicks: number;
}

interface WorldWeaponEntity {
  id: number;
  weaponType: WeaponType;
  x: number;
  y: number;
  baseY: number;
  bobTicks: number;
  spawnSlotIndex?: number; // Índice del punto de spawn designado que generó esta arma
  ageTicks?: number;
  maxLifeTicks?: number; // Ticks antes de desaparecer si nadie la recoge (armas caídas/cajas)
  pickupCooldownTicks?: number; // Cooldown breve al soltar para no re-recogerla al instante
  ammo?: number; // Munición conservada si fue soltada
}

/**
 * Representa el estado y ciclo de vida de un punto de spawn designado en el mapa.
 * Permite que cada punto controle su propio ciclo de sustitución garantizando
 * que nunca se solapen o acumulen armas en la misma ubicación.
 */
interface WeaponSpawnSlot {
  slotIndex: number;
  x: number;
  y: number;
  currentWeaponId: number | null; // ID del arma actual en este punto (null si ya fue recogida)
  timer: number;                  // Contador de ticks para el siguiente ciclo de reemplazo
  spawnInterval: number;          // Ticks totales requeridos para el reemplazo
  lastWeaponType?: WeaponType;    // Último tipo de arma generada para promover variedad
}

interface MedkitEntity {
  id: number;
  x: number;
  y: number;
  baseY: number;
  bobTicks: number;
}

interface DestructibleCrateEntity {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  health: number;
  maxHealth: number;
  vx?: number;
  vy?: number;
}

interface ExplosiveBarrelEntity {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  health: number;
  maxHealth: number;
  vx?: number;
  vy?: number;
  lastHitterId?: number;
}

interface ConveyorEntity {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  direction: 'left' | 'right';
}

interface HydraulicPressEntity {
  id: string;
  x: number;
  baseY: number;
  currentY: number;
  w: number;
  h: number;
  tick: number;
  cycle: number;
  maxDrop: number;
  crushDamage: number;
  hasSlammedThisCycle: boolean;
}

interface FireZone {
  x: number;
  y: number;
  radius: number;
  remainingTicks: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatingText {
  id: number;
  text: string;
  x: number;
  y: number;
  color: string;
  life: number;
}

export const ArenaCanvas: React.FC<ArenaCanvasProps> = ({
  gameMode = 'vsBot',
  playerFaction = BotFaction.Assassin,
  p2Faction,
  botFaction,
  botSlots,
  maxRounds,
  worldId = 'classic',
  campaignWorldIndex,
  onCampaignNextWorld,
  onExitToMenu,
  onMatchComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Dimensiones de la arena
  const ARENA_WIDTH = 960;
  const ARENA_HEIGHT = 540;

  const isCampaignMode = gameMode === 'campaign' || gameMode === 'campaignCoop';
  const isCoopCampaign = gameMode === 'campaignCoop';
  const isTwoPlayerLocal = gameMode === 'local1v1' || gameMode === 'coop' || isCoopCampaign;
  const isCoopAlliesMode = gameMode === 'coop' || isCoopCampaign;
  const resolvedP2Faction = isCoopCampaign
    ? (p2Faction || botFaction || BotFaction.Gymrat)
    : (botFaction || BotFaction.Ninja);

  const campaignWorld =
    isCampaignMode ? getCampaignWorldByIndex(campaignWorldIndex ?? 0) : null;
  const playerArch = getBotArchetype(playerFaction);
  const firstSlotFaction = (botSlots && botSlots.length > 0 && botSlots[0].faction !== 'RANDOM')
    ? (botSlots[0].faction as BotFaction)
    : botFaction;
  const effectiveBotFaction = isCoopCampaign ? resolvedP2Faction : firstSlotFaction;
  const botArch = getBotArchetype(effectiveBotFaction);
  const currentWorld = getWorldConfig(worldId);

  // React state for HUD
  const [hudState, setHudState] = useState({
    p1Health: 100,
    p1MaxHealth: 100,
    p1Stamina: 100,
    p1Weapon: WeaponType.Fists,
    p1Ammo: 0,
    p1MaxAmmo: -1,
    p1GrenadeType: GrenadeType.Frag,
    p1GrenadeCount: START_WITH_GRENADES ? 3 : 0,
    p1GrenadeTotal: START_WITH_GRENADES ? 3 : 0,
    p1GrenadeMax: GRENADE_MAX_CAPACITY,
    botHealth: botArch.maxHealth,
    botMaxHealth: botArch.maxHealth,
    botWeapon: WeaponType.Fists,
    botAmmo: 0,
    botGrenadeType: GrenadeType.Frag,
    botGrenadeCount: START_WITH_GRENADES ? 3 : 0,
    p2Health: 100,
    p2MaxHealth: 100,
    coopWave: 1,
    aliveEnemies: 2,
    totalWaveBots: 2,
    round: 1,
    maxRounds,
    p1Score: 0,
    botScore: 0,
    announcement: '¡PELEA!',
    isRoundOver: false,
    isMatchOver: false,
    matchWinner: '',
    worldName: currentWorld.name,
    fighters: [] as FighterBarData[],
    roundSummary: null as RoundSummarySnapshot | null,
    matchSummary: null as RoundSummarySnapshot | null,
    playerStreak: 0,
    playerRoundDamage: 0,
    killfeed: [] as KillfeedEntry[],
    campaignStage: 'enemies' as 'enemies' | 'duel_intermission' | 'boss_alert' | 'boss' | 'victory' | 'defeat',
    campaignEnemiesDefeated: 0,
    campaignEnemiesTotal: campaignWorld ? campaignWorld.stageEnemies.length : 0,
    campaignCurrentDuel: 1,
    campaignTotalDuels: campaignWorld ? campaignWorld.stageEnemies.length + 1 : 0,
    campaignNextRivalName: '',
    campaignBoss: null as {
      name: string;
      title: string;
      health: number;
      maxHealth: number;
      weaponName: string;
    } | null,
    campaignOutcome: null as 'world_cleared' | 'campaign_complete' | 'defeat' | null,
    campaignFinalScore: 0,
    campaignCompletedCount: 0,
  });

  const metricsRef = useRef<CombatMetricsTracker>(new CombatMetricsTracker());
  const roundAdvanceTimerRef = useRef<number | null>(null);

  // Esquema de controles en 1v1 Local ('wasd_p1': J1=WASD / J2=Flechas, 'arrows_p1': J1=Flechas / J2=WASD)
  const [controlScheme, setControlScheme] = useState<'wasd_p1' | 'arrows_p1'>('wasd_p1');
  const controlSchemeRef = useRef<'wasd_p1' | 'arrows_p1'>('wasd_p1');
  useEffect(() => {
    controlSchemeRef.current = controlScheme;
  }, [controlScheme]);

  // Detección de dispositivo móvil para controles táctiles PSP y resolución exacta adaptativa
  const { isMobile, isFullscreen, enterFullscreenLandscape, viewportWidth, viewportHeight } = useMobileDevice();
  const isMobileRef = useRef(isMobile);
  useEffect(() => {
    isMobileRef.current = isMobile;
  }, [isMobile]);

  const canvasViewportRef = useRef<HTMLDivElement | null>(null);
  const mobileArenaSlotRef = useRef<HTMLDivElement | null>(null);
  const [mobileArenaBox, setMobileArenaBox] = useState<{ w: number; h: number }>({
    w: 560,
    h: 315,
  });

  // Ajustes de sensibilidad, cámara y HUD móvil persistentes
  const [gameSettings, setGameSettings] = useState<GameSettings>(() => loadGameSettings());
  const gameSettingsRef = useRef<GameSettings>(gameSettings);
  useEffect(() => {
    gameSettingsRef.current = gameSettings;
    saveGameSettings(gameSettings);
  }, [gameSettings]);

  const mobileViewportRef = useRef<{ w: number; h: number }>({
    w: ARENA_WIDTH,
    h: ARENA_HEIGHT,
  });

  // Caché offscreen del escenario estático (cielo, gradientes, tuberías, luces, props y plataformas fijas)
  const staticBgCacheRef = useRef<{ canvas: HTMLCanvasElement | null; key: string }>({
    canvas: null,
    key: '',
  });
  const lastHudSigRef = useRef<string>('');

  // Fase 3A v2.0: Motor físico de cinemática viva (0 allocations en el loop fijo de 60 Hz y render)
  const fighterDynamicsRef = useRef<FighterDynamicsStore>(new FighterDynamicsStore());
  const dynamicsInputScratchRef = useRef<StepFighterDynamicsInput>({
    id: 0,
    slug: 'ninja',
    dtSec: 1 / 60,
    worldTick: 0,
    x: 0,
    y: 0,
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
    platforms: [],
    combatLungeX: 0,
  });
  // Subfase 3B: Motor de Combate Vivo (0 allocations en el loop fijo de 60 Hz y render)
  const combatFXStoreRef = useRef<CombatFXStore>(new CombatFXStore());
  const combatInputScratchRef = useRef<StepFighterCombatInput>({
    id: 0,
    slug: 'ninja',
    dtSec: 1 / 60,
    worldTick: 0,
    x: 0,
    y: 0,
    facingRight: true,
    isAlive: true,
    isRolling: false,
    isRunning: false,
    locomotionPhase: 0,
    hitstunTicks: 0,
    weaponType: WeaponType.Fists,
    isAiming: false,
    hasLockedAim: false,
    aimAngle: 0,
    isFiring: false,
    isMeleeAttacking: false,
    isUnarmedAttacking: false,
    isThrowAttacking: false,
    animName: 'idle',
    animFrame: 0,
    attackCooldown: 0,
    dryFireCooldownTicks: 0,
    bowChargeTicks: 0,
    reduceImpactFlashes: false,
  });
  // Subfase 3C: Motor de Tela Verlet 2D + Expresión Procedural (0 allocs en 60 Hz y render)
  const clothStoreRef = useRef<ClothSecondaryMotionStore>(new ClothSecondaryMotionStore());
  const clothInputScratchRef = useRef<StepClothInput>({
    id: 0,
    slug: 'ninja',
    worldId: 'classic',
    worldTick: 0,
    dtSec: 1 / 60,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facingRight: true,
    isAlive: true,
    isRolling: false,
    groundY: 501,
    liveHeadDx: 0,
    liveHeadDy: 0,
    liveTorsoDx: 0,
    liveTorsoDy: 0,
  });
  const expressionStoreRef = useRef<FighterExpressionStore>(new FighterExpressionStore());
  const expressionInputScratchRef = useRef<StepFighterExpressionInput>({
    id: 0,
    slug: 'ninja',
    dtSec: 1 / 60,
    worldTick: 0,
    vx: 0,
    vy: 0,
    onGround: true,
    facingRight: true,
    isAlive: true,
    isRolling: false,
    hitstunTicks: 0,
    weaponType: WeaponType.Fists,
    isHolstered: false,
    weaponPickupAnimTicks: 0,
    isAiming: false,
    isFiring: false,
    hasLockedAim: false,
    isMeleeAttacking: false,
    locomotionPhase: 0,
    locomotionMode: 'idle',
    matchPhase: 'fighting',
  });
  // Subfase 3D: Motor de Muerte Realista Articulada F1 -> F6 (0 allocs en 60 Hz y render)
  const deathStoreRef = useRef<ArticulatedDeathStore>(new ArticulatedDeathStore());
  const deathInputScratchRef = useRef<StepArticulatedDeathInput>({
    id: 0,
    slug: 'ninja',
    dtSec: 1 / 60,
    worldTick: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facingRight: true,
    isAlive: true,
    lastHitDir: 0,
    groundY: 501,
    equippedWeapon: WeaponType.Fists,
    isHolstered: false,
    reduceImpactFlashes: false,
  });
  // Subfase 4A: Scratches prealojados + cooldowns para Headshots, Esquivas y Clash/Parry (0 allocs en 60 Hz)
  const hitZoneScratchRef = useRef<ProjectileHitZoneResult>(createProjectileHitZoneScratch());
  const hitZoneParamsScratchRef = useRef<ProjectileHitZoneParams>({
    projX: 0,
    projY: 0,
    targetX: 0,
    targetY: 0,
    targetFsm: PlayerFSMState.Idle,
  });
  const meleeCritScratchRef = useRef<MeleeCriticalResult>(createMeleeCriticalScratch());
  const meleeClashScratchRef = useRef<MeleeClashResult>(createMeleeClashScratch());
  const dodgeFxUntilTickRef = useRef<Map<number, number>>(new Map());
  const headshotFxUntilTickRef = useRef<Map<number, number>>(new Map());
  const clashPairUntilTickRef = useRef<Map<number, number>>(new Map());
  const tacticalRingsRef = useRef<
    Array<{
      active: boolean;
      x: number;
      y: number;
      life: number;
      maxLife: number;
      maxRadius: number;
      color: string;
    }>
  >([
    { active: false, x: 0, y: 0, life: 0, maxLife: 1, maxRadius: 24, color: '#38bdf8' },
    { active: false, x: 0, y: 0, life: 0, maxLife: 1, maxRadius: 24, color: '#38bdf8' },
    { active: false, x: 0, y: 0, life: 0, maxLife: 1, maxRadius: 24, color: '#38bdf8' },
    { active: false, x: 0, y: 0, life: 0, maxLife: 1, maxRadius: 24, color: '#38bdf8' },
    { active: false, x: 0, y: 0, life: 0, maxLife: 1, maxRadius: 24, color: '#38bdf8' },
    { active: false, x: 0, y: 0, life: 0, maxLife: 1, maxRadius: 24, color: '#38bdf8' },
  ]);
  const combatTipScratchRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const playerTipParamsScratchRef = useRef<SamplePlayerRigbyWeaponTipParams>({
    slug: 'ninja',
    anim: 'idle',
    frame: getPlayerRigbyAnimFrames('ninja', 'idle')[0],
    frameIndex: 0,
    swordComboStep: 0,
    weaponType: WeaponType.Katana,
    fsm: PlayerFSMState.Idle,
    aimAngle: 0,
    isAiming: false,
    recoilProgress: 0,
    bowChargeTicks: 0,
    worldTick: 0,
    isHolstered: false,
    combatPose: undefined,
    worldX: 0,
    worldY: 0,
    facingRight: true,
    rootPose: null,
  });
  const botTipParamsScratchRef = useRef<SampleBotRigbyWeaponTipParams>({
    slug: 'thug',
    anim: 'idle',
    frame: getBotRigbyAnimFramesForSlug('thug', 'idle')[0],
    frameIndex: 0,
    weaponType: WeaponType.Katana,
    fsm: PlayerFSMState.Idle,
    aimAngle: 0,
    isAiming: false,
    recoilProgress: 0,
    bowChargeTicks: 0,
    worldTick: 0,
    isHolstered: false,
    combatPose: undefined,
    worldX: 0,
    worldY: 0,
    facingRight: true,
    rootPose: null,
  });
  const botFrameOptsScratchRef = useRef<{
    rollProgress?: number;
    velocityY?: number;
    slug?: BotSpriteSlug;
    locomotionPhase?: number;
    worldTick?: number;
  }>({});
  const shadowScratchRef = useRef<GroundedShadowGeometry>(createGroundedShadowScratch());
  const shadowParamsScratchRef = useRef<GroundedShadowParams>({
    x: 0,
    y: 0,
    slug: 'ninja',
    onGround: true,
    isAlive: true,
    fsm: PlayerFSMState.Idle,
    isRolling: false,
    rootScaleX: 1,
    platforms: [],
  });
  const hitFlashScratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const emissiveSnapshotsScratchRef = useRef<EmissiveFighterSnapshot[]>([]);
  const p1NearRackRef = useRef<boolean>(false);
  const renderSurfaceRef = useRef<RenderSurface | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    return () => {
      renderSurfaceRef.current?.dispose();
      renderSurfaceRef.current = null;
    };
  }, []);

  const cameraStateRef = useRef<{ camX: number; camY: number; zoom: number }>({
    camX: ARENA_WIDTH / 2,
    camY: ARENA_HEIGHT / 2,
    zoom: 1,
  });

  useEffect(() => {
    if (!isMobile) return;
    const el = mobileArenaSlotRef.current;
    if (!el) return;

    const updateBoxSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 10 || rect.height <= 10) return;
      const availW = Math.max(240, Math.floor(rect.width));
      const availH = Math.max(135, Math.floor(rect.height));
      const aspect = availW / availH;
      const logicalH = ARENA_HEIGHT;
      const logicalW = Math.max(720, Math.min(1440, Math.round(logicalH * aspect)));
      mobileViewportRef.current = { w: logicalW, h: logicalH };
      setMobileArenaBox((prev) =>
        prev.w === availW && prev.h === availH ? prev : { w: availW, h: availH }
      );
    };

    updateBoxSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateBoxSize) : null;
    ro?.observe(el);
    window.addEventListener('resize', updateBoxSize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateBoxSize);
    };
  }, [isMobile, viewportWidth, viewportHeight, gameSettings.mobileHud.mode]);

  // Menú de pausa y modales retro
  const [isPaused, setIsPaused] = useState(false);
  const isPausedRef = useRef(false);
  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const showExitConfirmRef = useRef(false);
  useEffect(() => {
    showExitConfirmRef.current = showExitConfirm;
  }, [showExitConfirm]);

  const [showControlsModal, setShowControlsModal] = useState(false);
  const showControlsModalRef = useRef(false);
  useEffect(() => {
    showControlsModalRef.current = showControlsModal;
  }, [showControlsModal]);

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const showSettingsModalRef = useRef(false);
  useEffect(() => {
    showSettingsModalRef.current = showSettingsModal;
  }, [showSettingsModal]);

  const [showHudEditor, setShowHudEditor] = useState(false);
  const showHudEditorRef = useRef(false);
  useEffect(() => {
    showHudEditorRef.current = showHudEditor;
  }, [showHudEditor]);

  const showDebugOverlayRef = useRef(false);
  const rigDebugUrlRef = useRef(false);
  const unarmedArticulatedOverrideRef = useRef<boolean | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = new URLSearchParams(window.location.search);
    rigDebugUrlRef.current = qs.get('rigDebug') === '1';
    const uaParam = qs.get('unarmedArticulated');
    unarmedArticulatedOverrideRef.current =
      uaParam === '1' ? true : uaParam === '0' ? false : null;
  }, []);

  const isMatchOverRef = useRef(false);
  useEffect(() => {
    isMatchOverRef.current = hudState.isMatchOver;
  }, [hudState.isMatchOver]);

  useEffect(() => {
    if (hudState.isMatchOver) {
      document.body.dataset.state = 'gameover';
    } else if (isPaused) {
      document.body.dataset.state = 'paused';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [hudState.isMatchOver, isPaused]);

  const [botPracticeMode, setBotPracticeMode] = useState(false);

  // Estados específicos para MODO PRÁCTICA (Gimnasio)
  const [practiceBotMode, setPracticeBotMode] = useState<'adaptive' | 'quiet' | 'aggressive'>('adaptive');
  const practiceBotModeRef = useRef<'adaptive' | 'quiet' | 'aggressive'>('adaptive');
  useEffect(() => {
    practiceBotModeRef.current = practiceBotMode;
  }, [practiceBotMode]);

  const [showHitboxes, setShowHitboxes] = useState(false);
  const showHitboxesRef = useRef(false);
  useEffect(() => {
    showHitboxesRef.current = showHitboxes;
  }, [showHitboxes]);

  const [showPracticeArsenal, setShowPracticeArsenal] = useState(false);
  const showPracticeArsenalRef = useRef(false);
  useEffect(() => {
    showPracticeArsenalRef.current = showPracticeArsenal;
  }, [showPracticeArsenal]);
  const [tutorialStep, setTutorialStep] = useState(0);
  const tutorialStepRef = useRef(0);
  useEffect(() => {
    tutorialStepRef.current = tutorialStep;
  }, [tutorialStep]);

  const [tutorialVisible, setTutorialVisible] = useState(true);
  const [p1NearWeaponRack, setP1NearWeaponRack] = useState(false);

  const tutorialInputProgressRef = useRef<{
    moveTicks: number;
    hasJumped: boolean;
    hasRolled: boolean;
    hasMeleeHit: boolean;
    hasOpenedRack: boolean;
    hasShot: boolean;
    hasGrenaded: boolean;
  }>({
    moveTicks: 0,
    hasJumped: false,
    hasRolled: false,
    hasMeleeHit: false,
    hasOpenedRack: false,
    hasShot: false,
    hasGrenaded: false,
  });

  const trainingBotFsmTicksRef = useRef<number>(0);

  // Estado mutado en el loop de 60Hz
  const stateRef = useRef<{
    p1: PlayerState;
    p1Controller: PlayerController;
    bots: BotInstance[];
    // Compatibilidad temporal FASE C:
    readonly bot: PlayerState;
    readonly botAI: BotFSMData;
    readonly botGrenades: GrenadeInventory;
    botQuiet: boolean;
    botScore: number;
    p2Controller: PlayerController;
    projectiles: ProjectileEntity[];
    worldWeapons: WorldWeaponEntity[];
    weaponSlots: WeaponSpawnSlot[];
    lastPickupTickByFighter: Record<number, number>;
    p1Grenades: GrenadeInventory;
    grenadePickups: GrenadePickupEntity[];
    smokeClouds: SmokeCloudEntity[];
    flashbangFlash: number;
    grenadeImages: Partial<Record<GrenadeType, HTMLImageElement>>;
    medkits: MedkitEntity[];
    crates: DestructibleCrateEntity[];
    barrels: ExplosiveBarrelEntity[];
    conveyors: ConveyorEntity[];
    presses: HydraulicPressEntity[];
    fireZones: FireZone[];
    particles: Particle[];
    shellCasings: ShellCasing[];
    muzzleFlashes: MuzzleFlashEffect[];
    floatingTexts: FloatingText[];
    platforms: PlatformRect[];
    worldConfig: WorldConfig;
    worldTick: number;
    screenShake: number;
    camKickX: number;
    camKickY: number;
    hitStopTicks: number;
    koSlowMoTicks: number;
    weaponSpawnTimer: number;
    p1StrengthTicks?: number;
    p1BaseDamageModifier?: number;
    slowMoTicks?: number;
    round: number;
    p1Score: number;
    roundActive: boolean;
    roundWinnerId: number | null;
    announcement: string;
    announcementTicks: number;
    coopWave?: number;
    coopWavesCleared?: number;
    coopIntermission?: boolean;
    coopIntermissionTicks?: number;
    coopWaveQueue?: BotInstance[];
    coopSpawnCooldownTicks?: number;
    coopGlobalShotStaggerTicks?: number;
    campaignStage?: 'enemies' | 'duel_intermission' | 'boss_alert' | 'boss' | 'victory' | 'defeat';
    campaignDuelIntermissionTicks?: number;
    campaignNextRivalName?: string;
    campaignCurrentDuel?: number;
    campaignTotalDuels?: number;
    campaignBossAlertTicks?: number;
    campaignReinforcementQueue?: CampaignEnemySpec[];
    campaignNextBotId?: number;
    campaignEnemiesDefeated?: number;
    campaignEnemiesTotal?: number;
    campaignWorldIdx?: number;
    campaignRetiredBotIds?: number[];
    nextEntityId: number;
    keys: { [key: string]: boolean };
    keysJustPressed: { [key: string]: boolean };
    mouseFireJust: boolean;
    mouseFireHeld: boolean;
    bgImage: HTMLImageElement | null;
    p1Sprite: HTMLImageElement | null;
    botSprite: HTMLImageElement | null;
    p1WalkSheet: HTMLImageElement | null;
    p1RunSheet: HTMLImageElement | null;
    p1RollSheet: HTMLImageElement | null;
    p1JumpSheet: HTMLImageElement | null;
    p1MeleeSheet: HTMLImageElement | null;
    p1OneHandSheet: HTMLImageElement | null;
    p1TwoHandSheet: HTMLImageElement | null;
    p1PistolSheet: HTMLImageElement | null;
    p1RifleSheet: HTMLImageElement | null;
    p1ThrowUpSheet: HTMLImageElement | null;
    p1IdleSprite: HTMLImageElement | null;
    p1SheetConfig: SpritesheetDef;
    botWalkSheet: HTMLImageElement | null;
    botRunSheet: HTMLImageElement | null;
    botRollSheet: HTMLImageElement | null;
    botJumpSheet: HTMLImageElement | null;
    botMeleeSheet: HTMLImageElement | null;
    botOneHandSheet: HTMLImageElement | null;
    botTwoHandSheet: HTMLImageElement | null;
    botPistolSheet: HTMLImageElement | null;
    botRifleSheet: HTMLImageElement | null;
    botThrowUpSheet: HTMLImageElement | null;
    botIdleSprite: HTMLImageElement | null;
    botSheetConfig: SpritesheetDef;
    weaponImages: Record<string, HTMLImageElement>;
    swordComboSheet: HTMLImageElement | null;
    ninjaKatanaAttackSheet: HTMLImageElement | null;
    layeredFirearmImages: Record<
      string,
      {
        body: HTMLImageElement;
        body2h: HTMLImageElement;
        arms: Record<string, HTMLImageElement>;
      }
    >;
    ninjaThrowSheets: Record<string, HTMLImageElement>;
    gymratGrabSheet: HTMLImageElement | null;
    gymratOneHandSheets: Record<string, HTMLImageElement>;
    gymratTwoHandSheets: Record<string, HTMLImageElement>;
    gymratSwordComboSheet: HTMLImageElement | null;
    gymratThrowSheets: Record<string, HTMLImageElement>;
    santacloGrabSheet: HTMLImageElement | null;
    santacloOneHandSheets: Record<string, HTMLImageElement>;
    santacloTwoHandSheets: Record<string, HTMLImageElement>;
    santacloSwordComboSheet: HTMLImageElement | null;
    santacloThrowSheets: Record<string, HTMLImageElement>;
    ninjaMacheteAttackSheet: HTMLImageElement | null;
    ninjaKnifeAttackSheet: HTMLImageElement | null;
    ninjaBatonAttackSheet: HTMLImageElement | null;
    ninjaShockBatonAttackSheet: HTMLImageElement | null;
    ninjaWhipAttackSheet: HTMLImageElement | null;
    ninjaCueStickAttackSheet: HTMLImageElement | null;
    ninjaUnarmedAttackSheet: HTMLImageElement | null;
    ninjaAxeAttackSheet: HTMLImageElement | null;
    ninjaBatAttackSheet: HTMLImageElement | null;
    ninjaLeadPipeAttackSheet: HTMLImageElement | null;
    ninjaHammerAttackSheet: HTMLImageElement | null;
    ninjaChainsawAttackSheet: HTMLImageElement | null;
    ninjaChainAttackSheet: HTMLImageElement | null;
    ninjaFlagpoleAttackSheet: HTMLImageElement | null;
    ninjaChairAttackSheet: HTMLImageElement | null;
    ninjaPipeAttackSheet: HTMLImageElement | null;
    ninjaBottleAttackSheet: HTMLImageElement | null;
    ninjaTeapotAttackSheet: HTMLImageElement | null;
    ninjaPillowAttackSheet: HTMLImageElement | null;
    p1Faction: BotFaction;
    botFaction: BotFaction;
  } | null>(null);

  // Helper para generar entidades interactivas del mundo
  const createWorldHazards = useCallback((world: WorldConfig) => {
    const crates: DestructibleCrateEntity[] = [];
    const barrels: ExplosiveBarrelEntity[] = [];
    const conveyors: ConveyorEntity[] = [];
    const presses: HydraulicPressEntity[] = [];

    world.hazards.forEach((h) => {
      if (h.type === 'destructible_crate') {
        crates.push({
          id: h.id,
          x: h.x,
          y: h.y,
          w: h.w,
          h: h.h,
          health: h.health || 25,
          maxHealth: h.maxHealth || 25,
          vx: 0,
          vy: 0,
        });
      } else if (h.type === 'explosive_barrel') {
        barrels.push({
          id: h.id,
          x: h.x,
          y: h.y,
          w: h.w,
          h: h.h,
          health: h.health || 30,
          maxHealth: h.maxHealth || 30,
          vx: 0,
          vy: 0,
        });
      } else if (h.type === 'conveyor_belt') {
        conveyors.push({
          id: h.id,
          x: h.x,
          y: h.y,
          w: h.w,
          h: h.h,
          speed: h.speed || 2.4,
          direction: h.direction || 'right',
        });
      } else if (h.type === 'hydraulic_press') {
        presses.push({
          id: h.id,
          x: h.x,
          baseY: h.y,
          currentY: h.y,
          w: h.w,
          h: h.h,
          tick: 0,
          cycle: h.cyclePeriodTicks || 180,
          maxDrop: h.maxDropY || 100,
          crushDamage: h.crushDamage || 40,
          hasSlammedThisCycle: false,
        });
      }
    });

    return { crates, barrels, conveyors, presses };
  }, []);

  // Helpers de combate y efectos de partículas
  const addSparks = (x: number, y: number, color: string, count: number = 8) => {
    if (!stateRef.current) return;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 90;
      stateRef.current.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 10 + Math.random() * 12,
        maxLife: 22,
        color,
        size: 1.5 + Math.random() * 2,
      });
    }
  };

  const addBloodParticles = (x: number, y: number, dirX: number = 0, intensity: number = 10) => {
    if (!stateRef.current) return;
    const count = Math.min(24, Math.max(6, Math.round(intensity / 3)));
    const bloodColors = ['#dc2626', '#b91c1c', '#991b1b', '#ef4444'];
    for (let i = 0; i < count; i++) {
      const angle = (dirX > 0 ? -0.3 : dirX < 0 ? Math.PI + 0.3 : -Math.PI / 2) + (Math.random() - 0.5) * 1.2;
      const speed = 60 + Math.random() * 140;
      stateRef.current.particles.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y + (Math.random() - 0.5) * 16,
        vx: Math.cos(angle) * speed + (dirX * 40),
        vy: Math.sin(angle) * speed - 30,
        life: 14 + Math.random() * 16,
        maxLife: 30,
        color: bloodColors[Math.floor(Math.random() * bloodColors.length)],
        size: 1.8 + Math.random() * 2.2,
      });
    }
  };

  // ─────────────────────────────────────────────────────────────
  // SISTEMA MODULAR DE INVENTARIO Y EQUIPAMIENTO POR RANURAS (FASE F1)
  // ─────────────────────────────────────────────────────────────

  const getFighterCharId = (fighter: PlayerState): 'ninja' | 'gymrat' | 'santaclo' | 'bot' => {
    const f = (fighter.faction || '').toString().toLowerCase();
    const n = (fighter.name || '').toUpperCase();
    if (f === 'gymrat' || n.includes('GYMRAT')) return 'gymrat';
    if (f === 'santaclo' || f === 'santa' || n.includes('SANTA')) return 'santaclo';
    if (f === 'ninja' || n.includes('NINJA')) return 'ninja';
    if (fighter.id === 1 && (playerFaction || BotFaction.Ninja) === BotFaction.Ninja) return 'ninja';
    return 'bot';
  };

  const getWeaponMaxDurability = (weaponType: WeaponType): number | undefined => {
    switch (weaponType) {
      case WeaponType.Bottle:
        return 1;
      case WeaponType.Chair:
        return 3;
      case WeaponType.CueStick:
        return 5;
      case WeaponType.Pipe:
        return 10;
      default:
        return undefined;
    }
  };

  /**
   * Fija el estado de arma, animación del personaje y banderas del controlador según el arma.
   */
  const equipWeaponState = (
    fighter: PlayerState,
    type: WeaponType,
    controller?: PlayerController
  ): void => {
    const prevWeapon = fighter.equippedWeapon;
    fighter.equippedWeapon = type;
    fighter.weaponPickupAnimTicks = type === WeaponType.Fists ? 0 : 6;
    if (prevWeapon !== type) {
      clearFighterLockedAim(fighter);
      fighter.bowChargeTicks = 0;
      fighter.isChargingBow = false;
      fighter.bowChargeRatio = 0;
      fighter.laserHeatTicks = 0;
      fighter.laserOverheated = false;
      const maxDur = getWeaponMaxDurability(type);
      if (maxDur !== undefined) {
        if (fighter.meleeDurabilityWeapon !== type) {
          fighter.meleeDurability = maxDur;
          fighter.meleeDurabilityWeapon = type;
        }
      } else {
        fighter.meleeDurability = undefined;
        fighter.meleeDurabilityWeapon = undefined;
      }
    }

    const isOneHand = isOneHandWeapon(type);
    const isThrowable = isThrowableWeapon(type);
    const isRifle = isRifleWeapon(type);
    const isTwoHand = isTwoHandWeapon(type);
    const isPistol = isPistolWeapon(type);

    if (controller) {
      controller.hasHeavyM60Equipped = type === WeaponType.M60;
    }

    if (isOneHand) {
      fighter.characterState = 'arma_una_mano';
      fighter.weaponState = 'arma_una_mano';
      if (controller) controller.hasHeavyRifleEquipped = false;
    } else if (isThrowable) {
      fighter.characterState = 'arrojadiza';
      fighter.weaponState = 'arrojadiza';
      if (controller) controller.hasHeavyRifleEquipped = false;
    } else if (isRifle) {
      fighter.characterState = 'arma_dos_manos';
      fighter.weaponState = 'rifle';
      if (controller) controller.hasHeavyRifleEquipped = true;
    } else if (isTwoHand) {
      fighter.characterState = 'arma_dos_manos';
      fighter.weaponState = 'arma_dos_manos';
      if (controller) controller.hasHeavyRifleEquipped = false;
    } else if (isPistol) {
      fighter.characterState = 'arma_una_mano';
      fighter.weaponState = 'pistola';
      if (controller) controller.hasHeavyRifleEquipped = false;
    } else {
      fighter.characterState = 'desarmado';
      fighter.weaponState = 'desarmado';
      if (controller) controller.hasHeavyRifleEquipped = false;
    }
  };

  /**
   * Emite proyectiles desde la boca exacta rotada del arma usando computeWeaponMuzzleWorld,
   * aplica sonido, chispas, retroceso visual de muñeca y retroceso físico calibrado.
   */
  const emitWeaponFire = (
    shooter: PlayerState,
    _fallbackMuzzleX: number,
    _fallbackMuzzleY: number,
    controller?: PlayerController,
    bulletColor?: string
  ): void => {
    const s = stateRef.current;
    if (!s) return;
    shooter.equipState = 'firing';
    const shooterEffAim = resolveEffectiveAimState(shooter);
    const facingRight = shooterEffAim.isAimVisualActive
      ? shooterEffAim.aimFacingRight
      : (shooter.aimFacingRight ?? shooter.facingRight);
    const dir: 1 | -1 = facingRight ? 1 : -1;
    const aimAngle = shooterEffAim.isAimVisualActive
      ? shooterEffAim.aimAngle
      : clampAimAngle(shooter.aimAngle || 0);
    const isCrouching =
      shooter.fsm === PlayerFSMState.Crouch || shooter.fsm === PlayerFSMState.CrouchSlide;

    const shooterCharId = getFighterCharId(shooter);
    const isSantaHeavyArsenal = shooterCharId === 'santaclo';
    const layeredAnchors = isLayeredNinjaFirearm(shooterCharId, shooter.equippedWeapon)
      ? computeLayeredNinjaFirearmAnchorsWorld({
          charId: shooterCharId,
          x: shooter.x,
          y: shooter.y,
          facingRight,
          weaponType: shooter.equippedWeapon,
          aimAngle,
          charH: isSantaHeavyArsenal ? 82 : 74,
          bodyFrame: resolveNinjaAimBodyFrame(shooter),
          armFrame: resolveNinjaFirearmArmFrame(shooter),
        })
      : null;

    const shooterBotRigbySlug =
      shooterCharId === 'bot' ? getBotSpriteSlug(shooter.faction) : null;
    const shooterPlayerRigbySlug = toPlayerRigbySlug(shooterCharId);
    const shooterLivePose = fighterDynamicsRef.current.getPose(shooter.id);
    const shooterRootPose = shooterLivePose?.rootPose;
    const shooterCombatPose = combatFXStoreRef.current.getPose(shooter.id);
    const rigbyMuzzleWorld = shooterBotRigbySlug
      ? computeBotRigbyMuzzleWorld({
          slug: shooterBotRigbySlug,
          bot: shooter,
          worldTick: s.worldTick,
          rootPose: shooterRootPose,
          livePose: shooterLivePose,
          combatPose: shooterCombatPose,
        })
      : shooterPlayerRigbySlug
      ? computePlayerRigbyMuzzleWorld({
          slug: shooterPlayerRigbySlug,
          player: shooter,
          worldTick: s.worldTick,
          rootPose: shooterRootPose,
          livePose: shooterLivePose,
          combatPose: shooterCombatPose,
        })
      : null;

    const muzzleWorld = rigbyMuzzleWorld
      ? { x: rigbyMuzzleWorld.x, y: rigbyMuzzleWorld.y }
      : layeredAnchors
      ? layeredAnchors.muzzle
      : computeWeaponMuzzleWorld({
          x: shooter.x,
          y: shooter.y,
          facingRight,
          aimAngle,
          weaponType: shooter.equippedWeapon,
          characterId: shooterCharId,
          characterName: shooter.name,
          isCrouching,
          bowChargeTicks: shooter.bowChargeTicks || 0,
        });

    const aimedMuzzleX = muzzleWorld.x;
    const aimedMuzzleY = muzzleWorld.y;

    // F7.1: Expulsión de casquillo pixel-art con física real desde el ancla exacta eject
    const ejectPt = layeredAnchors
      ? layeredAnchors.eject
      : { x: shooter.x + dir * 8, y: shooter.y - 8 };
    spawnShellCasing(s.shellCasings, {
      x: ejectPt.x,
      y: ejectPt.y,
      facingRight,
      weaponType: shooter.equippedWeapon,
      maxCasings: isMobileRef.current ? MOBILE_MAX_SHELL_CASINGS : MAX_SHELL_CASINGS,
    });

    const botMasteryDmgMult =
      shooter.isBot && shooter.faction
        ? getBotWeaponMastery(shooter.faction, shooter.equippedWeapon).damageMult
        : 1.0;

    const res = fireWeaponProjectiles({
      weaponType: shooter.equippedWeapon,
      shooterId: shooter.id,
      muzzleX: aimedMuzzleX,
      muzzleY: aimedMuzzleY,
      dir,
      damageMultiplier:
        shooter.damageDealtModifier * botMasteryDmgMult * (isSantaHeavyArsenal ? 1.15 : 1.0),
      nextEntityId: () => s.nextEntityId++,
      bulletColor,
      aimAngle,
      bowChargeTicks: shooter.bowChargeTicks || 0,
    });

    for (const proj of res.projectiles) {
      s.projectiles.push(proj);
    }
    if (res.projectiles.length > 0) {
      metricsRef.current.recordShotFired(shooter.id, 1);
    }

    const isStealth =
      shooter.equippedWeapon === WeaponType.SilencedPistol ||
      shooter.equippedWeapon === WeaponType.SilencedUzi ||
      shooter.equippedWeapon === WeaponType.Bow;
    // Fogonazo cálido realista en boca del cañón (1–2 frames, cero colores neón)
    spawnMuzzleFlash(s.muzzleFlashes, {
      x: aimedMuzzleX,
      y: aimedMuzzleY,
      angle: aimAngle,
      facingRight,
      weaponType: shooter.equippedWeapon,
      maxFlashes: isMobileRef.current ? 12 : MAX_MUZZLE_FLASHES,
    });
    if (!isStealth || res.sparkCount > 0) {
      addSparks(aimedMuzzleX, aimedMuzzleY, res.sparkColor, res.sparkCount);
    }
    if (
      shooter.equippedWeapon === WeaponType.Shotgun ||
      shooter.equippedWeapon === WeaponType.SawedOff ||
      shooter.equippedWeapon === WeaponType.DarkShotgun
    ) {
      // Humo gris breve de pólvora en el cañón de escopetas
      addSparks(aimedMuzzleX + dir * 3, aimedMuzzleY - 1, '#94a3b8', 3);
    }
    // F7.2: Retroceso direccional de cámara calibrado por calibre
    const camKick = computeFirearmCameraKick(
      shooter.equippedWeapon,
      dir,
      aimAngle,
      isSantaHeavyArsenal
    );
    s.camKickX = Math.max(-14, Math.min(14, s.camKickX + camKick.kickX));
    s.camKickY = Math.max(-10, Math.min(10, s.camKickY + camKick.kickY));
    s.screenShake = Math.max(s.screenShake, res.screenShake, camKick.shake);

    // Retroceso visual de la muñeca / arma en el renderizado IK
    const recoilTicks = isPistolWeapon(shooter.equippedWeapon) ? 5 : 6;
    shooter.visualRecoilMaxTicks = recoilTicks;
    shooter.visualRecoilTicks = recoilTicks;

    // Subfase 3B: Retroceso vectorial + ráfaga SMG + ciclo pump/bolt + fogonazo trasero de Bazooka (0 allocs)
    combatFXStoreRef.current.notifyShotFired(
      shooter.id,
      shooter.equippedWeapon,
      aimedMuzzleX,
      aimedMuzzleY,
      aimAngle,
      facingRight,
      s.worldTick,
      Boolean(gameSettingsRef.current.reduceImpactFlashes),
      shooterBotRigbySlug || shooterPlayerRigbySlug || undefined
    );

    // TommyGun: elevación progresiva vertical de mira por ráfaga (sin arrastrar ni resetear lockedAimAngle)
    if (shooter.equippedWeapon === WeaponType.TommyGun && !shooter.hasLockedAim) {
      shooter.aimAngle = clampAimAngle(aimAngle - 0.045);
    }

    // Revolver: patada horizontal física de ~5px hacia atrás
    if (shooter.equippedWeapon === WeaponType.Revolver) {
      shooter.x = Math.max(24, Math.min(936, shooter.x - dir * 5));
      if (controller) {
        controller.setPosition(shooter.x, shooter.y);
      }
    }

    if (res.recoilForce > 0) {
      const kickDir = -dir;
      shooter.velocityX += kickDir * res.recoilForce * 0.45;
      if (controller) {
        controller.vx += kickDir * res.recoilForce * 0.45;
      }
    }
  };

  const triggerRemoteC4 = (
    s: NonNullable<typeof stateRef.current>,
    ownerId: number
  ): boolean => {
    let detonatedAny = false;
    for (let i = s.projectiles.length - 1; i >= 0; i--) {
      const pr = s.projectiles[i];
      if (pr.isGrenade && pr.weaponType === WeaponType.C4 && pr.shooterId === ownerId) {
        triggerGrenadeDetonation(s, pr);
        s.projectiles.splice(i, 1);
        detonatedAny = true;
      }
    }
    return detonatedAny;
  };

  /**
   * Activa instantáneamente la ranura correspondiente ('melee' o 'firearm') al usar N o M/G,
   * permitiendo llevar y usar Espada + Arma de Fuego + Granadas de forma simultánea.
   */
  const ensureSlotActiveForAction = (
    fighter: PlayerState,
    target: 'melee' | 'firearm',
    controller?: PlayerController
  ): void => {
    const inv = fighter.inventory;
    if (!inv) return;

    if (target === 'melee') {
      if (inv.activeSlot === 'melee') return;
      if (inv.activeSlot === 'handgun' && inv.handgun) {
        inv.handgun.ammo = fighter.ammo;
      } else if (inv.activeSlot === 'primary' && inv.primary) {
        inv.primary.ammo = fighter.ammo;
      }
      inv.activeSlot = 'melee';
      fighter.ammo = 0;
      equipWeaponState(fighter, inv.melee, controller);
      return;
    }

    const firearmEntry = inv.primary || inv.handgun;
    if (!firearmEntry) return;
    const targetSlot: WeaponSlotType = inv.primary ? 'primary' : 'handgun';
    if (inv.activeSlot === targetSlot && fighter.equippedWeapon === firearmEntry.type) return;

    inv.activeSlot = targetSlot;
    fighter.ammo = firearmEntry.ammo;
    equipWeaponState(fighter, firearmEntry.type, controller);
  };

  /**
   * Descarta/suelta automáticamente un arma de fuego al agotarse su munición en combate real.
   * En Modo Práctica se mantiene munición infinita para pruebas.
   */
  const discardEmptyFirearm = (
    fighter: PlayerState,
    controller?: PlayerController
  ): void => {
    if (gameMode === 'practice') return;
    if (!fighter.isAlive) return;
    if (fighter.equippedWeapon === WeaponType.Fists) return;
    const wData = getWeapon(fighter.equippedWeapon);
    if (wData.category !== 'Firearm') return;
    if (fighter.ammo > 0) return;
    if (fighter.isPistolShooting || fighter.isRifleShooting || fighter.autoFireActive) return;

    const s = stateRef.current;
    if (!s) return;

    const inv = fighter.inventory;
    if (inv) {
      inv.handgun = null;
      inv.primary = null;
      inv.activeSlot = 'melee';
      fighter.equippedWeapon = inv.melee || WeaponType.Fists;
    } else {
      fighter.equippedWeapon = WeaponType.Fists;
    }

    fighter.ammo = 0;
    fighter.isAiming = false;
    clearFighterLockedAim(fighter);
    fighter.fireHoldTicks = 0;
    fighter.weaponGuardTicks = 0;
    fighter.equipState = 'holstered';
    equipWeaponState(fighter, fighter.equippedWeapon, controller);
    sounds.playThrow();
    s.floatingTexts.push({
      id: s.nextEntityId++,
      text: '¡SIN MUNICIÓN!',
      x: fighter.x,
      y: fighter.y - 34,
      color: '#f97316',
      life: 36,
    });
  };

  /**
   * Cambia de ranura de inventario para el luchador (J1 o J2 en 1v1).
   */
  const switchFighterSlot = (
    fighter: PlayerState,
    targetSlot: WeaponSlotType,
    controller?: PlayerController,
    grenades?: GrenadeInventory,
    floatingTexts?: Array<{ id: number; text: string; x: number; y: number; color: string; life: number }>,
    nextEntityIdRef?: { current: number }
  ): boolean => {
    if (!fighter.inventory || !fighter.isAlive) return false;
    if ((fighter.slotCooldownTicks || 0) > 0) return false;

    // No se puede cambiar de ranura durante un ataque, disparo, derribo, aturdimiento, rodada o agarre
    if (
      fighter.fsm === PlayerFSMState.Hitstun ||
      fighter.fsm === PlayerFSMState.KnockedDown ||
      fighter.fsm === PlayerFSMState.GetUp ||
      fighter.fsm === PlayerFSMState.Roll
    ) {
      return false;
    }
    if (
      fighter.isSwordAttacking ||
      fighter.isMeleeComboAttacking ||
      fighter.isOneHandAttacking ||
      fighter.isTwoHandAttacking ||
      fighter.isPistolShooting ||
      fighter.isRifleShooting ||
      fighter.isThrowing ||
      fighter.isGrappling ||
      fighter.isChargingHeavy
    ) {
      return false;
    }

    const currentSlot = fighter.inventory.activeSlot;

    // Si ya está activa la ranura seleccionada:
    if (currentSlot === targetSlot) {
      if (targetSlot === 'throwable' && grenades) {
        // Ciclar al siguiente tipo de granada si ya está activa la ranura 4
        const nextType = cycleGrenadeType(grenades);
        fighter.equippedWeapon = nextType === GrenadeType.Molotov ? WeaponType.Molotov : WeaponType.Grenade;
        fighter.ammo = grenades.ammo[nextType] || 0;
        fighter.characterState = 'arrojadiza';
        fighter.weaponState = 'arrojadiza';
        fighter.slotCooldownTicks = 8;
        sounds.playPickup();
        const gCfg = GRENADE_DATABASE[nextType];
        if (floatingTexts && nextEntityIdRef) {
          floatingTexts.push({
            id: nextEntityIdRef.current++,
            text: `¡${gCfg.shortName}! (${fighter.ammo} disp.)`,
            x: fighter.x,
            y: fighter.y - 35,
            color: gCfg.color,
            life: 30,
          });
        }
        return true;
      }
      return false;
    }

    // Comprobar y ejecutar cambio a la ranura solicitada
    if (targetSlot === 'melee') {
      if (currentSlot === 'handgun' && fighter.inventory.handgun) {
        fighter.inventory.handgun.ammo = fighter.ammo;
      } else if (currentSlot === 'primary' && fighter.inventory.primary) {
        fighter.inventory.primary.ammo = fighter.ammo;
      }
      fighter.inventory.activeSlot = 'melee';
      fighter.ammo = 0;
      equipWeaponState(fighter, fighter.inventory.melee, controller);
      fighter.slotCooldownTicks = 8;
      sounds.playPickup();
      return true;
    }

    if (targetSlot === 'handgun') {
      if (!fighter.inventory.handgun) {
        // Ranura vacía: sonido seco de error y cooldown corto
        fighter.slotCooldownTicks = 8;
        sounds.playDryFire();
        return false;
      }
      if (currentSlot === 'primary' && fighter.inventory.primary) {
        fighter.inventory.primary.ammo = fighter.ammo;
      }
      fighter.inventory.activeSlot = 'handgun';
      fighter.ammo = fighter.inventory.handgun.ammo;
      equipWeaponState(fighter, fighter.inventory.handgun.type, controller);
      fighter.slotCooldownTicks = 8;
      sounds.playPickup();
      return true;
    }

    if (targetSlot === 'primary') {
      if (!fighter.inventory.primary) {
        // Ranura vacía: sonido seco de error y cooldown corto
        fighter.slotCooldownTicks = 8;
        sounds.playDryFire();
        return false;
      }
      if (currentSlot === 'handgun' && fighter.inventory.handgun) {
        fighter.inventory.handgun.ammo = fighter.ammo;
      }
      fighter.inventory.activeSlot = 'primary';
      fighter.ammo = fighter.inventory.primary.ammo;
      equipWeaponState(fighter, fighter.inventory.primary.type, controller);
      fighter.slotCooldownTicks = 8;
      sounds.playPickup();
      return true;
    }

    if (targetSlot === 'throwable') {
      if (currentSlot === 'handgun' && fighter.inventory.handgun) {
        fighter.inventory.handgun.ammo = fighter.ammo;
      } else if (currentSlot === 'primary' && fighter.inventory.primary) {
        fighter.inventory.primary.ammo = fighter.ammo;
      }
      fighter.inventory.activeSlot = 'throwable';
      const gType = grenades?.activeType || GrenadeType.Frag;
      fighter.equippedWeapon = gType === GrenadeType.Molotov ? WeaponType.Molotov : WeaponType.Grenade;
      fighter.isAiming = false;
      clearFighterLockedAim(fighter);
      fighter.characterState = 'arrojadiza';
      fighter.weaponState = 'arrojadiza';
      if (controller) controller.hasHeavyRifleEquipped = false;
      fighter.ammo = grenades ? (grenades.ammo[gType] || 0) : 0;
      fighter.slotCooldownTicks = 8;
      sounds.playPickup();
      return true;
    }

    return false;
  };

  interface MeleeHitOptions {
    reachX: number;
    reachY: number;
    baseDamage: number;
    kbX: number;
    kbY?: number;
    stunTicks?: number;
    hitStop?: number;
    screenShake?: number;
    causedKnockdown?: boolean;
    isBlade?: boolean;
    floatingTextPrefix?: string;
    allowZeroDamage?: boolean;
    armorPierceRatio?: number;
    guardBreak?: boolean;
  }

  const consumeMeleeDurability = (
    s: NonNullable<typeof stateRef.current>,
    attacker: PlayerState,
    controller?: PlayerController
  ): void => {
    const wType =
      attacker.isTwoHandAttacking && attacker.twoHandAttackWeapon
        ? attacker.twoHandAttackWeapon
        : attacker.equippedWeapon;
    const maxUses = getWeaponMaxDurability(wType);
    if (maxUses === undefined) return;

    if (attacker.meleeDurabilityWeapon !== wType || attacker.meleeDurability === undefined) {
      attacker.meleeDurability = maxUses;
      attacker.meleeDurabilityWeapon = wType;
    }

    attacker.meleeDurability = Math.max(0, attacker.meleeDurability - 1);
    if (attacker.meleeDurability <= 0) {
      const wName = getWeapon(wType).name.toUpperCase();
      if (wType === WeaponType.Bottle) {
        sounds.playGlassBreak();
        addSparks(attacker.x + (attacker.facingRight ? 20 : -20), attacker.y, '#bae6fd', 16);
      } else {
        sounds.playCrateBreak();
        addSparks(attacker.x + (attacker.facingRight ? 20 : -20), attacker.y, '#fbbf24', 14);
      }
      if (attacker.inventory) {
        attacker.inventory.melee = WeaponType.Fists;
        attacker.inventory.activeSlot = 'melee';
      }
      equipWeaponState(attacker, WeaponType.Fists, controller);
      s.floatingTexts.push({
        id: s.nextEntityId++,
        text: `¡${wName} ROTA!`,
        x: attacker.x,
        y: attacker.y - 38,
        color: '#f59e0b',
        life: 36,
      });
    }
  };

  /**
   * Perfil de combate específico para armas cuerpo a cuerpo especiales (Motosierra,
   * Látigo, Cadena, Silla, Asta de Bandera, Almohada Cósmica y armas estándar).
   */
  const getMeleeWeaponCombatProfile = (
    weaponType: WeaponType,
    isSanta: boolean,
    isGymrat: boolean,
    isTwoHand: boolean
  ): {
    reachX: number;
    reachY: number;
    baseDamage: number;
    kbX: number;
    kbY?: number;
    stunTicks: number;
    hitStop: number;
    screenShake: number;
    causedKnockdown: boolean;
    prefix: string;
    sparkColor: string;
    allowZeroDamage?: boolean;
    armorPierceRatio?: number;
    guardBreak?: boolean;
  } => {
    const wpn = getWeapon(weaponType);
    const dmgScale = isSanta ? 1.35 : 1.0;

    switch (weaponType) {
      case WeaponType.Machete:
        if (!isSanta && !isGymrat) {
          return getNinjaMacheteCombatProfile(wpn.damage || 18);
        }
        return {
          reachX: isGymrat ? 65 : 58,
          reachY: 34,
          baseDamage: (wpn.damage || 18) * dmgScale,
          kbX: 170,
          stunTicks: GameConstants.HitstunTicksLight,
          hitStop: 4,
          screenShake: 7,
          causedKnockdown: false,
          prefix: `¡${wpn.name.toUpperCase()}! `,
          sparkColor: '#38bdf8',
        };
      case WeaponType.Knife:
        if (!isSanta && !isGymrat) {
          return getNinjaKnifeCombatProfile(wpn.damage || 8);
        }
        return {
          reachX: isGymrat ? 62 : 54,
          reachY: 34,
          baseDamage: (wpn.damage || 8) * dmgScale,
          kbX: 130,
          stunTicks: GameConstants.HitstunTicksLight,
          hitStop: 3,
          screenShake: 6,
          causedKnockdown: false,
          prefix: `¡${wpn.name.toUpperCase()}! `,
          sparkColor: '#38bdf8',
        };
      case WeaponType.Chainsaw:
        return {
          reachX: 78,
          reachY: 54,
          baseDamage: 18 * dmgScale,
          kbX: 110,
          kbY: -40,
          stunTicks: 14,
          hitStop: 1,
          screenShake: 9,
          causedKnockdown: false,
          prefix: '¡MOTOSIERRA! ',
          sparkColor: '#fbbf24',
        };
      case WeaponType.Chain:
        return {
          reachX: 112,
          reachY: 64,
          baseDamage: (wpn.damage || 22) * (isSanta ? 1.5 : 1.15),
          kbX: 330,
          kbY: -120,
          stunTicks: 34,
          hitStop: 5,
          screenShake: 16,
          causedKnockdown: true,
          prefix: '¡CADENAZO! ',
          sparkColor: '#cbd5e1',
        };
      case WeaponType.Whip:
        if (!isSanta && !isGymrat) {
          return getNinjaWhipCombatProfile(wpn.damage || 15);
        }
        return {
          reachX: 104,
          reachY: 44,
          baseDamage: (wpn.damage || 15) * (isGymrat ? 1.2 : 1.0),
          kbX: 240,
          kbY: -70,
          stunTicks: 28,
          hitStop: 4,
          screenShake: 10,
          causedKnockdown: false,
          prefix: '¡LATIGAZO! ',
          sparkColor: '#f59e0b',
        };
      case WeaponType.CueStick:
        if (!isSanta && !isGymrat) {
          return getNinjaCueStickCombatProfile(wpn.damage || 14);
        }
        return {
          reachX: isGymrat ? 74 : 68,
          reachY: 36,
          baseDamage: (wpn.damage || 14) * dmgScale,
          kbX: 195,
          stunTicks: GameConstants.HitstunTicksLight,
          hitStop: 4,
          screenShake: 8,
          causedKnockdown: false,
          prefix: '¡TACAZO! ',
          sparkColor: '#fbbf24',
        };
      case WeaponType.Flagpole:
        return {
          reachX: 120,
          reachY: 66,
          baseDamage: (wpn.damage || 22) * (isSanta ? 1.5 : 1.2),
          kbX: 360,
          kbY: -140,
          stunTicks: 32,
          hitStop: 5,
          screenShake: 15,
          causedKnockdown: true,
          prefix: '¡ASTAZO! ',
          sparkColor: '#38bdf8',
        };
      case WeaponType.Chair:
        return {
          reachX: 106,
          reachY: 74,
          baseDamage: (wpn.damage || 24) * (isSanta ? 1.5 : 1.15),
          kbX: 370,
          kbY: -180,
          stunTicks: 38,
          hitStop: 7,
          screenShake: 20,
          causedKnockdown: true,
          prefix: '¡SILLAZO! ',
          sparkColor: '#f97316',
        };
      case WeaponType.Pillow:
        return {
          reachX: 92,
          reachY: 60,
          baseDamage: 0,
          kbX: 520,
          kbY: -235,
          stunTicks: 32,
          hitStop: 3,
          screenShake: 12,
          causedKnockdown: true,
          prefix: '¡ALMOHADAZO! ',
          sparkColor: '#f8fafc',
          allowZeroDamage: true,
        };
      case WeaponType.Axe:
        return {
          reachX: isSanta ? 112 : 96,
          reachY: 70,
          baseDamage: (wpn.damage || 28) * dmgScale,
          kbX: 350,
          kbY: -140,
          stunTicks: 34,
          hitStop: 6,
          screenShake: 18,
          causedKnockdown: true,
          prefix: '¡HACHAZO ROMPE-GUARDIA! ',
          sparkColor: '#ef4444',
          guardBreak: true,
        };
      case WeaponType.Bat:
        return {
          reachX: isSanta ? 110 : 94,
          reachY: 64,
          baseDamage: (wpn.damage || 22) * dmgScale,
          kbX: 430,
          kbY: -195,
          stunTicks: 34,
          hitStop: 6,
          screenShake: 17,
          causedKnockdown: true,
          prefix: '¡JONRÓN! ',
          sparkColor: '#f59e0b',
        };
      case WeaponType.LeadPipe:
        return {
          reachX: isSanta ? 106 : 92,
          reachY: 62,
          baseDamage: (wpn.damage || 25) * dmgScale,
          kbX: 320,
          kbY: -120,
          stunTicks: 30,
          hitStop: 5,
          screenShake: 15,
          causedKnockdown: true,
          prefix: '¡TUBO PERFORANTE! ',
          sparkColor: '#94a3b8',
          armorPierceRatio: 0.2,
        };
      case WeaponType.Hammer:
        return {
          reachX: isSanta ? 114 : 96,
          reachY: 72,
          baseDamage: (wpn.damage || 30) * dmgScale,
          kbX: 380,
          kbY: -175,
          stunTicks: 45,
          hitStop: 8,
          screenShake: 22,
          causedKnockdown: true,
          prefix: '¡MARTILLAZO! ',
          sparkColor: '#fbbf24',
        };
      case WeaponType.Bottle:
        return {
          reachX: 84,
          reachY: 56,
          baseDamage: (wpn.damage || 22) * dmgScale,
          kbX: 250,
          kbY: -90,
          stunTicks: 26,
          hitStop: 4,
          screenShake: 13,
          causedKnockdown: false,
          prefix: '¡BOTELLAZO! ',
          sparkColor: '#bae6fd',
        };
      case WeaponType.Teapot:
        return {
          reachX: 84,
          reachY: 56,
          baseDamage: (wpn.damage || 18) * dmgScale,
          kbX: 220,
          kbY: -80,
          stunTicks: 24,
          hitStop: 4,
          screenShake: 11,
          causedKnockdown: false,
          prefix: '¡TÉ HIRVIENDO! ',
          sparkColor: '#fb923c',
        };
      case WeaponType.Baton:
        if (!isSanta && !isGymrat) {
          return getNinjaBatonCombatProfile(wpn.damage || 12);
        }
        return {
          reachX: 64,
          reachY: 36,
          baseDamage: (wpn.damage || 12) * dmgScale,
          kbX: 165,
          stunTicks: 15,
          hitStop: 4,
          screenShake: 7,
          causedKnockdown: false,
          prefix: '¡PORRAZO! ',
          sparkColor: '#60a5fa',
        };
      case WeaponType.ShockBaton:
        if (!isSanta && !isGymrat) {
          return getNinjaShockBatonCombatProfile(wpn.damage || 14);
        }
        return {
          reachX: 66,
          reachY: 38,
          baseDamage: (wpn.damage || 14) * dmgScale,
          kbX: 185,
          stunTicks: 30,
          hitStop: 5,
          screenShake: 11,
          causedKnockdown: false,
          prefix: '¡DESCARGA ELÉCTRICA! ',
          sparkColor: '#38bdf8',
        };
      default:
        if (isTwoHand) {
          return {
            reachX: isSanta ? 114 : 98,
            reachY: isSanta ? 78 : 62,
            baseDamage: (wpn.damage || 25) * (isSanta ? 1.7 : 1.35),
            kbX: isSanta ? 390 : 340,
            kbY: isSanta ? -220 : -150,
            stunTicks: isSanta ? 42 : 32,
            hitStop: isSanta ? 8 : 6,
            screenShake: isSanta ? 24 : 16,
            causedKnockdown: true,
            prefix: isSanta
              ? `¡AZOTE DEVASTADOR (${wpn.name.toUpperCase()})! `
              : `¡AZOTE PESADO (${wpn.name.toUpperCase()})! `,
            sparkColor: isSanta ? '#ef4444' : '#f97316',
          };
        }
        return {
          reachX: isGymrat ? 65 : 58,
          reachY: 34,
          baseDamage: wpn.damage || 16,
          kbX: 170,
          stunTicks: GameConstants.HitstunTicksLight,
          hitStop: 4,
          screenShake: 7,
          causedKnockdown: false,
          prefix: `¡${wpn.name.toUpperCase()}! `,
          sparkColor: '#38bdf8',
        };
    }
  };

  const spawnTacticalRing = (x: number, y: number, color: string, maxRadius: number, maxLife: number): void => {
    const pool = tacticalRingsRef.current;
    let slot = pool[0];
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) {
        slot = pool[i];
        break;
      }
      if (pool[i].life < slot.life) {
        slot = pool[i];
      }
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.color = color;
    slot.maxRadius = maxRadius;
    slot.maxLife = maxLife;
    slot.life = maxLife;
  };

  const isFighterRollingNow = (
    s: NonNullable<typeof stateRef.current>,
    fighter: PlayerState,
    twoPlayerLocal: boolean
  ): boolean => {
    if (!fighter.isAlive || fighter.fsm !== PlayerFSMState.Roll) return false;
    if (fighter.id === s.p1.id) return s.p1Controller.isActivelyRolling;
    if (fighter.id === 2 && twoPlayerLocal) return s.p2Controller.isActivelyRolling;
    return fighter.rollTicks > 0;
  };

  const isFighterDodgeInvulnerable = (
    s: NonNullable<typeof stateRef.current>,
    fighter: PlayerState,
    twoPlayerLocal: boolean,
    forProjectile: boolean
  ): boolean => {
    if ((fighter.invulnerabilityTicks || 0) > 0) return true;
    if (fighter.id === s.p1.id && s.p1Controller.isInvulnerable) return true;
    if (fighter.id === 2 && twoPlayerLocal && s.p2Controller.isInvulnerable) return true;
    if (forProjectile && isFighterRollingNow(s, fighter, twoPlayerLocal)) return true;
    if (
      !forProjectile &&
      fighter.id !== s.p1.id &&
      !(fighter.id === 2 && twoPlayerLocal) &&
      isFighterRollingNow(s, fighter, twoPlayerLocal)
    ) {
      return true;
    }
    return false;
  };

  const syncControllerOnHit = (
    s: NonNullable<typeof stateRef.current>,
    target: PlayerState,
    twoPlayerLocal: boolean,
    clearShootingFlags: boolean = false
  ): void => {
    if (target.id === s.p1.id) {
      const wasRolling = s.p1Controller.isActivelyRolling || s.p1Controller.state === ControllerState.Roll;
      s.p1Controller.cancelRoll(true);
      if (wasRolling) {
        target.y = s.p1Controller.y;
      } else {
        s.p1Controller.y = target.y;
      }
      s.p1Controller.x = target.x;
      s.p1Controller.isOnFloor = target.onGround;
      s.p1Controller.vx = target.velocityX;
      s.p1Controller.vy = target.velocityY;
      if (clearShootingFlags) {
        s.p1Controller.isShootingPistol = false;
        s.p1Controller.isShootingRifle = false;
        s.p1Controller.isThrowing = false;
      }
    } else if (target.id === 2 && twoPlayerLocal) {
      const wasRolling = s.p2Controller.isActivelyRolling || s.p2Controller.state === ControllerState.Roll;
      s.p2Controller.cancelRoll(true);
      if (wasRolling) {
        target.y = s.p2Controller.y;
      } else {
        s.p2Controller.y = target.y;
      }
      s.p2Controller.x = target.x;
      s.p2Controller.isOnFloor = target.onGround;
      s.p2Controller.vx = target.velocityX;
      s.p2Controller.vy = target.velocityY;
      if (clearShootingFlags) {
        s.p2Controller.isShootingPistol = false;
        s.p2Controller.isShootingRifle = false;
        s.p2Controller.isThrowing = false;
      }
    }
  };

  const clearFighterActiveMelee = (fighter: PlayerState): void => {
    fighter.isMeleeComboAttacking = false;
    fighter.meleeHasHit = true;
    fighter.comboStep = 0;
    fighter.meleeComboStep = 0;
    fighter.comboBuffered = false;
    fighter.comboWindowTicks = 0;
    fighter.isOneHandAttacking = false;
    fighter.oneHandHasHit = true;
    fighter.isTwoHandAttacking = false;
    fighter.twoHandAttackWeapon = undefined;
    fighter.twoHandHasHit = true;
    fighter.isSwordAttacking = false;
    fighter.swordHasHit = true;
    fighter.swordComboBuffered = false;
    fighter.swordComboWindowTicks = 0;
    if (
      fighter.rigbyActionAnim === 'melee1h' ||
      fighter.rigbyActionAnim === 'melee2h' ||
      fighter.rigbyActionAnim === 'unarmed'
    ) {
      fighter.rigbyActionAnim = null;
      fighter.rigbyActionElapsed = 0;
    }
  };

  const resolveMeleeHits = (
    s: NonNullable<typeof stateRef.current>,
    attacker: PlayerState,
    options: MeleeHitOptions
  ): boolean => {
    const allFighters = [s.p1, ...s.bots.map((b) => b.state)];
    const facingDir = attacker.facingRight ? 1 : -1;
    let didHitAny = false;
    const hitTargets: PlayerState[] = [];
    const reduceFlashes = Boolean(gameSettingsRef.current.reduceImpactFlashes);

    for (const target of allFighters) {
      if (target.id === attacker.id || isSameTeam(attacker.id, target.id)) continue;
      if (!target.isAlive || target.isGrabbed) continue;

      if (isFighterDodgeInvulnerable(s, target, isTwoPlayerLocal, false)) continue;

      const isTargetLow =
        target.fsm === PlayerFSMState.Crouch ||
        target.fsm === PlayerFSMState.Roll ||
        target.fsm === PlayerFSMState.CrouchSlide ||
        target.fsm === PlayerFSMState.KnockedDown;
      const targetHalfH = (isTargetLow ? GameConstants.HitboxCrouch.y : GameConstants.HitboxStand.y) / 2;
      const inReachX =
        (facingDir > 0 && target.x >= attacker.x - 15 && target.x <= attacker.x + options.reachX) ||
        (facingDir < 0 && target.x <= attacker.x + 15 && target.x >= attacker.x - options.reachX);
      const inReachY =
        target.y + targetHalfH >= attacker.y - options.reachY * 0.85 &&
        target.y - targetHalfH <= attacker.y + options.reachY * 0.85;

      if (inReachX && inReachY) {
        // Subfase 4A: Evaluar Clash simultáneo / Parry Perfecto antes de aplicar daño
        const targetParryWin = combatFXStoreRef.current.getPose(target.id)?.isParryWindowActive ?? false;
        const pairKey = makeFighterPairKey(attacker.id, target.id);
        const pairUntil = clashPairUntilTickRef.current.get(pairKey) ?? 0;
        const clashRes = evaluateMeleeClashInto(meleeClashScratchRef.current, {
          attacker,
          target,
          allowZeroDamage: Boolean(options.allowZeroDamage),
          targetParryWindowActive: targetParryWin,
          cooldownRemainingTicks: Math.max(0, pairUntil - s.worldTick),
        });

        if (clashRes.kind !== 'none') {
          const isPerfectParry = clashRes.kind === 'perfect_parry';
          clashPairUntilTickRef.current.set(pairKey, s.worldTick + CLASH_PAIR_COOLDOWN_TICKS);
          clearFighterActiveMelee(attacker);
          clearFighterActiveMelee(target);

          attacker.velocityX = clashRes.attackerKbX;
          attacker.velocityY = clashRes.kbY;
          attacker.onGround = false;
          target.velocityX = clashRes.defenderKbX;
          target.velocityY = clashRes.kbY * 0.65;
          target.onGround = false;

          if (isPerfectParry) {
            attacker.hitstunTicks = clashRes.attackerStunTicks;
            PlayerFSM.tryTransition(attacker, PlayerFSMState.Hitstun);
            target.invulnerabilityTicks = Math.max(
              target.invulnerabilityTicks || 0,
              clashRes.defenderInvulnTicks
            );
            target.attackCooldown = 0;
            metricsRef.current.recordParry(target.id);
          } else {
            attacker.attackCooldown = 14;
            target.attackCooldown = 14;
            metricsRef.current.recordParry(attacker.id);
            metricsRef.current.recordParry(target.id);
          }

          syncControllerOnHit(s, attacker, isTwoPlayerLocal);
          syncControllerOnHit(s, target, isTwoPlayerLocal);

          sounds.playParryClash(isPerfectParry);
          s.hitStopTicks = Math.max(s.hitStopTicks, clashRes.hitStopTicks);
          s.screenShake = Math.max(s.screenShake, 10);

          const sparkCountPrimary = reduceFlashes ? 8 : isPerfectParry ? 20 : 16;
          const sparkCountSecondary = reduceFlashes ? 4 : 12;
          addSparks(
            clashRes.clashX,
            clashRes.clashY,
            isPerfectParry ? '#38bdf8' : '#fbbf24',
            sparkCountPrimary
          );
          addSparks(
            clashRes.clashX,
            clashRes.clashY,
            isPerfectParry ? '#f8fafc' : '#ffffff',
            sparkCountSecondary
          );
          spawnTacticalRing(
            clashRes.clashX,
            clashRes.clashY,
            isPerfectParry ? '#38bdf8' : '#fbbf24',
            isPerfectParry ? 32 : 26,
            isPerfectParry ? 12 : 9
          );

          s.floatingTexts.push({
            id: s.nextEntityId++,
            text: isPerfectParry ? '¡PARRY PERFECTO!' : '¡CLASH!',
            x: clashRes.clashX,
            y: clashRes.clashY - 26,
            color: isPerfectParry ? '#38bdf8' : '#fbbf24',
            life: isPerfectParry ? 36 : 30,
          });

          didHitAny = true;
          continue;
        }

        didHitAny = true;
        hitTargets.push(target);
        const wType =
          attacker.isTwoHandAttacking && attacker.twoHandAttackWeapon
            ? attacker.twoHandAttackWeapon
            : attacker.equippedWeapon;
        combatFXStoreRef.current.notifyMeleeHitConnect(
          attacker.id,
          (attacker.x + target.x) * 0.5 + facingDir * 6,
          target.y - 4,
          facingDir,
          wType,
          reduceFlashes
        );
        const soundProfile = getWeaponSoundProfile(wType);
        let extraDamage = 0;
        let extraStun = options.stunTicks ?? 24;
        let prefix = options.floatingTextPrefix || '';

        // Knife: 2x Backstab si el atacante golpea por la espalda del objetivo
        const isBehindTarget =
          attacker.facingRight === target.facingRight &&
          ((attacker.facingRight && attacker.x < target.x) || (!attacker.facingRight && attacker.x > target.x));
        const backstabMult = wType === WeaponType.Knife && isBehindTarget ? 2.0 : 1.0;
        if (backstabMult > 1) {
          prefix = '¡PUÑALADA POR LA ESPALDA! ';
        }

        if (wType === WeaponType.Pillow) {
          sounds.playPunch();
          for (let f = 0; f < 16; f++) {
            s.particles.push({
              x: target.x + (Math.random() - 0.5) * 18,
              y: target.y - 6 + (Math.random() - 0.5) * 18,
              vx: facingDir * (40 + Math.random() * 140) + (Math.random() - 0.5) * 60,
              vy: -50 - Math.random() * 90,
              life: 32,
              maxLife: 32,
              color: '#f8fafc',
              size: 3.5,
            });
          }
        } else if (options.isBlade || soundProfile === 'knife' || soundProfile === 'blade_heavy') {
          sounds.playBladeHit();
          addSparks(target.x, target.y, '#38bdf8', 22);
          addSparks(target.x, target.y, '#ffffff', 14);
        } else if (soundProfile === 'shock') {
          sounds.playShockHit();
          const isNinjaShock =
            attacker.faction === BotFaction.Ninja ||
            attacker.name.toUpperCase().includes('NINJA');
          extraStun = Math.max(extraStun, isNinjaShock ? 36 : 30);
          target.paralysisTicks = Math.max(target.paralysisTicks || 0, isNinjaShock ? 78 : 60);
          addSparks(target.x, target.y, '#38bdf8', isNinjaShock ? 28 : 24);
          addSparks(target.x, target.y, isNinjaShock ? '#fde047' : '#e0f2fe', isNinjaShock ? 18 : 12);
        } else if (soundProfile === 'chainsaw') {
          sounds.playChainsawAttack();
          addSparks(target.x, target.y, '#f97316', 26);
          addSparks(target.x, target.y, '#fde047', 14);
        } else if (soundProfile === 'glass') {
          sounds.playGlassBreak();
          addSparks(target.x, target.y, '#bae6fd', 18);
          addSparks(target.x, target.y, '#ffffff', 10);
        } else if (soundProfile === 'blunt_wood' || soundProfile === 'blunt_metal') {
          sounds.playBluntHit(soundProfile === 'blunt_metal' ? 'metal' : 'wood');
          addSparks(target.x, target.y, '#fbbf24', 18);
        } else {
          sounds.playMeleeHit(Boolean(options.causedKnockdown || options.baseDamage >= 12));
          addSparks(target.x, target.y, '#f97316', 22);
          addSparks(target.x, target.y, '#fbbf24', 14);
        }

        const botGuarded =
          target.isBot && (target.weaponGuardTicks || 0) > 0 && !options.guardBreak;
        const guardMult = botGuarded ? 0.55 : 1.0;
        const attackerMasteryMult =
          attacker.isBot && attacker.faction
            ? getBotWeaponMastery(attacker.faction, wType).damageMult
            : 1.0;
        if (botGuarded) {
          addSparks(target.x, target.y - 6, '#94a3b8', 10);
          extraStun = Math.min(extraStun, 8);
        }

        // Subfase 4A: Crítico aéreo cuerpo a cuerpo (1.35×)
        const aerialCrit = evaluateMeleeCriticalInto(
          meleeCritScratchRef.current,
          attacker,
          Boolean(options.allowZeroDamage),
          botGuarded
        );
        if (aerialCrit.isCritical) {
          if (!prefix) prefix = `${aerialCrit.label} `;
          addSparks(target.x, target.y - 8, '#fde047', reduceFlashes ? 5 : 10);
        }

        const rawDmg = options.allowZeroDamage
          ? 0
          : (options.baseDamage + extraDamage) *
            backstabMult *
            aerialCrit.damageMultiplier *
            (attacker.damageDealtModifier || 1.0) *
            attackerMasteryMult *
            guardMult;
        const hitRes = CombatSystem.applyHit(target, {
          damage: rawDmg,
          kbX: facingDir * options.kbX * (botGuarded ? 0.45 : 1.0),
          kbY: botGuarded ? -20 : (options.kbY ?? -60),
          stunTicks: extraStun,
          hitStop: (options.hitStop ?? 5) + (aerialCrit.isCritical ? 1 : 0),
          screenShake: options.screenShake ?? 12,
          causedKnockdown: botGuarded ? false : options.causedKnockdown,
          attacker,
          weaponType: wType,
          allowZeroDamage: options.allowZeroDamage,
          armorPierceRatio: options.armorPierceRatio,
        });

        // Efectos secundarios por arma (Cat 2 & Cat 3)
        if (wType === WeaponType.Katana) {
          target.bleedTicks = Math.max(target.bleedTicks || 0, 180);
          target.bleedDamagePerTick = Math.max(target.bleedDamagePerTick || 0, 2 / 60);
        } else if (wType === WeaponType.Bottle) {
          target.bleedTicks = Math.max(target.bleedTicks || 0, 60);
          target.bleedDamagePerTick = Math.max(target.bleedDamagePerTick || 0, 5 / 60);
        } else if (wType === WeaponType.Teapot) {
          target.fireTicks = Math.max(target.fireTicks || 0, 120);
          target.isOnFire = true;
          target.burnDamagePerTick = Math.max(target.burnDamagePerTick || 0, 2 / 60);
          addSparks(target.x, target.y, '#fb923c', 14);
        } else if (wType === WeaponType.Whip) {
          CombatSystem.disarmPlayer(target);
          metricsRef.current.recordDisarm(attacker.id, target.id);
        }

        if (options.guardBreak) {
          target.weaponGuardTicks = 0;
        }

        metricsRef.current.recordHit({
          attackerId: attacker.id,
          victimId: target.id,
          damage: hitRes.finalDamage,
          isProjectile: false,
          isMelee: true,
          causedKnockdown: hitRes.causedKnockdown,
          causedDeath: hitRes.isDead,
          weaponLabel: formatWeaponKillLabel(wType),
        });

        target.lastHitDir = facingDir;
        const meleeFeel = computeCalibratedHitStop({
          weaponType: wType,
          isKO: hitRes.isDead,
          isHeavyOrFinisher: Boolean(options.causedKnockdown || options.guardBreak),
        });
        s.screenShake = Math.max(s.screenShake, hitRes.screenShake, meleeFeel.extraShake);
        s.hitStopTicks = Math.max(hitRes.hitStop, meleeFeel.hitStopTicks);
        if (meleeFeel.koSlowMoTicks > 0) {
          s.koSlowMoTicks = Math.max(s.koSlowMoTicks, meleeFeel.koSlowMoTicks);
        }

        syncControllerOnHit(s, target, isTwoPlayerLocal);

        if (hitRes.isDead) {
          sounds.playHit();
        }
        if (!options.allowZeroDamage && hitRes.finalDamage > 0) {
          addBloodParticles(target.x, target.y, facingDir, hitRes.finalDamage);
        }

        target.isMeleeComboAttacking = false;
        target.comboStep = 0;
        target.meleeComboStep = 0;
        target.comboBuffered = false;
        target.comboWindowTicks = 0;
        target.isOneHandAttacking = false;
        target.isTwoHandAttacking = false;
        target.twoHandAttackWeapon = undefined;
        target.isSwordAttacking = false;
        target.isPistolShooting = false;
        target.isRifleShooting = false;
        target.isThrowing = false;

        s.floatingTexts.push({
          id: s.nextEntityId++,
          text: options.allowZeroDamage ? `${prefix}0 DMG` : `${prefix}-${Math.round(hitRes.finalDamage)}`,
          x: target.x,
          y: target.y - 35,
          color: aerialCrit.isCritical
            ? '#fde047'
            : wType === WeaponType.Pillow
              ? '#f8fafc'
              : options.isBlade
                ? '#38bdf8'
                : '#f97316',
          life: aerialCrit.isCritical ? 36 : 30,
        });
      }
    }

    // Hammer: AOE de choque de 30px (45f stun) a luchadores cercanos al punto de impacto
    if (didHitAny && attacker.equippedWeapon === WeaponType.Hammer && hitTargets.length > 0) {
      const epicenter = hitTargets[0];
      addSparks(epicenter.x, epicenter.y + 10, '#fbbf24', 18);
      for (const extraTarget of allFighters) {
        if (
          extraTarget.id === attacker.id ||
          isSameTeam(attacker.id, extraTarget.id) ||
          !extraTarget.isAlive ||
          hitTargets.includes(extraTarget)
        ) {
          continue;
        }
        if (Math.hypot(extraTarget.x - epicenter.x, extraTarget.y - epicenter.y) <= 30) {
          const kbDir = extraTarget.x >= epicenter.x ? 1 : -1;
          const splashRes = CombatSystem.applyHit(extraTarget, {
            damage: 14 * (attacker.damageDealtModifier || 1.0),
            kbX: kbDir * 210,
            kbY: -120,
            stunTicks: 45,
            hitStop: 2,
            screenShake: 10,
            attacker,
            weaponType: WeaponType.Hammer,
          });
          s.floatingTexts.push({
            id: s.nextEntityId++,
            text: `¡ONDA! -${Math.round(splashRes.finalDamage)}`,
            x: extraTarget.x,
            y: extraTarget.y - 34,
            color: '#fbbf24',
            life: 28,
          });
        }
      }
    }

    if (didHitAny) {
      const attackerCtrl =
        attacker.id === s.p1.id
          ? s.p1Controller
          : attacker.id === 2 && isTwoPlayerLocal
          ? s.p2Controller
          : undefined;
      consumeMeleeDurability(s, attacker, attackerCtrl);
    }

    return didHitAny;
  };

  /**
   * P-D1: Selección y fijación de objetivo dinámico por bot.
   * Reevalúa solo cuando inst.targetEvalTicks llegue a 0 (cada 30 ticks).
   * Prioriza venganza (<180 ticks) y luego enemigo más cercano con desempate por vida.
   */
  const pickTarget = (inst: BotInstance, allFighters: PlayerState[]): PlayerState | null => {
    const enemies = allFighters.filter((f) => f.id !== inst.id && f.isAlive && !isSameTeam(inst.id, f.id));
    if (enemies.length === 0) {
      inst.currentTargetId = undefined;
      return null;
    }

    if (inst.targetEvalTicks === undefined) inst.targetEvalTicks = 0;

    let currentTarget =
      inst.currentTargetId !== undefined
        ? enemies.find((e) => e.id === inst.currentTargetId)
        : undefined;

    if (inst.targetEvalTicks > 0 && currentTarget) {
      inst.targetEvalTicks--;
      return currentTarget;
    }

    // Reevalúa solo cuando inst.targetEvalTicks llegue a 0, cada 30 ticks
    inst.targetEvalTicks = 30;

    // Prioridad 1: Venganza contra el último atacante si fue golpeado recientemente (<180 ticks = 3s)
    if (
      inst.state.lastAttackerId !== undefined &&
      (inst.state.lastHitTicks ?? 999) < 180
    ) {
      const revengeTarget = enemies.find((e) => e.id === inst.state.lastAttackerId);
      if (revengeTarget) {
        inst.currentTargetId = revengeTarget.id;
        return revengeTarget;
      }
    }

    // Prioridad 2: Enemigo más cercano, desempate por menor vida si distancias son similares (<15px)
    let bestTarget = enemies[0];
    let bestDist = Math.hypot(bestTarget.x - inst.state.x, bestTarget.y - inst.state.y);

    for (let i = 1; i < enemies.length; i++) {
      const e = enemies[i];
      const dist = Math.hypot(e.x - inst.state.x, e.y - inst.state.y);
      if (dist < bestDist - 15) {
        bestTarget = e;
        bestDist = dist;
      } else if (Math.abs(dist - bestDist) <= 15) {
        if (e.health < bestTarget.health) {
          bestTarget = e;
          bestDist = dist;
        }
      }
    }

    inst.currentTargetId = bestTarget.id;
    return bestTarget;
  };

  // ─────────────────────────────────────────────────────────────
  // SISTEMA MODULAR DE GESTIÓN Y CICLO DE VIDA DE ARMAS (SPAWN SLOTS)
  // ─────────────────────────────────────────────────────────────

  /**
   * Inicializa la estructura de puntos de spawn asignados para la arena.
   * Cada slot mantiene su estado, el ID del arma actualmente presente y
   * su temporizador para el siguiente reemplazo.
   */
  const initializeWeaponSpawnSlots = (worldCfg: WorldConfig): WeaponSpawnSlot[] => {
    const isGym = worldCfg.id === 'training';
    return worldCfg.weaponSpawns.map((pos, idx) => ({
      slotIndex: idx,
      x: pos.x,
      y: pos.y,
      currentWeaponId: null,
      timer: 0, // Inicia en 0 para que las armas iniciales permanezcan su ciclo completo antes de rotar
      spawnInterval: (isGym ? 540 : 720) + idx * 120, // Ciclo escalonado natural (~9–15s a 60 FPS)
      lastWeaponType: undefined,
    }));
  };

  /**
   * Libera el punto de spawn cuando un combatiente recoge su arma y reinicia
   * su temporizador para evitar reapariciones instantáneas en el mismo punto.
   */
  const clearSpawnSlotForWeapon = (
    s: NonNullable<typeof stateRef.current>,
    weapon: WorldWeaponEntity
  ): void => {
    if (weapon.spawnSlotIndex === undefined || !s.weaponSlots) return;
    const slot = s.weaponSlots[weapon.spawnSlotIndex];
    if (!slot) return;
    if (slot.currentWeaponId === weapon.id || slot.currentWeaponId === null) {
      slot.currentWeaponId = null;
      slot.timer = 0; // Tiempo de enfriamiento completo antes de generar la siguiente arma
    }
  };

  /**
   * Destruye de forma segura cualquier arma presente en un punto de spawn específico.
   * Elimina también duplicados rezagados en el mismo radio del punto de spawn.
   */
  const destroyWeaponAtSpawnSlot = (
    s: NonNullable<typeof stateRef.current>,
    slotIndex: number,
    triggerVisuals: boolean = true
  ): WorldWeaponEntity | null => {
    if (!s || !s.weaponSlots || !s.weaponSlots[slotIndex]) return null;
    const slot = s.weaponSlots[slotIndex];
    const targetId = slot.currentWeaponId;
    let removedWeapon: WorldWeaponEntity | null = null;

    for (let i = s.worldWeapons.length - 1; i >= 0; i--) {
      const w = s.worldWeapons[i];
      if (!w) continue;
      const matchesSlot =
        (targetId !== null && w.id === targetId) ||
        w.spawnSlotIndex === slotIndex ||
        (w.spawnSlotIndex !== undefined && Math.hypot(w.x - slot.x, w.baseY - slot.y) < 34);
      if (matchesSlot) {
        if (!removedWeapon) removedWeapon = w;
        if (triggerVisuals) {
          addSparks(w.x, w.y, '#94a3b8', 8);
          addSparks(w.x, w.y, '#38bdf8', 6);
        }
        s.worldWeapons.splice(i, 1);
      }
    }

    slot.currentWeaponId = null;
    return removedWeapon;
  };

  /**
   * Instancia una nueva arma en el punto de spawn designado.
   * Limpia cualquier arma previa en ese punto antes de crear la nueva.
   */
  const instantiateWeaponAtSpawnSlot = (
    s: NonNullable<typeof stateRef.current>,
    slotIndex: number,
    forcedWeaponType?: WeaponType
  ): WorldWeaponEntity | null => {
    if (!s || !s.weaponSlots || !s.weaponSlots[slotIndex]) return null;
    const slot = s.weaponSlots[slotIndex];

    // 1. DESTRUCCIÓN PREVIA: Garantizar que nunca queden dos armas en el mismo spawn
    destroyWeaponAtSpawnSlot(s, slotIndex, true);

    // 2. SELECCIÓN DE ARMA: Elegir un arma aleatoria del catálogo (priorizando variedad)
    let selectedWeaponType = forcedWeaponType;
    if (!selectedWeaponType) {
      const candidates = SpawnableWeaponsList.filter((w) => w !== slot.lastWeaponType);
      const pool = candidates.length > 0 ? candidates : SpawnableWeaponsList;
      selectedWeaponType = pool[Math.floor(Math.random() * pool.length)];
    }

    // 3. INSTANCIACIÓN: Crear la nueva entidad en el punto exacto
    const newId = s.nextEntityId++;
    const newWeapon: WorldWeaponEntity = {
      id: newId,
      weaponType: selectedWeaponType,
      x: slot.x,
      y: slot.y,
      baseY: slot.y,
      bobTicks: slotIndex * 15,
      spawnSlotIndex: slotIndex,
      ageTicks: 0,
    };

    // 4. REGISTRO EN EL MUNDO Y SLOT
    s.worldWeapons.push(newWeapon);
    slot.currentWeaponId = newId;
    slot.lastWeaponType = selectedWeaponType;
    slot.timer = 0;

    addSparks(slot.x, slot.y, '#38bdf8', 12);
    return newWeapon;
  };

  /**
   * Actualiza el envejecimiento/despawn de armas caídas en el suelo y los ciclos
   * de aparición/reemplazo de todos los puntos de spawn del mapa.
   */
  const updateWeaponSpawns = (s: NonNullable<typeof stateRef.current>): void => {
    if (!s) return;

    // 1. Envejecimiento, cooldown y despawn limpio de armas sueltas/cajas en el suelo
    for (let i = s.worldWeapons.length - 1; i >= 0; i--) {
      const w = s.worldWeapons[i];
      if (!w) continue;
      w.ageTicks = (w.ageTicks ?? 0) + 1;
      if (w.pickupCooldownTicks && w.pickupCooldownTicks > 0) {
        w.pickupCooldownTicks--;
      }
      if (w.maxLifeTicks !== undefined && w.ageTicks >= w.maxLifeTicks) {
        addSparks(w.x, w.y, '#94a3b8', 7);
        s.worldWeapons.splice(i, 1);
      }
    }

    if (!s.weaponSlots || s.weaponSlots.length === 0) return;

    // 2. Ciclo de puntos de spawn designados (aparición tras recogida o reemplazo periódico)
    for (let i = 0; i < s.weaponSlots.length; i++) {
      const slot = s.weaponSlots[i];
      if (!slot) continue;

      // Verificar si el arma registrada aún existe en el mundo (desincronización defensiva)
      if (
        slot.currentWeaponId !== null &&
        !s.worldWeapons.some((w) => w.id === slot.currentWeaponId)
      ) {
        slot.currentWeaponId = null;
      }

      slot.timer++;

      if (slot.currentWeaponId === null) {
        // Si el punto está vacío (fue recogida), reaparece tras ~70% del intervalo
        const respawnTicks = Math.round(slot.spawnInterval * 0.72);
        if (slot.timer >= respawnTicks) {
          instantiateWeaponAtSpawnSlot(s, i);
        }
      } else if (slot.timer >= slot.spawnInterval) {
        // Si nadie la recogió durante el ciclo, desaparece y aparece otra nueva
        instantiateWeaponAtSpawnSlot(s, i);
      }
    }
  };

  /**
   * Recogida determinista de armas del suelo (P1, J2 y Bots):
   * - Selecciona solo 1 arma (la más cercana y elegible) por combatiente y tick.
   * - Evalúa la ranura única de arma de fuego (`handgun || primary`) para evitar bucles.
   * - Si ya lleva la misma arma de fuego y le falta munición, recarga sin duplicar.
   */
  const tryPickupNearestWorldWeapon = (
    s: NonNullable<typeof stateRef.current>,
    fighter: PlayerState,
    controller: PlayerController | undefined,
    grenades: GrenadeInventory,
    wantsSwapPressed: boolean,
    allowInventoryPickup: boolean,
    fallbackTextColor: string
  ): boolean => {
    if (!fighter.isAlive) return false;
    const lastTick = s.lastPickupTickByFighter[fighter.id] ?? -999;
    if (s.worldTick - lastTick < 22) return false;

    let bestIdx = -1;
    let bestDist = 32;
    let bestMode: 'pickup' | 'refill' = 'pickup';

    for (let i = 0; i < s.worldWeapons.length; i++) {
      const w = s.worldWeapons[i];
      if (!w || (w.pickupCooldownTicks ?? 0) > 0) continue;

      const dist = Math.hypot(w.x - fighter.x, w.y - fighter.y);
      if (dist >= bestDist) continue;

      const wData = getWeapon(w.weaponType);
      const wSlot = slotForWeapon(w.weaponType);
      let mode: 'pickup' | 'refill' | null = null;

      if (wSlot === 'throwable') {
        if (canAddGrenade(grenades)) {
          mode = 'pickup';
        }
      } else if (allowInventoryPickup && fighter.inventory) {
        const currentFirearm = fighter.inventory.primary || fighter.inventory.handgun;
        if (wSlot === 'melee') {
          if (fighter.inventory.melee !== w.weaponType) {
            const isSlotEmpty = fighter.inventory.melee === WeaponType.Fists;
            if (isSlotEmpty || wantsSwapPressed) {
              mode = 'pickup';
            }
          }
        } else if (wSlot === 'handgun' || wSlot === 'primary') {
          if (currentFirearm && currentFirearm.type === w.weaponType) {
            const curAmmo =
              fighter.inventory.activeSlot === 'primary' || fighter.inventory.activeSlot === 'handgun'
                ? fighter.ammo
                : currentFirearm.ammo;
            if (curAmmo < wData.magSize) {
              mode = 'refill';
            }
          } else {
            const isFirearmEmpty = currentFirearm === null;
            if (isFirearmEmpty || wantsSwapPressed) {
              mode = 'pickup';
            }
          }
        }
      } else {
        // Bot IA convencional (vsBot): respeta maestría y prohibiciones (ej. Zombie jamás recoge fuego)
        const botFaction = fighter.faction ?? BotFaction.Thug;
        const pickupMastery = getBotWeaponMastery(botFaction, w.weaponType);
        if (pickupMastery.tier === 'forbidden' || pickupMastery.pickupPriority <= 0) {
          continue;
        }
        const curMastery = getBotWeaponMastery(botFaction, fighter.equippedWeapon);
        const isSameWithAmmo =
          fighter.equippedWeapon === w.weaponType &&
          fighter.ammo >= Math.ceil(wData.magSize * 0.5);
        const curWpnData = getWeapon(fighter.equippedWeapon);
        const isUnarmedOrEmpty =
          fighter.equippedWeapon === WeaponType.Fists ||
          (curWpnData.category === 'Firearm' && fighter.ammo <= 0);
        const isSignatureUpgrade =
          pickupMastery.tier === 'signature' &&
          w.weaponType !== fighter.equippedWeapon &&
          (curMastery.tier !== 'signature' || isUnarmedOrEmpty);
        const isFirearmUpgrade =
          wData.category === 'Firearm' &&
          curWpnData.category !== 'Firearm';
        if (
          !isSameWithAmmo &&
          (isUnarmedOrEmpty ||
            isSignatureUpgrade ||
            isFirearmUpgrade ||
            fighter.fsm === PlayerFSMState.Crouch ||
            wantsSwapPressed)
        ) {
          mode = 'pickup';
        }
      }

      if (mode !== null) {
        bestIdx = i;
        bestDist = dist;
        bestMode = mode;
      }
    }

    if (bestIdx === -1) return false;

    const w = s.worldWeapons[bestIdx];
    const wData = getWeapon(w.weaponType);
    const wSlot = slotForWeapon(w.weaponType);
    s.lastPickupTickByFighter[fighter.id] = s.worldTick;

    if (wSlot === 'powerup') {
      if (w.weaponType === WeaponType.StrengthBoost) {
        if (fighter.id === s.p1.id) {
          if (s.p1BaseDamageModifier === undefined) {
            s.p1BaseDamageModifier = fighter.damageDealtModifier || 1.0;
          }
          s.p1StrengthTicks = 600;
          fighter.damageDealtModifier = (s.p1BaseDamageModifier || 1.0) * 2.5;
        } else {
          fighter.damageDealtModifier = (fighter.damageDealtModifier || 1.0) * 2.0;
        }
        addSparks(fighter.x, fighter.y, '#a855f7', 22);
        sounds.playPickup();
        s.floatingTexts.push({
          id: s.nextEntityId++,
          text: '¡SUPER FUERZA x2.5! (10s)',
          x: fighter.x,
          y: fighter.y - 38,
          color: '#c084fc',
          life: 55,
        });
      } else if (w.weaponType === WeaponType.SloMo10) {
        s.slowMoTicks = 360;
        addSparks(fighter.x, fighter.y, '#06b6d4', 22);
        sounds.playPickup();
        s.floatingTexts.push({
          id: s.nextEntityId++,
          text: '¡SLO-MO x0.4 ACTIVADO! (6s)',
          x: fighter.x,
          y: fighter.y - 38,
          color: '#22d3ee',
          life: 55,
        });
      }
      clearSpawnSlotForWeapon(s, w);
      s.worldWeapons.splice(bestIdx, 1);
      return true;
    }

    if (wSlot === 'throwable') {
      if (w.weaponType === WeaponType.C4 || w.weaponType === WeaponType.Mine || w.weaponType === WeaponType.Baseball) {
        if (fighter.inventory) {
          if (fighter.inventory.activeSlot === 'handgun' && fighter.inventory.handgun) {
            fighter.inventory.handgun.ammo = fighter.ammo;
          } else if (fighter.inventory.activeSlot === 'primary' && fighter.inventory.primary) {
            fighter.inventory.primary.ammo = fighter.ammo;
          }
          fighter.inventory.activeSlot = 'throwable';
        }
        fighter.ammo = w.ammo ?? wData.magSize;
        equipWeaponState(fighter, w.weaponType, controller);
        fighter.weaponGuardTicks = 0;
        fighter.equipState = 'holstered';
        sounds.playPickup();
        addSparks(w.x, w.y, '#38bdf8', 12);
        s.floatingTexts.push({
          id: s.nextEntityId++,
          text: `${wData.name} (${fighter.ammo})`,
          x: fighter.x,
          y: fighter.y - 35,
          color: '#38bdf8',
          life: 45,
        });
        clearSpawnSlotForWeapon(s, w);
        s.worldWeapons.splice(bestIdx, 1);
        return true;
      }

      const gType = w.weaponType === WeaponType.Molotov ? GrenadeType.Molotov : GrenadeType.Frag;
      const added = addGrenades(grenades, gType, 2);
      sounds.playPickup();
      addSparks(w.x, w.y, '#38bdf8', 12);
      s.floatingTexts.push({
        id: s.nextEntityId++,
        text: `+${added} ${wData.name} (${grenades.ammo[gType]}/${GRENADE_MAX_CAPACITY})`,
        x: fighter.x,
        y: fighter.y - 35,
        color: '#38bdf8',
        life: 45,
      });
      clearSpawnSlotForWeapon(s, w);
      s.worldWeapons.splice(bestIdx, 1);
      return true;
    }

    if (allowInventoryPickup && fighter.inventory) {
      if (bestMode === 'refill') {
        const currentFirearm = fighter.inventory.primary || fighter.inventory.handgun;
        if (currentFirearm) {
          const prevAmmo =
            fighter.inventory.activeSlot === 'primary' || fighter.inventory.activeSlot === 'handgun'
              ? fighter.ammo
              : currentFirearm.ammo;
          const addedSource = w.ammo ?? wData.magSize;
          const nextAmmo = Math.min(wData.magSize, prevAmmo + addedSource);
          const gained = Math.max(0, nextAmmo - prevAmmo);
          currentFirearm.ammo = nextAmmo;
          if (fighter.inventory.activeSlot === 'primary' || fighter.inventory.activeSlot === 'handgun') {
            fighter.ammo = nextAmmo;
          }
          sounds.playPickup();
          addSparks(w.x, w.y, '#facc15', 10);
          s.floatingTexts.push({
            id: s.nextEntityId++,
            text: `+${gained} BALAS (${wData.name})`,
            x: fighter.x,
            y: fighter.y - 35,
            color: '#facc15',
            life: 45,
          });
          clearSpawnSlotForWeapon(s, w);
          s.worldWeapons.splice(bestIdx, 1);
          return true;
        }
      }

      // Guardar munición del arma de fuego activa antes de cambiar
      if (fighter.inventory.activeSlot === 'handgun' && fighter.inventory.handgun) {
        fighter.inventory.handgun.ammo = fighter.ammo;
      } else if (fighter.inventory.activeSlot === 'primary' && fighter.inventory.primary) {
        fighter.inventory.primary.ammo = fighter.ammo;
      }

      const dropX = Math.max(40, Math.min(920, fighter.x + (fighter.facingRight ? -18 : 18)));
      const newWeaponAmmo = w.ammo ?? wData.magSize;

      if (wSlot === 'melee') {
        if (fighter.inventory.melee !== WeaponType.Fists) {
          s.worldWeapons.push({
            id: s.nextEntityId++,
            weaponType: fighter.inventory.melee,
            x: dropX,
            y: fighter.y,
            baseY: fighter.y,
            bobTicks: 0,
            ageTicks: 0,
            maxLifeTicks: 900,
            pickupCooldownTicks: 42,
          });
        }
        fighter.inventory.melee = w.weaponType;
        fighter.inventory.activeSlot = 'melee';
        fighter.ammo = 0;
        equipWeaponState(fighter, w.weaponType, controller);
      } else if (wSlot === 'handgun' || wSlot === 'primary') {
        const prevFirearm = fighter.inventory.primary || fighter.inventory.handgun;
        if (prevFirearm !== null && prevFirearm.ammo > 0) {
          s.worldWeapons.push({
            id: s.nextEntityId++,
            weaponType: prevFirearm.type,
            x: dropX,
            y: fighter.y,
            baseY: fighter.y,
            bobTicks: 0,
            ageTicks: 0,
            maxLifeTicks: 900,
            pickupCooldownTicks: 42,
            ammo: prevFirearm.ammo,
          });
        }
        if (wSlot === 'handgun') {
          fighter.inventory.handgun = { type: w.weaponType, ammo: newWeaponAmmo };
          fighter.inventory.primary = null;
          fighter.inventory.activeSlot = 'handgun';
        } else {
          fighter.inventory.primary = { type: w.weaponType, ammo: newWeaponAmmo };
          fighter.inventory.handgun = null;
          fighter.inventory.activeSlot = 'primary';
        }
        fighter.ammo = newWeaponAmmo;
        equipWeaponState(fighter, w.weaponType, controller);
      }

      sounds.playPickup();
      s.floatingTexts.push({
        id: s.nextEntityId++,
        text: `¡${wData.name}!`,
        x: fighter.x,
        y: fighter.y - 35,
        color: wSlot === 'primary' ? '#eab308' : wSlot === 'handgun' ? '#38bdf8' : '#f97316',
        life: 45,
      });

      clearSpawnSlotForWeapon(s, w);
      s.worldWeapons.splice(bestIdx, 1);
      return true;
    }

    // Bot IA convencional (vsBot)
    fighter.equippedWeapon = w.weaponType;
    fighter.ammo = w.ammo ?? wData.magSize;
    clearFighterLockedAim(fighter);
    fighter.aimFacingRight = fighter.facingRight;
    fighter.isAiming = false;
    sounds.playPickup();
    equipWeaponState(fighter, w.weaponType, undefined);

    s.floatingTexts.push({
      id: s.nextEntityId++,
      text: `¡${wData.name}!`,
      x: fighter.x,
      y: fighter.y - 35,
      color: fallbackTextColor,
      life: 45,
    });

    clearSpawnSlotForWeapon(s, w);
    s.worldWeapons.splice(bestIdx, 1);
    return true;
  };

  /**
   * Determina si dos combatientes están en el mismo equipo (inmunidad a fuego amigo).
   * En 'coop': J1 (id 1) y J2 (id 2) son Equipo 1 (Supervivientes); enemigos (id >= 3) son Equipo 2 (Horda).
   * En otros modos: únicamente idA === idB.
   */
  const isSameTeam = useCallback((idA?: number, idB?: number): boolean => {
    if (idA === undefined || idB === undefined) return false;
    if (idA === idB) return true;
    if (isCoopAlliesMode) {
      const isHumanA = idA === 1 || idA === 2;
      const isHumanB = idB === 1 || idB === 2;
      if (isHumanA && isHumanB) return true;
      if (!isHumanA && !isHumanB) return true;
      return false;
    }
    if (gameMode === 'campaign') {
      if (idA !== 1 && idB !== 1) return true;
      return false;
    }
    return false;
  }, [gameMode, isCoopAlliesMode]);

  const createP2BotInstance = useCallback(
    (worldCfg: WorldConfig, currentScoreMap?: Map<number, number>): BotInstance => {
      const p1Spawn = worldCfg.spawns[0] || { x: 200, y: 460 };
      const spawnBot = isCoopCampaign
        ? { x: Math.min(ARENA_WIDTH - 160, p1Spawn.x + 56), y: p1Spawn.y }
        : worldCfg.spawns[1] || { x: 760, y: 460 };
      const effectiveP2Faction = resolvedP2Faction;
      const arch = getBotArchetype(effectiveP2Faction);
      const p2Name = `${arch.name.toUpperCase()} (J2)`;
      const state = createPlayerState(2, p2Name, false, spawnBot.x, spawnBot.y, effectiveP2Faction);
      state.faction = effectiveP2Faction;
      state.maxHealth = arch.maxHealth;
      state.health = arch.maxHealth;
      state.speedModifier = arch.speedModifier;
      state.damageDealtModifier = arch.damageDealtModifier;
      state.damageTakenModifier = arch.damageTakenModifier;
      state.meleeForceModifier = arch.meleeForceModifier;
      state.lifestealOnHit = arch.lifestealOnHit ?? 0;
      state.equippedWeapon = WeaponType.Fists;
      state.ammo = 0;
      state.characterState = 'desarmado';
      state.weaponState = 'desarmado';
      state.facingRight = isCoopCampaign;
      state.inventory = {
        melee: WeaponType.Fists,
        handgun: null,
        primary: null,
        activeSlot: 'melee',
      };
      state.slotCooldownTicks = 0;

      const p2Ctrl = new PlayerController(spawnBot.x, spawnBot.y, isCoopCampaign, 2);
      p2Ctrl.facingRight = isCoopCampaign;
      p2Ctrl.setPlayerId(2);

      let bSprite: HTMLImageElement | undefined;
      if (arch.spriteUrl) {
        bSprite = new Image();
        bSprite.src = arch.spriteUrl;
      }

      return {
        id: 2,
        slot: 0,
        faction: effectiveP2Faction,
        state,
        ai: createBotFSMData(arch.aiType, 'normal', effectiveP2Faction),
        grenades: createGrenadeInventory(
          GRENADE_MAX_CAPACITY,
          GrenadeType.Frag,
          START_WITH_GRENADES ? GRENADE_INITIAL_COUNT : 0
        ),
        controller: p2Ctrl,
        quiet: false,
        color: '#38bdf8',
        score: currentScoreMap?.get(2) ?? 0,
        sprite: bSprite,
      };
    },
    [isCoopCampaign, resolvedP2Faction]
  );

  const createCoopWaveBots = useCallback(
    (worldCfg: WorldConfig, wave: number, currentScoreMap?: Map<number, number>): BotInstance[] => {
      const waveBotCount = getCoopWaveBotCount(wave);
      const { hpMultiplier, dmgMultiplier, speedScale } = getCoopWaveStatMultipliers(wave);
      const difficulty = getCoopWaveDifficulty(wave);

      const spawns = computeFighterSpawns(worldCfg, 2 + waveBotCount);
      const botInstances: BotInstance[] = [];

      for (let idx = 0; idx < waveBotCount; idx++) {
        const id = idx + 3;
        const spec = getCoopWaveBotSpec(wave, idx, waveBotCount);
        const faction = spec.faction;
        const arch = getBotArchetype(faction);
        const spawn = spawns[idx + 2] || { x: 300 + ((idx * 140) % 550), y: 460 };
        const label = `${arch.name.toUpperCase()} (H${idx + 1})`;

        const state = createPlayerState(id, label, true, spawn.x, spawn.y, faction);
        state.faction = faction;
        state.maxHealth = Math.round(arch.maxHealth * hpMultiplier);
        state.health = state.maxHealth;
        state.speedModifier = arch.speedModifier * speedScale;
        state.damageDealtModifier = arch.damageDealtModifier * dmgMultiplier;
        state.damageTakenModifier = arch.damageTakenModifier;
        state.meleeForceModifier = arch.meleeForceModifier;
        state.lifestealOnHit = arch.lifestealOnHit ?? 0;

        state.equippedWeapon = spec.weapon;
        state.ammo = spec.ammo;
        state.characterState = spec.stance;
        state.weaponState = spec.stance;

        const rigbySlug = getBotSpriteSlug(faction);
        if (rigbySlug) {
          preloadBotRigbySheet(rigbySlug);
        }

        let bSprite: HTMLImageElement | undefined;
        if (arch.spriteUrl) {
          bSprite = new Image();
          bSprite.src = arch.spriteUrl;
        }

        botInstances.push({
          id,
          slot: idx + 1,
          faction,
          state,
          ai: createBotFSMData(arch.aiType, difficulty, faction),
          grenades: createGrenadeInventory(
            GRENADE_MAX_CAPACITY,
            GrenadeType.Frag,
            spec.fragGrenades
          ),
          controller: undefined,
          quiet: false,
          color: '#f87171',
          score: currentScoreMap?.get(id) ?? 0,
          sprite: bSprite,
        });
      }

      return botInstances;
    },
    []
  );

  const dropCoopSupplies = useCallback((s: NonNullable<typeof stateRef.current>) => {
    const eligibleWeapons = SpawnableWeaponsList.filter((w) => w !== WeaponType.Fists);
    const chosenW1 = eligibleWeapons[Math.floor(Math.random() * eligibleWeapons.length)];
    const chosenW2 = eligibleWeapons[Math.floor(Math.random() * eligibleWeapons.length)];
    const dropX1 = 340 + Math.random() * 80;
    const dropX2 = 560 + Math.random() * 80;
    const medX1 = 265 + Math.random() * 45;
    const medX2 = 650 + Math.random() * 45;
    const groundY = 475;

    s.worldWeapons.push({
      id: s.nextEntityId++,
      weaponType: chosenW1,
      x: dropX1,
      y: groundY,
      baseY: groundY,
      bobTicks: 0,
      ageTicks: 0,
      maxLifeTicks: 1080,
      pickupCooldownTicks: 20,
    });

    s.worldWeapons.push({
      id: s.nextEntityId++,
      weaponType: chosenW2,
      x: dropX2,
      y: groundY,
      baseY: groundY,
      bobTicks: 20,
      ageTicks: 0,
      maxLifeTicks: 1080,
      pickupCooldownTicks: 20,
    });

    // Soltar 2 botiquines separados para ambos protagonistas
    s.medkits.push({
      id: s.nextEntityId++,
      x: medX1,
      y: groundY,
      baseY: groundY,
      bobTicks: 0,
    });

    s.medkits.push({
      id: s.nextEntityId++,
      x: medX2,
      y: groundY,
      baseY: groundY,
      bobTicks: 16,
    });

    s.grenadePickups.push({
      id: s.nextEntityId++,
      type: Math.random() > 0.5 ? GrenadeType.Frag : GrenadeType.Molotov,
      amount: 2,
      x: 480,
      y: groundY,
      baseY: groundY,
      bobTicks: 10,
    });

    sounds.playPickup();
    sounds.playMedkit();
    addSparks(dropX1, groundY, '#facc15', 20);
    addSparks(dropX2, groundY, '#38bdf8', 20);
    addSparks(medX1, groundY, '#22c55e', 16);
    addSparks(medX2, groundY, '#22c55e', 16);
    s.floatingTexts.push({
      id: s.nextEntityId++,
      text: '¡SUMINISTROS DESPLEGADOS!',
      x: 480,
      y: groundY - 45,
      color: '#22c55e',
      life: 90,
    });
  }, []);

  const spawnNextCoopWave = useCallback(
    (s: NonNullable<typeof stateRef.current>, wave: number) => {
      const p2Bot = s.bots.find((b) => b.id === 2);
      const allWaveBots = createCoopWaveBots(s.worldConfig, wave);
      const { active, queue } = splitCoopWaveDeployment(allWaveBots, wave);
      if (p2Bot) {
        s.bots = [p2Bot, ...active];
      } else {
        s.bots = active;
      }
      s.coopWaveQueue = queue;
      s.coopSpawnCooldownTicks = COOP_REINFORCEMENT_COOLDOWN_TICKS;
      s.coopGlobalShotStaggerTicks = 0;

      // Otorgar 90 ticks (1.5 s) de invulnerabilidad a protagonistas vivos al iniciar la oleada
      if (s.p1.isAlive) {
        s.p1.invulnerabilityTicks = Math.max(
          s.p1.invulnerabilityTicks || 0,
          COOP_WAVE_START_INVULN_TICKS
        );
        s.p1Controller.isInvulnerable = true;
        s.p1Controller.invulnerableTicks = Math.max(
          s.p1Controller.invulnerableTicks || 0,
          COOP_WAVE_START_INVULN_TICKS
        );
      }
      if (p2Bot && p2Bot.state.isAlive) {
        p2Bot.state.invulnerabilityTicks = Math.max(
          p2Bot.state.invulnerabilityTicks || 0,
          COOP_WAVE_START_INVULN_TICKS
        );
        const p2Ctrl = p2Bot.controller || s.p2Controller;
        p2Ctrl.isInvulnerable = true;
        p2Ctrl.invulnerableTicks = Math.max(
          p2Ctrl.invulnerableTicks || 0,
          COOP_WAVE_START_INVULN_TICKS
        );
      }

      active.forEach((b) => {
        addSparks(b.state.x, b.state.y, '#ef4444', 20);
      });
      sounds.playRoundGong(true);
    },
    [createCoopWaveBots]
  );

  const applyCampaignWeapon = (state: PlayerState, weapon?: WeaponType) => {
    const chosen = weapon ?? WeaponType.Fists;
    if (chosen === WeaponType.Fists) {
      state.equippedWeapon = WeaponType.Fists;
      state.ammo = 0;
      state.characterState = 'desarmado';
      state.weaponState = 'desarmado';
      return;
    }
    const wData = getWeapon(chosen);
    state.equippedWeapon = chosen;
    state.ammo = wData?.magSize && wData.magSize > 0 ? wData.magSize : 0;
    const wState = isRifleWeapon(chosen)
      ? 'rifle'
      : isPistolWeapon(chosen)
      ? 'pistola'
      : isTwoHandWeapon(chosen)
      ? 'arma_dos_manos'
      : isOneHandWeapon(chosen)
      ? 'arma_una_mano'
      : 'desarmado';
    state.characterState = wState;
    state.weaponState = wState;
  };

  const pickCampaignSpawnPoint = (worldCfg: WorldConfig, avoidX: number, slotIndex: number) => {
    const candidates = computeFighterSpawns(worldCfg, 5).slice(1);
    if (candidates.length === 0) {
      return { x: avoidX < 480 ? 780 : 180, y: 460 };
    }
    const sorted = [...candidates].sort(
      (a, b) => Math.abs(b.x - avoidX) - Math.abs(a.x - avoidX)
    );
    return sorted[slotIndex % Math.min(2, sorted.length)] || sorted[0];
  };

  const createCampaignEnemyBot = useCallback(
    (
      worldCfg: WorldConfig,
      spec: CampaignEnemySpec,
      id: number,
      slotIdx: number,
      avoidX: number,
      explicitSpawn?: { x: number; y: number }
    ): BotInstance => {
      const arch = getBotArchetype(spec.faction);
      const spawn = explicitSpawn || pickCampaignSpawnPoint(worldCfg, avoidX, slotIdx);
      const label = arch.name.toUpperCase();
      const state = createPlayerState(id, label, true, spawn.x, spawn.y, spec.faction);
      state.faction = spec.faction;
      const hpMult = spec.hpMultiplier ?? 1;
      state.maxHealth = getCampaignEnemyMaxHealth(arch.maxHealth, hpMult, isCoopCampaign);
      state.health = state.maxHealth;
      state.speedModifier = arch.speedModifier;
      state.damageDealtModifier = arch.damageDealtModifier;
      state.damageTakenModifier = arch.damageTakenModifier;
      state.meleeForceModifier = arch.meleeForceModifier;
      state.lifestealOnHit = arch.lifestealOnHit ?? 0;
      state.facingRight = avoidX > spawn.x;
      state.inventory = undefined;
      applyCampaignWeapon(state, spec.weapon);

      const rigbySlug = getBotSpriteSlug(spec.faction);
      if (rigbySlug) {
        preloadBotRigbySheet(rigbySlug);
      }

      const botColors = ['#f87171', '#fb923c', '#a855f7', '#ec4899'];
      let bSprite: HTMLImageElement | undefined;
      if (arch.spriteUrl) {
        bSprite = new Image();
        bSprite.src = arch.spriteUrl;
      }

      return {
        id,
        slot: slotIdx,
        faction: spec.faction,
        state,
        ai: createBotFSMData(arch.aiType, spec.difficulty, spec.faction),
        grenades: createGrenadeInventory(
          GRENADE_MAX_CAPACITY,
          GrenadeType.Frag,
          spec.difficulty === 'hard' || spec.difficulty === 'expert' ? 1 : 0
        ),
        controller: undefined,
        quiet: false,
        color: botColors[slotIdx % botColors.length],
        score: 0,
        sprite: bSprite,
      };
    },
    [isCoopCampaign]
  );

  const createCampaignBossBot = useCallback(
    (worldCfg: WorldConfig, boss: CampaignBossSpec, id: number, avoidX: number): BotInstance => {
      const arch = getBotArchetype(boss.faction);
      const spawn = pickCampaignSpawnPoint(worldCfg, avoidX, 0);
      const state = createPlayerState(id, boss.name, true, spawn.x, spawn.y, boss.faction);
      state.faction = boss.faction;
      state.maxHealth = getCampaignBossMaxHealth(arch.maxHealth, boss.hpMultiplier, isCoopCampaign);
      state.health = state.maxHealth;
      state.speedModifier = arch.speedModifier;
      state.damageDealtModifier = arch.damageDealtModifier * boss.damageMultiplier;
      state.damageTakenModifier = arch.damageTakenModifier;
      state.meleeForceModifier = arch.meleeForceModifier * 1.1;
      state.lifestealOnHit = arch.lifestealOnHit ?? 0;
      state.facingRight = avoidX > spawn.x;
      state.inventory = undefined;
      applyCampaignWeapon(state, boss.weapon);

      const rigbySlug = getBotSpriteSlug(boss.faction);
      if (rigbySlug) {
        preloadBotRigbySheet(rigbySlug);
      }

      let bSprite: HTMLImageElement | undefined;
      if (arch.spriteUrl) {
        bSprite = new Image();
        bSprite.src = arch.spriteUrl;
      }

      return {
        id,
        slot: 0,
        faction: boss.faction,
        state,
        ai: createBotFSMData(arch.aiType, boss.difficulty, boss.faction),
        grenades: createGrenadeInventory(
          GRENADE_MAX_CAPACITY,
          GrenadeType.Frag,
          boss.grenades ?? 1
        ),
        controller: undefined,
        quiet: false,
        color: boss.badgeColor || '#dc2626',
        score: 0,
        sprite: bSprite,
        isBoss: true,
        bossTitle: boss.title,
      };
    },
    [isCoopCampaign]
  );

  /**
   * Crea las instancias de bots para la partida actual.
   * En local1v1: 1 instancia (J2) controlada por p2Controller.
   * En coop: J2 (humano, Team 1) + bots de la Oleada 1 (Team 2).
   * En campaign / campaignCoop: Etapa 1 del mundo seleccionado (+ J2 aliado en campaignCoop).
   * En vsBot: hasta ENGINE_MAX_BOTS instancias según botSlots o botFaction.
   */
  const createBotInstances = useCallback(
    (worldCfg: WorldConfig, currentScoreMap?: Map<number, number>): BotInstance[] => {
      if (gameMode === 'local1v1') {
        return [createP2BotInstance(worldCfg, currentScoreMap)];
      }

      if (gameMode === 'coop') {
        const p2 = createP2BotInstance(worldCfg, currentScoreMap);
        const waveBots = createCoopWaveBots(worldCfg, 1, currentScoreMap);
        const { active } = splitCoopWaveDeployment(waveBots, 1);
        return [p2, ...active];
      }

      if (isCampaignMode) {
        const worldDef = getCampaignWorldByIndex(campaignWorldIndex ?? 0);
        const initialBatch = worldDef.stageEnemies.slice(0, worldDef.maxSimultaneous);
        const spawns = computeFighterSpawns(worldCfg, 1 + initialBatch.length);
        const p1X = spawns[0]?.x ?? 200;
        const enemyIdBase = isCoopCampaign ? 3 : 2;
        const enemyBots = initialBatch.map((spec, idx) =>
          createCampaignEnemyBot(worldCfg, spec, idx + enemyIdBase, idx, p1X, spawns[idx + 1])
        );
        if (isCoopCampaign) {
          const p2 = createP2BotInstance(worldCfg, currentScoreMap);
          return [p2, ...enemyBots];
        }
        return enemyBots;
      }

      const configuredSlots: BotSlotConfig[] =
        botSlots && botSlots.length > 0
          ? botSlots
          : [{ faction: botFaction, difficulty: 'normal', team: 'independent' }];

      const activeSlots = configuredSlots.slice(0, ENGINE_MAX_BOTS);
      const allSpawns = computeFighterSpawns(worldCfg, 1 + activeSlots.length);

      const explicitFactions = new Set<BotFaction>();
      activeSlots.forEach((slot) => {
        if (slot.faction !== 'RANDOM') explicitFactions.add(slot.faction);
      });
      let availableFactions = CANONICAL_BOT_FACTIONS.filter((f) => !explicitFactions.has(f));

      const resolvedActiveSlots = activeSlots.map((slotCfg) => {
        if (slotCfg.faction === 'RANDOM') {
          if (availableFactions.length === 0) availableFactions = [...CANONICAL_BOT_FACTIONS];
          const randIndex = Math.floor(Math.random() * availableFactions.length);
          const randFaction = availableFactions.splice(randIndex, 1)[0];
          return { ...slotCfg, faction: randFaction };
        }
        return slotCfg;
      });

      return resolvedActiveSlots.map((slotCfg, idx) => {
        const id = idx + 2;
        const faction = slotCfg.faction as BotFaction;
        const arch = getBotArchetype(faction);
        const spawn = allSpawns[idx + 1] || { x: 760, y: 460 };
        const sameFactionCount = resolvedActiveSlots.filter((s) => s.faction === faction).length;
        const label = sameFactionCount > 1 ? `${arch.name.toUpperCase()} ${idx + 1}` : arch.name.toUpperCase();

        const state = createPlayerState(id, label, true, spawn.x, spawn.y, faction);
        state.faction = faction;
        state.maxHealth = arch.maxHealth;
        state.health = arch.maxHealth;
        state.speedModifier = arch.speedModifier;
        state.damageDealtModifier = arch.damageDealtModifier;
        state.damageTakenModifier = arch.damageTakenModifier;
        state.meleeForceModifier = arch.meleeForceModifier;
        state.lifestealOnHit = arch.lifestealOnHit ?? 0;
        state.equippedWeapon = WeaponType.Fists;
        state.ammo = 0;
        state.characterState = 'desarmado';
        state.weaponState = 'desarmado';
        state.inventory = undefined;

        const botColors = ['#f87171', '#fb923c', '#a855f7', '#ec4899', '#22d3ee'];
        let bSprite: HTMLImageElement | undefined;
        if (arch.spriteUrl && getBotSpriteSlug(faction) === null && toPlayerRigbySlug(faction) === null) {
          bSprite = new Image();
          bSprite.src = arch.spriteUrl;
        }

        return {
          id,
          slot: idx,
          slotConfig: slotCfg,
          faction,
          state,
          ai: createBotFSMData(arch.aiType, slotCfg.difficulty, faction),
          grenades: createGrenadeInventory(
            GRENADE_MAX_CAPACITY,
            GrenadeType.Frag,
            START_WITH_GRENADES ? GRENADE_INITIAL_COUNT : 0
          ),
          controller: undefined,
          quiet: false,
          color: botColors[idx % botColors.length],
          score: currentScoreMap?.get(id) ?? 0,
          sprite: bSprite,
        };
      });
    },
    [gameMode, isCampaignMode, isCoopCampaign, botFaction, botSlots, campaignWorldIndex, createCampaignEnemyBot, createCoopWaveBots, createP2BotInstance]
  );

  // Inicializar estado del juego
  useEffect(() => {
    const worldCfg = getWorldConfig(worldId);
    const effectiveP1Faction = playerFaction || BotFaction.Ninja;
    const effectiveP2Faction = resolvedP2Faction;

    const arch = getBotArchetype(effectiveP2Faction);
    const pArch = getBotArchetype(effectiveP1Faction);
    const configuredSlots: BotSlotConfig[] =
      botSlots && botSlots.length > 0
        ? botSlots
        : [{ faction: botFaction, difficulty: 'normal', team: 'independent' }];
    const activeBotCount = gameMode === 'local1v1' ? 1 : Math.min(configuredSlots.length, ENGINE_MAX_BOTS);
    const allSpawns = computeFighterSpawns(worldCfg, 1 + activeBotCount);
    const spawnP1 = allSpawns[0] || { x: 200, y: 460 };
    const p1Label = isTwoPlayerLocal ? `${pArch.name.toUpperCase()} (J1)` : pArch.name.toUpperCase();

    const p1 = createPlayerState(1, p1Label, false, spawnP1.x, spawnP1.y, effectiveP1Faction);
    p1.faction = effectiveP1Faction;
    p1.maxHealth = pArch.maxHealth;
    p1.health = pArch.maxHealth;
    p1.speedModifier = pArch.speedModifier;
    p1.damageDealtModifier = pArch.damageDealtModifier;
    p1.damageTakenModifier = pArch.damageTakenModifier;
    p1.meleeForceModifier = pArch.meleeForceModifier;
    p1.equippedWeapon = WeaponType.Fists;
    p1.ammo = 0;
    p1.characterState = 'desarmado';
    p1.weaponState = 'desarmado';
    p1.inventory = {
      melee: WeaponType.Fists,
      handgun: null,
      primary: null,
      activeSlot: 'melee',
    };
    p1.slotCooldownTicks = 0;
    p1.isSwordAttacking = false;
    p1.swordComboStep = 0;
    p1.swordAnimFrame = 0;
    p1.swordAnimTimer = 0;
    p1.swordHasHit = false;
    p1.swordComboBuffered = false;
    p1.swordComboWindowTicks = 0;
    p1.isTwoHandAttacking = false;
    p1.twoHandAttackWeapon = undefined;
    p1.twoHandAnimFrame = 0;
    p1.twoHandAnimTimer = 0;
    p1.twoHandHasHit = false;
    p1.isOneHandAttacking = false;
    p1.oneHandAnimFrame = 0;
    p1.oneHandAnimTimer = 0;
    p1.oneHandHasHit = false;

    const initialBots = createBotInstances(worldCfg);

    // PRIORIDAD #1: Precargar inmediatamente los atlas Rigby2D de los luchadores activos (P1, P2 y bots iniciales)
    // antes que el fondo y los iconos de armas para que aparezcan en frame 0 sin retrasos ni sprites legacy entrelazados.
    const preloadRigbyForFaction = (faction: BotFaction | undefined) => {
      if (!faction) return;
      const heroSlug = toPlayerRigbySlug(faction);
      if (heroSlug) {
        preloadPlayerRigbySheet(heroSlug);
        return;
      }
      const bSlug = getBotSpriteSlug(faction);
      if (bSlug) preloadBotRigbySheet(bSlug);
    };
    preloadRigbyForFaction(effectiveP1Faction);
    preloadRigbyForFaction(effectiveP2Faction);
    initialBots.forEach((bInst) => preloadRigbyForFaction(bInst.faction));

    // Cargar imagen de fondo del escenario si existe
    let bgImg: HTMLImageElement | null = null;
    const bgUrl = worldCfg.parallaxLayers.find((l) => l.imageUrl)?.imageUrl || (worldCfg.id !== 'desert' && worldCfg.id !== 'industrial' ? worldCfg.preview : undefined);
    if (bgUrl) {
      bgImg = new Image();
      bgImg.src = bgUrl;
    }

    // Configuración de hojas clásicas: los 3 protagonistas y 15 bots canónicos usan 100% Rigby2D,
    // así que evitamos descargar las ~220 hojas legacy muertas que bloqueaban la cola HTTP del navegador.
    const p1Cfg = getCharacterSpritesheetDef(effectiveP1Faction);
    const botCfg = getCharacterSpritesheetDef(effectiveP2Faction);
    const isP1Rigby = toPlayerRigbySlug(effectiveP1Faction) !== null || getBotSpriteSlug(effectiveP1Faction) !== null;
    const isP2Rigby = toPlayerRigbySlug(effectiveP2Faction) !== null || getBotSpriteSlug(effectiveP2Faction) !== null;

    const loadSheet = (url?: string, _name?: string, _faction?: string): HTMLImageElement | null => {
      if (!url) return null;
      const img = new Image();
      img.src = url;
      return img;
    };

    const p1WalkSheet = !isP1Rigby && p1Cfg.hasWalkSheet ? loadSheet(p1Cfg.walkSheetUrl, 'walk', effectiveP1Faction) : null;
    const p1RunSheet = !isP1Rigby && p1Cfg.hasRunSheet ? loadSheet(p1Cfg.runSheetUrl, 'run', effectiveP1Faction) : null;
    const p1RollSheet = !isP1Rigby && p1Cfg.hasRollSheet ? loadSheet(p1Cfg.rollSheetUrl, 'roll', effectiveP1Faction) : null;
    const p1JumpSheet = !isP1Rigby && p1Cfg.hasJumpSheet ? loadSheet(p1Cfg.jumpSheetUrl, 'jump', effectiveP1Faction) : null;
    const p1MeleeSheet = !isP1Rigby && p1Cfg.hasMeleeSheet ? loadSheet(p1Cfg.meleeSheetUrl, 'melee', effectiveP1Faction) : null;
    const p1OneHandSheet = !isP1Rigby && p1Cfg.hasOneHandAttackSheet ? loadSheet(p1Cfg.oneHandAttackSheetUrl, 'oneHandAttack', effectiveP1Faction) : null;
    const p1TwoHandSheet = !isP1Rigby && p1Cfg.hasTwoHandAttackSheet ? loadSheet(p1Cfg.twoHandAttackSheetUrl, 'twoHandAttack', effectiveP1Faction) : null;
    const p1PistolSheet = !isP1Rigby && p1Cfg.hasPistolShootSheet ? loadSheet(p1Cfg.pistolShootSheetUrl, 'pistolShoot', effectiveP1Faction) : null;
    const p1RifleSheet = !isP1Rigby && p1Cfg.hasRifleShootSheet ? loadSheet(p1Cfg.rifleShootSheetUrl, 'rifleShoot', effectiveP1Faction) : null;
    const p1ThrowUpSheet = !isP1Rigby && p1Cfg.hasThrowUpSheet ? loadSheet(p1Cfg.throwUpSheetUrl, 'throwUp', effectiveP1Faction) : null;

    const p1IdleSprite = !isP1Rigby ? loadSheet(p1Cfg.idleUrl || pArch.spriteUrl || '/assets/sprites/player/ninja.png') : null;

    const botWalkSheet = !isP2Rigby && botCfg.hasWalkSheet ? loadSheet(botCfg.walkSheetUrl, 'walk', effectiveP2Faction) : null;
    const botRunSheet = !isP2Rigby && botCfg.hasRunSheet ? loadSheet(botCfg.runSheetUrl, 'run', effectiveP2Faction) : null;
    const botRollSheet = !isP2Rigby && botCfg.hasRollSheet ? loadSheet(botCfg.rollSheetUrl, 'roll', effectiveP2Faction) : null;
    const botJumpSheet = !isP2Rigby && botCfg.hasJumpSheet ? loadSheet(botCfg.jumpSheetUrl, 'jump', effectiveP2Faction) : null;
    const botMeleeSheet = !isP2Rigby && botCfg.hasMeleeSheet ? loadSheet(botCfg.meleeSheetUrl, 'melee', effectiveP2Faction) : null;
    const botOneHandSheet = !isP2Rigby && botCfg.hasOneHandAttackSheet ? loadSheet(botCfg.oneHandAttackSheetUrl, 'oneHandAttack', effectiveP2Faction) : null;
    const botTwoHandSheet = !isP2Rigby && botCfg.hasTwoHandAttackSheet ? loadSheet(botCfg.twoHandAttackSheetUrl, 'twoHandAttack', effectiveP2Faction) : null;
    const botPistolSheet = !isP2Rigby && botCfg.hasPistolShootSheet ? loadSheet(botCfg.pistolShootSheetUrl, 'pistolShoot', effectiveP2Faction) : null;
    const botRifleSheet = !isP2Rigby && botCfg.hasRifleShootSheet ? loadSheet(botCfg.rifleShootSheetUrl, 'rifleShoot', effectiveP2Faction) : null;
    const botThrowUpSheet = !isP2Rigby && botCfg.hasThrowUpSheet ? loadSheet(botCfg.throwUpSheetUrl, 'throwUp', effectiveP2Faction) : null;

    const botIdleSprite = !isP2Rigby ? loadSheet(botCfg.idleUrl || arch.spriteUrl || '/assets/sprites/bot/agent.png') : null;

    // Precarga única del Atlas de Armas (51 PNGs en 1 sola textura) + fallback solo para assets no empacados (SVGs)
    preloadWeaponsAtlas();
    const weaponImages: Record<string, HTMLImageElement> = {};
    Object.values(WeaponDatabase).forEach((w) => {
      if (w.iconUrl && !hasWeaponAtlasFrame(w.type)) {
        const wImg = new Image();
        wImg.src = w.iconUrl;
        weaponImages[w.type] = wImg;
      }
    });

    // Hojas legacy desactivadas cuando los personajes usan Rigby2D (cero congestión HTTP y cero mezcla de sprites)
    const swordComboSheet: HTMLImageElement | null = null;
    const ninjaKatanaAttackSheet: HTMLImageElement | null = null;
    const layeredFirearmImages: Record<
      string,
      {
        body: HTMLImageElement;
        body2h: HTMLImageElement;
        arms: Record<string, HTMLImageElement>;
      }
    > = {};
    const gymratGrabSheet: HTMLImageElement | null = null;
    const santacloGrabSheet: HTMLImageElement | null = null;
    const santacloSwordComboSheet: HTMLImageElement | null = null;
    const santacloOneHandSheets: Record<string, HTMLImageElement> = {};
    const santacloTwoHandSheets: Record<string, HTMLImageElement> = {};
    const santacloThrowSheets: Record<string, HTMLImageElement> = {};
    const gymratSwordComboSheet: HTMLImageElement | null = null;
    const gymratOneHandSheets: Record<string, HTMLImageElement> = {};
    const gymratTwoHandSheets: Record<string, HTMLImageElement> = {};
    const gymratThrowSheets: Record<string, HTMLImageElement> = {};
    const ninjaThrowSheets: Record<string, HTMLImageElement> = {};
    const ninjaMacheteAttackSheet: HTMLImageElement | null = null;
    const ninjaKnifeAttackSheet: HTMLImageElement | null = null;
    const ninjaBatonAttackSheet: HTMLImageElement | null = null;
    const ninjaShockBatonAttackSheet: HTMLImageElement | null = null;
    const ninjaWhipAttackSheet: HTMLImageElement | null = null;
    const ninjaCueStickAttackSheet: HTMLImageElement | null = null;
    const ninjaUnarmedAttackSheet: HTMLImageElement | null = null;
    const ninjaAxeAttackSheet: HTMLImageElement | null = null;
    const ninjaBatAttackSheet: HTMLImageElement | null = null;
    const ninjaLeadPipeAttackSheet: HTMLImageElement | null = null;
    const ninjaHammerAttackSheet: HTMLImageElement | null = null;
    const ninjaChainsawAttackSheet: HTMLImageElement | null = null;
    const ninjaChainAttackSheet: HTMLImageElement | null = null;
    const ninjaFlagpoleAttackSheet: HTMLImageElement | null = null;
    const ninjaChairAttackSheet: HTMLImageElement | null = null;
    const ninjaPipeAttackSheet: HTMLImageElement | null = null;
    const ninjaBottleAttackSheet: HTMLImageElement | null = null;
    const ninjaTeapotAttackSheet: HTMLImageElement | null = null;
    const ninjaPillowAttackSheet: HTMLImageElement | null = null;

    // Preload grenade sprites no empacados en el atlas PNG (Flashbang.svg, Smoke.svg)
    const grenadeImages: Partial<Record<GrenadeType, HTMLImageElement>> = {};
    Object.values(GRENADE_DATABASE).forEach((g) => {
      if (!hasWeaponAtlasFrame(g.iconUrl)) {
        const gImg = new Image();
        gImg.src = g.iconUrl;
        grenadeImages[g.type] = gImg;
      }
    });

    // Inicialización de slots de spawn y armas en el mundo
    const weaponSlots = initializeWeaponSpawnSlots(worldCfg);
    const worldWeapons: WorldWeaponEntity[] = [];

    weaponSlots.forEach((slot, idx) => {
      const weaponType = SpawnableWeaponsList[Math.floor(Math.random() * SpawnableWeaponsList.length)];
      const wId = idx + 1;
      worldWeapons.push({
        id: wId,
        weaponType,
        x: slot.x,
        y: slot.y,
        baseY: slot.y,
        bobTicks: idx * 20,
        spawnSlotIndex: idx,
        ageTicks: 0,
      });
      slot.currentWeaponId = wId;
      slot.lastWeaponType = weaponType;
    });

    const hazards = createWorldHazards(worldCfg);
    const spawnBot = worldCfg.spawns[1] || { x: 760, y: 460 };
    const initialP1Grenades = createGrenadeInventory(GRENADE_MAX_CAPACITY, GrenadeType.Frag, START_WITH_GRENADES ? GRENADE_INITIAL_COUNT : 0);

    stateRef.current = {
      p1,
      p1Controller: new PlayerController(spawnP1.x, spawnP1.y, true, 1),
      bots: initialBots,
      get bot() {
        return this.bots[0]?.state;
      },
      get botAI() {
        return this.bots[0]?.ai;
      },
      get botGrenades() {
        return this.bots[0]?.grenades;
      },
      get botQuiet() {
        return this.bots[0]?.quiet ?? false;
      },
      set botQuiet(v: boolean) {
        if (this.bots[0]) this.bots[0].quiet = v;
      },
      get botScore() {
        return this.bots[0]?.score ?? 0;
      },
      set botScore(v: number) {
        if (this.bots[0]) this.bots[0].score = v;
      },
      p2Controller: initialBots[0]?.controller || new PlayerController(spawnBot.x, spawnBot.y, false, 2),
      projectiles: [],
      worldWeapons,
      weaponSlots,
      lastPickupTickByFighter: {},
      p1Grenades: initialP1Grenades,
      grenadePickups: [],
      smokeClouds: [],
      flashbangFlash: 0,
      grenadeImages,
      medkits: [],
      crates: hazards.crates,
      barrels: hazards.barrels,
      conveyors: hazards.conveyors,
      presses: hazards.presses,
      fireZones: [],
      particles: [],
      shellCasings: [],
      muzzleFlashes: [],
      floatingTexts: [],
      platforms: worldCfg.platforms,
      worldConfig: worldCfg,
      worldTick: 0,
      screenShake: 0,
      camKickX: 0,
      camKickY: 0,
      hitStopTicks: 0,
      koSlowMoTicks: 0,
      weaponSpawnTimer: 300,
      round: 1,
      p1Score: 0,
      roundActive: true,
      roundWinnerId: null,
      announcement:
        isCampaignMode
          ? `MUNDO ${(campaignWorldIndex ?? 0) + 1} · DUELO 1/${getCampaignWorldByIndex(campaignWorldIndex ?? 0).stageEnemies.length + 1}`
          : '¡PELEA!',
      announcementTicks: 90,
      coopWave: gameMode === 'coop' ? 1 : undefined,
      coopWavesCleared: gameMode === 'coop' ? 0 : undefined,
      coopIntermission: false,
      coopIntermissionTicks: 0,
      coopWaveQueue: [],
      coopSpawnCooldownTicks: COOP_REINFORCEMENT_COOLDOWN_TICKS,
      coopGlobalShotStaggerTicks: 0,
      campaignStage: isCampaignMode ? 'enemies' : undefined,
      campaignDuelIntermissionTicks: 0,
      campaignNextRivalName: '',
      campaignCurrentDuel: 1,
      campaignTotalDuels:
        isCampaignMode
          ? getCampaignWorldByIndex(campaignWorldIndex ?? 0).stageEnemies.length + 1
          : 0,
      campaignBossAlertTicks: 0,
      campaignReinforcementQueue:
        isCampaignMode
          ? getCampaignWorldByIndex(campaignWorldIndex ?? 0).stageEnemies.slice(1)
          : undefined,
      campaignNextBotId: 10,
      campaignEnemiesDefeated: 0,
      campaignEnemiesTotal:
        isCampaignMode
          ? getCampaignWorldByIndex(campaignWorldIndex ?? 0).stageEnemies.length
          : 0,
      campaignWorldIdx: isCampaignMode ? campaignWorldIndex ?? 0 : undefined,
      campaignRetiredBotIds: [],
      nextEntityId: 20,
      keys: {},
      keysJustPressed: {},
      mouseFireJust: false,
      mouseFireHeld: false,
      bgImage: bgImg,
      p1Sprite: p1IdleSprite,
      botSprite: botIdleSprite,
      p1WalkSheet,
      p1RunSheet,
      p1RollSheet,
      p1JumpSheet,
      p1MeleeSheet,
      p1OneHandSheet,
      p1TwoHandSheet,
      p1PistolSheet,
      p1RifleSheet,
      p1ThrowUpSheet,
      p1IdleSprite,
      p1SheetConfig: p1Cfg,
      botWalkSheet,
      botRunSheet,
      botRollSheet,
      botJumpSheet,
      botMeleeSheet,
      botOneHandSheet,
      botTwoHandSheet,
      botPistolSheet,
      botRifleSheet,
      botThrowUpSheet,
      botIdleSprite,
      botSheetConfig: botCfg,
      weaponImages,
      swordComboSheet,
      ninjaKatanaAttackSheet,
      layeredFirearmImages,
      gymratGrabSheet,
      santacloGrabSheet,
      santacloOneHandSheets,
      santacloTwoHandSheets,
      santacloSwordComboSheet,
      santacloThrowSheets,
      gymratOneHandSheets,
      gymratTwoHandSheets,
      gymratSwordComboSheet,
      gymratThrowSheets,
      ninjaThrowSheets,
      ninjaMacheteAttackSheet,
      ninjaKnifeAttackSheet,
      ninjaBatonAttackSheet,
      ninjaShockBatonAttackSheet,
      ninjaWhipAttackSheet,
      ninjaCueStickAttackSheet,
      ninjaUnarmedAttackSheet,
      ninjaAxeAttackSheet,
      ninjaBatAttackSheet,
      ninjaLeadPipeAttackSheet,
      ninjaHammerAttackSheet,
      ninjaChainsawAttackSheet,
      ninjaChainAttackSheet,
      ninjaFlagpoleAttackSheet,
      ninjaChairAttackSheet,
      ninjaPipeAttackSheet,
      ninjaBottleAttackSheet,
      ninjaTeapotAttackSheet,
      ninjaPillowAttackSheet,
      p1Faction: effectiveP1Faction,
      botFaction: effectiveP2Faction,
    };

    // Iniciar ambientación procedural del mundo
    sounds.startWorldAmbient(worldCfg.ambientSound);
    sounds.playRoundGong(true);

    const p1Portrait = getPlayerFactionPortrait(effectiveP1Faction);
    const p1Color = getPlayerFactionColor(effectiveP1Faction);
    const initialFighters: FighterBarData[] = [
      buildFighterBarData(p1, p1Color, p1Portrait, 0, initialP1Grenades),
      ...initialBots.map((b) =>
        buildFighterBarData(
          b.state,
          b.color,
          getBotArchetype(b.faction)?.spriteUrl || b.sprite?.src,
          b.score,
          b.grenades
        )
      ),
    ];
    setHudState((prev) => ({
      ...prev,
      fighters: initialFighters,
      roundSummary: null,
      matchSummary: null,
      playerStreak: 0,
      playerRoundDamage: 0,
      killfeed: [],
    }));

    metricsRef.current.resetMatch();
    metricsRef.current.registerFighter({
      id: p1.id,
      name: p1.name,
      color: p1Color,
      faction: effectiveP1Faction,
      isPlayer: true,
      roundsWon: 0,
    });
    for (const b of initialBots) {
      metricsRef.current.registerFighter({
        id: b.state.id,
        name: b.state.name,
        color: b.color,
        faction: b.faction,
        isPlayer: false,
        roundsWon: b.score,
      });
    }

    return () => {
      if (roundAdvanceTimerRef.current !== null) {
        window.clearTimeout(roundAdvanceTimerRef.current);
        roundAdvanceTimerRef.current = null;
      }
      sounds.stopWorldAmbient();
      stateRef.current = null;
    };
  }, [botFaction, p2Faction, playerFaction, maxRounds, worldId, campaignWorldIndex, createWorldHazards, isCampaignMode, isTwoPlayerLocal, resolvedP2Faction]);

  // Reiniciar ronda o revancha manteniendo el mundo elegido
  const restartRound = useCallback((isFullRematch: boolean = false) => {
    if (!stateRef.current) return;
    const s = stateRef.current;

    // Limpiar entradas activas y mira móvil para evitar que el luchador arranque corriendo solo al iniciar ronda 2+
    fighterDynamicsRef.current.reset();
    combatFXStoreRef.current.reset();
    clothStoreRef.current.reset();
    expressionStoreRef.current.reset();
    deathStoreRef.current.reset();
    dodgeFxUntilTickRef.current.clear();
    headshotFxUntilTickRef.current.clear();
    clashPairUntilTickRef.current.clear();
    for (let i = 0; i < tacticalRingsRef.current.length; i++) {
      tacticalRingsRef.current[i].active = false;
    }
    s.keys = {};
    s.keysJustPressed = {};
    mobileDirectAimRef.current = {
      active: false,
      aimAngle: 0,
      facingRight: true,
      autoFire: false,
    };
    const worldCfg = s.worldConfig;
    const effectiveP1Faction = playerFaction || BotFaction.Ninja;
    const effectiveP2Faction = resolvedP2Faction;
    const arch = getBotArchetype(effectiveP2Faction);
    const pArch = getBotArchetype(effectiveP1Faction);

    const configuredSlots: BotSlotConfig[] =
      botSlots && botSlots.length > 0
        ? botSlots
        : [{ faction: botFaction, difficulty: 'normal', team: 'independent' }];
    const activeBotCount = gameMode === 'local1v1' ? 1 : Math.min(configuredSlots.length, ENGINE_MAX_BOTS);
    const allSpawns = computeFighterSpawns(worldCfg, 1 + activeBotCount);
    const spawnP1 = allSpawns[0] || { x: 200, y: 460 };

    if (roundAdvanceTimerRef.current !== null) {
      window.clearTimeout(roundAdvanceTimerRef.current);
      roundAdvanceTimerRef.current = null;
    }

    if (isFullRematch) {
      s.p1Score = 0;
      s.botScore = 0;
      s.round = 1;
      metricsRef.current.resetMatch();
      setHudState((prev) => ({
        ...prev,
        p1Score: 0,
        botScore: 0,
        round: 1,
        isMatchOver: false,
        matchWinner: '',
        roundSummary: null,
        matchSummary: null,
        playerStreak: 0,
        playerRoundDamage: 0,
        killfeed: [],
      }));
    } else {
      metricsRef.current.resetRound();
    }

    const p1Label = isTwoPlayerLocal ? `${pArch.name.toUpperCase()} (J1)` : pArch.name.toUpperCase();
    const p2Label = isTwoPlayerLocal ? `${arch.name.toUpperCase()} (J2)` : arch.name.toUpperCase();

    s.p1 = createPlayerState(1, p1Label, false, spawnP1.x, spawnP1.y, effectiveP1Faction);
    s.p1.faction = effectiveP1Faction;
    s.p1.maxHealth = pArch.maxHealth;
    s.p1.health = pArch.maxHealth;
    s.p1.speedModifier = pArch.speedModifier;
    s.p1.damageDealtModifier = pArch.damageDealtModifier;
    s.p1.damageTakenModifier = pArch.damageTakenModifier;
    s.p1.meleeForceModifier = pArch.meleeForceModifier;
    s.p1.equippedWeapon = WeaponType.Fists;
    s.p1.ammo = 0;
    s.p1.characterState = 'desarmado';
    s.p1.weaponState = 'desarmado';
    s.p1.inventory = {
      melee: WeaponType.Fists,
      handgun: null,
      primary: null,
      activeSlot: 'melee',
    };
    s.p1.slotCooldownTicks = 0;
    s.p1.isSwordAttacking = false;
    s.p1.swordComboStep = 0;
    s.p1.swordAnimFrame = 0;
    s.p1.swordAnimTimer = 0;
    s.p1.swordHasHit = false;
    s.p1.swordComboBuffered = false;
    s.p1.swordComboWindowTicks = 0;
    s.p1.isOneHandAttacking = false;
    s.p1.oneHandAnimFrame = 0;
    s.p1.oneHandAnimTimer = 0;
    s.p1.oneHandHasHit = false;
    s.p1.isTwoHandAttacking = false;
    s.p1.twoHandAttackWeapon = undefined;
    s.p1.twoHandAnimFrame = 0;
    s.p1.twoHandAnimTimer = 0;
    s.p1.twoHandHasHit = false;
    s.p1.isPistolShooting = false;
    s.p1.pistolAnimFrame = 0;
    s.p1.pistolAnimTimer = 0;
    s.p1.pistolHasFired = false;
    s.p1.isRifleShooting = false;
    s.p1.rifleAnimFrame = 0;
    s.p1.rifleAnimTimer = 0;
    s.p1.rifleHasFired = false;
    s.p1.isThrowing = false;
    s.p1.throwAnimFrame = 0;
    s.p1.throwAnimTimer = 0;
    s.p1.throwHasReleased = false;
    s.p1.bleedTicks = 0;
    s.p1.bleedDamagePerTick = 0;
    s.p1.paralysisTicks = 0;
    s.p1.burnDamagePerTick = 0;
    s.p1.laserHeatTicks = 0;
    s.p1.laserOverheated = false;
    s.p1.bowChargeTicks = 0;
    s.p1.isChargingBow = false;
    s.p1.bowChargeRatio = 0;
    s.p1.visualRecoilTicks = 0;
    s.p1.visualRecoilMaxTicks = 6;
    const scoreMap = new Map<number, number>();
    if (!isFullRematch) {
      s.bots.forEach((b) => scoreMap.set(b.id, b.score));
    }
    s.bots = createBotInstances(worldCfg, isFullRematch ? undefined : scoreMap);
    if (s.bots[0]?.controller) {
      s.p2Controller = s.bots[0].controller;
    }

    // Orientar siempre a P1 hacia el rival principal y recrear p1Controller con velocidad/rodada en cero
    const primaryEnemyBot = isCoopAlliesMode
      ? s.bots.find((b) => b.id >= 3) || s.bots[0]
      : s.bots[0];
    const firstBotX = primaryEnemyBot?.state.x ?? (spawnP1.x + 100);
    const p1FacesRight = firstBotX >= spawnP1.x;
    s.p1.facingRight = p1FacesRight;
    clearFighterLockedAim(s.p1);
    s.p1.velocityX = 0;
    s.p1.velocityY = 0;
    s.p1Controller = new PlayerController(spawnP1.x, spawnP1.y, p1FacesRight, 1);
    mobileDirectAimRef.current.facingRight = p1FacesRight;

    // Reinicializar puntos de spawn y armas en plataformas
    s.weaponSlots = initializeWeaponSpawnSlots(worldCfg);
    s.worldWeapons = [];
    s.lastPickupTickByFighter = {};
    s.weaponSlots.forEach((slot, idx) => {
      const weaponType = SpawnableWeaponsList[Math.floor(Math.random() * SpawnableWeaponsList.length)];
      const wId = s.nextEntityId++;
      s.worldWeapons.push({
        id: wId,
        weaponType,
        x: slot.x,
        y: slot.y,
        baseY: slot.y,
        bobTicks: idx * 20,
        spawnSlotIndex: idx,
        ageTicks: 0,
      });
      slot.currentWeaponId = wId;
      slot.lastWeaponType = weaponType;
    });

    // Regenerar peligros si es revancha o se quedaron vacíos
    if (isFullRematch || s.crates.length === 0 || s.barrels.length === 0) {
      const hazards = createWorldHazards(worldCfg);
      s.crates = hazards.crates;
      s.barrels = hazards.barrels;
      s.conveyors = hazards.conveyors;
      s.presses = hazards.presses;
    }

    s.medkits = [];
    s.projectiles = [];
    s.particles = [];
    s.shellCasings = [];
    s.muzzleFlashes = [];
    s.camKickX = 0;
    s.camKickY = 0;
    s.koSlowMoTicks = 0;
    s.fireZones = [];
    s.p1StrengthTicks = 0;
    s.slowMoTicks = 0;
    s.floatingTexts = [];
    s.p1Grenades = createGrenadeInventory(GRENADE_MAX_CAPACITY, GrenadeType.Frag, START_WITH_GRENADES ? GRENADE_INITIAL_COUNT : 0);
    s.grenadePickups = [];
    s.smokeClouds = [];
    s.flashbangFlash = 0;
    s.roundActive = true;
    s.roundWinnerId = null;
    if (isCampaignMode) {
      const worldDef = getCampaignWorldByIndex(campaignWorldIndex ?? 0);
      s.campaignStage = 'enemies';
      s.campaignDuelIntermissionTicks = 0;
      s.campaignNextRivalName = '';
      s.campaignCurrentDuel = 1;
      s.campaignTotalDuels = worldDef.stageEnemies.length + 1;
      s.campaignBossAlertTicks = 0;
      s.campaignReinforcementQueue = worldDef.stageEnemies.slice(1);
      s.campaignNextBotId = 10;
      s.campaignEnemiesDefeated = 0;
      s.campaignEnemiesTotal = worldDef.stageEnemies.length;
      s.campaignWorldIdx = worldDef.index;
      s.campaignRetiredBotIds = [];
      s.announcement = `MUNDO ${worldDef.worldNumber} · DUELO 1/${worldDef.stageEnemies.length + 1}`;
    } else if (gameMode === 'coop') {
      s.coopWave = 1;
      s.coopWavesCleared = 0;
      s.coopIntermission = false;
      s.coopIntermissionTicks = 0;
      s.coopWaveQueue = [];
      s.coopSpawnCooldownTicks = COOP_REINFORCEMENT_COOLDOWN_TICKS;
      s.coopGlobalShotStaggerTicks = 0;
      s.p1BaseDamageModifier = s.p1.damageDealtModifier;
      s.announcement = '¡OLEADA 1!';
    } else {
      s.announcement = '¡PELEA!';
    }
    s.announcementTicks = 90;
    s.weaponSpawnTimer = 300;

    const p1Portrait = getPlayerFactionPortrait(effectiveP1Faction);
    const p1Color = getPlayerFactionColor(effectiveP1Faction);
    const roundFighters: FighterBarData[] = [
      buildFighterBarData(s.p1, p1Color, p1Portrait, s.p1Score, s.p1Grenades),
      ...s.bots.map((b) =>
        buildFighterBarData(
          b.state,
          b.color,
          getBotArchetype(b.faction)?.spriteUrl || b.sprite?.src,
          b.score,
          b.grenades
        )
      ),
    ];
    metricsRef.current.registerFighter({
      id: s.p1.id,
      name: s.p1.name,
      color: p1Color,
      faction: effectiveP1Faction,
      isPlayer: true,
      roundsWon: s.p1Score,
    });
    for (const b of s.bots) {
      metricsRef.current.registerFighter({
        id: b.state.id,
        name: b.state.name,
        color: b.color,
        faction: b.faction,
        isPlayer: false,
        roundsWon: b.score,
      });
    }

    setHudState((prev) => ({
      ...prev,
      p1Score: s.p1Score,
      botScore: s.botScore,
      round: s.round,
      isMatchOver: false,
      matchWinner: '',
      fighters: roundFighters,
      roundSummary: null,
      matchSummary: null,
      playerStreak: 0,
      playerRoundDamage: 0,
      killfeed: [],
      campaignStage: 'enemies',
      campaignEnemiesDefeated: 0,
      campaignEnemiesTotal:
        isCampaignMode
          ? getCampaignWorldByIndex(campaignWorldIndex ?? 0).stageEnemies.length
          : 0,
      campaignCurrentDuel: 1,
      campaignTotalDuels:
        isCampaignMode
          ? getCampaignWorldByIndex(campaignWorldIndex ?? 0).stageEnemies.length + 1
          : 0,
      campaignNextRivalName: '',
      campaignBoss: null,
      campaignOutcome: null,
      campaignFinalScore: 0,
    }));

    sounds.playRoundGong(true);
  }, [botFaction, p2Faction, playerFaction, createWorldHazards, botSlots, gameMode, isCampaignMode, isCoopAlliesMode, isTwoPlayerLocal, resolvedP2Faction, campaignWorldIndex, createBotInstances]);

  const handleAdvanceNextRound = useCallback(() => {
    if (roundAdvanceTimerRef.current !== null) {
      window.clearTimeout(roundAdvanceTimerRef.current);
      roundAdvanceTimerRef.current = null;
    }
    const s = stateRef.current;
    if (!s || s.roundActive) return;
    s.round++;
    restartRound(false);
  }, [restartRound]);

  // Manejador para equipar armas y consumibles en Modo Práctica
  const handleEquipPracticeWeapon = useCallback((weaponType: WeaponType) => {
    const s = stateRef.current;
    if (!s) return;
    const p1 = s.p1;
    const wData = getWeapon(weaponType);
    if (!wData) return;
    const wSlot = slotForWeapon(weaponType);

    if (wSlot === 'powerup') {
      if (weaponType === WeaponType.StrengthBoost) {
        if (s.p1BaseDamageModifier === undefined) {
          s.p1BaseDamageModifier = p1.damageDealtModifier || 1.0;
        }
        s.p1StrengthTicks = 600; // 10 segundos de super fuerza
        p1.damageDealtModifier = (s.p1BaseDamageModifier || 1.0) * 2.5;
        addSparks(p1.x, p1.y, '#a855f7', 24);
        sounds.playPickup();
        s.floatingTexts.push({
          id: s.nextEntityId++,
          text: '¡SUPER FUERZA x2.5 ACTIVADA! (10s)',
          x: p1.x,
          y: p1.y - 38,
          color: '#c084fc',
          life: 65,
        });
      } else if (weaponType === WeaponType.SloMo10) {
        s.slowMoTicks = 360; // 6 segundos de tiempo bala
        addSparks(p1.x, p1.y, '#06b6d4', 24);
        sounds.playPickup();
        s.floatingTexts.push({
          id: s.nextEntityId++,
          text: '¡ESTIMULANTE SLO-MO ACTIVADO! (6s)',
          x: p1.x,
          y: p1.y - 38,
          color: '#22d3ee',
          life: 65,
        });
      }
      setShowPracticeArsenal(false);
      tutorialInputProgressRef.current.hasOpenedRack = true;
      return;
    }

    if (p1.inventory) {
      if (wSlot === 'melee') {
        p1.inventory.melee = weaponType;
        p1.inventory.activeSlot = 'melee';
        p1.ammo = 0;
      } else if (wSlot === 'handgun') {
        p1.inventory.handgun = { type: weaponType, ammo: 999 };
        p1.inventory.primary = null;
        p1.inventory.activeSlot = 'handgun';
        p1.ammo = 999;
      } else if (wSlot === 'primary') {
        p1.inventory.primary = { type: weaponType, ammo: 999 };
        p1.inventory.handgun = null;
        p1.inventory.activeSlot = 'primary';
        p1.ammo = 999;
      } else if (wSlot === 'throwable') {
        p1.inventory.activeSlot = 'throwable';
        if (weaponType === WeaponType.Molotov || weaponType === WeaponType.Grenade) {
          const gType = weaponType === WeaponType.Molotov ? GrenadeType.Molotov : GrenadeType.Frag;
          s.p1Grenades.activeType = gType;
          s.p1Grenades.ammo[gType] = Math.max(3, s.p1Grenades.ammo[gType] || 0);
        }
        p1.ammo = 999;
      }
    }
    p1.equippedWeapon = weaponType;
    p1.ammo = wSlot === 'melee' ? 0 : 999;
    equipWeaponState(p1, weaponType, s.p1Controller);
    p1.weaponGuardTicks = 0;
    p1.weaponPickupAnimTicks = 8;
    p1.equipState = 'holstered';
    sounds.playPickup();
    s.floatingTexts.push({
      id: s.nextEntityId++,
      text: `¡EQUIPADO: ${wData.name.toUpperCase()}! (INFINITO)`,
      x: p1.x,
      y: p1.y - 72,
      color: '#facc15',
      life: 50,
    });
    setShowPracticeArsenal(false);
    tutorialInputProgressRef.current.hasOpenedRack = true;
    if (tutorialStepRef.current === 4) {
      setTutorialStep(5);
    }
  }, []);

  const resetDummyState = (dummy: PlayerState) => {
    dummy.health = dummy.maxHealth;
    dummy.isAlive = true;
    dummy.fsm = PlayerFSMState.Idle;
    dummy.x = 620;
    dummy.y = 450;
    dummy.velocityX = 0;
    dummy.velocityY = 0;
    dummy.hitstunTicks = 0;
    dummy.knockdownTicks = 0;
    dummy.getUpTicks = 0;
    dummy.invulnerabilityTicks = 0;
    dummy.isGrabbed = false;
    dummy.isOnFire = false;
    dummy.fireTicks = 0;
    dummy.burnDamagePerTick = 0;
    dummy.bleedTicks = 0;
    dummy.bleedDamagePerTick = 0;
    dummy.paralysisTicks = 0;
    dummy.laserHeatTicks = 0;
    dummy.laserOverheated = false;
    dummy.bowChargeTicks = 0;
    dummy.isChargingBow = false;
    dummy.visualRecoilTicks = 0;
    dummy.isMeleeComboAttacking = false;
    dummy.isOneHandAttacking = false;
    dummy.isTwoHandAttacking = false;
    dummy.twoHandAttackWeapon = undefined;
    dummy.isSwordAttacking = false;
    dummy.isChargingHeavy = false;
    dummy.heavyChargeTicks = 0;
  };

  // Manejador para reiniciar vida y posición del Dummy en el gimnasio
  const handleResetDummy = useCallback(() => {
    const s = stateRef.current;
    if (!s || s.bots.length === 0) return;
    resetDummyState(s.bots[0].state);
    s.floatingTexts.push({
      id: s.nextEntityId++,
      text: '¡DUMMY RESTABLECIDO! (100 HP)',
      x: 620,
      y: 410,
      color: '#22c55e',
      life: 45,
    });
  }, []);

  // Puente táctil PSP -> teclas virtuales del motor (Multi-Touch Móvil)
  const handleVirtualKey = useCallback(
    (code: string, pressed: boolean) => {
      const s = stateRef.current;
      if (!s) return;

      if (pressed) {
        sounds.resumeAudio();

        if (code === 'Escape') {
          if (showPracticeArsenalRef.current) {
            setShowPracticeArsenal(false);
            s.keys = {};
            s.keysJustPressed = {};
            return;
          }
          if (showHudEditorRef.current) {
            setShowHudEditor(false);
            setShowSettingsModal(true);
            return;
          }
          if (showSettingsModalRef.current) {
            setShowSettingsModal(false);
            return;
          }
          if (showExitConfirmRef.current) {
            setShowExitConfirm(false);
            return;
          }
          if (showControlsModalRef.current) {
            setShowControlsModal(false);
            return;
          }
          if (isMatchOverRef.current) return;
          setIsPaused((prev) => {
            const next = !prev;
            if (!next && stateRef.current) {
              stateRef.current.keysJustPressed = {};
            }
            return next;
          });
          return;
        }

        if (gameMode === 'practice' && code === 'KeyE' && s.p1) {
          const distToRack = Math.hypot(s.p1.x - 140, s.p1.y - 470);
          if (distToRack < 95) {
            s.keys = {};
            s.keysJustPressed = {};
            s.mouseFireJust = false;
            setShowPracticeArsenal((prev) => !prev);
            tutorialInputProgressRef.current.hasOpenedRack = true;
            if (tutorialStepRef.current === 4) {
              setTutorialStep(5);
            }
            return;
          }
        }

        if (!s.keys[code]) {
          s.keysJustPressed[code] = true;
        }
        s.keys[code] = true;
      } else {
        s.keys[code] = false;
      }
    },
    [gameMode]
  );

  // Puntería directa 360° desde el stick integrado en el botón derecho de Disparo (móvil Twin-Thumb)
  const mobileDirectAimRef = useRef<MobileDirectAimPayload>({
    active: false,
    aimAngle: 0,
    facingRight: true,
    autoFire: false,
  });

  const handleMobileDirectAim = useCallback((aim: MobileDirectAimPayload) => {
    mobileDirectAimRef.current = aim;
  }, []);

  // Botón táctil ARMA: recoge un arma cercana del suelo o alterna limpiamente entre las ranuras equipadas
  const handleMobileCycleWeapon = useCallback(() => {
    const s = stateRef.current;
    if (!s || !s.p1 || !s.p1.isAlive) return;
    sounds.resumeAudio();
    const p1 = s.p1;

    // Si está frente al estante de Práctica, abre la armería
    if (gameMode === 'practice' && Math.hypot(p1.x - 140, p1.y - 470) < 95) {
      s.keys = {};
      s.keysJustPressed = {};
      setShowPracticeArsenal((prev) => !prev);
      return;
    }

    // Si hay arma cercana en el suelo, simular KeyE para recogerla
    const hasNearbyPickup = s.worldWeapons.some(
      (w) => (w.pickupCooldownTicks ?? 0) <= 0 && Math.hypot(w.x - p1.x, w.y - p1.y) < 62
    );
    if (hasNearbyPickup) {
      s.keysJustPressed['KeyE'] = true;
      s.keys['KeyE'] = true;
      setTimeout(() => {
        if (stateRef.current) stateRef.current.keys['KeyE'] = false;
      }, 60);
      return;
    }

    // Si no hay arma en el suelo, alternar entre ranuras con arma disponible
    const inv = p1.inventory;
    if (!inv) return;
    const order: WeaponSlotType[] = ['primary', 'handgun', 'melee', 'throwable'];
    const curSlot = inv.activeSlot;
    const curIdx = Math.max(0, order.indexOf(curSlot));
    const nextIdObj = { current: s.nextEntityId };
    const hasGrenades = s.p1Grenades
      ? Object.values(s.p1Grenades.ammo).some((qty) => (qty || 0) > 0)
      : false;
    for (let step = 1; step <= order.length; step++) {
      const candidate = order[(curIdx + step) % order.length];
      const hasItem =
        candidate === 'melee'
          ? true
          : candidate === 'handgun'
          ? Boolean(inv.handgun)
          : candidate === 'primary'
          ? Boolean(inv.primary)
          : hasGrenades;
      if (hasItem && candidate !== curSlot) {
        switchFighterSlot(p1, candidate, s.p1Controller, s.p1Grenades, s.floatingTexts, nextIdObj);
        s.nextEntityId = nextIdObj.current;
        break;
      }
    }
  }, [gameMode]);

  // Teclado y control de eventos
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!stateRef.current) return;
      const key = e.key.toLowerCase();
      const code = e.code;

      // Modo Práctica: Si el estante de armas está abierto, aislar las teclas para la navegación del modal
      if (showPracticeArsenalRef.current) {
        if (code === 'Escape' || key === 'escape') {
          e.preventDefault();
          setShowPracticeArsenal(false);
          if (stateRef.current) {
            stateRef.current.keys = {};
            stateRef.current.keysJustPressed = {};
          }
        }
        return;
      }

      const preventedCodes = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Comma', 'Period', 'Slash'];
      if (preventedCodes.includes(code) || ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'space'].includes(key)) {
        e.preventDefault();
      }

      if (!stateRef.current.keys[code]) {
        stateRef.current.keysJustPressed[code] = true;
      }
      if (!stateRef.current.keys[key]) {
        stateRef.current.keysJustPressed[key] = true;
      }
      stateRef.current.keys[code] = true;
      stateRef.current.keys[key] = true;

      // ESC: Toggle Pausa o cerrar sub-modales (No debe pausar si la partida terminó)
      if (code === 'Escape' || key === 'escape') {
        if (showHudEditorRef.current) {
          setShowHudEditor(false);
          setShowSettingsModal(true);
          return;
        }
        if (showSettingsModalRef.current) {
          setShowSettingsModal(false);
          return;
        }
        if (showExitConfirmRef.current) {
          setShowExitConfirm(false);
          return;
        }
        if (showControlsModalRef.current) {
          setShowControlsModal(false);
          return;
        }
        if (isMatchOverRef.current) {
          return;
        }
        setIsPaused((prev) => {
          const next = !prev;
          if (!next && stateRef.current) {
            stateRef.current.keysJustPressed = {};
          }
          return next;
        });
        return;
      }

      // Interacción con Rack de Armas en Modo Práctica (tecla E)
      if (gameMode === 'practice' && (code === 'KeyE' || key === 'e')) {
        const s = stateRef.current;
        if (s && s.p1) {
          const distToRack = Math.hypot(s.p1.x - 140, s.p1.y - 470);
          if (distToRack < 95) {
            s.keys = {};
            s.keysJustPressed = {};
      s.mouseFireJust = false;
            setShowPracticeArsenal((prev) => !prev);
            tutorialInputProgressRef.current.hasOpenedRack = true;
            if (tutorialStepRef.current === 4) {
              setTutorialStep(5);
            }
            return;
          }
        }
      }

      // Alternar visualización del tutorial con H en Modo Práctica
      if (gameMode === 'practice' && (code === 'KeyH' || key === 'h')) {
        setTutorialVisible((prev) => !prev);
      }

      // Reintento rápido en Modo Campaña al caer derrotado (tecla R)
      if (isCampaignMode && isMatchOverRef.current && (code === 'KeyR' || key === 'r')) {
        e.preventDefault();
        restartRound(true);
        return;
      }

      // Teclas exclusivas de DEBUG (activas únicamente con ?debug=1 en la URL)
      const isDebug = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1';
      if (isDebug) {
        if (code === 'KeyR' || key === 'r') {
          restartRound(stateRef.current.p1Score >= Math.floor(maxRounds / 2) + 1 || stateRef.current.botScore >= Math.floor(maxRounds / 2) + 1);
        }
        if (code === 'KeyC' || key === 'c' || code === 'KeyT' || key === 't') {
          const nextType = cycleGrenadeType(stateRef.current.p1Grenades);
          const gCfg = GRENADE_DATABASE[nextType];
          sounds.playPickup();
          stateRef.current.floatingTexts.push({
            id: stateRef.current.nextEntityId++,
            text: `DEBUG: ${gCfg.shortName} (${stateRef.current.p1Grenades.ammo[nextType]} disp.)`,
            x: stateRef.current.p1.x,
            y: stateRef.current.p1.y - 35,
            color: gCfg.color,
            life: 30,
          });
        }
        if ((code === 'KeyY' || key === 'y') && gameMode === 'local1v1') {
          const p2Bot = stateRef.current.bots.find((b) => b.id === 2) || stateRef.current.bots[0];
          if (p2Bot) {
            const nextType = cycleGrenadeType(p2Bot.grenades);
            const gCfg = GRENADE_DATABASE[nextType];
            sounds.playPickup();
            stateRef.current.floatingTexts.push({
              id: stateRef.current.nextEntityId++,
              text: `DEBUG J2: ${gCfg.shortName} (${p2Bot.grenades.ammo[nextType]} disp.)`,
              x: p2Bot.state.x,
              y: p2Bot.state.y - 35,
              color: gCfg.color,
              life: 30,
            });
          }
        }
        if (code === 'KeyB' || key === 'b') {
          stateRef.current.botQuiet = !stateRef.current.botQuiet;
          setBotPracticeMode(stateRef.current.botQuiet);
          for (const b of stateRef.current.bots) {
            b.quiet = stateRef.current.botQuiet;
          }
          const bState = stateRef.current.bots[0]?.state;
          stateRef.current.floatingTexts.push({
            id: stateRef.current.nextEntityId++,
            text: stateRef.current.botQuiet ? 'BOTS: QUIETOS (PRÁCTICA)' : 'BOTS: IA ACTIVA',
            x: bState?.x ?? 760,
            y: (bState?.y ?? 460) - 45,
            color: stateRef.current.botQuiet ? '#38bdf8' : '#ef4444',
            life: 45,
          });
        }
      }

      if (e.code === 'F3') {
        e.preventDefault();
        showDebugOverlayRef.current = !showDebugOverlayRef.current;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (!stateRef.current) return;
      const key = e.key.toLowerCase();
      const code = e.code;
      stateRef.current.keys[code] = false;
      stateRef.current.keys[key] = false;
      // Preservar pulsaciones rápidas (edge) durante hit-stop para no perder combos ni dropThrough
      if (stateRef.current.hitStopTicks <= 0) {
        delete stateRef.current.keysJustPressed[code];
        delete stateRef.current.keysJustPressed[key];
      }
    };

    // Prevenir teclas pegadas al cambiar de pestaña o perder foco de ventana
    const handleResetKeys = () => {
      if (!stateRef.current) return;
      stateRef.current.keys = {};
      stateRef.current.keysJustPressed = {};
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleResetKeys);
    document.addEventListener('visibilitychange', handleResetKeys);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleResetKeys);
      document.removeEventListener('visibilitychange', handleResetKeys);
    };
  }, [restartRound, maxRounds, gameMode]);

  // Helpers de combate y efectos
  const createExplosion = (
    x: number,
    y: number,
    radius: number,
    damage: number,
    spawnFire: boolean,
    shooterId?: number
  ) => {
    if (!stateRef.current) return;
    const s = stateRef.current;
    s.screenShake = 16;
    sounds.playExplosion();

    addSparks(x, y, '#f97316', 30);
    addSparks(x, y, '#ef4444', 20);
    addSparks(x, y, '#fde047', 15);

    if (spawnFire) {
      s.fireZones.push({
        x,
        y,
        radius: radius * 0.7,
        remainingTicks: 300,
      });
    }

    const allFighters = [s.p1, ...s.bots.map((b) => b.state)];
    const attacker = shooterId !== undefined ? allFighters.find((f) => f.id === shooterId) : undefined;

    // Daño a combatientes mediante CombatSystem.applyHit con falloff, stun y hit-stop
    allFighters.forEach((target) => {
      if (!target.isAlive) return;
      if (shooterId !== undefined && isSameTeam(shooterId, target.id)) return;
      if (isFighterDodgeInvulnerable(s, target, isTwoPlayerLocal, false)) return;
      const dist = Math.hypot(target.x - x, target.y - y);
      if (dist < radius) {
        const falloff = 1 - dist / radius;
        const dealt = damage * falloff;
        const kbDir = target.x >= x ? 1 : -1;
        const kbDist = Math.max(0.2, falloff);

        const hitRes = CombatSystem.applyHit(target, {
          damage: dealt,
          kbX: kbDir * (180 + 220 * kbDist),
          kbY: -180 - 160 * kbDist,
          stunTicks: GameConstants.HitstunTicksStrong,
          hitStop: 5,
          causedKnockdown: true,
          attacker,
          screenShake: 14,
        });

        metricsRef.current.recordHit({
          attackerId: shooterId,
          victimId: target.id,
          damage: hitRes.finalDamage,
          isProjectile: false,
          isMelee: false,
          causedKnockdown: true,
          causedDeath: hitRes.isDead,
          weaponLabel: spawnFire ? 'FUEGO' : 'EXPLOSIÓN',
          kind: spawnFire ? 'fire' : 'explosion',
        });

        target.fireTicks = 180;
        target.isOnFire = true;

        syncControllerOnHit(s, target, isTwoPlayerLocal);

        target.isMeleeComboAttacking = false;
        target.comboStep = 0;
        target.meleeComboStep = 0;
        target.comboBuffered = false;
        target.comboWindowTicks = 0;
        target.isOneHandAttacking = false;
        target.isTwoHandAttacking = false;
        target.twoHandAttackWeapon = undefined;
        target.isPistolShooting = false;
        target.isRifleShooting = false;
        target.isThrowing = false;

        s.floatingTexts.push({
          id: s.nextEntityId++,
          text: `-${Math.round(hitRes.finalDamage)}`,
          x: target.x,
          y: target.y - 35,
          color: '#f97316',
          life: 40,
        });
      }
    });

    // Daño en cadena a cajas y barriles
    s.crates.forEach((c) => {
      const dist = Math.hypot(c.x + c.w / 2 - x, c.y + c.h / 2 - y);
      if (dist < radius) {
        c.health -= damage * (1 - dist / radius);
      }
    });

    s.barrels.forEach((b) => {
      const dist = Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y);
      if (dist < radius) {
        b.health -= damage * (1 - dist / radius);
        if (shooterId !== undefined) {
          b.lastHitterId = shooterId;
        }
      }
    });
  };

  /**
   * Resuelve la detonación visual y física específica según el tipo de granada arrojada:
   * - Frag: Explosión HE clásica destructiva + onda expansiva
   * - Smoke: Cortina de humo denso persistente que bloquea visión
   * - Flashbang: Ráfaga enceguecedora + aturdimiento masivo (Hitstun) a combatientes
   * - Molotov: Impacto directo y generación de zona de fuego prolongada
   */
  const triggerGrenadeDetonation = (
    s: NonNullable<typeof stateRef.current>,
    pr: ProjectileEntity
  ) => {
    if (pr.weaponType === WeaponType.C4) {
      createExplosion(pr.x, pr.y, pr.explosionRadius || 50, pr.damage || 80, false, pr.shooterId);
      addSparks(pr.x, pr.y, '#ef4444', 35);
      addSparks(pr.x, pr.y, '#f97316', 25);
      s.screenShake = 22;
      sounds.playExplosion();
      return;
    }

    if (pr.weaponType === WeaponType.Mine) {
      createExplosion(pr.x, pr.y, pr.explosionRadius || 30, pr.damage || 60, false, pr.shooterId);
      addSparks(pr.x, pr.y, '#f59e0b', 28);
      s.screenShake = 14;
      sounds.playExplosion();
      return;
    }

    if (pr.weaponType === WeaponType.Baseball) {
      return;
    }

    const gType = pr.grenadeType || GrenadeType.Frag;
    const gCfg = GRENADE_DATABASE[gType];

    switch (gType) {
      case GrenadeType.Frag: {
        createExplosion(pr.x, pr.y, pr.explosionRadius || 40, pr.damage || 50, false, pr.shooterId);
        addSparks(pr.x, pr.y, '#f97316', 30);
        addSparks(pr.x, pr.y, '#e2e8f0', 20);
        addSparks(pr.x, pr.y, '#34d399', 15);
        s.screenShake = 16;
        sounds.playExplosion();
        break;
      }

      case GrenadeType.Smoke: {
        s.screenShake = 6;
        s.smokeClouds.push({
          id: s.nextEntityId++,
          x: pr.x,
          y: pr.y,
          radius: gCfg.explosionRadius,
          remainingTicks: gCfg.smokeDurationTicks || 360,
          maxTicks: gCfg.smokeDurationTicks || 360,
        });

        // 45 partículas densas de humo
        for (let k = 0; k < 45; k++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 15 + Math.random() * 50;
          s.particles.push({
            x: pr.x + (Math.random() - 0.5) * 24,
            y: pr.y + (Math.random() - 0.5) * 18,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd * 0.4 - 10,
            life: 180 + Math.random() * 120,
            maxLife: 300,
            color: k % 2 === 0 ? 'rgba(203, 213, 225, 0.7)' : 'rgba(148, 163, 184, 0.6)',
            size: 14 + Math.random() * 16,
          });
        }

        const allSmokeFighters = [s.p1, ...s.bots.map((b) => b.state)];
        const smokeAttacker = pr.shooterId !== undefined ? allSmokeFighters.find((f) => f.id === pr.shooterId) : undefined;

        allSmokeFighters.forEach((target) => {
          if (!target.isAlive) return;
          if (pr.shooterId !== undefined && isSameTeam(pr.shooterId, target.id)) return;
          if (isFighterDodgeInvulnerable(s, target, isTwoPlayerLocal, false)) return;
          const dist = Math.hypot(target.x - pr.x, target.y - pr.y);
          if (dist < gCfg.explosionRadius) {
            const falloff = 1 - dist / gCfg.explosionRadius;
            const dealt = gCfg.damage * falloff;
            const kbDir = target.x >= pr.x ? 1 : -1;
            CombatSystem.applyHit(target, {
              damage: dealt,
              kbX: kbDir * 35 * falloff,
              kbY: -20 * falloff,
              stunTicks: 14,
              hitStop: 2,
              causedKnockdown: false,
              attacker: smokeAttacker,
              screenShake: 4,
            });
            syncControllerOnHit(s, target, isTwoPlayerLocal);
          }
        });

        s.floatingTexts.push({
          id: s.nextEntityId++,
          text: '¡CORTINA DE HUMO!',
          x: pr.x,
          y: pr.y - 30,
          color: '#cbd5e1',
          life: 45,
        });
        break;
      }

      case GrenadeType.Flashbang: {
        s.flashbangFlash = 35;
        s.screenShake = 12;
        sounds.playRoundGong(false);

        addSparks(pr.x, pr.y, '#fef08a', 35);
        addSparks(pr.x, pr.y, '#ffffff', 25);
        addSparks(pr.x, pr.y, '#38bdf8', 15);

        const allFlashFighters = [s.p1, ...s.bots.map((b) => b.state)];
        const flashAttacker = pr.shooterId !== undefined ? allFlashFighters.find((f) => f.id === pr.shooterId) : undefined;

        allFlashFighters.forEach((target) => {
          if (!target.isAlive) return;
          if (isFighterDodgeInvulnerable(s, target, isTwoPlayerLocal, false)) return;
          const dist = Math.hypot(target.x - pr.x, target.y - pr.y);
          if (dist < gCfg.explosionRadius) {
            const kbDir = target.x >= pr.x ? 1 : -1;
            CombatSystem.applyHit(target, {
              damage: gCfg.damage,
              kbX: kbDir * 80,
              kbY: -60,
              stunTicks: gCfg.stunTicks || 70,
              hitStop: 4,
              attacker: flashAttacker,
              screenShake: 12,
            });
            syncControllerOnHit(s, target, isTwoPlayerLocal);
            s.floatingTexts.push({
              id: s.nextEntityId++,
              text: '¡CEGADO / ATURDIDO!',
              x: target.x,
              y: target.y - 35,
              color: '#facc15',
              life: 45,
            });
          }
        });
        break;
      }

      case GrenadeType.Molotov: {
        sounds.playExplosion();
        addSparks(pr.x, pr.y, '#f97316', 30);
        addSparks(pr.x, pr.y, '#93c5fd', 15);
        const radius = pr.explosionRadius || gCfg.explosionRadius;
        const dmg = pr.damage || 20;
        createExplosion(pr.x, pr.y, radius, dmg, true, pr.shooterId);
        // Quemadura específica de Molotov: 5 DMG/s durante 300 ticks (5s)
        const allMolotovTargets = [s.p1, ...s.bots.map((b) => b.state)];
        for (const t of allMolotovTargets) {
          if (t.isAlive && Math.hypot(t.x - pr.x, t.y - pr.y) < radius) {
            t.fireTicks = Math.max(t.fireTicks, 300);
            t.burnDamagePerTick = Math.max(t.burnDamagePerTick || 0, 5 / 60);
            t.isOnFire = true;
          }
        }
        break;
      }
    }
  };

  // LOOP PRINCIPAL DE JUEGO (60Hz)
  useEffect(() => {
    let animId: number;

    const updateGame = () => {
      const s = stateRef.current;
      if (!s) return;
      const updateStart = performance.now();

      // B-09 HIT-STOP: Congela la física de impacto manteniendo shake, hit-flash e inputs en buffer
      if (s.hitStopTicks > 0) {
        s.hitStopTicks--;
        if (s.p1.hitFlashTicks > 0) s.p1.hitFlashTicks--;
        for (const inst of s.bots) {
          if (inst.state.hitFlashTicks > 0) inst.state.hitFlashTicks--;
        }
        if (s.screenShake > 0) {
          s.screenShake *= 0.88;
          if (s.screenShake < 0.1) s.screenShake = 0;
        }
        return;
      }

      s.worldTick++;
      if (s.koSlowMoTicks > 0) s.koSlowMoTicks--;
      if (Math.abs(s.camKickX) > 0.05) s.camKickX *= 0.78;
      else s.camKickX = 0;
      if (Math.abs(s.camKickY) > 0.05) s.camKickY *= 0.78;
      else s.camKickY = 0;

      // F7.1: Física y rebote de casquillos pixel-art contra suelo y plataformas
      stepShellCasings(s.shellCasings, s.platforms, 1 / 60, (c) => {
        sounds.playShellClink(c.kind === 'shotgun_red' || c.kind === 'shotgun_dark');
      });
      stepMuzzleFlashes(s.muzzleFlashes);

      const p1 = s.p1;
      const keys = s.keys;
      const allFighters = [s.p1, ...s.bots.map((b) => b.state)];

      for (const f of allFighters) {
        if (f.lastHitTicks !== undefined) {
          f.lastHitTicks++;
        }
      }

      // Destello blanco de golpe (Hit Flash Feedback: 2 frames)
      if (p1.hitFlashTicks > 0) p1.hitFlashTicks--;
      for (const inst of s.bots) {
        if (inst.state.hitFlashTicks > 0) inst.state.hitFlashTicks--;
      }

      // Anuncios
      if (s.announcementTicks > 0) {
        s.announcementTicks--;
        if (s.announcementTicks <= 0 && s.roundActive) {
          s.announcement = '';
        }
      }

      // Modo Práctica: Munición infinita y detección de proximidad al estante de armas
      if (gameMode === 'practice') {
        if (p1.equippedWeapon !== WeaponType.Fists && p1.ammo < 50) {
          p1.ammo = 999;
        }
        s.p1Grenades.ammo[GrenadeType.Frag] = 99;
        s.p1Grenades.ammo[GrenadeType.Molotov] = 99;

        const distToRack = Math.hypot(p1.x - 140, p1.y - 470);
        const nearRack = distToRack < 90;
        if (nearRack !== p1NearRackRef.current) {
          p1NearRackRef.current = nearRack;
          setP1NearWeaponRack(nearRack);
        }

        // Respawn instantáneo de P1 si cae o pierde vida
        if (p1.health <= 0 || p1.y > 530) {
          p1.health = p1.maxHealth;
          p1.isAlive = true;
          p1.fsm = PlayerFSMState.Idle;
          p1.x = 240;
          p1.y = 450;
          p1.velocityX = 0;
          p1.velocityY = 0;
          s.p1Controller.setPosition(240, 450);
          s.p1Controller.vx = 0;
          s.p1Controller.vy = 0;
          s.floatingTexts.push({
            id: s.nextEntityId++,
            text: '¡VIDA RESTABLECIDA!',
            x: 240,
            y: 410,
            color: '#38bdf8',
            life: 40,
          });
        }

        // Respawn instantáneo del Dummy si cae o pierde vida
        for (const inst of s.bots) {
          const b = inst.state;
          if (b.health <= 0 || b.y > 530) {
            resetDummyState(b);
            s.floatingTexts.push({
              id: s.nextEntityId++,
              text: '¡DUMMY RESTABLECIDO! (+100 HP)',
              x: 620,
              y: 410,
              color: '#22c55e',
              life: 45,
            });
            if (tutorialStepRef.current === 3) {
              setTutorialStep(4);
            }
          }
        }
      } else {
        // Comprobar muerte por caída al vacío/agua (y > 580) o salud <= 0
        if (p1.isAlive && (p1.health <= 0 || p1.y > 580)) {
          const ringOut = p1.y > 580 && p1.health > 0;
          p1.health = 0;
          p1.isAlive = false;
          PlayerFSM.tryTransition(p1, PlayerFSMState.Dead);
          if (ringOut) {
            metricsRef.current.recordHit({
              attackerId: (p1.lastHitTicks ?? 999) < 240 ? p1.lastAttackerId : undefined,
              victimId: p1.id,
              damage: 0,
              isProjectile: false,
              isMelee: false,
              causedKnockdown: false,
              causedDeath: true,
              weaponLabel: 'CAÍDA',
            });
          }
        }
        for (const inst of s.bots) {
          const b = inst.state;
          if (b.isAlive && (b.health <= 0 || b.y > 580)) {
            const ringOut = b.y > 580 && b.health > 0;
            b.health = 0;
            b.isAlive = false;
            PlayerFSM.tryTransition(b, PlayerFSMState.Dead);
            if (ringOut) {
              metricsRef.current.recordHit({
                attackerId: (b.lastHitTicks ?? 999) < 240 ? b.lastAttackerId : undefined,
                victimId: b.id,
                damage: 0,
                isProjectile: false,
                isMelee: false,
                causedKnockdown: false,
                causedDeath: true,
                weaponLabel: 'CAÍDA',
              });
            }
          }
        }
      }

      // Fin de ronda y match
      // En modo 'coop': supervivencia por oleadas. La ronda continúa mientras al menos un humano esté en pie.
      // Si ambos humanos caen al mismo tiempo -> DERROTA / FIN DE PARTIDA.
      // Si todos los bots de la oleada y la cola de refuerzos son eliminados -> OLEADA COMPLETADA -> TEMPORIZADOR 5S -> SUMINISTROS -> SIGUIENTE OLEADA.
      const aliveFighters = allFighters.filter((f) => f.isAlive);

      if (gameMode === 'coop') {
        if ((s.coopGlobalShotStaggerTicks ?? 0) > 0) {
          s.coopGlobalShotStaggerTicks = (s.coopGlobalShotStaggerTicks ?? 0) - 1;
        }

        const p2Inst = s.bots.find((b) => b.id === 2);
        const p1Alive = p1.isAlive;
        const p2Alive = p2Inst ? p2Inst.state.isAlive : false;
        const bothHumansDead = !p1Alive && !p2Alive;

        if (bothHumansDead && s.roundActive) {
          s.roundActive = false;
          const survivingEnemy = s.bots.find((b) => b.id !== 2 && b.state.isAlive);
          s.roundWinnerId = survivingEnemy ? survivingEnemy.id : -1;
          s.announcement = '¡AMBOS JUGADORES HAN CAÍDO!';
          s.announcementTicks = 9999;
          sounds.playRoundGong(false);
          setTimeout(() => {
            const wavesCleared = Math.max(0, (s.coopWave || 1) - 1);
            setHudState((prev) => ({
              ...prev,
              isMatchOver: true,
              matchWinner: `¡AMBOS JUGADORES HAN CAÍDO! OLEADAS SUPERADAS: ${wavesCleared}`,
            }));
            if (onMatchComplete) onMatchComplete(false);
          }, 1800);
        } else if (!bothHumansDead && s.roundActive) {
          const currentWave = s.coopWave || 1;
          const maxActive = getCoopMaxSimultaneous(currentWave);
          const enemyBots = s.bots.filter((b) => b.id >= 3);
          const aliveEnemyBots = enemyBots.filter((b) => b.state.isAlive);
          if (!s.coopWaveQueue) s.coopWaveQueue = [];
          const queue = s.coopWaveQueue;

          // Despliegue escalonado de refuerzos desde coopWaveQueue
          if (!s.coopIntermission && queue.length > 0) {
            if (aliveEnemyBots.length < maxActive) {
              s.coopSpawnCooldownTicks =
                (s.coopSpawnCooldownTicks ?? COOP_REINFORCEMENT_COOLDOWN_TICKS) - 1;
              if (s.coopSpawnCooldownTicks <= 0) {
                const nextReinforcement = queue.shift();
                if (nextReinforcement) {
                  // Evitar aparecer encima de un jugador vivo si el punto inicial está muy cerca
                  const minDistToHumans = Math.min(
                    p1.isAlive ? Math.hypot(nextReinforcement.state.x - p1.x, nextReinforcement.state.y - p1.y) : 9999,
                    p2Inst && p2Inst.state.isAlive
                      ? Math.hypot(nextReinforcement.state.x - p2Inst.state.x, nextReinforcement.state.y - p2Inst.state.y)
                      : 9999
                  );
                  if (minDistToHumans < 110 && s.worldConfig.spawns.length > 0) {
                    let bestSpawn = s.worldConfig.spawns[0];
                    let bestScore = -1;
                    for (const sp of s.worldConfig.spawns) {
                      const dHumans = Math.min(
                        p1.isAlive ? Math.hypot(sp.x - p1.x, sp.y - p1.y) : 9999,
                        p2Inst && p2Inst.state.isAlive
                          ? Math.hypot(sp.x - p2Inst.state.x, sp.y - p2Inst.state.y)
                          : 9999
                      );
                      if (dHumans > bestScore) {
                        bestScore = dHumans;
                        bestSpawn = sp;
                      }
                    }
                    nextReinforcement.state.x = bestSpawn.x;
                    nextReinforcement.state.y = bestSpawn.y;
                  }

                  const slug = getBotSpriteSlug(nextReinforcement.faction);
                  if (slug) preloadBotRigbySheet(slug);

                  s.bots.push(nextReinforcement);
                  addSparks(nextReinforcement.state.x, nextReinforcement.state.y, '#f97316', 20);
                  addSparks(nextReinforcement.state.x, nextReinforcement.state.y, '#ef4444', 12);
                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: 'REFUERZO ENTRANTE',
                    x: nextReinforcement.state.x,
                    y: nextReinforcement.state.y - 44,
                    color: '#fbbf24',
                    life: 70,
                  });
                }
                s.coopSpawnCooldownTicks = COOP_REINFORCEMENT_COOLDOWN_TICKS;
              }
            } else {
              s.coopSpawnCooldownTicks = COOP_REINFORCEMENT_COOLDOWN_TICKS;
            }
          }

          if (isCoopWaveCompleted(enemyBots.length, aliveEnemyBots.length, queue.length)) {
            if (!s.coopIntermission) {
              s.coopIntermission = true;
              s.coopIntermissionTicks = COOP_INTERMISSION_TICKS; // 5 segundos (300 ticks a 60fps)
              s.announcement = '¡OLEADA COMPLETADA! PREPARANDO SIGUIENTE...';
              s.announcementTicks = 180;
              sounds.playRoundGong(true);

              // Fortalecimiento progresivo acumulable por oleada superada
              s.coopWavesCleared = (s.coopWavesCleared || 0) + 1;

              const p1Arch = getBotArchetype(p1.faction || playerFaction || BotFaction.Ninja);
              const p1Buffs = computeCoopProtagonistBuffs(
                p1Arch.damageDealtModifier,
                p1Arch.speedModifier,
                s.coopWavesCleared
              );
              s.p1BaseDamageModifier = p1Buffs.damageDealtModifier;
              p1.damageDealtModifier =
                (s.p1StrengthTicks || 0) > 0
                  ? p1Buffs.damageDealtModifier * 2.5
                  : p1Buffs.damageDealtModifier;
              p1.speedModifier = p1Buffs.speedModifier;

              // Curación automática +35% HP para P1 vivo, o auto-reanimar si cayó
              if (p1.isAlive) {
                p1.health = computeCoopWaveHealHealth(p1.health, p1.maxHealth);
                addSparks(p1.x, p1.y, '#86efac', 16);
                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: '¡+35% HP · +5% DAÑO!',
                  x: p1.x,
                  y: p1.y - 42,
                  color: '#86efac',
                  life: 85,
                });
              } else {
                p1.isAlive = true;
                p1.health = Math.round(p1.maxHealth * 0.6);
                p1.x = s.worldConfig.spawns[0]?.x ?? 200;
                p1.y = s.worldConfig.spawns[0]?.y ?? 460;
                s.p1Controller.setPosition(p1.x, p1.y);
                s.p1Controller.isInvulnerable = true;
                s.p1Controller.invulnerableTicks = 120;
                PlayerFSM.tryTransition(p1, PlayerFSMState.Idle);
                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: '¡REANIMADO PARA OLEADA!',
                  x: p1.x,
                  y: p1.y - 40,
                  color: '#22c55e',
                  life: 60,
                });
              }

              if (p2Inst) {
                const p2Arch = getBotArchetype(p2Inst.faction || botFaction || BotFaction.Ninja);
                const p2Buffs = computeCoopProtagonistBuffs(
                  p2Arch.damageDealtModifier,
                  p2Arch.speedModifier,
                  s.coopWavesCleared
                );
                p2Inst.state.damageDealtModifier = p2Buffs.damageDealtModifier;
                p2Inst.state.speedModifier = p2Buffs.speedModifier;

                if (p2Inst.state.isAlive) {
                  p2Inst.state.health = computeCoopWaveHealHealth(
                    p2Inst.state.health,
                    p2Inst.state.maxHealth
                  );
                  addSparks(p2Inst.state.x, p2Inst.state.y, '#86efac', 16);
                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: '¡+35% HP · +5% DAÑO!',
                    x: p2Inst.state.x,
                    y: p2Inst.state.y - 42,
                    color: '#86efac',
                    life: 85,
                  });
                } else {
                  p2Inst.state.isAlive = true;
                  p2Inst.state.health = Math.round(p2Inst.state.maxHealth * 0.6);
                  p2Inst.state.x = s.worldConfig.spawns[1]?.x ?? 760;
                  p2Inst.state.y = s.worldConfig.spawns[1]?.y ?? 460;
                  s.p2Controller.setPosition(p2Inst.state.x, p2Inst.state.y);
                  s.p2Controller.isInvulnerable = true;
                  s.p2Controller.invulnerableTicks = 120;
                  PlayerFSM.tryTransition(p2Inst.state, PlayerFSMState.Idle);
                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: '¡REANIMADO PARA OLEADA!',
                    x: p2Inst.state.x,
                    y: p2Inst.state.y - 40,
                    color: '#38bdf8',
                    life: 60,
                  });
                }
              }

              // Desplegar suministros (armas aleatorias + 2 botiquines separados + granadas)
              dropCoopSupplies(s);
            } else {
              s.coopIntermissionTicks = (s.coopIntermissionTicks ?? COOP_INTERMISSION_TICKS) - 1;
              if (s.coopIntermissionTicks <= 0) {
                s.coopIntermission = false;
                s.coopWave = (s.coopWave || 1) + 1;
                spawnNextCoopWave(s, s.coopWave);
                s.announcement = `¡OLEADA ${s.coopWave}!`;
                s.announcementTicks = 90;
              }
            }
          }
        }

        // Sistema de reanimación interactiva en combate (cerca del compañero caído)
        if (s.roundActive) {
          // J2 vivo reanima a J1 caído
          if (!p1.isAlive && p2Alive && p2Inst) {
            const dist = Math.hypot(p2Inst.state.x - p1.x, p2Inst.state.y - p1.y);
            if (dist < 60) {
              const p2ReviveKey = !!s.keysJustPressed['KeyN'] || !!s.keysJustPressed['KeyE'] || !!s.keysJustPressed['KeyM'];
              if (p2ReviveKey) {
                p1.isAlive = true;
                p1.health = Math.round(p1.maxHealth * 0.45);
                PlayerFSM.tryTransition(p1, PlayerFSMState.Idle);
                s.p1Controller.isInvulnerable = true;
                s.p1Controller.invulnerableTicks = 120;
                sounds.playMedkit();
                addSparks(p1.x, p1.y, '#22c55e', 24);
                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: '¡REANIMADO POR J2!',
                  x: p1.x,
                  y: p1.y - 40,
                  color: '#22c55e',
                  life: 60,
                });
              }
            }
          }

          // J1 vivo reanima a J2 caído
          if (p1Alive && !p2Alive && p2Inst) {
            const dist = Math.hypot(p1.x - p2Inst.state.x, p1.y - p2Inst.state.y);
            if (dist < 60) {
              const p1ReviveKey = !!s.keysJustPressed['KeyE'] || !!s.keysJustPressed['KeyF'];
              if (p1ReviveKey) {
                p2Inst.state.isAlive = true;
                p2Inst.state.health = Math.round(p2Inst.state.maxHealth * 0.45);
                PlayerFSM.tryTransition(p2Inst.state, PlayerFSMState.Idle);
                s.p2Controller.isInvulnerable = true;
                s.p2Controller.invulnerableTicks = 120;
                sounds.playMedkit();
                addSparks(p2Inst.state.x, p2Inst.state.y, '#38bdf8', 24);
                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: '¡REANIMADO POR J1!',
                  x: p2Inst.state.x,
                  y: p2Inst.state.y - 40,
                  color: '#38bdf8',
                  life: 60,
                });
              }
            }
          }
        }
      } else if (isCampaignMode) {
        const worldDef = getCampaignWorldByIndex(s.campaignWorldIdx ?? campaignWorldIndex ?? 0);
        const totalDuels = worldDef.stageEnemies.length + 1;
        const p2Inst = isCoopCampaign ? s.bots.find((b) => b.id === 2) : undefined;
        const p1Alive = p1.isAlive;
        const p2Alive = Boolean(p2Inst && p2Inst.state.isAlive);

        if (isCampaignDefeated(p1Alive, p2Alive, isCoopCampaign) && s.roundActive) {
          s.roundActive = false;
          const survivingEnemy = filterCampaignEnemyBots(s.bots, isCoopCampaign).find((b) => b.state.isAlive);
          s.roundWinnerId = survivingEnemy ? survivingEnemy.id : -1;
          s.campaignStage = 'defeat';
          const defeatHeadline = isCoopCampaign
            ? '¡AMBOS JUGADORES HAN CAÍDO EN MODO EXTREMO!'
            : '¡DERROTA EN MODO EXTREMO!';
          s.announcement = defeatHeadline;
          s.announcementTicks = 9999;
          sounds.playRoundGong(false);
          recordCampaignDefeat();
          setTimeout(() => {
            setHudState((prev) => ({
              ...prev,
              isMatchOver: true,
              matchWinner: isCoopCampaign
                ? defeatHeadline
                : `¡CAÍSTE EN ${worldDef.name.toUpperCase()}!`,
              campaignStage: 'defeat',
              campaignOutcome: 'defeat',
            }));
            if (onMatchComplete) onMatchComplete(false);
          }, 1150);
        } else if (s.roundActive) {
          // Sistema de reanimación interactiva en combate para Modo Extremo Cooperativo (idéntico a Horda)
          if (isCoopCampaign && p2Inst) {
            if (!p1Alive && p2Alive) {
              const dist = Math.hypot(p2Inst.state.x - p1.x, p2Inst.state.y - p1.y);
              if (dist < 60) {
                const p2ReviveKey =
                  !!s.keysJustPressed['KeyN'] ||
                  !!s.keysJustPressed['KeyE'] ||
                  !!s.keysJustPressed['KeyM'];
                if (p2ReviveKey) {
                  p1.isAlive = true;
                  p1.health = Math.round(p1.maxHealth * 0.45);
                  p1.invulnerabilityTicks = Math.max(p1.invulnerabilityTicks || 0, 120);
                  PlayerFSM.tryTransition(p1, PlayerFSMState.Idle);
                  s.p1Controller.setPosition(p1.x, p1.y);
                  s.p1Controller.isInvulnerable = true;
                  s.p1Controller.invulnerableTicks = 120;
                  sounds.playMedkit();
                  addSparks(p1.x, p1.y, '#22c55e', 24);
                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: '¡REANIMADO POR J2!',
                    x: p1.x,
                    y: p1.y - 40,
                    color: '#22c55e',
                    life: 60,
                  });
                }
              }
            }

            if (p1Alive && !p2Alive) {
              const dist = Math.hypot(p1.x - p2Inst.state.x, p1.y - p2Inst.state.y);
              if (dist < 60) {
                const p1ReviveKey =
                  !!s.keysJustPressed['KeyE'] ||
                  !!s.keysJustPressed['KeyF'] ||
                  !!s.keysJustPressed['KeyN'] ||
                  !!s.keysJustPressed['KeyM'];
                if (p1ReviveKey) {
                  p2Inst.state.isAlive = true;
                  p2Inst.state.health = Math.round(p2Inst.state.maxHealth * 0.45);
                  p2Inst.state.invulnerabilityTicks = Math.max(
                    p2Inst.state.invulnerabilityTicks || 0,
                    120
                  );
                  PlayerFSM.tryTransition(p2Inst.state, PlayerFSMState.Idle);
                  const p2Ctrl = p2Inst.controller || s.p2Controller;
                  p2Ctrl.setPosition(p2Inst.state.x, p2Inst.state.y);
                  p2Ctrl.isInvulnerable = true;
                  p2Ctrl.invulnerableTicks = 120;
                  sounds.playMedkit();
                  addSparks(p2Inst.state.x, p2Inst.state.y, '#38bdf8', 24);
                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: '¡REANIMADO POR J1!',
                    x: p2Inst.state.x,
                    y: p2Inst.state.y - 40,
                    color: '#38bdf8',
                    life: 60,
                  });
                }
              }
            }
          }

          const stage = s.campaignStage || 'enemies';

          const healOrAutoReviveCampaignPlayers = (healPct: number, labelSuffix: string) => {
            if (p1.isAlive) {
              const healGain = Math.min(p1.maxHealth - p1.health, Math.round(p1.maxHealth * healPct));
              if (healGain > 0) {
                p1.health += healGain;
                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: `+${healGain} HP · ${labelSuffix}`,
                  x: p1.x,
                  y: p1.y - 42,
                  color: '#22c55e',
                  life: 65,
                });
              }
            } else if (isCoopCampaign) {
              const spawnP1 = s.worldConfig.spawns[0] || { x: 200, y: 460 };
              p1.isAlive = true;
              p1.health = Math.round(p1.maxHealth * 0.5);
              p1.x = spawnP1.x;
              p1.y = spawnP1.y;
              p1.velocityX = 0;
              p1.velocityY = 0;
              p1.invulnerabilityTicks = Math.max(p1.invulnerabilityTicks || 0, 120);
              PlayerFSM.tryTransition(p1, PlayerFSMState.Idle);
              s.p1Controller.setPosition(p1.x, p1.y);
              s.p1Controller.isInvulnerable = true;
              s.p1Controller.invulnerableTicks = 120;
              addSparks(p1.x, p1.y, '#22c55e', 24);
              s.floatingTexts.push({
                id: s.nextEntityId++,
                text: '¡J1 REANIMADO (50% HP)!',
                x: p1.x,
                y: p1.y - 42,
                color: '#22c55e',
                life: 70,
              });
            }

            if (isCoopCampaign && p2Inst) {
              if (p2Inst.state.isAlive) {
                const p2Heal = Math.min(
                  p2Inst.state.maxHealth - p2Inst.state.health,
                  Math.round(p2Inst.state.maxHealth * healPct)
                );
                if (p2Heal > 0) {
                  p2Inst.state.health += p2Heal;
                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: `+${p2Heal} HP · ${labelSuffix}`,
                    x: p2Inst.state.x,
                    y: p2Inst.state.y - 42,
                    color: '#38bdf8',
                    life: 65,
                  });
                }
              } else {
                const spawnP1 = s.worldConfig.spawns[0] || { x: 200, y: 460 };
                p2Inst.state.isAlive = true;
                p2Inst.state.health = Math.round(p2Inst.state.maxHealth * 0.5);
                p2Inst.state.x = Math.min(ARENA_WIDTH - 160, spawnP1.x + 56);
                p2Inst.state.y = spawnP1.y;
                p2Inst.state.velocityX = 0;
                p2Inst.state.velocityY = 0;
                p2Inst.state.invulnerabilityTicks = Math.max(
                  p2Inst.state.invulnerabilityTicks || 0,
                  120
                );
                PlayerFSM.tryTransition(p2Inst.state, PlayerFSMState.Idle);
                const p2Ctrl = p2Inst.controller || s.p2Controller;
                p2Ctrl.setPosition(p2Inst.state.x, p2Inst.state.y);
                p2Ctrl.isInvulnerable = true;
                p2Ctrl.invulnerableTicks = 120;
                addSparks(p2Inst.state.x, p2Inst.state.y, '#38bdf8', 24);
                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: '¡J2 REANIMADO (50% HP)!',
                  x: p2Inst.state.x,
                  y: p2Inst.state.y - 42,
                  color: '#38bdf8',
                  life: 70,
                });
              }
            }
          };

          if (stage === 'enemies') {
            if (!s.campaignRetiredBotIds) s.campaignRetiredBotIds = [];
            const enemyBots = filterCampaignEnemyBots(s.bots, isCoopCampaign);
            for (const botInst of enemyBots) {
              if (!botInst.state.isAlive && !s.campaignRetiredBotIds.includes(botInst.id)) {
                s.campaignRetiredBotIds.push(botInst.id);
                s.campaignEnemiesDefeated = (s.campaignEnemiesDefeated || 0) + 1;
              }
            }

            const aliveEnemies = enemyBots.filter((b) => b.state.isAlive);
            const queue = s.campaignReinforcementQueue || [];

            if (aliveEnemies.length === 0) {
              if (queue.length > 0) {
                // Escalera secuencial: transición dramática de 1.5s (90 ticks) + curación +25% HP / auto-revive 50%
                const nextSpec = queue[0];
                const nextArch = getBotArchetype(nextSpec.faction);
                const nextRivalName = nextArch.name.toUpperCase();
                const nextDuelNum = Math.min(totalDuels - 1, (s.campaignEnemiesDefeated || 0) + 1);

                s.campaignStage = 'duel_intermission';
                s.campaignDuelIntermissionTicks = 90; // 1.5 s a 60 Hz
                s.campaignNextRivalName = nextRivalName;
                s.campaignCurrentDuel = nextDuelNum;
                s.announcement = `DUELO ${nextDuelNum}/${totalDuels} · ${nextRivalName}`;
                s.announcementTicks = 90;
                sounds.playRoundGong(true);

                healOrAutoReviveCampaignPlayers(0.25, 'SIGUIENTE RIVAL');
              } else {
                // Cayó el último rival de la escalera -> ¡ALERTA DE JEFE! (2.2s = 132 ticks, +35% HP + suministros)
                s.campaignStage = 'boss_alert';
                s.campaignBossAlertTicks = 132; // 2.2 s a 60 Hz
                s.campaignCurrentDuel = totalDuels;
                s.campaignNextRivalName = worldDef.boss.name;
                s.announcement = '¡ALERTA DE JEFE!';
                s.announcementTicks = 132;
                sounds.playRoundGong(true);

                healOrAutoReviveCampaignPlayers(0.35, '¡PREPÁRATE!');

                const supplyAnchorX = p1.isAlive
                  ? p1.x
                  : p2Inst?.state.x ?? 480;
                const supplyAnchorY = p1.isAlive
                  ? p1.y
                  : p2Inst?.state.y ?? 420;

                const supplyCandidates: Array<{ x: number; y: number }> =
                  s.weaponSlots && s.weaponSlots.length > 0
                    ? s.weaponSlots.map((slot) => ({ x: slot.x, y: slot.y }))
                    : s.worldConfig.weaponSpawns && s.worldConfig.weaponSpawns.length > 0
                    ? s.worldConfig.weaponSpawns.map((pt) => ({ x: pt.x, y: pt.y }))
                    : [];

                const sortedSupplyPoints = [...supplyCandidates].sort(
                  (a, b) =>
                    Math.hypot(a.x - supplyAnchorX, a.y - supplyAnchorY) -
                    Math.hypot(b.x - supplyAnchorX, b.y - supplyAnchorY)
                );

                const getNearestPlatformPoint = (offsetX: number): { x: number; y: number } => {
                  const platforms = s.platforms && s.platforms.length > 0 ? s.platforms : s.worldConfig.platforms;
                  const nearestPlat = [...platforms].sort((a, b) => {
                    const ax = a.x + a.w * 0.5;
                    const bx = b.x + b.w * 0.5;
                    return (
                      Math.hypot(ax - supplyAnchorX, a.y - supplyAnchorY) -
                      Math.hypot(bx - supplyAnchorX, b.y - supplyAnchorY)
                    );
                  })[0];
                  if (nearestPlat) {
                    const minX = nearestPlat.x + Math.min(28, nearestPlat.w * 0.25);
                    const maxX = nearestPlat.x + nearestPlat.w - Math.min(28, nearestPlat.w * 0.25);
                    const clampedX = Math.max(minX, Math.min(maxX, supplyAnchorX + offsetX));
                    return { x: clampedX, y: nearestPlat.y - 18 };
                  }
                  return {
                    x: Math.max(80, Math.min(880, supplyAnchorX + offsetX)),
                    y: Math.min(440, supplyAnchorY - 12),
                  };
                };

                const medkitPos = sortedSupplyPoints[0] ?? getNearestPlatformPoint(-32);
                const weaponPos = sortedSupplyPoints[1] ?? getNearestPlatformPoint(32);

                s.medkits.push({
                  id: s.nextEntityId++,
                  x: medkitPos.x,
                  y: medkitPos.y,
                  baseY: medkitPos.y,
                  bobTicks: 0,
                });
                const eligibleSupply = SpawnableWeaponsList.filter((w) => w !== WeaponType.Fists);
                const bonusWeapon =
                  eligibleSupply[Math.floor(Math.random() * eligibleSupply.length)] ||
                  WeaponType.Shotgun;
                s.worldWeapons.push({
                  id: s.nextEntityId++,
                  weaponType: bonusWeapon,
                  x: weaponPos.x,
                  y: weaponPos.y,
                  baseY: weaponPos.y,
                  bobTicks: 10,
                  ageTicks: 0,
                  maxLifeTicks: 1200,
                  pickupCooldownTicks: 15,
                });

                // En Modo Extremo Co-op desplegar un segundo botiquín y una segunda arma para J2
                if (isCoopCampaign) {
                  const medkitPos2 = sortedSupplyPoints[2] ?? getNearestPlatformPoint(-72);
                  const weaponPos2 = sortedSupplyPoints[3] ?? getNearestPlatformPoint(72);
                  s.medkits.push({
                    id: s.nextEntityId++,
                    x: medkitPos2.x,
                    y: medkitPos2.y,
                    baseY: medkitPos2.y,
                    bobTicks: 14,
                  });
                  const bonusWeapon2 =
                    eligibleSupply[Math.floor(Math.random() * eligibleSupply.length)] ||
                    WeaponType.Carbine;
                  s.worldWeapons.push({
                    id: s.nextEntityId++,
                    weaponType: bonusWeapon2,
                    x: weaponPos2.x,
                    y: weaponPos2.y,
                    baseY: weaponPos2.y,
                    bobTicks: 22,
                    ageTicks: 0,
                    maxLifeTicks: 1200,
                    pickupCooldownTicks: 15,
                  });
                }
              }
            }
          } else if (stage === 'duel_intermission') {
            s.campaignDuelIntermissionTicks = (s.campaignDuelIntermissionTicks ?? 90) - 1;
            if (s.campaignDuelIntermissionTicks <= 0) {
              const queue = s.campaignReinforcementQueue || [];
              const nextSpec = queue.shift();
              if (nextSpec) {
                const nextId = Math.max(10, s.campaignNextBotId ?? 10);
                s.campaignNextBotId = nextId + 1;
                const avoidX = p1.isAlive ? p1.x : p2Inst?.state.x ?? 200;
                const nextBot = createCampaignEnemyBot(
                  s.worldConfig,
                  nextSpec,
                  nextId,
                  0,
                  avoidX
                );
                // Conservar a J2 en campaignCoop y garantizar 1 solo rival enemigo activo
                s.bots = isCoopCampaign && p2Inst ? [p2Inst, nextBot] : [nextBot];
                s.campaignStage = 'enemies';
                addSparks(nextBot.state.x, nextBot.state.y, '#ef4444', 20);
                sounds.playRoundGong(true);
                s.announcement = `¡${nextBot.state.name}!`;
                s.announcementTicks = 75;
                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: `¡DUELO ${s.campaignCurrentDuel || 2}/${totalDuels}!`,
                  x: nextBot.state.x,
                  y: nextBot.state.y - 44,
                  color: '#fbbf24',
                  life: 60,
                });
              } else {
                s.campaignStage = 'enemies';
              }
            }
          } else if (stage === 'boss_alert') {
            s.campaignBossAlertTicks = (s.campaignBossAlertTicks ?? 132) - 1;
            if (s.campaignBossAlertTicks <= 0) {
              s.campaignStage = 'boss';
              const bossId = Math.max(50, s.campaignNextBotId ?? 50);
              s.campaignNextBotId = bossId + 1;
              const avoidX = p1.isAlive ? p1.x : p2Inst?.state.x ?? 200;
              const bossBot = createCampaignBossBot(s.worldConfig, worldDef.boss, bossId, avoidX);
              s.bots = isCoopCampaign && p2Inst ? [p2Inst, bossBot] : [bossBot];
              s.screenShake = Math.max(s.screenShake, 10);
              sounds.playRoundGong(false);
              addSparks(bossBot.state.x, bossBot.state.y, '#dc2626', 28);
              s.announcement = worldDef.boss.name;
              s.announcementTicks = 110;
              s.floatingTexts.push({
                id: s.nextEntityId++,
                text: worldDef.boss.taunt,
                x: bossBot.state.x,
                y: bossBot.state.y - 48,
                color: '#fca5a5',
                life: 90,
              });
            }
          } else if (stage === 'boss') {
            const bossBot =
              s.bots.find((b) => b.isBoss) ||
              filterCampaignEnemyBots(s.bots, isCoopCampaign)[0];
            if (bossBot && !bossBot.state.isAlive) {
              s.roundActive = false;
              s.roundWinnerId = p1.id;
              s.campaignStage = 'victory';
              const isFinalWorld = worldDef.index >= CAMPAIGN_WORLDS.length - 1;
              const p1HpRatio = Math.max(0, p1.health) / Math.max(1, p1.maxHealth);
              const p2HpRatio =
                isCoopCampaign && p2Inst
                  ? Math.max(0, p2Inst.state.health) / Math.max(1, p2Inst.state.maxHealth)
                  : p1HpRatio;
              const combinedHpRatio = isCoopCampaign ? (p1HpRatio + p2HpRatio) * 0.5 : p1HpRatio;
              const hpBonus = Math.round(combinedHpRatio * 350);
              const killBonus = (s.campaignEnemiesDefeated || worldDef.stageEnemies.length) * 150;
              const runScore = worldDef.baseClearScore + hpBonus + killBonus;
              const updatedProg = recordCampaignVictory(worldDef.index, runScore);

              s.announcement = isFinalWorld
                ? isCoopCampaign
                  ? '¡MODO EXTREMO 2P COMPLETADO!'
                  : '¡MODO EXTREMO COMPLETADO!'
                : '¡JEFE DERROTADO!';
              s.announcementTicks = 9999;
              sounds.playRoundGong(true);

              setTimeout(() => {
                setHudState((prev) => ({
                  ...prev,
                  isMatchOver: true,
                  matchWinner: isFinalWorld
                    ? isCoopCampaign
                      ? '¡MODO EXTREMO 2P COMPLETADO!'
                      : '¡MODO EXTREMO COMPLETADO!'
                    : `¡MUNDO ${worldDef.worldNumber} SUPERADO!`,
                  campaignStage: 'victory',
                  campaignOutcome: isFinalWorld ? 'campaign_complete' : 'world_cleared',
                  campaignFinalScore: runScore,
                  campaignCompletedCount: updatedProg.completedWorldIds.length,
                }));
                if (onMatchComplete) onMatchComplete(true);
              }, 1350);
            }
          }
        }
      } else if (gameMode !== 'practice' && s.roundActive && aliveFighters.length <= 1) {
        s.roundActive = false;
        const winner = aliveFighters[0] || null;
        s.roundWinnerId = winner ? winner.id : null;
        const p1Won = winner && winner.id === p1.id;

        if (winner) {
          metricsRef.current.recordRoundWin(winner.id);
        }

        let winnerColor = '#facc15';
        if (p1Won) {
          s.p1Score++;
          s.announcement = '¡JUGADOR 1 GANA!';
          winnerColor = getPlayerFactionColor(s.p1Faction || playerFaction || BotFaction.Ninja);
          sounds.playRoundGong(true);
        } else if (winner) {
          const winningBot = s.bots.find((b) => b.state.id === winner.id);
          if (winningBot) {
            winningBot.score++;
            winnerColor = winningBot.color;
          }
          s.announcement =
            gameMode === 'local1v1'
              ? '¡JUGADOR 2 GANA!'
              : winningBot
              ? `¡${winningBot.state.name} GANA!`
              : '¡BOT GANA!';
          sounds.playRoundGong(false);
        } else {
          s.announcement = '¡EMPATE!';
          sounds.playRoundGong(false);
        }
        s.announcementTicks = 150;

        const roundSnapshot = metricsRef.current.buildSummary('round', s.round, s.announcement, winnerColor);
        const maxBotScore = Math.max(0, ...s.bots.map((b) => b.score));
        const neededWins = Math.floor(maxRounds / 2) + 1;
        if (s.p1Score >= neededWins || maxBotScore >= neededWins) {
          const matchWon = s.p1Score > maxBotScore;
          const matchHeadline = matchWon
            ? '¡VICTORIA DEL JUGADOR 1!'
            : gameMode === 'local1v1'
            ? '¡VICTORIA DEL JUGADOR 2!'
            : '¡EL BOT HA VENCIDO!';
          const matchSummary = metricsRef.current.buildSummary('match', s.round, matchHeadline, winnerColor);
          setTimeout(() => {
            if (stateRef.current) {
              stateRef.current.announcement = matchWon
                ? '¡VICTORIA TOTAL!'
                : gameMode === 'local1v1'
                ? '¡VICTORIA DEL JUGADOR 2!'
                : '¡DERROTA!';
              stateRef.current.announcementTicks = 9999;
            }
            setHudState((prev) => ({
              ...prev,
              isMatchOver: true,
              matchWinner: matchHeadline,
              roundSummary: null,
              matchSummary,
            }));
            if (onMatchComplete) onMatchComplete(matchWon);
          }, 1800);
        } else {
          setHudState((prev) => ({
            ...prev,
            p1Score: s.p1Score,
            botScore: s.botScore,
            roundSummary: roundSnapshot,
          }));
          if (roundAdvanceTimerRef.current !== null) {
            window.clearTimeout(roundAdvanceTimerRef.current);
          }
          roundAdvanceTimerRef.current = window.setTimeout(() => {
            roundAdvanceTimerRef.current = null;
            const cur = stateRef.current;
            if (cur && !cur.roundActive) {
              cur.round++;
              restartRound(false);
            }
          }, 4200);
        }
      }

      // ─────────────────────────────────────────────────────────
      // 1. INPUT HUMANO (P1)
      // ─────────────────────────────────────────────────────────
      if (p1.isAlive && s.roundActive) {
        const is1v1 = isTwoPlayerLocal;
        const scheme = controlSchemeRef.current;
        s.p1Controller.setPlayerId(1);
        const p1RawInput = s.p1Controller.readInput(keys, s.keysJustPressed, is1v1, scheme);
        const p1Combat = s.p1Controller.readCombatInput(keys, s.keysJustPressed, is1v1, scheme);

        const nextIdObj = {
          get current() {
            return s.nextEntityId;
          },
          set current(v: number) {
            s.nextEntityId = v;
          },
        };

        // Cambio de ranuras de armas P1 (1, 2, 3, 4)
        if (p1Combat.slot1Just) {
          switchFighterSlot(p1, 'melee', s.p1Controller, s.p1Grenades, s.floatingTexts, nextIdObj);
        } else if (p1Combat.slot2Just) {
          switchFighterSlot(p1, 'handgun', s.p1Controller, s.p1Grenades, s.floatingTexts, nextIdObj);
        } else if (p1Combat.slot3Just) {
          switchFighterSlot(p1, 'primary', s.p1Controller, s.p1Grenades, s.floatingTexts, nextIdObj);
        } else if (p1Combat.slot4Just) {
          switchFighterSlot(p1, 'throwable', s.p1Controller, s.p1Grenades, s.floatingTexts, nextIdObj);
        }

        const p1Paralyzed = (p1.paralysisTicks || 0) > 0;
        const moveDir = p1Paralyzed ? 0 : p1RawInput.moveDir;
        const leftKey = moveDir === -1;
        const rightKey = moveDir === 1;
        const runHeld = p1Paralyzed ? false : p1RawInput.run;
        const jumpJustPressed = p1Paralyzed ? false : p1RawInput.jump;
        const jumpHeld = p1Paralyzed ? false : p1RawInput.jumpHeld;
        const rollPressed = p1Paralyzed ? false : p1RawInput.roll;
        const dropThrough = p1Paralyzed ? false : !!p1RawInput.dropThrough;
        const p1Controls = is1v1 ? CONTROLS.LOCAL_1V1_P1 : CONTROLS.SOLO;
        const crouchHeld = p1Paralyzed ? false : isAnyPressed(keys, p1Controls.down);

        if (p1Paralyzed) {
          p1.velocityX = 0;
          s.p1Controller.vx = 0;
        }

        const isNinjaComboLocked = !!p1.isSwordAttacking || !!p1.isMeleeComboAttacking || !!p1.isOneHandAttacking || !!p1.isTwoHandAttacking || !!p1.isThrowing;
        const isShootingPistol = !!p1.isPistolShooting;

        // Postura de apunte vs disparo por pulsación con M / G:
        // - Pulsación rápida (< 8 ticks) y soltar: dispara de inmediato en la dirección actual.
        // - Mantener M / G (>= 8 ticks): desenfunda y entra en apunte con flechas; al soltar dispara en el ángulo graduado.
        const p1FireHeld = p1Paralyzed ? false : p1Combat.fire;
        const p1HasThrowableInHand = isThrowableWeapon(p1.equippedWeapon) && p1.ammo > 0;
        if (p1FireHeld && p1.isAlive && s.roundActive && !isNinjaComboLocked && !p1HasThrowableInHand) {
          ensureSlotActiveForAction(p1, 'firearm', s.p1Controller);
        }
        const p1CanAim =
          !p1Paralyzed &&
          p1.isAlive &&
          s.roundActive &&
          p1.fsm !== PlayerFSMState.KnockedDown &&
          p1.fsm !== PlayerFSMState.GetUp &&
          p1.fsm !== PlayerFSMState.Hitstun &&
          p1.fsm !== PlayerFSMState.Roll &&
          !p1.isGrappling &&
          !p1.isThrowing &&
          !isNinjaComboLocked &&
          p1.equippedWeapon !== WeaponType.Fists &&
          getWeapon(p1.equippedWeapon).category === 'Firearm';

        const p1IsFlamethrower = p1.equippedWeapon === WeaponType.Flamethrower;
        const p1IsBow = p1.equippedWeapon === WeaponType.Bow;
        const p1IsLazer = p1.equippedWeapon === WeaponType.Lazer;
        const p1IsBallisticAuto = isBallisticAutoFirearm(p1.equippedWeapon);
        let p1ReleaseFire = false;
        let p1FlameStreamPulse = false;
        let p1LaserPulse = false;
        let p1AutoFirePulse = false;

        if ((p1.autoFireCooldownTicks || 0) > 0) {
          p1.autoFireCooldownTicks = (p1.autoFireCooldownTicks || 0) - 1;
        }
        if ((p1.dryFireCooldownTicks || 0) > 0) {
          p1.dryFireCooldownTicks = (p1.dryFireCooldownTicks || 0) - 1;
        }
        p1.burstRemaining = 0;
        p1.burstTickTimer = 0;
        p1.burstCooldownTicks = 0;

        if (!p1CanAim || !p1FireHeld || !p1IsLazer || p1.ammo <= 0 || p1.laserOverheated) {
          if ((p1.laserHeatTicks || 0) > 0) {
            p1.laserHeatTicks = Math.max(0, (p1.laserHeatTicks || 0) - (p1.laserOverheated ? 1 : 2));
            if (p1.laserHeatTicks <= 0) {
              p1.laserOverheated = false;
            }
          }
        }

        if (p1.hasLockedAim && shouldReleaseLockedAim(p1)) {
          clearFighterLockedAim(p1);
        }

        const mobileAim = mobileDirectAimRef.current;
        const isMobileDirectAiming = Boolean(mobileAim.active && p1CanAim && p1FireHeld);

        if (p1CanAim && p1FireHeld) {
          p1.fireHoldTicks = (p1.fireHoldTicks || 0) + 1;
          if (p1.ammo > 0) {
            p1.dryFireLocked = false;
          }

          // Primer tick de disparo: si ya existe una mira fija persistente válida, conservarla;
          // en caso contrario inicializar hacia p1.facingRight.
          if (p1.fireHoldTicks === 1 && !isMobileDirectAiming) {
            if (p1.hasLockedAim && isAimPersistableWeapon(p1.equippedWeapon)) {
              p1.aimFacingRight = p1.lockedAimFacingRight ?? p1.facingRight;
              p1.aimAngle = p1.lockedAimAngle ?? 0;
            } else {
              p1.aimFacingRight = p1.facingRight;
              p1.aimAngle = 0;
            }
          }

          // MODO MÓVIL TWIN-THUMB: el pulgar derecho controla aimAngle y facingRight 360° en vivo
          // sin interferir con el stick de movimiento izquierdo!
          if (isMobileDirectAiming) {
            p1.isAiming = true;
            lockFighterAim(p1, mobileAim.aimAngle, mobileAim.facingRight);
            if (!p1.isPistolShooting && !p1.isRifleShooting) {
              p1.equipState = 'aiming';
            }
            if (p1IsFlamethrower && p1.ammo > 0) {
              p1.equipState = 'firing';
              if (p1.fireHoldTicks === 1 || p1.fireHoldTicks % 4 === 0) {
                p1FlameStreamPulse = true;
              }
            } else if (p1IsLazer && !p1.laserOverheated && p1.ammo > 0) {
              p1.equipState = 'firing';
              p1.laserHeatTicks = (p1.laserHeatTicks || 0) + 1;
              if (p1.laserHeatTicks >= 180) {
                p1.laserOverheated = true;
                sounds.playDryFire();
              } else if (p1.fireHoldTicks === 1 || p1.fireHoldTicks % 2 === 0) {
                p1LaserPulse = true;
              }
            } else if (p1IsBow && p1.ammo > 0) {
              p1.isChargingBow = true;
              p1.bowChargeTicks = Math.min(40, (p1.bowChargeTicks || 0) + 1);
              p1.bowChargeRatio = computeBowChargeMetrics(p1.bowChargeTicks).chargeRatio;
            } else if (p1IsBallisticAuto) {
              // Fuego automático continuo real en 360° manteniendo o arrastrando Fuego·Mira
              p1.autoFireActive = true;
              if (p1.ammo > 0) {
                p1.equipState = 'firing';
                if ((p1.autoFireCooldownTicks || 0) <= 0) {
                  p1AutoFirePulse = true;
                }
              } else if (!p1.dryFireLocked && (p1.dryFireCooldownTicks || 0) <= 0) {
                sounds.playDryFire();
                p1.dryFireLocked = true;
                p1.dryFireCooldownTicks = 18;
              }
            }
          } else if (p1IsFlamethrower && p1.ammo > 0) {
            p1.isAiming = true;
            p1.equipState = 'firing';
            if (p1.aimFacingRight === undefined) {
              p1.aimFacingRight = p1.facingRight;
            }
            if (isAnyPressed(keys, p1Controls.left)) {
              p1.aimFacingRight = false;
            } else if (isAnyPressed(keys, p1Controls.right)) {
              p1.aimFacingRight = true;
            }
            const aimStep = 0.048 * (gameSettingsRef.current?.aimSensitivity ?? 1.0);
            const curAngle = p1.aimAngle || 0;
            if (isAnyPressed(keys, p1Controls.up)) {
              p1.aimAngle = Math.max(-1.48, curAngle - aimStep);
            } else if (isAnyPressed(keys, p1Controls.down)) {
              p1.aimAngle = Math.min(1.48, curAngle + aimStep);
            }
            lockFighterAim(p1, p1.aimAngle || 0, p1.aimFacingRight ?? p1.facingRight);
            if (p1.fireHoldTicks === 1 || p1.fireHoldTicks % 4 === 0) {
              p1FlameStreamPulse = true;
            }
          } else if (p1IsLazer) {
            p1.isAiming = true;
            p1.equipState = p1.laserOverheated ? 'aiming' : 'firing';
            if (p1.aimFacingRight === undefined) {
              p1.aimFacingRight = p1.facingRight;
            }
            if (isAnyPressed(keys, p1Controls.left)) {
              p1.aimFacingRight = false;
            } else if (isAnyPressed(keys, p1Controls.right)) {
              p1.aimFacingRight = true;
            }
            const aimStep = 0.048 * (gameSettingsRef.current?.aimSensitivity ?? 1.0);
            const curAngle = p1.aimAngle || 0;
            if (isAnyPressed(keys, p1Controls.up)) {
              p1.aimAngle = Math.max(-1.48, curAngle - aimStep);
            } else if (isAnyPressed(keys, p1Controls.down)) {
              p1.aimAngle = Math.min(1.48, curAngle + aimStep);
            }
            lockFighterAim(p1, p1.aimAngle || 0, p1.aimFacingRight ?? p1.facingRight);
            if (!p1.laserOverheated && p1.ammo > 0) {
              p1.laserHeatTicks = (p1.laserHeatTicks || 0) + 1;
              if (p1.laserHeatTicks >= 180) {
                p1.laserOverheated = true;
                sounds.playDryFire();
                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: '¡LÁSER SOBRECALENTADO!',
                  x: p1.x,
                  y: p1.y - 36,
                  color: '#22d3ee',
                  life: 40,
                });
              } else if (p1.fireHoldTicks === 1 || p1.fireHoldTicks % 2 === 0) {
                p1LaserPulse = true;
              }
            } else if (!p1.dryFireLocked && (p1.dryFireCooldownTicks || 0) <= 0) {
              sounds.playDryFire();
              p1.dryFireLocked = true;
              p1.dryFireCooldownTicks = 18;
            }
          } else if (p1IsBow) {
            p1.isAiming = true;
            p1.equipState = 'aiming';
            if (p1.aimFacingRight === undefined) {
              p1.aimFacingRight = p1.facingRight;
            }
            if (isAnyPressed(keys, p1Controls.left)) {
              p1.aimFacingRight = false;
            } else if (isAnyPressed(keys, p1Controls.right)) {
              p1.aimFacingRight = true;
            }
            const aimStep = 0.048 * (gameSettingsRef.current?.aimSensitivity ?? 1.0);
            const curAngle = p1.aimAngle || 0;
            if (isAnyPressed(keys, p1Controls.up)) {
              p1.aimAngle = Math.max(-1.48, curAngle - aimStep);
            } else if (isAnyPressed(keys, p1Controls.down)) {
              p1.aimAngle = Math.min(1.48, curAngle + aimStep);
            }
            lockFighterAim(p1, p1.aimAngle || 0, p1.aimFacingRight ?? p1.facingRight);
            if (p1.ammo > 0) {
              p1.isChargingBow = true;
              p1.bowChargeTicks = Math.min(40, (p1.bowChargeTicks || 0) + 1);
              p1.bowChargeRatio = computeBowChargeMetrics(p1.bowChargeTicks).chargeRatio;
            }
          } else if (p1IsBallisticAuto) {
            // Fuego automático continuo real: en PC permite graduar ángulo con W/S/Flechas;
            // en móvil al mantener sin arrastrar conserva la mira fijada si existe.
            p1.isAiming = !isMobileRef.current;
            p1.autoFireActive = true;
            if (isMobileRef.current) {
              if (p1.hasLockedAim && isAimPersistableWeapon(p1.equippedWeapon)) {
                p1.aimFacingRight = p1.lockedAimFacingRight ?? p1.facingRight;
                p1.aimAngle = p1.lockedAimAngle ?? 0;
              } else {
                p1.aimFacingRight = p1.facingRight;
                p1.aimAngle = 0;
              }
            } else {
              if (p1.aimFacingRight === undefined) {
                p1.aimFacingRight = p1.hasLockedAim
                  ? (p1.lockedAimFacingRight ?? p1.facingRight)
                  : p1.facingRight;
              }
              if (isAnyPressed(keys, p1Controls.left)) {
                p1.aimFacingRight = false;
              } else if (isAnyPressed(keys, p1Controls.right)) {
                p1.aimFacingRight = true;
              }
              const aimStep = 0.048 * (gameSettingsRef.current?.aimSensitivity ?? 1.0);
              const curAngle = p1.aimAngle || 0;
              if (isAnyPressed(keys, p1Controls.up)) {
                p1.aimAngle = Math.max(-1.48, curAngle - aimStep);
              } else if (isAnyPressed(keys, p1Controls.down)) {
                p1.aimAngle = Math.min(1.48, curAngle + aimStep);
              }
              lockFighterAim(p1, p1.aimAngle || 0, p1.aimFacingRight ?? p1.facingRight);
            }
            if (p1.ammo > 0) {
              p1.equipState = 'firing';
              if ((p1.autoFireCooldownTicks || 0) <= 0) {
                p1AutoFirePulse = true;
              }
            } else if (!p1.dryFireLocked && (p1.dryFireCooldownTicks || 0) <= 0) {
              sounds.playDryFire();
              p1.dryFireLocked = true;
              p1.dryFireCooldownTicks = 18;
            }
          } else if (p1.fireHoldTicks >= 5) {
            if (!p1.isAiming) {
              p1.isAiming = true;
              p1.equipState = 'aiming';
              if (p1.hasLockedAim && isAimPersistableWeapon(p1.equippedWeapon)) {
                p1.aimFacingRight = p1.lockedAimFacingRight ?? p1.facingRight;
                p1.aimAngle = p1.lockedAimAngle ?? 0;
              } else {
                p1.aimFacingRight = p1.facingRight;
                p1.aimAngle = 0;
              }
            } else if (!p1.isPistolShooting && !p1.isRifleShooting) {
              p1.equipState = 'aiming';
            }

            // Las teclas direccionales del jugador (WASD en 1v1/Horda, WASD o Flechas en Solo) gradúan la mira
            if (isAnyPressed(keys, p1Controls.left)) {
              p1.aimFacingRight = false;
            } else if (isAnyPressed(keys, p1Controls.right)) {
              p1.aimFacingRight = true;
            }

            const aimStep = 0.048 * (gameSettingsRef.current?.aimSensitivity ?? 1.0);
            const curAngle = p1.aimAngle || 0;
            if (isAnyPressed(keys, p1Controls.up)) {
              p1.aimAngle = Math.max(-1.48, curAngle - aimStep);
            } else if (isAnyPressed(keys, p1Controls.down)) {
              p1.aimAngle = Math.min(1.48, curAngle + aimStep);
            }
            lockFighterAim(p1, p1.aimAngle || 0, p1.aimFacingRight ?? p1.facingRight);
          }
        } else {
          p1.autoFireActive = false;
          if (!p1FireHeld) {
            p1.dryFireLocked = false;
          }
          if (
            p1CanAim &&
            !p1FireHeld &&
            (p1.fireHoldTicks || 0) > 0 &&
            !p1IsBallisticAuto &&
            !(p1IsFlamethrower && (p1.fireHoldTicks || 0) >= 6) &&
            !(p1IsLazer && (p1.fireHoldTicks || 0) >= 2)
          ) {
            p1ReleaseFire = true;
          } else if (!p1CanAim) {
            p1.isChargingBow = false;
            p1.bowChargeTicks = 0;
            p1.bowChargeRatio = 0;
          }
          p1.fireHoldTicks = 0;
          p1.isAiming = false;
          if (p1.hasLockedAim && shouldReleaseLockedAim(p1)) {
            clearFighterLockedAim(p1);
          }
          if (!p1ReleaseFire && !p1.isPistolShooting && !p1.isRifleShooting) {
            if (p1.hasLockedAim && isAimPersistableWeapon(p1.equippedWeapon) && !shouldReleaseLockedAim(p1)) {
              p1.aimAngle = p1.lockedAimAngle ?? 0;
              p1.aimFacingRight = p1.lockedAimFacingRight ?? p1.facingRight;
              p1.equipState = 'aiming';
            } else {
              clearFighterLockedAim(p1);
              if ((p1.weaponGuardTicks || 0) > 0) {
                p1.weaponGuardTicks = (p1.weaponGuardTicks || 0) - 1;
              } else if (!isNinjaComboLocked) {
                p1.equipState = 'holstered';
              }
            }
          }
        }

        if (s.p1Controller) {
          s.p1Controller.hasHeavyRifleEquipped = isRifleWeapon(p1.equippedWeapon);
        }

        // En PC, apuntar con teclado bloquea el movimiento para usar flechas/WASD como mira;
        // en Móvil Twin-Thumb (pulgar derecho), sigues moviéndote, saltando y rodando libremente!
        const lockMoveForAim = p1.isAiming && !isMobileDirectAiming && !isMobileRef.current;
        const p1Input: PlayerInput = {
          moveDir: (p1Paralyzed || isNinjaComboLocked || lockMoveForAim) ? 0 : moveDir,
          run: (p1Paralyzed || isNinjaComboLocked || isShootingPistol || lockMoveForAim) ? false : runHeld,
          jump: (p1Paralyzed || isNinjaComboLocked || lockMoveForAim) ? false : jumpJustPressed,
          jumpHeld: (p1Paralyzed || isNinjaComboLocked || lockMoveForAim) ? false : jumpHeld,
          roll: (p1Paralyzed || isNinjaComboLocked || lockMoveForAim) ? false : rollPressed,
          dropThrough: (p1Paralyzed || isNinjaComboLocked || lockMoveForAim) ? false : dropThrough,
        };

        // Recuperación activa de derribo para P1 mediante teclas de movimiento (Flechas, salto, rodada)
        if (p1.fsm === PlayerFSMState.KnockedDown || p1.fsm === PlayerFSMState.GetUp) {
          const hasDirInput = moveDir !== 0;
          const hasVerticalInput = jumpJustPressed || (hasDirInput && rollPressed) || crouchHeld;
          const anyMovementPressed =
            hasDirInput ||
            hasVerticalInput ||
            isAnyPressed(keys, p1Controls.melee) ||
            isAnyPressed(keys, p1Controls.fire);

          // Si presiona teclas tras un mínimo amortiguamiento de impacto (4 ticks)
          if (anyMovementPressed && p1.stateTicks >= 4) {
            if ((rollPressed && hasDirInput) || (crouchHeld && hasDirInput)) {
              // Rodada de escape / recuperación inmediata
              if (hasDirInput) p1.facingRight = moveDir > 0;
              PlayerFSM.tryTransition(p1, PlayerFSMState.Roll);
              s.p1Controller.setPosition(p1.x, p1.y);
              s.p1Controller.isOnFloor = p1.onGround;
              s.p1Controller.triggerRoll(p1.facingRight ? 1 : -1);
              p1.rollTicks = GameConstants.RollDurationTicks;
              p1.invulnerabilityTicks = 20;
              sounds.playRoll();
              s.floatingTexts.push({
                id: s.nextEntityId++,
                text: '¡RODADA DE RECUPERACIÓN!',
                x: p1.x,
                y: p1.y - 28,
                color: '#38bdf8',
                life: 25,
              });
            } else if (jumpJustPressed) {
              // Salto de recuperación vertical
              PlayerFSM.tryTransition(p1, PlayerFSMState.Jump);
              s.p1Controller.setPosition(p1.x, p1.y);
              s.p1Controller.isOnFloor = false;
              s.p1Controller.vy = -GameConstants.JumpVelocity;
              p1.velocityY = -GameConstants.JumpVelocity;
              p1.invulnerabilityTicks = 16;
              sounds.playJump();
              s.floatingTexts.push({
                id: s.nextEntityId++,
                text: '¡SALTO DE RECUPERACIÓN!',
                x: p1.x,
                y: p1.y - 28,
                color: '#4ade80',
                life: 25,
              });
            } else {
              // Levantarse inmediatamente al presionar flecha izquierda / derecha, o tecla de dirección
              if (hasDirInput) {
                p1.facingRight = moveDir > 0;
                s.p1Controller.facingRight = p1.facingRight;
              }
              PlayerFSM.tryTransition(p1, PlayerFSMState.Idle);
              s.p1Controller.setPosition(p1.x, p1.y);
              s.p1Controller.isOnFloor = p1.onGround;
              s.p1Controller.state = ControllerState.Idle;
              p1.invulnerabilityTicks = 18;
              addSparks(p1.x, p1.y + 12, '#38bdf8', 8);
              s.floatingTexts.push({
                id: s.nextEntityId++,
                text: '¡DE PIE!',
                x: p1.x,
                y: p1.y - 28,
                color: '#e2e8f0',
                life: 25,
              });
            }
          }
        }

        if (
          p1.fsm === PlayerFSMState.KnockedDown ||
          p1.fsm === PlayerFSMState.GetUp ||
          p1.fsm === PlayerFSMState.Hitstun ||
          p1.fsm === PlayerFSMState.Dead
        ) {
          if (s.p1Controller.isActivelyRolling || s.p1Controller.state === ControllerState.Roll) {
            s.p1Controller.cancelRoll(true);
          }
        } else {
          const prevRoll = s.p1Controller.isActivelyRolling;
          const prevJump = s.p1Controller.state === ControllerState.Jump;
          const prevP1CtrlX = s.p1Controller.x;

          s.p1Controller.update(1 / 60, p1Input, s.platforms);
          if (gameMode === 'coop' && (s.coopWavesCleared || 0) > 0) {
            const dxP1 = s.p1Controller.x - prevP1CtrlX;
            if (Math.abs(dxP1) > 0.01) {
              const coopSpeedBonus = Math.min(0.15, (s.coopWavesCleared || 0) * 0.03);
              s.p1Controller.x = Math.max(
                24,
                Math.min(ARENA_WIDTH - 24, s.p1Controller.x + dxP1 * coopSpeedBonus)
              );
            }
          }

          // Progreso automático de tutorial por inputs del jugador (Modo Práctica)
          if (gameMode === 'practice') {
            const step = tutorialStepRef.current;
            if (step === 0 && moveDir !== 0) {
              tutorialInputProgressRef.current.moveTicks++;
              if (tutorialInputProgressRef.current.moveTicks >= 25) {
                setTutorialStep(1);
              }
            } else if (step === 1 && (jumpJustPressed || s.p1Controller.state === ControllerState.Jump)) {
              setTutorialStep(2);
            } else if (step === 2 && (rollPressed || s.p1Controller.state === ControllerState.Roll)) {
              setTutorialStep(3);
            }
          }

          const isP1NinjaIdentityNow = isNinjaFighterIdentity(
            (playerFaction || BotFaction.Ninja) === BotFaction.Gymrat
              ? 'gymrat_'
              : (playerFaction || BotFaction.Ninja) === BotFaction.Santa
              ? 'santaclo_'
              : 'ninja_',
            p1.faction ?? playerFaction,
            p1.name
          );

          const isP1NinjaOneHandStep =
            p1.isOneHandAttacking &&
            ((p1.equippedWeapon === WeaponType.Machete &&
              (p1.oneHandAnimFrame || 0) === 1 &&
              !!(s.ninjaMacheteAttackSheet && s.ninjaMacheteAttackSheet.complete && s.ninjaMacheteAttackSheet.naturalWidth > 0)) ||
              (p1.equippedWeapon === WeaponType.Knife &&
                (p1.oneHandAnimFrame || 0) === 1 &&
                !!(s.ninjaKnifeAttackSheet && s.ninjaKnifeAttackSheet.complete && s.ninjaKnifeAttackSheet.naturalWidth > 0)) ||
              (p1.equippedWeapon === WeaponType.Baton &&
                ((p1.oneHandAnimFrame || 0) === 1 || (p1.oneHandAnimFrame || 0) === 2) &&
                !!(s.ninjaBatonAttackSheet && s.ninjaBatonAttackSheet.complete && s.ninjaBatonAttackSheet.naturalWidth > 0)) ||
              (p1.equippedWeapon === WeaponType.ShockBaton &&
                (p1.oneHandAnimFrame || 0) === 1 &&
                !!(s.ninjaShockBatonAttackSheet && s.ninjaShockBatonAttackSheet.complete && s.ninjaShockBatonAttackSheet.naturalWidth > 0)) ||
              (p1.equippedWeapon === WeaponType.Whip &&
                (p1.oneHandAnimFrame || 0) === 1 &&
                !!(s.ninjaWhipAttackSheet && s.ninjaWhipAttackSheet.complete && s.ninjaWhipAttackSheet.naturalWidth > 0)) ||
              (p1.equippedWeapon === WeaponType.CueStick &&
                (p1.oneHandAnimFrame || 0) === 1 &&
                !!(s.ninjaCueStickAttackSheet && s.ninjaCueStickAttackSheet.complete && s.ninjaCueStickAttackSheet.naturalWidth > 0))) &&
            isP1NinjaIdentityNow;

          const isP1NinjaUnarmedStep =
            p1.isMeleeComboAttacking &&
            isP1NinjaIdentityNow &&
            (p1.meleeAnimFrame >= 1 && p1.meleeAnimFrame <= 3) &&
            !!(s.ninjaUnarmedAttackSheet && s.ninjaUnarmedAttackSheet.complete && s.ninjaUnarmedAttackSheet.naturalWidth > 0);

          const p1ActiveTwoHandWeapon = p1.twoHandAttackWeapon || p1.equippedWeapon;
          const isP1NinjaTwoHandStep =
            p1.isTwoHandAttacking &&
            isP1NinjaIdentityNow &&
            ((p1ActiveTwoHandWeapon === WeaponType.Axe &&
              (p1.twoHandAnimFrame || 0) === 1 &&
              !!(s.ninjaAxeAttackSheet && s.ninjaAxeAttackSheet.complete && s.ninjaAxeAttackSheet.naturalWidth > 0)) ||
              (p1ActiveTwoHandWeapon === WeaponType.Bat &&
                (p1.twoHandAnimFrame || 0) === 1 &&
                !!(s.ninjaBatAttackSheet && s.ninjaBatAttackSheet.complete && s.ninjaBatAttackSheet.naturalWidth > 0)) ||
              (p1ActiveTwoHandWeapon === WeaponType.LeadPipe &&
                (p1.twoHandAnimFrame || 0) === 1 &&
                !!(s.ninjaLeadPipeAttackSheet && s.ninjaLeadPipeAttackSheet.complete && s.ninjaLeadPipeAttackSheet.naturalWidth > 0)) ||
              (p1ActiveTwoHandWeapon === WeaponType.Hammer &&
                (p1.twoHandAnimFrame || 0) === 1 &&
                !!(s.ninjaHammerAttackSheet && s.ninjaHammerAttackSheet.complete && s.ninjaHammerAttackSheet.naturalWidth > 0)) ||
              (p1ActiveTwoHandWeapon === WeaponType.Chainsaw &&
                (p1.twoHandAnimFrame || 0) === 1 &&
                (p1.twoHandAnimTimer || 0) <= 5 &&
                !!(s.ninjaChainsawAttackSheet && s.ninjaChainsawAttackSheet.complete && s.ninjaChainsawAttackSheet.naturalWidth > 0)) ||
              (p1ActiveTwoHandWeapon === WeaponType.Chain &&
                (p1.twoHandAnimFrame || 0) === 1 &&
                !!(s.ninjaChainAttackSheet && s.ninjaChainAttackSheet.complete && s.ninjaChainAttackSheet.naturalWidth > 0)) ||
              (p1ActiveTwoHandWeapon === WeaponType.Flagpole &&
                (p1.twoHandAnimFrame || 0) === 1 &&
                !!(s.ninjaFlagpoleAttackSheet && s.ninjaFlagpoleAttackSheet.complete && s.ninjaFlagpoleAttackSheet.naturalWidth > 0)) ||
              (p1ActiveTwoHandWeapon === WeaponType.Chair &&
                (p1.twoHandAnimFrame || 0) === 1 &&
                !!(s.ninjaChairAttackSheet && s.ninjaChairAttackSheet.complete && s.ninjaChairAttackSheet.naturalWidth > 0)) ||
              (p1ActiveTwoHandWeapon === WeaponType.Pipe &&
                (p1.twoHandAnimFrame || 0) === 1 &&
                !!(s.ninjaPipeAttackSheet && s.ninjaPipeAttackSheet.complete && s.ninjaPipeAttackSheet.naturalWidth > 0)) ||
              (p1ActiveTwoHandWeapon === WeaponType.Bottle &&
                (p1.twoHandAnimFrame || 0) === 1 &&
                !!(s.ninjaBottleAttackSheet && s.ninjaBottleAttackSheet.complete && s.ninjaBottleAttackSheet.naturalWidth > 0)) ||
              (p1ActiveTwoHandWeapon === WeaponType.Teapot &&
                (p1.twoHandAnimFrame || 0) === 1 &&
                !!(s.ninjaTeapotAttackSheet && s.ninjaTeapotAttackSheet.complete && s.ninjaTeapotAttackSheet.naturalWidth > 0)) ||
              (p1ActiveTwoHandWeapon === WeaponType.Pillow &&
                (p1.twoHandAnimFrame || 0) === 1 &&
                !!(s.ninjaPillowAttackSheet && s.ninjaPillowAttackSheet.complete && s.ninjaPillowAttackSheet.naturalWidth > 0)));

          if (p1.isMeleeComboAttacking || p1.isOneHandAttacking || p1.isTwoHandAttacking || p1.isSwordAttacking || p1.isThrowing) {
            if (!isP1NinjaOneHandStep && !isP1NinjaUnarmedStep && !isP1NinjaTwoHandStep) {
              s.p1Controller.vx = 0;
              p1.velocityX = 0;
            }
            s.p1Controller.state = ControllerState.Idle;
            p1.fsm = PlayerFSMState.MeleeAttack;
          }

          p1.x = s.p1Controller.x;
          p1.y = s.p1Controller.y;
          p1.velocityX =
            isP1NinjaOneHandStep || isP1NinjaUnarmedStep || isP1NinjaTwoHandStep
              ? s.p1Controller.vx
              : (p1.isMeleeComboAttacking || p1.isOneHandAttacking || p1.isTwoHandAttacking || p1.isSwordAttacking || p1.isThrowing)
              ? 0
              : s.p1Controller.vx;
          p1.velocityY = s.p1Controller.vy;
          p1.facingRight = s.p1Controller.facingRight;
          p1.onGround = s.p1Controller.isOnFloor;

          const isGymratP1 = p1.faction === BotFaction.Gymrat || (playerFaction || BotFaction.Ninja) === BotFaction.Gymrat || p1.name.toUpperCase().includes('GYMRAT');
          if (isGymratP1) {
            if (!p1.gymratPrevOnGround && p1.onGround) {
              p1.gymratLandingTicks = 6;
              // F7.3: Polvo pixel-art seco en los pies al aterrizar
              addSparks(p1.x, p1.y + 34, '#cbd5e1', 5);
            }
            p1.gymratPrevOnGround = p1.onGround;

            if (p1.gymratLandingTicks && p1.gymratLandingTicks > 0) {
              if (Math.abs(p1.velocityX) > 20 || p1Input.moveDir !== 0) {
                p1.gymratLandingTicks = 0;
              } else {
                p1.gymratLandingTicks--;
              }
            }
          }

          const isSantaP1 = p1.faction === BotFaction.Santa || (playerFaction || BotFaction.Ninja) === BotFaction.Santa || p1.name.toUpperCase().includes('SANTA');
          if (isSantaP1) {
            if (!p1.santaPrevOnGround && p1.onGround) {
              p1.santaLandingTicks = 6;
            }
            p1.santaPrevOnGround = p1.onGround;

            if (p1.santaLandingTicks && p1.santaLandingTicks > 0) {
              if (Math.abs(p1.velocityX) > 20 || p1Input.moveDir !== 0) {
                p1.santaLandingTicks = 0;
              } else {
                p1.santaLandingTicks--;
              }
            }
          }

          if (s.p1Controller.state === ControllerState.Roll) {
            if (!prevRoll) {
              sounds.playRoll();
              p1.rollTicks = GameConstants.RollDurationTicks;
            }
            p1.fsm = PlayerFSMState.Roll;
            if (s.p1Controller.isInvulnerable || (isSantaP1 && s.p1Controller.rollProgress >= 0.25 && s.p1Controller.rollProgress <= 0.75)) {
              p1.invulnerabilityTicks = Math.max(p1.invulnerabilityTicks, 2);
            }
            if (Math.random() < 0.65) {
              const dustDir = p1.facingRight ? -1 : 1;
              s.particles.push({
                x: p1.x + dustDir * 10,
                y: p1.y + 16,
                vx: dustDir * (25 + Math.random() * 45),
                vy: -8 - Math.random() * 15,
                life: 14,
                maxLife: 20,
                color: '#cbd5e1',
                size: 3,
              });
            }
          } else if (s.p1Controller.state === ControllerState.Jump) {
            if (!prevJump) sounds.playJump();
            p1.fsm = PlayerFSMState.Jump;
          } else if (s.p1Controller.state === ControllerState.Fall) {
            p1.fsm = PlayerFSMState.Fall;
          } else if (s.p1Controller.state === ControllerState.Run || s.p1Controller.state === ControllerState.Walk) {
            if (p1.fsm !== PlayerFSMState.MeleeAttack && p1.fsm !== PlayerFSMState.RangedFire) {
              p1.fsm = PlayerFSMState.Run;
            }
          } else {
            if (p1.fsm !== PlayerFSMState.MeleeAttack && p1.fsm !== PlayerFSMState.RangedFire) {
              p1.fsm = crouchHeld ? PlayerFSMState.Crouch : PlayerFSMState.Idle;
            }
          }
        }

        const meleePressed = p1Paralyzed ? false : p1Combat.melee;
        const firePressed = p1Paralyzed ? false : p1Combat.fire;
        const throwPressed = p1Paralyzed ? false : p1Combat.throwGrenade;

        // Melee Attack P1 - Advanced Melee System
        const p1FacingDir = p1.facingRight ? 1 : -1;
        const meleeHeld = meleePressed;
        const meleeJustPressed = p1Paralyzed ? false : p1Combat.meleeJust;
        const fireJustPressed = p1Paralyzed ? false : p1Combat.fireJust;
        const throwJustPressed = p1Paralyzed ? false : p1Combat.throwJust;

        const grabbedTarget = p1.isGrappling && p1.grabbedTargetId !== null
          ? (s.bots.find((b) => b.id === p1.grabbedTargetId)?.state || null)
          : null;

        if (p1.isGrappling && grabbedTarget) {
          p1.grappleTicks++;
          grabbedTarget.x = p1.x + p1FacingDir * 24;
          grabbedTarget.y = p1.y;
          grabbedTarget.velocityX = 0;
          grabbedTarget.velocityY = 0;
          grabbedTarget.isGrabbed = true;
          if (grabbedTarget.id === 2 && gameMode === 'local1v1') {
            s.p2Controller.setPosition(grabbedTarget.x, grabbedTarget.y);
            s.p2Controller.vx = 0;
            s.p2Controller.vy = 0;
          }

          if (meleeJustPressed) {
            sounds.playThrow();
            const throwDirX = leftKey ? -1 : (rightKey ? 1 : p1FacingDir);
            const throwUp = jumpHeld || !crouchHeld;
            const throwHit = CombatSystem.resolveThrow(p1, grabbedTarget, throwDirX, throwUp);

            p1.isGrappling = false;
            p1.grabbedTargetId = null;
            grabbedTarget.isGrabbed = false;
            p1.attackCooldown = 26;
            s.screenShake = 10;
            addSparks(grabbedTarget.x, grabbedTarget.y, '#38bdf8', 18);

            s.floatingTexts.push({
              id: s.nextEntityId++,
              text: `¡LANZAMIENTO! -${Math.round(throwHit.damageDealt)}`,
              x: grabbedTarget.x,
              y: grabbedTarget.y - 35,
              color: '#38bdf8',
              life: 38,
            });

            s.crates.forEach((c) => {
              if (Math.hypot(grabbedTarget.x - (c.x + c.w / 2), grabbedTarget.y - (c.y + c.h / 2)) < 52) {
                c.health -= 20;
                c.vx = throwDirX * 360;
                sounds.playCrateBreak();
              }
            });
            s.barrels.forEach((b) => {
              if (Math.hypot(grabbedTarget.x - (b.x + b.w / 2), grabbedTarget.y - (b.y + b.h / 2)) < 52) {
                b.health -= 15;
                b.vx = throwDirX * 420;
                sounds.playHit();
              }
            });
          } else if (p1.grappleTicks > 50) {
            p1.isGrappling = false;
            p1.grabbedTargetId = null;
            grabbedTarget.isGrabbed = false;
            p1.attackCooldown = 15;
          }
        } else {
          const potentialGrappleTargets = s.bots
            .map((b) => b.state)
            .filter(
              (b) =>
                b.isAlive &&
                !b.isGrabbed &&
                !isSameTeam(p1.id, b.id) &&
                (b.id === 2 && isTwoPlayerLocal ? !s.p2Controller.isInvulnerable : b.fsm !== PlayerFSMState.Roll)
            );
          const nearRival = potentialGrappleTargets.find(
            (b) => Math.hypot(b.x - p1.x, b.y - p1.y) < 38 && Math.abs(b.y - p1.y) < 26
          );

          if (
            meleeJustPressed &&
            nearRival &&
            !p1.isMeleeComboAttacking &&
            p1.comboWindowTicks <= 0 &&
            p1.attackCooldown <= 0 &&
            p1.onGround &&
            (crouchHeld || (p1.facingRight ? rightKey : leftKey))
          ) {
            p1.isGrappling = true;
            p1.grabbedTargetId = nearRival.id;
            p1.grappleTicks = 0;
            nearRival.isGrabbed = true;
            sounds.playGrapple();
            s.floatingTexts.push({
              id: s.nextEntityId++,
              text: '¡AGARRE!',
              x: p1.x,
              y: p1.y - 30,
              color: '#f59e0b',
              life: 30,
            });
          } else if (
            meleeJustPressed &&
            p1.attackCooldown <= 0 &&
            (crouchHeld || s.p1Controller.state === ControllerState.Roll) &&
            p1.onGround
          ) {
            const isBladeP1 = isBladeWeapon(p1.equippedWeapon);
            if (s.p1Controller.isActivelyRolling || s.p1Controller.state === ControllerState.Roll) {
              s.p1Controller.cancelRoll(true);
              p1.y = s.p1Controller.y;
              p1.rollTicks = 0;
            }
            p1.isSliding = true;
            p1.slideTicks = 18;
            p1.attackCooldown = isBladeP1 ? 24 : 28;
            p1.velocityX = p1FacingDir * (isBladeP1 ? 460 : 430);
            s.p1Controller.vx = p1.velocityX;
            if (isBladeP1) {
              sounds.playSwordSwing();
              sounds.playSlide();
            } else {
              sounds.playSlide();
            }
            PlayerFSM.tryTransition(p1, PlayerFSMState.CrouchSlide);
            addSparks(p1.x, p1.y + 16, isBladeP1 ? '#e0f2fe' : '#94a3b8', 14);

            for (const bInst of s.bots) {
              const bState = bInst.state;
              if (!bState.isAlive || bState.isGrabbed || isSameTeam(p1.id, bState.id)) continue;
              if (isBladeP1) {
                const slideHit = CombatSystem.resolveBladeDashSlash(p1, bState);
                if (slideHit.didHit) {
                  sounds.playBladeHit();
                  s.screenShake = 9;
                  addSparks(bState.x, bState.y + 12, '#38bdf8', 18);
                  addSparks(bState.x, bState.y + 12, '#ffffff', 12);
                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: `¡TAJO RASANTE! -${Math.round(slideHit.damageDealt)}`,
                    x: bState.x,
                    y: bState.y - 25,
                    color: '#38bdf8',
                    life: 35,
                  });
                }
              } else {
                const slideHit = CombatSystem.resolveSlideTackle(p1, bState);
                if (slideHit.didHit) {
                  sounds.playHit();
                  s.screenShake = 8;
                  addSparks(bState.x, bState.y + 12, '#38bdf8', 16);
                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: `¡BARRIDA! -${Math.round(slideHit.damageDealt)}`,
                    x: bState.x,
                    y: bState.y - 25,
                    color: '#38bdf8',
                    life: 35,
                  });
                }
              }
            }

            s.crates.forEach((c) => {
              if (Math.hypot(p1.x - (c.x + c.w / 2), p1.y - (c.y + c.h / 2)) < 50) {
                c.health -= isBladeP1 ? 25 : 15;
                c.vx = p1FacingDir * 320;
                sounds.playHit();
                addSparks(c.x + 16, c.y + 16, '#d97706', 10);
              }
            });
            s.barrels.forEach((b) => {
              if (Math.hypot(p1.x - (b.x + b.w / 2), b.y - (b.y + b.h / 2)) < 50) {
                b.health -= 15;
                b.vx = p1FacingDir * 380;
                sounds.playHit();
                addSparks(b.x + 12, b.y + 16, '#ef4444', 10);
              }
            });
          }
        }

        // ─────────────────────────────────────────────────────────
        // ─────────────────────────────────────────────────────────
        // ⚠️ REGLA DE ORO - TECLAS SEPARADAS (NO MEZCLAR)
        // 1. Tecla "N": EXCLUSIVA para golpes cuerpo a cuerpo (puños, espadas, hachas).
        // 2. Tecla "M": EXCLUSIVA para disparar armas de fuego (pistolas, rifles, escopetas).
        // 3. Tecla "," (coma) o "L": EXCLUSIVA para lanzar bombas/granadas (Grenade, Molotov, C4, Baseball, Mine).
        // ─────────────────────────────────────────────────────────
        const isPistol = isPistolWeapon(p1.equippedWeapon);
        const isRifle = isRifleWeapon(p1.equippedWeapon);
        const isThrowable = isThrowableWeapon(p1.equippedWeapon);
        const isFirearm = isRifle || isPistol || (p1.equippedWeapon !== WeaponType.Fists && getWeapon(p1.equippedWeapon).category === 'Firearm');

        // ═════════════════════════════════════════════════════════
        // 1. TECLA "N": EXCLUSIVA PARA GOLPES CUERPO A CUERPO
        // ═════════════════════════════════════════════════════════
        if (
          meleeJustPressed &&
          p1.isAlive &&
          s.roundActive &&
          p1.fsm !== PlayerFSMState.KnockedDown &&
          p1.fsm !== PlayerFSMState.GetUp &&
          p1.fsm !== PlayerFSMState.Hitstun &&
          p1.fsm !== PlayerFSMState.Roll &&
          !p1.isGrappling &&
          !p1.isThrowing
        ) {
          ensureSlotActiveForAction(p1, 'melee', s.p1Controller);
          // ── FASE 4: SISTEMA DE AGARRE DE ARMAS (WeaponGrip) ──
          // 1 Mano: Katana, Machete, Knife, Baton, ShockBaton, Whip, CueStick.
          // 2 Manos: Axe, Bat, LeadPipe, Hammer, Chair, Pipe, Bottle, Teapot, Pillow.
          // FALLBACK: Si el personaje no posee el spritesheet para ese agarre, usa animación Melee de puños sin crashear.
          const hasP1NinjaAxeSheet = !!(s.ninjaAxeAttackSheet && s.ninjaAxeAttackSheet.complete && s.ninjaAxeAttackSheet.naturalWidth > 0);
          const hasP1NinjaBatSheet = !!(s.ninjaBatAttackSheet && s.ninjaBatAttackSheet.complete && s.ninjaBatAttackSheet.naturalWidth > 0);
          const hasP1NinjaLeadPipeSheet = !!(s.ninjaLeadPipeAttackSheet && s.ninjaLeadPipeAttackSheet.complete && s.ninjaLeadPipeAttackSheet.naturalWidth > 0);
          const hasP1NinjaHammerSheet = !!(s.ninjaHammerAttackSheet && s.ninjaHammerAttackSheet.complete && s.ninjaHammerAttackSheet.naturalWidth > 0);
          const hasP1NinjaChainsawSheet = !!(s.ninjaChainsawAttackSheet && s.ninjaChainsawAttackSheet.complete && s.ninjaChainsawAttackSheet.naturalWidth > 0);
          const hasP1NinjaChainSheet = !!(s.ninjaChainAttackSheet && s.ninjaChainAttackSheet.complete && s.ninjaChainAttackSheet.naturalWidth > 0);
          const hasP1NinjaFlagpoleSheet = !!(s.ninjaFlagpoleAttackSheet && s.ninjaFlagpoleAttackSheet.complete && s.ninjaFlagpoleAttackSheet.naturalWidth > 0);
          const hasP1NinjaChairSheet = !!(s.ninjaChairAttackSheet && s.ninjaChairAttackSheet.complete && s.ninjaChairAttackSheet.naturalWidth > 0);
          const hasP1NinjaPipeSheet = !!(s.ninjaPipeAttackSheet && s.ninjaPipeAttackSheet.complete && s.ninjaPipeAttackSheet.naturalWidth > 0);
          const hasP1NinjaBottleSheet = !!(s.ninjaBottleAttackSheet && s.ninjaBottleAttackSheet.complete && s.ninjaBottleAttackSheet.naturalWidth > 0);
          const hasP1NinjaTeapotSheet = !!(s.ninjaTeapotAttackSheet && s.ninjaTeapotAttackSheet.complete && s.ninjaTeapotAttackSheet.naturalWidth > 0);
          const hasP1NinjaPillowSheet = !!(s.ninjaPillowAttackSheet && s.ninjaPillowAttackSheet.complete && s.ninjaPillowAttackSheet.naturalWidth > 0);
          const isP1NinjaForTwoHand = isNinjaFighterIdentity(
            (playerFaction || BotFaction.Ninja) === BotFaction.Gymrat
              ? 'gymrat_'
              : (playerFaction || BotFaction.Ninja) === BotFaction.Santa
              ? 'santaclo_'
              : 'ninja_',
            p1.faction ?? playerFaction,
            p1.name
          );
          const hasTwoHandSheet =
            !!(s.p1TwoHandSheet && s.p1TwoHandSheet.complete && s.p1TwoHandSheet.naturalWidth > 0) ||
            !!s.p1SheetConfig?.hasTwoHandAttackSheet ||
            (isP1NinjaForTwoHand && p1.equippedWeapon === WeaponType.Axe && hasP1NinjaAxeSheet) ||
            (isP1NinjaForTwoHand && p1.equippedWeapon === WeaponType.Bat && hasP1NinjaBatSheet) ||
            (isP1NinjaForTwoHand && p1.equippedWeapon === WeaponType.LeadPipe && hasP1NinjaLeadPipeSheet) ||
            (isP1NinjaForTwoHand && p1.equippedWeapon === WeaponType.Hammer && hasP1NinjaHammerSheet) ||
            (isP1NinjaForTwoHand && p1.equippedWeapon === WeaponType.Chainsaw && hasP1NinjaChainsawSheet) ||
            (isP1NinjaForTwoHand && p1.equippedWeapon === WeaponType.Chain && hasP1NinjaChainSheet) ||
            (isP1NinjaForTwoHand && p1.equippedWeapon === WeaponType.Flagpole && hasP1NinjaFlagpoleSheet) ||
            (isP1NinjaForTwoHand && p1.equippedWeapon === WeaponType.Chair && hasP1NinjaChairSheet) ||
            (isP1NinjaForTwoHand && p1.equippedWeapon === WeaponType.Pipe && hasP1NinjaPipeSheet) ||
            (isP1NinjaForTwoHand && p1.equippedWeapon === WeaponType.Bottle && hasP1NinjaBottleSheet) ||
            (isP1NinjaForTwoHand && p1.equippedWeapon === WeaponType.Teapot && hasP1NinjaTeapotSheet) ||
            (isP1NinjaForTwoHand && p1.equippedWeapon === WeaponType.Pillow && hasP1NinjaPillowSheet);
          const hasOneHandSheet = !!(s.p1OneHandSheet && s.p1OneHandSheet.complete && s.p1OneHandSheet.naturalWidth > 0) || !!s.p1SheetConfig?.hasOneHandAttackSheet;

          if (isTwoHandWeapon(p1.equippedWeapon) && hasTwoHandSheet) {
            // Ataque a dos manos (Golpe pesado): animación One Shot, duraciones ponderadas y hit frame por arma
            if (!p1.isTwoHandAttacking) {
              p1.isTwoHandAttacking = true;
              p1.twoHandAttackWeapon = p1.equippedWeapon;
              p1.twoHandAnimFrame = 0;
              p1.twoHandAnimTimer = 0;
              p1.twoHandHasHit = false;

              p1.velocityX = 0;
              s.p1Controller.vx = 0;
              s.p1Controller.state = ControllerState.Idle;
              PlayerFSM.tryTransition(p1, PlayerFSMState.MeleeAttack);

              if (p1.equippedWeapon === WeaponType.Axe && isP1NinjaForTwoHand && hasP1NinjaAxeSheet) {
                sounds.playNinjaAxeCleave();
              } else if (p1.equippedWeapon === WeaponType.Bat && isP1NinjaForTwoHand && hasP1NinjaBatSheet) {
                sounds.playNinjaBatHomeRun();
              } else if (p1.equippedWeapon === WeaponType.LeadPipe && isP1NinjaForTwoHand && hasP1NinjaLeadPipeSheet) {
                sounds.playNinjaLeadPipeSlam();
              } else if (p1.equippedWeapon === WeaponType.Hammer && isP1NinjaForTwoHand && hasP1NinjaHammerSheet) {
                sounds.playNinjaHammerSlam();
              } else if (p1.equippedWeapon === WeaponType.Chainsaw && isP1NinjaForTwoHand && hasP1NinjaChainsawSheet) {
                sounds.playChainsawAttack();
              } else if (p1.equippedWeapon === WeaponType.Chain && isP1NinjaForTwoHand && hasP1NinjaChainSheet) {
                sounds.playNinjaChainSlam();
              } else if (p1.equippedWeapon === WeaponType.Flagpole && isP1NinjaForTwoHand && hasP1NinjaFlagpoleSheet) {
                sounds.playNinjaFlagpoleThrust();
              } else if (p1.equippedWeapon === WeaponType.Chair && isP1NinjaForTwoHand && hasP1NinjaChairSheet) {
                sounds.playNinjaChairSlam();
              } else if (p1.equippedWeapon === WeaponType.Pipe && isP1NinjaForTwoHand && hasP1NinjaPipeSheet) {
                sounds.playNinjaPipeSwing();
              } else if (p1.equippedWeapon === WeaponType.Bottle && isP1NinjaForTwoHand && hasP1NinjaBottleSheet) {
                sounds.playNinjaBottleSmash();
              } else if (p1.equippedWeapon === WeaponType.Teapot && isP1NinjaForTwoHand && hasP1NinjaTeapotSheet) {
                sounds.playNinjaTeapotSplash();
              } else if (p1.equippedWeapon === WeaponType.Pillow && isP1NinjaForTwoHand && hasP1NinjaPillowSheet) {
                sounds.playNinjaPillowSmash();
              } else {
                sounds.playWeaponSound(getWeaponSoundProfile(p1.equippedWeapon), p1.comboStep);
              }
            }
          } else if (isOneHandWeapon(p1.equippedWeapon) && p1.equippedWeapon !== WeaponType.Fists && hasOneHandSheet) {
            // Agarre a una mano (Corte/Impacto rápido): Katana, Machete, Knife, Baton, ShockBaton, Whip, CueStick (+ Sword)
            if (!p1.isOneHandAttacking) {
              p1.isOneHandAttacking = true;
              p1.oneHandAnimFrame = 0;
              p1.oneHandAnimTimer = 0;
              p1.oneHandHasHit = false;

              p1.velocityX = 0;
              s.p1Controller.vx = 0;
              s.p1Controller.state = ControllerState.Idle;
              PlayerFSM.tryTransition(p1, PlayerFSMState.MeleeAttack);

              const isP1NinjaIdentity = isNinjaFighterIdentity(
                (playerFaction || BotFaction.Ninja) === BotFaction.Gymrat
                  ? 'gymrat_'
                  : (playerFaction || BotFaction.Ninja) === BotFaction.Santa
                  ? 'santaclo_'
                  : 'ninja_',
                p1.faction ?? playerFaction,
                p1.name
              );
              if (p1.equippedWeapon === WeaponType.Machete && isP1NinjaIdentity) {
                sounds.playNinjaMacheteSlash();
              } else if (p1.equippedWeapon === WeaponType.Knife && isP1NinjaIdentity) {
                sounds.playNinjaKnifeThrust();
              } else if (p1.equippedWeapon === WeaponType.Baton && isP1NinjaIdentity) {
                sounds.playNinjaBatonStrike();
              } else if (p1.equippedWeapon === WeaponType.ShockBaton && isP1NinjaIdentity) {
                sounds.playNinjaShockBatonThunderSlam();
              } else if (p1.equippedWeapon === WeaponType.Whip && isP1NinjaIdentity) {
                sounds.playNinjaWhipCrack();
              } else if (p1.equippedWeapon === WeaponType.CueStick && isP1NinjaIdentity) {
                sounds.playNinjaCueStickBreak();
              } else {
                sounds.playWeaponSound(getWeaponSoundProfile(p1.equippedWeapon), p1.comboStep);
              }
            }
          } else {
            // Sistema de combo melee desarmado (Puños / Golpes cuerpo a cuerpo)
            // Funciona desarmado o si porta arma de fuego/bomba pero presiona tecla de golpe melee (N)
            const isGymratP1 = (playerFaction || BotFaction.Ninja) === BotFaction.Gymrat || p1.name.toUpperCase().includes('GYMRAT');
            const isSantaP1 = (playerFaction || BotFaction.Ninja) === BotFaction.Santa || p1.name.toUpperCase().includes('SANTA');
            const p1UnarmedSpec = resolveNinjaUnarmedAnimSpec({
              charPrefix: isGymratP1 ? 'gymrat_' : isSantaP1 ? 'santaclo_' : 'ninja_',
              faction: p1.faction ?? playerFaction,
              fighterName: p1.name,
              hasUnarmedSheetLoaded: !!(s.ninjaUnarmedAttackSheet && s.ninjaUnarmedAttackSheet.complete && s.ninjaUnarmedAttackSheet.naturalWidth > 0),
            });

            // Ninja usa el combo real Taijutsu Shinobi de 3 golpes (ninja_melee 6x3: Shuto -> Patada -> Remate Aéreo)
            if (USE_LEGACY_SINGLE_UNARMED && p1UnarmedSpec.isUniqueUnarmed) {
              if (p1.isMeleeComboAttacking) {
                if (p1.meleeAnimFrame >= 4) {
                  p1.comboBuffered = true;
                }
              } else {
                p1.isMeleeComboAttacking = true;
                p1.meleeComboStep = 0;
                p1.comboStep = 0;
                p1.meleeAnimFrame = 0;
                p1.meleeAnimTimer = 0;
                p1.meleeHasHit = false;
                p1.comboBuffered = false;
                p1.comboWindowTicks = 0;

                p1.velocityX = 0;
                s.p1Controller.vx = 0;
                s.p1Controller.state = ControllerState.Idle;
                PlayerFSM.tryTransition(p1, PlayerFSMState.MeleeAttack);

                sounds.playNinjaUnarmedRush();
              }
            } else {
              // Sistema unificado de combo 6x3 (3 golpes completos: Ninja Taijutsu y Gymrat Iron Brawler)
              if (p1.isMeleeComboAttacking) {
                if (p1.meleeComboStep < 2) {
                  p1.comboBuffered = true;
                  p1.comboWindowTicks = 44;

                  if (p1.meleeAnimFrame >= 4) {
                    p1.meleeComboStep++;
                    p1.comboStep = p1.meleeComboStep;
                    p1.meleeAnimFrame = 0;
                    p1.meleeAnimTimer = 0;
                    p1.meleeHasHit = false;
                    p1.comboBuffered = false;
                    p1.comboWindowTicks = 44;
                    sounds.playMeleeSwing(p1.meleeComboStep);
                  }
                }
              } else {
                let nextStep = 0;
                if (p1.comboWindowTicks > 0 && p1.comboStep > 0 && p1.comboStep <= 2) {
                  nextStep = p1.comboStep;
                } else {
                  nextStep = 0;
                }

                p1.isMeleeComboAttacking = true;
                p1.meleeComboStep = nextStep;
                p1.comboStep = nextStep;
                p1.meleeAnimFrame = 0;
                p1.meleeAnimTimer = 0;
                p1.meleeHasHit = false;
                p1.comboBuffered = false;
                p1.comboWindowTicks = 34;

                p1.velocityX = 0;
                s.p1Controller.vx = 0;
                s.p1Controller.state = ControllerState.Idle;
                PlayerFSM.tryTransition(p1, PlayerFSMState.MeleeAttack);

                sounds.playMeleeSwing(nextStep);
              }
            }
          }
        }

        // ═════════════════════════════════════════════════════════
        // 2. DISPARO CON M / G (Continuo real en automáticas, 1 tiro por pulsación en semiautomáticas)
        // ═════════════════════════════════════════════════════════

        // Temporizadores de estimulantes activos (Super Fuerza y Slo-Mo)
        if ((s.p1StrengthTicks || 0) > 0) {
          s.p1StrengthTicks = (s.p1StrengthTicks || 0) - 1;
          if (s.worldTick % 4 === 0) {
            addSparks(p1.x + (Math.random() - 0.5) * 16, p1.y - Math.random() * 20, '#c084fc', 1);
          }
          if ((s.p1StrengthTicks || 0) <= 0) {
            p1.damageDealtModifier = s.p1BaseDamageModifier || 1.0;
          }
        }
        if ((s.slowMoTicks || 0) > 0) {
          s.slowMoTicks = (s.slowMoTicks || 0) - 1;
        }

        const clickFireJust = !p1Paralyzed && Boolean(s.mouseFireJust);
        const canClickAutoP1 = !p1IsBallisticAuto || (p1.autoFireCooldownTicks || 0) <= 0;
        const shouldTriggerFireP1 =
          p1FlameStreamPulse ||
          p1LaserPulse ||
          p1AutoFirePulse ||
          p1ReleaseFire ||
          (clickFireJust && !isMobileRef.current && Boolean(p1.isAiming || p1.hasLockedAim) && canClickAutoP1) ||
          (!p1HasThrowableInHand && fireJustPressed && !isFirearm);

        if (
          shouldTriggerFireP1 &&
          !p1Paralyzed &&
          p1.isAlive &&
          s.roundActive &&
          p1.fsm !== PlayerFSMState.KnockedDown &&
          p1.fsm !== PlayerFSMState.GetUp &&
          p1.fsm !== PlayerFSMState.Hitstun &&
          p1.fsm !== PlayerFSMState.Roll &&
          !p1.isGrappling &&
          !p1.isThrowing
        ) {
          if (isFirearm && p1IsBallisticAuto) {
            // Fuego automático continuo real bala a bala (Assault, Rifle, Carbine, M60, SMG, MP50, TommyGun, Uzi, SilencedUzi, MachinePistol)
            if (p1.ammo > 0) {
              const interval = getAutoFireIntervalTicks(p1.equippedWeapon) || 6;
              p1.autoFireCooldownTicks = interval;
              p1.attackCooldown = interval;
              p1.ammo--;
              PlayerFSM.tryTransition(p1, PlayerFSMState.RangedFire);

              if (isRifle) {
                p1.isRifleShooting = true;
                p1.rifleAnimFrame = 0;
                p1.rifleAnimTimer = 0;
                p1.rifleHasRecoilApplied = false;
                p1.rifleHasFired = true;
                s.p1Controller.isShootingRifle = true;
              } else {
                p1.isPistolShooting = true;
                p1.pistolAnimFrame = 0;
                p1.pistolAnimTimer = 0;
                p1.pistolHasRecoilApplied = false;
                p1.pistolHasFired = true;
                s.p1Controller.isShootingPistol = true;
              }

              if (gameMode === 'practice' && tutorialStepRef.current === 5) {
                setTutorialStep(6);
                tutorialInputProgressRef.current.hasShot = true;
              }

              const dir = (p1.aimFacingRight ?? p1.facingRight) ? 1 : -1;
              const muzzleX = p1.x + dir * (isPistol ? 28 : 32);
              const muzzleY = p1.y - (isPistol ? 6 : 7);
              emitWeaponFire(p1, muzzleX, muzzleY, s.p1Controller);
            } else if (!p1.dryFireLocked && (p1.dryFireCooldownTicks || 0) <= 0) {
              p1.dryFireLocked = true;
              p1.dryFireCooldownTicks = 18;
              p1.attackCooldown = 15;
              sounds.playDryFire();
            }
          } else if (isFirearm && isRifle) {
            if (p1IsFlamethrower && p1FlameStreamPulse && p1.ammo > 0) {
              // Emisión continua sostenida del Lanzallamas Napalm mientras se mantiene pulsado M / ○
              p1.isRifleShooting = true;
              p1.rifleAnimFrame = 1;
              p1.rifleAnimTimer = 0;
              p1.rifleHasFired = true;
              p1.ammo--;
              PlayerFSM.tryTransition(p1, PlayerFSMState.RangedFire);
              const dir = (p1.aimFacingRight ?? p1.facingRight) ? 1 : -1;
              const muzzleX = p1.x + dir * 34;
              const muzzleY = p1.y - 7;
              emitWeaponFire(p1, muzzleX, muzzleY, s.p1Controller);
            } else if (p1IsLazer && p1LaserPulse && p1.ammo > 0 && !p1.laserOverheated) {
              p1.isRifleShooting = true;
              p1.rifleAnimFrame = 0;
              p1.rifleAnimTimer = 0;
              p1.rifleHasFired = true;
              p1.ammo--;
              PlayerFSM.tryTransition(p1, PlayerFSMState.RangedFire);
              const dir = (p1.aimFacingRight ?? p1.facingRight) ? 1 : -1;
              const muzzleX = p1.x + dir * 34;
              const muzzleY = p1.y - 7;
              emitWeaponFire(p1, muzzleX, muzzleY, s.p1Controller);
            } else if (!p1IsLazer && p1.attackCooldown <= 0 && !p1.isRifleShooting) {
              if (p1.ammo > 0) {
                const wpn = getWeapon(p1.equippedWeapon);
                p1.isRifleShooting = true;
                p1.rifleAnimFrame = 0;
                p1.rifleAnimTimer = 0;
                p1.rifleHasRecoilApplied = false;
                s.p1Controller.isShootingRifle = true;

                if (gameMode === 'practice' && tutorialStepRef.current === 5) {
                  setTutorialStep(6);
                  tutorialInputProgressRef.current.hasShot = true;
                }

                // Paridad unificada: Ninja, Gymrat y Santa disparan al instante respetando aimAngle y aimFacingRight
                p1.rifleHasFired = true;
                p1.attackCooldown = Math.max(wpn.cooldownTicks, 10);
                p1.ammo--;
                PlayerFSM.tryTransition(p1, PlayerFSMState.RangedFire);

                const dir = (p1.aimFacingRight ?? p1.facingRight) ? 1 : -1;
                const muzzleX = p1.x + dir * 32;
                const muzzleY = p1.y - 7;
                emitWeaponFire(p1, muzzleX, muzzleY, s.p1Controller);
                if (p1IsBow) {
                  p1.isChargingBow = false;
                  p1.bowChargeTicks = 0;
                  p1.bowChargeRatio = 0;
                }
              } else if (!p1.dryFireLocked && (p1.dryFireCooldownTicks || 0) <= 0) {
                p1.dryFireLocked = true;
                p1.dryFireCooldownTicks = 18;
                p1.attackCooldown = 15;
                sounds.playDryFire();
                if (p1IsBow) {
                  p1.isChargingBow = false;
                  p1.bowChargeTicks = 0;
                  p1.bowChargeRatio = 0;
                }
              }
            } else if (p1IsBow && p1ReleaseFire) {
              p1.isChargingBow = false;
              p1.bowChargeTicks = 0;
              p1.bowChargeRatio = 0;
            }
          } else if (isFirearm && isPistol) {
            // Disparo de pistolas semiautomáticas a una mano (1 tiro por pulsación/suelta)
            if (p1.attackCooldown <= 0 && !p1.isPistolShooting) {
              if (p1.ammo > 0) {
                const wpn = getWeapon(p1.equippedWeapon);
                p1.isPistolShooting = true;
                p1.pistolAnimFrame = 0;
                p1.pistolAnimTimer = 0;
                p1.pistolHasRecoilApplied = false;
                s.p1Controller.isShootingPistol = true;

                if (gameMode === 'practice' && tutorialStepRef.current === 5) {
                  setTutorialStep(6);
                  tutorialInputProgressRef.current.hasShot = true;
                }

                p1.attackCooldown = Math.max(wpn.cooldownTicks, 14);
                p1.ammo--;
                PlayerFSM.tryTransition(p1, PlayerFSMState.RangedFire);

                // Paridad unificada: Ninja, Gymrat y Santa disparan al instante respetando aimAngle y aimFacingRight
                p1.pistolHasFired = true;
                const dir = (p1.aimFacingRight ?? p1.facingRight) ? 1 : -1;
                const muzzleX = p1.x + dir * 28;
                const muzzleY = p1.y - 6;
                emitWeaponFire(p1, muzzleX, muzzleY, s.p1Controller);
              } else if (!p1.dryFireLocked && (p1.dryFireCooldownTicks || 0) <= 0) {
                p1.dryFireLocked = true;
                p1.dryFireCooldownTicks = 18;
                p1.attackCooldown = 15;
                sounds.playDryFire();
              }
            }
          } else if (p1.attackCooldown <= 0) {
            // Sin arma de fuego equipada: sonido corto de clic en seco y cooldown de 20 ticks
            p1.attackCooldown = 20;
            sounds.playDryFire();
          }
        } else if (p1IsBow && p1ReleaseFire) {
          p1.isChargingBow = false;
          p1.bowChargeTicks = 0;
          p1.bowChargeRatio = 0;
        }

        if (!p1.isAiming && !p1.isPistolShooting && !p1.isRifleShooting && !p1.autoFireActive) {
          if (p1.hasLockedAim && isAimPersistableWeapon(p1.equippedWeapon) && !shouldReleaseLockedAim(p1)) {
            p1.aimAngle = p1.lockedAimAngle ?? 0;
            p1.aimFacingRight = p1.lockedAimFacingRight ?? p1.facingRight;
            p1.equipState = 'aiming';
          } else {
            clearFighterLockedAim(p1);
          }
        }

        // ═════════════════════════════════════════════════════════
        // 3. TECLA "," (coma) O "L": EXCLUSIVA PARA LANZAR BOMBAS/GRANADAS
        // Lista de Objetos: Grenade, Molotov, C4, Baseball, Mine (o inventario de granadas)
        // ═════════════════════════════════════════════════════════
        if (
          (throwJustPressed || (isThrowable && fireJustPressed)) &&
          !p1Paralyzed &&
          p1.isAlive &&
          s.roundActive &&
          p1.fsm !== PlayerFSMState.KnockedDown &&
          p1.fsm !== PlayerFSMState.GetUp &&
          p1.fsm !== PlayerFSMState.Hitstun &&
          p1.fsm !== PlayerFSMState.Roll &&
          !p1.isGrappling &&
          !p1.isThrowing
        ) {
          if (triggerRemoteC4(s, p1.id)) {
            p1.attackCooldown = 12;
            s.floatingTexts.push({
              id: s.nextEntityId++,
              text: '¡DETONACIÓN C4!',
              x: p1.x,
              y: p1.y - 34,
              color: '#ef4444',
              life: 30,
            });
          } else {
            const hasGrenadesInInventory = getTotalGrenades(s.p1Grenades) > 0;
            if (p1.attackCooldown <= 0) {
              if (isThrowable && p1.ammo > 0) {
                p1.isThrowing = true;
                p1.throwAnimFrame = 0;
                p1.throwAnimTimer = 0;
                p1.throwHasReleased = false;
                // Guardar la inercia previa del movimiento antes de detener al personaje
                p1.throwInitialInertia = p1.velocityX * 0.45;
                // Movimiento: El personaje se detiene mientras ejecuta el lanzamiento
                p1.velocityX = 0;
                s.p1Controller.vx = 0;
                s.p1Controller.state = ControllerState.Idle;
                s.p1Controller.isThrowing = true;
                p1.attackCooldown = 25;
                PlayerFSM.tryTransition(p1, PlayerFSMState.MeleeAttack);
                sounds.playSwordSwing();
              } else if (hasGrenadesInInventory) {
                p1.isThrowing = true;
                p1.throwAnimFrame = 0;
                p1.throwAnimTimer = 0;
                p1.throwHasReleased = false;
                p1.throwInitialInertia = p1.velocityX * 0.45;
                p1.velocityX = 0;
                s.p1Controller.vx = 0;
                s.p1Controller.state = ControllerState.Idle;
                s.p1Controller.isThrowing = true;
                p1.attackCooldown = 25;
                PlayerFSM.tryTransition(p1, PlayerFSMState.MeleeAttack);
                sounds.playSwordSwing();
              } else {
                p1.attackCooldown = 15;
                sounds.playDryFire();
                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: '¡SIN BOMBAS / GRANADAS!',
                  x: p1.x,
                  y: p1.y - 30,
                  color: '#ef4444',
                  life: 25,
                });
              }
            }
          }
        }

        // ─────────────────────────────────────────────────────────
        // LÓGICA DE AVANCE Y RESOLUCIÓN DEL ATAQUE A DOS MANOS (two_hand_attack)
        // 6 Fotogramas, One Shot, más lenta (4 ticks/frame = ~66ms/frame) y con mayor hitbox por ser golpe pesado
        // ─────────────────────────────────────────────────────────
        if (p1.isTwoHandAttacking) {
          const p1IsSanta =
            (playerFaction || BotFaction.Ninja) === BotFaction.Santa ||
            p1.name.toUpperCase().includes('SANTA');
          const p1IsGymrat =
            (playerFaction || BotFaction.Ninja) === BotFaction.Gymrat ||
            p1.name.toUpperCase().includes('GYMRAT');
          const charPrefix = p1IsSanta ? 'santaclo_' : (p1IsGymrat ? 'gymrat_' : 'ninja_');
          const p1TwoHandWeapon = p1.twoHandAttackWeapon || p1.equippedWeapon;
          const twoHandSpecP1 = resolveNinjaTwoHandAnimSpec({
            charPrefix,
            equippedWeapon: p1TwoHandWeapon,
            faction: p1.faction ?? playerFaction,
            fighterName: p1.name,
            hasAxeSheetLoaded: !!(s.ninjaAxeAttackSheet && s.ninjaAxeAttackSheet.complete && s.ninjaAxeAttackSheet.naturalWidth > 0),
            hasBatSheetLoaded: !!(s.ninjaBatAttackSheet && s.ninjaBatAttackSheet.complete && s.ninjaBatAttackSheet.naturalWidth > 0),
            hasLeadPipeSheetLoaded: !!(s.ninjaLeadPipeAttackSheet && s.ninjaLeadPipeAttackSheet.complete && s.ninjaLeadPipeAttackSheet.naturalWidth > 0),
              hasHammerSheetLoaded: !!(s.ninjaHammerAttackSheet && s.ninjaHammerAttackSheet.complete && s.ninjaHammerAttackSheet.naturalWidth > 0),
              hasChainsawSheetLoaded: !!(s.ninjaChainsawAttackSheet && s.ninjaChainsawAttackSheet.complete && s.ninjaChainsawAttackSheet.naturalWidth > 0),
              hasChainSheetLoaded: !!(s.ninjaChainAttackSheet && s.ninjaChainAttackSheet.complete && s.ninjaChainAttackSheet.naturalWidth > 0),
              hasFlagpoleSheetLoaded: !!(s.ninjaFlagpoleAttackSheet && s.ninjaFlagpoleAttackSheet.complete && s.ninjaFlagpoleAttackSheet.naturalWidth > 0),
              hasChairSheetLoaded: !!(s.ninjaChairAttackSheet && s.ninjaChairAttackSheet.complete && s.ninjaChairAttackSheet.naturalWidth > 0),
              hasPipeSheetLoaded: !!(s.ninjaPipeAttackSheet && s.ninjaPipeAttackSheet.complete && s.ninjaPipeAttackSheet.naturalWidth > 0),
              hasBottleSheetLoaded: !!(s.ninjaBottleAttackSheet && s.ninjaBottleAttackSheet.complete && s.ninjaBottleAttackSheet.naturalWidth > 0),
              hasTeapotSheetLoaded: !!(s.ninjaTeapotAttackSheet && s.ninjaTeapotAttackSheet.complete && s.ninjaTeapotAttackSheet.naturalWidth > 0),
              hasPillowSheetLoaded: !!(s.ninjaPillowAttackSheet && s.ninjaPillowAttackSheet.complete && s.ninjaPillowAttackSheet.naturalWidth > 0),
            fallbackTotalFrames: p1IsSanta ? 5 : (s.p1SheetConfig?.twoHandTotalFrames || 6),
            fallbackCols: s.p1SheetConfig?.twoHandCols || 6,
            fallbackRows: s.p1SheetConfig?.twoHandRows || 1,
            defaultHitFrame: getWeaponHitFrame(p1TwoHandWeapon, p1IsSanta ? 3 : 3),
          });
          const twoHandMetaKey = twoHandSpecP1.metaKey;
          const totalTwoHandFrames = twoHandSpecP1.totalFrames;
          const isChainsaw = p1TwoHandWeapon === WeaponType.Chainsaw;

          const p1KeepTwoHandVx =
            ((twoHandSpecP1.isUniqueAxe || twoHandSpecP1.isUniqueBat || twoHandSpecP1.isUniqueLeadPipe || twoHandSpecP1.isUniqueHammer || twoHandSpecP1.isUniqueChain || twoHandSpecP1.isUniqueFlagpole || twoHandSpecP1.isUniqueChair || twoHandSpecP1.isUniquePipe || twoHandSpecP1.isUniqueBottle || twoHandSpecP1.isUniqueTeapot || twoHandSpecP1.isUniquePillow) &&
              (p1.twoHandAnimFrame || 0) === 1) ||
            (twoHandSpecP1.isUniqueChainsaw &&
              (p1.twoHandAnimFrame || 0) === 1 &&
              (p1.twoHandAnimTimer || 0) <= 5);
          if (!p1KeepTwoHandVx) {
            // Bloqueo estricto de movimiento salvo en la arremetida de las animaciones únicas a dos manos del Ninja
            p1.velocityX = 0;
            s.p1Controller.vx = 0;
          }
          s.p1Controller.state = ControllerState.Idle;
          p1.fsm = PlayerFSMState.MeleeAttack;

          p1.twoHandAnimTimer = (p1.twoHandAnimTimer || 0) + 1;

          if (twoHandSpecP1.isUniqueChainsaw && meleeHeld && (p1.twoHandAnimFrame || 0) === 1) {
            // Motosierra Shinobi sostenida: mantiene el frame 1 activo vibrando, rugiendo y triturando cada 9 ticks
            p1.equipState = 'using';
            if ((p1.twoHandAnimTimer || 0) >= 9) {
              p1.twoHandAnimTimer = 0;
              p1.twoHandHasHit = false;
              sounds.playChainsawAttack();
              addSparks(p1.x + p1FacingDir * 44, p1.y - 4, '#fb923c', 6);
              addSparks(p1.x + p1FacingDir * 48, p1.y - 8, '#fde047', 4);
            }
          } else if (isChainsaw && !twoHandSpecP1.isUniqueChainsaw && meleeHeld && (p1.twoHandAnimFrame || 0) >= 2) {
            // Motosierra encendida (set genérico): mantiene la hoja al frente vibrando, rugiendo y cortando cada 9 ticks
            p1.equipState = 'using';
            if ((p1.twoHandAnimTimer || 0) >= 9) {
              p1.twoHandAnimTimer = 0;
              p1.twoHandAnimFrame = (p1.twoHandAnimFrame || 2) === 2 ? 3 : 2;
              p1.twoHandHasHit = false;
              sounds.playChainsawAttack();
              addSparks(p1.x + p1FacingDir * 36, p1.y - 2, '#fbbf24', 5);
            }
          } else {
            // Duración dinámica ponderada (windup lento, impacto veloz, recuperación pesada)
            const ticksPerFrame = getFrameDuration(twoHandMetaKey, p1.twoHandAnimFrame || 0, p1IsSanta ? 5 : 4);
            if (p1.twoHandAnimTimer >= ticksPerFrame) {
              p1.twoHandAnimTimer = 0;
              p1.twoHandAnimFrame = (p1.twoHandAnimFrame || 0) + 1;

              if (twoHandSpecP1.isUniqueAxe) {
                const axeVx = computeNinjaAxeCleaveVelocity(p1.twoHandAnimFrame || 0, p1.facingRight);
                s.p1Controller.vx = axeVx;
                p1.velocityX = axeVx;
                if ((p1.twoHandAnimFrame || 0) === 1) {
                  addSparks(p1.x + p1FacingDir * 52, p1.y - 14, '#fff7ed', 7);
                  addSparks(p1.x + p1FacingDir * 58, p1.y + 4, '#fb923c', 10);
                } else if ((p1.twoHandAnimFrame || 0) === 2) {
                  addSparks(p1.x + p1FacingDir * 24, p1.y + 20, '#fb923c', 4);
                  addSparks(p1.x + p1FacingDir * 20, p1.y + 22, '#94a3b8', 4);
                }
              } else if (twoHandSpecP1.isUniqueBat) {
                const batVx = computeNinjaBatSwingVelocity(p1.twoHandAnimFrame || 0, p1.facingRight);
                s.p1Controller.vx = batVx;
                p1.velocityX = batVx;
                if ((p1.twoHandAnimFrame || 0) === 1) {
                  addSparks(p1.x + p1FacingDir * 48, p1.y - 8, '#fff7ed', 7);
                  addSparks(p1.x + p1FacingDir * 56, p1.y - 2, '#fb923c', 10);
                } else if ((p1.twoHandAnimFrame || 0) === 2) {
                  addSparks(p1.x + p1FacingDir * 16, p1.y + 20, '#fb923c', 4);
                  addSparks(p1.x + p1FacingDir * 14, p1.y + 22, '#94a3b8', 4);
                }
              } else if (twoHandSpecP1.isUniqueLeadPipe) {
                const pipeVx = computeNinjaLeadPipeSlamVelocity(p1.twoHandAnimFrame || 0, p1.facingRight);
                s.p1Controller.vx = pipeVx;
                p1.velocityX = pipeVx;
                if ((p1.twoHandAnimFrame || 0) === 1) {
                  addSparks(p1.x + p1FacingDir * 36, p1.y + 22, '#fff7ed', 8);
                  addSparks(p1.x + p1FacingDir * 42, p1.y + 24, '#fb923c', 12);
                } else if ((p1.twoHandAnimFrame || 0) === 2) {
                  addSparks(p1.x + p1FacingDir * 16, p1.y + 22, '#fb923c', 4);
                  addSparks(p1.x + p1FacingDir * 14, p1.y + 22, '#94a3b8', 4);
                }
              } else if (twoHandSpecP1.isUniqueHammer) {
                const hammerVx = computeNinjaHammerSlamVelocity(p1.twoHandAnimFrame || 0, p1.facingRight);
                s.p1Controller.vx = hammerVx;
                p1.velocityX = hammerVx;
                if ((p1.twoHandAnimFrame || 0) === 1) {
                  addSparks(p1.x + p1FacingDir * 40, p1.y + 22, '#fff7ed', 8);
                  addSparks(p1.x + p1FacingDir * 46, p1.y + 24, '#fb923c', 14);
                } else if ((p1.twoHandAnimFrame || 0) === 2) {
                  addSparks(p1.x + p1FacingDir * 22, p1.y + 22, '#fb923c', 4);
                  addSparks(p1.x + p1FacingDir * 18, p1.y + 22, '#94a3b8', 5);
                }
              } else if (twoHandSpecP1.isUniqueChainsaw) {
                const sawVx = computeNinjaChainsawSurgeVelocity(p1.twoHandAnimFrame || 0, p1.facingRight);
                s.p1Controller.vx = sawVx;
                p1.velocityX = sawVx;
                if ((p1.twoHandAnimFrame || 0) === 1) {
                  sounds.playChainsawAttack();
                  addSparks(p1.x + p1FacingDir * 46, p1.y - 6, '#fde047', 6);
                  addSparks(p1.x + p1FacingDir * 52, p1.y - 2, '#fb923c', 8);
                } else if ((p1.twoHandAnimFrame || 0) === 2) {
                  addSparks(p1.x + p1FacingDir * 36, p1.y + 2, '#fde047', 4);
                  addSparks(p1.x + p1FacingDir * 34, p1.y + 6, '#94a3b8', 4);
                }
              } else if (twoHandSpecP1.isUniqueChain) {
                const chainVx = computeNinjaChainWhipVelocity(p1.twoHandAnimFrame || 0, p1.facingRight);
                s.p1Controller.vx = chainVx;
                p1.velocityX = chainVx;
                if ((p1.twoHandAnimFrame || 0) === 1) {
                  addSparks(p1.x + p1FacingDir * 52, p1.y + 20, '#fde047', 8);
                  addSparks(p1.x + p1FacingDir * 60, p1.y + 24, '#fff7ed', 7);
                } else if ((p1.twoHandAnimFrame || 0) === 2) {
                  addSparks(p1.x + p1FacingDir * 20, p1.y + 22, '#94a3b8', 4);
                  addSparks(p1.x + p1FacingDir * 18, p1.y + 24, '#fde047', 3);
                }
              } else if (twoHandSpecP1.isUniqueFlagpole) {
                const flagpoleVx = computeNinjaFlagpoleThrustVelocity(p1.twoHandAnimFrame || 0, p1.facingRight);
                s.p1Controller.vx = flagpoleVx;
                p1.velocityX = flagpoleVx;
                if ((p1.twoHandAnimFrame || 0) === 1) {
                  addSparks(p1.x + p1FacingDir * 58, p1.y - 6, '#fb923c', 8);
                  addSparks(p1.x + p1FacingDir * 66, p1.y - 4, '#fff7ed', 6);
                } else if ((p1.twoHandAnimFrame || 0) === 2) {
                  addSparks(p1.x + p1FacingDir * 24, p1.y + 14, '#fb923c', 4);
                  addSparks(p1.x + p1FacingDir * 22, p1.y + 16, '#94a3b8', 3);
                }
              } else if (twoHandSpecP1.isUniqueChair) {
                const chairVx = computeNinjaChairSlamVelocity(p1.twoHandAnimFrame || 0, p1.facingRight);
                s.p1Controller.vx = chairVx;
                p1.velocityX = chairVx;
                if ((p1.twoHandAnimFrame || 0) === 1) {
                  addSparks(p1.x + p1FacingDir * 44, p1.y + 18, '#fb923c', 9);
                  addSparks(p1.x + p1FacingDir * 52, p1.y + 22, '#fff7ed', 7);
                } else if ((p1.twoHandAnimFrame || 0) === 2) {
                  addSparks(p1.x + p1FacingDir * 24, p1.y + 20, '#fdba74', 5);
                  addSparks(p1.x + p1FacingDir * 22, p1.y + 22, '#94a3b8', 4);
                }
              } else if (twoHandSpecP1.isUniquePipe) {
                const pipeSwingVx = computeNinjaPipeSwingVelocity(p1.twoHandAnimFrame || 0, p1.facingRight);
                s.p1Controller.vx = pipeSwingVx;
                p1.velocityX = pipeSwingVx;
                if ((p1.twoHandAnimFrame || 0) === 1) {
                  addSparks(p1.x + p1FacingDir * 48, p1.y - 12, '#fff7ed', 7);
                  addSparks(p1.x + p1FacingDir * 54, p1.y - 4, '#fb923c', 11);
                } else if ((p1.twoHandAnimFrame || 0) === 2) {
                  addSparks(p1.x + p1FacingDir * 26, p1.y - 16, '#fb923c', 4);
                  addSparks(p1.x + p1FacingDir * 22, p1.y - 12, '#fff7ed', 3);
                }
              } else if (twoHandSpecP1.isUniqueBottle) {
                const bottleVx = computeNinjaBottleSmashVelocity(p1.twoHandAnimFrame || 0, p1.facingRight);
                s.p1Controller.vx = bottleVx;
                p1.velocityX = bottleVx;
                if ((p1.twoHandAnimFrame || 0) === 1) {
                  addSparks(p1.x + p1FacingDir * 44, p1.y + 18, '#4ade80', 12);
                  addSparks(p1.x + p1FacingDir * 48, p1.y + 12, '#e2e8f0', 8);
                } else if ((p1.twoHandAnimFrame || 0) === 2) {
                  addSparks(p1.x + p1FacingDir * 24, p1.y + 14, '#4ade80', 4);
                  addSparks(p1.x + p1FacingDir * 20, p1.y + 18, '#e2e8f0', 4);
                }
              } else if (twoHandSpecP1.isUniqueTeapot) {
                const teapotVx = computeNinjaTeapotSplashVelocity(p1.twoHandAnimFrame || 0, p1.facingRight);
                s.p1Controller.vx = teapotVx;
                p1.velocityX = teapotVx;
                if ((p1.twoHandAnimFrame || 0) === 1) {
                  addSparks(p1.x + p1FacingDir * 46, p1.y + 16, '#fb923c', 11);
                  addSparks(p1.x + p1FacingDir * 42, p1.y + 12, '#f8fafc', 8);
                } else if ((p1.twoHandAnimFrame || 0) === 2) {
                  addSparks(p1.x + p1FacingDir * 26, p1.y + 4, '#e2e8f0', 4);
                  addSparks(p1.x + p1FacingDir * 24, p1.y + 10, '#fb923c', 3);
                }
              } else if (twoHandSpecP1.isUniquePillow) {
                const pillowVx = computeNinjaPillowSmashVelocity(p1.twoHandAnimFrame || 0, p1.facingRight);
                s.p1Controller.vx = pillowVx;
                p1.velocityX = pillowVx;
                if ((p1.twoHandAnimFrame || 0) === 1) {
                  addSparks(p1.x + p1FacingDir * 44, p1.y + 16, '#f8fafc', 12);
                  addSparks(p1.x + p1FacingDir * 38, p1.y + 10, '#e2e8f0', 8);
                } else if ((p1.twoHandAnimFrame || 0) === 2) {
                  addSparks(p1.x + p1FacingDir * 18, p1.y + 4, '#f8fafc', 5);
                }
              }

              if (p1.twoHandAnimFrame >= totalTwoHandFrames) {
                p1.isTwoHandAttacking = false;
                p1.twoHandAttackWeapon = undefined;
                p1.twoHandAnimFrame = 0;
                p1.twoHandAnimTimer = 0;
                p1.twoHandHasHit = false;
                p1.velocityX = 0;
                s.p1Controller.vx = 0;
                p1.weaponGuardTicks = 0;
                p1.equipState = p1.isAiming ? 'aiming' : 'holstered';
                p1.fsm = PlayerFSMState.Idle;
              }
            }
          }

          const targetHitFrame = (twoHandSpecP1.isUniqueAxe || twoHandSpecP1.isUniqueBat || twoHandSpecP1.isUniqueLeadPipe || twoHandSpecP1.isUniqueHammer || twoHandSpecP1.isUniqueChainsaw || twoHandSpecP1.isUniqueChain || twoHandSpecP1.isUniqueFlagpole || twoHandSpecP1.isUniqueChair || twoHandSpecP1.isUniquePipe || twoHandSpecP1.isUniqueBottle || twoHandSpecP1.isUniqueTeapot || twoHandSpecP1.isUniquePillow)
            ? twoHandSpecP1.hitFrame
            : getWeaponHitFrame(p1TwoHandWeapon, p1IsSanta ? 3 : 3);
          const shouldHitThisFrame = isChainsaw
            ? (twoHandSpecP1.isUniqueChainsaw
                ? !p1.twoHandHasHit && (p1.twoHandAnimFrame || 0) === targetHitFrame
                : !p1.twoHandHasHit && ((p1.twoHandAnimFrame || 0) === 2 || (p1.twoHandAnimFrame || 0) === 3))
            : !p1.twoHandHasHit && (p1.twoHandAnimFrame || 0) === targetHitFrame;

          if (shouldHitThisFrame) {
            p1.twoHandHasHit = true;
            const profile = twoHandSpecP1.isUniqueAxe
              ? getNinjaAxeCombatProfile(getWeapon(WeaponType.Axe).damage || 28)
              : twoHandSpecP1.isUniqueBat
              ? getNinjaBatCombatProfile(getWeapon(WeaponType.Bat).damage || 25)
              : twoHandSpecP1.isUniqueLeadPipe
              ? getNinjaLeadPipeCombatProfile(getWeapon(WeaponType.LeadPipe).damage || 28)
              : twoHandSpecP1.isUniqueHammer
              ? getNinjaHammerCombatProfile(getWeapon(WeaponType.Hammer).damage || 40)
              : twoHandSpecP1.isUniqueChainsaw
              ? getNinjaChainsawCombatProfile(getWeapon(WeaponType.Chainsaw).damage || 18)
              : twoHandSpecP1.isUniqueChain
              ? getNinjaChainCombatProfile(getWeapon(WeaponType.Chain).damage || 16)
              : twoHandSpecP1.isUniqueFlagpole
              ? getNinjaFlagpoleCombatProfile(getWeapon(WeaponType.Flagpole).damage || 18)
              : twoHandSpecP1.isUniqueChair
              ? getNinjaChairCombatProfile(getWeapon(WeaponType.Chair).damage || 20)
              : twoHandSpecP1.isUniquePipe
              ? getNinjaPipeCombatProfile(getWeapon(WeaponType.Pipe).damage || 22)
              : twoHandSpecP1.isUniqueBottle
              ? getNinjaBottleCombatProfile(getWeapon(WeaponType.Bottle).damage || 18)
              : twoHandSpecP1.isUniqueTeapot
              ? getNinjaTeapotCombatProfile(getWeapon(WeaponType.Teapot).damage || 15)
              : twoHandSpecP1.isUniquePillow
              ? getNinjaPillowCombatProfile()
              : getMeleeWeaponCombatProfile(p1TwoHandWeapon, p1IsSanta, p1IsGymrat, true);
            const isBlade = isBladeWeapon(p1TwoHandWeapon) || isChainsaw;

            resolveMeleeHits(s, p1, {
              reachX: profile.reachX,
              reachY: profile.reachY,
              baseDamage: profile.baseDamage,
              kbX: profile.kbX,
              kbY: profile.kbY,
              causedKnockdown: profile.causedKnockdown,
              stunTicks: profile.stunTicks,
              hitStop: profile.hitStop,
              screenShake: profile.screenShake,
              isBlade,
              floatingTextPrefix: profile.prefix,
              armorPierceRatio: profile.armorPierceRatio,
              guardBreak: profile.guardBreak,
              allowZeroDamage: profile.allowZeroDamage,
            });
            if (!isChainsaw && !twoHandSpecP1.isUniqueAxe && !twoHandSpecP1.isUniqueBat && !twoHandSpecP1.isUniqueLeadPipe && !twoHandSpecP1.isUniqueHammer && !twoHandSpecP1.isUniqueChainsaw && !twoHandSpecP1.isUniqueChain && !twoHandSpecP1.isUniqueFlagpole && !twoHandSpecP1.isUniqueChair && !twoHandSpecP1.isUniquePipe && !twoHandSpecP1.isUniqueBottle && !twoHandSpecP1.isUniqueTeapot && !twoHandSpecP1.isUniquePillow) {
              sounds.playWeaponSound(getWeaponSoundProfile(p1TwoHandWeapon));
            }
            addSparks(
              p1.x + (p1.facingRight ? 45 : -45),
              p1.y + (isChainsaw ? 0 : 14),
              profile.sparkColor,
              isChainsaw ? 10 : 18
            );
            s.crates.forEach((c) => {
              if (Math.hypot(p1.x + p1FacingDir * 38 - (c.x + c.w / 2), p1.y - (c.y + c.h / 2)) < 58) {
                c.health -= profile.baseDamage * 1.4;
                c.vx = p1FacingDir * 320;
                sounds.playHit();
                addSparks(c.x + 16, c.y + 16, profile.sparkColor, 10);
              }
            });
            s.barrels.forEach((b) => {
              if (Math.hypot(p1.x + p1FacingDir * 38 - (b.x + b.w / 2), p1.y - (b.y + b.h / 2)) < 58) {
                b.health -= profile.baseDamage * 1.2;
                b.vx = p1FacingDir * 360;
                sounds.playHit();
                addSparks(b.x + 12, b.y + 16, '#ef4444', 10);
              }
            });
          }
        }

        // ─────────────────────────────────────────────────────────
        // LÓGICA DE AVANCE Y RESOLUCIÓN DEL COMBATE CON ESPADA DEL NINJA
        // 3 Tajos Fluidos, Rápidos y Letales (one_hand_attack de 5 frames)
        // Bloqueo estricto de movimiento + combo ágil y letal contra el rival
        // ─────────────────────────────────────────────────────────
        if (p1.isSwordAttacking) {
          p1.velocityX = 0;
          s.p1Controller.vx = 0;
          s.p1Controller.state = ControllerState.Idle;
          p1.fsm = PlayerFSMState.MeleeAttack;

          p1.swordAnimTimer = (p1.swordAnimTimer || 0) + 1;
          if (p1.swordAnimTimer >= 2) {
            p1.swordAnimTimer = 0;
            p1.swordAnimFrame = (p1.swordAnimFrame || 0) + 1;

            if (p1.swordComboBuffered && (p1.swordAnimFrame || 0) >= 3 && (p1.swordComboStep || 0) < 2) {
              p1.swordComboStep = (p1.swordComboStep || 0) + 1;
              p1.swordAnimFrame = 0;
              p1.swordAnimTimer = 0;
              p1.swordHasHit = false;
              p1.swordComboBuffered = false;
              p1.swordComboWindowTicks = 32;
              sounds.playSwordSwing();
            } else if ((p1.swordAnimFrame || 0) >= 5) {
              if (p1.swordComboBuffered && (p1.swordComboStep || 0) < 2) {
                p1.swordComboStep = (p1.swordComboStep || 0) + 1;
                p1.swordAnimFrame = 0;
                p1.swordAnimTimer = 0;
                p1.swordHasHit = false;
                p1.swordComboBuffered = false;
                p1.swordComboWindowTicks = 32;
                sounds.playSwordSwing();
              } else {
                p1.isSwordAttacking = false;
                p1.swordAnimFrame = 0;
                p1.swordAnimTimer = 0;
                p1.swordHasHit = false;
                p1.fsm = PlayerFSMState.Idle;

                if ((p1.swordComboStep || 0) >= 2) {
                  p1.swordComboStep = 0;
                  p1.swordComboWindowTicks = 0;
                } else {
                  p1.swordComboStep = (p1.swordComboStep || 0) + 1;
                  p1.swordComboWindowTicks = 26;
                }
              }
            }
          }

          if (!p1.swordHasHit && (p1.swordAnimFrame || 0) >= 2) {
            p1.swordHasHit = true;
            const p1FacingDir = p1.facingRight ? 1 : -1;
            const currentStep = p1.swordComboStep || 0;
            const hitReach = currentStep === 0 ? 68 : currentStep === 1 ? 74 : 84;
            const wpn = getWeapon(p1.equippedWeapon);
            const wpnName = wpn.name || 'ESPADA';

            for (const bInst of s.bots) {
              const bot = bInst.state;
              if (!bot.isAlive || bot.isGrabbed || isSameTeam(p1.id, bot.id)) continue;
              const isInvuln =
                bot.id === 2 && isTwoPlayerLocal
                  ? s.p2Controller.isInvulnerable
                  : bot.fsm === PlayerFSMState.Roll;
              if (isInvuln) continue;

              const isBotInReach =
                ((p1FacingDir > 0 && bot.x >= p1.x - 18 && bot.x <= p1.x + hitReach) ||
                 (p1FacingDir < 0 && bot.x <= p1.x + 18 && bot.x >= p1.x - hitReach)) &&
                Math.abs(bot.y - p1.y) < 42;

              if (isBotInReach) {
                sounds.playBladeHit();
                let damage = 22 * p1.damageDealtModifier;
                let shake = 6;
                let stun = 16;
                let hitStop = 3;
                let kbX = p1FacingDir * 190;
                let isKnockdown = false;
                let textPrefix = `¡TAJO I (${wpnName.toUpperCase()})!`;
                let textColor = '#38bdf8';

                if (currentStep === 0) {
                  damage = 22 * p1.damageDealtModifier;
                  shake = 6;
                  stun = 16;
                  hitStop = 3;
                  kbX = p1FacingDir * 190;
                  addSparks(bot.x, bot.y, '#38bdf8', 16);
                  addSparks(bot.x, bot.y, '#ffffff', 10);
                } else if (currentStep === 1) {
                  damage = 30 * p1.damageDealtModifier;
                  shake = 9;
                  stun = 20;
                  hitStop = 4;
                  kbX = p1FacingDir * 270;
                  textPrefix = `¡TAJO II (${wpnName.toUpperCase()})!`;
                  addSparks(bot.x, bot.y, '#38bdf8', 22);
                  addSparks(bot.x, bot.y, '#ffffff', 14);
                } else {
                  damage = 44 * p1.damageDealtModifier;
                  shake = 14;
                  stun = 28;
                  hitStop = 6;
                  kbX = p1FacingDir * 390;
                  isKnockdown = true;
                  textPrefix = `¡REMATE NINJA (${wpnName.toUpperCase()})!`;
                  textColor = '#06b6d4';
                  sounds.playHeavyBladeSlash();
                  addSparks(bot.x, bot.y - 10, '#38bdf8', 28);
                  addSparks(bot.x, bot.y - 10, '#e0f2fe', 22);
                  addSparks(bot.x, bot.y - 10, '#ffffff', 16);
                  CombatSystem.disarmPlayer(bot);
                  metricsRef.current.recordDisarm(p1.id, bot.id);
                }

                const hitRes = CombatSystem.applyHit(bot, {
                  damage,
                  kbX,
                  kbY: isKnockdown ? -270 : undefined,
                  stunTicks: stun,
                  hitStop,
                  screenShake: shake,
                  causedKnockdown: isKnockdown,
                  attacker: p1,
                  weaponType: p1.equippedWeapon,
                });
                metricsRef.current.recordHit({
                  attackerId: p1.id,
                  victimId: bot.id,
                  damage: hitRes.finalDamage,
                  isProjectile: false,
                  isMelee: true,
                  causedKnockdown: hitRes.causedKnockdown,
                  causedDeath: hitRes.isDead,
                  weaponLabel: formatWeaponKillLabel(p1.equippedWeapon),
                });

                s.screenShake = hitRes.screenShake;
                s.hitStopTicks = hitRes.hitStop;
                if (gameMode === 'local1v1') {
                  s.p2Controller.setPosition(bot.x, bot.y);
                  s.p2Controller.vx = bot.velocityX;
                  s.p2Controller.vy = bot.velocityY;
                }
                if (hitRes.isDead) {
                  sounds.playBladeHit();
                }
                addBloodParticles(bot.x, bot.y, p1FacingDir, hitRes.finalDamage);

                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: `${textPrefix} -${Math.round(hitRes.finalDamage)}`,
                  x: bot.x,
                  y: bot.y - 32,
                  color: textColor,
                  life: isKnockdown ? 48 : 36,
                });
              }
            }

            s.crates.forEach((c) => {
              if (Math.hypot(p1.x + p1FacingDir * 32 - (c.x + c.w / 2), p1.y - (c.y + c.h / 2)) < 52) {
                c.health -= 35;
                c.vx = p1FacingDir * 340;
                sounds.playBladeHit();
                addSparks(c.x + 16, c.y + 16, '#38bdf8', 12);
              }
            });
            s.barrels.forEach((b) => {
              if (Math.hypot(p1.x + p1FacingDir * 32 - (b.x + b.w / 2), p1.y - (b.y + b.h / 2)) < 52) {
                b.health -= 30;
                b.vx = p1FacingDir * 380;
                sounds.playBladeHit();
                addSparks(b.x + 12, b.y + 16, '#ef4444', 12);
              }
            });
          }
        }

        if ((p1.swordComboWindowTicks || 0) > 0) {
          p1.swordComboWindowTicks = (p1.swordComboWindowTicks || 0) - 1;
          if (p1.swordComboWindowTicks <= 0 && !p1.isSwordAttacking) {
            p1.swordComboStep = 0;
          }
        }

        // ─────────────────────────────────────────────────────────
        // LÓGICA DE AVANCE Y RESOLUCIÓN DEL ATAQUE A UNA MANO (one_hand_attack)
        // 5 Fotogramas, One Shot, mayor velocidad que los puños (2 ticks/frame vs 3 ticks/frame)
        // ─────────────────────────────────────────────────────────
        if (p1.isOneHandAttacking) {
          const isGymratP1 = (playerFaction || BotFaction.Ninja) === BotFaction.Gymrat || p1.name.toUpperCase().includes('GYMRAT');
          const isSantaP1 = (playerFaction || BotFaction.Ninja) === BotFaction.Santa || p1.name.toUpperCase().includes('SANTA');
          const charPrefix = isSantaP1 ? 'santaclo_' : (isGymratP1 ? 'gymrat_' : 'ninja_');
          const animSpecP1 = resolveNinjaOneHandAnimSpec({
            charPrefix,
            equippedWeapon: p1.equippedWeapon,
            faction: p1.faction ?? playerFaction,
            fighterName: p1.name,
            hasKatanaSheetLoaded: !!(s.ninjaKatanaAttackSheet && s.ninjaKatanaAttackSheet.complete && s.ninjaKatanaAttackSheet.naturalWidth > 0),
            hasMacheteSheetLoaded: !!(s.ninjaMacheteAttackSheet && s.ninjaMacheteAttackSheet.complete && s.ninjaMacheteAttackSheet.naturalWidth > 0),
            hasKnifeSheetLoaded: !!(s.ninjaKnifeAttackSheet && s.ninjaKnifeAttackSheet.complete && s.ninjaKnifeAttackSheet.naturalWidth > 0),
            hasBatonSheetLoaded: !!(s.ninjaBatonAttackSheet && s.ninjaBatonAttackSheet.complete && s.ninjaBatonAttackSheet.naturalWidth > 0),
            hasShockBatonSheetLoaded: !!(s.ninjaShockBatonAttackSheet && s.ninjaShockBatonAttackSheet.complete && s.ninjaShockBatonAttackSheet.naturalWidth > 0),
            hasWhipSheetLoaded: !!(s.ninjaWhipAttackSheet && s.ninjaWhipAttackSheet.complete && s.ninjaWhipAttackSheet.naturalWidth > 0),
            hasCueStickSheetLoaded: !!(s.ninjaCueStickAttackSheet && s.ninjaCueStickAttackSheet.complete && s.ninjaCueStickAttackSheet.naturalWidth > 0),
            fallbackTotalFrames: s.p1SheetConfig?.oneHandTotalFrames || 5,
            fallbackCols: s.p1SheetConfig?.oneHandCols || 5,
            fallbackRows: s.p1SheetConfig?.oneHandRows || 1,
            defaultHitFrame: getWeaponHitFrame(p1.equippedWeapon, 2),
          });
          const oneHandMetaKey = animSpecP1.metaKey;
          const totalOneHandFrames = animSpecP1.totalFrames;

          const p1KeepStepVx =
            ((animSpecP1.isUniqueMachete || animSpecP1.isUniqueKnife || animSpecP1.isUniqueShockBaton || animSpecP1.isUniqueWhip || animSpecP1.isUniqueCueStick) && (p1.oneHandAnimFrame || 0) === 1) ||
            (animSpecP1.isUniqueBaton && ((p1.oneHandAnimFrame || 0) === 1 || (p1.oneHandAnimFrame || 0) === 2));
          if (!p1KeepStepVx) {
            p1.velocityX = 0;
            s.p1Controller.vx = 0;
          }
          s.p1Controller.state = ControllerState.Idle;
          p1.fsm = PlayerFSMState.MeleeAttack;

          p1.oneHandAnimTimer = (p1.oneHandAnimTimer || 0) + 1;
          const ticksPerFrame = getFrameDuration(oneHandMetaKey, p1.oneHandAnimFrame || 0, isGymratP1 ? 3 : 2);

          if (p1.oneHandAnimTimer >= ticksPerFrame) {
            p1.oneHandAnimTimer = 0;
            p1.oneHandAnimFrame = (p1.oneHandAnimFrame || 0) + 1;

            if (animSpecP1.isUniqueMachete) {
              const lungeVx = computeNinjaMacheteLungeVelocity(p1.oneHandAnimFrame || 0, p1.facingRight);
              s.p1Controller.vx = lungeVx;
              p1.velocityX = lungeVx;
              if ((p1.oneHandAnimFrame || 0) === 1) {
                const dir = p1.facingRight ? 1 : -1;
                addSparks(p1.x + dir * 42, p1.y - 4, '#fff7ed', 5);
                addSparks(p1.x + dir * 46, p1.y, '#fb923c', 6);
              }
            } else if (animSpecP1.isUniqueKnife) {
              const stepVx = computeNinjaKnifeStepVelocity(p1.oneHandAnimFrame || 0, p1.facingRight);
              s.p1Controller.vx = stepVx;
              p1.velocityX = stepVx;
              if ((p1.oneHandAnimFrame || 0) === 1) {
                const dir = p1.facingRight ? 1 : -1;
                addSparks(p1.x + dir * 34, p1.y - 4, '#fef3c7', 4);
                addSparks(p1.x + dir * 36, p1.y, '#fb923c', 5);
              }
            } else if (animSpecP1.isUniqueBaton) {
              const leapVx = computeNinjaBatonLeapVelocity(p1.oneHandAnimFrame || 0, p1.facingRight);
              s.p1Controller.vx = leapVx;
              p1.velocityX = leapVx;
              if ((p1.oneHandAnimFrame || 0) === 2) {
                const dir = p1.facingRight ? 1 : -1;
                addSparks(p1.x + dir * 36, p1.y + 4, '#fff7ed', 5);
                addSparks(p1.x + dir * 42, p1.y + 8, '#fb923c', 6);
              }
            } else if (animSpecP1.isUniqueShockBaton) {
              const shockLeapVx = computeNinjaShockBatonLeapVelocity(p1.oneHandAnimFrame || 0, p1.facingRight);
              s.p1Controller.vx = shockLeapVx;
              p1.velocityX = shockLeapVx;
              if ((p1.oneHandAnimFrame || 0) === 1) {
                const dir = p1.facingRight ? 1 : -1;
                addSparks(p1.x + dir * 42, p1.y + 18, '#38bdf8', 10);
                addSparks(p1.x + dir * 48, p1.y + 14, '#fde047', 8);
              } else if ((p1.oneHandAnimFrame || 0) === 2) {
                const dir = p1.facingRight ? 1 : -1;
                addSparks(p1.x + dir * 28, p1.y + 12, '#38bdf8', 4);
              }
            } else if (animSpecP1.isUniqueWhip) {
              const whipSnapVx = computeNinjaWhipSnapVelocity(p1.oneHandAnimFrame || 0, p1.facingRight);
              s.p1Controller.vx = whipSnapVx;
              p1.velocityX = whipSnapVx;
              if ((p1.oneHandAnimFrame || 0) === 1) {
                const dir = p1.facingRight ? 1 : -1;
                addSparks(p1.x + dir * 68, p1.y - 10, '#fff7ed', 7);
                addSparks(p1.x + dir * 74, p1.y - 6, '#fb923c', 9);
              } else if ((p1.oneHandAnimFrame || 0) === 2) {
                const dir = p1.facingRight ? 1 : -1;
                addSparks(p1.x + dir * 26, p1.y + 8, '#fb923c', 3);
              }
            } else if (animSpecP1.isUniqueCueStick) {
              const cueThrustVx = computeNinjaCueStickThrustVelocity(p1.oneHandAnimFrame || 0, p1.facingRight);
              s.p1Controller.vx = cueThrustVx;
              p1.velocityX = cueThrustVx;
              if ((p1.oneHandAnimFrame || 0) === 1) {
                const dir = p1.facingRight ? 1 : -1;
                addSparks(p1.x + dir * 64, p1.y - 6, '#fff7ed', 7);
                addSparks(p1.x + dir * 70, p1.y - 4, '#fb923c', 8);
              } else if ((p1.oneHandAnimFrame || 0) === 2) {
                const dir = p1.facingRight ? 1 : -1;
                addSparks(p1.x + dir * 28, p1.y + 6, '#fb923c', 3);
              }
            }

            if (p1.oneHandAnimFrame >= totalOneHandFrames) {
              // Al terminar el último frame (One Shot), vuelve inmediatamente al estado normal (Idle o walk/run)
              if (p1.equippedWeapon === WeaponType.Sword) {
                p1.comboStep = ((p1.comboStep || 0) + 1) % 3;
              }
              p1.isOneHandAttacking = false;
              p1.oneHandAnimFrame = 0;
              p1.oneHandAnimTimer = 0;
              p1.oneHandHasHit = false;
              p1.weaponGuardTicks = 0;
              p1.equipState = p1.isAiming ? 'aiming' : 'holstered';
              p1.fsm = PlayerFSMState.Idle;
              s.p1Controller.vx = 0;
              p1.velocityX = 0;
            }
          }

          // Detección de impacto calibrado por tipo de arma (FASE 3 Motor v2)
          const targetOneHandHitFrame = animSpecP1.hitFrame;
          const isOneHandImpactFrame = (p1.oneHandAnimFrame || 0) === targetOneHandHitFrame;
          if (!p1.oneHandHasHit && isOneHandImpactFrame) {
            p1.oneHandHasHit = true;
            const p1FacingDir = p1.facingRight ? 1 : -1;
            const profile = getMeleeWeaponCombatProfile(p1.equippedWeapon, isSantaP1, isGymratP1, false);
            const isBlade = isBladeWeapon(p1.equippedWeapon);

            resolveMeleeHits(s, p1, {
              reachX: profile.reachX,
              reachY: profile.reachY,
              baseDamage: profile.baseDamage,
              kbX: profile.kbX,
              kbY: profile.kbY,
              stunTicks: profile.stunTicks,
              hitStop: profile.hitStop,
              screenShake: profile.screenShake,
              causedKnockdown: profile.causedKnockdown,
              guardBreak: profile.guardBreak,
              armorPierceRatio: profile.armorPierceRatio,
              isBlade,
              floatingTextPrefix: profile.prefix,
            });
            addSparks(p1.x + p1FacingDir * (profile.reachX * 0.55), p1.y, profile.sparkColor, (animSpecP1.isUniqueMachete || animSpecP1.isUniqueKnife || animSpecP1.isUniqueBaton || animSpecP1.isUniqueShockBaton || animSpecP1.isUniqueWhip || animSpecP1.isUniqueCueStick) ? 14 : 10);
            if (animSpecP1.isUniqueShockBaton) {
              addSparks(p1.x + p1FacingDir * (profile.reachX * 0.6), p1.y + 10, '#fde047', 12);
            } else if (animSpecP1.isUniqueWhip || animSpecP1.isUniqueCueStick) {
              addSparks(p1.x + p1FacingDir * (profile.reachX * 0.65), p1.y - 6, '#fff7ed', 10);
            }

            // Impacto en cajas del escenario
            s.crates.forEach((c) => {
              if (Math.hypot(p1.x + p1FacingDir * 30 - (c.x + c.w / 2), p1.y - (c.y + c.h / 2)) < Math.max(48, profile.reachX * 0.65)) {
                c.health -= profile.baseDamage * 1.2;
                c.vx = p1FacingDir * 290;
                sounds.playHit();
                addSparks(c.x + 16, c.y + 16, '#d97706', 12);
              }
            });

            // Impacto en barriles
            s.barrels.forEach((b) => {
              if (Math.hypot(p1.x + p1FacingDir * 30 - (b.x + b.w / 2), p1.y - (b.y + b.h / 2)) < Math.max(48, profile.reachX * 0.65)) {
                b.health -= profile.baseDamage;
                b.vx = p1FacingDir * 330;
                sounds.playHit();
                addSparks(b.x + 12, b.y + 16, '#ef4444', 12);
              }
            });
          }
        }

        // ─────────────────────────────────────────────────────────
        // LÓGICA DE AVANCE Y RETROCESO DE DISPARO CON PISTOLA (pistol_shoot)
        // 4 Fotogramas:
        // Frame 0: Apuntado frontal y disparo con fogonazo
        // Frame 1: Empuje de disparo
        // Frame 2: (Frame 3) Mano levantada hacia arriba: Retroceso / Recarga
        // Frame 3: Retorno a la posición de guardia
        // Permite moverse a velocidad de caminar mientras dispara (no puede correr)
        // ─────────────────────────────────────────────────────────
        if (p1.isPistolShooting) {
          if (p1.fsm === PlayerFSMState.KnockedDown || p1.fsm === PlayerFSMState.Hitstun || !p1.isAlive) {
            p1.isPistolShooting = false;
            p1.pistolAnimFrame = 0;
            p1.pistolAnimTimer = 0;
            p1.pistolHasFired = false;
            p1.pistolHasRecoilApplied = false;
            s.p1Controller.isShootingPistol = false;
          } else {
            s.p1Controller.isShootingPistol = true;

            const isDelayedPistolP1 = s.p1Faction === BotFaction.Gymrat || s.p1Faction === BotFaction.Santa || p1.faction === BotFaction.Santa || p1.name.toUpperCase().includes('SANTA');
            const isSantaP1 = s.p1Faction === BotFaction.Santa || p1.faction === BotFaction.Santa || p1.name.toUpperCase().includes('SANTA');
            const p1CharPrefix = isSantaP1 ? 'santaclo_' : (s.p1Faction === BotFaction.Gymrat ? 'gymrat_' : 'ninja_');

            // RETROCESO (KICK) EN FRAME 3 (index 2) para Gymrat y Santa (sin girar orientación)
            if (isDelayedPistolP1 && p1.pistolAnimFrame === 2 && !p1.pistolHasRecoilApplied) {
              p1.pistolHasRecoilApplied = true;
              const kickDir = (p1.aimFacingRight ?? p1.facingRight) ? -1 : 1;
              const kickForce = isSantaP1 ? 45 : 35;
              p1.velocityX += kickDir * kickForce;
              s.p1Controller.vx += kickDir * kickForce;
            }

            p1.pistolAnimTimer = (p1.pistolAnimTimer || 0) + 1;
            const ticksForP1Frame = getFrameDuration(`${p1CharPrefix}pistol_shoot`, p1.pistolAnimFrame || 0, isSantaP1 ? 3 : (s.p1Faction === BotFaction.Gymrat ? 4 : 3));
            if (p1.pistolAnimTimer >= ticksForP1Frame) {
              p1.pistolAnimTimer = 0;
              p1.pistolAnimFrame = (p1.pistolAnimFrame || 0) + 1;

              if (p1.pistolAnimFrame >= 4) {
                p1.isPistolShooting = false;
                p1.pistolAnimFrame = 0;
                p1.pistolAnimTimer = 0;
                p1.pistolHasFired = false;
                p1.pistolHasRecoilApplied = false;
                s.p1Controller.isShootingPistol = false;
                p1.equipState =
                  p1.isAiming || (p1.hasLockedAim && !shouldReleaseLockedAim(p1))
                    ? 'aiming'
                    : 'holstered';
                if (p1.fsm === PlayerFSMState.RangedFire) {
                  p1.fsm = PlayerFSMState.Idle;
                }
              }
            }
          }
        } else if (s.p1Controller) {
          s.p1Controller.isShootingPistol = false;
        }

        // ─────────────────────────────────────────────────────────
        // LÓGICA DE AVANCE Y RETROCESO DE DISPARO CON RIFLE/ESCOPETA (rifle_shoot)
        // 4 Fotogramas:
        // Frame 0: Apuntado frontal y disparo con gran fogonazo
        // Frame 1: Empuje de disparo y retroceso
        // Frame 2: (Frame 3) Sacudida hacia atrás: Fuerte retroceso del disparo
        // Frame 3: Recuperación y vuelta al apuntado
        // Permite moverse a velocidad de caminar mientras dispara (no puede correr)
        // ─────────────────────────────────────────────────────────
        if (p1.isRifleShooting) {
          if (p1.fsm === PlayerFSMState.KnockedDown || p1.fsm === PlayerFSMState.Hitstun || !p1.isAlive) {
            p1.isRifleShooting = false;
            p1.rifleAnimFrame = 0;
            p1.rifleAnimTimer = 0;
            s.p1Controller.isShootingRifle = false;
          } else {
            s.p1Controller.isShootingRifle = true;

            // Solo orienta por movimiento si NO está en postura de apunte (donde las flechas mandan la mira)
            if (!p1.isAiming) {
              const p1Controls = isTwoPlayerLocal ? CONTROLS.LOCAL_1V1_P1 : CONTROLS.SOLO;
              const moveDir = isAnyPressed(keys, p1Controls.left)
                ? -1
                : isAnyPressed(keys, p1Controls.right)
                ? 1
                : 0;

              if (moveDir !== 0) {
                p1.facingRight = moveDir > 0;
                s.p1Controller.facingRight = p1.facingRight;
              }
            }

            p1.rifleAnimTimer = (p1.rifleAnimTimer || 0) + 1;
            // 4 ticks por frame (~66ms por frame)
            if (p1.rifleAnimTimer >= 4) {
              p1.rifleAnimTimer = 0;
              p1.rifleAnimFrame = (p1.rifleAnimFrame || 0) + 1;
            }

            // Para Gymrat y Santa: la bala se instancia exactamente en el Frame 2 (fogonazo, idx 1),
            // y en el Frame 3 (recoil, idx 2) recibe el retroceso físico (knockback hacia atrás)
              if (s.p1Faction === BotFaction.Gymrat || s.p1Faction === BotFaction.Santa) {
                if (p1.rifleAnimFrame === 1 && !p1.rifleHasFired) {
                  p1.rifleHasFired = true;
                  const wpn = getWeapon(p1.equippedWeapon);
                  const dir = (p1.aimFacingRight ?? p1.facingRight) ? 1 : -1;
                  const muzzleX = p1.x + dir * 36;
                  const muzzleY = p1.y - 7;
                  emitWeaponFire(p1, muzzleX, muzzleY, s.p1Controller, wpn.color);
                } else if (p1.rifleAnimFrame === 2 && !p1.rifleHasRecoilApplied) {
                  p1.rifleHasRecoilApplied = true;
                  const kickDir = (p1.aimFacingRight ?? p1.facingRight) ? -1 : 1;
                p1.x += kickDir * 5;
                p1.velocityX += kickDir * 120;
                if (s.p1Controller) {
                  s.p1Controller.vx += kickDir * 120;
                  s.p1Controller.setPosition(p1.x, p1.y);
                }
              }
            }

            if ((p1.rifleAnimFrame ?? 0) >= 4) {
              p1.isRifleShooting = false;
              p1.rifleAnimFrame = 0;
              p1.rifleAnimTimer = 0;
              p1.rifleHasFired = false;
              p1.rifleHasRecoilApplied = false;
              s.p1Controller.isShootingRifle = false;
              p1.equipState =
                p1.isAiming || (p1.hasLockedAim && !shouldReleaseLockedAim(p1))
                  ? 'aiming'
                  : 'holstered';
              if (p1.fsm === PlayerFSMState.RangedFire) {
                p1.fsm = PlayerFSMState.Idle;
              }
            }
          }
        } else if (s.p1Controller) {
          s.p1Controller.isShootingRifle = false;
        }

        // ─────────────────────────────────────────────────────────
        // LÓGICA DE AVANCE Y LANZAMIENTO (throw_up - 5 Frames, One Shot)
        // Requisitos de la mecánica:
        // - Frame 0 (1): Brazo recogido hacia atrás
        // - Frame 1 (2): Elevación del brazo
        // - Frame 2 (3): Brazo extendido hacia adelante -> EXACTAMENTE AQUÍ SE SUELTA EL OBJETO
        // - Frame 3 (4): Descenso y seguimiento del brazo
        // - Frame 4 (5): Conclusión del lanzamiento y retorno a guardia
        // - Movimiento: El personaje se detiene o se mueve a velocidad de caminar mientras ejecuta el lanzamiento.
        // - Lógica de apuntado (Superfighters): Sale hacia donde mira (flip_h) y hereda inercia de movimiento.
        // ─────────────────────────────────────────────────────────
        if (p1.isThrowing) {
          if (p1.fsm === PlayerFSMState.KnockedDown || p1.fsm === PlayerFSMState.Hitstun || !p1.isAlive) {
            p1.isThrowing = false;
            p1.throwAnimFrame = 0;
            p1.throwAnimTimer = 0;
            p1.throwHasReleased = false;
            s.p1Controller.isThrowing = false;
          } else {
            s.p1Controller.isThrowing = true;
            // Movimiento: El personaje se detiene mientras ejecuta el lanzamiento
            p1.velocityX = 0;
            s.p1Controller.vx = 0;
            s.p1Controller.state = ControllerState.Idle;

            // Orientación según la dirección hacia la que mira (flip_h):
            // Si pulsa izquierda/derecha actualiza la orientación; si no, mantiene la última dirección
            const p1Controls = isTwoPlayerLocal ? CONTROLS.LOCAL_1V1_P1 : CONTROLS.SOLO;
            const moveDir = isAnyPressed(keys, p1Controls.left)
              ? -1
              : isAnyPressed(keys, p1Controls.right)
              ? 1
              : 0;

            if (moveDir !== 0) {
              p1.facingRight = moveDir > 0;
              s.p1Controller.facingRight = p1.facingRight;
            }

            // Ejecución del lanzamiento exactamente en el Frame 4 para Santa Claus (índice 3: brazo extendido hacia arriba/derecha)
            // Y en el Frame 3 (índice 2) para Ninja y Gymrat
            const isSantaP1 = (playerFaction || BotFaction.Ninja) === BotFaction.Santa || p1.faction === BotFaction.Santa || p1.name.toUpperCase().includes('SANTA');
            const targetReleaseFrame = s.p1SheetConfig?.throwUpReleaseFrame ?? (isSantaP1 ? 3 : 2);
            if (p1.throwAnimFrame === targetReleaseFrame && !p1.throwHasReleased) {
              p1.throwHasReleased = true;

              if (gameMode === 'practice' && tutorialStepRef.current === 6) {
                tutorialInputProgressRef.current.hasGrenaded = true;
                setTutorialStep(7);
              }

              const dir = p1.facingRight ? 1 : -1;
              const launchX = p1.x + dir * (isSantaP1 ? 30 : 26);
              const launchY = p1.y - (isSantaP1 ? 24 : 14);

              // El objeto hereda la inercia previa del movimiento
              const inheritedInertia = p1.throwInitialInertia || 0;
              const wType = p1.equippedWeapon;
              const isThrowable = isThrowableWeapon(wType);

              if (isThrowable) {
                p1.ammo--;
                const wpn = getWeapon(wType);

                if (wType === WeaponType.Grenade) {
                  const gCfg = GRENADE_DATABASE[GrenadeType.Frag];
                  sounds.playGunshot('grenade');
                  s.projectiles.push({
                    id: s.nextEntityId++,
                    x: launchX,
                    y: launchY,
                    vx: dir * 440 + inheritedInertia,
                    vy: -300,
                    damage: (wpn.damage || 50) * p1.damageDealtModifier,
                    onFireDuration: 0,
                    explosionRadius: wpn.explosionRadius || 40,
                    shooterId: p1.id,
                    weaponType: WeaponType.Grenade,
                    pelletCount: 1,
                    lifeTicks: 0,
                    maxLifeTicks: 180,
                    isGrenade: true,
                    isThrowable: true,
                    grenadeType: GrenadeType.Frag,
                    rotation: 0,
                    rotationSpeed: dir * 0.25,
                    color: gCfg.color,
                  });
                } else if (wType === WeaponType.Molotov) {
                  const gCfg = GRENADE_DATABASE[GrenadeType.Molotov];
                  sounds.playGunshot('grenade');
                  s.projectiles.push({
                    id: s.nextEntityId++,
                    x: launchX,
                    y: launchY,
                    vx: dir * 390 + inheritedInertia,
                    vy: -270,
                    damage: gCfg.damage * p1.damageDealtModifier,
                    onFireDuration: gCfg.burnDurationTicks || 240,
                    explosionRadius: gCfg.explosionRadius,
                    shooterId: p1.id,
                    weaponType: WeaponType.Molotov,
                    pelletCount: 1,
                    lifeTicks: 0,
                    maxLifeTicks: 70,
                    isGrenade: true,
                    isMolotov: true,
                    isThrowable: true,
                    grenadeType: GrenadeType.Molotov,
                    rotation: 0,
                    rotationSpeed: dir * 0.28,
                    color: gCfg.color,
                  });
                } else if (wType === WeaponType.C4) {
                  sounds.playGunshot('grenade');
                  s.projectiles.push({
                    id: s.nextEntityId++,
                    x: launchX,
                    y: launchY,
                    vx: dir * 350 + inheritedInertia,
                    vy: -240,
                    damage: (wpn.damage || 80) * p1.damageDealtModifier,
                    onFireDuration: 0,
                    explosionRadius: wpn.explosionRadius || 50,
                    shooterId: p1.id,
                    weaponType: WeaponType.C4,
                    pelletCount: 1,
                    lifeTicks: 0,
                    maxLifeTicks: 3600,
                    isGrenade: true,
                    isThrowable: true,
                    rotation: 0,
                    rotationSpeed: dir * 0.18,
                    color: '#ef4444',
                  });
                } else if (wType === WeaponType.Mine) {
                  sounds.playPickup();
                  s.projectiles.push({
                    id: s.nextEntityId++,
                    x: launchX,
                    y: launchY,
                    vx: dir * 280 + inheritedInertia,
                    vy: -180,
                    damage: (wpn.damage || 60) * p1.damageDealtModifier,
                    onFireDuration: 0,
                    explosionRadius: wpn.explosionRadius || 30,
                    shooterId: p1.id,
                    weaponType: WeaponType.Mine,
                    pelletCount: 1,
                    lifeTicks: 0,
                    maxLifeTicks: 1800,
                    isGrenade: true,
                    isThrowable: true,
                    rotation: 0,
                    rotationSpeed: dir * 0.12,
                    color: '#f59e0b',
                  });
                } else if (wType === WeaponType.Baseball) {
                  sounds.playPunch();
                  s.projectiles.push({
                    id: s.nextEntityId++,
                    x: launchX,
                    y: launchY,
                    vx: dir * 650 + inheritedInertia,
                    vy: -140,
                    damage: (wpn.damage || 2) * p1.damageDealtModifier,
                    onFireDuration: 0,
                    explosionRadius: 0,
                    shooterId: p1.id,
                    weaponType: WeaponType.Baseball,
                    pelletCount: 1,
                    lifeTicks: 0,
                    maxLifeTicks: 140,
                    isGrenade: true,
                    isThrowable: true,
                    stunTicks: wpn.stunTicks || 30,
                    bounceCount: 0,
                    maxBounces: 3,
                    rotation: 0,
                    rotationSpeed: dir * 0.45,
                    color: '#f8fafc',
                  });
                }

                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: `¡${wpn.name}! (${p1.ammo} rest.)`,
                  x: p1.x,
                  y: p1.y - 32,
                  color: wpn.color || '#38bdf8',
                  life: 30,
                });
              } else {
                // Lanzamiento desde inventario de granadas (Tecla ',' o 'L')
                const thrownType = consumeGrenade(s.p1Grenades);
                if (thrownType) {
                  sounds.playGunshot('grenade');
                  const gCfg = GRENADE_DATABASE[thrownType];
                  s.projectiles.push({
                    id: s.nextEntityId++,
                    x: launchX,
                    y: launchY,
                    vx: dir * 420 + inheritedInertia,
                    vy: -310,
                    damage: gCfg.damage * p1.damageDealtModifier,
                    onFireDuration: gCfg.burnDurationTicks || 0,
                    explosionRadius: gCfg.explosionRadius,
                    shooterId: p1.id,
                    weaponType: WeaponType.Grenade,
                    pelletCount: 1,
                    lifeTicks: 0,
                    maxLifeTicks: gCfg.fuseTicks || 85,
                    isGrenade: true,
                    isMolotov: thrownType === GrenadeType.Molotov,
                    isThrowable: true,
                    grenadeType: thrownType,
                    rotation: 0,
                    rotationSpeed: dir * 0.24,
                    color: gCfg.color,
                  });

                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: `¡${gCfg.shortName}! (${s.p1Grenades.ammo[thrownType]} rest.)`,
                    x: p1.x,
                    y: p1.y - 32,
                    color: gCfg.color,
                    life: 30,
                  });
                }
              }
            }

            p1.throwAnimTimer = (p1.throwAnimTimer || 0) + 1;
            // 4 ticks por fotograma (~66ms por frame para 5 frames en ~330ms)
            if (p1.throwAnimTimer >= 4) {
              p1.throwAnimTimer = 0;
              p1.throwAnimFrame = (p1.throwAnimFrame || 0) + 1;

              if (p1.throwAnimFrame >= 5) {
                // Fin de la animación One Shot
                p1.isThrowing = false;
                p1.throwAnimFrame = 0;
                p1.throwAnimTimer = 0;
                p1.throwHasReleased = false;
                s.p1Controller.isThrowing = false;

                if (isThrowableWeapon(p1.equippedWeapon) && p1.ammo <= 0) {
                  p1.equippedWeapon = WeaponType.Fists;
                  p1.characterState = 'desarmado';
                  p1.weaponState = 'desarmado';
                }

                if (p1.fsm === PlayerFSMState.MeleeAttack) {
                  p1.fsm = PlayerFSMState.Idle;
                }
              }
            }
          }
        } else if (s.p1Controller) {
          s.p1Controller.isThrowing = false;
        }

        // Sincronizar flag de arma pesada para reducción de velocidad y bloqueo de carrera
        if (s.p1Controller) {
          s.p1Controller.hasHeavyRifleEquipped = isRifleWeapon(p1.equippedWeapon);
        }

        // Cuenta regresiva de la ventana de combo: si pasa el tiempo sin presionar 'N', se reinicia a 0
        if (p1.comboWindowTicks > 0) {
          p1.comboWindowTicks--;
          if (p1.comboWindowTicks <= 0 && !p1.isMeleeComboAttacking) {
            p1.comboStep = 0;
            p1.meleeComboStep = 0;
          }
        }

        // Lógica de avance fotograma a fotograma y resolución de daño del combo
        if (p1.isMeleeComboAttacking) {
          const isGymratP1 = (playerFaction || BotFaction.Ninja) === BotFaction.Gymrat || p1.name.toUpperCase().includes('GYMRAT');
          const isSantaP1 = (playerFaction || BotFaction.Ninja) === BotFaction.Santa || p1.name.toUpperCase().includes('SANTA');
          const p1UnarmedSpec = resolveNinjaUnarmedAnimSpec({
            charPrefix: isGymratP1 ? 'gymrat_' : isSantaP1 ? 'santaclo_' : 'ninja_',
            faction: p1.faction ?? playerFaction,
            fighterName: p1.name,
            hasUnarmedSheetLoaded: !!(s.ninjaUnarmedAttackSheet && s.ninjaUnarmedAttackSheet.complete && s.ninjaUnarmedAttackSheet.naturalWidth > 0),
          });

          // Bloqueo de movimiento (con micro-dash shinobi en Ninja y paso de potencia Iron Brawler en Gymrat)
          const isNinjaTaijutsuP1 = !isGymratP1 && !isSantaP1;
          const isComboStepForward = (isNinjaTaijutsuP1 || isGymratP1) && (p1.meleeAnimFrame === 1 || p1.meleeAnimFrame === 2);
          if (isComboStepForward) {
            const dir = p1.facingRight ? 1 : -1;
            const dashSpeed = isGymratP1
              ? (p1.meleeComboStep === 2 ? 175 : p1.meleeComboStep === 1 ? 115 : 95)
              : (p1.meleeComboStep === 2 ? 185 : p1.meleeComboStep === 1 ? 125 : 95);
            p1.velocityX = dir * dashSpeed;
            s.p1Controller.vx = dir * dashSpeed;
          } else {
            p1.velocityX = 0;
            s.p1Controller.vx = 0;
          }
          s.p1Controller.state = ControllerState.Idle;
          p1.fsm = PlayerFSMState.MeleeAttack;

          if (USE_LEGACY_SINGLE_UNARMED && p1UnarmedSpec.isUniqueUnarmed) {
            p1.meleeAnimTimer++;
            const ticksPerFrame = getFrameDuration(p1UnarmedSpec.metaKey, p1.meleeAnimFrame, 3);
            if (p1.meleeAnimTimer >= ticksPerFrame) {
              p1.meleeAnimTimer = 0;
              p1.meleeAnimFrame++;

              const dashVx = computeNinjaUnarmedDashVelocity(p1.meleeAnimFrame, p1.facingRight);
              s.p1Controller.vx = dashVx;
              p1.velocityX = dashVx;

              const dir = p1.facingRight ? 1 : -1;
              if (p1.meleeAnimFrame === 1) {
                p1.meleeHasHit = false;
                addSparks(p1.x + dir * 28, p1.y - 6, '#fb923c', 6);
              } else if (p1.meleeAnimFrame === 2) {
                p1.meleeHasHit = false;
                addSparks(p1.x + dir * 36, p1.y - 10, '#fff7ed', 8);
                addSparks(p1.x + dir * 40, p1.y - 8, '#fb923c', 10);
              } else if (p1.meleeAnimFrame === 4) {
                addSparks(p1.x + dir * 10, p1.y + 30, '#fb923c', 6);
                addSparks(p1.x - dir * 8, p1.y + 30, '#94a3b8', 6);
              }

              if (p1.meleeAnimFrame >= p1UnarmedSpec.totalFrames) {
                if (p1.comboBuffered) {
                  p1.meleeAnimFrame = 0;
                  p1.meleeAnimTimer = 0;
                  p1.meleeHasHit = false;
                  p1.comboBuffered = false;
                  s.p1Controller.vx = 0;
                  p1.velocityX = 0;
                  sounds.playNinjaUnarmedRush();
                } else {
                  p1.isMeleeComboAttacking = false;
                  p1.meleeAnimFrame = 0;
                  p1.meleeComboStep = 0;
                  p1.comboStep = 0;
                  p1.comboBuffered = false;
                  p1.comboWindowTicks = 0;
                  p1.fsm = PlayerFSMState.Idle;
                  s.p1Controller.vx = 0;
                  p1.velocityX = 0;
                }
              }
            }

            if (!p1.meleeHasHit && (p1.meleeAnimFrame === 1 || p1.meleeAnimFrame === 2)) {
              p1.meleeHasHit = true;
              const p1FacingDir = p1.facingRight ? 1 : -1;
              const hitProfile = getNinjaUnarmedHitProfile(p1.meleeAnimFrame);
              resolveMeleeHits(s, p1, {
                reachX: hitProfile.reachX,
                reachY: hitProfile.reachY,
                baseDamage: hitProfile.baseDamage,
                kbX: hitProfile.kbX,
                kbY: hitProfile.kbY,
                stunTicks: hitProfile.stunTicks,
                hitStop: hitProfile.hitStop,
                screenShake: hitProfile.screenShake,
                causedKnockdown: hitProfile.causedKnockdown,
                guardBreak: hitProfile.guardBreak,
                floatingTextPrefix: hitProfile.prefix,
              });
              addSparks(p1.x + p1FacingDir * (hitProfile.reachX * 0.55), p1.y - 6, hitProfile.sparkColor, 12);
              if (p1.meleeAnimFrame === 2) {
                addSparks(p1.x + p1FacingDir * (hitProfile.reachX * 0.6), p1.y - 8, '#fb923c', 10);
              }

              s.crates.forEach((c) => {
                if (Math.hypot(p1.x + p1FacingDir * 28 - (c.x + c.w / 2), p1.y - (c.y + c.h / 2)) < 48) {
                  c.health -= p1.meleeAnimFrame === 2 ? 24 : 14;
                  c.vx = p1FacingDir * 290;
                  sounds.playHit();
                  addSparks(c.x + 16, c.y + 16, '#fb923c', 10);
                }
              });

              s.barrels.forEach((b) => {
                if (Math.hypot(p1.x + p1FacingDir * 28 - (b.x + b.w / 2), p1.y - (b.y + b.h / 2)) < 48) {
                  b.health -= p1.meleeAnimFrame === 2 ? 22 : 12;
                  b.vx = p1FacingDir * 330;
                  sounds.playHit();
                  addSparks(b.x + 12, b.y + 16, '#ef4444', 10);
                }
              });
            }
          } else {
            // Sistema unificado de avance 6x3 para Ninja (3 ticks/frame), Gymrat y Santaclo (4 ticks/frame)
            p1.meleeAnimTimer++;
            const totalMeleeFrames = 6;
            const exitMeleeFrame = 4;
            const maxComboSteps = 2;
            const ticksPerMeleeFrame = isGymratP1 || isSantaP1 ? 4 : 3;

            if (p1.meleeAnimTimer >= ticksPerMeleeFrame) {
                p1.meleeAnimTimer = 0;
                p1.meleeAnimFrame++;

                // Si el jugador pulsó 'N' antes de terminar y estamos en frames de salida
                if (p1.comboBuffered && p1.meleeAnimFrame >= exitMeleeFrame && p1.meleeComboStep < maxComboSteps) {
                  p1.meleeComboStep++;
                  p1.comboStep = p1.meleeComboStep;
                  p1.meleeAnimFrame = 0;
                  p1.meleeAnimTimer = 0;
                  p1.meleeHasHit = false;
                  p1.comboBuffered = false;
                  p1.comboWindowTicks = 34;
                  sounds.playMeleeSwing(p1.meleeComboStep);
                } else if (p1.meleeAnimFrame >= totalMeleeFrames) {
                  // Fin del último frame (One Shot completado)
                  if (p1.comboBuffered && p1.meleeComboStep < maxComboSteps) {
                    p1.meleeComboStep++;
                    p1.comboStep = p1.meleeComboStep;
                    p1.meleeAnimFrame = 0;
                    p1.meleeAnimTimer = 0;
                    p1.meleeHasHit = false;
                    p1.comboBuffered = false;
                    p1.comboWindowTicks = 34;
                    sounds.playMeleeSwing(p1.meleeComboStep);
                  } else {
                    // Al terminar el último frame, vuelve al estado normal (Idle)
                    p1.isMeleeComboAttacking = false;
                    p1.meleeAnimFrame = 0;
                    p1.fsm = PlayerFSMState.Idle;

                    if (p1.meleeComboStep >= maxComboSteps) {
                      p1.comboStep = 0;
                      p1.comboWindowTicks = 0;
                      p1.meleeComboStep = 0;
                    } else {
                      p1.comboStep = p1.meleeComboStep + 1;
                      p1.comboWindowTicks = isGymratP1 ? 44 : 28;
                    }
                  }
                }
              }

            // Detección de impacto en los fotogramas activos de golpe (Frames 2 y 3 de la fila actual para los 3 protagonistas 6x3)
            const isImpactActive = p1.meleeAnimFrame >= 2 && p1.meleeAnimFrame <= 3;

            if (!p1.meleeHasHit && isImpactActive) {
              p1.meleeHasHit = true;
              const p1FacingDir = p1.facingRight ? 1 : -1;
              const hitReach = isGymratP1
                ? (p1.meleeComboStep === 2 ? 72 : 62)
                : 62;

              for (const bInst of s.bots) {
                const bot = bInst.state;
                if (!bot.isAlive || bot.isGrabbed || isSameTeam(p1.id, bot.id)) continue;
                const isInvuln =
                  bot.id === 2 && isTwoPlayerLocal
                    ? s.p2Controller.isInvulnerable
                    : bot.fsm === PlayerFSMState.Roll;
                if (isInvuln) continue;

                const isBotInReach =
                  ((p1FacingDir > 0 && bot.x >= p1.x - 18 && bot.x <= p1.x + hitReach) ||
                   (p1FacingDir < 0 && bot.x <= p1.x + 18 && bot.x >= p1.x - hitReach)) &&
                  Math.abs(bot.y - p1.y) < 40;

                if (isBotInReach) {
                  const isBluntMelee = isOneHandBluntWeapon(p1.equippedWeapon);
                  const wpn = getWeapon(p1.equippedWeapon);
                  const baseWpnDmg = isBluntMelee ? (wpn.damage || 14) : 12;

                  if (p1.equippedWeapon === WeaponType.ShockBaton) {
                    sounds.playHit();
                    addSparks(bot.x, bot.y, '#06b6d4', 20);
                  } else if (p1.equippedWeapon === WeaponType.Whip) {
                    sounds.playSwordSwing();
                  } else {
                    sounds.playHit();
                  }

                  let damage = 12;
                  let shake = 5;
                  let kbX = p1FacingDir * 110;
                  let kbY: number | undefined = undefined;
                  let causedKnockdown = false;
                  let stunTicks = GameConstants.HitstunTicksLight;
                  let text = '¡PUÑETAZO!';
                  let textColor = '#38bdf8';

                  if (isGymratP1) {
                    // Estilo exclusivo IRON BRAWLER del Gymrat: Fuerza bruta y potencia en 3 golpes encadenables
                    if (p1.meleeComboStep === 0) {
                      // Golpe 1: Heavy Haymaker (empuje controlado para encadenar el 2º golpe)
                      damage = (isBluntMelee ? baseWpnDmg * 1.25 : 16) * p1.damageDealtModifier;
                      shake = 8;
                      kbX = p1FacingDir * 115;
                      stunTicks = GameConstants.HitstunTicksLight;
                      addSparks(bot.x, bot.y, '#f59e0b', 14);
                    } else if (p1.meleeComboStep === 1) {
                      // Golpe 2: Brutal Uppercut (levanta al rival cerca para rematar con el 3er golpe)
                      damage = (isBluntMelee ? baseWpnDmg * 1.6 : 22) * p1.damageDealtModifier;
                      shake = 11;
                      kbX = p1FacingDir * 130;
                      kbY = -245;
                      if (bot.id === 2 && gameMode === 'local1v1') {
                        s.p2Controller.vy = -245;
                      }
                      stunTicks = GameConstants.HitstunTicksLight;
                      addSparks(bot.x, bot.y - 6, '#f97316', 18);
                    } else {
                      // Golpe 3: Iron Brawler Smash Remate (patada frontal brutal que manda a volar + derribo)
                      damage = (isBluntMelee ? baseWpnDmg * 2.3 : 32) * p1.damageDealtModifier;
                      shake = 16;
                      kbX = p1FacingDir * 335;
                      kbY = -420;
                      if (bot.id === 2 && gameMode === 'local1v1') {
                        s.p2Controller.vy = -420;
                      }
                      causedKnockdown = true;
                      stunTicks = GameConstants.HitstunTicksStrong;
                      sounds.playHeavySmash();
                      addSparks(bot.x, bot.y - 12, '#ef4444', 24);
                      addSparks(bot.x, bot.y - 12, '#fde047', 14);
                    }
                  } else {
                    if (p1.meleeComboStep === 0) {
                      damage = (isBluntMelee ? baseWpnDmg : 12) * p1.damageDealtModifier;
                      shake = 5;
                      kbX = p1FacingDir * 110;
                      stunTicks = GameConstants.HitstunTicksLight;
                      text = isBluntMelee ? `¡${wpn.name.toUpperCase()}! -${Math.round(damage)}` : `¡PUÑETAZO! -${Math.round(damage)}`;
                      textColor = isBluntMelee ? (wpn.color || '#38bdf8') : (isSantaP1 ? '#ef4444' : '#38bdf8');
                      addSparks(bot.x, bot.y, textColor, 14);
                    } else if (p1.meleeComboStep === 1) {
                      damage = (isBluntMelee ? baseWpnDmg * 1.45 : 18) * p1.damageDealtModifier;
                      shake = 8;
                      kbX = p1FacingDir * 200;
                      stunTicks = GameConstants.HitstunTicksLight;
                      text = isBluntMelee ? `¡GOLPE ${wpn.name.toUpperCase()}! -${Math.round(damage)}` : `¡PATADA! -${Math.round(damage)}`;
                      textColor = isBluntMelee ? (wpn.color || '#f59e0b') : '#f59e0b';
                      addSparks(bot.x, bot.y, '#f59e0b', 18);
                      addSparks(bot.x, bot.y, '#ffffff', 12);
                    } else {
                      damage = (isBluntMelee ? baseWpnDmg * 2.2 : 28) * p1.damageDealtModifier;
                      shake = 14;
                      kbX = p1FacingDir * 240;
                      kbY = -390;
                      if (bot.id === 2 && gameMode === 'local1v1') {
                        s.p2Controller.vy = -390;
                      }
                      causedKnockdown = true;
                      stunTicks = GameConstants.HitstunTicksStrong;
                      text = isBluntMelee ? `¡REMATE ${wpn.name.toUpperCase()}! -${Math.round(damage)}` : `¡UPPERCUT! -${Math.round(damage)}`;
                      textColor = '#ef4444';
                      sounds.playHeavySmash();
                      addSparks(bot.x, bot.y - 12, '#ef4444', 26);
                      addSparks(bot.x, bot.y - 12, '#fde047', 20);
                      addSparks(bot.x, bot.y - 12, '#ffffff', 16);
                    }
                  }

                  const hitRes = CombatSystem.applyHit(bot, {
                    damage,
                    kbX,
                    kbY,
                    stunTicks,
                    causedKnockdown,
                    attacker: p1,
                    weaponType: p1.equippedWeapon || WeaponType.Fists,
                    screenShake: shake,
                  });
                  metricsRef.current.recordHit({
                    attackerId: p1.id,
                    victimId: bot.id,
                    damage: hitRes.finalDamage,
                    isProjectile: false,
                    isMelee: true,
                    causedKnockdown: hitRes.causedKnockdown,
                    causedDeath: hitRes.isDead,
                    weaponLabel: formatWeaponKillLabel(p1.equippedWeapon || WeaponType.Fists),
                  });
                  s.screenShake = hitRes.screenShake;
                  s.hitStopTicks = hitRes.hitStop;
                  if (gameMode === 'practice' && tutorialStepRef.current === 3) {
                    setTutorialStep(4);
                    tutorialInputProgressRef.current.hasMeleeHit = true;
                  }
                  if (gameMode === 'local1v1') {
                    s.p2Controller.setPosition(bot.x, bot.y);
                    s.p2Controller.vx = bot.velocityX;
                    s.p2Controller.vy = bot.velocityY;
                  }
                  addBloodParticles(bot.x, bot.y, p1FacingDir, hitRes.finalDamage);

                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text,
                    x: bot.x,
                    y: bot.y - 32,
                    color: textColor,
                    life: 35,
                  });
                }
              }

              // Daño e interacción con cajas destructibles
              s.crates.forEach((c) => {
                if (Math.hypot(p1.x + p1FacingDir * 26 - (c.x + c.w / 2), p1.y - (c.y + c.h / 2)) < 44) {
                  const cDmg = p1.meleeComboStep === 2 ? 30 : p1.meleeComboStep === 1 ? 20 : 12;
                  c.health -= cDmg;
                  c.vx = p1FacingDir * 280;
                  sounds.playHit();
                  addSparks(c.x + 16, c.y + 16, '#d97706', 10);
                }
              });

              // Daño en barriles explosivos
              s.barrels.forEach((b) => {
                if (Math.hypot(p1.x + p1FacingDir * 26 - (b.x + b.w / 2), p1.y - (b.y + b.h / 2)) < 44) {
                  const bDmg = p1.meleeComboStep === 2 ? 25 : p1.meleeComboStep === 1 ? 16 : 10;
                  b.health -= bDmg;
                  b.vx = p1FacingDir * 320;
                  sounds.playHit();
                  addSparks(b.x + 12, b.y + 16, '#ef4444', 10);
                }
              });
            }
          }
        }

        if (p1.isSliding) {
          p1.slideTicks--;
          if (p1.slideTicks <= 0) {
            p1.isSliding = false;
          }
        }

        // Firearm / Ranged Fire P1
        if (
          firePressed &&
          p1.attackCooldown <= 0 &&
          p1.equippedWeapon !== WeaponType.Fists &&
          p1.ammo > 0 &&
          p1.fsm !== PlayerFSMState.Roll
        ) {
          const wpn = getWeapon(p1.equippedWeapon);
          if (wpn.category === 'Firearm' && !isPistolWeapon(p1.equippedWeapon) && !isRifleWeapon(p1.equippedWeapon)) {
            p1.attackCooldown = wpn.cooldownTicks;
            p1.ammo--;
            PlayerFSM.tryTransition(p1, PlayerFSMState.RangedFire);

            const dir = p1.facingRight ? 1 : -1;
            const muzzleX = p1.x + dir * 28;
            const muzzleY = p1.y - 6;
            emitWeaponFire(p1, muzzleX, muzzleY, s.p1Controller);
          }
        }

        // Lanzamiento de bombas/granadas P1 está centralizado arriba en la sección 3 con animación 'throw_up' (One Shot de 5 frames, soltando en Frame 3)
      }

      // ─────────────────────────────────────────────────────────
      // 2. INPUT JUGADOR 2 (1v1 LOCAL) O IA DE COMBATE (vsBOT)
      // ─────────────────────────────────────────────────────────
      for (const inst of s.bots) {
        const bot = inst.state;
        if (bot.isAlive && s.roundActive) {
          if (inst.controller) {
            const controller = inst.controller || s.p2Controller;
            const scheme = controlSchemeRef.current;
            controller.setPlayerId((inst.id === 1 ? 1 : 2) as 1 | 2);
            const p2RawInput = controller.readInput(keys, s.keysJustPressed, true, scheme);
            const p2Combat = controller.readCombatInput(keys, s.keysJustPressed, true, scheme);

            const nextIdObj = {
              get current() {
                return s.nextEntityId;
              },
              set current(v: number) {
                s.nextEntityId = v;
              },
            };

            // Cambio de ranuras de armas P2 (7, 8, 9, 0)
            if (p2Combat.slot1Just) {
              switchFighterSlot(bot, 'melee', controller, inst.grenades, s.floatingTexts, nextIdObj);
            } else if (p2Combat.slot2Just) {
              switchFighterSlot(bot, 'handgun', controller, inst.grenades, s.floatingTexts, nextIdObj);
            } else if (p2Combat.slot3Just) {
              switchFighterSlot(bot, 'primary', controller, inst.grenades, s.floatingTexts, nextIdObj);
            } else if (p2Combat.slot4Just) {
              switchFighterSlot(bot, 'throwable', controller, inst.grenades, s.floatingTexts, nextIdObj);
            }

            const botParalyzed = (bot.paralysisTicks || 0) > 0;
          const moveDir = botParalyzed ? 0 : p2RawInput.moveDir;
          const leftKey = moveDir === -1;
          const rightKey = moveDir === 1;
          const runHeld = botParalyzed ? false : p2RawInput.run;
          const jumpJustPressed = botParalyzed ? false : p2RawInput.jump;
          const jumpHeld = botParalyzed ? false : p2RawInput.jumpHeld;
          const rollPressed = botParalyzed ? false : p2RawInput.roll;
          const dropThrough = botParalyzed ? false : !!p2RawInput.dropThrough;
          const p2Bindings = scheme === 'wasd_p1' ? CONTROLS.LOCAL_1V1_P2 : CONTROLS.LOCAL_1V1_P1;
          const crouchHeld = botParalyzed ? false : isAnyPressed(keys, p2Bindings.down);

          if (botParalyzed) {
            bot.velocityX = 0;
            s.p2Controller.vx = 0;
          }

          const isP2ComboLocked = !!bot.isSwordAttacking || !!bot.isMeleeComboAttacking || !!bot.isOneHandAttacking || !!bot.isTwoHandAttacking || !!bot.isThrowing;
          const isShootingPistol = !!bot.isPistolShooting;

          // Postura de apunte vs disparo por pulsación para Jugador 2
          const p2FireHeld = botParalyzed ? false : p2Combat.fire;
          const p2HasThrowableInHand = isThrowableWeapon(bot.equippedWeapon) && bot.ammo > 0;
          if (p2FireHeld && bot.isAlive && s.roundActive && !isP2ComboLocked && !p2HasThrowableInHand) {
            ensureSlotActiveForAction(bot, 'firearm', s.p2Controller);
          }
          const p2CanAim =
            !botParalyzed &&
            bot.isAlive &&
            s.roundActive &&
            bot.fsm !== PlayerFSMState.KnockedDown &&
            bot.fsm !== PlayerFSMState.GetUp &&
            bot.fsm !== PlayerFSMState.Hitstun &&
            bot.fsm !== PlayerFSMState.Roll &&
            !bot.isGrappling &&
            !bot.isThrowing &&
            !isP2ComboLocked &&
            bot.equippedWeapon !== WeaponType.Fists &&
            getWeapon(bot.equippedWeapon).category === 'Firearm';

          const p2IsFlamethrower = bot.equippedWeapon === WeaponType.Flamethrower;
          const p2IsBow = bot.equippedWeapon === WeaponType.Bow;
          const p2IsLazer = bot.equippedWeapon === WeaponType.Lazer;
          const p2IsBallisticAuto = isBallisticAutoFirearm(bot.equippedWeapon);
          let p2ReleaseFire = false;
          let p2FlameStreamPulse = false;
          let p2LaserPulse = false;
          let p2AutoFirePulse = false;

          if ((bot.autoFireCooldownTicks || 0) > 0) {
            bot.autoFireCooldownTicks = (bot.autoFireCooldownTicks || 0) - 1;
          }
          if ((bot.dryFireCooldownTicks || 0) > 0) {
            bot.dryFireCooldownTicks = (bot.dryFireCooldownTicks || 0) - 1;
          }
          bot.burstRemaining = 0;
          bot.burstTickTimer = 0;
          bot.burstCooldownTicks = 0;

          if (!p2CanAim || !p2FireHeld || !p2IsLazer || bot.ammo <= 0 || bot.laserOverheated) {
            if ((bot.laserHeatTicks || 0) > 0) {
              bot.laserHeatTicks = Math.max(0, (bot.laserHeatTicks || 0) - (bot.laserOverheated ? 1 : 2));
              if (bot.laserHeatTicks <= 0) {
                bot.laserOverheated = false;
              }
            }
          }

          if (bot.hasLockedAim && shouldReleaseLockedAim(bot)) {
            clearFighterLockedAim(bot);
          }

          if (p2CanAim && p2FireHeld) {
            bot.fireHoldTicks = (bot.fireHoldTicks || 0) + 1;
            if (bot.ammo > 0) {
              bot.dryFireLocked = false;
            }
            if (bot.fireHoldTicks === 1) {
              if (bot.hasLockedAim && isAimPersistableWeapon(bot.equippedWeapon)) {
                bot.aimFacingRight = bot.lockedAimFacingRight ?? bot.facingRight;
                bot.aimAngle = bot.lockedAimAngle ?? 0;
              } else {
                bot.aimFacingRight = bot.facingRight;
                bot.aimAngle = 0;
              }
            }
            if (p2IsFlamethrower && bot.ammo > 0) {
              bot.isAiming = true;
              bot.equipState = 'firing';
              if (bot.aimFacingRight === undefined) {
                bot.aimFacingRight = bot.facingRight;
              }
              if (isAnyPressed(keys, p2Bindings.left)) {
                bot.aimFacingRight = false;
              } else if (isAnyPressed(keys, p2Bindings.right)) {
                bot.aimFacingRight = true;
              }
              const aimStepP2 = 0.048 * (gameSettingsRef.current?.aimSensitivity ?? 1.0);
              const curAngleP2 = bot.aimAngle || 0;
              if (isAnyPressed(keys, p2Bindings.up)) {
                bot.aimAngle = Math.max(-1.48, curAngleP2 - aimStepP2);
              } else if (isAnyPressed(keys, p2Bindings.down)) {
                bot.aimAngle = Math.min(1.48, curAngleP2 + aimStepP2);
              }
              lockFighterAim(bot, bot.aimAngle || 0, bot.aimFacingRight ?? bot.facingRight);
              if (bot.fireHoldTicks === 1 || bot.fireHoldTicks % 4 === 0) {
                p2FlameStreamPulse = true;
              }
            } else if (p2IsLazer) {
              bot.isAiming = true;
              bot.equipState = bot.laserOverheated ? 'aiming' : 'firing';
              if (bot.aimFacingRight === undefined) {
                bot.aimFacingRight = bot.facingRight;
              }
              if (isAnyPressed(keys, p2Bindings.left)) {
                bot.aimFacingRight = false;
              } else if (isAnyPressed(keys, p2Bindings.right)) {
                bot.aimFacingRight = true;
              }
              const aimStepP2 = 0.048 * (gameSettingsRef.current?.aimSensitivity ?? 1.0);
              const curAngleP2 = bot.aimAngle || 0;
              if (isAnyPressed(keys, p2Bindings.up)) {
                bot.aimAngle = Math.max(-1.48, curAngleP2 - aimStepP2);
              } else if (isAnyPressed(keys, p2Bindings.down)) {
                bot.aimAngle = Math.min(1.48, curAngleP2 + aimStepP2);
              }
              lockFighterAim(bot, bot.aimAngle || 0, bot.aimFacingRight ?? bot.facingRight);
              if (!bot.laserOverheated && bot.ammo > 0) {
                bot.laserHeatTicks = (bot.laserHeatTicks || 0) + 1;
                if (bot.laserHeatTicks >= 180) {
                  bot.laserOverheated = true;
                  sounds.playDryFire();
                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: '¡LÁSER SOBRECALENTADO!',
                    x: bot.x,
                    y: bot.y - 36,
                    color: '#22d3ee',
                    life: 40,
                  });
                } else if (bot.fireHoldTicks === 1 || bot.fireHoldTicks % 2 === 0) {
                  p2LaserPulse = true;
                }
              } else if (!bot.dryFireLocked && (bot.dryFireCooldownTicks || 0) <= 0) {
                sounds.playDryFire();
                bot.dryFireLocked = true;
                bot.dryFireCooldownTicks = 18;
              }
            } else if (p2IsBow) {
              bot.isAiming = true;
              bot.equipState = 'aiming';
              if (bot.aimFacingRight === undefined) {
                bot.aimFacingRight = bot.facingRight;
              }
              if (isAnyPressed(keys, p2Bindings.left)) {
                bot.aimFacingRight = false;
              } else if (isAnyPressed(keys, p2Bindings.right)) {
                bot.aimFacingRight = true;
              }
              const aimStepP2 = 0.048 * (gameSettingsRef.current?.aimSensitivity ?? 1.0);
              const curAngleP2 = bot.aimAngle || 0;
              if (isAnyPressed(keys, p2Bindings.up)) {
                bot.aimAngle = Math.max(-1.48, curAngleP2 - aimStepP2);
              } else if (isAnyPressed(keys, p2Bindings.down)) {
                bot.aimAngle = Math.min(1.48, curAngleP2 + aimStepP2);
              }
              lockFighterAim(bot, bot.aimAngle || 0, bot.aimFacingRight ?? bot.facingRight);
              if (bot.ammo > 0) {
                bot.isChargingBow = true;
                bot.bowChargeTicks = Math.min(40, (bot.bowChargeTicks || 0) + 1);
                bot.bowChargeRatio = computeBowChargeMetrics(bot.bowChargeTicks).chargeRatio;
              }
            } else if (p2IsBallisticAuto) {
              // Fuego automático continuo real para Jugador 2 (corta al instante al soltar)
              bot.isAiming = true;
              bot.autoFireActive = true;
              if (bot.aimFacingRight === undefined) {
                bot.aimFacingRight = bot.hasLockedAim
                  ? (bot.lockedAimFacingRight ?? bot.facingRight)
                  : bot.facingRight;
              }
              if (isAnyPressed(keys, p2Bindings.left)) {
                bot.aimFacingRight = false;
              } else if (isAnyPressed(keys, p2Bindings.right)) {
                bot.aimFacingRight = true;
              }
              const aimStepP2 = 0.048 * (gameSettingsRef.current?.aimSensitivity ?? 1.0);
              const curAngleP2 = bot.aimAngle || 0;
              if (isAnyPressed(keys, p2Bindings.up)) {
                bot.aimAngle = Math.max(-1.48, curAngleP2 - aimStepP2);
              } else if (isAnyPressed(keys, p2Bindings.down)) {
                bot.aimAngle = Math.min(1.48, curAngleP2 + aimStepP2);
              }
              lockFighterAim(bot, bot.aimAngle || 0, bot.aimFacingRight ?? bot.facingRight);
              if (bot.ammo > 0) {
                bot.equipState = 'firing';
                if ((bot.autoFireCooldownTicks || 0) <= 0) {
                  p2AutoFirePulse = true;
                }
              } else if (!bot.dryFireLocked && (bot.dryFireCooldownTicks || 0) <= 0) {
                sounds.playDryFire();
                bot.dryFireLocked = true;
                bot.dryFireCooldownTicks = 18;
              }
            } else if (bot.fireHoldTicks >= 8) {
              if (!bot.isAiming) {
                bot.isAiming = true;
                bot.equipState = 'aiming';
                if (bot.hasLockedAim && isAimPersistableWeapon(bot.equippedWeapon)) {
                  bot.aimFacingRight = bot.lockedAimFacingRight ?? bot.facingRight;
                  bot.aimAngle = bot.lockedAimAngle ?? 0;
                } else {
                  bot.aimFacingRight = bot.facingRight;
                  bot.aimAngle = 0;
                }
              } else if (!bot.isPistolShooting && !bot.isRifleShooting) {
                bot.equipState = 'aiming';
              }

              if (isAnyPressed(keys, p2Bindings.left)) {
                bot.aimFacingRight = false;
              } else if (isAnyPressed(keys, p2Bindings.right)) {
                bot.aimFacingRight = true;
              }

              const aimStepP2 = 0.048 * (gameSettingsRef.current?.aimSensitivity ?? 1.0);
              const curAngleP2 = bot.aimAngle || 0;
              if (isAnyPressed(keys, p2Bindings.up)) {
                bot.aimAngle = Math.max(-1.48, curAngleP2 - aimStepP2);
              } else if (isAnyPressed(keys, p2Bindings.down)) {
                bot.aimAngle = Math.min(1.48, curAngleP2 + aimStepP2);
              }
              lockFighterAim(bot, bot.aimAngle || 0, bot.aimFacingRight ?? bot.facingRight);
            }
          } else {
            bot.autoFireActive = false;
            if (!p2FireHeld) {
              bot.dryFireLocked = false;
            }
            if (
              p2CanAim &&
              !p2FireHeld &&
              (bot.fireHoldTicks || 0) > 0 &&
              !p2IsBallisticAuto &&
              !(p2IsFlamethrower && (bot.fireHoldTicks || 0) >= 6) &&
              !(p2IsLazer && (bot.fireHoldTicks || 0) >= 2)
            ) {
              p2ReleaseFire = true;
            } else if (!p2CanAim) {
              bot.isChargingBow = false;
              bot.bowChargeTicks = 0;
              bot.bowChargeRatio = 0;
            }
            bot.fireHoldTicks = 0;
            bot.isAiming = false;
            if (bot.hasLockedAim && shouldReleaseLockedAim(bot)) {
              clearFighterLockedAim(bot);
            }
            if (!p2ReleaseFire && !bot.isPistolShooting && !bot.isRifleShooting) {
              if (bot.hasLockedAim && isAimPersistableWeapon(bot.equippedWeapon) && !shouldReleaseLockedAim(bot)) {
                bot.aimAngle = bot.lockedAimAngle ?? 0;
                bot.aimFacingRight = bot.lockedAimFacingRight ?? bot.facingRight;
                bot.equipState = 'aiming';
              } else {
                clearFighterLockedAim(bot);
                if ((bot.weaponGuardTicks || 0) > 0) {
                  bot.weaponGuardTicks = (bot.weaponGuardTicks || 0) - 1;
                } else if (!isP2ComboLocked) {
                  bot.equipState = 'holstered';
                }
              }
            }
          }

          const p2Input: PlayerInput = {
            moveDir: (botParalyzed || isP2ComboLocked || bot.isAiming) ? 0 : moveDir,
            run: (botParalyzed || isP2ComboLocked || isShootingPistol || bot.isAiming) ? false : runHeld,
            jump: (botParalyzed || isP2ComboLocked || bot.isAiming) ? false : jumpJustPressed,
            jumpHeld: (botParalyzed || isP2ComboLocked || bot.isAiming) ? false : jumpHeld,
            roll: (botParalyzed || isP2ComboLocked || bot.isAiming) ? false : rollPressed,
            dropThrough: (botParalyzed || isP2ComboLocked || bot.isAiming) ? false : dropThrough,
          };

          // Recuperación activa de derribo para P2 (1v1 / Coop) mediante teclas de movimiento (Flechas, salto, rodada, combate)
          if (bot.fsm === PlayerFSMState.KnockedDown || bot.fsm === PlayerFSMState.GetUp) {
            const hasDirInput = moveDir !== 0;
            const hasVerticalInput = jumpJustPressed || rollPressed || crouchHeld;
            const anyP2Input =
              hasDirInput ||
              hasVerticalInput ||
              isAnyPressed(keys, p2Bindings.melee) ||
              isAnyPressed(keys, p2Bindings.fire) ||
              isAnyPressed(keys, p2Bindings.grenade);

            if (anyP2Input && bot.stateTicks >= 4) {
              if (rollPressed || (crouchHeld && hasDirInput)) {
                if (hasDirInput) bot.facingRight = moveDir > 0;
                PlayerFSM.tryTransition(bot, PlayerFSMState.Roll);
                s.p2Controller.setPosition(bot.x, bot.y);
                s.p2Controller.isOnFloor = bot.onGround;
                s.p2Controller.triggerRoll(bot.facingRight ? 1 : -1);
                bot.rollTicks = GameConstants.RollDurationTicks;
                bot.invulnerabilityTicks = 20;
                sounds.playRoll();
                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: '¡RODADA DE RECUPERACIÓN!',
                  x: bot.x,
                  y: bot.y - 28,
                  color: '#f43f5e',
                  life: 25,
                });
              } else if (jumpJustPressed) {
                PlayerFSM.tryTransition(bot, PlayerFSMState.Jump);
                s.p2Controller.setPosition(bot.x, bot.y);
                s.p2Controller.isOnFloor = false;
                s.p2Controller.vy = -GameConstants.JumpVelocity;
                bot.velocityY = -GameConstants.JumpVelocity;
                bot.invulnerabilityTicks = 16;
                sounds.playJump();
                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: '¡SALTO DE RECUPERACIÓN!',
                  x: bot.x,
                  y: bot.y - 28,
                  color: '#fb7185',
                  life: 25,
                });
              } else {
                if (hasDirInput) {
                  bot.facingRight = moveDir > 0;
                  s.p2Controller.facingRight = bot.facingRight;
                }
                PlayerFSM.tryTransition(bot, PlayerFSMState.Idle);
                s.p2Controller.setPosition(bot.x, bot.y);
                s.p2Controller.isOnFloor = bot.onGround;
                s.p2Controller.state = ControllerState.Idle;
                bot.invulnerabilityTicks = 18;
                addSparks(bot.x, bot.y + 12, '#f43f5e', 8);
                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: '¡DE PIE!',
                  x: bot.x,
                  y: bot.y - 28,
                  color: '#e2e8f0',
                  life: 25,
                });
              }
            }
          }

          if (
            bot.fsm === PlayerFSMState.KnockedDown ||
            bot.fsm === PlayerFSMState.GetUp ||
            bot.fsm === PlayerFSMState.Hitstun ||
            bot.fsm === PlayerFSMState.Dead
          ) {
            if (s.p2Controller.isActivelyRolling || s.p2Controller.state === ControllerState.Roll) {
              s.p2Controller.cancelRoll(true);
            }
          } else {
            const prevRoll = s.p2Controller.isActivelyRolling;
            const prevJump = s.p2Controller.state === ControllerState.Jump;
            const prevP2CtrlX = s.p2Controller.x;

            s.p2Controller.update(1 / 60, p2Input, s.platforms);
            if (gameMode === 'coop' && (s.coopWavesCleared || 0) > 0) {
              const dxP2 = s.p2Controller.x - prevP2CtrlX;
              if (Math.abs(dxP2) > 0.01) {
                const coopSpeedBonus = Math.min(0.15, (s.coopWavesCleared || 0) * 0.03);
                s.p2Controller.x = Math.max(
                  24,
                  Math.min(ARENA_WIDTH - 24, s.p2Controller.x + dxP2 * coopSpeedBonus)
                );
              }
            }

            const isP2NinjaIdentityNow = isNinjaFighterIdentity(
              (s.botFaction === BotFaction.Santa || bot.name.toUpperCase().includes('SANTA'))
                ? 'santaclo_'
                : (s.botFaction === BotFaction.Gymrat || bot.name.toUpperCase().includes('GYMRAT'))
                ? 'gymrat_'
                : 'ninja_',
              bot.faction ?? s.botFaction,
              bot.name
            );

            const isP2NinjaOneHandStep =
              bot.isOneHandAttacking &&
              ((bot.equippedWeapon === WeaponType.Machete &&
                (bot.oneHandAnimFrame || 0) === 1 &&
                !!(s.ninjaMacheteAttackSheet && s.ninjaMacheteAttackSheet.complete && s.ninjaMacheteAttackSheet.naturalWidth > 0)) ||
                (bot.equippedWeapon === WeaponType.Knife &&
                  (bot.oneHandAnimFrame || 0) === 1 &&
                  !!(s.ninjaKnifeAttackSheet && s.ninjaKnifeAttackSheet.complete && s.ninjaKnifeAttackSheet.naturalWidth > 0)) ||
                (bot.equippedWeapon === WeaponType.Baton &&
                  ((bot.oneHandAnimFrame || 0) === 1 || (bot.oneHandAnimFrame || 0) === 2) &&
                  !!(s.ninjaBatonAttackSheet && s.ninjaBatonAttackSheet.complete && s.ninjaBatonAttackSheet.naturalWidth > 0)) ||
                (bot.equippedWeapon === WeaponType.ShockBaton &&
                  (bot.oneHandAnimFrame || 0) === 1 &&
                  !!(s.ninjaShockBatonAttackSheet && s.ninjaShockBatonAttackSheet.complete && s.ninjaShockBatonAttackSheet.naturalWidth > 0)) ||
                (bot.equippedWeapon === WeaponType.Whip &&
                  (bot.oneHandAnimFrame || 0) === 1 &&
                  !!(s.ninjaWhipAttackSheet && s.ninjaWhipAttackSheet.complete && s.ninjaWhipAttackSheet.naturalWidth > 0)) ||
                (bot.equippedWeapon === WeaponType.CueStick &&
                  (bot.oneHandAnimFrame || 0) === 1 &&
                  !!(s.ninjaCueStickAttackSheet && s.ninjaCueStickAttackSheet.complete && s.ninjaCueStickAttackSheet.naturalWidth > 0))) &&
              isP2NinjaIdentityNow;

            const isP2NinjaUnarmedStep =
              bot.isMeleeComboAttacking &&
              isP2NinjaIdentityNow &&
              (bot.meleeAnimFrame >= 1 && bot.meleeAnimFrame <= 3) &&
              !!(s.ninjaUnarmedAttackSheet && s.ninjaUnarmedAttackSheet.complete && s.ninjaUnarmedAttackSheet.naturalWidth > 0);

            const p2ActiveTwoHandWeapon = bot.twoHandAttackWeapon || bot.equippedWeapon;
            const isP2NinjaTwoHandStep =
              bot.isTwoHandAttacking &&
              isP2NinjaIdentityNow &&
              ((p2ActiveTwoHandWeapon === WeaponType.Axe &&
                (bot.twoHandAnimFrame || 0) === 1 &&
                !!(s.ninjaAxeAttackSheet && s.ninjaAxeAttackSheet.complete && s.ninjaAxeAttackSheet.naturalWidth > 0)) ||
                (p2ActiveTwoHandWeapon === WeaponType.Bat &&
                  (bot.twoHandAnimFrame || 0) === 1 &&
                  !!(s.ninjaBatAttackSheet && s.ninjaBatAttackSheet.complete && s.ninjaBatAttackSheet.naturalWidth > 0)) ||
                (p2ActiveTwoHandWeapon === WeaponType.LeadPipe &&
                  (bot.twoHandAnimFrame || 0) === 1 &&
                  !!(s.ninjaLeadPipeAttackSheet && s.ninjaLeadPipeAttackSheet.complete && s.ninjaLeadPipeAttackSheet.naturalWidth > 0)) ||
                (p2ActiveTwoHandWeapon === WeaponType.Hammer &&
                  (bot.twoHandAnimFrame || 0) === 1 &&
                  !!(s.ninjaHammerAttackSheet && s.ninjaHammerAttackSheet.complete && s.ninjaHammerAttackSheet.naturalWidth > 0)) ||
                (p2ActiveTwoHandWeapon === WeaponType.Chainsaw &&
                  (bot.twoHandAnimFrame || 0) === 1 &&
                  (bot.twoHandAnimTimer || 0) <= 5 &&
                  !!(s.ninjaChainsawAttackSheet && s.ninjaChainsawAttackSheet.complete && s.ninjaChainsawAttackSheet.naturalWidth > 0)) ||
                (p2ActiveTwoHandWeapon === WeaponType.Chain &&
                  (bot.twoHandAnimFrame || 0) === 1 &&
                  !!(s.ninjaChainAttackSheet && s.ninjaChainAttackSheet.complete && s.ninjaChainAttackSheet.naturalWidth > 0)) ||
                (p2ActiveTwoHandWeapon === WeaponType.Flagpole &&
                  (bot.twoHandAnimFrame || 0) === 1 &&
                  !!(s.ninjaFlagpoleAttackSheet && s.ninjaFlagpoleAttackSheet.complete && s.ninjaFlagpoleAttackSheet.naturalWidth > 0)) ||
                (p2ActiveTwoHandWeapon === WeaponType.Chair &&
                  (bot.twoHandAnimFrame || 0) === 1 &&
                  !!(s.ninjaChairAttackSheet && s.ninjaChairAttackSheet.complete && s.ninjaChairAttackSheet.naturalWidth > 0)) ||
                (p2ActiveTwoHandWeapon === WeaponType.Pipe &&
                  (bot.twoHandAnimFrame || 0) === 1 &&
                  !!(s.ninjaPipeAttackSheet && s.ninjaPipeAttackSheet.complete && s.ninjaPipeAttackSheet.naturalWidth > 0)) ||
                (p2ActiveTwoHandWeapon === WeaponType.Bottle &&
                  (bot.twoHandAnimFrame || 0) === 1 &&
                  !!(s.ninjaBottleAttackSheet && s.ninjaBottleAttackSheet.complete && s.ninjaBottleAttackSheet.naturalWidth > 0)) ||
                (p2ActiveTwoHandWeapon === WeaponType.Teapot &&
                  (bot.twoHandAnimFrame || 0) === 1 &&
                  !!(s.ninjaTeapotAttackSheet && s.ninjaTeapotAttackSheet.complete && s.ninjaTeapotAttackSheet.naturalWidth > 0)) ||
                (p2ActiveTwoHandWeapon === WeaponType.Pillow &&
                  (bot.twoHandAnimFrame || 0) === 1 &&
                  !!(s.ninjaPillowAttackSheet && s.ninjaPillowAttackSheet.complete && s.ninjaPillowAttackSheet.naturalWidth > 0)));

            if (bot.isMeleeComboAttacking || bot.isOneHandAttacking || bot.isTwoHandAttacking || bot.isSwordAttacking || bot.isThrowing) {
              if (!isP2NinjaOneHandStep && !isP2NinjaUnarmedStep && !isP2NinjaTwoHandStep) {
                s.p2Controller.vx = 0;
                bot.velocityX = 0;
              }
              s.p2Controller.state = ControllerState.Idle;
              bot.fsm = PlayerFSMState.MeleeAttack;
            }

            bot.x = s.p2Controller.x;
            bot.y = s.p2Controller.y;
            bot.velocityX =
              isP2NinjaOneHandStep || isP2NinjaUnarmedStep || isP2NinjaTwoHandStep
                ? s.p2Controller.vx
                : (bot.isMeleeComboAttacking || bot.isOneHandAttacking || bot.isTwoHandAttacking || bot.isSwordAttacking || bot.isThrowing)
                ? 0
                : s.p2Controller.vx;
            bot.velocityY = s.p2Controller.vy;
            bot.facingRight = s.p2Controller.facingRight;
            bot.onGround = s.p2Controller.isOnFloor;

          const isGymratP2 = bot.faction === BotFaction.Gymrat || (botFaction || BotFaction.Ninja) === BotFaction.Gymrat || bot.name.toUpperCase().includes('GYMRAT');
            if (isGymratP2) {
              if (!bot.gymratPrevOnGround && bot.onGround) {
                bot.gymratLandingTicks = 6;
              }
              bot.gymratPrevOnGround = bot.onGround;

              if (bot.gymratLandingTicks && bot.gymratLandingTicks > 0) {
                if (Math.abs(bot.velocityX) > 20 || p2Input.moveDir !== 0) {
                  bot.gymratLandingTicks = 0;
                } else {
                  bot.gymratLandingTicks--;
                }
              }
            }

            const isSantaP2 = bot.faction === BotFaction.Santa || (botFaction || BotFaction.Ninja) === BotFaction.Santa || bot.name.toUpperCase().includes('SANTA');
            if (isSantaP2) {
              if (!bot.santaPrevOnGround && bot.onGround) {
                bot.santaLandingTicks = 6;
              }
              bot.santaPrevOnGround = bot.onGround;

              if (bot.santaLandingTicks && bot.santaLandingTicks > 0) {
                if (Math.abs(bot.velocityX) > 20 || p2Input.moveDir !== 0) {
                  bot.santaLandingTicks = 0;
                } else {
                  bot.santaLandingTicks--;
                }
              }
            }

            if (s.p2Controller.state === ControllerState.Roll) {
              if (!prevRoll) {
                sounds.playRoll();
                bot.rollTicks = GameConstants.RollDurationTicks;
              }
              bot.fsm = PlayerFSMState.Roll;
              if (s.p2Controller.isInvulnerable || (isSantaP2 && s.p2Controller.rollProgress >= 0.25 && s.p2Controller.rollProgress <= 0.75)) {
                bot.invulnerabilityTicks = Math.max(bot.invulnerabilityTicks, 2);
              }
              if (Math.random() < 0.65) {
                const dustDir = bot.facingRight ? -1 : 1;
                s.particles.push({
                  x: bot.x + dustDir * 10,
                  y: bot.y + 16,
                  vx: dustDir * (25 + Math.random() * 45),
                  vy: -8 - Math.random() * 15,
                  life: 14,
                  maxLife: 20,
                  color: '#cbd5e1',
                  size: 3,
                });
              }
            } else if (s.p2Controller.state === ControllerState.Jump) {
              if (!prevJump) sounds.playJump();
              bot.fsm = PlayerFSMState.Jump;
            } else if (s.p2Controller.state === ControllerState.Fall) {
              bot.fsm = PlayerFSMState.Fall;
            } else if (s.p2Controller.state === ControllerState.Run || s.p2Controller.state === ControllerState.Walk) {
              if (bot.fsm !== PlayerFSMState.MeleeAttack && bot.fsm !== PlayerFSMState.RangedFire) {
                bot.fsm = PlayerFSMState.Run;
              }
            } else {
              if (bot.fsm !== PlayerFSMState.MeleeAttack && bot.fsm !== PlayerFSMState.RangedFire) {
                bot.fsm = crouchHeld ? PlayerFSMState.Crouch : PlayerFSMState.Idle;
              }
            }
          }

          const isTwoHand = isTwoHandWeapon(bot.equippedWeapon);
          const isOneHand = isOneHandWeapon(bot.equippedWeapon);
          const isRifle = isRifleWeapon(bot.equippedWeapon);
          const isPistol = isPistolWeapon(bot.equippedWeapon);
          const isThrowable = isThrowableWeapon(bot.equippedWeapon);
          const isFirearm = isRifle || isPistol;

          if (s.p2Controller) {
            s.p2Controller.hasHeavyRifleEquipped = isRifle;
          }

          const meleeJustPressed = botParalyzed ? false : p2Combat.meleeJust;
          const fireJustPressed = botParalyzed ? false : p2Combat.fireJust;
          const firePressed = botParalyzed ? false : p2Combat.fire;
          const throwJustPressed = botParalyzed ? false : p2Combat.throwJust;
          const p2FacingDir = bot.facingRight ? 1 : -1;

          // ── COMBATE JUGADOR 2 (1v1 LOCAL Y COOP) ──
          if (bot.isGrappling && bot.grabbedTargetId !== null) {
            const grabbedTarget = bot.grabbedTargetId === p1.id
              ? p1
              : s.bots.find((b) => b.id === bot.grabbedTargetId)?.state || null;

            if (grabbedTarget && grabbedTarget.isAlive) {
              bot.grappleTicks++;
              grabbedTarget.x = bot.x + p2FacingDir * 24;
              grabbedTarget.y = bot.y;
              grabbedTarget.velocityX = 0;
              grabbedTarget.velocityY = 0;
              grabbedTarget.isGrabbed = true;
              if (grabbedTarget.id === p1.id) {
                s.p1Controller.setPosition(p1.x, p1.y);
                s.p1Controller.vx = 0;
                s.p1Controller.vy = 0;
              }

              if (meleeJustPressed) {
                sounds.playThrow();
                const throwDirX = leftKey ? -1 : (rightKey ? 1 : p2FacingDir);
                const throwUp = jumpHeld || !crouchHeld;
                const throwHit = CombatSystem.resolveThrow(bot, grabbedTarget, throwDirX, throwUp);

                bot.isGrappling = false;
                bot.grabbedTargetId = null;
                grabbedTarget.isGrabbed = false;
                bot.attackCooldown = 26;
                s.screenShake = 10;
                addSparks(grabbedTarget.x, grabbedTarget.y, '#ef4444', 18);

                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: `¡LANZAMIENTO J2! -${Math.round(throwHit.damageDealt)}`,
                  x: grabbedTarget.x,
                  y: grabbedTarget.y - 35,
                  color: '#ef4444',
                  life: 38,
                });

                s.crates.forEach((c) => {
                  if (Math.hypot(grabbedTarget.x - (c.x + c.w / 2), grabbedTarget.y - (c.y + c.h / 2)) < 52) {
                    c.health -= 20;
                    c.vx = throwDirX * 360;
                    sounds.playCrateBreak();
                  }
                });
                s.barrels.forEach((b) => {
                  if (Math.hypot(grabbedTarget.x - (b.x + b.w / 2), grabbedTarget.y - (b.y + b.h / 2)) < 52) {
                    b.health -= 15;
                    b.vx = throwDirX * 420;
                    sounds.playHit();
                  }
                });
              } else if (bot.grappleTicks > 50) {
                bot.isGrappling = false;
                bot.grabbedTargetId = null;
                grabbedTarget.isGrabbed = false;
                bot.attackCooldown = 15;
              }
            } else {
              bot.isGrappling = false;
              bot.grabbedTargetId = null;
            }
          } else if (
            meleeJustPressed &&
            bot.attackCooldown <= 0 &&
            bot.onGround &&
            (crouchHeld || (bot.facingRight ? rightKey : leftKey)) &&
            (() => {
              if (gameMode === 'local1v1') {
                return (
                  Math.hypot(p1.x - bot.x, p1.y - bot.y) < 38 &&
                  Math.abs(p1.y - bot.y) < 26 &&
                  p1.isAlive &&
                  !p1.isGrabbed &&
                  !s.p1Controller.isInvulnerable
                );
              } else if (isCoopAlliesMode) {
                return s.bots.some(
                  (b) =>
                    b.id >= 3 &&
                    b.state.isAlive &&
                    !b.state.isGrabbed &&
                    Math.hypot(b.state.x - bot.x, b.state.y - bot.y) < 38 &&
                    Math.abs(b.state.y - bot.y) < 26
                );
              }
              return false;
            })()
          ) {
            const targetToGrab = gameMode === 'local1v1'
              ? p1
              : s.bots.find(
                  (b) =>
                    b.id >= 3 &&
                    b.state.isAlive &&
                    !b.state.isGrabbed &&
                    Math.hypot(b.state.x - bot.x, b.state.y - bot.y) < 38 &&
                    Math.abs(b.state.y - bot.y) < 26
                )?.state;

            if (targetToGrab) {
              bot.isGrappling = true;
              bot.grabbedTargetId = targetToGrab.id;
              bot.grappleTicks = 0;
              targetToGrab.isGrabbed = true;
              sounds.playGrapple();
              s.floatingTexts.push({
                id: s.nextEntityId++,
                text: '¡AGARRE J2!',
                x: bot.x,
                y: bot.y - 30,
                color: '#f87171',
                life: 30,
              });
            }
          } else if (
            meleeJustPressed &&
            bot.attackCooldown <= 0 &&
            (crouchHeld || s.p2Controller.state === ControllerState.Roll || Math.abs(bot.velocityX) > 130) &&
            bot.onGround
          ) {
            const isBladeJ2 = isBladeWeapon(bot.equippedWeapon);
            if (s.p2Controller.isActivelyRolling || s.p2Controller.state === ControllerState.Roll) {
              s.p2Controller.cancelRoll(true);
              bot.y = s.p2Controller.y;
              bot.rollTicks = 0;
            }
            bot.isSliding = true;
            bot.slideTicks = 18;
            bot.attackCooldown = isBladeJ2 ? 24 : 28;
            bot.velocityX = p2FacingDir * (isBladeJ2 ? 460 : 430);
            s.p2Controller.vx = bot.velocityX;
            if (isBladeJ2) {
              sounds.playSwordSwing();
              sounds.playSlide();
            } else {
              sounds.playSlide();
            }
            PlayerFSM.tryTransition(bot, PlayerFSMState.CrouchSlide);
            addSparks(bot.x, bot.y + 16, isBladeJ2 ? '#e0f2fe' : '#94a3b8', 14);

            const p2SlideVictims = isCoopAlliesMode
              ? s.bots.filter((b) => b.id >= 3 && b.state.isAlive).map((b) => b.state)
              : [p1];

            for (const victim of p2SlideVictims) {
              if (isBladeJ2) {
                const slideHit = CombatSystem.resolveBladeDashSlash(bot, victim);
                if (slideHit.didHit) {
                  sounds.playBladeHit();
                  s.screenShake = 9;
                  addSparks(victim.x, victim.y + 12, '#ef4444', 18);
                  addSparks(victim.x, victim.y + 12, '#ffffff', 12);
                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: `¡TAJO RASANTE J2! -${Math.round(slideHit.damageDealt)}`,
                    x: victim.x,
                    y: victim.y - 25,
                    color: '#ef4444',
                    life: 35,
                  });
                  if (victim.id === p1.id) {
                    s.p1Controller.setPosition(p1.x, p1.y);
                    s.p1Controller.vx = p1.velocityX;
                    s.p1Controller.vy = p1.velocityY;
                  }
                }
              } else {
                const slideHit = CombatSystem.resolveSlideTackle(bot, victim);
                if (slideHit.didHit) {
                  sounds.playHit();
                  s.screenShake = 8;
                  addSparks(victim.x, victim.y + 12, '#ef4444', 16);
                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: `¡BARRIDA J2! -${Math.round(slideHit.damageDealt)}`,
                    x: victim.x,
                    y: victim.y - 25,
                    color: '#ef4444',
                    life: 35,
                  });
                  if (victim.id === p1.id) {
                    s.p1Controller.setPosition(p1.x, p1.y);
                    s.p1Controller.vx = p1.velocityX;
                    s.p1Controller.vy = p1.velocityY;
                  }
                }
              }
            }

            s.crates.forEach((c) => {
              if (Math.hypot(bot.x - (c.x + c.w / 2), bot.y - (c.y + c.h / 2)) < 50) {
                c.health -= isBladeJ2 ? 25 : 15;
                c.vx = p2FacingDir * 320;
                sounds.playHit();
                addSparks(c.x + 16, c.y + 16, '#d97706', 10);
              }
            });
            s.barrels.forEach((b) => {
              if (Math.hypot(bot.x - (b.x + b.w / 2), bot.y - (b.y + b.h / 2)) < 50) {
                b.health -= 15;
                b.vx = p2FacingDir * 380;
                sounds.playHit();
                addSparks(b.x + 12, b.y + 16, '#ef4444', 10);
              }
            });
          } else if (
            meleeJustPressed &&
            bot.isAlive &&
            s.roundActive &&
            bot.fsm !== PlayerFSMState.KnockedDown &&
            bot.fsm !== PlayerFSMState.GetUp &&
            bot.fsm !== PlayerFSMState.Hitstun &&
            bot.fsm !== PlayerFSMState.Roll &&
            !bot.isGrappling &&
            !bot.isThrowing
          ) {
            ensureSlotActiveForAction(bot, 'melee', s.p2Controller);
            // ── FASE 4: SISTEMA DE AGARRE DE ARMAS (P2) ──
            const hasP2NinjaAxeSheet = !!(s.ninjaAxeAttackSheet && s.ninjaAxeAttackSheet.complete && s.ninjaAxeAttackSheet.naturalWidth > 0);
            const hasP2NinjaBatSheet = !!(s.ninjaBatAttackSheet && s.ninjaBatAttackSheet.complete && s.ninjaBatAttackSheet.naturalWidth > 0);
            const hasP2NinjaLeadPipeSheet = !!(s.ninjaLeadPipeAttackSheet && s.ninjaLeadPipeAttackSheet.complete && s.ninjaLeadPipeAttackSheet.naturalWidth > 0);
            const hasP2NinjaHammerSheet = !!(s.ninjaHammerAttackSheet && s.ninjaHammerAttackSheet.complete && s.ninjaHammerAttackSheet.naturalWidth > 0);
            const hasP2NinjaChainsawSheet = !!(s.ninjaChainsawAttackSheet && s.ninjaChainsawAttackSheet.complete && s.ninjaChainsawAttackSheet.naturalWidth > 0);
            const hasP2NinjaChainSheet = !!(s.ninjaChainAttackSheet && s.ninjaChainAttackSheet.complete && s.ninjaChainAttackSheet.naturalWidth > 0);
            const hasP2NinjaFlagpoleSheet = !!(s.ninjaFlagpoleAttackSheet && s.ninjaFlagpoleAttackSheet.complete && s.ninjaFlagpoleAttackSheet.naturalWidth > 0);
            const hasP2NinjaChairSheet = !!(s.ninjaChairAttackSheet && s.ninjaChairAttackSheet.complete && s.ninjaChairAttackSheet.naturalWidth > 0);
            const hasP2NinjaPipeSheet = !!(s.ninjaPipeAttackSheet && s.ninjaPipeAttackSheet.complete && s.ninjaPipeAttackSheet.naturalWidth > 0);
            const hasP2NinjaBottleSheet = !!(s.ninjaBottleAttackSheet && s.ninjaBottleAttackSheet.complete && s.ninjaBottleAttackSheet.naturalWidth > 0);
            const hasP2NinjaTeapotSheet = !!(s.ninjaTeapotAttackSheet && s.ninjaTeapotAttackSheet.complete && s.ninjaTeapotAttackSheet.naturalWidth > 0);
            const hasP2NinjaPillowSheet = !!(s.ninjaPillowAttackSheet && s.ninjaPillowAttackSheet.complete && s.ninjaPillowAttackSheet.naturalWidth > 0);
            const isP2NinjaForTwoHand = isNinjaFighterIdentity(
              (s.botFaction === BotFaction.Santa || bot.name.toUpperCase().includes('SANTA'))
                ? 'santaclo_'
                : (s.botFaction === BotFaction.Gymrat || bot.name.toUpperCase().includes('GYMRAT'))
                ? 'gymrat_'
                : 'ninja_',
              bot.faction ?? s.botFaction,
              bot.name
            );
            const hasTwoHandBot =
              !!(s.botTwoHandSheet && s.botTwoHandSheet.complete && s.botTwoHandSheet.naturalWidth > 0) ||
              !!s.botSheetConfig?.hasTwoHandAttackSheet ||
              (isP2NinjaForTwoHand && bot.equippedWeapon === WeaponType.Axe && hasP2NinjaAxeSheet) ||
              (isP2NinjaForTwoHand && bot.equippedWeapon === WeaponType.Bat && hasP2NinjaBatSheet) ||
              (isP2NinjaForTwoHand && bot.equippedWeapon === WeaponType.LeadPipe && hasP2NinjaLeadPipeSheet) ||
              (isP2NinjaForTwoHand && bot.equippedWeapon === WeaponType.Hammer && hasP2NinjaHammerSheet) ||
              (isP2NinjaForTwoHand && bot.equippedWeapon === WeaponType.Chainsaw && hasP2NinjaChainsawSheet) ||
              (isP2NinjaForTwoHand && bot.equippedWeapon === WeaponType.Chain && hasP2NinjaChainSheet) ||
              (isP2NinjaForTwoHand && bot.equippedWeapon === WeaponType.Flagpole && hasP2NinjaFlagpoleSheet) ||
              (isP2NinjaForTwoHand && bot.equippedWeapon === WeaponType.Chair && hasP2NinjaChairSheet) ||
              (isP2NinjaForTwoHand && bot.equippedWeapon === WeaponType.Pipe && hasP2NinjaPipeSheet) ||
              (isP2NinjaForTwoHand && bot.equippedWeapon === WeaponType.Bottle && hasP2NinjaBottleSheet) ||
              (isP2NinjaForTwoHand && bot.equippedWeapon === WeaponType.Teapot && hasP2NinjaTeapotSheet) ||
              (isP2NinjaForTwoHand && bot.equippedWeapon === WeaponType.Pillow && hasP2NinjaPillowSheet);
            const hasOneHandBot = !!(s.botOneHandSheet && s.botOneHandSheet.complete && s.botOneHandSheet.naturalWidth > 0) || !!s.botSheetConfig?.hasOneHandAttackSheet;

            if (isTwoHandWeapon(bot.equippedWeapon) && hasTwoHandBot) {
              if (!bot.isTwoHandAttacking) {
                bot.isTwoHandAttacking = true;
                bot.twoHandAttackWeapon = bot.equippedWeapon;
                bot.twoHandAnimFrame = 0;
                bot.twoHandAnimTimer = 0;
                bot.twoHandHasHit = false;

                bot.velocityX = 0;
                s.p2Controller.vx = 0;
                s.p2Controller.state = ControllerState.Idle;
                PlayerFSM.tryTransition(bot, PlayerFSMState.MeleeAttack);

                if (bot.equippedWeapon === WeaponType.Axe && isP2NinjaForTwoHand && hasP2NinjaAxeSheet) {
                  sounds.playNinjaAxeCleave();
                } else if (bot.equippedWeapon === WeaponType.Bat && isP2NinjaForTwoHand && hasP2NinjaBatSheet) {
                  sounds.playNinjaBatHomeRun();
                } else if (bot.equippedWeapon === WeaponType.LeadPipe && isP2NinjaForTwoHand && hasP2NinjaLeadPipeSheet) {
                  sounds.playNinjaLeadPipeSlam();
                } else if (bot.equippedWeapon === WeaponType.Hammer && isP2NinjaForTwoHand && hasP2NinjaHammerSheet) {
                  sounds.playNinjaHammerSlam();
                } else if (bot.equippedWeapon === WeaponType.Chainsaw && isP2NinjaForTwoHand && hasP2NinjaChainsawSheet) {
                  sounds.playChainsawAttack();
                } else if (bot.equippedWeapon === WeaponType.Chain && isP2NinjaForTwoHand && hasP2NinjaChainSheet) {
                  sounds.playNinjaChainSlam();
                } else if (bot.equippedWeapon === WeaponType.Flagpole && isP2NinjaForTwoHand && hasP2NinjaFlagpoleSheet) {
                  sounds.playNinjaFlagpoleThrust();
                } else if (bot.equippedWeapon === WeaponType.Chair && isP2NinjaForTwoHand && hasP2NinjaChairSheet) {
                  sounds.playNinjaChairSlam();
                } else if (bot.equippedWeapon === WeaponType.Pipe && isP2NinjaForTwoHand && hasP2NinjaPipeSheet) {
                  sounds.playNinjaPipeSwing();
                } else if (bot.equippedWeapon === WeaponType.Bottle && isP2NinjaForTwoHand && hasP2NinjaBottleSheet) {
                  sounds.playNinjaBottleSmash();
                } else if (bot.equippedWeapon === WeaponType.Teapot && isP2NinjaForTwoHand && hasP2NinjaTeapotSheet) {
                  sounds.playNinjaTeapotSplash();
                } else if (bot.equippedWeapon === WeaponType.Pillow && isP2NinjaForTwoHand && hasP2NinjaPillowSheet) {
                  sounds.playNinjaPillowSmash();
                } else if (isBladeWeapon(bot.equippedWeapon)) {
                  sounds.playSwordSwing();
                } else {
                  sounds.playPunch();
                }
              }
            } else if (isOneHandWeapon(bot.equippedWeapon) && bot.equippedWeapon !== WeaponType.Fists && hasOneHandBot) {
              if (!bot.isOneHandAttacking) {
                bot.isOneHandAttacking = true;
                bot.oneHandAnimFrame = 0;
                bot.oneHandAnimTimer = 0;
                bot.oneHandHasHit = false;

                bot.velocityX = 0;
                s.p2Controller.vx = 0;
                s.p2Controller.state = ControllerState.Idle;
                PlayerFSM.tryTransition(bot, PlayerFSMState.MeleeAttack);

                const isP2NinjaIdentity = isNinjaFighterIdentity(
                  (s.botFaction === BotFaction.Santa || bot.name.toUpperCase().includes('SANTA'))
                    ? 'santaclo_'
                    : (s.botFaction === BotFaction.Gymrat || bot.name.toUpperCase().includes('GYMRAT'))
                    ? 'gymrat_'
                    : 'ninja_',
                  bot.faction ?? s.botFaction,
                  bot.name
                );
                if (bot.equippedWeapon === WeaponType.Machete && isP2NinjaIdentity) {
                  sounds.playNinjaMacheteSlash();
                } else if (bot.equippedWeapon === WeaponType.Knife && isP2NinjaIdentity) {
                  sounds.playNinjaKnifeThrust();
                } else if (bot.equippedWeapon === WeaponType.Baton && isP2NinjaIdentity) {
                  sounds.playNinjaBatonStrike();
                } else if (bot.equippedWeapon === WeaponType.ShockBaton && isP2NinjaIdentity) {
                  sounds.playNinjaShockBatonThunderSlam();
                } else if (bot.equippedWeapon === WeaponType.Whip && isP2NinjaIdentity) {
                  sounds.playNinjaWhipCrack();
                } else if (bot.equippedWeapon === WeaponType.CueStick && isP2NinjaIdentity) {
                  sounds.playNinjaCueStickBreak();
                } else if (isBladeWeapon(bot.equippedWeapon)) {
                  sounds.playSwordSwing();
                } else {
                  sounds.playPunch();
                }
              }
            } else {
              // Combo Melee desarmado J2 (Ninja usa arremetida acrobática de 5 frames; otros personajes conservan su combo de 3 golpes)
              const p2UnarmedSpec = resolveNinjaUnarmedAnimSpec({
                charPrefix:
                  (s.botFaction === BotFaction.Santa || bot.name.toUpperCase().includes('SANTA'))
                    ? 'santaclo_'
                    : (s.botFaction === BotFaction.Gymrat || bot.name.toUpperCase().includes('GYMRAT'))
                    ? 'gymrat_'
                    : 'ninja_',
                faction: bot.faction ?? s.botFaction,
                fighterName: bot.name,
                hasUnarmedSheetLoaded: !!(s.ninjaUnarmedAttackSheet && s.ninjaUnarmedAttackSheet.complete && s.ninjaUnarmedAttackSheet.naturalWidth > 0),
              });

              if (USE_LEGACY_SINGLE_UNARMED && p2UnarmedSpec.isUniqueUnarmed) {
                if (bot.isMeleeComboAttacking) {
                  if (bot.meleeAnimFrame >= 4) {
                    bot.comboBuffered = true;
                  }
                } else {
                  bot.isMeleeComboAttacking = true;
                  bot.meleeComboStep = 0;
                  bot.comboStep = 0;
                  bot.meleeAnimFrame = 0;
                  bot.meleeAnimTimer = 0;
                  bot.meleeHasHit = false;
                  bot.comboBuffered = false;
                  bot.comboWindowTicks = 0;

                  bot.velocityX = 0;
                  s.p2Controller.vx = 0;
                  s.p2Controller.state = ControllerState.Idle;
                  PlayerFSM.tryTransition(bot, PlayerFSMState.MeleeAttack);

                  sounds.playNinjaUnarmedRush();
                }
              } else if (bot.isMeleeComboAttacking) {
                if (bot.meleeComboStep < 2) {
                  bot.comboBuffered = true;
                  bot.comboWindowTicks = 34;

                  if (bot.meleeAnimFrame >= 3) {
                    bot.meleeComboStep++;
                    bot.comboStep = bot.meleeComboStep;
                    bot.meleeAnimFrame = 0;
                    bot.meleeAnimTimer = 0;
                    bot.meleeHasHit = false;
                    bot.comboBuffered = false;
                    bot.comboWindowTicks = 34;
                    sounds.playPunch();
                  }
                }
              } else {
                let nextStep = 0;
                if (bot.comboWindowTicks > 0 && bot.comboStep > 0 && bot.comboStep <= 2) {
                  nextStep = bot.comboStep;
                } else {
                  nextStep = 0;
                }

                bot.isMeleeComboAttacking = true;
                bot.meleeComboStep = nextStep;
                bot.comboStep = nextStep;
                bot.meleeAnimFrame = 0;
                bot.meleeAnimTimer = 0;
                bot.meleeHasHit = false;
                bot.comboBuffered = false;
                bot.comboWindowTicks = 34;

                bot.velocityX = 0;
                s.p2Controller.vx = 0;
                s.p2Controller.state = ControllerState.Idle;
                PlayerFSM.tryTransition(bot, PlayerFSMState.MeleeAttack);

                sounds.playPunch();
              }
            }
          }

          // ── DISPARO DE ARMAS DE FUEGO JUGADOR 2 (Continuo real en automáticas, 1 tiro por pulsación en semiautomáticas) ──
          const shouldTriggerFireP2 =
            p2FlameStreamPulse ||
            p2LaserPulse ||
            p2AutoFirePulse ||
            p2ReleaseFire ||
            (!p2HasThrowableInHand && fireJustPressed && !isFirearm);

          if (
            shouldTriggerFireP2 &&
            !botParalyzed &&
            isFirearm &&
            bot.isAlive &&
            s.roundActive &&
            bot.fsm !== PlayerFSMState.KnockedDown &&
            bot.fsm !== PlayerFSMState.GetUp &&
            bot.fsm !== PlayerFSMState.Hitstun &&
            bot.fsm !== PlayerFSMState.Roll &&
            !bot.isGrappling &&
            !bot.isThrowing
          ) {
            if (p2IsBallisticAuto) {
              if (bot.ammo > 0) {
                const interval = getAutoFireIntervalTicks(bot.equippedWeapon) || 6;
                bot.autoFireCooldownTicks = interval;
                bot.attackCooldown = interval;
                bot.ammo--;
                PlayerFSM.tryTransition(bot, PlayerFSMState.RangedFire);

                if (isRifle) {
                  bot.isRifleShooting = true;
                  bot.rifleAnimFrame = 0;
                  bot.rifleAnimTimer = 0;
                  bot.rifleHasRecoilApplied = false;
                  bot.rifleHasFired = true;
                  s.p2Controller.isShootingRifle = true;
                } else {
                  bot.isPistolShooting = true;
                  bot.pistolAnimFrame = 0;
                  bot.pistolAnimTimer = 0;
                  bot.pistolHasRecoilApplied = false;
                  bot.pistolHasFired = true;
                  s.p2Controller.isShootingPistol = true;
                }

                const dir = (bot.aimFacingRight ?? bot.facingRight) ? 1 : -1;
                const muzzleX = bot.x + dir * (isPistol ? 28 : 32);
                const muzzleY = bot.y - (isPistol ? 6 : 7);
                emitWeaponFire(bot, muzzleX, muzzleY, s.p2Controller);
              } else if (!bot.dryFireLocked && (bot.dryFireCooldownTicks || 0) <= 0) {
                bot.dryFireLocked = true;
                bot.dryFireCooldownTicks = 18;
                bot.attackCooldown = 15;
                sounds.playDryFire();
              }
            } else if (isRifle) {
              if (p2IsFlamethrower && p2FlameStreamPulse && bot.ammo > 0) {
                bot.isRifleShooting = true;
                bot.rifleAnimFrame = 1;
                bot.rifleAnimTimer = 0;
                bot.rifleHasFired = true;
                bot.ammo--;
                PlayerFSM.tryTransition(bot, PlayerFSMState.RangedFire);
                const dir = (bot.aimFacingRight ?? bot.facingRight) ? 1 : -1;
                const muzzleX = bot.x + dir * 34;
                const muzzleY = bot.y - 7;
                emitWeaponFire(bot, muzzleX, muzzleY, s.p2Controller);
              } else if (p2IsLazer && p2LaserPulse && bot.ammo > 0 && !bot.laserOverheated) {
                bot.isRifleShooting = true;
                bot.rifleAnimFrame = 0;
                bot.rifleAnimTimer = 0;
                bot.rifleHasFired = true;
                bot.ammo--;
                PlayerFSM.tryTransition(bot, PlayerFSMState.RangedFire);
                const dir = (bot.aimFacingRight ?? bot.facingRight) ? 1 : -1;
                const muzzleX = bot.x + dir * 34;
                const muzzleY = bot.y - 7;
                emitWeaponFire(bot, muzzleX, muzzleY, s.p2Controller);
              } else if (!p2IsLazer && bot.attackCooldown <= 0 && !bot.isRifleShooting) {
                if (bot.ammo > 0) {
                  const wpn = getWeapon(bot.equippedWeapon);
                  bot.isRifleShooting = true;
                  bot.rifleAnimFrame = 0;
                  bot.rifleAnimTimer = 0;
                  bot.rifleHasRecoilApplied = false;
                  s.p2Controller.isShootingRifle = true;

                  bot.rifleHasFired = true;
                  bot.attackCooldown = Math.max(wpn.cooldownTicks, 10);
                  bot.ammo--;
                  PlayerFSM.tryTransition(bot, PlayerFSMState.RangedFire);

                  const dir = (bot.aimFacingRight ?? bot.facingRight) ? 1 : -1;
                  const muzzleX = bot.x + dir * 32;
                  const muzzleY = bot.y - 7;
                  emitWeaponFire(bot, muzzleX, muzzleY, s.p2Controller);
                  if (p2IsBow) {
                    bot.isChargingBow = false;
                    bot.bowChargeTicks = 0;
                    bot.bowChargeRatio = 0;
                  }
                } else if (!bot.dryFireLocked && (bot.dryFireCooldownTicks || 0) <= 0) {
                  bot.dryFireLocked = true;
                  bot.dryFireCooldownTicks = 18;
                  bot.attackCooldown = 15;
                  sounds.playDryFire();
                  if (p2IsBow) {
                    bot.isChargingBow = false;
                    bot.bowChargeTicks = 0;
                    bot.bowChargeRatio = 0;
                  }
                }
              } else if (p2IsBow && p2ReleaseFire) {
                bot.isChargingBow = false;
                bot.bowChargeTicks = 0;
                bot.bowChargeRatio = 0;
              }
            } else if (isPistol) {
              if (bot.attackCooldown <= 0 && !bot.isPistolShooting) {
                if (bot.ammo > 0) {
                  const wpn = getWeapon(bot.equippedWeapon);
                  bot.isPistolShooting = true;
                  bot.pistolAnimFrame = 0;
                  bot.pistolAnimTimer = 0;
                  bot.pistolHasRecoilApplied = false;
                  s.p2Controller.isShootingPistol = true;

                  bot.attackCooldown = Math.max(wpn.cooldownTicks, 14);
                  bot.ammo--;
                  PlayerFSM.tryTransition(bot, PlayerFSMState.RangedFire);

                  bot.pistolHasFired = true;
                  const dir = (bot.aimFacingRight ?? bot.facingRight) ? 1 : -1;
                  const muzzleX = bot.x + dir * 28;
                  const muzzleY = bot.y - 6;
                  emitWeaponFire(bot, muzzleX, muzzleY, s.p2Controller);
                } else if (!bot.dryFireLocked && (bot.dryFireCooldownTicks || 0) <= 0) {
                  bot.dryFireLocked = true;
                  bot.dryFireCooldownTicks = 18;
                  bot.attackCooldown = 15;
                  sounds.playDryFire();
                }
              }
            }
          } else if (p2IsBow && p2ReleaseFire) {
            bot.isChargingBow = false;
            bot.bowChargeTicks = 0;
            bot.bowChargeRatio = 0;
          }

          // ── LANZAMIENTO DE BOMBAS / GRANADAS JUGADOR 2 (Tecla L) ──
          if (
            (throwJustPressed || (isThrowable && fireJustPressed)) &&
            !botParalyzed &&
            bot.isAlive &&
            s.roundActive &&
            bot.fsm !== PlayerFSMState.KnockedDown &&
            bot.fsm !== PlayerFSMState.GetUp &&
            bot.fsm !== PlayerFSMState.Hitstun &&
            bot.fsm !== PlayerFSMState.Roll &&
            !bot.isGrappling &&
            !bot.isThrowing
          ) {
            if (triggerRemoteC4(s, bot.id)) {
              bot.attackCooldown = 12;
              s.floatingTexts.push({
                id: s.nextEntityId++,
                text: '¡DETONACIÓN C4 J2!',
                x: bot.x,
                y: bot.y - 34,
                color: '#ef4444',
                life: 30,
              });
            } else {
              const hasGrenadesInInventory = getTotalGrenades(inst.grenades) > 0;
              if (bot.attackCooldown <= 0) {
                if (isThrowable && bot.ammo > 0) {
                  bot.isThrowing = true;
                  bot.throwAnimFrame = 0;
                  bot.throwAnimTimer = 0;
                  bot.throwHasReleased = false;
                  bot.throwInitialInertia = bot.velocityX * 0.45;
                  bot.velocityX = 0;
                  s.p2Controller.vx = 0;
                  s.p2Controller.state = ControllerState.Idle;
                  s.p2Controller.isThrowing = true;
                  bot.attackCooldown = 25;
                  PlayerFSM.tryTransition(bot, PlayerFSMState.MeleeAttack);
                  sounds.playSwordSwing();
                } else if (hasGrenadesInInventory) {
                  bot.isThrowing = true;
                  bot.throwAnimFrame = 0;
                  bot.throwAnimTimer = 0;
                  bot.throwHasReleased = false;
                  bot.throwInitialInertia = bot.velocityX * 0.45;
                  bot.velocityX = 0;
                  s.p2Controller.vx = 0;
                  s.p2Controller.state = ControllerState.Idle;
                  s.p2Controller.isThrowing = true;
                  bot.attackCooldown = 25;
                  PlayerFSM.tryTransition(bot, PlayerFSMState.MeleeAttack);
                  sounds.playSwordSwing();
                } else {
                  bot.attackCooldown = 15;
                  sounds.playDryFire();
                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: '¡SIN BOMBAS / GRANADAS!',
                    x: bot.x,
                    y: bot.y - 30,
                    color: '#ef4444',
                    life: 25,
                  });
                }
              }
            }
          }

          // ── BUCLES DE ANIMACIÓN Y FOTOGRAMAS JUGADOR 2 ──
          // Ataque a Dos Manos (two_hand_attack - 6 frames)
          if (bot.isTwoHandAttacking) {
            const botIsSanta =
              (s.botFaction === BotFaction.Santa) ||
              bot.name.toUpperCase().includes('SANTA');
            const botIsGymrat = s.botFaction === BotFaction.Gymrat || bot.name.toUpperCase().includes('GYMRAT');
            const botCharPrefix = botIsSanta ? 'santaclo_' : (botIsGymrat ? 'gymrat_' : 'ninja_');
            const botTwoHandWeapon = bot.twoHandAttackWeapon || bot.equippedWeapon;
            const twoHandSpecBot = resolveNinjaTwoHandAnimSpec({
              charPrefix: botCharPrefix,
              equippedWeapon: botTwoHandWeapon,
              faction: bot.faction ?? s.botFaction,
              fighterName: bot.name,
              hasAxeSheetLoaded: !!(s.ninjaAxeAttackSheet && s.ninjaAxeAttackSheet.complete && s.ninjaAxeAttackSheet.naturalWidth > 0),
              hasBatSheetLoaded: !!(s.ninjaBatAttackSheet && s.ninjaBatAttackSheet.complete && s.ninjaBatAttackSheet.naturalWidth > 0),
              hasLeadPipeSheetLoaded: !!(s.ninjaLeadPipeAttackSheet && s.ninjaLeadPipeAttackSheet.complete && s.ninjaLeadPipeAttackSheet.naturalWidth > 0),
              hasHammerSheetLoaded: !!(s.ninjaHammerAttackSheet && s.ninjaHammerAttackSheet.complete && s.ninjaHammerAttackSheet.naturalWidth > 0),
              hasChainsawSheetLoaded: !!(s.ninjaChainsawAttackSheet && s.ninjaChainsawAttackSheet.complete && s.ninjaChainsawAttackSheet.naturalWidth > 0),
              hasChainSheetLoaded: !!(s.ninjaChainAttackSheet && s.ninjaChainAttackSheet.complete && s.ninjaChainAttackSheet.naturalWidth > 0),
              hasFlagpoleSheetLoaded: !!(s.ninjaFlagpoleAttackSheet && s.ninjaFlagpoleAttackSheet.complete && s.ninjaFlagpoleAttackSheet.naturalWidth > 0),
              hasChairSheetLoaded: !!(s.ninjaChairAttackSheet && s.ninjaChairAttackSheet.complete && s.ninjaChairAttackSheet.naturalWidth > 0),
              hasPipeSheetLoaded: !!(s.ninjaPipeAttackSheet && s.ninjaPipeAttackSheet.complete && s.ninjaPipeAttackSheet.naturalWidth > 0),
              hasBottleSheetLoaded: !!(s.ninjaBottleAttackSheet && s.ninjaBottleAttackSheet.complete && s.ninjaBottleAttackSheet.naturalWidth > 0),
              hasTeapotSheetLoaded: !!(s.ninjaTeapotAttackSheet && s.ninjaTeapotAttackSheet.complete && s.ninjaTeapotAttackSheet.naturalWidth > 0),
              hasPillowSheetLoaded: !!(s.ninjaPillowAttackSheet && s.ninjaPillowAttackSheet.complete && s.ninjaPillowAttackSheet.naturalWidth > 0),
              fallbackTotalFrames: botIsSanta ? 5 : (s.botSheetConfig?.twoHandTotalFrames || 6),
              fallbackCols: s.botSheetConfig?.twoHandCols || 6,
              fallbackRows: s.botSheetConfig?.twoHandRows || 1,
              defaultHitFrame: getWeaponHitFrame(botTwoHandWeapon, botIsSanta ? 3 : 3),
            });
            const botTwoHandMetaKey = twoHandSpecBot.metaKey;
            const totalBotTwoHandFrames = twoHandSpecBot.totalFrames;

            const p2KeepTwoHandVx =
              ((twoHandSpecBot.isUniqueAxe || twoHandSpecBot.isUniqueBat || twoHandSpecBot.isUniqueLeadPipe || twoHandSpecBot.isUniqueHammer || twoHandSpecBot.isUniqueChain || twoHandSpecBot.isUniqueFlagpole || twoHandSpecBot.isUniqueChair || twoHandSpecBot.isUniquePipe || twoHandSpecBot.isUniqueBottle || twoHandSpecBot.isUniqueTeapot || twoHandSpecBot.isUniquePillow) &&
                (bot.twoHandAnimFrame || 0) === 1) ||
              (twoHandSpecBot.isUniqueChainsaw &&
                (bot.twoHandAnimFrame || 0) === 1 &&
                (bot.twoHandAnimTimer || 0) <= 5);
            if (!p2KeepTwoHandVx) {
              bot.velocityX = 0;
              s.p2Controller.vx = 0;
            }
            s.p2Controller.state = ControllerState.Idle;
            bot.fsm = PlayerFSMState.MeleeAttack;

            bot.twoHandAnimTimer = (bot.twoHandAnimTimer || 0) + 1;
            const botTicksPerFrame = getFrameDuration(botTwoHandMetaKey, bot.twoHandAnimFrame || 0, botIsSanta ? 5 : 4);
            if (bot.twoHandAnimTimer >= botTicksPerFrame) {
              bot.twoHandAnimTimer = 0;
              bot.twoHandAnimFrame = (bot.twoHandAnimFrame || 0) + 1;

              if (twoHandSpecBot.isUniqueAxe) {
                const axeVx = computeNinjaAxeCleaveVelocity(bot.twoHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = axeVx;
                bot.velocityX = axeVx;
                if ((bot.twoHandAnimFrame || 0) === 1) {
                  addSparks(bot.x + p2FacingDir * 52, bot.y - 14, '#fff7ed', 7);
                  addSparks(bot.x + p2FacingDir * 58, bot.y + 4, '#fb923c', 10);
                } else if ((bot.twoHandAnimFrame || 0) === 2) {
                  addSparks(bot.x + p2FacingDir * 24, bot.y + 20, '#fb923c', 4);
                  addSparks(bot.x + p2FacingDir * 20, bot.y + 22, '#94a3b8', 4);
                }
              } else if (twoHandSpecBot.isUniqueBat) {
                const batVx = computeNinjaBatSwingVelocity(bot.twoHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = batVx;
                bot.velocityX = batVx;
                if ((bot.twoHandAnimFrame || 0) === 1) {
                  addSparks(bot.x + p2FacingDir * 48, bot.y - 8, '#fff7ed', 7);
                  addSparks(bot.x + p2FacingDir * 56, bot.y - 2, '#fb923c', 10);
                } else if ((bot.twoHandAnimFrame || 0) === 2) {
                  addSparks(bot.x + p2FacingDir * 16, bot.y + 20, '#fb923c', 4);
                  addSparks(bot.x + p2FacingDir * 14, bot.y + 22, '#94a3b8', 4);
                }
              } else if (twoHandSpecBot.isUniqueLeadPipe) {
                const pipeVx = computeNinjaLeadPipeSlamVelocity(bot.twoHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = pipeVx;
                bot.velocityX = pipeVx;
                if ((bot.twoHandAnimFrame || 0) === 1) {
                  addSparks(bot.x + p2FacingDir * 36, bot.y + 22, '#fff7ed', 8);
                  addSparks(bot.x + p2FacingDir * 42, bot.y + 24, '#fb923c', 12);
                } else if ((bot.twoHandAnimFrame || 0) === 2) {
                  addSparks(bot.x + p2FacingDir * 16, bot.y + 22, '#fb923c', 4);
                  addSparks(bot.x + p2FacingDir * 14, bot.y + 22, '#94a3b8', 4);
                }
              } else if (twoHandSpecBot.isUniqueHammer) {
                const hammerVx = computeNinjaHammerSlamVelocity(bot.twoHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = hammerVx;
                bot.velocityX = hammerVx;
                if ((bot.twoHandAnimFrame || 0) === 1) {
                  addSparks(bot.x + p2FacingDir * 40, bot.y + 22, '#fff7ed', 8);
                  addSparks(bot.x + p2FacingDir * 46, bot.y + 24, '#fb923c', 14);
                } else if ((bot.twoHandAnimFrame || 0) === 2) {
                  addSparks(bot.x + p2FacingDir * 22, bot.y + 22, '#fb923c', 4);
                  addSparks(bot.x + p2FacingDir * 18, bot.y + 22, '#94a3b8', 5);
                }
              } else if (twoHandSpecBot.isUniqueChainsaw) {
                const sawVx = computeNinjaChainsawSurgeVelocity(bot.twoHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = sawVx;
                bot.velocityX = sawVx;
                if ((bot.twoHandAnimFrame || 0) === 1) {
                  sounds.playChainsawAttack();
                  addSparks(bot.x + p2FacingDir * 46, bot.y - 6, '#fde047', 6);
                  addSparks(bot.x + p2FacingDir * 52, bot.y - 2, '#fb923c', 8);
                } else if ((bot.twoHandAnimFrame || 0) === 2) {
                  addSparks(bot.x + p2FacingDir * 36, bot.y + 2, '#fde047', 4);
                  addSparks(bot.x + p2FacingDir * 34, bot.y + 6, '#94a3b8', 4);
                }
              } else if (twoHandSpecBot.isUniqueChain) {
                const chainVx = computeNinjaChainWhipVelocity(bot.twoHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = chainVx;
                bot.velocityX = chainVx;
                if ((bot.twoHandAnimFrame || 0) === 1) {
                  addSparks(bot.x + p2FacingDir * 52, bot.y + 20, '#fde047', 8);
                  addSparks(bot.x + p2FacingDir * 60, bot.y + 24, '#fff7ed', 7);
                } else if ((bot.twoHandAnimFrame || 0) === 2) {
                  addSparks(bot.x + p2FacingDir * 20, bot.y + 22, '#94a3b8', 4);
                  addSparks(bot.x + p2FacingDir * 18, bot.y + 24, '#fde047', 3);
                }
              } else if (twoHandSpecBot.isUniqueFlagpole) {
                const flagpoleVx = computeNinjaFlagpoleThrustVelocity(bot.twoHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = flagpoleVx;
                bot.velocityX = flagpoleVx;
                if ((bot.twoHandAnimFrame || 0) === 1) {
                  addSparks(bot.x + p2FacingDir * 58, bot.y - 6, '#fb923c', 8);
                  addSparks(bot.x + p2FacingDir * 66, bot.y - 4, '#fff7ed', 6);
                } else if ((bot.twoHandAnimFrame || 0) === 2) {
                  addSparks(bot.x + p2FacingDir * 24, bot.y + 14, '#fb923c', 4);
                  addSparks(bot.x + p2FacingDir * 22, bot.y + 16, '#94a3b8', 3);
                }
              } else if (twoHandSpecBot.isUniqueChair) {
                const chairVx = computeNinjaChairSlamVelocity(bot.twoHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = chairVx;
                bot.velocityX = chairVx;
                if ((bot.twoHandAnimFrame || 0) === 1) {
                  addSparks(bot.x + p2FacingDir * 44, bot.y + 18, '#fb923c', 9);
                  addSparks(bot.x + p2FacingDir * 52, bot.y + 22, '#fff7ed', 7);
                } else if ((bot.twoHandAnimFrame || 0) === 2) {
                  addSparks(bot.x + p2FacingDir * 24, bot.y + 20, '#fdba74', 5);
                  addSparks(bot.x + p2FacingDir * 22, bot.y + 22, '#94a3b8', 4);
                }
              } else if (twoHandSpecBot.isUniquePipe) {
                const pipeSwingVx = computeNinjaPipeSwingVelocity(bot.twoHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = pipeSwingVx;
                bot.velocityX = pipeSwingVx;
                if ((bot.twoHandAnimFrame || 0) === 1) {
                  addSparks(bot.x + p2FacingDir * 48, bot.y - 12, '#fff7ed', 7);
                  addSparks(bot.x + p2FacingDir * 54, bot.y - 4, '#fb923c', 11);
                } else if ((bot.twoHandAnimFrame || 0) === 2) {
                  addSparks(bot.x + p2FacingDir * 26, bot.y - 16, '#fb923c', 4);
                  addSparks(bot.x + p2FacingDir * 22, bot.y - 12, '#fff7ed', 3);
                }
              } else if (twoHandSpecBot.isUniqueBottle) {
                const bottleVx = computeNinjaBottleSmashVelocity(bot.twoHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = bottleVx;
                bot.velocityX = bottleVx;
                if ((bot.twoHandAnimFrame || 0) === 1) {
                  addSparks(bot.x + p2FacingDir * 44, bot.y + 18, '#4ade80', 12);
                  addSparks(bot.x + p2FacingDir * 48, bot.y + 12, '#e2e8f0', 8);
                } else if ((bot.twoHandAnimFrame || 0) === 2) {
                  addSparks(bot.x + p2FacingDir * 24, bot.y + 14, '#4ade80', 4);
                  addSparks(bot.x + p2FacingDir * 20, bot.y + 18, '#e2e8f0', 4);
                }
              } else if (twoHandSpecBot.isUniqueTeapot) {
                const teapotVx = computeNinjaTeapotSplashVelocity(bot.twoHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = teapotVx;
                bot.velocityX = teapotVx;
                if ((bot.twoHandAnimFrame || 0) === 1) {
                  addSparks(bot.x + p2FacingDir * 46, bot.y + 16, '#fb923c', 11);
                  addSparks(bot.x + p2FacingDir * 42, bot.y + 12, '#f8fafc', 8);
                } else if ((bot.twoHandAnimFrame || 0) === 2) {
                  addSparks(bot.x + p2FacingDir * 26, bot.y + 4, '#e2e8f0', 4);
                  addSparks(bot.x + p2FacingDir * 24, bot.y + 10, '#fb923c', 3);
                }
              } else if (twoHandSpecBot.isUniquePillow) {
                const pillowVx = computeNinjaPillowSmashVelocity(bot.twoHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = pillowVx;
                bot.velocityX = pillowVx;
                if ((bot.twoHandAnimFrame || 0) === 1) {
                  addSparks(bot.x + p2FacingDir * 44, bot.y + 16, '#f8fafc', 12);
                  addSparks(bot.x + p2FacingDir * 38, bot.y + 10, '#e2e8f0', 8);
                } else if ((bot.twoHandAnimFrame || 0) === 2) {
                  addSparks(bot.x + p2FacingDir * 18, bot.y + 4, '#f8fafc', 5);
                }
              }

              if (bot.twoHandAnimFrame >= totalBotTwoHandFrames) {
                bot.isTwoHandAttacking = false;
                bot.twoHandAttackWeapon = undefined;
                bot.twoHandAnimFrame = 0;
                bot.twoHandAnimTimer = 0;
                bot.twoHandHasHit = false;
                bot.velocityX = 0;
                s.p2Controller.vx = 0;
                bot.fsm = PlayerFSMState.Idle;
              }
            }

            const targetBotHitFrame = (twoHandSpecBot.isUniqueAxe || twoHandSpecBot.isUniqueBat || twoHandSpecBot.isUniqueLeadPipe || twoHandSpecBot.isUniqueHammer || twoHandSpecBot.isUniqueChainsaw || twoHandSpecBot.isUniqueChain || twoHandSpecBot.isUniqueFlagpole || twoHandSpecBot.isUniqueChair || twoHandSpecBot.isUniquePipe || twoHandSpecBot.isUniqueBottle || twoHandSpecBot.isUniqueTeapot || twoHandSpecBot.isUniquePillow)
              ? twoHandSpecBot.hitFrame
              : getWeaponHitFrame(botTwoHandWeapon, botIsSanta ? 3 : 3);
            if (!bot.twoHandHasHit && (bot.twoHandAnimFrame || 0) === targetBotHitFrame) {
              bot.twoHandHasHit = true;
              const profile = twoHandSpecBot.isUniqueAxe
                ? getNinjaAxeCombatProfile(getWeapon(WeaponType.Axe).damage || 28)
                : twoHandSpecBot.isUniqueBat
                ? getNinjaBatCombatProfile(getWeapon(WeaponType.Bat).damage || 25)
                : twoHandSpecBot.isUniqueLeadPipe
                ? getNinjaLeadPipeCombatProfile(getWeapon(WeaponType.LeadPipe).damage || 28)
                : twoHandSpecBot.isUniqueHammer
                ? getNinjaHammerCombatProfile(getWeapon(WeaponType.Hammer).damage || 40)
                : twoHandSpecBot.isUniqueChainsaw
                ? getNinjaChainsawCombatProfile(getWeapon(WeaponType.Chainsaw).damage || 18)
                : twoHandSpecBot.isUniqueChain
                ? getNinjaChainCombatProfile(getWeapon(WeaponType.Chain).damage || 16)
                : twoHandSpecBot.isUniqueFlagpole
                ? getNinjaFlagpoleCombatProfile(getWeapon(WeaponType.Flagpole).damage || 18)
                : twoHandSpecBot.isUniqueChair
                ? getNinjaChairCombatProfile(getWeapon(WeaponType.Chair).damage || 20)
                : twoHandSpecBot.isUniquePipe
                ? getNinjaPipeCombatProfile(getWeapon(WeaponType.Pipe).damage || 22)
                : twoHandSpecBot.isUniqueBottle
                ? getNinjaBottleCombatProfile(getWeapon(WeaponType.Bottle).damage || 18)
                : twoHandSpecBot.isUniqueTeapot
                ? getNinjaTeapotCombatProfile(getWeapon(WeaponType.Teapot).damage || 15)
                : twoHandSpecBot.isUniquePillow
                ? getNinjaPillowCombatProfile()
                : getMeleeWeaponCombatProfile(botTwoHandWeapon, botIsSanta, botIsGymrat, true);
              const baseDmg = profile.baseDamage;
              const isBlade = isBladeWeapon(botTwoHandWeapon) || botTwoHandWeapon === WeaponType.Chainsaw;

              resolveMeleeHits(s, bot, {
                reachX: profile.reachX,
                reachY: profile.reachY,
                baseDamage: baseDmg,
                kbX: profile.kbX,
                kbY: profile.kbY,
                causedKnockdown: profile.causedKnockdown,
                stunTicks: profile.stunTicks,
                hitStop: profile.hitStop,
                screenShake: profile.screenShake,
                isBlade,
                floatingTextPrefix: profile.prefix,
                armorPierceRatio: profile.armorPierceRatio,
                guardBreak: profile.guardBreak,
                allowZeroDamage: profile.allowZeroDamage,
              });
              if (!twoHandSpecBot.isUniqueAxe && !twoHandSpecBot.isUniqueBat && !twoHandSpecBot.isUniqueLeadPipe && !twoHandSpecBot.isUniqueHammer && !twoHandSpecBot.isUniqueChainsaw && !twoHandSpecBot.isUniqueChain && !twoHandSpecBot.isUniqueFlagpole && !twoHandSpecBot.isUniqueChair && !twoHandSpecBot.isUniquePipe && !twoHandSpecBot.isUniqueBottle && !twoHandSpecBot.isUniqueTeapot && !twoHandSpecBot.isUniquePillow) {
                sounds.playWeaponSound(getWeaponSoundProfile(botTwoHandWeapon));
              }
              addSparks(
                bot.x + (bot.facingRight ? 45 : -45),
                bot.y + (botTwoHandWeapon === WeaponType.Chainsaw ? 0 : 14),
                profile.sparkColor,
                botTwoHandWeapon === WeaponType.Chainsaw ? 10 : 18
              );

              s.crates.forEach((c) => {
                if (Math.hypot(bot.x + p2FacingDir * 32 - (c.x + c.w / 2), bot.y - (c.y + c.h / 2)) < 52) {
                  c.health -= baseDmg * 1.5;
                  c.vx = p2FacingDir * 380;
                  sounds.playCrateBreak();
                  addSparks(c.x + 16, c.y + 16, '#d97706', 14);
                }
              });

              s.barrels.forEach((b) => {
                if (Math.hypot(bot.x + p2FacingDir * 32 - (b.x + b.w / 2), bot.y - (b.y + b.h / 2)) < 52) {
                  b.health -= baseDmg * 1.2;
                  b.vx = p2FacingDir * 420;
                  sounds.playHit();
                  addSparks(b.x + 12, b.y + 16, '#ef4444', 14);
                }
              });
            }
          }

          // ── COMBATE CON ESPADA EXCLUSIVO DEL NINJA (J2) ──
          if (bot.isSwordAttacking) {
            bot.velocityX = 0;
            s.p2Controller.vx = 0;
            s.p2Controller.state = ControllerState.Idle;
            bot.fsm = PlayerFSMState.MeleeAttack;

            bot.swordAnimTimer = (bot.swordAnimTimer || 0) + 1;
            if (bot.swordAnimTimer >= 2) {
              bot.swordAnimTimer = 0;
              bot.swordAnimFrame = (bot.swordAnimFrame || 0) + 1;

              if (bot.swordComboBuffered && (bot.swordAnimFrame || 0) >= 3 && (bot.swordComboStep || 0) < 2) {
                bot.swordComboStep = (bot.swordComboStep || 0) + 1;
                bot.swordAnimFrame = 0;
                bot.swordAnimTimer = 0;
                bot.swordHasHit = false;
                bot.swordComboBuffered = false;
                bot.swordComboWindowTicks = 32;
                sounds.playSwordSwing();
              } else if ((bot.swordAnimFrame || 0) >= 5) {
                if (bot.swordComboBuffered && (bot.swordComboStep || 0) < 2) {
                  bot.swordComboStep = (bot.swordComboStep || 0) + 1;
                  bot.swordAnimFrame = 0;
                  bot.swordAnimTimer = 0;
                  bot.swordHasHit = false;
                  bot.swordComboBuffered = false;
                  bot.swordComboWindowTicks = 32;
                  sounds.playSwordSwing();
                } else {
                  bot.isSwordAttacking = false;
                  bot.swordAnimFrame = 0;
                  bot.swordAnimTimer = 0;
                  bot.swordHasHit = false;
                  bot.fsm = PlayerFSMState.Idle;

                  if ((bot.swordComboStep || 0) >= 2) {
                    bot.swordComboStep = 0;
                    bot.swordComboWindowTicks = 0;
                  } else {
                    bot.swordComboStep = (bot.swordComboStep || 0) + 1;
                    bot.swordComboWindowTicks = 26;
                  }
                }
              }
            }

            if (!bot.swordHasHit && (bot.swordAnimFrame || 0) >= 2) {
              bot.swordHasHit = true;
              const currentStep = bot.swordComboStep || 0;
              const hitReach = currentStep === 0 ? 68 : currentStep === 1 ? 74 : 84;
              const wpn = getWeapon(bot.equippedWeapon);
              const wpnName = wpn.name || 'ESPADA';

              if (currentStep === 0) {
                resolveMeleeHits(s, bot, {
                  reachX: hitReach,
                  reachY: 42,
                  baseDamage: 22,
                  kbX: 190,
                  stunTicks: 16,
                  hitStop: 3,
                  screenShake: 6,
                  isBlade: true,
                  floatingTextPrefix: `¡TAJO I (${wpnName.toUpperCase()})! `,
                });
              } else if (currentStep === 1) {
                resolveMeleeHits(s, bot, {
                  reachX: hitReach,
                  reachY: 42,
                  baseDamage: 30,
                  kbX: 270,
                  stunTicks: 20,
                  hitStop: 4,
                  screenShake: 9,
                  isBlade: true,
                  floatingTextPrefix: `¡TAJO II (${wpnName.toUpperCase()})! `,
                });
              } else {
                resolveMeleeHits(s, bot, {
                  reachX: hitReach,
                  reachY: 42,
                  baseDamage: 44,
                  kbX: 390,
                  kbY: -270,
                  causedKnockdown: true,
                  stunTicks: 28,
                  hitStop: 6,
                  screenShake: 14,
                  isBlade: true,
                  floatingTextPrefix: `¡REMATE NINJA (${wpnName.toUpperCase()})! `,
                });
                sounds.playHeavyBladeSlash();
              }
            }
          }

          if ((bot.swordComboWindowTicks || 0) > 0) {
            bot.swordComboWindowTicks = (bot.swordComboWindowTicks || 0) - 1;
            if (bot.swordComboWindowTicks <= 0 && !bot.isSwordAttacking) {
              bot.swordComboStep = 0;
            }
          }

          // Ataque a Una Mano (one_hand_attack - 5 frames o ninja_machete_attack - 3 frames)
          if (bot.isOneHandAttacking) {
            const botIsSanta = (s.botFaction === BotFaction.Santa) || bot.name.toUpperCase().includes('SANTA');
            const botIsGymrat = (s.botFaction === BotFaction.Gymrat) || bot.name.toUpperCase().includes('GYMRAT');
            const botCharPrefix = botIsSanta ? 'santaclo_' : (botIsGymrat ? 'gymrat_' : 'ninja_');
            const animSpecBot = resolveNinjaOneHandAnimSpec({
              charPrefix: botCharPrefix,
              equippedWeapon: bot.equippedWeapon,
              faction: bot.faction ?? s.botFaction,
              fighterName: bot.name,
              hasKatanaSheetLoaded: !!(s.ninjaKatanaAttackSheet && s.ninjaKatanaAttackSheet.complete && s.ninjaKatanaAttackSheet.naturalWidth > 0),
              hasMacheteSheetLoaded: !!(s.ninjaMacheteAttackSheet && s.ninjaMacheteAttackSheet.complete && s.ninjaMacheteAttackSheet.naturalWidth > 0),
              hasKnifeSheetLoaded: !!(s.ninjaKnifeAttackSheet && s.ninjaKnifeAttackSheet.complete && s.ninjaKnifeAttackSheet.naturalWidth > 0),
              hasBatonSheetLoaded: !!(s.ninjaBatonAttackSheet && s.ninjaBatonAttackSheet.complete && s.ninjaBatonAttackSheet.naturalWidth > 0),
              hasShockBatonSheetLoaded: !!(s.ninjaShockBatonAttackSheet && s.ninjaShockBatonAttackSheet.complete && s.ninjaShockBatonAttackSheet.naturalWidth > 0),
              hasWhipSheetLoaded: !!(s.ninjaWhipAttackSheet && s.ninjaWhipAttackSheet.complete && s.ninjaWhipAttackSheet.naturalWidth > 0),
              hasCueStickSheetLoaded: !!(s.ninjaCueStickAttackSheet && s.ninjaCueStickAttackSheet.complete && s.ninjaCueStickAttackSheet.naturalWidth > 0),
              fallbackTotalFrames: s.botSheetConfig?.oneHandTotalFrames || 5,
              fallbackCols: s.botSheetConfig?.oneHandCols || 5,
              fallbackRows: s.botSheetConfig?.oneHandRows || 1,
              defaultHitFrame: getWeaponHitFrame(bot.equippedWeapon, 2),
            });
            const botOneHandMetaKey = animSpecBot.metaKey;
            const totalBotOneHandFrames = animSpecBot.totalFrames;

            const botKeepStepVx =
              ((animSpecBot.isUniqueMachete || animSpecBot.isUniqueKnife || animSpecBot.isUniqueShockBaton || animSpecBot.isUniqueWhip || animSpecBot.isUniqueCueStick) && (bot.oneHandAnimFrame || 0) === 1) ||
              (animSpecBot.isUniqueBaton && ((bot.oneHandAnimFrame || 0) === 1 || (bot.oneHandAnimFrame || 0) === 2));
            if (!botKeepStepVx) {
              bot.velocityX = 0;
              s.p2Controller.vx = 0;
            }
            s.p2Controller.state = ControllerState.Idle;
            bot.fsm = PlayerFSMState.MeleeAttack;

            bot.oneHandAnimTimer = (bot.oneHandAnimTimer || 0) + 1;
            const ticksPerFrame = getFrameDuration(botOneHandMetaKey, bot.oneHandAnimFrame || 0, botIsGymrat ? 3 : 2);
            if (bot.oneHandAnimTimer >= ticksPerFrame) {
              bot.oneHandAnimTimer = 0;
              bot.oneHandAnimFrame = (bot.oneHandAnimFrame || 0) + 1;

              if (animSpecBot.isUniqueMachete) {
                const lungeVx = computeNinjaMacheteLungeVelocity(bot.oneHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = lungeVx;
                bot.velocityX = lungeVx;
                if ((bot.oneHandAnimFrame || 0) === 1) {
                  addSparks(bot.x + p2FacingDir * 42, bot.y - 4, '#fff7ed', 5);
                  addSparks(bot.x + p2FacingDir * 46, bot.y, '#fb923c', 6);
                }
              } else if (animSpecBot.isUniqueKnife) {
                const stepVx = computeNinjaKnifeStepVelocity(bot.oneHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = stepVx;
                bot.velocityX = stepVx;
                if ((bot.oneHandAnimFrame || 0) === 1) {
                  addSparks(bot.x + p2FacingDir * 34, bot.y - 4, '#fef3c7', 4);
                  addSparks(bot.x + p2FacingDir * 36, bot.y, '#fb923c', 5);
                }
              } else if (animSpecBot.isUniqueBaton) {
                const leapVx = computeNinjaBatonLeapVelocity(bot.oneHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = leapVx;
                bot.velocityX = leapVx;
                if ((bot.oneHandAnimFrame || 0) === 2) {
                  addSparks(bot.x + p2FacingDir * 36, bot.y + 4, '#fff7ed', 5);
                  addSparks(bot.x + p2FacingDir * 42, bot.y + 8, '#fb923c', 6);
                }
              } else if (animSpecBot.isUniqueShockBaton) {
                const shockLeapVx = computeNinjaShockBatonLeapVelocity(bot.oneHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = shockLeapVx;
                bot.velocityX = shockLeapVx;
                if ((bot.oneHandAnimFrame || 0) === 1) {
                  addSparks(bot.x + p2FacingDir * 42, bot.y + 18, '#38bdf8', 10);
                  addSparks(bot.x + p2FacingDir * 48, bot.y + 14, '#fde047', 8);
                } else if ((bot.oneHandAnimFrame || 0) === 2) {
                  addSparks(bot.x + p2FacingDir * 28, bot.y + 12, '#38bdf8', 4);
                }
              } else if (animSpecBot.isUniqueWhip) {
                const whipSnapVx = computeNinjaWhipSnapVelocity(bot.oneHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = whipSnapVx;
                bot.velocityX = whipSnapVx;
                if ((bot.oneHandAnimFrame || 0) === 1) {
                  addSparks(bot.x + p2FacingDir * 68, bot.y - 10, '#fff7ed', 7);
                  addSparks(bot.x + p2FacingDir * 74, bot.y - 6, '#fb923c', 9);
                } else if ((bot.oneHandAnimFrame || 0) === 2) {
                  addSparks(bot.x + p2FacingDir * 26, bot.y + 8, '#fb923c', 3);
                }
              } else if (animSpecBot.isUniqueCueStick) {
                const cueThrustVx = computeNinjaCueStickThrustVelocity(bot.oneHandAnimFrame || 0, bot.facingRight);
                s.p2Controller.vx = cueThrustVx;
                bot.velocityX = cueThrustVx;
                if ((bot.oneHandAnimFrame || 0) === 1) {
                  addSparks(bot.x + p2FacingDir * 64, bot.y - 6, '#fff7ed', 7);
                  addSparks(bot.x + p2FacingDir * 70, bot.y - 4, '#fb923c', 8);
                } else if ((bot.oneHandAnimFrame || 0) === 2) {
                  addSparks(bot.x + p2FacingDir * 28, bot.y + 6, '#fb923c', 3);
                }
              }

              if (bot.oneHandAnimFrame >= totalBotOneHandFrames) {
                bot.isOneHandAttacking = false;
                bot.oneHandAnimFrame = 0;
                bot.oneHandAnimTimer = 0;
                bot.oneHandHasHit = false;
                bot.fsm = PlayerFSMState.Idle;
                s.p2Controller.vx = 0;
                bot.velocityX = 0;
              }
            }

            const targetBotOneHandHitFrame = animSpecBot.hitFrame;
            if (!bot.oneHandHasHit && (bot.oneHandAnimFrame || 0) === targetBotOneHandHitFrame) {
              bot.oneHandHasHit = true;
              const profile = getMeleeWeaponCombatProfile(bot.equippedWeapon, botIsSanta, botIsGymrat, false);
              const isBlade = isBladeWeapon(bot.equippedWeapon);

              resolveMeleeHits(s, bot, {
                reachX: profile.reachX,
                reachY: profile.reachY,
                baseDamage: profile.baseDamage,
                kbX: profile.kbX,
                kbY: profile.kbY,
                stunTicks: profile.stunTicks,
                hitStop: profile.hitStop,
                screenShake: profile.screenShake,
                causedKnockdown: profile.causedKnockdown,
                guardBreak: profile.guardBreak,
                armorPierceRatio: profile.armorPierceRatio,
                isBlade,
                floatingTextPrefix: profile.prefix,
              });
              addSparks(bot.x + p2FacingDir * (profile.reachX * 0.55), bot.y, profile.sparkColor, (animSpecBot.isUniqueMachete || animSpecBot.isUniqueKnife || animSpecBot.isUniqueBaton || animSpecBot.isUniqueShockBaton || animSpecBot.isUniqueWhip || animSpecBot.isUniqueCueStick) ? 14 : 10);
              if (animSpecBot.isUniqueShockBaton) {
                addSparks(bot.x + p2FacingDir * (profile.reachX * 0.6), bot.y + 10, '#fde047', 12);
              } else if (animSpecBot.isUniqueWhip || animSpecBot.isUniqueCueStick) {
                addSparks(bot.x + p2FacingDir * (profile.reachX * 0.65), bot.y - 6, '#fff7ed', 10);
              }

              s.crates.forEach((c) => {
                if (Math.hypot(bot.x + p2FacingDir * 30 - (c.x + c.w / 2), bot.y - (c.y + c.h / 2)) < Math.max(48, profile.reachX * 0.65)) {
                  c.health -= profile.baseDamage * 1.2;
                  c.vx = p2FacingDir * 290;
                  sounds.playHit();
                  addSparks(c.x + 16, c.y + 16, '#d97706', 12);
                }
              });

              s.barrels.forEach((b) => {
                if (Math.hypot(bot.x + p2FacingDir * 30 - (b.x + b.w / 2), bot.y - (b.y + b.h / 2)) < Math.max(48, profile.reachX * 0.65)) {
                  b.health -= profile.baseDamage;
                  b.vx = p2FacingDir * 330;
                  sounds.playHit();
                  addSparks(b.x + 12, b.y + 16, '#ef4444', 12);
                }
              });
            }
          }

          // Disparo de Pistolas (pistol_shoot - 4 frames)
          if (bot.isPistolShooting) {
            if (bot.fsm === PlayerFSMState.KnockedDown || bot.fsm === PlayerFSMState.Hitstun || !bot.isAlive) {
              bot.isPistolShooting = false;
              bot.pistolAnimFrame = 0;
              bot.pistolAnimTimer = 0;
              bot.pistolHasFired = false;
              bot.pistolHasRecoilApplied = false;
              s.p2Controller.isShootingPistol = false;
            } else {
              s.p2Controller.isShootingPistol = true;

              const isDelayedFirePistolBot = bot.faction === BotFaction.Gymrat || bot.faction === BotFaction.Santa || bot.name.toUpperCase().includes('SANTA');
              const isSantaBot = bot.faction === BotFaction.Santa || bot.name.toUpperCase().includes('SANTA');
              const botCharPrefix = isSantaBot ? 'santaclo_' : (bot.faction === BotFaction.Gymrat ? 'gymrat_' : 'ninja_');

              if (isDelayedFirePistolBot && bot.pistolAnimFrame === 2 && !bot.pistolHasRecoilApplied) {
                bot.pistolHasRecoilApplied = true;
                const kickDir = (bot.aimFacingRight ?? bot.facingRight) ? -1 : 1;
                const kickForce = isSantaBot ? 45 : 35;
                bot.velocityX += kickDir * kickForce;
                s.p2Controller.vx += kickDir * kickForce;
              }

              bot.pistolAnimTimer = (bot.pistolAnimTimer || 0) + 1;
              const ticksForBotFrame = getFrameDuration(`${botCharPrefix}pistol_shoot`, bot.pistolAnimFrame || 0, isSantaBot ? 3 : 4);
              if (bot.pistolAnimTimer >= ticksForBotFrame) {
                bot.pistolAnimTimer = 0;
                bot.pistolAnimFrame = (bot.pistolAnimFrame || 0) + 1;

                if (bot.pistolAnimFrame >= 4) {
                  bot.isPistolShooting = false;
                  bot.pistolAnimFrame = 0;
                  bot.pistolAnimTimer = 0;
                  bot.pistolHasFired = false;
                  bot.pistolHasRecoilApplied = false;
                  s.p2Controller.isShootingPistol = false;
                  bot.equipState =
                    bot.isAiming || (bot.hasLockedAim && !shouldReleaseLockedAim(bot))
                      ? 'aiming'
                      : 'holstered';
                  if (bot.fsm === PlayerFSMState.RangedFire) {
                    bot.fsm = PlayerFSMState.Idle;
                  }
                }
              }
            }
          } else if (s.p2Controller) {
            s.p2Controller.isShootingPistol = false;
          }

          // Disparo de Rifles/Escopetas (rifle_shoot - 4 frames con retroceso en frame 3)
          if (bot.isRifleShooting) {
            if (bot.fsm === PlayerFSMState.KnockedDown || bot.fsm === PlayerFSMState.Hitstun || !bot.isAlive) {
              bot.isRifleShooting = false;
              bot.rifleAnimFrame = 0;
              bot.rifleAnimTimer = 0;
              s.p2Controller.isShootingRifle = false;
            } else {
              s.p2Controller.isShootingRifle = true;
              if (moveDir !== 0) {
                bot.facingRight = moveDir > 0;
                s.p2Controller.facingRight = bot.facingRight;
              }

              bot.rifleAnimTimer = (bot.rifleAnimTimer || 0) + 1;
              if (bot.rifleAnimTimer >= 4) {
                bot.rifleAnimTimer = 0;
                bot.rifleAnimFrame = (bot.rifleAnimFrame || 0) + 1;
              }

              // Para Gymrat y Santa P2: bala en Frame 2 (idx 1), retroceso en Frame 3 (idx 2)
              if (s.botFaction === BotFaction.Gymrat || s.botFaction === BotFaction.Santa) {
                if (bot.rifleAnimFrame === 1 && !bot.rifleHasFired) {
                  bot.rifleHasFired = true;
                  const wpn = getWeapon(bot.equippedWeapon);
                  const dir = bot.facingRight ? 1 : -1;
                  const muzzleX = bot.x + dir * 36;
                  const muzzleY = bot.y - 7;
                  emitWeaponFire(bot, muzzleX, muzzleY, s.p2Controller, wpn.color);
                } else if (bot.rifleAnimFrame === 2 && !bot.rifleHasRecoilApplied) {
                  bot.rifleHasRecoilApplied = true;
                  const kickDir = bot.facingRight ? -1 : 1;
                  bot.x += kickDir * 5;
                  bot.velocityX += kickDir * 120;
                  if (s.p2Controller) {
                    s.p2Controller.vx += kickDir * 120;
                    s.p2Controller.setPosition(bot.x, bot.y);
                  }
                }
              }

              if ((bot.rifleAnimFrame ?? 0) >= 4) {
                const isAuto =
                  bot.equippedWeapon === WeaponType.M60 ||
                  bot.equippedWeapon === WeaponType.Assault ||
                  bot.equippedWeapon === WeaponType.Rifle ||
                  bot.equippedWeapon === WeaponType.TommyGun ||
                  bot.equippedWeapon === WeaponType.SMG ||
                  bot.equippedWeapon === WeaponType.Carbine ||
                  bot.equippedWeapon === WeaponType.MP50;
                const kHeld = isAnyPressed(keys, p2Bindings.fire);

                if (isAuto && kHeld && bot.ammo > 0 && bot.attackCooldown <= 0) {
                  bot.rifleAnimFrame = 0;
                  bot.rifleAnimTimer = 0;
                  bot.rifleHasRecoilApplied = false;

                  if (s.botFaction === BotFaction.Gymrat || s.botFaction === BotFaction.Santa) {
                    bot.rifleHasFired = false;
                    bot.ammo--;
                    const wpn = getWeapon(bot.equippedWeapon);
                    bot.attackCooldown = Math.max(wpn.cooldownTicks, 8);
                  } else {
                    bot.ammo--;
                    const wpn = getWeapon(bot.equippedWeapon);
                    bot.attackCooldown = Math.max(wpn.cooldownTicks, 8);
                    const dir = (bot.aimFacingRight ?? bot.facingRight) ? 1 : -1;
                    const muzzleX = bot.x + dir * 32;
                    const muzzleY = bot.y - 7;
                    emitWeaponFire(bot, muzzleX, muzzleY, s.p2Controller, wpn.color);
                  }
                } else {
                  bot.isRifleShooting = false;
                  bot.rifleAnimFrame = 0;
                  bot.rifleAnimTimer = 0;
                  bot.rifleHasFired = false;
                  bot.rifleHasRecoilApplied = false;
                  s.p2Controller.isShootingRifle = false;
                  bot.equipState =
                    bot.isAiming || (bot.hasLockedAim && !shouldReleaseLockedAim(bot))
                      ? 'aiming'
                      : 'holstered';
                  if (bot.fsm === PlayerFSMState.RangedFire) {
                    bot.fsm = PlayerFSMState.Idle;
                  }
                }
              }
            }
          } else if (s.p2Controller) {
            s.p2Controller.isShootingRifle = false;
          }

          // Lanzamiento (throw_up - 5 frames, liberación en frame 2)
          if (bot.isThrowing) {
            if (bot.fsm === PlayerFSMState.KnockedDown || bot.fsm === PlayerFSMState.Hitstun || !bot.isAlive) {
              bot.isThrowing = false;
              bot.throwAnimFrame = 0;
              bot.throwAnimTimer = 0;
              bot.throwHasReleased = false;
              s.p2Controller.isThrowing = false;
            } else {
              s.p2Controller.isThrowing = true;
              bot.velocityX = 0;
              s.p2Controller.vx = 0;
              s.p2Controller.state = ControllerState.Idle;

              if (moveDir !== 0) {
                bot.facingRight = moveDir > 0;
                s.p2Controller.facingRight = bot.facingRight;
              }

              const botIsSanta = bot.faction === BotFaction.Santa || bot.name.toUpperCase().includes('SANTA');
              const botReleaseFrame = s.botSheetConfig?.throwUpReleaseFrame ?? (botIsSanta ? 3 : 2);
              if (bot.throwAnimFrame === botReleaseFrame && !bot.throwHasReleased) {
                bot.throwHasReleased = true;

                const dir = bot.facingRight ? 1 : -1;
                const launchX = bot.x + dir * (botIsSanta ? 30 : 26);
                const launchY = bot.y - (botIsSanta ? 24 : 14);
                const inheritedInertia = bot.throwInitialInertia || 0;
                const wType = bot.equippedWeapon;
                const isThrowableNow = isThrowableWeapon(wType);

                if (isThrowableNow) {
                  bot.ammo--;
                  const wpn = getWeapon(wType);

                  if (wType === WeaponType.Grenade) {
                    const gCfg = GRENADE_DATABASE[GrenadeType.Frag];
                    sounds.playGunshot('grenade');
                    s.projectiles.push({
                      id: s.nextEntityId++,
                      x: launchX,
                      y: launchY,
                      vx: dir * 440 + inheritedInertia,
                      vy: -300,
                      damage: (wpn.damage || 50) * bot.damageDealtModifier,
                      onFireDuration: 0,
                      explosionRadius: wpn.explosionRadius || 40,
                      shooterId: bot.id,
                      weaponType: WeaponType.Grenade,
                      pelletCount: 1,
                      lifeTicks: 0,
                      maxLifeTicks: 180,
                      isGrenade: true,
                      isThrowable: true,
                      grenadeType: GrenadeType.Frag,
                      rotation: 0,
                      rotationSpeed: dir * 0.25,
                      color: gCfg.color,
                    });
                  } else if (wType === WeaponType.Molotov) {
                    const gCfg = GRENADE_DATABASE[GrenadeType.Molotov];
                    sounds.playGunshot('grenade');
                    s.projectiles.push({
                      id: s.nextEntityId++,
                      x: launchX,
                      y: launchY,
                      vx: dir * 390 + inheritedInertia,
                      vy: -270,
                      damage: gCfg.damage * bot.damageDealtModifier,
                      onFireDuration: gCfg.burnDurationTicks || 240,
                      explosionRadius: gCfg.explosionRadius,
                      shooterId: bot.id,
                      weaponType: WeaponType.Molotov,
                      pelletCount: 1,
                      lifeTicks: 0,
                      maxLifeTicks: 70,
                      isGrenade: true,
                      isMolotov: true,
                      isThrowable: true,
                      grenadeType: GrenadeType.Molotov,
                      rotation: 0,
                      rotationSpeed: dir * 0.28,
                      color: gCfg.color,
                    });
                  } else if (wType === WeaponType.C4) {
                    sounds.playGunshot('grenade');
                    s.projectiles.push({
                      id: s.nextEntityId++,
                      x: launchX,
                      y: launchY,
                      vx: dir * 350 + inheritedInertia,
                      vy: -240,
                      damage: (wpn.damage || 80) * bot.damageDealtModifier,
                      onFireDuration: 0,
                      explosionRadius: wpn.explosionRadius || 50,
                      shooterId: bot.id,
                      weaponType: WeaponType.C4,
                      pelletCount: 1,
                      lifeTicks: 0,
                      maxLifeTicks: 3600,
                      isGrenade: true,
                      isThrowable: true,
                      rotation: 0,
                      rotationSpeed: dir * 0.18,
                      color: '#ef4444',
                    });
                  } else if (wType === WeaponType.Mine) {
                    sounds.playPickup();
                    s.projectiles.push({
                      id: s.nextEntityId++,
                      x: launchX,
                      y: launchY,
                      vx: dir * 280 + inheritedInertia,
                      vy: -180,
                      damage: (wpn.damage || 60) * bot.damageDealtModifier,
                      onFireDuration: 0,
                      explosionRadius: wpn.explosionRadius || 30,
                      shooterId: bot.id,
                      weaponType: WeaponType.Mine,
                      pelletCount: 1,
                      lifeTicks: 0,
                      maxLifeTicks: 1800,
                      isGrenade: true,
                      isThrowable: true,
                      rotation: 0,
                      rotationSpeed: dir * 0.12,
                      color: '#f59e0b',
                    });
                  } else if (wType === WeaponType.Baseball) {
                    sounds.playPunch();
                    s.projectiles.push({
                      id: s.nextEntityId++,
                      x: launchX,
                      y: launchY,
                      vx: dir * 650 + inheritedInertia,
                      vy: -140,
                      damage: (wpn.damage || 2) * bot.damageDealtModifier,
                      onFireDuration: 0,
                      explosionRadius: 0,
                      shooterId: bot.id,
                      weaponType: WeaponType.Baseball,
                      pelletCount: 1,
                      lifeTicks: 0,
                      maxLifeTicks: 140,
                      isGrenade: true,
                      isThrowable: true,
                      stunTicks: wpn.stunTicks || 30,
                      bounceCount: 0,
                      maxBounces: 3,
                      rotation: 0,
                      rotationSpeed: dir * 0.45,
                      color: '#f8fafc',
                    });
                  }

                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: `¡${wpn.name}! (${bot.ammo} rest.)`,
                    x: bot.x,
                    y: bot.y - 32,
                    color: wpn.color || '#38bdf8',
                    life: 30,
                  });
                } else {
                  const thrownType = consumeGrenade(inst.grenades);
                  if (thrownType) {
                    sounds.playGunshot('grenade');
                    const gCfg = GRENADE_DATABASE[thrownType];
                    s.projectiles.push({
                      id: s.nextEntityId++,
                      x: launchX,
                      y: launchY,
                      vx: dir * 420 + inheritedInertia,
                      vy: -310,
                      damage: gCfg.damage * bot.damageDealtModifier,
                      onFireDuration: gCfg.burnDurationTicks || 0,
                      explosionRadius: gCfg.explosionRadius,
                      shooterId: bot.id,
                      weaponType: WeaponType.Grenade,
                      pelletCount: 1,
                      lifeTicks: 0,
                      maxLifeTicks: gCfg.fuseTicks || 85,
                      isGrenade: true,
                      isMolotov: thrownType === GrenadeType.Molotov,
                      isThrowable: true,
                      grenadeType: thrownType,
                      rotation: 0,
                      rotationSpeed: dir * 0.24,
                      color: gCfg.color,
                    });

                    s.floatingTexts.push({
                      id: s.nextEntityId++,
                      text: `¡${gCfg.shortName}! (${inst.grenades.ammo[thrownType]} rest.)`,
                      x: bot.x,
                      y: bot.y - 32,
                      color: gCfg.color,
                      life: 30,
                    });
                  }
                }
              }

              bot.throwAnimTimer = (bot.throwAnimTimer || 0) + 1;
              if (bot.throwAnimTimer >= 4) {
                bot.throwAnimTimer = 0;
                bot.throwAnimFrame = (bot.throwAnimFrame || 0) + 1;

                if (bot.throwAnimFrame >= 5) {
                  bot.isThrowing = false;
                  bot.throwAnimFrame = 0;
                  bot.throwAnimTimer = 0;
                  bot.throwHasReleased = false;
                  s.p2Controller.isThrowing = false;

                  if (isThrowableWeapon(bot.equippedWeapon) && bot.ammo <= 0) {
                    bot.equippedWeapon = WeaponType.Fists;
                    bot.characterState = 'desarmado';
                    bot.weaponState = 'desarmado';
                  }

                  if (bot.fsm === PlayerFSMState.MeleeAttack) {
                    bot.fsm = PlayerFSMState.Idle;
                  }
                }
              }
            }
          } else if (s.p2Controller) {
            s.p2Controller.isThrowing = false;
          }

          // Combo melee desarmado (Puños / Patada / Uppercut)
          if (bot.comboWindowTicks > 0) {
            bot.comboWindowTicks--;
            if (bot.comboWindowTicks <= 0 && !bot.isMeleeComboAttacking) {
              bot.comboStep = 0;
              bot.meleeComboStep = 0;
            }
          }

          if (bot.isMeleeComboAttacking) {
            const p2UnarmedSpec = resolveNinjaUnarmedAnimSpec({
              charPrefix:
                (s.botFaction === BotFaction.Santa || bot.name.toUpperCase().includes('SANTA'))
                  ? 'santaclo_'
                  : (s.botFaction === BotFaction.Gymrat || bot.name.toUpperCase().includes('GYMRAT'))
                  ? 'gymrat_'
                  : 'ninja_',
              faction: bot.faction ?? s.botFaction,
              fighterName: bot.name,
              hasUnarmedSheetLoaded: !!(s.ninjaUnarmedAttackSheet && s.ninjaUnarmedAttackSheet.complete && s.ninjaUnarmedAttackSheet.naturalWidth > 0),
            });

            if (!p2UnarmedSpec.isUniqueUnarmed || bot.meleeAnimFrame < 1 || bot.meleeAnimFrame > 3) {
              bot.velocityX = 0;
              s.p2Controller.vx = 0;
            }
            s.p2Controller.state = ControllerState.Idle;
            bot.fsm = PlayerFSMState.MeleeAttack;

            if (USE_LEGACY_SINGLE_UNARMED && p2UnarmedSpec.isUniqueUnarmed) {
              bot.meleeAnimTimer++;
              const ticksPerFrame = getFrameDuration(p2UnarmedSpec.metaKey, bot.meleeAnimFrame, 3);
              if (bot.meleeAnimTimer >= ticksPerFrame) {
                bot.meleeAnimTimer = 0;
                bot.meleeAnimFrame++;

                const dashVx = computeNinjaUnarmedDashVelocity(bot.meleeAnimFrame, bot.facingRight);
                s.p2Controller.vx = dashVx;
                bot.velocityX = dashVx;

                const dir = bot.facingRight ? 1 : -1;
                if (bot.meleeAnimFrame === 1) {
                  bot.meleeHasHit = false;
                  addSparks(bot.x + dir * 28, bot.y - 6, '#fb923c', 6);
                } else if (bot.meleeAnimFrame === 2) {
                  bot.meleeHasHit = false;
                  addSparks(bot.x + dir * 36, bot.y - 10, '#fff7ed', 8);
                  addSparks(bot.x + dir * 40, bot.y - 8, '#fb923c', 10);
                } else if (bot.meleeAnimFrame === 4) {
                  addSparks(bot.x + dir * 10, bot.y + 30, '#fb923c', 6);
                  addSparks(bot.x - dir * 8, bot.y + 30, '#94a3b8', 6);
                }

                if (bot.meleeAnimFrame >= p2UnarmedSpec.totalFrames) {
                  if (bot.comboBuffered) {
                    bot.meleeAnimFrame = 0;
                    bot.meleeAnimTimer = 0;
                    bot.meleeHasHit = false;
                    bot.comboBuffered = false;
                    s.p2Controller.vx = 0;
                    bot.velocityX = 0;
                    sounds.playNinjaUnarmedRush();
                  } else {
                    bot.isMeleeComboAttacking = false;
                    bot.meleeAnimFrame = 0;
                    bot.meleeComboStep = 0;
                    bot.comboStep = 0;
                    bot.comboBuffered = false;
                    bot.comboWindowTicks = 0;
                    bot.fsm = PlayerFSMState.Idle;
                    s.p2Controller.vx = 0;
                    bot.velocityX = 0;
                  }
                }
              }

              if (!bot.meleeHasHit && (bot.meleeAnimFrame === 1 || bot.meleeAnimFrame === 2)) {
                bot.meleeHasHit = true;
                const hitProfile = getNinjaUnarmedHitProfile(bot.meleeAnimFrame);
                resolveMeleeHits(s, bot, {
                  reachX: hitProfile.reachX,
                  reachY: hitProfile.reachY,
                  baseDamage: hitProfile.baseDamage,
                  kbX: hitProfile.kbX,
                  kbY: hitProfile.kbY,
                  stunTicks: hitProfile.stunTicks,
                  hitStop: hitProfile.hitStop,
                  screenShake: hitProfile.screenShake,
                  causedKnockdown: hitProfile.causedKnockdown,
                  guardBreak: hitProfile.guardBreak,
                  floatingTextPrefix: hitProfile.prefix,
                });
                addSparks(bot.x + p2FacingDir * (hitProfile.reachX * 0.55), bot.y - 6, hitProfile.sparkColor, 12);
                if (bot.meleeAnimFrame === 2) {
                  addSparks(bot.x + p2FacingDir * (hitProfile.reachX * 0.6), bot.y - 8, '#fb923c', 10);
                }

                s.crates.forEach((c) => {
                  if (Math.hypot(bot.x + p2FacingDir * 28 - (c.x + c.w / 2), bot.y - (c.y + c.h / 2)) < 48) {
                    c.health -= bot.meleeAnimFrame === 2 ? 24 : 14;
                    c.vx = p2FacingDir * 290;
                    sounds.playHit();
                    addSparks(c.x + 16, c.y + 16, '#fb923c', 10);
                  }
                });

                s.barrels.forEach((b) => {
                  if (Math.hypot(bot.x + p2FacingDir * 28 - (b.x + b.w / 2), bot.y - (b.y + b.h / 2)) < 48) {
                    b.health -= bot.meleeAnimFrame === 2 ? 22 : 12;
                    b.vx = p2FacingDir * 330;
                    sounds.playHit();
                    addSparks(b.x + 12, b.y + 16, '#ef4444', 10);
                  }
                });
              }
            } else {
              bot.meleeAnimTimer++;
              if (bot.meleeAnimTimer >= 3) {
                bot.meleeAnimTimer = 0;
                bot.meleeAnimFrame++;

                if (bot.comboBuffered && bot.meleeAnimFrame >= 4 && bot.meleeComboStep < 2) {
                  bot.meleeComboStep++;
                  bot.comboStep = bot.meleeComboStep;
                  bot.meleeAnimFrame = 0;
                  bot.meleeAnimTimer = 0;
                  bot.meleeHasHit = false;
                  bot.comboBuffered = false;
                  bot.comboWindowTicks = 34;
                  sounds.playPunch();
                } else if (bot.meleeAnimFrame >= 6) {
                  if (bot.comboBuffered && bot.meleeComboStep < 2) {
                    bot.meleeComboStep++;
                    bot.comboStep = bot.meleeComboStep;
                    bot.meleeAnimFrame = 0;
                    bot.meleeAnimTimer = 0;
                    bot.meleeHasHit = false;
                    bot.comboBuffered = false;
                    bot.comboWindowTicks = 34;
                    sounds.playPunch();
                  } else {
                    bot.isMeleeComboAttacking = false;
                    bot.meleeAnimFrame = 0;
                    bot.fsm = PlayerFSMState.Idle;

                    if (bot.meleeComboStep >= 2) {
                      bot.comboStep = 0;
                      bot.comboWindowTicks = 0;
                      bot.meleeComboStep = 0;
                    } else {
                      bot.comboStep = bot.meleeComboStep + 1;
                      bot.comboWindowTicks = 24;
                    }
                  }
                }
              }

              if (!bot.meleeHasHit && bot.meleeAnimFrame >= 2 && bot.meleeAnimFrame <= 3) {
                bot.meleeHasHit = true;
                const hitReach = 50;

                if (bot.meleeComboStep === 0) {
                  resolveMeleeHits(s, bot, {
                    reachX: hitReach,
                    reachY: 32,
                    baseDamage: 12,
                    kbX: 110,
                    stunTicks: GameConstants.HitstunTicksLight,
                    screenShake: 5,
                    floatingTextPrefix: '¡PUÑETAZO J2! ',
                  });
                } else if (bot.meleeComboStep === 1) {
                  resolveMeleeHits(s, bot, {
                    reachX: hitReach,
                    reachY: 32,
                    baseDamage: 18,
                    kbX: 200,
                    stunTicks: GameConstants.HitstunTicksLight,
                    screenShake: 8,
                    floatingTextPrefix: '¡PATADA J2! ',
                  });
                } else {
                  resolveMeleeHits(s, bot, {
                    reachX: hitReach,
                    reachY: 32,
                    baseDamage: 28,
                    kbX: 240,
                    kbY: -390,
                    causedKnockdown: true,
                    stunTicks: GameConstants.HitstunTicksStrong,
                    screenShake: 14,
                    floatingTextPrefix: '¡UPPERCUT J2! ',
                  });
                  sounds.playHeavySmash();
                }

                s.crates.forEach((c) => {
                  if (Math.hypot(bot.x + p2FacingDir * 26 - (c.x + c.w / 2), bot.y - (c.y + c.h / 2)) < 44) {
                    const cDmg = bot.meleeComboStep === 2 ? 30 : bot.meleeComboStep === 1 ? 20 : 12;
                    c.health -= cDmg;
                    c.vx = p2FacingDir * 280;
                    sounds.playHit();
                    addSparks(c.x + 16, c.y + 16, '#d97706', 10);
                  }
                });

                s.barrels.forEach((b) => {
                  if (Math.hypot(bot.x + p2FacingDir * 26 - (b.x + b.w / 2), bot.y - (b.y + b.h / 2)) < 44) {
                    const bDmg = bot.meleeComboStep === 2 ? 25 : bot.meleeComboStep === 1 ? 16 : 10;
                    b.health -= bDmg;
                    b.vx = p2FacingDir * 320;
                    sounds.playHit();
                    addSparks(b.x + 12, b.y + 16, '#ef4444', 10);
                  }
                });
              }
            }
          }

          if (bot.isSliding) {
            bot.slideTicks--;
            if (bot.slideTicks <= 0) {
              bot.isSliding = false;
            }
          }

          // Armas de fuego pesadas no rifle/pistola (ej. Bazooka, Shotgun, Flamethrower)
          if (
            firePressed &&
            bot.attackCooldown <= 0 &&
            bot.equippedWeapon !== WeaponType.Fists &&
            bot.ammo > 0 &&
            bot.fsm !== PlayerFSMState.Roll
          ) {
            const wpn = getWeapon(bot.equippedWeapon);
            if (wpn.category === 'Firearm' && !isPistol && !isRifle) {
              bot.attackCooldown = wpn.cooldownTicks;
              bot.ammo--;
              PlayerFSM.tryTransition(bot, PlayerFSMState.RangedFire);

              const dir = bot.facingRight ? 1 : -1;
              const muzzleX = bot.x + dir * 28;
              const muzzleY = bot.y - 6;
              emitWeaponFire(bot, muzzleX, muzzleY, inst.controller || s.p2Controller, '#f87171');
            }
          }
        } else {
          // IA DE COMBATE (BOT RIVAL vsBOT / MULTI-BOT)
          // P-D1: Selección y fijación de objetivo dinámico por bot (reevalúa cada 30 ticks)
          const target = pickTarget(inst, allFighters) || p1;

          const selectedWorldWeapon = selectBestWorldWeaponForBot(
            bot.faction ?? BotFaction.Thug,
            bot.equippedWeapon,
            bot.ammo,
            bot.x,
            bot.y,
            s.worldWeapons
          );
          const nearestWpnDist = selectedWorldWeapon ? selectedWorldWeapon.dist : 9999;
          const nearestWpnPos = selectedWorldWeapon
            ? { x: selectedWorldWeapon.pickup.x, y: selectedWorldWeapon.pickup.y }
            : null;
          const nearestWpnType = selectedWorldWeapon
            ? selectedWorldWeapon.pickup.weaponType
            : null;

          // P-D1: Esquivar solo proyectiles con vector de velocidad dirigido hacia el bot
          let projIncoming = false;
          for (const pr of s.projectiles) {
            if (pr.shooterId !== bot.id && isProjectileThreatening(bot, pr)) {
              projIncoming = true;
              break;
            }
          }

          // Aliados vivos del mismo equipo persiguiendo al mismo objetivo (para flanqueo / anti-apilamiento)
          const allyBots = s.bots
            .filter(
              (other) =>
                other.id !== inst.id &&
                other.state.isAlive &&
                isSameTeam(inst.id, other.id) &&
                (!other.currentTargetId || !target || other.currentTargetId === target.id)
            )
            .map((other) => other.state);

          const isScriptedPractice = gameMode === 'practice' && practiceBotModeRef.current !== 'aggressive';
          const aiState = isScriptedPractice
            ? BotAIState.Idle
            : BotAI.evaluate(bot, inst.ai, target, projIncoming, nearestWpnDist, {
                platforms: s.platforms,
                nearestWeaponType: nearestWpnType,
                worldWeapons: s.worldWeapons,
                hazards: s.worldConfig.hazards,
                activeHazards: { barrels: s.barrels, presses: s.presses },
                allyBots,
              });
          const aiParalyzed = (bot.paralysisTicks || 0) > 0;
          let botInput = aiParalyzed || inst.quiet || isScriptedPractice
            ? {
                moveX: 0,
                jump: false,
                crouch: false,
                melee: false,
                fire: false,
                aimFacingRight: Math.abs(p1.x - bot.x) >= 12 ? p1.x >= bot.x : bot.facingRight,
                aimAngle: 0,
                throwGrenade: false,
              }
            : BotAI.computeInput(bot, inst.ai, target, aiState, nearestWpnPos, s.platforms);
          if (aiParalyzed) {
            bot.velocityX = 0;
          }

          // Control y FSM Adaptativa del Dummy en MODO PRÁCTICA (Gimnasio)
          if (gameMode === 'practice') {
            const pMode = practiceBotModeRef.current;
            if (pMode === 'quiet') {
              // Bot Quieto: inmóvil, orientado al jugador sin vibrar al superponerse
              const faceRight = Math.abs(p1.x - bot.x) >= 12 ? p1.x >= bot.x : bot.facingRight;
              botInput = {
                moveX: 0,
                jump: false,
                crouch: false,
                melee: false,
                fire: false,
                aimFacingRight: faceRight,
                aimAngle: 0,
                throwGrenade: false,
              };
              if (bot.fsm !== PlayerFSMState.Roll) bot.facingRight = faceRight;
            } else if (pMode === 'adaptive') {
              // FSM de Entrenamiento Adaptativo de 3 fases (sin rodados erráticos ni fusión con P1)
              trainingBotFsmTicksRef.current = (trainingBotFsmTicksRef.current + 1) % 660;
              const fTick = trainingBotFsmTicksRef.current;

              if (fTick < 200) {
                const moveDir = bot.x > 700 ? -0.7 : bot.x < 520 ? 0.7 : (bot.facingRight ? 0.7 : -0.7);
                botInput = {
                  moveX: moveDir,
                  jump: false,
                  crouch: false,
                  melee: false,
                  fire: false,
                  aimFacingRight: moveDir > 0,
                  aimAngle: 0,
                  throwGrenade: false,
                };
                if (bot.fsm !== PlayerFSMState.Roll) bot.facingRight = moveDir > 0;
              } else if (fTick < 400) {
                const faceRight = Math.abs(p1.x - bot.x) >= 12 ? p1.x >= bot.x : bot.facingRight;
                botInput = {
                  moveX: 0,
                  jump: false,
                  crouch: false,
                  melee: false,
                  fire: false,
                  aimFacingRight: faceRight,
                  aimAngle: 0,
                  throwGrenade: false,
                };
                if (bot.fsm !== PlayerFSMState.Roll) bot.facingRight = faceRight;
              } else {
                const dxP1 = p1.x - bot.x;
                const distToP1 = Math.abs(dxP1);
                const faceRight = distToP1 >= 12 ? dxP1 >= 0 : bot.facingRight;
                if (bot.fsm !== PlayerFSMState.Roll) bot.facingRight = faceRight;
                if (distToP1 < 26) {
                  // Mantener separación mínima de sparring para no fusionarse ni vibrar sobre P1
                  botInput = {
                    moveX: dxP1 >= 0 ? -0.45 : 0.45,
                    jump: false,
                    crouch: false,
                    melee: false,
                    fire: false,
                    aimFacingRight: faceRight,
                    aimAngle: 0,
                    throwGrenade: false,
                  };
                } else if (distToP1 > 48) {
                  botInput = {
                    moveX: faceRight ? 0.6 : -0.6,
                    jump: false,
                    crouch: false,
                    melee: false,
                    fire: false,
                    aimFacingRight: faceRight,
                    aimAngle: 0,
                    throwGrenade: false,
                  };
                } else {
                  const shouldMelee = (fTick % 85 === 0) && bot.attackCooldown <= 0;
                  botInput = {
                    moveX: 0,
                    jump: false,
                    crouch: false,
                    melee: shouldMelee,
                    fire: false,
                    aimFacingRight: faceRight,
                    aimAngle: 0,
                    throwGrenade: false,
                  };
                  if (shouldMelee) {
                    bot.attackCooldown = 60;
                    s.floatingTexts.push({
                      id: s.nextEntityId++,
                      text: '¡GOLPE DE PRÁCTICA! (ESQUIVA)',
                      x: bot.x,
                      y: bot.y - 35,
                      color: '#facc15',
                      life: 35,
                    });
                  }
                }
              }
            }
          }

          inst.lastInput = {
            melee: !!botInput.melee,
            fire: !!botInput.fire,
            distToTarget: target ? Math.round(Math.hypot(target.x - bot.x, target.y - bot.y)) : undefined,
          };

          if ((inst.quiet || (gameMode === 'practice' && practiceBotModeRef.current === 'quiet')) && bot.onGround && bot.fsm !== PlayerFSMState.KnockedDown && bot.fsm !== PlayerFSMState.GetUp && bot.fsm !== PlayerFSMState.Hitstun) {
            bot.velocityX = 0;
            if (bot.fsm === PlayerFSMState.Run || bot.fsm === PlayerFSMState.Walk) {
              PlayerFSM.tryTransition(bot, PlayerFSMState.Idle);
            }
          }

          // Salto de ayuda si el bot choca contra un escalón del terreno mientras corre
          // (NUNCA disparar si hay CUALQUIER luchador vivo cerca al mismo nivel para evitar pogo-jump multi-bot)
          let fighterNearSameLevel = false;
          for (let fi = 0; fi < allFighters.length; fi++) {
            const other = allFighters[fi];
            if (other.id === bot.id || !other.isAlive) continue;
            if (Math.abs(other.x - bot.x) < 95 && Math.abs(other.y - bot.y) < 48) {
              fighterNearSameLevel = true;
              break;
            }
          }
          if (
            bot.onGround &&
            inst.ai.jumpCooldown <= 0 &&
            !fighterNearSameLevel &&
            Math.abs(botInput.moveX) > 0.4 &&
            Math.abs(bot.velocityX) < 25 &&
            (aiState === BotAIState.Chase || aiState === BotAIState.Pickup)
          ) {
            botInput.jump = true;
            inst.ai.jumpCooldown = 65;
          }

          // Recuperación activa de derribo para bot IA
          if (bot.fsm === PlayerFSMState.KnockedDown && bot.stateTicks >= 8) {
            if (botInput.crouch && bot.onGround) {
              PlayerFSM.tryTransition(bot, PlayerFSMState.Roll);
              bot.rollTicks = GameConstants.RollDurationTicks;
              bot.invulnerabilityTicks = 20;
              sounds.playRoll();
            } else if (botInput.jump && bot.onGround) {
              PlayerFSM.tryTransition(bot, PlayerFSMState.Jump);
              bot.velocityY = GameConstants.JumpVelocity;
              bot.invulnerabilityTicks = 16;
              sounds.playJump();
            } else if (Math.abs(botInput.moveX) > 0.2 || bot.stateTicks >= 18) {
              PlayerFSM.tryTransition(bot, PlayerFSMState.Idle);
              bot.invulnerabilityTicks = 18;
              addSparks(bot.x, bot.y + 12, '#ef4444', 8);
            }
          }

          // Sincronizar puntería en 2 ejes del bot (fix crítico: evita disparar hacia atrás y unifica puntero moderno)
          bot.aimFacingRight = botInput.aimFacingRight;
          const botHoldingFirearm =
            bot.equippedWeapon !== WeaponType.Fists &&
            getWeapon(bot.equippedWeapon).category === 'Firearm' &&
            bot.ammo > 0;
          const botCanShowAim =
            !inst.quiet &&
            !aiParalyzed &&
            !isScriptedPractice &&
            bot.isAlive &&
            bot.fsm !== PlayerFSMState.Roll &&
            bot.rollTicks <= 0 &&
            bot.fsm !== PlayerFSMState.KnockedDown &&
            bot.fsm !== PlayerFSMState.GetUp &&
            bot.fsm !== PlayerFSMState.Hitstun &&
            !bot.isThrowing &&
            botHoldingFirearm &&
            (inst.ai.hasLineOfSight || Boolean(inst.ai.barrelTarget));
          bot.isAiming = Boolean(
            botCanShowAim &&
              target &&
              target.isAlive &&
              (botInput.isAiming !== undefined
                ? botInput.isAiming
                : aiState === BotAIState.Strafe || aiState === BotAIState.Cover || botInput.fire)
          );
          bot.aimAngle = botInput.fire
            ? botInput.aimAngle
            : bot.isAiming
            ? (botInput.smoothedAimAngle ?? inst.ai.smoothedAimAngle)
            : 0;

          // Guardia / bloqueo táctico CQC (Police, MetroCop, Agent, Soldier)
          if (
            botInput.block &&
            bot.isAlive &&
            bot.onGround &&
            bot.fsm !== PlayerFSMState.Roll &&
            bot.fsm !== PlayerFSMState.KnockedDown &&
            bot.fsm !== PlayerFSMState.GetUp &&
            bot.fsm !== PlayerFSMState.Hitstun
          ) {
            bot.weaponGuardTicks = Math.max(bot.weaponGuardTicks || 0, 10);
            bot.isAiming = false;
          }

          // Manejo táctico de agacharse / rodar (esquiva real y recogida en el suelo)
          if (
            botInput.crouch &&
            bot.onGround &&
            bot.fsm !== PlayerFSMState.Roll &&
            bot.fsm !== PlayerFSMState.KnockedDown &&
            bot.fsm !== PlayerFSMState.GetUp &&
            bot.fsm !== PlayerFSMState.Hitstun
          ) {
            if (aiState === BotAIState.Dodge && Math.abs(botInput.moveX) > 0.25) {
              PlayerFSM.tryTransition(bot, PlayerFSMState.Roll);
              bot.rollTicks = GameConstants.RollDurationTicks;
              bot.invulnerabilityTicks = 16;
              bot.isAiming = false;
              bot.facingRight = botInput.moveX > 0;
              sounds.playRoll();
            } else if (bot.fsm !== PlayerFSMState.MeleeAttack) {
              PlayerFSM.tryTransition(bot, PlayerFSMState.Crouch);
            }
          } else if (!botInput.crouch && bot.fsm === PlayerFSMState.Crouch) {
            PlayerFSM.tryTransition(bot, PlayerFSMState.Idle);
          }

          const botSpeed = GameConstants.RunSpeed * bot.speedModifier;
          if (
            Math.abs(botInput.moveX) > 0.05 &&
            bot.fsm !== PlayerFSMState.Roll &&
            bot.fsm !== PlayerFSMState.Crouch &&
            bot.fsm !== PlayerFSMState.KnockedDown &&
            bot.fsm !== PlayerFSMState.GetUp &&
            bot.fsm !== PlayerFSMState.Hitstun
          ) {
            bot.velocityX = botInput.moveX * botSpeed;
            bot.facingRight = botInput.moveX > 0;
            if (bot.onGround) PlayerFSM.tryTransition(bot, PlayerFSMState.Run);
          } else if (bot.fsm !== PlayerFSMState.Roll) {
            bot.velocityX *= GameConstants.GroundFriction;
            if (bot.onGround && Math.abs(bot.velocityX) < 5) {
              bot.velocityX = 0;
              if (bot.fsm === PlayerFSMState.Run) PlayerFSM.tryTransition(bot, PlayerFSMState.Idle);
            }
          }

          // En Attack, Strafe, Cover o disparo activo, orientar siempre hacia el objetivo (con histéresis y sin invertir en Roll)
          if (
            target &&
            bot.fsm !== PlayerFSMState.Roll &&
            (aiState === BotAIState.Attack ||
              aiState === BotAIState.Strafe ||
              aiState === BotAIState.Cover ||
              botInput.fire ||
              botInput.melee ||
              botInput.throwGrenade)
          ) {
            const aimTargetX = inst.ai.barrelTarget ? inst.ai.barrelTarget.x : target.x;
            const dx = aimTargetX - bot.x;
            if (Math.abs(dx) >= 12) {
              bot.aimFacingRight = dx >= 0;
              bot.facingRight = bot.aimFacingRight;
            }
          }

          // Bot Jump (Arcade: sin restricción de estamina, igual que P1)
          if (
            botInput.jump &&
            (bot.onGround || bot.coyoteTicks > 0) &&
            bot.fsm !== PlayerFSMState.Roll &&
            bot.fsm !== PlayerFSMState.KnockedDown
          ) {
            bot.velocityY = GameConstants.JumpVelocity;
            bot.coyoteTicks = 0;
            PlayerFSM.tryTransition(bot, PlayerFSMState.Jump);
            sounds.playJump();
          }

          // ── COMBATE MELEE AVANZADO IA (vsBot) DIRIGIDO AL OBJETIVO ──
          const botFacingDir = bot.facingRight ? 1 : -1;
          const targetDist = Math.hypot(target.x - bot.x, target.y - bot.y);

          if (bot.isGrappling && bot.grabbedTargetId === target.id) {
            bot.grappleTicks++;
            target.x = bot.x + botFacingDir * 24;
            target.y = bot.y;
            target.velocityX = 0;
            target.velocityY = 0;
            target.isGrabbed = true;
            if (target.id === s.p1.id) {
              s.p1Controller.setPosition(target.x, target.y);
              s.p1Controller.vx = 0;
              s.p1Controller.vy = 0;
            } else {
              const tInst = s.bots.find((b) => b.id === target.id);
              if (tInst?.controller) {
                tInst.controller.setPosition(target.x, target.y);
                tInst.controller.vx = 0;
                tInst.controller.vy = 0;
              }
            }

            if (bot.grappleTicks >= 25) {
              sounds.playThrow();
              const throwDirX = target.x > 480 ? -1 : 1;
              const prevAlive = target.isAlive;
              const throwHit = CombatSystem.resolveThrow(bot, target, throwDirX, true);
              if (throwHit.didHit) {
                metricsRef.current.recordHit({
                  attackerId: bot.id,
                  victimId: target.id,
                  damage: throwHit.damageDealt,
                  isProjectile: false,
                  isMelee: true,
                  causedKnockdown: throwHit.causedKnockdown,
                  causedDeath: prevAlive && !target.isAlive,
                  weaponLabel: 'AGARRE',
                });
              }

              bot.isGrappling = false;
              bot.grabbedTargetId = null;
              target.isGrabbed = false;
              bot.attackCooldown = 30;
              s.screenShake = 10;
              addSparks(target.x, target.y, '#ef4444', 18);

              s.floatingTexts.push({
                id: s.nextEntityId++,
                text: `¡LANZAMIENTO BOT! -${Math.round(throwHit.damageDealt)}`,
                x: target.x,
                y: target.y - 35,
                color: '#ef4444',
                life: 38,
              });
            }
          } else if (
            botInput.melee &&
            bot.attackCooldown <= 0 &&
            (bot.fsm === PlayerFSMState.Idle ||
              bot.fsm === PlayerFSMState.Walk ||
              bot.fsm === PlayerFSMState.Run ||
              bot.fsm === PlayerFSMState.Crouch)
          ) {
            const botMastery = getBotWeaponMastery(
              bot.faction ?? BotFaction.Thug,
              bot.equippedWeapon
            );
            const botMeleeStyle = inst.ai.profile.meleeStyle;
            const withBotMasteryDmg = <T,>(fn: () => T): T => {
              if (!bot.isBot || botMastery.damageMult === 1) return fn();
              const prev = bot.damageDealtModifier;
              bot.damageDealtModifier = prev * botMastery.damageMult;
              try {
                return fn();
              } finally {
                bot.damageDealtModifier = prev;
              }
            };
            const computeStyleComboPause = () => {
              if (botMeleeStyle === 'relentless_swarm') return 0;
              if (botMeleeStyle === 'berserk_frenzy' || botMeleeStyle === 'colossus_smash') {
                return Math.max(3, Math.round(inst.ai.comboPauseTicks * 0.45));
              }
              return Math.max(4, Math.round(inst.ai.comboPauseTicks * botMastery.meleeCooldownMult));
            };

            const isTargetInvuln =
              target.invulnerabilityTicks > 0 ||
              (target.id === s.p1.id && s.p1Controller.isInvulnerable) ||
              (target.id === 2 && isTwoPlayerLocal && s.p2Controller.isInvulnerable);
            const canGrapple = targetDist < 38 && target.isAlive && !target.isGrabbed && !isTargetInvuln && bot.onGround;
            const canSlide =
              targetDist > 34 &&
              targetDist < 78 &&
              (Math.abs(bot.velocityX) > 90 || Boolean(botInput.preferSlide)) &&
              bot.onGround;
            const isHeavyBrawlerStyle =
              botMeleeStyle === 'colossus_smash' ||
              botMeleeStyle === 'berserk_frenzy' ||
              botMeleeStyle === 'juggernaut_smash';
            const canHeavySmash =
              target.fsm === PlayerFSMState.KnockedDown ||
              target.fsm === PlayerFSMState.Hitstun ||
              (isHeavyBrawlerStyle && targetDist < 66 && Math.random() < 0.34);

            const botRigbySlug = getBotSpriteSlug(bot.faction);
            const canStartBotMelee = !botRigbySlug || !bot.rigbyActionAnim;
            const resolveBotMeleeRigbyAnim = () => {
              const wpnInfo = getWeapon(bot.equippedWeapon);
              // Si el bot hace golpe melee de emergencia cargando un arma de fuego, usa puñetazo 'unarmed'
              if (wpnInfo && wpnInfo.category === 'Firearm') {
                return 'unarmed' as const;
              }
              return resolveBotRigbyAttackAnim(bot.equippedWeapon);
            };
            const slideChance = botInput.preferSlide ? 0.72 : 0.35;

            if (!canStartBotMelee) {
              // Espera a completar la secuencia Rigby2D en curso (cero daño fantasma)
            } else if (canGrapple && !botInput.preferSlide && Math.random() < 0.28) {
              bot.isGrappling = true;
              bot.grabbedTargetId = target.id;
              bot.grappleTicks = 0;
              target.isGrabbed = true;
              sounds.playGrapple();
              s.floatingTexts.push({
                id: s.nextEntityId++,
                text: '¡AGARRE BOT!',
                x: bot.x,
                y: bot.y - 30,
                color: '#f87171',
                life: 30,
              });
            } else if (canSlide && Math.random() < slideChance) {
              const isBladeBot = isBladeWeapon(bot.equippedWeapon);
              bot.isSliding = true;
              bot.slideTicks = 18;
              bot.attackCooldown = Math.max(
                12,
                Math.round((isBladeBot ? 25 : 30) * botMastery.meleeCooldownMult)
              );
              bot.velocityX = botFacingDir * (isBladeBot ? 460 : 430);
              if ((inst as any).controller) {
                (inst as any).controller.vx = bot.velocityX;
              }
              if (isBladeBot) {
                sounds.playSwordSwing();
                sounds.playSlide();
              } else {
                sounds.playSlide();
              }
              PlayerFSM.tryTransition(bot, PlayerFSMState.CrouchSlide);
              addSparks(bot.x, bot.y + 16, isBladeBot ? '#e0f2fe' : '#94a3b8', 14);

              if (botRigbySlug) {
                bot.rigbyActionAnim = resolveBotMeleeRigbyAnim();
                bot.rigbyActionElapsed = 0;
                bot.rigbyPendingAction = {
                  kind: 'melee_slide',
                  triggered: false,
                  targetId: target.id,
                  isBlade: isBladeBot,
                };
              } else if (isBladeBot) {
                const prevAlive = target.isAlive;
                const slideHit = withBotMasteryDmg(() => CombatSystem.resolveBladeDashSlash(bot, target));
                if (slideHit.didHit) {
                  metricsRef.current.recordHit({
                    attackerId: bot.id,
                    victimId: target.id,
                    damage: slideHit.damageDealt,
                    isProjectile: false,
                    isMelee: true,
                    causedKnockdown: slideHit.causedKnockdown,
                    causedDeath: prevAlive && !target.isAlive,
                    weaponLabel: formatWeaponKillLabel(bot.equippedWeapon),
                  });
                  sounds.playBladeHit();
                  s.screenShake = 9;
                  addSparks(target.x, target.y + 12, '#ef4444', 18);
                  addSparks(target.x, target.y + 12, '#ffffff', 12);
                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: `¡TAJO RASANTE BOT! -${Math.round(slideHit.damageDealt)}`,
                    x: target.x,
                    y: target.y - 25,
                    color: '#ef4444',
                    life: 35,
                  });
                }
              } else {
                const prevAlive = target.isAlive;
                const slideHit = withBotMasteryDmg(() => CombatSystem.resolveSlideTackle(bot, target));
                if (slideHit.didHit) {
                  metricsRef.current.recordHit({
                    attackerId: bot.id,
                    victimId: target.id,
                    damage: slideHit.damageDealt,
                    isProjectile: false,
                    isMelee: true,
                    causedKnockdown: slideHit.causedKnockdown,
                    causedDeath: prevAlive && !target.isAlive,
                    weaponLabel: 'BARRIDA',
                  });
                  sounds.playHit();
                  s.screenShake = 8;
                  addSparks(target.x, target.y + 12, '#ef4444', 16);
                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: `¡BARRIDA BOT! -${Math.round(slideHit.damageDealt)}`,
                    x: target.x,
                    y: target.y - 25,
                    color: '#ef4444',
                    life: 35,
                  });
                }
              }
            } else if (canHeavySmash && Math.random() < (isHeavyBrawlerStyle ? 0.65 : 0.5)) {
              inst.ai.telegraphAlertTicks = 12;
              const isBladeBot = isBladeWeapon(bot.equippedWeapon);
              const chargeRatio = 0.85;
              if (isBladeBot) {
                sounds.playHeavyBladeSlash();
                bot.attackCooldown = Math.max(16, Math.round(32 * botMastery.meleeCooldownMult));
              } else {
                sounds.playHeavySmash();
                bot.attackCooldown = Math.max(18, Math.round(36 * botMastery.meleeCooldownMult));
              }
              PlayerFSM.tryTransition(bot, PlayerFSMState.MeleeAttack);

              bot.velocityX = botFacingDir * (isBladeBot ? 280 : 240);
              if ((inst as any).controller) {
                (inst as any).controller.vx = bot.velocityX;
              }

              if (botRigbySlug) {
                bot.rigbyActionAnim = resolveBotMeleeRigbyAnim();
                bot.rigbyActionElapsed = 0;
                bot.rigbyPendingAction = {
                  kind: 'melee_heavy',
                  triggered: false,
                  targetId: target.id,
                  isBlade: isBladeBot,
                  chargeRatio,
                };
              } else {
                s.screenShake = 14;
                if (isBladeBot) {
                  const prevAlive = target.isAlive;
                  const smashHit = withBotMasteryDmg(() => CombatSystem.resolveBladeHeavySlash(bot, target, chargeRatio));
                  inst.ai.currentComboPause = computeStyleComboPause();
                  if (smashHit.didHit) {
                    metricsRef.current.recordHit({
                      attackerId: bot.id,
                      victimId: target.id,
                      damage: smashHit.damageDealt,
                      isProjectile: false,
                      isMelee: true,
                      causedKnockdown: smashHit.causedKnockdown,
                      causedDeath: prevAlive && !target.isAlive,
                      weaponLabel: formatWeaponKillLabel(bot.equippedWeapon),
                    });
                    sounds.playBladeHit();
                    addSparks(target.x, target.y, '#e0f2fe', 26);
                    addSparks(target.x, target.y, '#ef4444', 18);
                    s.floatingTexts.push({
                      id: s.nextEntityId++,
                      text: `¡TAJO DEMOLEDOR BOT! -${Math.round(smashHit.damageDealt)}`,
                      x: target.x,
                      y: target.y - 35,
                      color: '#ef4444',
                      life: 45,
                    });
                  }
                } else {
                  const prevAlive = target.isAlive;
                  const smashHit = withBotMasteryDmg(() => CombatSystem.resolveHeavySmash(bot, target, chargeRatio));
                  inst.ai.currentComboPause = computeStyleComboPause();
                  if (smashHit.didHit) {
                    metricsRef.current.recordHit({
                      attackerId: bot.id,
                      victimId: target.id,
                      damage: smashHit.damageDealt,
                      isProjectile: false,
                      isMelee: true,
                      causedKnockdown: smashHit.causedKnockdown,
                      causedDeath: prevAlive && !target.isAlive,
                      weaponLabel: formatWeaponKillLabel(bot.equippedWeapon),
                    });
                    sounds.playHit();
                    addSparks(target.x, target.y, '#f59e0b', 24);
                    addSparks(target.x, target.y, '#ef4444', 16);
                    s.floatingTexts.push({
                      id: s.nextEntityId++,
                      text: `¡HEAVY SMASH BOT! -${Math.round(smashHit.damageDealt)}`,
                      x: target.x,
                      y: target.y - 35,
                      color: '#f59e0b',
                      life: 45,
                    });
                  }
                }
              }
            } else {
              const isBladeBot = isBladeWeapon(bot.equippedWeapon);
              if (
                bot.faction === BotFaction.Boss_Berserker ||
                bot.faction === BotFaction.Boss_Tank
              ) {
                inst.ai.telegraphAlertTicks = 12;
              }
              bot.comboStep = (bot.comboStep + 1) % 3;
              if (bot.comboStep === 2) {
                inst.ai.currentComboPause = computeStyleComboPause();
              }
              bot.comboWindowTicks = isBladeBot ? 34 : GameConstants.FistsComboWindowTicks;
              const baseMeleeCooldown = isBladeBot ? 14 : GameConstants.FistsCooldownTicks;
              bot.attackCooldown = Math.max(
                8,
                Math.round(baseMeleeCooldown * botMastery.meleeCooldownMult)
              );
              PlayerFSM.tryTransition(bot, PlayerFSMState.MeleeAttack);

              if (botRigbySlug) {
                if (isBladeBot) sounds.playSwordSwing();
                else sounds.playPunch();
                bot.rigbyActionAnim = resolveBotMeleeRigbyAnim();
                bot.rigbyActionElapsed = 0;
                bot.rigbyPendingAction = {
                  kind: 'melee_normal',
                  triggered: false,
                  targetId: target.id,
                  isBlade: isBladeBot,
                };
              } else if (isBladeBot) {
                sounds.playSwordSwing();
                if (isTargetInvuln) {
                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: '¡ESQUIVADO!',
                    x: target.x,
                    y: target.y - 25,
                    color: '#38bdf8',
                    life: 25,
                  });
                } else {
                  const prevAlive = target.isAlive;
                  const hit = withBotMasteryDmg(() => CombatSystem.resolveBladeMelee(bot, target));
                  if (hit.didHit) {
                    metricsRef.current.recordHit({
                      attackerId: bot.id,
                      victimId: target.id,
                      damage: hit.damageDealt,
                      isProjectile: false,
                      isMelee: true,
                      causedKnockdown: hit.causedKnockdown,
                      causedDeath: prevAlive && !target.isAlive,
                      weaponLabel: formatWeaponKillLabel(bot.equippedWeapon),
                    });
                    sounds.playBladeHit();
                    addSparks(target.x, target.y, '#e0f2fe', 18);
                    addSparks(target.x, target.y, '#ef4444', 14);
                    s.screenShake = bot.comboStep === 2 ? 9 : 5;
                    const bladeComboNames = ['¡TAJO HORIZONTAL!', '¡CLEAVE DESCENDENTE!', '¡CORTE FINAL!'];
                    s.floatingTexts.push({
                      id: s.nextEntityId++,
                      text: `${bladeComboNames[bot.comboStep]} BOT -${Math.round(hit.damageDealt)}`,
                      x: target.x,
                      y: target.y - 25,
                      color: '#ef4444',
                      life: 35,
                    });
                  }
                }
              } else {
                sounds.playPunch();
                if (isTargetInvuln) {
                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: '¡ESQUIVADO!',
                    x: target.x,
                    y: target.y - 25,
                    color: '#38bdf8',
                    life: 25,
                  });
                } else {
                  const prevAlive = target.isAlive;
                  const hit = withBotMasteryDmg(() => CombatSystem.resolveMelee(bot, target));
                  if (hit.didHit) {
                    metricsRef.current.recordHit({
                      attackerId: bot.id,
                      victimId: target.id,
                      damage: hit.damageDealt,
                      isProjectile: false,
                      isMelee: true,
                      causedKnockdown: hit.causedKnockdown,
                      causedDeath: prevAlive && !target.isAlive,
                      weaponLabel: formatWeaponKillLabel(bot.equippedWeapon),
                    });
                    sounds.playHit();
                    addSparks(target.x, target.y, '#ef4444', 12);
                    s.screenShake = bot.comboStep === 2 ? 8 : 5;
                    const comboNames = ['¡JAB!', '¡CROSS!', '¡PATADA!'];
                    s.floatingTexts.push({
                      id: s.nextEntityId++,
                      text: `${comboNames[bot.comboStep]} -${Math.round(hit.damageDealt)}`,
                      x: target.x,
                      y: target.y - 25,
                      color: '#ef4444',
                      life: 35,
                    });
                  }
                }
              }
            }

            if (!botRigbySlug) {
              s.crates.forEach((crate) => {
                if (Math.hypot(bot.x - (crate.x + crate.w / 2), bot.y - (crate.y + crate.h / 2)) < 45) {
                  crate.health -= 15;
                  crate.vx = botFacingDir * 200;
                  sounds.playHit();
                  addSparks(crate.x + 16, crate.y + 16, '#d97706', 8);
                }
              });

              s.barrels.forEach((barrel) => {
                if (Math.hypot(bot.x - (barrel.x + barrel.w / 2), bot.y - (barrel.y + barrel.h / 2)) < 45) {
                  barrel.health -= 15;
                  barrel.lastHitterId = bot.id;
                  barrel.vx = botFacingDir * 240;
                  sounds.playHit();
                  addSparks(barrel.x + 12, barrel.y + 16, '#ef4444', 8);
                }
              });
            }
          }

          if (bot.isSliding) {
            bot.slideTicks--;
            if (bot.slideTicks <= 0) {
              bot.isSliding = false;
            }
          }

          // Bot Disparo dirigido con puntería de 2 ejes y verificación estricta de objetivo/LOS
          const fireBotRigbySlug = getBotSpriteSlug(bot.faction);
          const canStartBotFire =
            !fireBotRigbySlug ||
            !bot.rigbyActionAnim ||
            (Boolean(bot.rigbyPendingAction?.triggered) &&
              (bot.rigbyActionAnim === 'shoot1h' ||
                bot.rigbyActionAnim === 'shoot2h' ||
                bot.rigbyActionAnim === 'heavy_hold') &&
              (bot.rigbyActionElapsed ?? 0) >= 0.14);

          const isCoopHordeEnemy = gameMode === 'coop' && bot.id >= 3;
          const coopShotBlocked =
            isCoopHordeEnemy && (s.coopGlobalShotStaggerTicks ?? 0) > 0;

          if (
            botInput.fire &&
            !coopShotBlocked &&
            canStartBotFire &&
            bot.attackCooldown <= 0 &&
            bot.equippedWeapon !== WeaponType.Fists &&
            bot.ammo > 0 &&
            bot.fsm !== PlayerFSMState.Roll &&
            target &&
            target.isAlive
          ) {
            const wpn = getWeapon(bot.equippedWeapon);
            if (wpn.category === 'Firearm') {
              bot.attackCooldown =
                wpn.cooldownTicks + (isCoopHordeEnemy ? getCoopSlotCooldownOffset(inst.slot) : 0);
              if (isCoopHordeEnemy) {
                s.coopGlobalShotStaggerTicks = getCoopGlobalShotStaggerTicks(inst.slot);
              }
              PlayerFSM.tryTransition(bot, PlayerFSMState.RangedFire);

              const aimTargetX = inst.ai.barrelTarget ? inst.ai.barrelTarget.x : target.x;
              const dxToTarget = aimTargetX - bot.x;
              if (Math.abs(dxToTarget) >= 2) {
                bot.aimFacingRight = dxToTarget >= 0;
                bot.facingRight = bot.aimFacingRight;
              } else {
                bot.aimFacingRight = botInput.aimFacingRight;
                bot.facingRight = bot.aimFacingRight;
              }
              bot.aimAngle = botInput.aimAngle;
              bot.isAiming = true;

              if (fireBotRigbySlug) {
                // Rigby2D: arranca desde frame 0 y dispara exactamente en el frame 'fire'/'impact'
                bot.rigbyActionAnim = resolveBotRigbyAttackAnim(wpn.type);
                if (
                  bot.rigbyActionAnim === 'heavy_hold' ||
                  bot.faction === BotFaction.Boss_Tank
                ) {
                  inst.ai.telegraphAlertTicks = 12;
                }
                bot.rigbyActionElapsed = 0;
                bot.rigbyPendingAction = {
                  kind: 'fire',
                  triggered: false,
                  targetId: target.id,
                  aimAngle: bot.aimAngle,
                  aimFacingRight: bot.aimFacingRight,
                };
              } else {
                bot.ammo--;
                sounds.playGunshot(wpn.type.toLowerCase());
                if (isPistolWeapon(wpn.type)) {
                  bot.isPistolShooting = true;
                  bot.pistolAnimFrame = 0;
                  bot.pistolAnimTimer = 0;
                } else if (isRifleWeapon(wpn.type)) {
                  bot.isRifleShooting = true;
                  bot.rifleAnimFrame = 0;
                  bot.rifleAnimTimer = 0;
                }
                const dir = bot.aimFacingRight ? 1 : -1;
                const muzzleX = bot.x + dir * 28;
                const muzzleY = bot.y - 6;
                emitWeaponFire(bot, muzzleX, muzzleY, undefined, '#f87171');
              }
            }
          }

          // Uso táctico de granadas controlado por el perfil del arquetipo en BotAI
          if (
            botInput.throwGrenade &&
            !coopShotBlocked &&
            (!fireBotRigbySlug || !bot.rigbyActionAnim) &&
            bot.attackCooldown <= 0 &&
            bot.fsm !== PlayerFSMState.Roll &&
            bot.fsm !== PlayerFSMState.KnockedDown &&
            target &&
            target.isAlive
          ) {
            const thrownType = consumeGrenade(inst.grenades);
            if (thrownType) {
              inst.ai.telegraphAlertTicks = 12;
              bot.attackCooldown = 55;
              if (isCoopHordeEnemy) {
                s.coopGlobalShotStaggerTicks = Math.max(
                  s.coopGlobalShotStaggerTicks ?? 0,
                  getCoopGlobalShotStaggerTicks(inst.slot)
                );
              }
              const dir = target.x >= bot.x ? 1 : -1;
              bot.facingRight = dir > 0;
              bot.aimFacingRight = bot.facingRight;

              if (fireBotRigbySlug) {
                // Rigby2D: reproduce secuencia 'throw' desde frame 0 y suelta la granada en el frame 'release' (frame 3)
                bot.isThrowing = true;
                bot.rigbyActionAnim = 'throw';
                bot.rigbyActionElapsed = 0;
                bot.rigbyThrowWeaponType =
                  thrownType === GrenadeType.Molotov ? WeaponType.Molotov : WeaponType.Grenade;
                bot.rigbyPendingAction = {
                  kind: 'throw_grenade',
                  triggered: false,
                  targetId: target.id,
                  grenadeType: thrownType,
                };
              } else {
                sounds.playGunshot('grenade');
                const gCfg = GRENADE_DATABASE[thrownType];
                const throwDist = Math.min(380, Math.max(120, Math.abs(target.x - bot.x)));
                const throwVx = dir * (250 + throwDist * 0.55) + bot.velocityX * 0.2;
                const throwVy = -260 - Math.max(0, (bot.y - target.y) * 0.45);
                s.projectiles.push({
                  id: s.nextEntityId++,
                  x: bot.x + dir * 18,
                  y: bot.y - 12,
                  vx: throwVx,
                  vy: throwVy,
                  damage: gCfg.damage * bot.damageDealtModifier,
                  onFireDuration: gCfg.burnDurationTicks || 0,
                  explosionRadius: gCfg.explosionRadius,
                  shooterId: bot.id,
                  weaponType: WeaponType.Grenade,
                  pelletCount: 1,
                  lifeTicks: 0,
                  maxLifeTicks: gCfg.fuseTicks || 85,
                  isGrenade: true,
                  isMolotov: thrownType === GrenadeType.Molotov,
                  grenadeType: thrownType,
                  rotation: 0,
                  rotationSpeed: dir * 0.22,
                  color: gCfg.color,
                });

                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: `¡${gCfg.shortName} BOT! (${inst.grenades.ammo[thrownType]} rest.)`,
                  x: bot.x,
                  y: bot.y - 32,
                  color: gCfg.color,
                  life: 30,
                });
              }
            }
          }
        }
      }
    }

      // ─────────────────────────────────────────────────────────
      // 3. FÍSICAS DE JUGADORES Y ESTADOS
      // ─────────────────────────────────────────────────────────
      const prevP1Fsm = p1.fsm;

      if (
        !p1.isAlive ||
        p1.fsm === PlayerFSMState.KnockedDown ||
        p1.fsm === PlayerFSMState.GetUp ||
        p1.fsm === PlayerFSMState.Hitstun
      ) {
        const p1Vel = s.p1Controller.getVelocity();
        if (p1.fsm !== PlayerFSMState.Hitstun && p1.fsm !== PlayerFSMState.KnockedDown) {
          p1.velocityX = p1Vel.vx;
          p1.velocityY = p1Vel.vy;
        }
        PhysicsStep.tick(p1, s.platforms, ARENA_WIDTH);
        s.p1Controller.x = p1.x;
        s.p1Controller.y = p1.y;
        s.p1Controller.setVelocity(p1.velocityX, p1.velocityY);
        s.p1Controller.isOnFloor = p1.onGround;
        s.p1Controller.facingRight = p1.facingRight;
      }
      PlayerFSM.tick(p1);

      // Sincronización inmediata al levantarse automáticamente hacia Idle
      if (p1.fsm === PlayerFSMState.Idle && (prevP1Fsm === PlayerFSMState.KnockedDown || prevP1Fsm === PlayerFSMState.GetUp)) {
        s.p1Controller.x = p1.x;
        s.p1Controller.y = p1.y;
        s.p1Controller.setVelocity(p1.velocityX, p1.velocityY);
        s.p1Controller.isOnFloor = p1.onGround;
        s.p1Controller.facingRight = p1.facingRight;
        s.p1Controller.state = ControllerState.Idle;
      }

      // Decrementar cooldown de cambio de ranura y mantener munición activa en sincronía
      if (p1.slotCooldownTicks && p1.slotCooldownTicks > 0) p1.slotCooldownTicks--;
      if (p1.weaponPickupAnimTicks && p1.weaponPickupAnimTicks > 0) p1.weaponPickupAnimTicks--;
      if (p1.weaponGuardTicks && p1.weaponGuardTicks > 0) p1.weaponGuardTicks--;
      if (p1.visualRecoilTicks && p1.visualRecoilTicks > 0) p1.visualRecoilTicks--;
      if (p1.paralysisTicks && p1.paralysisTicks > 0) {
        p1.paralysisTicks--;
        if (p1.paralysisTicks % 10 === 0) addSparks(p1.x, p1.y, '#38bdf8', 3);
      }
      discardEmptyFirearm(p1, s.p1Controller);
      if (p1.inventory) {
        if (p1.inventory.activeSlot === 'handgun' && p1.inventory.handgun) {
          p1.inventory.handgun.ammo = p1.ammo;
        } else if (p1.inventory.activeSlot === 'primary' && p1.inventory.primary) {
          p1.inventory.primary.ammo = p1.ammo;
        }
      }
      CombatSystem.tickFireDamage(p1);
      CombatSystem.tickBleedDamage(p1);

      // Físicas, FSM y estado de inventario para cada bot
      for (const inst of s.bots) {
        const b = inst.state;
        const prevBotFsm = b.fsm;

        if (inst.controller && isTwoPlayerLocal) {
          if (
            !b.isAlive ||
            b.fsm === PlayerFSMState.KnockedDown ||
            b.fsm === PlayerFSMState.GetUp ||
            b.fsm === PlayerFSMState.Hitstun
          ) {
            const p2Vel = inst.controller.getVelocity();
            if (b.fsm !== PlayerFSMState.Hitstun && b.fsm !== PlayerFSMState.KnockedDown) {
              b.velocityX = p2Vel.vx;
              b.velocityY = p2Vel.vy;
            }
            PhysicsStep.tick(b, s.platforms, ARENA_WIDTH);
            inst.controller.x = b.x;
            inst.controller.y = b.y;
            inst.controller.setVelocity(b.velocityX, b.velocityY);
            inst.controller.isOnFloor = b.onGround;
            inst.controller.facingRight = b.facingRight;
          }
        } else {
          PhysicsStep.tick(b, s.platforms, ARENA_WIDTH);
        }
        PlayerFSM.tick(b);

        if (b.fsm === PlayerFSMState.Idle && (prevBotFsm === PlayerFSMState.KnockedDown || prevBotFsm === PlayerFSMState.GetUp)) {
          if (inst.controller && isTwoPlayerLocal) {
            inst.controller.x = b.x;
            inst.controller.y = b.y;
            inst.controller.setVelocity(b.velocityX, b.velocityY);
            inst.controller.isOnFloor = b.onGround;
            inst.controller.facingRight = b.facingRight;
            inst.controller.state = ControllerState.Idle;
          }
        }

        if (b.slotCooldownTicks && b.slotCooldownTicks > 0) b.slotCooldownTicks--;
        if (b.weaponPickupAnimTicks && b.weaponPickupAnimTicks > 0) b.weaponPickupAnimTicks--;
        if (b.weaponGuardTicks && b.weaponGuardTicks > 0) b.weaponGuardTicks--;
        if (b.visualRecoilTicks && b.visualRecoilTicks > 0) b.visualRecoilTicks--;
        if (b.paralysisTicks && b.paralysisTicks > 0) {
          b.paralysisTicks--;
          if (b.paralysisTicks % 10 === 0) addSparks(b.x, b.y, '#38bdf8', 3);
        }
        if (!inst.controller && (b.laserHeatTicks || 0) > 0) {
          b.laserHeatTicks = Math.max(0, (b.laserHeatTicks || 0) - 2);
          if (b.laserHeatTicks <= 0) b.laserOverheated = false;
        }
        // Avance de animaciones Rigby2D + sincronización exacta de eventos de combate (cero daño fantasma)
        if (!inst.controller) {
          const bRigbySlug = getBotSpriteSlug(b.faction);
          if (bRigbySlug) {
            const interrupted =
              !b.isAlive ||
              b.fsm === PlayerFSMState.Hitstun ||
              b.fsm === PlayerFSMState.KnockedDown ||
              b.fsm === PlayerFSMState.Dead ||
              b.fsm === PlayerFSMState.Roll;

            if (interrupted) {
              b.rigbyActionAnim = null;
              b.rigbyActionElapsed = 0;
              b.rigbyPendingAction = null;
              b.rigbyThrowWeaponType = null;
              b.isThrowing = false;
            } else if (b.rigbyActionAnim) {
              const stepRes = stepBotRigbyAction(
                b.rigbyActionAnim,
                b.rigbyActionElapsed ?? 0,
                1 / 60,
                Boolean(b.rigbyPendingAction?.triggered)
              );
              b.rigbyActionElapsed = stepRes.nextElapsedSec;

              const pending = b.rigbyPendingAction;
              if (stepRes.eventFired && pending && !pending.triggered) {
                pending.triggered = true;
                const findTargetById = (tid?: number): PlayerState | null => {
                  if (tid === undefined) return null;
                  if (tid === p1.id) return p1;
                  const found = s.bots.find((other) => other.id === tid);
                  return found ? found.state : null;
                };
                const actionTarget = findTargetById(pending.targetId);
                const botFacingDir = b.facingRight ? 1 : -1;

                if (
                  pending.kind === 'melee_normal' ||
                  pending.kind === 'melee_heavy' ||
                  pending.kind === 'melee_slide'
                ) {
                  if (actionTarget && actionTarget.isAlive) {
                    const isTargetInvuln =
                      actionTarget.invulnerabilityTicks > 0 ||
                      (actionTarget.id === s.p1.id && s.p1Controller.isInvulnerable) ||
                      (actionTarget.id === 2 && isTwoPlayerLocal && s.p2Controller.isInvulnerable);
                    if (isTargetInvuln && pending.kind === 'melee_normal') {
                      s.floatingTexts.push({
                        id: s.nextEntityId++,
                        text: '¡ESQUIVADO!',
                        x: actionTarget.x,
                        y: actionTarget.y - 25,
                        color: '#38bdf8',
                        life: 25,
                      });
                    } else if (!isTargetInvuln) {
                      const prevAlive = actionTarget.isAlive;
                      const pendingMastery =
                        b.isBot && b.faction
                          ? getBotWeaponMastery(b.faction, b.equippedWeapon)
                          : null;
                      const withPendingMastery = <T,>(fn: () => T): T => {
                        if (!pendingMastery || pendingMastery.damageMult === 1) return fn();
                        const prevMod = b.damageDealtModifier;
                        b.damageDealtModifier = prevMod * pendingMastery.damageMult;
                        try {
                          return fn();
                        } finally {
                          b.damageDealtModifier = prevMod;
                        }
                      };
                      const pendingStyle = inst.ai.profile.meleeStyle;
                      const pendingComboPause =
                        pendingStyle === 'relentless_swarm'
                          ? 0
                          : pendingStyle === 'berserk_frenzy' || pendingStyle === 'colossus_smash'
                          ? Math.max(3, Math.round(inst.ai.comboPauseTicks * 0.45))
                          : Math.max(
                              4,
                              Math.round(
                                inst.ai.comboPauseTicks * (pendingMastery?.meleeCooldownMult ?? 1)
                              )
                            );
                      if (pending.kind === 'melee_slide') {
                        const slideHit = withPendingMastery(() =>
                          pending.isBlade
                            ? CombatSystem.resolveBladeDashSlash(b, actionTarget)
                            : CombatSystem.resolveSlideTackle(b, actionTarget)
                        );
                        if (slideHit.didHit) {
                          metricsRef.current.recordHit({
                            attackerId: b.id,
                            victimId: actionTarget.id,
                            damage: slideHit.damageDealt,
                            isProjectile: false,
                            isMelee: true,
                            causedKnockdown: slideHit.causedKnockdown,
                            causedDeath: prevAlive && !actionTarget.isAlive,
                            weaponLabel: pending.isBlade ? formatWeaponKillLabel(b.equippedWeapon) : 'BARRIDA',
                          });
                          if (pending.isBlade) sounds.playBladeHit();
                          else sounds.playHit();
                          s.screenShake = pending.isBlade ? 9 : 8;
                          addSparks(actionTarget.x, actionTarget.y + 12, '#ef4444', 16);
                          s.floatingTexts.push({
                            id: s.nextEntityId++,
                            text: `${pending.isBlade ? '¡TAJO RASANTE BOT!' : '¡BARRIDA BOT!'} -${Math.round(slideHit.damageDealt)}`,
                            x: actionTarget.x,
                            y: actionTarget.y - 25,
                            color: '#ef4444',
                            life: 35,
                          });
                        }
                      } else if (pending.kind === 'melee_heavy') {
                        const ratio = pending.chargeRatio ?? 0.85;
                        const smashHit = withPendingMastery(() =>
                          pending.isBlade
                            ? CombatSystem.resolveBladeHeavySlash(b, actionTarget, ratio)
                            : CombatSystem.resolveHeavySmash(b, actionTarget, ratio)
                        );
                        inst.ai.currentComboPause = pendingComboPause;
                        if (smashHit.didHit) {
                          metricsRef.current.recordHit({
                            attackerId: b.id,
                            victimId: actionTarget.id,
                            damage: smashHit.damageDealt,
                            isProjectile: false,
                            isMelee: true,
                            causedKnockdown: smashHit.causedKnockdown,
                            causedDeath: prevAlive && !actionTarget.isAlive,
                            weaponLabel: formatWeaponKillLabel(b.equippedWeapon),
                          });
                          if (pending.isBlade) sounds.playBladeHit();
                          else sounds.playHit();
                          s.screenShake = 14;
                          addSparks(actionTarget.x, actionTarget.y, pending.isBlade ? '#e0f2fe' : '#f59e0b', 22);
                          addSparks(actionTarget.x, actionTarget.y, '#ef4444', 16);
                          s.floatingTexts.push({
                            id: s.nextEntityId++,
                            text: `${pending.isBlade ? '¡TAJO DEMOLEDOR BOT!' : '¡HEAVY SMASH BOT!'} -${Math.round(smashHit.damageDealt)}`,
                            x: actionTarget.x,
                            y: actionTarget.y - 35,
                            color: pending.isBlade ? '#ef4444' : '#f59e0b',
                            life: 45,
                          });
                        }
                      } else {
                        const hit = withPendingMastery(() =>
                          pending.isBlade
                            ? CombatSystem.resolveBladeMelee(b, actionTarget)
                            : CombatSystem.resolveMelee(b, actionTarget)
                        );
                        if (hit.didHit) {
                          metricsRef.current.recordHit({
                            attackerId: b.id,
                            victimId: actionTarget.id,
                            damage: hit.damageDealt,
                            isProjectile: false,
                            isMelee: true,
                            causedKnockdown: hit.causedKnockdown,
                            causedDeath: prevAlive && !actionTarget.isAlive,
                            weaponLabel: formatWeaponKillLabel(b.equippedWeapon),
                          });
                          if (pending.isBlade) {
                            sounds.playBladeHit();
                            addSparks(actionTarget.x, actionTarget.y, '#e0f2fe', 16);
                            addSparks(actionTarget.x, actionTarget.y, '#ef4444', 12);
                          } else {
                            sounds.playHit();
                            addSparks(actionTarget.x, actionTarget.y, '#ef4444', 12);
                          }
                          s.screenShake = b.comboStep === 2 ? 9 : 5;
                          const names = pending.isBlade
                            ? ['¡TAJO HORIZONTAL!', '¡CLEAVE DESCENDENTE!', '¡CORTE FINAL!']
                            : ['¡JAB!', '¡CROSS!', '¡PATADA!'];
                          s.floatingTexts.push({
                            id: s.nextEntityId++,
                            text: `${names[b.comboStep % 3]} -${Math.round(hit.damageDealt)}`,
                            x: actionTarget.x,
                            y: actionTarget.y - 25,
                            color: '#ef4444',
                            life: 35,
                          });
                        }
                      }
                    }
                  }

                  s.crates.forEach((crate) => {
                    if (Math.hypot(b.x - (crate.x + crate.w / 2), b.y - (crate.y + crate.h / 2)) < 45) {
                      crate.health -= 15;
                      crate.vx = botFacingDir * 200;
                      sounds.playHit();
                      addSparks(crate.x + 16, crate.y + 16, '#d97706', 8);
                    }
                  });
                  s.barrels.forEach((barrel) => {
                    if (Math.hypot(b.x - (barrel.x + barrel.w / 2), b.y - (barrel.y + barrel.h / 2)) < 45) {
                      barrel.health -= 15;
                      barrel.lastHitterId = b.id;
                      barrel.vx = botFacingDir * 240;
                      sounds.playHit();
                      addSparks(barrel.x + 12, barrel.y + 16, '#ef4444', 8);
                    }
                  });
                } else if (pending.kind === 'fire') {
                  const wpn = getWeapon(b.equippedWeapon);
                  if (wpn && wpn.category === 'Firearm' && b.ammo > 0) {
                    b.ammo--;
                    sounds.playGunshot(wpn.type.toLowerCase());
                    if (pending.aimFacingRight !== undefined) {
                      b.aimFacingRight = pending.aimFacingRight;
                      b.facingRight = pending.aimFacingRight;
                    }
                    if (pending.aimAngle !== undefined) {
                      b.aimAngle = pending.aimAngle;
                    }
                    const bFireLivePose = fighterDynamicsRef.current.getPose(b.id);
                    const muzzlePos = computeBotRigbyMuzzleWorld({
                      slug: bRigbySlug,
                      bot: b,
                      worldTick: s.worldTick,
                      rootPose: bFireLivePose?.rootPose,
                      livePose: bFireLivePose,
                      combatPose: combatFXStoreRef.current.getPose(b.id),
                    });
                    emitWeaponFire(b, muzzlePos.x, muzzlePos.y, undefined, '#f87171');
                  }
                } else if (pending.kind === 'throw_grenade' && pending.grenadeType) {
                  const thrownType = pending.grenadeType as GrenadeType;
                  const gCfg = GRENADE_DATABASE[thrownType];
                  if (gCfg) {
                    sounds.playGunshot('grenade');
                    const dir = actionTarget ? (actionTarget.x >= b.x ? 1 : -1) : (b.facingRight ? 1 : -1);
                    const throwDist = actionTarget
                      ? Math.min(380, Math.max(120, Math.abs(actionTarget.x - b.x)))
                      : 220;
                    const throwVx = dir * (250 + throwDist * 0.55) + b.velocityX * 0.2;
                    const throwVy = actionTarget
                      ? -260 - Math.max(0, (b.y - actionTarget.y) * 0.45)
                      : -260;
                    const bThrowLivePose = fighterDynamicsRef.current.getPose(b.id);
                    const handPos = computeBotRigbyMuzzleWorld({
                      slug: bRigbySlug,
                      bot: b,
                      anim: 'throw',
                      weaponType: b.rigbyThrowWeaponType || WeaponType.Grenade,
                      worldTick: s.worldTick,
                      rootPose: bThrowLivePose?.rootPose,
                      livePose: bThrowLivePose,
                      combatPose: combatFXStoreRef.current.getPose(b.id),
                    });
                    s.projectiles.push({
                      id: s.nextEntityId++,
                      x: handPos.handWorldX,
                      y: handPos.handWorldY,
                      vx: throwVx,
                      vy: throwVy,
                      damage: gCfg.damage * b.damageDealtModifier,
                      onFireDuration: gCfg.burnDurationTicks || 0,
                      explosionRadius: gCfg.explosionRadius,
                      shooterId: b.id,
                      weaponType: WeaponType.Grenade,
                      pelletCount: 1,
                      lifeTicks: 0,
                      maxLifeTicks: gCfg.fuseTicks || 85,
                      isGrenade: true,
                      isMolotov: thrownType === GrenadeType.Molotov,
                      grenadeType: thrownType,
                      rotation: 0,
                      rotationSpeed: dir * 0.22,
                      color: gCfg.color,
                    });
                    s.floatingTexts.push({
                      id: s.nextEntityId++,
                      text: `¡${gCfg.shortName} BOT! (${inst.grenades.ammo[thrownType]} rest.)`,
                      x: b.x,
                      y: b.y - 32,
                      color: gCfg.color,
                      life: 30,
                    });
                  }
                }
              }

              if (stepRes.completed) {
                b.rigbyActionAnim = null;
                b.rigbyActionElapsed = 0;
                b.rigbyPendingAction = null;
                b.rigbyThrowWeaponType = null;
                b.isThrowing = false;
                b.isPistolShooting = false;
                b.isRifleShooting = false;
              }
            }
          } else {
            if (b.isPistolShooting) {
              b.pistolAnimTimer = (b.pistolAnimTimer || 0) + 1;
              if (b.pistolAnimTimer >= 3) {
                b.pistolAnimTimer = 0;
                b.pistolAnimFrame = (b.pistolAnimFrame || 0) + 1;
                if (b.pistolAnimFrame >= 4) {
                  b.isPistolShooting = false;
                  b.pistolAnimFrame = 0;
                }
              }
            }
            if (b.isRifleShooting) {
              b.rifleAnimTimer = (b.rifleAnimTimer || 0) + 1;
              if (b.rifleAnimTimer >= 3) {
                b.rifleAnimTimer = 0;
                b.rifleAnimFrame = (b.rifleAnimFrame || 0) + 1;
                if (b.rifleAnimFrame >= 4) {
                  b.isRifleShooting = false;
                  b.rifleAnimFrame = 0;
                }
              }
            }
          }
        }
        discardEmptyFirearm(b, inst.controller);
        if (b.inventory) {
          if (b.inventory.activeSlot === 'handgun' && b.inventory.handgun) {
            b.inventory.handgun.ammo = b.ammo;
          } else if (b.inventory.activeSlot === 'primary' && b.inventory.primary) {
            b.inventory.primary.ammo = b.ammo;
          }
        }

        const prevBotAliveFire = b.isAlive;
        const botFireDmg = CombatSystem.tickFireDamage(b);
        if (botFireDmg > 0 && prevBotAliveFire && !b.isAlive) {
          metricsRef.current.recordHit({
            attackerId: (b.lastHitTicks ?? 999) < 300 ? b.lastAttackerId : undefined,
            victimId: b.id,
            damage: botFireDmg,
            isProjectile: false,
            isMelee: false,
            causedKnockdown: false,
            causedDeath: true,
            weaponLabel: 'FUEGO',
            kind: 'fire',
          });
        }
        const prevBotAliveBleed = b.isAlive;
        const botBleedDmg = CombatSystem.tickBleedDamage(b);
        if (botBleedDmg > 0 && prevBotAliveBleed && !b.isAlive) {
          metricsRef.current.recordHit({
            attackerId: (b.lastHitTicks ?? 999) < 300 ? b.lastAttackerId : undefined,
            victimId: b.id,
            damage: botBleedDmg,
            isProjectile: false,
            isMelee: false,
            causedKnockdown: false,
            causedDeath: true,
            weaponLabel: 'SANGRADO',
            kind: 'kill',
          });
        }
      }

      // Evitar fusión/vibración horizontal entre luchadores vivos en el mismo plano
      separateOverlappingFighters([p1, ...s.bots.map((inst) => inst.state)], ARENA_WIDTH, 22);
      s.p1Controller.x = p1.x;
      for (const inst of s.bots) {
        if (inst.controller && isTwoPlayerLocal) {
          inst.controller.x = inst.state.x;
        }
      }

      // ─────────────────────────────────────────────────────────
      // GESTIÓN DE ESTADOS Y ANIMACIÓN SINCRONIZADA CON SPRITESHEET
      // ─────────────────────────────────────────────────────────
      // 1. P1: Animación fluida de movimiento con inercia (Walk / Run)
      const is1v1Mode = gameMode === 'local1v1';
      const p1Speed = Math.abs(p1.velocityX);
      const p1IsMovingState =
        p1.isAlive &&
        p1.onGround &&
        p1Speed > 8 &&
        p1.fsm !== PlayerFSMState.Roll &&
        p1.fsm !== PlayerFSMState.KnockedDown &&
        p1.fsm !== PlayerFSMState.GetUp &&
        p1.fsm !== PlayerFSMState.Hitstun &&
        p1.fsm !== PlayerFSMState.Dead;

      p1.isMovingHorizontally = p1IsMovingState;

      const p1RigbySlug = toPlayerRigbySlug(playerFaction || BotFaction.Ninja);
      let p1FootfallRun = false;

      if (p1IsMovingState) {
        // Al sobrepasar el umbral de velocidad (200 px/s), activar carrera
        const mode: 'walk' | 'run' = p1Speed >= PLAYER_CONFIG.RUN_THRESHOLD ? 'run' : 'walk';

        if (p1RigbySlug) {
          const prof = getPlayerLocomotionProfile(p1RigbySlug);
          const cycle = mode === 'run' ? prof.run : prof.walk;
          const res = advanceLocomotionPhase({
            phase: p1.locomotionPhase ?? 0,
            speedPxPerSec: p1Speed,
            dtSec: 1 / 60,
            stridePx: cycle.stridePx,
            effectiveFrames: cycle.effectiveFrames,
            footfalls: cycle.footfalls,
          });
          p1.locomotionPhase = res.nextPhase;
          p1.locomotionMode = mode;
          p1.animFrame = res.frameIndex;
          p1.animFrameTimer = 0;
          if (res.footfallTriggered && mode === 'run') {
            p1FootfallRun = true;
          }
        } else {
          const isRunning = mode === 'run';
          const totalFrames = isRunning
            ? (s.p1SheetConfig?.runTotalFrames || 6)
            : (s.p1SheetConfig?.totalFrames || 6);
          const strideDistancePx = isRunning ? 64 : 46;
          const distanceThisFrame = p1Speed * (1 / 60);
          p1.animFrameTimer += (distanceThisFrame / strideDistancePx) * totalFrames;
          if (p1.animFrameTimer >= 1) {
            const step = Math.floor(p1.animFrameTimer);
            p1.animFrame = (p1.animFrame + step) % totalFrames;
            p1.animFrameTimer -= step;
          }
          p1.locomotionMode = mode;
        }

        // Mantener orientación según el vector de movimiento SOLO si no está apuntando/disparando/en retroceso
        // (evita que el retroceso hacia atrás al disparar en sitio fijo volteé al protagonista)
        const p1CombatLockedFacing =
          p1.isAiming ||
          p1.isPistolShooting ||
          p1.isRifleShooting ||
          Boolean(p1.autoFireActive) ||
          (p1.visualRecoilTicks || 0) > 0 ||
          (p1.attackCooldown || 0) > 0;
        if (!p1CombatLockedFacing && Math.abs(p1.velocityX) > 2) {
          p1.facingRight = p1.velocityX > 0;
        }
      } else {
        // Al frenar por completo, volver a frame 0 (idle)
        p1.locomotionPhase = 0;
        p1.locomotionMode = 'idle';
        p1.animFrame = 0;
        p1.animFrameTimer = 0;
        p1.animSpeed = 1.0;
      }

      // Helper de polvo ligero para pisadas, derrape, aterrizaje y rebote KO (0 allocs en el paso de dinámicas)
      const emitDustPuffs = (fx: number, fy: number, count: number, dirBiasX: number) => {
        if (s.particles.length > 260) return;
        for (let i = 0; i < count; i++) {
          const spread = (i - (count - 1) * 0.5) * 28;
          s.particles.push({
            x: fx + (i - count * 0.5) * 4,
            y: fy - 2,
            vx: dirBiasX + spread + (Math.random() - 0.5) * 26,
            vy: -22 - Math.random() * 32,
            life: 14 + Math.floor(Math.random() * 8),
            maxLife: 22,
            color: '#cbd5e1',
            size: 2.2 + Math.random() * 1.4,
          });
        }
      };

      const dynStore = fighterDynamicsRef.current;
      const dynIn = dynamicsInputScratchRef.current;
      const combatStore = combatFXStoreRef.current;
      const combatIn = combatInputScratchRef.current;
      const clothStore = clothStoreRef.current;
      const clothIn = clothInputScratchRef.current;
      const exprStore = expressionStoreRef.current;
      const exprIn = expressionInputScratchRef.current;
      const deathStore = deathStoreRef.current;
      const deathIn = deathInputScratchRef.current;
      const clothEnabledNow = gameSettingsRef.current.graphicsQuality !== 'classic';
      const activeWorldId = s.worldConfig?.id || worldId || 'classic';
      const combatTipOut = combatTipScratchRef.current;
      const pTipParams = playerTipParamsScratchRef.current;
      const bTipParams = botTipParamsScratchRef.current;
      const botFrameOpts = botFrameOptsScratchRef.current;
      const reduceImpactFlashesNow = Boolean(gameSettingsRef.current.reduceImpactFlashes);

      // Subfase 3B: Avanzar micro-FX globales 60 Hz (0 allocs)
      combatStore.stepGlobalFx(1 / 60);

      // Subfase 4A: Avanzar anillos tácticos pixel-locked (0 allocs)
      const rings = tacticalRingsRef.current;
      for (let ri = 0; ri < rings.length; ri++) {
        if (rings[ri].active) {
          rings[ri].life--;
          if (rings[ri].life <= 0) rings[ri].active = false;
        }
      }

      // Paso fijo 60 Hz de Combate Vivo (3B) + Cinemática Física Viva (3A) para P1
      {
        const p1BotSlug = getBotSpriteSlug(p1.faction);
        const p1Slug = p1RigbySlug || p1BotSlug || 'ninja';
        const p1IsRolling =
          p1.isAlive && p1.fsm === PlayerFSMState.Roll && s.p1Controller.isActivelyRolling;
        const p1Weapon =
          p1.isTwoHandAttacking && p1.twoHandAttackWeapon
            ? p1.twoHandAttackWeapon
            : p1.equippedWeapon;
        const p1PlayerAnim = p1RigbySlug ? resolvePlayerRigbyAnim(p1, p1IsRolling) : null;
        const p1PlayerFrames = p1RigbySlug && p1PlayerAnim
          ? getPlayerRigbyAnimFrames(p1RigbySlug, p1PlayerAnim)
          : null;
        const p1BotAnim = !p1RigbySlug && p1BotSlug
          ? (p1IsRolling ? 'roll' : resolveBotRigbyAnim(p1, p1.equippedWeapon))
          : null;
        const p1BotFrames = !p1RigbySlug && p1BotSlug && p1BotAnim
          ? getBotRigbyAnimFramesForSlug(p1BotSlug, p1BotAnim)
          : null;
        let p1FrameIdx = 0;
        if (p1RigbySlug && p1PlayerAnim && p1PlayerFrames) {
          p1FrameIdx = selectPlayerRigbyFrameIndex(
            p1PlayerAnim,
            p1PlayerFrames,
            p1,
            s.worldTick,
            s.p1Controller.rollProgress,
            p1RigbySlug
          );
        } else if (p1BotSlug && p1BotAnim) {
          botFrameOpts.rollProgress = s.p1Controller.rollProgress;
          botFrameOpts.velocityY = p1.velocityY;
          botFrameOpts.slug = p1BotSlug;
          botFrameOpts.locomotionPhase = p1.locomotionPhase;
          botFrameOpts.worldTick = s.worldTick;
          const p1Elapsed = p1.rigbyActionAnim === p1BotAnim
            ? (p1.rigbyActionElapsed ?? 0)
            : (p1.rigbyAnimTime ?? 0);
          p1FrameIdx = selectBotRigbyFrameIndex(p1BotAnim, p1Elapsed, botFrameOpts);
        } else {
          p1FrameIdx = p1.isMeleeComboAttacking
            ? (p1.meleeAnimFrame || 0)
            : p1.isTwoHandAttacking
              ? (p1.twoHandAnimFrame || 0)
              : p1.isSwordAttacking
                ? (p1.swordAnimFrame || 0)
                : p1.isOneHandAttacking
                  ? (p1.oneHandAnimFrame || 0)
                  : p1.isThrowing
                    ? (p1.throwAnimFrame || 0)
                    : (p1.animFrame || 0);
        }
        const p1AnimName = p1PlayerAnim || p1BotAnim || 'idle';
        const p1IsUnarmed = Boolean(
          p1.isMeleeComboAttacking ||
            (p1Weapon === WeaponType.Fists && (p1.isOneHandAttacking || p1.isSwordAttacking))
        );
        const p1IsMelee = Boolean(
          p1.isOneHandAttacking || p1.isSwordAttacking || p1.isTwoHandAttacking
        );
        const p1IsFiring = Boolean(
          p1.isPistolShooting ||
            p1.isRifleShooting ||
            p1.autoFireActive ||
            (p1.visualRecoilTicks || 0) > 0
        );
        const p1EffAim = p1.isAiming
          ? (p1.aimAngle ?? 0)
          : p1.hasLockedAim
            ? (p1.lockedAimAngle ?? p1.aimAngle ?? 0)
            : (p1.aimAngle ?? 0);

        combatIn.id = p1.id;
        combatIn.slug = p1Slug;
        combatIn.dtSec = 1 / 60;
        combatIn.worldTick = s.worldTick;
        combatIn.x = p1.x;
        combatIn.y = p1.y;
        combatIn.facingRight = p1.facingRight;
        combatIn.isAlive = p1.isAlive;
        combatIn.isRolling = p1IsRolling;
        combatIn.isRunning = p1.locomotionMode === 'run';
        combatIn.locomotionPhase = p1.locomotionPhase ?? 0;
        combatIn.hitstunTicks = p1.hitstunTicks || 0;
        combatIn.weaponType = p1Weapon;
        combatIn.isAiming = Boolean(p1.isAiming);
        combatIn.hasLockedAim = Boolean(p1.hasLockedAim);
        combatIn.aimAngle = p1EffAim;
        combatIn.isFiring = p1IsFiring;
        combatIn.isMeleeAttacking = p1IsMelee;
        combatIn.isUnarmedAttacking = p1IsUnarmed;
        combatIn.isThrowAttacking = Boolean(p1.isThrowing);
        combatIn.animName = p1AnimName;
        combatIn.animFrame = p1FrameIdx;
        combatIn.attackCooldown = p1.attackCooldown || 0;
        combatIn.dryFireCooldownTicks = p1.dryFireCooldownTicks || 0;
        combatIn.bowChargeTicks = p1.bowChargeTicks || 0;
        combatIn.reduceImpactFlashes = reduceImpactFlashesNow;
        const p1CombatPose = combatStore.stepInto(combatIn);

        dynIn.id = p1.id;
        dynIn.slug = p1Slug;
        dynIn.dtSec = 1 / 60;
        dynIn.worldTick = s.worldTick;
        dynIn.x = p1.x;
        dynIn.y = p1.y;
        dynIn.vx = p1.velocityX;
        dynIn.vy = p1.velocityY;
        dynIn.onGround = p1.onGround;
        dynIn.facingRight = p1.facingRight;
        dynIn.isAlive = p1.isAlive;
        dynIn.fsm = p1.fsm;
        dynIn.isRolling = p1IsRolling;
        dynIn.rollProgress = s.p1Controller.rollProgress;
        dynIn.isAiming = Boolean(p1.isAiming);
        dynIn.hasLockedAim = Boolean(p1.hasLockedAim);
        dynIn.hitstunTicks = p1.hitstunTicks || 0;
        dynIn.hitFlashTicks = p1.hitFlashTicks || 0;
        dynIn.lastHitDir = p1.lastHitDir || 0;
        dynIn.health = p1.health;
        dynIn.maxHealth = p1.maxHealth;
        dynIn.locomotionPhase = p1.locomotionPhase ?? 0;
        dynIn.locomotionMode = p1.locomotionMode ?? 'idle';
        dynIn.reduceImpactFlashes = reduceImpactFlashesNow;
        dynIn.platforms = s.platforms;
        dynIn.combatLungeX = p1CombatPose.rootLungeX;
        const p1Pose = dynStore.stepInto(dynIn);

        if (p1CombatPose.shouldSampleTrail) {
          if (p1Weapon === WeaponType.Fists || p1IsUnarmed) {
            combatStore.sampleUnarmedTipAndRecord(
              p1.id,
              p1Slug,
              Boolean(p1RigbySlug),
              p1AnimName,
              p1FrameIdx,
              p1.x,
              p1.y,
              p1.facingRight,
              p1RigbySlug ? getPlayerRigbyFeetLocalY(p1.fsm) : getBotRigbyFeetLocalY(p1.fsm),
              p1Pose.rootPose
            );
          } else if (p1RigbySlug && p1PlayerAnim && p1PlayerFrames) {
            pTipParams.slug = p1RigbySlug;
            pTipParams.anim = p1PlayerAnim;
            pTipParams.frame = p1PlayerFrames[p1FrameIdx] ?? p1PlayerFrames[0];
            pTipParams.frameIndex = p1FrameIdx;
            pTipParams.swordComboStep = p1.swordComboStep ?? 0;
            pTipParams.weaponType = p1Weapon;
            pTipParams.fsm = p1.fsm;
            pTipParams.aimAngle = p1EffAim;
            pTipParams.isAiming = Boolean(p1.isAiming || p1.hasLockedAim);
            pTipParams.recoilProgress = 0;
            pTipParams.bowChargeTicks = p1.bowChargeTicks ?? 0;
            pTipParams.worldTick = s.worldTick;
            pTipParams.isHolstered = false;
            pTipParams.combatPose = p1CombatPose;
            pTipParams.extraTorsoRad = p1Pose.extraTorsoRad;
            pTipParams.extraHeadRad = p1Pose.extraHeadRad;
            pTipParams.worldX = p1.x;
            pTipParams.worldY = p1.y;
            pTipParams.facingRight = p1.facingRight;
            pTipParams.rootPose = p1Pose.rootPose;
            if (samplePlayerRigbyWeaponTipInto(pTipParams, combatTipOut)) {
              combatStore.recordTrailSample(p1.id, combatTipOut.x, combatTipOut.y);
            }
          } else if (p1BotSlug && p1BotAnim && p1BotFrames) {
            bTipParams.slug = p1BotSlug;
            bTipParams.anim = p1BotAnim;
            bTipParams.frame = p1BotFrames[p1FrameIdx] ?? p1BotFrames[0];
            bTipParams.frameIndex = p1FrameIdx;
            bTipParams.weaponType = p1Weapon;
            bTipParams.fsm = p1.fsm;
            bTipParams.aimAngle = p1EffAim;
            bTipParams.isAiming = Boolean(p1.isAiming || p1.hasLockedAim);
            bTipParams.recoilProgress = 0;
            bTipParams.bowChargeTicks = p1.bowChargeTicks ?? 0;
            bTipParams.worldTick = s.worldTick;
            bTipParams.isHolstered = false;
            bTipParams.combatPose = p1CombatPose;
            bTipParams.extraTorsoRad = p1Pose.extraTorsoRad;
            bTipParams.extraHeadRad = p1Pose.extraHeadRad;
            bTipParams.worldX = p1.x;
            bTipParams.worldY = p1.y;
            bTipParams.facingRight = p1.facingRight;
            bTipParams.rootPose = p1Pose.rootPose;
            if (sampleBotRigbyWeaponTipInto(bTipParams, combatTipOut)) {
              combatStore.recordTrailSample(p1.id, combatTipOut.x, combatTipOut.y);
            }
          }
        }

        const p1FeetY = p1.y + GameConstants.HitboxStand.y * 0.5;
        if (p1Pose.landingDust) {
          emitDustPuffs(p1.x, p1FeetY, 3 + Math.round(p1Pose.landingIntensity * 3), 0);
        }
        if (p1Pose.skidDust) {
          emitDustPuffs(p1.x, p1FeetY, 2, p1.velocityX >= 0 ? -36 : 36);
        }
        if (p1Pose.koBounceDust) {
          emitDustPuffs(p1.x, p1FeetY, 3, 0);
        }
        if (p1FootfallRun) {
          emitDustPuffs(p1.x, p1FeetY, 1, p1.facingRight ? -24 : 24);
        }
        if (p1Pose.landingTremor > 0) {
          s.screenShake = Math.max(s.screenShake, p1Pose.landingTremor);
        }

        // Subfase 3C: Expresión procedural (60 Hz) + Tela Verlet 2D (tactical/ultra, 0 coste en classic)
        const p1MatchPhase: FighterMatchPhase =
          !s.roundActive && s.roundWinnerId !== null
            ? p1.id === s.roundWinnerId
              ? 'victory'
              : 'defeat'
            : 'fighting';
        exprIn.id = p1.id;
        exprIn.slug = p1Slug;
        exprIn.dtSec = 1 / 60;
        exprIn.worldTick = s.worldTick;
        exprIn.vx = p1.velocityX;
        exprIn.vy = p1.velocityY;
        exprIn.onGround = p1.onGround;
        exprIn.facingRight = p1.facingRight;
        exprIn.isAlive = p1.isAlive;
        exprIn.isRolling = p1IsRolling;
        exprIn.hitstunTicks = p1.hitstunTicks || 0;
        exprIn.weaponType = p1Weapon;
        exprIn.isHolstered = p1.equipState === 'holstered' || p1.equipState === 'holstering';
        exprIn.weaponPickupAnimTicks = p1.weaponPickupAnimTicks || 0;
        exprIn.isAiming = Boolean(p1.isAiming);
        exprIn.isFiring = p1IsFiring;
        exprIn.hasLockedAim = Boolean(p1.hasLockedAim);
        exprIn.isMeleeAttacking = p1IsMelee || p1IsUnarmed;
        exprIn.locomotionPhase = p1.locomotionPhase ?? 0;
        exprIn.locomotionMode = p1.locomotionMode ?? 'idle';
        exprIn.matchPhase = p1MatchPhase;
        exprStore.stepInto(exprIn);

        // Subfase 3D: Muerte Realista Articulada F1 -> F6 para P1 (0 allocs en 60 Hz)
        deathIn.id = p1.id;
        deathIn.slug = p1Slug;
        deathIn.dtSec = 1 / 60;
        deathIn.worldTick = s.worldTick;
        deathIn.x = p1.x;
        deathIn.y = p1.y;
        deathIn.vx = p1.velocityX;
        deathIn.vy = p1.velocityY;
        deathIn.facingRight = p1.facingRight;
        deathIn.isAlive = p1.isAlive;
        deathIn.lastHitDir = p1.lastHitDir || 0;
        deathIn.groundY = p1Pose.trajectory.groundY;
        deathIn.equippedWeapon = p1.equippedWeapon;
        deathIn.isHolstered = p1.equipState === 'holstered' || p1.equipState === 'holstering';
        deathIn.reduceImpactFlashes = reduceImpactFlashesNow;
        const p1DeathPose = deathStore.stepInto(deathIn);
        if (p1DeathPose && p1DeathPose.justHitFloor) {
          emitDustPuffs(p1DeathPose.torsoWorldX, p1DeathPose.groundY, 4, 0);
          const p1MassKg = getFighterMassKg(p1Slug);
          if (p1MassKg >= 95) {
            s.screenShake = Math.max(s.screenShake, p1MassKg >= 120 ? 3.4 : 2.1);
          }
        }

        if (clothEnabledNow) {
          clothIn.id = p1.id;
          clothIn.slug = p1Slug;
          clothIn.worldId = activeWorldId;
          clothIn.worldTick = s.worldTick;
          clothIn.dtSec = 1 / 60;
          clothIn.x = p1.x;
          clothIn.y = p1.y;
          clothIn.vx = p1.velocityX;
          clothIn.vy = p1.velocityY;
          clothIn.facingRight = p1.aimFacingRight ?? p1.facingRight;
          clothIn.isAlive = p1.isAlive;
          clothIn.isRolling = p1IsRolling;
          clothIn.groundY = p1Pose.trajectory.groundY;
          clothIn.liveHeadDx = p1Pose.headWorldDelta.x;
          clothIn.liveHeadDy = p1Pose.headWorldDelta.y;
          clothIn.liveTorsoDx = p1Pose.torsoWorldDelta.x;
          clothIn.liveTorsoDy = p1Pose.torsoWorldDelta.y;
          clothIn.koHeadX = p1DeathPose ? p1DeathPose.headWorldX : undefined;
          clothIn.koHeadY = p1DeathPose ? p1DeathPose.headWorldY : undefined;
          clothIn.koTorsoX = p1DeathPose ? p1DeathPose.torsoWorldX : undefined;
          clothIn.koTorsoY = p1DeathPose ? p1DeathPose.torsoWorldY : undefined;
          clothStore.stepInto(clothIn);
        }
      }

      // 2. BOTS / J2: Detección de movimiento horizontal y animación sincronizada
      for (const inst of s.bots) {
        const b = inst.state;
        const bSpeed = Math.abs(b.velocityX);
        const bIsMovingState =
          b.isAlive &&
          b.onGround &&
          bSpeed > 8 &&
          b.fsm !== PlayerFSMState.Roll &&
          b.fsm !== PlayerFSMState.KnockedDown &&
          b.fsm !== PlayerFSMState.GetUp &&
          b.fsm !== PlayerFSMState.Hitstun &&
          b.fsm !== PlayerFSMState.Dead;

        b.isMovingHorizontally = bIsMovingState;

        const heroSlug = toPlayerRigbySlug(inst.faction);
        const botSlug = getBotSpriteSlug(b.faction);
        const locomotionProf = heroSlug
          ? getPlayerLocomotionProfile(heroSlug)
          : botSlug
            ? getBotLocomotionProfile(botSlug)
            : null;
        let bFootfallRun = false;

        if (bIsMovingState) {
          const mode: 'walk' | 'run' = bSpeed >= PLAYER_CONFIG.RUN_THRESHOLD ? 'run' : 'walk';

          if (locomotionProf) {
            const cycle = mode === 'run' ? locomotionProf.run : locomotionProf.walk;
            const res = advanceLocomotionPhase({
              phase: b.locomotionPhase ?? 0,
              speedPxPerSec: bSpeed,
              dtSec: 1 / 60,
              stridePx: cycle.stridePx,
              effectiveFrames: cycle.effectiveFrames,
              footfalls: cycle.footfalls,
            });
            b.locomotionPhase = res.nextPhase;
            b.locomotionMode = mode;
            b.animFrame = res.frameIndex;
            b.animFrameTimer = 0;
            if (res.footfallTriggered && mode === 'run') {
              bFootfallRun = true;
            }
          } else {
            const isRunning = mode === 'run' && !!s.botSheetConfig?.hasRunSheet;
            const totalFrames = isRunning
              ? (s.botSheetConfig?.runTotalFrames || 6)
              : (s.botSheetConfig?.totalFrames || 14);
            const strideDistancePx = isRunning ? 64 : 54;
            const distanceThisFrame = bSpeed * (1 / 60);
            b.animFrameTimer += (distanceThisFrame / strideDistancePx) * totalFrames;
            if (b.animFrameTimer >= 1) {
              const step = Math.floor(b.animFrameTimer);
              b.animFrame = (b.animFrame + step) % totalFrames;
              b.animFrameTimer -= step;
            }
            b.locomotionMode = mode;
          }

          const botCombatLockedFacing =
            b.isAiming ||
            b.isPistolShooting ||
            b.isRifleShooting ||
            Boolean(b.autoFireActive) ||
            (b.visualRecoilTicks || 0) > 0 ||
            (b.attackCooldown || 0) > 0;
          if (!botCombatLockedFacing && inst.controller && Math.abs(b.velocityX) > 2) {
            b.facingRight = b.velocityX > 0;
          }
        } else {
          b.locomotionPhase = 0;
          b.locomotionMode = 'idle';
          b.animFrame = 0;
          b.animFrameTimer = 0;
          b.animSpeed = 1.0;
        }

        // Paso fijo 60 Hz de Combate Vivo (3B) + Cinemática Física Viva (3A) para Bot / J2
        {
          const bSlug = heroSlug || botSlug || 'thug';
          const bIsHumanP2 = isTwoPlayerLocal && inst.id === 2;
          const bIsRolling = bIsHumanP2
            ? b.isAlive && b.fsm === PlayerFSMState.Roll && s.p2Controller.isActivelyRolling
            : b.isAlive && b.fsm === PlayerFSMState.Roll && b.rollTicks > 0;
          const bRollProg = bIsHumanP2
            ? s.p2Controller.rollProgress
            : Math.min(1, Math.max(0, 1 - b.rollTicks / (GameConstants.RollDurationTicks || 18)));
          const bWeapon =
            (b.isThrowing || b.rigbyActionAnim === 'throw') && b.rigbyThrowWeaponType
              ? b.rigbyThrowWeaponType
              : b.isTwoHandAttacking && b.twoHandAttackWeapon
                ? b.twoHandAttackWeapon
                : b.equippedWeapon;

          const bHeroAnim = heroSlug ? resolvePlayerRigbyAnim(b, bIsRolling) : null;
          const bHeroFrames = heroSlug && bHeroAnim
            ? getPlayerRigbyAnimFrames(heroSlug, bHeroAnim)
            : null;
          const bBotAnim = !heroSlug && botSlug
            ? (bIsRolling ? 'roll' : resolveBotRigbyAnim(b, b.equippedWeapon))
            : null;
          const bBotFrames = !heroSlug && botSlug && bBotAnim
            ? getBotRigbyAnimFramesForSlug(botSlug, bBotAnim)
            : null;

          let bFrameIdx = 0;
          if (heroSlug && bHeroAnim && bHeroFrames) {
            bFrameIdx = selectPlayerRigbyFrameIndex(
              bHeroAnim,
              bHeroFrames,
              b,
              s.worldTick,
              bRollProg,
              heroSlug
            );
          } else if (botSlug && bBotAnim) {
            botFrameOpts.rollProgress = bRollProg;
            botFrameOpts.velocityY = b.velocityY;
            botFrameOpts.slug = botSlug;
            botFrameOpts.locomotionPhase = b.locomotionPhase;
            botFrameOpts.worldTick = s.worldTick;
            const bElapsedSec = b.rigbyActionAnim === bBotAnim
              ? (b.rigbyActionElapsed ?? 0)
              : (b.rigbyAnimTime ?? 0);
            bFrameIdx = selectBotRigbyFrameIndex(bBotAnim, bElapsedSec, botFrameOpts);
          } else {
            bFrameIdx = b.isMeleeComboAttacking
              ? (b.meleeAnimFrame || 0)
              : b.isTwoHandAttacking
                ? (b.twoHandAnimFrame || 0)
                : b.isSwordAttacking
                  ? (b.swordAnimFrame || 0)
                  : b.isOneHandAttacking
                    ? (b.oneHandAnimFrame || 0)
                    : b.isThrowing
                      ? (b.throwAnimFrame || 0)
                      : (b.animFrame || 0);
          }

          const bAnimName = bHeroAnim || bBotAnim || 'idle';
          const bIsUnarmed = Boolean(
            b.isMeleeComboAttacking ||
              b.rigbyActionAnim === 'unarmed' ||
              (bWeapon === WeaponType.Fists && (b.isOneHandAttacking || b.isSwordAttacking))
          );
          const bIsMelee = Boolean(
            b.isOneHandAttacking ||
              b.isSwordAttacking ||
              b.isTwoHandAttacking ||
              b.rigbyActionAnim === 'melee1h' ||
              b.rigbyActionAnim === 'melee2h' ||
              (bWeapon === WeaponType.Chainsaw && b.rigbyActionAnim === 'heavy_hold')
          );
          const bIsThrow = Boolean(b.isThrowing || b.rigbyActionAnim === 'throw');
          const bIsFiring = Boolean(
            b.isPistolShooting ||
              b.isRifleShooting ||
              b.autoFireActive ||
              (b.visualRecoilTicks || 0) > 0 ||
              b.rigbyActionAnim === 'shoot1h' ||
              b.rigbyActionAnim === 'shoot2h' ||
              b.rigbyActionAnim === 'heavy_hold'
          );
          const bEffAim = b.isAiming
            ? (b.aimAngle ?? b.lockedAimAngle ?? 0)
            : b.hasLockedAim
              ? (b.lockedAimAngle ?? b.aimAngle ?? 0)
              : (b.aimAngle ?? 0);

          combatIn.id = b.id;
          combatIn.slug = bSlug;
          combatIn.dtSec = 1 / 60;
          combatIn.worldTick = s.worldTick;
          combatIn.x = b.x;
          combatIn.y = b.y;
          combatIn.facingRight = b.facingRight;
          combatIn.isAlive = b.isAlive;
          combatIn.isRolling = bIsRolling;
          combatIn.isRunning = b.locomotionMode === 'run';
          combatIn.locomotionPhase = b.locomotionPhase ?? 0;
          combatIn.hitstunTicks = b.hitstunTicks || 0;
          combatIn.weaponType = bWeapon;
          combatIn.isAiming = Boolean(b.isAiming);
          combatIn.hasLockedAim = Boolean(b.hasLockedAim);
          combatIn.aimAngle = bEffAim;
          combatIn.isFiring = bIsFiring;
          combatIn.isMeleeAttacking = bIsMelee;
          combatIn.isUnarmedAttacking = bIsUnarmed;
          combatIn.isThrowAttacking = bIsThrow;
          combatIn.animName = bAnimName;
          combatIn.animFrame = bFrameIdx;
          combatIn.attackCooldown = b.attackCooldown || 0;
          combatIn.dryFireCooldownTicks = b.dryFireCooldownTicks || 0;
          combatIn.bowChargeTicks = b.bowChargeTicks || 0;
          combatIn.reduceImpactFlashes = reduceImpactFlashesNow;
          const bCombatPose = combatStore.stepInto(combatIn);

          dynIn.id = b.id;
          dynIn.slug = bSlug;
          dynIn.dtSec = 1 / 60;
          dynIn.worldTick = s.worldTick;
          dynIn.x = b.x;
          dynIn.y = b.y;
          dynIn.vx = b.velocityX;
          dynIn.vy = b.velocityY;
          dynIn.onGround = b.onGround;
          dynIn.facingRight = b.facingRight;
          dynIn.isAlive = b.isAlive;
          dynIn.fsm = b.fsm;
          dynIn.isRolling = bIsRolling;
          dynIn.rollProgress = bRollProg;
          dynIn.isAiming = Boolean(b.isAiming);
          dynIn.hasLockedAim = Boolean(b.hasLockedAim);
          dynIn.hitstunTicks = b.hitstunTicks || 0;
          dynIn.hitFlashTicks = b.hitFlashTicks || 0;
          dynIn.lastHitDir = b.lastHitDir || 0;
          dynIn.health = b.health;
          dynIn.maxHealth = b.maxHealth;
          dynIn.locomotionPhase = b.locomotionPhase ?? 0;
          dynIn.locomotionMode = b.locomotionMode ?? 'idle';
          dynIn.reduceImpactFlashes = reduceImpactFlashesNow;
          dynIn.platforms = s.platforms;
          dynIn.combatLungeX = bCombatPose.rootLungeX;
          const bPose = dynStore.stepInto(dynIn);

          if (bCombatPose.shouldSampleTrail) {
            if (bWeapon === WeaponType.Fists || bIsUnarmed) {
              combatStore.sampleUnarmedTipAndRecord(
                b.id,
                bSlug,
                Boolean(heroSlug),
                bAnimName,
                bFrameIdx,
                b.x,
                b.y,
                b.facingRight,
                heroSlug ? getPlayerRigbyFeetLocalY(b.fsm) : getBotRigbyFeetLocalY(b.fsm),
                bPose.rootPose
              );
            } else if (heroSlug && bHeroAnim && bHeroFrames) {
              pTipParams.slug = heroSlug;
              pTipParams.anim = bHeroAnim;
              pTipParams.frame = bHeroFrames[bFrameIdx] ?? bHeroFrames[0];
              pTipParams.frameIndex = bFrameIdx;
              pTipParams.swordComboStep = b.swordComboStep ?? 0;
              pTipParams.weaponType = bWeapon;
              pTipParams.fsm = b.fsm;
              pTipParams.aimAngle = bEffAim;
              pTipParams.isAiming = Boolean(b.isAiming || b.hasLockedAim);
              pTipParams.recoilProgress = 0;
              pTipParams.bowChargeTicks = b.bowChargeTicks ?? 0;
              pTipParams.worldTick = s.worldTick;
              pTipParams.isHolstered = false;
              pTipParams.combatPose = bCombatPose;
              pTipParams.extraTorsoRad = bPose.extraTorsoRad;
              pTipParams.extraHeadRad = bPose.extraHeadRad;
              pTipParams.worldX = b.x;
              pTipParams.worldY = b.y;
              pTipParams.facingRight = b.facingRight;
              pTipParams.rootPose = bPose.rootPose;
              if (samplePlayerRigbyWeaponTipInto(pTipParams, combatTipOut)) {
                combatStore.recordTrailSample(b.id, combatTipOut.x, combatTipOut.y);
              }
            } else if (botSlug && bBotAnim && bBotFrames) {
              bTipParams.slug = botSlug;
              bTipParams.anim = bBotAnim;
              bTipParams.frame = bBotFrames[bFrameIdx] ?? bBotFrames[0];
              bTipParams.frameIndex = bFrameIdx;
              bTipParams.weaponType = bWeapon;
              bTipParams.fsm = b.fsm;
              bTipParams.aimAngle = bEffAim;
              bTipParams.isAiming = Boolean(b.isAiming || b.hasLockedAim);
              bTipParams.recoilProgress = 0;
              bTipParams.bowChargeTicks = b.bowChargeTicks ?? 0;
              bTipParams.worldTick = s.worldTick;
              bTipParams.isHolstered = false;
              bTipParams.combatPose = bCombatPose;
              bTipParams.extraTorsoRad = bPose.extraTorsoRad;
              bTipParams.extraHeadRad = bPose.extraHeadRad;
              bTipParams.worldX = b.x;
              bTipParams.worldY = b.y;
              bTipParams.facingRight = b.facingRight;
              bTipParams.rootPose = bPose.rootPose;
              if (sampleBotRigbyWeaponTipInto(bTipParams, combatTipOut)) {
                combatStore.recordTrailSample(b.id, combatTipOut.x, combatTipOut.y);
              }
            }
          }

          const bFeetY = b.y + GameConstants.HitboxStand.y * 0.5;
          if (bPose.landingDust) {
            emitDustPuffs(b.x, bFeetY, 3 + Math.round(bPose.landingIntensity * 3), 0);
          }
          if (bPose.skidDust) {
            emitDustPuffs(b.x, bFeetY, 2, b.velocityX >= 0 ? -36 : 36);
          }
          if (bPose.koBounceDust) {
            emitDustPuffs(b.x, bFeetY, 3, 0);
          }
          if (bFootfallRun) {
            emitDustPuffs(b.x, bFeetY, 1, b.facingRight ? -24 : 24);
          }
          if (bPose.landingTremor > 0) {
            s.screenShake = Math.max(s.screenShake, bPose.landingTremor);
          }

          // Subfase 3C: Expresión procedural (60 Hz) + Tela Verlet 2D (tactical/ultra, 0 coste en classic)
          const bMatchPhase: FighterMatchPhase =
            !s.roundActive && s.roundWinnerId !== null
              ? b.id === s.roundWinnerId
                ? 'victory'
                : 'defeat'
              : 'fighting';
          exprIn.id = b.id;
          exprIn.slug = bSlug;
          exprIn.dtSec = 1 / 60;
          exprIn.worldTick = s.worldTick;
          exprIn.vx = b.velocityX;
          exprIn.vy = b.velocityY;
          exprIn.onGround = b.onGround;
          exprIn.facingRight = b.facingRight;
          exprIn.isAlive = b.isAlive;
          exprIn.isRolling = bIsRolling;
          exprIn.hitstunTicks = b.hitstunTicks || 0;
          exprIn.weaponType = bWeapon;
          exprIn.isHolstered = b.equipState === 'holstered' || b.equipState === 'holstering';
          exprIn.weaponPickupAnimTicks = b.weaponPickupAnimTicks || 0;
          exprIn.isAiming = Boolean(b.isAiming);
          exprIn.isFiring = bIsFiring;
          exprIn.hasLockedAim = Boolean(b.hasLockedAim);
          exprIn.isMeleeAttacking = bIsMelee || bIsUnarmed;
          exprIn.locomotionPhase = b.locomotionPhase ?? 0;
          exprIn.locomotionMode = b.locomotionMode ?? 'idle';
          exprIn.matchPhase = bMatchPhase;
          exprStore.stepInto(exprIn);

          // Subfase 3D: Muerte Realista Articulada F1 -> F6 para Bot / J2 (0 allocs en 60 Hz)
          deathIn.id = b.id;
          deathIn.slug = bSlug;
          deathIn.dtSec = 1 / 60;
          deathIn.worldTick = s.worldTick;
          deathIn.x = b.x;
          deathIn.y = b.y;
          deathIn.vx = b.velocityX;
          deathIn.vy = b.velocityY;
          deathIn.facingRight = b.facingRight;
          deathIn.isAlive = b.isAlive;
          deathIn.lastHitDir = b.lastHitDir || 0;
          deathIn.groundY = bPose.trajectory.groundY;
          deathIn.equippedWeapon = b.equippedWeapon;
          deathIn.isHolstered = b.equipState === 'holstered' || b.equipState === 'holstering';
          deathIn.reduceImpactFlashes = reduceImpactFlashesNow;
          const bDeathPose = deathStore.stepInto(deathIn);
          if (bDeathPose && bDeathPose.justHitFloor) {
            emitDustPuffs(bDeathPose.torsoWorldX, bDeathPose.groundY, 4, 0);
            const bMassKg = getFighterMassKg(bSlug);
            if (bMassKg >= 95) {
              s.screenShake = Math.max(s.screenShake, bMassKg >= 120 ? 3.4 : 2.1);
            }
          }

          if (clothEnabledNow) {
            clothIn.id = b.id;
            clothIn.slug = bSlug;
            clothIn.worldId = activeWorldId;
            clothIn.worldTick = s.worldTick;
            clothIn.dtSec = 1 / 60;
            clothIn.x = b.x;
            clothIn.y = b.y;
            clothIn.vx = b.velocityX;
            clothIn.vy = b.velocityY;
            clothIn.facingRight = b.aimFacingRight ?? b.facingRight;
            clothIn.isAlive = b.isAlive;
            clothIn.isRolling = bIsRolling;
            clothIn.groundY = bPose.trajectory.groundY;
            clothIn.liveHeadDx = bPose.headWorldDelta.x;
            clothIn.liveHeadDy = bPose.headWorldDelta.y;
            clothIn.liveTorsoDx = bPose.torsoWorldDelta.x;
            clothIn.liveTorsoDy = bPose.torsoWorldDelta.y;
            clothIn.koHeadX = bDeathPose ? bDeathPose.headWorldX : undefined;
            clothIn.koHeadY = bDeathPose ? bDeathPose.headWorldY : undefined;
            clothIn.koTorsoX = bDeathPose ? bDeathPose.torsoWorldX : undefined;
            clothIn.koTorsoY = bDeathPose ? bDeathPose.torsoWorldY : undefined;
            clothStore.stepInto(clothIn);
          }
        }

        // Reloj de animación Rigby2D para los 15 bots canónicos (15 FPS base, arranque en frame 0 al cambiar estado)
        if (botSlug) {
          preloadBotRigbySheet(botSlug);
          const nextRigbyAnim = resolveBotRigbyAnim(b, b.equippedWeapon);
          if (b.rigbyAnim !== nextRigbyAnim) {
            b.rigbyAnim = nextRigbyAnim;
            b.rigbyAnimTime = 0;
          } else {
            const strideScale =
              nextRigbyAnim === 'walk'
                ? Math.min(1.35, Math.max(0.7, bSpeed / 140))
                : nextRigbyAnim === 'run'
                ? Math.min(1.4, Math.max(0.85, bSpeed / PLAYER_CONFIG.RUN_THRESHOLD))
                : 1.0;
            b.rigbyAnimTime = (b.rigbyAnimTime ?? 0) + (1 / 60) * strideScale;
          }
        }
      }

      // ─────────────────────────────────────────────────────────
      // 4. MECÁNICAS DE MUNDO INTERACTIVAS
      // ─────────────────────────────────────────────────────────

      // 4.1. CINTA TRANSPORTADORA (ZONA INDUSTRIAL / FUNDICIÓN)
      s.conveyors.forEach((conv) => {
        const dirMult = conv.direction === 'left' ? -1 : 1;
        const pushAmount = conv.speed * dirMult;
        const minArenaX = GameConstants.HitboxStand.x / 2 + 20;
        const maxArenaX = 960 - GameConstants.HitboxStand.x / 2 - 20;

        const isStandingOnConveyor = (f: PlayerState): boolean => {
          if (!f.isAlive || !f.onGround) return false;
          const isLow =
            f.fsm === PlayerFSMState.Crouch ||
            f.fsm === PlayerFSMState.Roll ||
            f.fsm === PlayerFSMState.CrouchSlide;
          const feetY = f.y + (isLow ? GameConstants.HitboxCrouch.y : GameConstants.HitboxStand.y) / 2;
          return (
            f.x >= conv.x - 10 &&
            f.x <= conv.x + conv.w + 10 &&
            Math.abs(feetY - conv.y) <= 8
          );
        };

        // Empujar P1 si está parado sobre la cinta (respetando muros)
        if (isStandingOnConveyor(p1)) {
          const nextX = Math.max(minArenaX, Math.min(maxArenaX, p1.x + pushAmount));
          p1.x = nextX;
          s.p1Controller.x = nextX;
        }

        // Empujar bots y P2 si están parados sobre la cinta
        for (const inst of s.bots) {
          const b = inst.state;
          if (isStandingOnConveyor(b)) {
            const nextX = Math.max(minArenaX, Math.min(maxArenaX, b.x + pushAmount));
            b.x = nextX;
            if (inst.controller && isTwoPlayerLocal) {
              inst.controller.x = nextX;
            }
          }
        }

        // Empujar armas y medkits dentro de los límites de la cinta para que no floten en el vacío
        s.worldWeapons.forEach((w) => {
          if (w.x >= conv.x && w.x <= conv.x + conv.w && Math.abs(w.baseY - (conv.y - 10)) < 24) {
            w.x = Math.max(conv.x + 12, Math.min(conv.x + conv.w - 12, w.x + pushAmount));
          }
        });

        s.medkits.forEach((m) => {
          if (m.x >= conv.x && m.x <= conv.x + conv.w && Math.abs(m.baseY - (conv.y - 10)) < 24) {
            m.x = Math.max(conv.x + 12, Math.min(conv.x + conv.w - 12, m.x + pushAmount));
          }
        });
      });

      // 4.2. PRENSA HIDRÁULICA (ZONA INDUSTRIAL)
      s.presses.forEach((press) => {
        press.tick = (press.tick + 1) % press.cycle;

        // Fase de ciclo:
        // 0 - 110: Arriba (Retraída)
        // 110 - 125: Descenso veloz (Slam)
        // 125 - 155: Aplastando en el suelo
        // 155 - 180: Retorno gradual hacia arriba
        if (press.tick < 110) {
          press.currentY = press.baseY;
          press.hasSlammedThisCycle = false;
        } else if (press.tick >= 110 && press.tick <= 125) {
          const progress = (press.tick - 110) / 15;
          press.currentY = press.baseY + progress * press.maxDrop;
          if (press.tick >= 122 && !press.hasSlammedThisCycle) {
            press.hasSlammedThisCycle = true;
            sounds.playHydraulicSlam();
            s.screenShake = 10;
            addSparks(press.x + press.w / 2, press.currentY + press.h, '#f97316', 16);

            // P-D2: Daño por prensa a todos los combatientes mediante CombatSystem.applyHit
            allFighters.forEach((target) => {
              if (
                target.isAlive &&
                Math.abs(target.x - (press.x + press.w / 2)) < press.w / 2 + 10 &&
                target.y >= press.currentY &&
                target.y <= press.currentY + press.h + 30
              ) {
                CombatSystem.applyHit(target, {
                  damage: press.crushDamage,
                  kbX: 0,
                  kbY: 40,
                  stunTicks: GameConstants.HitstunTicksStrong,
                  hitStop: 5,
                  causedKnockdown: true,
                  screenShake: 12,
                });
                if (target.id === s.p1.id || (target.id === 2 && isTwoPlayerLocal)) {
                  syncControllerOnHit(s, target, isTwoPlayerLocal);
                } else {
                  const tInst = s.bots.find((b) => b.id === target.id);
                  if (tInst?.controller) {
                    tInst.controller.cancelRoll(true);
                    tInst.controller.setPosition(target.x, target.y);
                    tInst.controller.vx = target.velocityX;
                    tInst.controller.vy = target.velocityY;
                  }
                }
                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: '¡APLASTADO!',
                  x: target.x,
                  y: target.y - 30,
                  color: '#ef4444',
                  life: 45,
                });
              }
            });
          }
        } else if (press.tick > 125 && press.tick <= 155) {
          press.currentY = press.baseY + press.maxDrop;
        } else {
          const retProg = (press.tick - 155) / 25;
          press.currentY = press.baseY + (1 - retProg) * press.maxDrop;
        }
      });

      // ── FÍSICA DE INERCIA Y COLISIÓN PARA CAJAS Y BARRILES (Superfighters) ──
      s.crates.forEach((crate) => {
        if (crate.vx && Math.abs(crate.vx) > 3) {
          crate.x += crate.vx * (1 / 60);
          crate.vx *= 0.91; // Fricción
          if (crate.x < 15) { crate.x = 15; crate.vx = -crate.vx * 0.4; }
          if (crate.x + crate.w > ARENA_WIDTH - 15) { crate.x = ARENA_WIDTH - 15 - crate.w; crate.vx = -crate.vx * 0.4; }
        }
      });

      s.barrels.forEach((barrel) => {
        if (barrel.vx && Math.abs(barrel.vx) > 3) {
          barrel.x += barrel.vx * (1 / 60);
          barrel.vx *= 0.93; // Fricción en suelo
          if (barrel.x < 15) { barrel.x = 15; barrel.vx = -barrel.vx * 0.4; }
          if (barrel.x + barrel.w > ARENA_WIDTH - 15) { barrel.x = ARENA_WIDTH - 15 - barrel.w; barrel.vx = -barrel.vx * 0.4; }

          // P-D2: Barriles en movimiento a gran velocidad impactando a combatientes (CombatSystem.applyHit)
          const currentVx = barrel.vx;
          if (Math.abs(currentVx) > 85) {
            allFighters.forEach((target) => {
              if (!target.isAlive) return;
              if (Math.hypot((barrel.x + barrel.w / 2) - target.x, (barrel.y + barrel.h / 2) - target.y) < 32) {
                barrel.health -= 15;
                const barrelAttacker = barrel.lastHitterId !== undefined ? allFighters.find((f) => f.id === barrel.lastHitterId) : undefined;
                CombatSystem.applyHit(target, {
                  damage: 16,
                  kbX: currentVx * 0.75,
                  kbY: -150,
                  stunTicks: GameConstants.HitstunTicksStrong,
                  hitStop: 4,
                  causedKnockdown: true,
                  attacker: barrelAttacker,
                  screenShake: 8,
                });
                if (target.id === s.p1.id || (target.id === 2 && isTwoPlayerLocal)) {
                  syncControllerOnHit(s, target, isTwoPlayerLocal);
                } else {
                  const tInst = s.bots.find((b) => b.id === target.id);
                  if (tInst?.controller) {
                    tInst.controller.cancelRoll(true);
                    tInst.controller.setPosition(target.x, target.y);
                    tInst.controller.vx = target.velocityX;
                    tInst.controller.vy = target.velocityY;
                  }
                }
                sounds.playHit();
                addSparks(target.x, target.y, '#f97316', 15);
                s.floatingTexts.push({
                  id: s.nextEntityId++,
                  text: '¡IMPACTO DE BARRIL! -16',
                  x: target.x,
                  y: target.y - 30,
                  color: '#f97316',
                  life: 35,
                });
              }
            });
          }
        }
      });

      // 4.3. COMPROBAR DESTRUCCIÓN DE CAJAS
      for (let i = s.crates.length - 1; i >= 0; i--) {
        const crate = s.crates[i];
        if (crate.health <= 0) {
          sounds.playCrateBreak();
          addSparks(crate.x + crate.w / 2, crate.y + crate.h / 2, '#d97706', 20);
          addSparks(crate.x + crate.w / 2, crate.y + crate.h / 2, '#78350f', 15);

          // Soltar arma, paquete de granadas tácticas o botiquín
          const dropRoll = Math.random();
          if (dropRoll < 0.38) {
            // Suelta arma
            const wpn = SpawnableWeaponsList[Math.floor(Math.random() * SpawnableWeaponsList.length)];
            s.worldWeapons.push({
              id: s.nextEntityId++,
              weaponType: wpn,
              x: crate.x + crate.w / 2,
              y: crate.y,
              baseY: crate.y,
              bobTicks: 0,
              ageTicks: 0,
              maxLifeTicks: 900,
              pickupCooldownTicks: 25,
            });
            s.floatingTexts.push({
              id: s.nextEntityId++,
              text: '¡ARMA ENCONTRADA!',
              x: crate.x + crate.w / 2,
              y: crate.y - 20,
              color: '#38bdf8',
              life: 40,
            });
          } else if (dropRoll < 0.72) {
            // Suelta paquete de granadas tácticas (aporta +2 al inventario limitado)
            const gTypes = ALL_GRENADE_TYPES;
            const pickedType = gTypes[Math.floor(Math.random() * gTypes.length)];
            s.grenadePickups.push({
              id: s.nextEntityId++,
              type: pickedType,
              amount: 2,
              x: crate.x + crate.w / 2,
              y: crate.y,
              baseY: crate.y,
              bobTicks: 0,
            });
            s.floatingTexts.push({
              id: s.nextEntityId++,
              text: `¡${GRENADE_DATABASE[pickedType].shortName} x2!`,
              x: crate.x + crate.w / 2,
              y: crate.y - 20,
              color: GRENADE_DATABASE[pickedType].color,
              life: 40,
            });
          } else {
            // Suelta botiquín
            s.medkits.push({
              id: s.nextEntityId++,
              x: crate.x + crate.w / 2,
              y: crate.y,
              baseY: crate.y,
              bobTicks: 0,
            });
            s.floatingTexts.push({
              id: s.nextEntityId++,
              text: '¡BOTIQUÍN!',
              x: crate.x + crate.w / 2,
              y: crate.y - 20,
              color: '#22c55e',
              life: 40,
            });
          }

          s.crates.splice(i, 1);
        }
      }

      // 4.4. COMPROBAR EXPLOSIÓN DE BARRILES
      for (let i = s.barrels.length - 1; i >= 0; i--) {
        const barrel = s.barrels[i];
        if (barrel.health <= 0) {
          createExplosion(barrel.x + barrel.w / 2, barrel.y + barrel.h / 2, 95, 55, true, barrel.lastHitterId);
          s.floatingTexts.push({
            id: s.nextEntityId++,
            text: '¡BARRIL EXPLOSIVO!',
            x: barrel.x + barrel.w / 2,
            y: barrel.y - 25,
            color: '#f97316',
            life: 45,
          });
          s.barrels.splice(i, 1);
        }
      }

      // 4.5. RECOLECCIÓN DE BOTIQUINES (+35 HP)
      for (let i = s.medkits.length - 1; i >= 0; i--) {
        const med = s.medkits[i];
        med.bobTicks++;
        med.y = med.baseY + Math.sin(med.bobTicks * 0.1) * 4;

        // P1 recoge
        if (p1.isAlive && Math.hypot(med.x - p1.x, med.y - p1.y) < 32) {
          p1.health = Math.min(p1.maxHealth, p1.health + 35);
          sounds.playMedkit();
          addSparks(med.x, med.y, '#22c55e', 14);
          s.floatingTexts.push({
            id: s.nextEntityId++,
            text: '+35 HP',
            x: p1.x,
            y: p1.y - 30,
            color: '#22c55e',
            life: 45,
          });
          s.medkits.splice(i, 1);
          continue;
        }

        // Bots recogen
        for (const inst of s.bots) {
          const b = inst.state;
          if (b.isAlive && Math.hypot(med.x - b.x, med.y - b.y) < 32) {
            b.health = Math.min(b.maxHealth, b.health + 35);
            sounds.playMedkit();
            addSparks(med.x, med.y, '#22c55e', 14);
            s.floatingTexts.push({
              id: s.nextEntityId++,
              text: '+35 HP',
              x: b.x,
              y: b.y - 30,
              color: '#22c55e',
              life: 45,
            });
            s.medkits.splice(i, 1);
            break;
          }
        }
      }

      // 4.6. RECOLECCIÓN DE GRANADAS EN EL MAPA (LÍMITE ESTRICTO DE 8 EN INVENTARIO)
      for (let i = s.grenadePickups.length - 1; i >= 0; i--) {
        const gp = s.grenadePickups[i];
        gp.bobTicks++;
        gp.y = gp.baseY + Math.sin(gp.bobTicks * 0.09) * 4;
        const gCfg = GRENADE_DATABASE[gp.type];

        // P1 pickup
        if (p1.isAlive && Math.hypot(gp.x - p1.x, gp.y - p1.y) < 32) {
          if (canAddGrenade(s.p1Grenades)) {
            const added = addGrenades(s.p1Grenades, gp.type, gp.amount);
            sounds.playPickup();
            addSparks(gp.x, gp.y, gCfg.color, 12);
            s.floatingTexts.push({
              id: s.nextEntityId++,
              text: `+${added} ${gCfg.shortName} (${s.p1Grenades.ammo[gp.type]}/${GRENADE_MAX_CAPACITY})`,
              x: p1.x,
              y: p1.y - 30,
              color: gCfg.color,
              life: 45,
            });
            s.grenadePickups.splice(i, 1);
            continue;
          } else if (s.worldTick % 35 === 0) {
            s.floatingTexts.push({
              id: s.nextEntityId++,
              text: `¡BOLSA LLENA (${GRENADE_MAX_CAPACITY}/${GRENADE_MAX_CAPACITY})!`,
              x: p1.x,
              y: p1.y - 30,
              color: '#f59e0b',
              life: 25,
            });
          }
        }

        // Bots / J2 pickup
        for (const inst of s.bots) {
          const b = inst.state;
          if (b.isAlive && Math.hypot(gp.x - b.x, gp.y - b.y) < 32) {
            if (canAddGrenade(inst.grenades)) {
              const added = addGrenades(inst.grenades, gp.type, gp.amount);
              sounds.playPickup();
              addSparks(gp.x, gp.y, gCfg.color, 12);
              s.floatingTexts.push({
                id: s.nextEntityId++,
                text: `+${added} ${gCfg.shortName} (${inst.grenades.ammo[gp.type]}/${GRENADE_MAX_CAPACITY})`,
                x: b.x,
                y: b.y - 30,
                color: gCfg.color,
                life: 45,
              });
              s.grenadePickups.splice(i, 1);
              break;
            }
          }
        }
      }

      // Animación vertical de armas en el suelo y recolección determinista (1 arma más cercana por tick/cooldown)
      for (const w of s.worldWeapons) {
        w.bobTicks++;
        w.y = w.baseY + Math.sin(w.bobTicks * 0.08) * 5;
      }

      const p1Controls = isTwoPlayerLocal ? CONTROLS.LOCAL_1V1_P1 : CONTROLS.SOLO;
      const p1WantsSwap =
        p1.fsm === PlayerFSMState.Crouch || isAnyPressed(keys, p1Controls.down);
      tryPickupNearestWorldWeapon(
        s,
        p1,
        s.p1Controller,
        s.p1Grenades,
        p1WantsSwap,
        true,
        '#38bdf8'
      );

      for (const inst of s.bots) {
        const bState = inst.state;
        if (!bState.isAlive) continue;
        const botWantsSwap =
          bState.fsm === PlayerFSMState.Crouch ||
          inst.ai.currentState === BotAIState.Pickup ||
          (isTwoPlayerLocal && inst.id === 2 && isAnyPressed(keys, CONTROLS.LOCAL_1V1_P2.down));
        tryPickupNearestWorldWeapon(
          s,
          bState,
          inst.controller || s.p2Controller,
          inst.grenades,
          botWantsSwap,
          Boolean(bState.inventory),
          inst.color || '#f87171'
        );
      }

      // 4.4. CICLOS DE APARICIÓN Y DESAPARICIÓN DE ARMAS (SPAWNS Y ARMAS CAÍDAS)
      updateWeaponSpawns(s);

      // ─────────────────────────────────────────────────────────
      // 5. PROYECTILES Y COLISIONES
      // ─────────────────────────────────────────────────────────
      for (let i = s.projectiles.length - 1; i >= 0; i--) {
        const pr = s.projectiles[i];
        pr.lifeTicks++;

        if (pr.isGrenade) {
          // 1. Proyectil pegado a una superficie (C4 / Mina)
          if (pr.isStuck) {
            pr.vx = 0;
            pr.vy = 0;
            pr.rotationSpeed = 0;

            // Mina de proximidad: detona si cualquier combatiente enemigo se acerca (radio 20px)
            if (pr.weaponType === WeaponType.Mine) {
              if (pr.lifeTicks > 15) {
                const triggered = allFighters.some(
                  (target) =>
                    target.isAlive &&
                    target.id !== pr.shooterId &&
                    !isSameTeam(pr.shooterId, target.id) &&
                    Math.hypot(pr.x - target.x, pr.y - target.y) <= 20
                );
                if (triggered) {
                  triggerGrenadeDetonation(s, pr);
                  s.projectiles.splice(i, 1);
                  continue;
                }
              }
            }

            // C4: Parpadeo de LED rojo en la superficie
            if (pr.weaponType === WeaponType.C4 && pr.lifeTicks % 15 === 0) {
              addSparks(pr.x, pr.y - 4, '#ef4444', 1);
            }

            // Temporizador de detonación de C4 / Mina pegados
            const maxFuse = pr.maxLifeTicks || (pr.weaponType === WeaponType.C4 ? 80 : 360);
            if (pr.lifeTicks >= maxFuse) {
              triggerGrenadeDetonation(s, pr);
              s.projectiles.splice(i, 1);
              continue;
            }

            continue;
          }

          // 2. Proyectil en vuelo: Estela de partículas
          if (Math.random() < 0.45) {
            const gType = pr.grenadeType || GrenadeType.Frag;
            const trailColor =
              gType === GrenadeType.Flashbang
                ? '#e0f2fe'
                : gType === GrenadeType.Smoke
                ? '#94a3b8'
                : gType === GrenadeType.Molotov
                ? '#f97316'
                : pr.weaponType === WeaponType.C4
                ? '#ef4444'
                : pr.weaponType === WeaponType.Mine
                ? '#f59e0b'
                : '#64748b';
            s.particles.push({
              x: pr.x,
              y: pr.y,
              vx: (Math.random() - 0.5) * 12,
              vy: (Math.random() - 0.5) * 12,
              life: 10,
              maxLife: 14,
              color: trailColor,
              size: gType === GrenadeType.Smoke ? 4 : 2.5,
            });
          }

          // 3. Impacto directo en el aire de Molotov contra combatientes
          const isMolotov = pr.grenadeType === GrenadeType.Molotov || pr.isMolotov;
          if (isMolotov) {
            let hitTarget: PlayerState | null = null;
            for (const target of allFighters) {
              if (target.isAlive && target.id !== pr.shooterId && Math.hypot(pr.x - target.x, pr.y - (target.y - 10)) < 24) {
                hitTarget = target;
                break;
              }
            }
            if (hitTarget) {
              triggerGrenadeDetonation(s, pr);
              s.projectiles.splice(i, 1);
              continue;
            }
          }

          // 4. Impacto directo de Béisbol contra combatientes
          if (pr.weaponType === WeaponType.Baseball) {
            let hitTarget: PlayerState | null = null;
            for (const target of allFighters) {
              if (target.isAlive && target.id !== pr.shooterId && Math.hypot(pr.x - target.x, pr.y - (target.y - 10)) < 24) {
                hitTarget = target;
                break;
              }
            }
            if (hitTarget) {
              const attacker = allFighters.find((f) => f.id === pr.shooterId);
              const hitRes = CombatSystem.applyHit(hitTarget, {
                damage: pr.damage,
                kbX: (pr.vx > 0 ? 1 : -1) * 90,
                stunTicks: pr.stunTicks || 30,
                attacker,
                weaponType: WeaponType.Baseball,
              });
              metricsRef.current.recordHit({
                attackerId: pr.shooterId,
                victimId: hitTarget.id,
                damage: hitRes.finalDamage,
                isProjectile: true,
                isMelee: false,
                causedKnockdown: hitRes.causedKnockdown,
                causedDeath: hitRes.isDead,
                weaponLabel: formatWeaponKillLabel(WeaponType.Baseball),
              });
              hitTarget.velocityX += pr.vx * 0.45;
              sounds.playPunch();
              addSparks(pr.x, pr.y, '#f8fafc', 10);
              s.floatingTexts.push({
                id: s.nextEntityId++,
                text: `¡BÉISBOL! -${Math.round(hitRes.finalDamage)}`,
                x: hitTarget.x,
                y: hitTarget.y - 30,
                color: '#f8fafc',
                life: 30,
              });
              s.projectiles.splice(i, 1);
              continue;
            }
          }

          // 5. Simulación de física y colisiones multi-superficie en sub-pasos (sin tunneling)
          const subSteps = 2;
          const subDt = (1 / 60) / subSteps;
          const R = 5; // Hitbox compacta de radio 5px (evita colisiones con aire o atascos)
          const isStickable = pr.weaponType === WeaponType.C4 || pr.weaponType === WeaponType.Mine;
          let detonated = false;

          for (let step = 0; step < subSteps; step++) {
            if (pr.isStuck) break;

            // Gravedad
            pr.vy += GameConstants.Gravity * subDt;
            if (pr.vy > 950) pr.vy = 950;

            const prevX = pr.x;
            const prevY = pr.y;
            let curX = prevX + pr.vx * subDt;
            let curY = prevY + pr.vy * subDt;

            // A) PLATAFORMAS ATRAVESABLES (One-Way)
            // Solo colisionan desde arriba cuando el proyectil desciende (vy >= 0)
            if (pr.vy >= 0) {
              for (const plat of s.platforms) {
                const isOneWay = plat.isOneWay || plat.h <= 14;
                if (!isOneWay) continue;
                if (
                  prevY + R <= plat.y + 6 &&
                  curY + R >= plat.y &&
                  curX >= plat.x - R &&
                  curX <= plat.x + plat.w + R
                ) {
                  curY = plat.y - R;
                  if (isMolotov) {
                    pr.x = curX;
                    pr.y = curY;
                    triggerGrenadeDetonation(s, pr);
                    s.projectiles.splice(i, 1);
                    detonated = true;
                    break;
                  }
                  if (isStickable) {
                    pr.x = curX;
                    pr.y = curY;
                    pr.isStuck = true;
                    pr.stuckSurface = 'floor';
                    pr.vx = 0;
                    pr.vy = 0;
                    pr.rotationSpeed = 0;
                    sounds.playPickup();
                    addSparks(curX, curY + R, pr.color, 4);
                    break;
                  }
                  // Rebote físico elástico en la plataforma
                  pr.vy = -pr.vy * (pr.weaponType === WeaponType.Baseball ? 0.72 : 0.58);
                  pr.vx *= 0.82;
                  pr.rotationSpeed = (pr.rotationSpeed || 0.1) * 0.7;
                  if (Math.abs(pr.vy) < 32) {
                    pr.vy = 0;
                    pr.vx *= 0.88;
                    pr.rotationSpeed *= 0.82;
                  }
                  sounds.playGrenadeBounce();
                  addSparks(curX, curY + R, '#e2e8f0', 2);
                  if (pr.weaponType === WeaponType.Baseball) {
                    pr.bounceCount = (pr.bounceCount || 0) + 1;
                    if (pr.bounceCount >= (pr.maxBounces ?? 3)) {
                      s.projectiles.splice(i, 1);
                      detonated = true;
                    }
                  }
                  break;
                }
              }
              if (detonated || pr.isStuck) break;
            }

            // B) PLATAFORMAS SÓLIDAS, PAREDES, TECHOS, CAJAS Y BARRILES
            const solidBoxes: { x: number; y: number; w: number; h: number }[] = [];
            for (const plat of s.platforms) {
              const isOneWay = plat.isOneWay || plat.h <= 14;
              if (!isOneWay) {
                solidBoxes.push(plat);
              }
            }
            for (const crate of s.crates) {
              if (crate.health > 0) {
                solidBoxes.push(crate);
              }
            }
            for (const barrel of s.barrels) {
              if (barrel.health > 0) {
                solidBoxes.push(barrel);
              }
            }

            for (const box of solidBoxes) {
              const closestX = Math.max(box.x, Math.min(curX, box.x + box.w));
              const closestY = Math.max(box.y, Math.min(curY, box.y + box.h));
              const distX = curX - closestX;
              const distY = curY - closestY;
              const distSq = distX * distX + distY * distY;
              const inside = curX >= box.x && curX <= box.x + box.w && curY >= box.y && curY <= box.y + box.h;

              if (distSq < R * R || inside) {
                if (isMolotov) {
                  pr.x = curX;
                  pr.y = curY;
                  triggerGrenadeDetonation(s, pr);
                  s.projectiles.splice(i, 1);
                  detonated = true;
                  break;
                }

                // Identificar cara de colisión
                const hitTop = prevY + R <= box.y + 4 && pr.vy >= 0;
                const hitBottom = prevY - R >= box.y + box.h - 4 && pr.vy <= 0;
                const hitLeft = prevX + R <= box.x + 4 && pr.vx >= 0;
                const hitRight = prevX - R >= box.x + box.w - 4 && pr.vx <= 0;

                if (hitTop) {
                  curY = box.y - R;
                  if (isStickable) {
                    pr.x = curX;
                    pr.y = curY;
                    pr.isStuck = true;
                    pr.stuckSurface = 'floor';
                    pr.vx = 0;
                    pr.vy = 0;
                    pr.rotationSpeed = 0;
                    sounds.playPickup();
                    addSparks(curX, curY + R, pr.color, 4);
                    break;
                  }
                  pr.vy = -pr.vy * (pr.weaponType === WeaponType.Baseball ? 0.72 : 0.58);
                  pr.vx *= 0.82;
                  pr.rotationSpeed = (pr.rotationSpeed || 0.1) * 0.7;
                  if (Math.abs(pr.vy) < 32) {
                    pr.vy = 0;
                    pr.vx *= 0.88;
                    pr.rotationSpeed *= 0.82;
                  }
                  sounds.playGrenadeBounce();
                  addSparks(curX, curY + R, '#e2e8f0', 2);
                  if (pr.weaponType === WeaponType.Baseball) {
                    pr.bounceCount = (pr.bounceCount || 0) + 1;
                    if (pr.bounceCount >= (pr.maxBounces ?? 3)) {
                      s.projectiles.splice(i, 1);
                      detonated = true;
                    }
                  }
                  break;
                } else if (hitBottom) {
                  curY = box.y + box.h + R;
                  if (isStickable) {
                    pr.x = curX;
                    pr.y = curY;
                    pr.isStuck = true;
                    pr.stuckSurface = 'ceiling';
                    pr.vx = 0;
                    pr.vy = 0;
                    pr.rotationSpeed = 0;
                    sounds.playPickup();
                    addSparks(curX, curY - R, pr.color, 4);
                    break;
                  }
                  pr.vy = -pr.vy * (pr.weaponType === WeaponType.Baseball ? 0.72 : 0.58);
                  pr.vx *= 0.82;
                  sounds.playGrenadeBounce();
                  addSparks(curX, curY - R, '#e2e8f0', 2);
                  if (pr.weaponType === WeaponType.Baseball) {
                    pr.bounceCount = (pr.bounceCount || 0) + 1;
                    if (pr.bounceCount >= (pr.maxBounces ?? 3)) {
                      s.projectiles.splice(i, 1);
                      detonated = true;
                    }
                  }
                  break;
                } else if (hitLeft) {
                  curX = box.x - R;
                  if (isStickable) {
                    pr.x = curX;
                    pr.y = curY;
                    pr.isStuck = true;
                    pr.stuckSurface = 'wall';
                    pr.vx = 0;
                    pr.vy = 0;
                    pr.rotationSpeed = 0;
                    sounds.playPickup();
                    addSparks(curX + R, curY, pr.color, 4);
                    break;
                  }
                  pr.vx = -pr.vx * (pr.weaponType === WeaponType.Baseball ? 0.75 : 0.65);
                  pr.rotationSpeed = -(pr.rotationSpeed || 0.15) * 0.75;
                  sounds.playGrenadeBounce();
                  addSparks(curX + R, curY, '#e2e8f0', 2);
                  if (pr.weaponType === WeaponType.Baseball) {
                    pr.bounceCount = (pr.bounceCount || 0) + 1;
                    if (pr.bounceCount >= (pr.maxBounces ?? 3)) {
                      s.projectiles.splice(i, 1);
                      detonated = true;
                    }
                  }
                  break;
                } else if (hitRight) {
                  curX = box.x + box.w + R;
                  if (isStickable) {
                    pr.x = curX;
                    pr.y = curY;
                    pr.isStuck = true;
                    pr.stuckSurface = 'wall';
                    pr.vx = 0;
                    pr.vy = 0;
                    pr.rotationSpeed = 0;
                    sounds.playPickup();
                    addSparks(curX - R, curY, pr.color, 4);
                    break;
                  }
                  pr.vx = -pr.vx * (pr.weaponType === WeaponType.Baseball ? 0.75 : 0.65);
                  pr.rotationSpeed = -(pr.rotationSpeed || 0.15) * 0.75;
                  sounds.playGrenadeBounce();
                  addSparks(curX - R, curY, '#e2e8f0', 2);
                  if (pr.weaponType === WeaponType.Baseball) {
                    pr.bounceCount = (pr.bounceCount || 0) + 1;
                    if (pr.bounceCount >= (pr.maxBounces ?? 3)) {
                      s.projectiles.splice(i, 1);
                      detonated = true;
                    }
                  }
                  break;
                } else {
                  // Fallback: resolver por menor penetración
                  const penTop = (curY + R) - box.y;
                  const penBottom = (box.y + box.h) - (curY - R);
                  const penLeft = (curX + R) - box.x;
                  const penRight = (box.x + box.w) - (curX - R);
                  const minPen = Math.min(penTop, penBottom, penLeft, penRight);

                  if (minPen === penTop) {
                    curY = box.y - R;
                    if (isStickable) {
                      pr.x = curX;
                      pr.y = curY;
                      pr.isStuck = true;
                      pr.stuckSurface = 'floor';
                      pr.vx = 0;
                      pr.vy = 0;
                      pr.rotationSpeed = 0;
                      sounds.playPickup();
                      break;
                    }
                    pr.vy = -pr.vy * 0.58;
                    pr.vx *= 0.82;
                  } else if (minPen === penBottom) {
                    curY = box.y + box.h + R;
                    if (isStickable) {
                      pr.x = curX;
                      pr.y = curY;
                      pr.isStuck = true;
                      pr.stuckSurface = 'ceiling';
                      pr.vx = 0;
                      pr.vy = 0;
                      pr.rotationSpeed = 0;
                      sounds.playPickup();
                      break;
                    }
                    pr.vy = -pr.vy * 0.58;
                  } else if (minPen === penLeft) {
                    curX = box.x - R;
                    if (isStickable) {
                      pr.x = curX;
                      pr.y = curY;
                      pr.isStuck = true;
                      pr.stuckSurface = 'wall';
                      pr.vx = 0;
                      pr.vy = 0;
                      pr.rotationSpeed = 0;
                      sounds.playPickup();
                      break;
                    }
                    pr.vx = -pr.vx * 0.65;
                  } else {
                    curX = box.x + box.w + R;
                    if (isStickable) {
                      pr.x = curX;
                      pr.y = curY;
                      pr.isStuck = true;
                      pr.stuckSurface = 'wall';
                      pr.vx = 0;
                      pr.vy = 0;
                      pr.rotationSpeed = 0;
                      sounds.playPickup();
                      break;
                    }
                    pr.vx = -pr.vx * 0.65;
                  }
                  sounds.playGrenadeBounce();
                  if (pr.weaponType === WeaponType.Baseball) {
                    pr.bounceCount = (pr.bounceCount || 0) + 1;
                    if (pr.bounceCount >= (pr.maxBounces ?? 3)) {
                      s.projectiles.splice(i, 1);
                      detonated = true;
                    }
                  }
                  break;
                }
              }
            }
            if (detonated || pr.isStuck) break;

            // C) LÍMITES GLOBALES DEL ESCENARIO (Suelo, muros y techo)
            if (curY >= 505 - R) {
              curY = 505 - R;
              if (isMolotov) {
                pr.x = curX;
                pr.y = curY;
                triggerGrenadeDetonation(s, pr);
                s.projectiles.splice(i, 1);
                detonated = true;
                break;
              }
              if (isStickable) {
                pr.x = curX;
                pr.y = curY;
                pr.isStuck = true;
                pr.stuckSurface = 'floor';
                pr.vx = 0;
                pr.vy = 0;
                pr.rotationSpeed = 0;
                sounds.playPickup();
                break;
              }
              pr.vy = -pr.vy * (pr.weaponType === WeaponType.Baseball ? 0.72 : 0.58);
              pr.vx *= 0.82;
              pr.rotationSpeed = (pr.rotationSpeed || 0.1) * 0.7;
              if (Math.abs(pr.vy) < 32) {
                pr.vy = 0;
                pr.vx *= 0.88;
                pr.rotationSpeed *= 0.82;
              }
              sounds.playGrenadeBounce();
              if (pr.weaponType === WeaponType.Baseball) {
                pr.bounceCount = (pr.bounceCount || 0) + 1;
                if (pr.bounceCount >= (pr.maxBounces ?? 3)) {
                  s.projectiles.splice(i, 1);
                  detonated = true;
                  break;
                }
              }
            }

            if (curX <= 20 + R) {
              curX = 20 + R;
              if (isMolotov) {
                pr.x = curX;
                pr.y = curY;
                triggerGrenadeDetonation(s, pr);
                s.projectiles.splice(i, 1);
                detonated = true;
                break;
              }
              if (isStickable) {
                pr.x = curX;
                pr.y = curY;
                pr.isStuck = true;
                pr.stuckSurface = 'wall';
                pr.vx = 0;
                pr.vy = 0;
                pr.rotationSpeed = 0;
                sounds.playPickup();
                break;
              }
              pr.vx = -pr.vx * (pr.weaponType === WeaponType.Baseball ? 0.75 : 0.65);
              pr.rotationSpeed = -(pr.rotationSpeed || 0.15) * 0.75;
              sounds.playGrenadeBounce();
              if (pr.weaponType === WeaponType.Baseball) {
                pr.bounceCount = (pr.bounceCount || 0) + 1;
                if (pr.bounceCount >= (pr.maxBounces ?? 3)) {
                  s.projectiles.splice(i, 1);
                  detonated = true;
                  break;
                }
              }
            } else if (curX >= 940 - R) {
              curX = 940 - R;
              if (isMolotov) {
                pr.x = curX;
                pr.y = curY;
                triggerGrenadeDetonation(s, pr);
                s.projectiles.splice(i, 1);
                detonated = true;
                break;
              }
              if (isStickable) {
                pr.x = curX;
                pr.y = curY;
                pr.isStuck = true;
                pr.stuckSurface = 'wall';
                pr.vx = 0;
                pr.vy = 0;
                pr.rotationSpeed = 0;
                sounds.playPickup();
                break;
              }
              pr.vx = -pr.vx * (pr.weaponType === WeaponType.Baseball ? 0.75 : 0.65);
              pr.rotationSpeed = -(pr.rotationSpeed || 0.15) * 0.75;
              sounds.playGrenadeBounce();
              if (pr.weaponType === WeaponType.Baseball) {
                pr.bounceCount = (pr.bounceCount || 0) + 1;
                if (pr.bounceCount >= (pr.maxBounces ?? 3)) {
                  s.projectiles.splice(i, 1);
                  detonated = true;
                  break;
                }
              }
            }

            if (curY <= 10 + R) {
              curY = 10 + R;
              if (isMolotov) {
                pr.x = curX;
                pr.y = curY;
                triggerGrenadeDetonation(s, pr);
                s.projectiles.splice(i, 1);
                detonated = true;
                break;
              }
              if (isStickable) {
                pr.x = curX;
                pr.y = curY;
                pr.isStuck = true;
                pr.stuckSurface = 'ceiling';
                pr.vx = 0;
                pr.vy = 0;
                pr.rotationSpeed = 0;
                sounds.playPickup();
                break;
              }
              pr.vy = -pr.vy * 0.58;
              sounds.playGrenadeBounce();
              if (pr.weaponType === WeaponType.Baseball) {
                pr.bounceCount = (pr.bounceCount || 0) + 1;
                if (pr.bounceCount >= (pr.maxBounces ?? 3)) {
                  s.projectiles.splice(i, 1);
                  detonated = true;
                  break;
                }
              }
            }

            pr.x = curX;
            pr.y = curY;
          }

          if (detonated) continue;

          // Rotación visual
          if (!pr.isStuck) {
            if (pr.vy === 0) {
              pr.rotation = (pr.rotation || 0) + (pr.vx / 16);
            } else {
              pr.rotation = (pr.rotation || 0) + (pr.rotationSpeed || 0.15);
            }
          }

          // 6. Temporizador de mecha / detonación por tiempo o caída al abismo
          const maxFuse = pr.maxLifeTicks || (pr.isMolotov ? 70 : 85);
          if (pr.lifeTicks >= maxFuse || pr.y > 620) {
            if (pr.weaponType !== WeaponType.Baseball) {
              triggerGrenadeDetonation(s, pr);
            }
            s.projectiles.splice(i, 1);
            continue;
          }
        } else {
          // Proyectiles de armas de fuego y especiales (balas, cohetes, llamas, láser, flechas)
          if (pr.gravity) {
            pr.vy += pr.gravity * (1 / 60);
          }
          if (pr.isRocket) {
            const curSpeed = Math.abs(pr.vx);
            if (curSpeed < 850) {
              pr.vx *= 1.018;
            }
            pr.rotation = Math.atan2(pr.vy, pr.vx);
            // Estela de humo y fuego propulsor del misil de Bazooka
            s.particles.push({
              x: pr.x - Math.cos(pr.rotation) * 10,
              y: pr.y - Math.sin(pr.rotation) * 10 + (Math.random() - 0.5) * 3,
              vx: -pr.vx * 0.08 + (Math.random() - 0.5) * 20,
              vy: (Math.random() - 0.5) * 25 - 10,
              life: 16,
              maxLife: 16,
              color: pr.lifeTicks % 2 === 0 ? '#f97316' : '#94a3b8',
              size: pr.lifeTicks % 2 === 0 ? 4 : 5,
            });
          } else if (pr.isLauncherRound && pr.lifeTicks % 2 === 0) {
            // Estela fina de humo para granada 40mm de M79
            s.particles.push({
              x: pr.x,
              y: pr.y,
              vx: (Math.random() - 0.5) * 15,
              vy: -10 + (Math.random() - 0.5) * 12,
              life: 12,
              maxLife: 12,
              color: '#94a3b8',
              size: 3,
            });
          } else if (pr.isFlare) {
            // Estela incandescente roja para bengala de FlareGun
            s.particles.push({
              x: pr.x,
              y: pr.y,
              vx: (Math.random() - 0.5) * 18,
              vy: -14 + (Math.random() - 0.5) * 14,
              life: 14,
              maxLife: 14,
              color: pr.lifeTicks % 2 === 0 ? '#ef4444' : '#fde047',
              size: 3.5,
            });
          }

          pr.x += pr.vx * (1 / 60);
          pr.y += pr.vy * (1 / 60);

          // Colisión contra plataformas sólidas (paredes / suelo)
          let wallHit = false;
          for (const plat of s.platforms) {
            if (plat.isOneWay) continue;
            if (
              pr.x >= plat.x &&
              pr.x <= plat.x + plat.w &&
              pr.y >= plat.y &&
              pr.y <= plat.y + plat.h
            ) {
              wallHit = true;
              break;
            }
          }
          if (wallHit) {
            if (pr.explosionRadius > 0) {
              createExplosion(pr.x, pr.y, pr.explosionRadius, pr.damage * 0.85, Boolean(pr.isRocket), pr.shooterId);
            } else if (pr.isFlame) {
              addSparks(pr.x, pr.y, '#f97316', 3);
              addSparks(pr.x, pr.y, '#fde047', 2);
              const hasNearbyFire = s.fireZones.some((fz) => Math.hypot(fz.x - pr.x, fz.y - pr.y) < 34);
              if (!hasNearbyFire && Math.random() < 0.35) {
                s.fireZones.push({
                  x: pr.x,
                  y: pr.y,
                  radius: 30,
                  remainingTicks: 85,
                });
              }
            } else {
              // F7.3: Impacto seco de bala en pared (chispa + polvo de ladrillo pixel-art)
              addSparks(pr.x, pr.y, pr.isLaser ? '#22d3ee' : '#fef08a', 3);
              addSparks(pr.x, pr.y, '#cbd5e1', 5);
            }
            s.projectiles.splice(i, 1);
            continue;
          }

          // Impacto en cajas de madera
          let crateHit = false;
          for (const crate of s.crates) {
            if (
              pr.x >= crate.x &&
              pr.x <= crate.x + crate.w &&
              pr.y >= crate.y &&
              pr.y <= crate.y + crate.h
            ) {
              crate.health -= pr.damage;
              sounds.playHit();
              addSparks(pr.x, pr.y, '#d97706', 6);
              crateHit = true;
              break;
            }
          }
          if (crateHit) {
            if (pr.explosionRadius > 0) {
              createExplosion(pr.x, pr.y, pr.explosionRadius, pr.damage * 0.85, Boolean(pr.isRocket), pr.shooterId);
            }
            s.projectiles.splice(i, 1);
            continue;
          }

          // Impacto en barriles explosivos
          let barrelHit = false;
          for (const barrel of s.barrels) {
            if (
              pr.x >= barrel.x &&
              pr.x <= barrel.x + barrel.w &&
              pr.y >= barrel.y &&
              pr.y <= barrel.y + barrel.h
            ) {
              barrel.health -= pr.damage;
              sounds.playHit();
              addSparks(pr.x, pr.y, '#ef4444', 8);
              barrelHit = true;
              break;
            }
          }
          if (barrelHit) {
            if (pr.explosionRadius > 0) {
              createExplosion(pr.x, pr.y, pr.explosionRadius, pr.damage * 0.85, Boolean(pr.isRocket), pr.shooterId);
            }
            s.projectiles.splice(i, 1);
            continue;
          }

          // Impacto en Combatientes (todos contra todos) — Subfase 4A: Esquiva limpia + Headshots espaciales
          let hitTarget: PlayerState | null = null;
          let hitIsHeadshot = false;
          let hitZoneMultiplier = 1.0;
          const hzParams = hitZoneParamsScratchRef.current;
          const hzScratch = hitZoneScratchRef.current;
          const isProjExplosive = pr.explosionRadius > 0 || Boolean(pr.isRocket);

          for (const target of allFighters) {
            if (!target.isAlive || target.id === pr.shooterId || isSameTeam(pr.shooterId, target.id)) continue;
            if (pr.hitFighterIds && pr.hitFighterIds.includes(target.id)) continue;

            hzParams.projX = pr.x;
            hzParams.projY = pr.y;
            hzParams.targetX = target.x;
            hzParams.targetY = target.y;
            hzParams.targetFsm = target.fsm;
            hzParams.weaponType = pr.weaponType;
            hzParams.ballisticType = pr.ballisticType;
            hzParams.isFlame = Boolean(pr.isFlame);
            hzParams.isExplosive = isProjExplosive;
            evaluateProjectileHitZoneInto(hzScratch, hzParams);

            if (!hzScratch.didHit) continue;

            if (isFighterDodgeInvulnerable(s, target, isTwoPlayerLocal, true)) {
              if (isFighterRollingNow(s, target, isTwoPlayerLocal)) {
                if (!pr.hitFighterIds) pr.hitFighterIds = [];
                pr.hitFighterIds.push(target.id);
                const dodgeUntil = dodgeFxUntilTickRef.current.get(target.id) ?? 0;
                if (s.worldTick >= dodgeUntil) {
                  dodgeFxUntilTickRef.current.set(target.id, s.worldTick + DODGE_FX_COOLDOWN_TICKS);
                  addSparks(target.x, target.y - 6, '#38bdf8', 5);
                  sounds.playRollDodge();
                  metricsRef.current.recordRollDodge(target.id);
                  s.floatingTexts.push({
                    id: s.nextEntityId++,
                    text: '¡ESQUIVA!',
                    x: target.x,
                    y: target.y - 26,
                    color: '#38bdf8',
                    life: 24,
                  });
                }
              }
              continue;
            }

            hitTarget = target;
            hitIsHeadshot = hzScratch.isHeadshot;
            hitZoneMultiplier = hzScratch.damageMultiplier;
            break;
          }

          if (hitTarget) {
            const dir = pr.vx > 0 ? 1 : -1;
            const attacker = allFighters.find((f) => f.id === pr.shooterId);
            const distRatio = pr.ballisticType === 'pellet_spread'
              ? Math.min(1, pr.lifeTicks / Math.max(1, pr.maxLifeTicks))
              : 0;
            const baseEffectiveDamage = pr.ballisticType === 'pellet_spread'
              ? pr.damage * (1 - distRatio * 0.6)
              : pr.damage;
            const effectiveDamage = baseEffectiveDamage * hitZoneMultiplier;
            const isFlameHit = Boolean(pr.isFlame);
            const kbMag =
              pr.knockbackOverrideX ??
              (isFlameHit ? 14 : pr.ballisticType === 'pellet_spread' ? 32 : 65);
            const hitRes = CombatSystem.applyHit(hitTarget, {
              damage: effectiveDamage,
              kbX: dir * kbMag,
              stunTicks: pr.stunTicks ?? (isFlameHit ? 4 : GameConstants.HitstunTicksLight),
              attacker,
              hitStop: isFlameHit ? 0 : undefined,
              screenShake: isFlameHit ? 2 : hitIsHeadshot ? 7 : 5,
              weaponType: pr.weaponType,
              armorPierceRatio: pr.armorPierceRatio,
              isStealthHit: Boolean(pr.isStealth),
            });
            const baseWeaponLabel = formatWeaponKillLabel(pr.weaponType);
            metricsRef.current.recordHit({
              attackerId: pr.shooterId,
              victimId: hitTarget.id,
              damage: hitRes.finalDamage,
              isProjectile: true,
              isMelee: false,
              causedKnockdown: hitRes.causedKnockdown,
              causedDeath: hitRes.isDead,
              weaponLabel: hitIsHeadshot ? `${baseWeaponLabel} [HS]` : baseWeaponLabel,
              kind: isFlameHit ? 'fire' : 'kill',
            });
            hitTarget.fireTicks = Math.max(hitTarget.fireTicks, pr.onFireDuration);
            hitTarget.isOnFire = hitTarget.fireTicks > 0;
            if (pr.burnDamagePerTick && pr.burnDamagePerTick > 0) {
              hitTarget.burnDamagePerTick = Math.max(hitTarget.burnDamagePerTick || 0, pr.burnDamagePerTick);
            }
            if (attacker && attacker.isAlive && pr.lifestealRatio && pr.lifestealRatio > 0 && hitRes.finalDamage > 0) {
              attacker.health = Math.min(
                attacker.maxHealth,
                attacker.health + hitRes.finalDamage * pr.lifestealRatio
              );
            }

            hitTarget.lastHitDir = dir;
            let showHeadshotBanner = false;
            if (isFlameHit) {
              addSparks(pr.x, pr.y, '#f97316', 5);
              addSparks(pr.x, pr.y, '#fde047', 4);
            } else {
              const projFeel = computeCalibratedHitStop({
                weaponType: attacker?.equippedWeapon,
                isKO: hitRes.isDead,
              });
              const reduceFlashesNow = Boolean(gameSettingsRef.current.reduceImpactFlashes);
              if (hitIsHeadshot) {
                const hsUntil = headshotFxUntilTickRef.current.get(hitTarget.id) ?? 0;
                if (s.worldTick >= hsUntil) {
                  headshotFxUntilTickRef.current.set(hitTarget.id, s.worldTick + HEADSHOT_COOLDOWN_TICKS);
                  showHeadshotBanner = true;
                  metricsRef.current.recordHeadshot(pr.shooterId);
                  sounds.playHeadshot();
                  s.hitStopTicks = Math.max(s.hitStopTicks, Math.min(7, (projFeel.hitStopTicks || 2) + 2));
                  addSparks(pr.x, pr.y, '#fde047', reduceFlashesNow ? 3 : 5);
                  addSparks(pr.x, pr.y, '#ef4444', reduceFlashesNow ? 2 : 3);
                  spawnTacticalRing(pr.x, pr.y, '#fde047', 16, 7);
                } else {
                  s.hitStopTicks = Math.max(s.hitStopTicks, projFeel.hitStopTicks);
                }
              } else {
                sounds.playHit();
                addSparks(pr.x, pr.y, '#ef4444', 10);
                s.hitStopTicks = Math.max(s.hitStopTicks, projFeel.hitStopTicks);
              }
              if (projFeel.koSlowMoTicks > 0) {
                s.koSlowMoTicks = Math.max(s.koSlowMoTicks, projFeel.koSlowMoTicks);
              }
              if (projFeel.extraShake > 0) {
                s.screenShake = Math.max(s.screenShake, projFeel.extraShake);
              }
              addBloodParticles(hitTarget.x, hitTarget.y, dir, hitRes.finalDamage);
            }
            s.screenShake = Math.max(s.screenShake, hitRes.screenShake);

            syncControllerOnHit(s, hitTarget, isTwoPlayerLocal, true);

            hitTarget.isMeleeComboAttacking = false;
            hitTarget.comboStep = 0;
            hitTarget.meleeComboStep = 0;
            hitTarget.comboBuffered = false;
            hitTarget.comboWindowTicks = 0;
            hitTarget.isOneHandAttacking = false;
            hitTarget.oneHandAnimFrame = 0;
            hitTarget.oneHandAnimTimer = 0;
            hitTarget.oneHandHasHit = false;
            hitTarget.isTwoHandAttacking = false;
            hitTarget.twoHandAttackWeapon = undefined;
            hitTarget.twoHandAnimFrame = 0;
            hitTarget.twoHandAnimTimer = 0;
            hitTarget.twoHandHasHit = false;
            hitTarget.isSwordAttacking = false;
            hitTarget.isPistolShooting = false;
            hitTarget.pistolAnimFrame = 0;
            hitTarget.pistolAnimTimer = 0;
            hitTarget.isRifleShooting = false;
            hitTarget.rifleAnimFrame = 0;
            hitTarget.rifleAnimTimer = 0;
            hitTarget.isThrowing = false;
            hitTarget.throwAnimFrame = 0;
            hitTarget.throwAnimTimer = 0;
            hitTarget.throwHasReleased = false;

            if (showHeadshotBanner) {
              s.floatingTexts.push({
                id: s.nextEntityId++,
                text: `¡HEADSHOT! -${Math.round(hitRes.finalDamage)}`,
                x: hitTarget.x,
                y: hitTarget.y - 34,
                color: '#fde047',
                life: 38,
              });
            } else {
              s.floatingTexts.push({
                id: s.nextEntityId++,
                text: `-${Math.round(hitRes.finalDamage)}`,
                x: hitTarget.x,
                y: hitTarget.y - 25,
                color: '#ef4444',
                life: 30,
              });
            }

            if (pr.explosionRadius > 0) {
              createExplosion(pr.x, pr.y, pr.explosionRadius, pr.damage * 0.8, Boolean(pr.isRocket), pr.shooterId);
            }

            if (pr.pierceRemaining && pr.pierceRemaining > 1) {
              pr.pierceRemaining--;
              if (!pr.hitFighterIds) pr.hitFighterIds = [];
              pr.hitFighterIds.push(hitTarget.id);
            } else {
              s.projectiles.splice(i, 1);
            }
            continue;
          }

          // Fuera de límites
          if (pr.x < -20 || pr.x > 980 || pr.y < -20 || pr.y > 550 || pr.lifeTicks > pr.maxLifeTicks) {
            s.projectiles.splice(i, 1);
          }
        }
      }

      // ─────────────────────────────────────────────────────────
      // 6. ZONAS DE FUEGO Y PARTÍCULAS
      // ─────────────────────────────────────────────────────────
      for (let i = s.fireZones.length - 1; i >= 0; i--) {
        const fz = s.fireZones[i];
        fz.remainingTicks--;

        if (Math.random() < 0.3) {
          s.particles.push({
            x: fz.x + (Math.random() - 0.5) * fz.radius * 1.5,
            y: fz.y + (Math.random() - 0.5) * 8,
            vx: (Math.random() - 0.5) * 20,
            vy: -40 - Math.random() * 40,
            life: 15,
            maxLife: 20,
            color: '#f97316',
            size: 3 + Math.random() * 3,
          });
        }

        allFighters.forEach((fighter) => {
          if (fighter.isAlive && Math.hypot(fighter.x - fz.x, fighter.y - fz.y) < fz.radius) {
            fighter.fireTicks = Math.max(fighter.fireTicks, 90);
            fighter.isOnFire = true;
          }
        });

        if (fz.remainingTicks <= 0) {
          s.fireZones.splice(i, 1);
        }
      }

      // 6.2. NUBES DE HUMO TÁCTICO
      for (let i = s.smokeClouds.length - 1; i >= 0; i--) {
        const sc = s.smokeClouds[i];
        sc.remainingTicks--;

        if (Math.random() < 0.28) {
          s.particles.push({
            x: sc.x + (Math.random() - 0.5) * sc.radius * 1.4,
            y: sc.y + (Math.random() - 0.5) * (sc.radius * 0.7),
            vx: (Math.random() - 0.5) * 12,
            vy: -15 - Math.random() * 20,
            life: 25,
            maxLife: 35,
            color: '#cbd5e1',
            size: 8 + Math.random() * 8,
          });
        }

        if (sc.remainingTicks <= 0) {
          s.smokeClouds.splice(i, 1);
        }
      }

      // 6.3. DECAY DE DESTELLO CEGADOR (FLASHBANG)
      if (s.flashbangFlash > 0) {
        s.flashbangFlash = Math.max(0, s.flashbangFlash - 0.035);
      }

      // Partículas: actualización y compactación O(1) swap-and-pop + tope estricto móvil/PC
      const maxParticles = isMobileRef.current ? 90 : 180;
      const particles = s.particles;
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * (1 / 60);
        pt.y += pt.vy * (1 / 60);
        pt.life--;
        if (pt.life <= 0) {
          const lastIdx = particles.length - 1;
          if (i !== lastIdx) {
            particles[i] = particles[lastIdx];
          }
          particles.pop();
        }
      }
      if (particles.length > maxParticles) {
        particles.length = maxParticles;
      }

      // Textos flotantes: compactación O(1)
      const fTexts = s.floatingTexts;
      for (let i = fTexts.length - 1; i >= 0; i--) {
        const ft = fTexts[i];
        ft.y -= 0.6;
        ft.life--;
        if (ft.life <= 0) {
          const lastIdx = fTexts.length - 1;
          if (i !== lastIdx) {
            fTexts[i] = fTexts[lastIdx];
          }
          fTexts.pop();
        }
      }

      // Shake decay
      if (s.screenShake > 0) {
        s.screenShake *= 0.88;
        if (s.screenShake < 0.1) s.screenShake = 0;
      }

      // Limpiar teclas de pulsación única
      s.keysJustPressed = {};
      s.mouseFireJust = false;

      metricsRef.current.tickKillfeed();

      // Sincronizar HUD como máximo a 12 Hz (cada 5 ticks) y solo si algún valor visible cambió
      if (s.worldTick % 5 === 0) {
        const p1StaminaInt = Math.round(p1.stamina);
        const p1GrenCount = s.p1Grenades.ammo[s.p1Grenades.activeType] || 0;
        const p1GrenTotal = getTotalGrenades(s.p1Grenades);
        const b0 = s.bots[0];
        const bot0Health = b0?.state.health ?? 0;
        const bot0MaxHealth = b0?.state.maxHealth ?? 100;
        const bot0Weapon = b0?.state.equippedWeapon ?? WeaponType.Fists;
        const bot0Ammo = b0?.state.ammo ?? 0;
        const bot0GrenType = b0?.grenades.activeType ?? GrenadeType.Frag;
        const bot0GrenCount = b0?.grenades ? (b0.grenades.ammo[b0.grenades.activeType] || 0) : 0;
        const p1Streak = metricsRef.current.getFighterStreak(p1.id);
        const p1RoundDmg = metricsRef.current.getFighterDamage(p1.id);
        const killfeedList = metricsRef.current.getKillfeed();
        const lastKfId = killfeedList.length > 0 ? killfeedList[killfeedList.length - 1].id : 0;

        let botsSig = '';
        for (let bi = 0; bi < s.bots.length; bi++) {
          const b = s.bots[bi];
          const bs = b.state;
          const bInv = bs.inventory;
          const bGren = b.grenades ? (b.grenades.ammo[b.grenades.activeType] || 0) : 0;
          botsSig += `|${Math.round(bs.health)},${Math.round(bs.stamina)},${bs.isAlive ? 1 : 0},${bs.equippedWeapon},${bs.ammo},${bInv?.activeSlot ?? ''},${bInv?.melee ?? ''},${bInv?.handgun?.type ?? ''}:${bInv?.handgun?.ammo ?? 0},${bInv?.primary?.type ?? ''}:${bInv?.primary?.ammo ?? 0},${b.grenades?.activeType ?? ''}:${bGren},${b.score}`;
        }

        const p1Inv = p1.inventory;
        const p1InvSig = p1Inv
          ? `${p1Inv.activeSlot},${p1Inv.melee},${p1Inv.handgun?.type ?? ''}:${p1Inv.handgun?.ammo ?? 0},${p1Inv.primary?.type ?? ''}:${p1Inv.primary?.ammo ?? 0}`
          : '';
        const hudSig = `${Math.round(p1.health)}|${p1.maxHealth}|${p1StaminaInt}|${p1.isAlive ? 1 : 0}|${p1.equippedWeapon}|${p1.ammo}|${p1InvSig}|${s.p1Grenades.activeType}|${p1GrenCount}|${p1GrenTotal}|${s.round}|${s.p1Score}|${s.botScore}|${s.announcement}|${p1Streak}|${p1RoundDmg}|${killfeedList.length}:${lastKfId}${botsSig}`;

        if (hudSig !== lastHudSigRef.current) {
          lastHudSigRef.current = hudSig;
          const currentP1Faction = s.p1Faction || p1.faction || playerFaction || BotFaction.Ninja;
          const p1Portrait = getPlayerFactionPortrait(currentP1Faction);
          const p1Color = getPlayerFactionColor(currentP1Faction);
          const fightersData: FighterBarData[] = [
            buildFighterBarData(p1, p1Color, p1Portrait, s.p1Score, s.p1Grenades),
            ...s.bots.map((b) =>
              buildFighterBarData(
                b.state,
                b.color,
                getBotArchetype(b.faction)?.spriteUrl || b.sprite?.src,
                b.score,
                b.grenades
              )
            ),
          ];

          const activeCampaignBoss =
            isCampaignMode ? s.bots.find((b) => b.isBoss) : undefined;
          const bossHudSnapshot = activeCampaignBoss
            ? {
                name: activeCampaignBoss.state.name,
                title: activeCampaignBoss.bossTitle || 'JEFE FINAL',
                health: Math.max(0, Math.ceil(activeCampaignBoss.state.health)),
                maxHealth: Math.max(1, Math.ceil(activeCampaignBoss.state.maxHealth)),
                weaponName: getWeapon(activeCampaignBoss.state.equippedWeapon)?.name || 'PUÑOS',
              }
            : null;

          setHudState((prev) => ({
            ...prev,
            p1Health: p1.health,
            p1MaxHealth: p1.maxHealth,
            p1Stamina: p1.stamina,
            p1Weapon: p1.equippedWeapon,
            p1Ammo: p1.ammo,
            p1MaxAmmo: getWeapon(p1.equippedWeapon)?.magSize ?? -1,
            p1GrenadeType: s.p1Grenades.activeType,
            p1GrenadeCount: p1GrenCount,
            p1GrenadeTotal: p1GrenTotal,
            p1GrenadeMax: GRENADE_MAX_CAPACITY,
            botHealth: bot0Health,
            botMaxHealth: bot0MaxHealth,
            botWeapon: bot0Weapon,
            botAmmo: bot0Ammo,
            botGrenadeType: bot0GrenType,
            botGrenadeCount: bot0GrenCount,
            round: s.round,
            p1Score: s.p1Score,
            botScore: s.botScore,
            announcement: s.announcement,
            fighters: fightersData,
            playerStreak: p1Streak,
            playerRoundDamage: p1RoundDmg,
            killfeed: killfeedList,
            campaignStage: s.campaignStage ?? prev.campaignStage,
            campaignEnemiesDefeated: s.campaignEnemiesDefeated ?? prev.campaignEnemiesDefeated,
            campaignEnemiesTotal: s.campaignEnemiesTotal ?? prev.campaignEnemiesTotal,
            campaignCurrentDuel: s.campaignCurrentDuel ?? prev.campaignCurrentDuel,
            campaignTotalDuels: s.campaignTotalDuels ?? prev.campaignTotalDuels,
            campaignNextRivalName: s.campaignNextRivalName ?? prev.campaignNextRivalName,
            campaignBoss: bossHudSnapshot,
          }));
        }
      }


    };

    // ─────────────────────────────────────────────────────────
    // RENDERIZADOR CANVAS 2D
    // ─────────────────────────────────────────────────────────
    const renderGame = () => {
      const s = stateRef.current;
      const canvas = canvasRef.current;
      if (!s || !canvas) return;

      // En escritorio mantenemos 16:9 clásico; en móvil adaptamos el lienzo al aspect ratio real
      // para llenar toda la pantalla sin franjas negras y con pixel-art nítido.
      const mobileActive = isMobileRef.current;
      const targetViewW = mobileActive ? mobileViewportRef.current.w : ARENA_WIDTH;
      const targetViewH = mobileActive ? mobileViewportRef.current.h : ARENA_HEIGHT;

      const gSet = gameSettingsRef.current;

      if (!renderSurfaceRef.current) {
        renderSurfaceRef.current = new RenderSurface({
          useOffscreen: false,
          enableEmissiveBuffer: false,
        });
      }
      const surface = renderSurfaceRef.current;
      const frame = surface.beginFrame(
        canvas,
        targetViewW,
        targetViewH,
        gSet.graphicsQuality,
        glCanvasRef.current
      );
      if (!frame) return;
      const worldCtx = frame.ctx;
      const fighterCtx = frame.fighterCtx;
      const emissiveCtx = frame.emissiveCtx;
      let ctx = worldCtx;
      const { viewW, viewH } = frame;

      // Fondo exterior limpio para zonas de margen de esquinas (overscroll móvil)
      ctx.fillStyle = '#05050a';
      ctx.fillRect(0, 0, viewW, viewH);

      ctx.save();

      // Cámara dinámica: en móvil aplica zoom cercano cómodo + margen extra en esquinas
      const p1CamAim = resolveEffectiveAimState(s.p1);
      const camAimAngle = p1CamAim.isAimVisualActive ? p1CamAim.aimAngle : (s.p1.aimAngle || 0);
      const camAimFacing = p1CamAim.isAimVisualActive ? p1CamAim.aimFacingRight : (s.p1.aimFacingRight ?? s.p1.facingRight);
      const aimDirX = camAimFacing ? Math.cos(camAimAngle) : -Math.cos(camAimAngle);
      const aimDirY = Math.sin(camAimAngle);
      const baseZoom = mobileActive ? gSet.mobileCameraZoom : 1.0;
      const useCornerMargin = mobileActive && gSet.mobileCornerMargin;
      const edgeOverscrollX = useCornerMargin ? Math.round((viewW / baseZoom) * 0.19) : 0;
      const edgeOverscrollTop = useCornerMargin ? 22 : 0;
      const edgeOverscrollBottom = useCornerMargin ? Math.round((viewH / baseZoom) * 0.16) : 0;

      const nextCam = computeArenaCameraTransform({
        arenaWidth: ARENA_WIDTH,
        arenaHeight: ARENA_HEIGHT,
        viewportWidth: viewW,
        viewportHeight: viewH,
        focusX: s.p1.x,
        focusY: s.p1.y,
        aimDirX,
        aimDirY,
        isAiming: Boolean(s.p1.isAiming),
        cameraFollowStrength: gSet.cameraFollowStrength,
        aimZoomAmount: gSet.aimZoomAmount,
        baseZoom,
        edgeOverscrollX,
        edgeOverscrollTop,
        edgeOverscrollBottom,
        prevCamX: cameraStateRef.current.camX,
        prevCamY: cameraStateRef.current.camY,
        prevZoom: cameraStateRef.current.zoom,
      });
      cameraStateRef.current = nextCam;

      let shakeX = 0;
      let shakeY = 0;
      if (s.screenShake > 0.5 && gSet.screenShakeIntensity > 0) {
        const shakeAmt = s.screenShake * gSet.screenShakeIntensity;
        shakeX = (Math.random() - 0.5) * shakeAmt * 2;
        shakeY = (Math.random() - 0.5) * shakeAmt * 2;
      }

      const camOffsetX = shakeX + s.camKickX * gSet.screenShakeIntensity;
      const camOffsetY = shakeY + s.camKickY * gSet.screenShakeIntensity;

      ctx.translate(viewW / 2, viewH / 2);
      ctx.scale(nextCam.zoom, nextCam.zoom);
      ctx.translate(-nextCam.camX + camOffsetX, -nextCam.camY + camOffsetY);

      if (fighterCtx) {
        fighterCtx.save();
        fighterCtx.translate(viewW / 2, viewH / 2);
        fighterCtx.scale(nextCam.zoom, nextCam.zoom);
        fighterCtx.translate(-nextCam.camX + camOffsetX, -nextCam.camY + camOffsetY);
      }
      if (emissiveCtx) {
        emissiveCtx.save();
        emissiveCtx.scale(0.5, 0.5);
        emissiveCtx.translate(viewW / 2, viewH / 2);
        emissiveCtx.scale(nextCam.zoom, nextCam.zoom);
        emissiveCtx.translate(-nextCam.camX + camOffsetX, -nextCam.camY + camOffsetY);
      }

      // Marco arquitectónico sutil fuera de los límites físicos de la arena (visible en overscroll de esquinas)
      if (mobileActive) {
        ctx.fillStyle = '#090910';
        ctx.fillRect(-320, -160, 320, ARENA_HEIGHT + 360);
        ctx.fillRect(ARENA_WIDTH, -160, 320, ARENA_HEIGHT + 360);
        ctx.fillRect(-320, ARENA_HEIGHT, ARENA_WIDTH + 640, 220);
        ctx.fillRect(-320, -160, ARENA_WIDTH + 640, 160);
      }

      const worldCfg = s.worldConfig;

      // 1-3. CACHÉ OFFSCREEN DE ESCENARIO ESTÁTICO (arquitectura pixel-art y plataformas fijas vía mapRenderer)
      const bgImgReady = Boolean(s.bgImage && s.bgImage.complete && s.bgImage.naturalWidth > 0);
      const bgCacheKey = `${worldCfg.id}|${bgImgReady ? s.bgImage!.src : 'proc'}|${s.platforms.length}|${worldCfg.props.length}|${worldCfg.hazards.length}`;
      if (!staticBgCacheRef.current.canvas || staticBgCacheRef.current.key !== bgCacheKey) {
        const offscreen = staticBgCacheRef.current.canvas ?? document.createElement('canvas');
        if (offscreen.width !== ARENA_WIDTH || offscreen.height !== ARENA_HEIGHT) {
          offscreen.width = ARENA_WIDTH;
          offscreen.height = ARENA_HEIGHT;
        }
        const bctx = offscreen.getContext('2d');
        if (bctx) {
          renderMapStaticToCache(
            bctx,
            worldCfg,
            ARENA_WIDTH,
            ARENA_HEIGHT,
            bgImgReady ? s.bgImage : null
          );
        }
        staticBgCacheRef.current = { canvas: offscreen, key: bgCacheKey };
      }

      ctx.imageSmoothingEnabled = false;
      if (staticBgCacheRef.current.canvas) {
        ctx.drawImage(staticBgCacheRef.current.canvas, 0, 0);
      }

      // 3B. CAPA AMBIENTAL LIGERA POR FRAME (fillRect puro: cintas con rodillos, agua, chispas, burbujas, AC, saco, polvo)
      renderMapAmbientLayer(ctx, worldCfg, s.worldTick, mobileActive);

      // 3.5. ESTANTE DE ARMAS INTERACTIVO (MODO PRÁCTICA - EL GIMNASIO)
      if (gameMode === 'practice') {
        const rackX = 105;
        const rackY = 440;
        const rackW = 70;
        const rackH = 61;
        const isNear = Math.hypot(s.p1.x - 140, s.p1.y - 470) < 90;

        // Fondo y marco del estante metálico
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(rackX, rackY, rackW, rackH);
        ctx.strokeStyle = isNear ? '#38bdf8' : '#475569';
        ctx.lineWidth = 2;
        ctx.strokeRect(rackX, rackY, rackW, rackH);

        // Franjas de advertencia industrial en la parte superior del estante
        ctx.fillStyle = '#eab308';
        ctx.fillRect(rackX + 2, rackY + 2, rackW - 4, 6);
        ctx.fillStyle = '#0f172a';
        for (let fx = rackX + 4; fx < rackX + rackW - 4; fx += 10) {
          ctx.beginPath();
          ctx.moveTo(fx, rackY + 2);
          ctx.lineTo(fx + 5, rackY + 8);
          ctx.lineTo(fx + 3, rackY + 8);
          ctx.lineTo(fx - 2, rackY + 2);
          ctx.fill();
        }

        // Estantes interiores
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(rackX + 4, rackY + 14, rackW - 8, 20);
        ctx.fillRect(rackX + 4, rackY + 38, rackW - 8, 20);

        // Siluetas de armas dentro del estante
        ctx.fillStyle = '#94a3b8';
        // Rifle superior
        ctx.fillRect(rackX + 10, rackY + 22, 48, 4);
        ctx.fillRect(rackX + 14, rackY + 26, 6, 6);
        ctx.fillRect(rackX + 40, rackY + 26, 8, 5);
        // Pistola y katana inferior
        ctx.fillRect(rackX + 10, rackY + 46, 22, 4);
        ctx.fillRect(rackX + 12, rackY + 50, 4, 5);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(rackX + 38, rackY + 54);
        ctx.lineTo(rackX + 60, rackY + 44);
        ctx.stroke();

        // Placa o Badge flotante sobre el estante
        const badgeY = rackY - 22;
        ctx.fillStyle = isNear ? 'rgba(14, 165, 233, 0.95)' : 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(rackX - 4, badgeY, rackW + 8, 18);
        ctx.strokeStyle = isNear ? '#fde047' : '#94a3b8';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(rackX - 4, badgeY, rackW + 8, 18);

        ctx.fillStyle = isNear ? '#020617' : '#f8fafc';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('[E] ARMERÍA', rackX + rackW / 2, badgeY + 12);

        // Si el jugador está cerca, tooltip dinámico abajo
        if (isNear) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
          ctx.fillRect(rackX - 35, rackY + rackH + 6, rackW + 70, 16);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1;
          ctx.strokeRect(rackX - 35, rackY + rackH + 6, rackW + 70, 16);
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 8px monospace';
          ctx.fillText('PULSA [E] PARA ELEGIR ARMA', rackX + rackW / 2, rackY + rackH + 18);
        }
      }

      // 4. PRENSAS HIDRÁULICAS (ZONA INDUSTRIAL)
      s.presses.forEach((press) => {
        // Cilindro superior fijo
        ctx.fillStyle = '#334155';
        ctx.fillRect(press.x + press.w / 2 - 8, press.baseY - 40, 16, 40);

        // Vástago de pistón cromado
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(
          press.x + press.w / 2 - 5,
          press.baseY,
          10,
          Math.max(0, press.currentY - press.baseY)
        );

        // Cabezal de estampado
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(press.x, press.currentY, press.w, press.h);

        // Franja de advertencia en cabezal
        ctx.fillStyle = '#facc15';
        ctx.fillRect(press.x + 4, press.currentY + press.h - 8, press.w - 8, 6);

        // Luz de aviso
        ctx.fillStyle = press.tick >= 90 && press.tick <= 125 ? '#ef4444' : '#22c55e';
        ctx.beginPath();
        ctx.arc(press.x + press.w / 2, press.currentY + 12, 4, 0, Math.PI * 2);
        ctx.fill();
      });

      // 5. CAJAS DESTRUCTIBLES (PIXEL-ART SUPERFIGHTERS)
      for (let ci = 0; ci < s.crates.length; ci++) {
        const crate = s.crates[ci];
        renderPixelCrate(ctx, crate.x, crate.y, crate.w, crate.h, crate.health, crate.maxHealth);
      }

      // 6. BARRILES EXPLOSIVOS (PIXEL-ART SUPERFIGHTERS)
      for (let bi = 0; bi < s.barrels.length; bi++) {
        const barrel = s.barrels[bi];
        renderPixelBarrel(
          ctx,
          barrel.x,
          barrel.y,
          barrel.w,
          barrel.h,
          barrel.health,
          barrel.maxHealth
        );
      }

      // 7. BOTIQUINES (+35 HP)
      s.medkits.forEach((med) => {
        const bobY = Math.sin(med.bobTicks * 0.1) * 3;

        // Aura verde
        ctx.fillStyle = 'rgba(34, 197, 94, 0.25)';
        ctx.beginPath();
        ctx.arc(med.x, med.y + bobY, 18, 0, Math.PI * 2);
        ctx.fill();

        // Maletín blanco
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(med.x - 12, med.y - 8 + bobY, 24, 16);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(med.x - 12, med.y - 8 + bobY, 24, 16);

        // Cruz médica verde
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(med.x - 2, med.y - 6 + bobY, 4, 12);
        ctx.fillRect(med.x - 6, med.y - 2 + bobY, 12, 4);
      });

      // 8. ARMAS EN EL MUNDO (con pulso de aparición y parpadeo previo a desaparecer)
      for (const w of s.worldWeapons) {
        const wData = getWeapon(w.weaponType);
        const wImg = s.weaponImages[w.weaponType];
        const bobY = Math.sin(w.bobTicks * 0.1) * 4;

        let remainingTicks = Infinity;
        if (w.maxLifeTicks !== undefined) {
          remainingTicks = w.maxLifeTicks - (w.ageTicks ?? 0);
        } else if (w.spawnSlotIndex !== undefined && s.weaponSlots && s.weaponSlots[w.spawnSlotIndex]) {
          const slot = s.weaponSlots[w.spawnSlotIndex];
          if (slot.currentWeaponId === w.id) {
            remainingTicks = slot.spawnInterval - slot.timer;
          }
        }

        const isExpiringSoon = remainingTicks <= 150;
        const isBlinkDimmed = isExpiringSoon && Math.floor(w.bobTicks / 6) % 2 === 0;
        const isJustSpawned = (w.ageTicks ?? 99) < 18;

        ctx.save();
        if (isBlinkDimmed) {
          ctx.globalAlpha = 0.35;
        }

        if (isJustSpawned) {
          const spawnPulseRadius = 18 + (18 - (w.ageTicks ?? 0)) * 0.8;
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(w.x, w.y + bobY, spawnPulseRadius, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = isExpiringSoon ? 'rgba(245, 158, 11, 0.28)' : 'rgba(56, 189, 248, 0.25)';
        ctx.beginPath();
        ctx.arc(w.x, w.y + bobY, 18, 0, Math.PI * 2);
        ctx.fill();

        if (!drawWeaponSprite(ctx, w.weaponType, wImg ?? null, w.x - 16, w.y - 12 + bobY, 32, 16)) {
          ctx.fillStyle = '#1e293b';
          ctx.strokeStyle = wData.color;
          ctx.lineWidth = 1.5;
          ctx.fillRect(w.x - 14, w.y - 7 + bobY, 28, 14);
          ctx.strokeRect(w.x - 14, w.y - 7 + bobY, 28, 14);
        }

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        // UI-04: Truncar dinámicamente según measureText con '…'
        const maxTextW = 64;
        let displayName = wData.name.toUpperCase();
        if (ctx.measureText(displayName).width > maxTextW) {
          while (displayName.length > 2 && ctx.measureText(displayName + '…').width > maxTextW) {
            displayName = displayName.slice(0, -1);
          }
          displayName += '…';
        }
        ctx.fillText(displayName, w.x, w.y + 14 + bobY);
        ctx.fillStyle = isExpiringSoon ? '#fbbf24' : wData.color;
        ctx.fillText('▼', w.x, w.y - 14 + bobY);
        ctx.restore();
      }

      // 8.5. PAQUETES DE GRANADAS EN EL MUNDO
      for (const gp of s.grenadePickups) {
        const gCfg = GRENADE_DATABASE[gp.type];
        const gImg = s.grenadeImages[gp.type];
        const bobY = Math.sin(gp.bobTicks * 0.1) * 4;

        // Aura de color según el tipo de granada
        ctx.fillStyle = gCfg.color + '40';
        ctx.beginPath();
        ctx.arc(gp.x, gp.y + bobY, 16, 0, Math.PI * 2);
        ctx.fill();

        // Caja de suministro táctico
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = gCfg.color;
        ctx.lineWidth = 1.5;
        ctx.fillRect(gp.x - 12, gp.y - 10 + bobY, 24, 20);
        ctx.strokeRect(gp.x - 12, gp.y - 10 + bobY, 24, 20);

        if (!drawWeaponSprite(ctx, gCfg.iconUrl, gImg ?? null, gp.x - 9, gp.y - 8 + bobY, 18, 16)) {
          ctx.fillStyle = gCfg.color;
          ctx.beginPath();
          ctx.arc(gp.x, gp.y + bobY, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Etiqueta del tipo y cantidad
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${gCfg.shortName} x${gp.amount}`, gp.x, gp.y + 18 + bobY);
        ctx.fillStyle = gCfg.color;
        ctx.fillText('▼', gp.x, gp.y - 13 + bobY);
      }

      // 9. ZONAS DE FUEGO
      for (const fz of s.fireZones) {
        const grad = ctx.createRadialGradient(fz.x, fz.y, 5, fz.x, fz.y, fz.radius);
        grad.addColorStop(0, 'rgba(251, 146, 60, 0.7)');
        grad.addColorStop(0.6, 'rgba(234, 88, 12, 0.4)');
        grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(fz.x, fz.y, fz.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 10. JUGADORES
      const renderFighter = (
        p: PlayerState,
        sprite: HTMLImageElement | null,
        nameTagColor: string,
        playerId: number,
        isDuplicateFaction: boolean = false
      ) => {
        const isP1 = playerId === 1;
        const isP2Human = playerId === 2 && isTwoPlayerLocal;
        const is1v1 = gameMode === 'local1v1';
        // Dimensiones aumentadas para hacer a los personajes más grandes y visibles en pantalla
        const isBigFighter =
          p.name.includes('TANQUE') ||
          p.name.includes('MUTANTE') ||
          p.name.includes('BERSERKER') ||
          p.name.includes('SANTA') ||
          (isP1 && (playerFaction || BotFaction.Ninja) === BotFaction.Santa) ||
          (isP2Human && resolvedP2Faction === BotFaction.Santa);
        const charW = isBigFighter ? 60 : 52;
        const charH = isBigFighter ? 82 : 74;
        const drawX = -charW / 2;
        const drawY = -charH / 2;

        const isGymratFighter =
          p.name.toUpperCase().includes('GYMRAT') ||
          (isP1 && (playerFaction || BotFaction.Ninja) === BotFaction.Gymrat) ||
          (isP2Human && resolvedP2Faction === BotFaction.Gymrat);
        const isSantaFighter =
          p.name.toUpperCase().includes('SANTA') ||
          (isP1 && (playerFaction || BotFaction.Ninja) === BotFaction.Santa) ||
          (isP2Human && resolvedP2Faction === BotFaction.Santa);
        const isNinjaProtagonist =
          (isP1 && (playerFaction || BotFaction.Ninja) === BotFaction.Ninja) ||
          (isP2Human && resolvedP2Faction === BotFaction.Ninja) ||
          (!isP1 && !isP2Human && (p.faction === BotFaction.Ninja || p.name.toUpperCase().includes('NINJA')));
        const charId = isGymratFighter
          ? 'gymrat'
          : isSantaFighter
          ? 'santaclo'
          : isNinjaProtagonist
          ? 'ninja'
          : 'bot';
        const botSlug = charId === 'bot' ? getBotSpriteSlug(p.faction) : null;
        const botFactionCfg = botSlug ? getFighterSheetConfig(p.faction || BotFaction.Thug) : null;
        const charPrefix = botSlug
          ? `bot_${botSlug}_`
          : isGymratFighter
          ? 'gymrat_'
          : isSantaFighter
          ? 'santaclo_'
          : 'ninja_';
        const fighterHandProfile = getCharacterHandProfile(charId, p.name);

        const controller = isP1 ? s.p1Controller : isP2Human ? s.p2Controller : undefined;
        const sheet = isP1 ? s.p1WalkSheet : isP2Human ? s.botWalkSheet : null;
        const runSheet = isP1 ? s.p1RunSheet : isP2Human ? s.botRunSheet : null;
        const rollSheet = isP1 ? s.p1RollSheet : isP2Human ? s.botRollSheet : null;
        const jumpSheet = isP1 ? s.p1JumpSheet : isP2Human ? s.botJumpSheet : null;
        const idleImg = isP1
          ? s.p1IdleSprite
          : isP2Human
          ? (s.botIdleSprite || s.p1IdleSprite)
          : (sprite || s.botIdleSprite);
        const cfg = isP1 ? s.p1SheetConfig : isP2Human ? s.botSheetConfig : botFactionCfg;
        const activeThrowSheet = isP1 ? s.p1ThrowUpSheet : (isP2Human ? s.botThrowUpSheet : null);
        const activeRifleSheet = isP1 ? s.p1RifleSheet : (isP2Human ? s.botRifleSheet : null);
        const activePistolSheet = isP1 ? s.p1PistolSheet : (isP2Human ? s.botPistolSheet : null);
        const activeTwoHandSheet = isP1 ? s.p1TwoHandSheet : (isP2Human ? s.botTwoHandSheet : null);
        const activeOneHandSheet = isP1 ? s.p1OneHandSheet : (isP2Human ? s.botOneHandSheet : null);
        const activeMeleeSheet = isP1 ? s.p1MeleeSheet : isP2Human ? s.botMeleeSheet : null;
        if (!p.isAlive) {
          const deadPlayerRigbySlug = toPlayerRigbySlug(charId);
          const isRigbyDeadTarget = Boolean(
            (charId === 'bot' && botSlug) || deadPlayerRigbySlug
          );
          if (isRigbyDeadTarget) {
            // Subfase 3D: Muerte Realista Articulada (F1 -> F6) con fallback clásico retrocompatible
            const deadPose = deathStoreRef.current.getPose(p.id);
            const floorY = deadPose ? deadPose.groundY : p.y + GameConstants.HitboxStand.y / 2 + 2;
            const deadFallProgress =
              deadPose?.fallProgress ?? fighterDynamicsRef.current.getPose(p.id)?.deathFallProgress ?? 1;
            const deadReduceFlashes = Boolean(gameSettingsRef.current.reduceImpactFlashes);
            ctx.save();
            ctx.translate(p.x, floorY);
            ctx.globalAlpha = 0.96;
            const renderedDead =
              (charId === 'bot' &&
                botSlug &&
                renderDeadBotRigby(ctx, botSlug, p.facingRight, deadFallProgress, deadPose, deadReduceFlashes)) ||
              (deadPlayerRigbySlug &&
                renderDeadPlayerRigby(
                  ctx,
                  deadPlayerRigbySlug,
                  p.facingRight,
                  deadFallProgress,
                  deadPose,
                  deadReduceFlashes
                ));
            ctx.restore();
            if (rigDebugUrlRef.current) {
              renderFighterDebugOverlay({
                ctx: worldCtx,
                fighter: p,
                charId,
                charW,
                charH,
                rigDebug: true,
                slug: deadPlayerRigbySlug || botSlug || charId,
                livePose: fighterDynamicsRef.current.getPose(p.id),
                combatPose: combatFXStoreRef.current.getPose(p.id),
                expressionPose: expressionStoreRef.current.getPose(p.id),
                clothStore: clothStoreRef.current,
                deathPose: deadPose,
                worldId: s.worldConfig?.id || worldId || 'classic',
                worldTick: s.worldTick,
              });
            }
            // Jamás caer al busto de retrato rotado si el luchador pertenece al pipeline Rigby2D
            return;
          }

          // Fallback para sprites legacy no-Rigby2D
          ctx.save();
          ctx.fillStyle = 'rgba(6, 8, 12, 0.52)';
          ctx.beginPath();
          ctx.ellipse(p.x, p.y + 16, charW * 0.45, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          ctx.save();
          ctx.translate(p.x, p.y + 16);
          ctx.rotate((p.facingRight ? 1 : -1) * 1.5);
          ctx.globalAlpha = 0.65;
          {
            const deadImg = isP1 || isP2Human ? (idleImg || sprite) : (sprite || s.botIdleSprite);
            if (deadImg && deadImg.complete && deadImg.naturalWidth > 0) {
              ctx.drawImage(deadImg, drawX, drawY, charW, charH);
              if (!isP1 && isDuplicateFaction) {
                ctx.save();
                ctx.globalCompositeOperation = 'source-atop';
                ctx.fillStyle = nameTagColor;
                ctx.globalAlpha = 0.25;
                ctx.fillRect(drawX, drawY, charW, charH);
                ctx.restore();
                ctx.strokeStyle = nameTagColor;
                ctx.lineWidth = 1.5;
                ctx.strokeRect(drawX, drawY, charW, charH);
              }
            } else {
              ctx.fillStyle = 'rgba(100, 116, 139, 0.6)';
              ctx.fillRect(-charW / 3, -charH / 2, (charW * 2) / 3, charH);
            }
          }
          ctx.restore();
          return;
        }

        const renderTargetCtx = fighterCtx ?? worldCtx;
        let usingHitFlashScratch = false;
        const hitScratchOffsetX = 80;
        const hitScratchOffsetY = 96;
        if (p.hitFlashTicks > 0) {
          let scratch = hitFlashScratchCanvasRef.current;
          if (!scratch && typeof document !== 'undefined') {
            scratch = document.createElement('canvas');
            scratch.width = 160;
            scratch.height = 160;
            hitFlashScratchCanvasRef.current = scratch;
          }
          const sCtx = scratch ? scratch.getContext('2d') : null;
          if (scratch && sCtx) {
            sCtx.clearRect(0, 0, scratch.width, scratch.height);
            sCtx.imageSmoothingEnabled = false;
            ctx = sCtx;
            usingHitFlashScratch = true;
          } else {
            ctx = renderTargetCtx;
          }
        } else {
          ctx = renderTargetCtx;
        }
        ctx.save();
        if (usingHitFlashScratch) {
          ctx.translate(hitScratchOffsetX, hitScratchOffsetY);
        } else {
          ctx.translate(p.x, p.y);
        }

        const isRolling =
          p.isAlive &&
          p.fsm === PlayerFSMState.Roll &&
          (controller ? controller.isActivelyRolling : p.rollTicks > 0);

        const isInvulnerable = controller
          ? controller.isInvulnerable
          : (p.invulnerabilityTicks > 0);

        if (p.invulnerabilityTicks > 0 && Math.floor(p.invulnerabilityTicks / 4) % 2 === 0) {
          ctx.globalAlpha = 0.5;
        }

        const playerRigbySlug = charId !== 'bot' ? toPlayerRigbySlug(charId) : null;
        const isRigbyFighter = Boolean((charId === 'bot' && botSlug) || playerRigbySlug);
        const livePose = fighterDynamicsRef.current.getPose(p.id);
        const reduceImpactFlashes = Boolean(gameSettingsRef.current.reduceImpactFlashes);

        // F7.3: Solo sprites legacy no-Rigby usan rotación al centro; Rigby2D usa whiplash direccional anclado en pies
        let showLegacyWhiteFlash = false;
        if (!isRigbyFighter) {
          const flinch = computeFlinchTransform({
            hitstunTicks: p.hitstunTicks || 0,
            hitFlashTicks: p.hitFlashTicks || 0,
            facingRight: p.facingRight,
            lastHitDir: p.lastHitDir,
          });
          showLegacyWhiteFlash = flinch.showWhiteFlash;
          if (flinch.offsetX !== 0 || flinch.tiltRad !== 0) {
            ctx.translate(flinch.offsetX, 0);
            ctx.rotate(flinch.tiltRad);
          }
        }

        // Aura pulsante durante la carga de Heavy Smash
        if (p.isChargingHeavy) {
          const pulse = Math.sin(p.heavyChargeTicks * 0.45) * 0.5 + 0.5;
          ctx.save();
          ctx.strokeStyle = isP1
            ? `rgba(56, 189, 248, ${0.45 + pulse * 0.55})`
            : `rgba(244, 63, 94, ${0.45 + pulse * 0.55})`;
          ctx.lineWidth = 3 + pulse * 3;
          ctx.beginPath();
          ctx.arc(0, 0, charH * 0.52, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Postura aerodinámica agachada al ejecutar Barrida (Slide)
        if (p.isSliding) {
          ctx.translate(0, charH * 0.16);
          ctx.scale(1.18, 0.72);
        }

        // Fuego si está ardiendo
        if (p.isOnFire || p.fireTicks > 0) {
          ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
          ctx.beginPath();
          ctx.arc(0, 0, 34, 0, Math.PI * 2);
          ctx.fill();
        }

        const effectiveAim = resolveEffectiveAimState(p);
        const visualFacingRight =
          effectiveAim.isAimVisualActive || p.isPistolShooting || p.isRifleShooting ||
          p.rigbyActionAnim === 'shoot1h' ||
          p.rigbyActionAnim === 'shoot2h' ||
          p.rigbyActionAnim === 'heavy_hold'
            ? (effectiveAim.isAimVisualActive ? effectiveAim.aimFacingRight : (p.aimFacingRight ?? p.facingRight))
            : p.facingRight;
        ctx.scale(visualFacingRight ? 1 : -1, 1);

        // Rama exclusiva 100% Rigby2D para los 15 bots canónicos y los 3 protagonistas (cero mezcla con sprites legacy ni retratos)
        let renderedByBotRigby = false;
        if (charId === 'bot' && botSlug) {
          const rigbyRollProgress = isP1
            ? s.p1Controller.rollProgress
            : isP2Human
            ? s.p2Controller.rollProgress
            : Math.min(1, Math.max(0, 1 - p.rollTicks / (GameConstants.RollDurationTicks || 18)));
          const isHumanControlledBot = isP1 || isP2Human;
          const isHumanHolstered =
            isHumanControlledBot &&
            (p.equipState === 'holstered' || p.equipState === 'holstering') &&
            !effectiveAim.isAimVisualActive &&
            !p.isPistolShooting &&
            !p.isRifleShooting &&
            !p.isOneHandAttacking &&
            !p.isTwoHandAttacking &&
            !p.isThrowing &&
            (p.weaponGuardTicks || 0) <= 0;
          renderedByBotRigby = renderBotRigby({
            ctx,
            slug: botSlug,
            bot: p,
            weaponImages: s.weaponImages,
            worldTick: s.worldTick,
            isRolling: Boolean(isRolling),
            rollProgress: rigbyRollProgress,
            isHolstered: isHumanHolstered,
            livePose,
            combatPose: combatFXStoreRef.current.getPose(p.id),
            expressionPose: expressionStoreRef.current.getPose(p.id),
            reduceImpactFlashes,
          });
        } else if (playerRigbySlug) {
          preloadPlayerRigbySheet(playerRigbySlug);
          const heroRollProgress = isP1
            ? s.p1Controller.rollProgress
            : isP2Human
            ? s.p2Controller.rollProgress
            : Math.min(1, Math.max(0, 1 - p.rollTicks / (GameConstants.RollDurationTicks || 18)));
          const isHeroHolstered =
            (p.equipState === 'holstered' || p.equipState === 'holstering') &&
            !effectiveAim.isAimVisualActive &&
            !p.isPistolShooting &&
            !p.isRifleShooting &&
            !p.isOneHandAttacking &&
            !p.isTwoHandAttacking &&
            !p.isSwordAttacking &&
            !p.isThrowing &&
            (p.weaponGuardTicks || 0) <= 0;
          renderedByBotRigby = renderPlayerRigby({
            ctx,
            slug: playerRigbySlug,
            player: p,
            weaponImages: s.weaponImages,
            worldTick: s.worldTick,
            isRolling: Boolean(isRolling),
            rollProgress: heroRollProgress,
            isHolstered: isHeroHolstered,
            livePose,
            combatPose: combatFXStoreRef.current.getPose(p.id),
            expressionPose: expressionStoreRef.current.getPose(p.id),
            unarmedArticulatedOverride: unarmedArticulatedOverrideRef.current,
            reduceImpactFlashes,
          });
        }

        // Estado de caminata activo sobre el suelo
        const isWalking =
          p.onGround &&
          p.isMovingHorizontally &&
          p.fsm !== PlayerFSMState.Roll &&
          p.fsm !== PlayerFSMState.KnockedDown &&
          p.fsm !== PlayerFSMState.GetUp &&
          p.fsm !== PlayerFSMState.Dead;

        const isBlade = isBladeWeapon(p.equippedWeapon);
        const isBladeAttacking =
          isBlade &&
          !p.isOneHandAttacking &&
          !p.isTwoHandAttacking &&
          (p.fsm === PlayerFSMState.MeleeAttack || p.isSliding || p.isChargingHeavy);

        if (renderedByBotRigby || isRigbyFighter) {
          // 100% Rigby2D: nunca caer al retrato de busto ni a hojas legacy entrelazadas
        } else if (
          ((isGymratFighter && s.gymratGrabSheet?.complete && s.gymratGrabSheet.naturalWidth > 0) ||
            (isSantaFighter && s.santacloGrabSheet?.complete && s.santacloGrabSheet.naturalWidth > 0)) &&
          p.isGrappling
        ) {
          const gt = p.grappleTicks || 0;
          const grabFrame = gt < 4 ? 0 : gt < 9 ? 1 : gt < 85 ? 2 : 3;
          const grabSheet = isSantaFighter ? s.santacloGrabSheet! : s.gymratGrabSheet!;
          const grabMetaKey = isSantaFighter ? 'santaclo_grab' : 'gymrat_grab';
          drawSheetFrame(ctx, grabSheet, grabMetaKey, grabFrame, 4, 1, drawX, drawY, charW, charH);
        } else if (
          p.isThrowing &&
          activeThrowSheet &&
          activeThrowSheet.complete &&
          activeThrowSheet.naturalWidth > 0
        ) {
          const throwCols = cfg?.throwUpCols || 5;
          const throwRows = cfg?.throwUpRows || 1;
          const safeCol = Math.max(0, Math.min(throwCols - 1, p.throwAnimFrame || 0));

          const activeInvGType = isP1
            ? s.p1Grenades?.activeType
            : s.bots.find((b) => b.id === playerId)?.grenades?.activeType;
          const throwDisplayWeapon = isThrowableWeapon(p.equippedWeapon)
            ? p.equippedWeapon
            : activeInvGType === GrenadeType.Molotov
            ? WeaponType.Molotov
            : WeaponType.Grenade;

          const dedicatedNinjaThrowSheet =
            charId === 'ninja'
              ? s.ninjaThrowSheets[throwDisplayWeapon]
              : charId === 'gymrat'
              ? s.gymratThrowSheets[throwDisplayWeapon]
              : charId === 'santaclo'
              ? s.santacloThrowSheets[throwDisplayWeapon]
              : null;
          const useDedicatedNinjaThrow = Boolean(
            dedicatedNinjaThrowSheet &&
              dedicatedNinjaThrowSheet.complete &&
              dedicatedNinjaThrowSheet.naturalWidth > 0
          );

          drawSheetFrame(
            ctx,
            useDedicatedNinjaThrow && dedicatedNinjaThrowSheet ? dedicatedNinjaThrowSheet : activeThrowSheet,
            `${charPrefix}throw_up`,
            safeCol,
            throwCols,
            throwRows,
            drawX,
            drawY,
            charW,
            charH
          );

          const currentF = p.throwAnimFrame || 0;
          const releaseF = isSantaFighter ? 3 : 2;

          if (!useDedicatedNinjaThrow && currentF < releaseF && !p.throwHasReleased) {
            const wImg = s.weaponImages[throwDisplayWeapon] || s.weaponImages[WeaponType.Grenade] || null;
            if (isWeaponSpriteDrawable(throwDisplayWeapon, wImg)) {
              const poseHand = getThrowUpHandPose(currentF);
              const tRot = currentF === 0 ? -0.35 : currentF === 1 ? -0.65 : currentF === 2 ? -0.85 : 0.25;
              renderWeaponAtHand(ctx, wImg, throwDisplayWeapon, fighterHandProfile, poseHand.x, poseHand.y, tRot, {
                scale: 0.9,
                drawHands: false,
              });
            }
          }
        } else if (
          isLayeredNinjaFirearm(charId, p.equippedWeapon) &&
          (p.isPistolShooting || p.isRifleShooting || p.isAiming) &&
          s.layeredFirearmImages[charId]?.body?.complete &&
          s.layeredFirearmImages[charId].body.naturalWidth > 0 &&
          s.layeredFirearmImages[charId]?.arms[p.equippedWeapon]?.complete &&
          s.layeredFirearmImages[charId].arms[p.equippedWeapon].naturalWidth > 0
        ) {
          const layeredPack = s.layeredFirearmImages[charId];
          renderLayeredNinjaFirearm({
            ctx,
            charId,
            bodySheet: layeredPack.body,
            body2hSheet: layeredPack.body2h,
            armsSheet: layeredPack.arms[p.equippedWeapon],
            fighter: p,
            charH,
          });
        } else if (
          p.isRifleShooting &&
          activeRifleSheet &&
          activeRifleSheet.complete &&
          activeRifleSheet.naturalWidth > 0
        ) {
          const rifleCols = cfg?.rifleCols || 4;
          const rifleRows = cfg?.rifleRows || 1;
          const safeCol = Math.max(0, Math.min(rifleCols - 1, p.rifleAnimFrame || 0));
          drawSheetFrame(ctx, activeRifleSheet, `${charPrefix}rifle_shoot`, safeCol, rifleCols, rifleRows, drawX, drawY, charW, charH);

          const currentF = p.rifleAnimFrame || 0;
          const wImg = s.weaponImages[p.equippedWeapon] || null;
          const recoilProgress =
            p.visualRecoilMaxTicks && p.visualRecoilTicks
              ? Math.min(1, Math.max(0, p.visualRecoilTicks / p.visualRecoilMaxTicks))
              : currentF === 1 ? 0.9 : currentF === 2 ? 0.55 : currentF === 0 ? 0.35 : 0;
          const kin = renderWeaponWithKinematics(
            ctx,
            wImg,
            p.equippedWeapon,
            fighterHandProfile,
            {
              fsm: p.fsm,
              animFrame: p.animFrame,
              velocityY: p.velocityY,
              onGround: p.onGround,
              isWalking,
              isRunning: Math.abs(p.velocityX) > 190 && p.onGround,
              isRolling: Boolean(isRolling),
              isCrouching: p.fsm === PlayerFSMState.Crouch || p.fsm === PlayerFSMState.CrouchSlide,
              isUsingWeapon: true,
              isAiming: Boolean(p.isAiming),
              aimAngle: p.aimAngle || 0,
              equipState: 'firing',
              characterId: charId,
              characterName: p.name,
              recoilProgress,
              bowChargeTicks: p.bowChargeTicks || 0,
            },
            {
              hideReticle: !p.isAiming,
            }
          );

          // Fogonazo rotado exactamente en la boca del cañón (kin.muzzleLocal)
          const isSilentRifle =
            p.equippedWeapon === WeaponType.Bow || p.equippedWeapon === WeaponType.SilencedUzi;
          const isFlashFrame =
            currentF === 0 ||
            (p.visualRecoilTicks !== undefined &&
              p.visualRecoilMaxTicks !== undefined &&
              p.visualRecoilTicks >= p.visualRecoilMaxTicks - 1);
          if (!isSilentRifle && isFlashFrame) {
            ctx.save();
            ctx.translate(kin.muzzleLocal.x, kin.muzzleLocal.y);
            ctx.rotate(kin.weaponAngle);
            if (p.equippedWeapon === WeaponType.Lazer) {
              ctx.fillStyle = '#22d3ee';
              ctx.beginPath();
              ctx.arc(4, 0, 5, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#ecfeff';
              ctx.fillRect(0, -1.5, 22, 3);
            } else if (p.equippedWeapon === WeaponType.Flamethrower) {
              ctx.fillStyle = '#f97316';
              ctx.beginPath();
              ctx.moveTo(0, -4);
              ctx.lineTo(18, 0);
              ctx.lineTo(0, 4);
              ctx.closePath();
              ctx.fill();
            } else {
              ctx.fillStyle = '#fde047';
              ctx.beginPath();
              ctx.arc(4, 0, 6.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.moveTo(0, -5);
              ctx.lineTo(18, 0);
              ctx.lineTo(0, 5);
              ctx.closePath();
              ctx.fill();
            }
            ctx.restore();
          }
        } else if (
          p.isPistolShooting &&
          activePistolSheet &&
          activePistolSheet.complete &&
          activePistolSheet.naturalWidth > 0
        ) {
          const pistolCols = cfg?.pistolCols || 4;
          const pistolRows = cfg?.pistolRows || 1;
          const safeCol = Math.max(0, Math.min(pistolCols - 1, p.pistolAnimFrame || 0));
          drawSheetFrame(ctx, activePistolSheet, `${charPrefix}pistol_shoot`, safeCol, pistolCols, pistolRows, drawX, drawY, charW, charH);

          const currentF = p.pistolAnimFrame || 0;
          const wImg = s.weaponImages[p.equippedWeapon] || null;
          const recoilProgress =
            p.visualRecoilMaxTicks && p.visualRecoilTicks
              ? Math.min(1, Math.max(0, p.visualRecoilTicks / p.visualRecoilMaxTicks))
              : currentF === 1 ? 0.85 : currentF === 2 ? 0.55 : currentF === 0 ? 0.35 : 0;
          const kin = renderWeaponWithKinematics(
            ctx,
            wImg,
            p.equippedWeapon,
            fighterHandProfile,
            {
              fsm: p.fsm,
              animFrame: p.animFrame,
              velocityY: p.velocityY,
              onGround: p.onGround,
              isWalking,
              isRunning: Math.abs(p.velocityX) > 190 && p.onGround,
              isRolling: Boolean(isRolling),
              isCrouching: p.fsm === PlayerFSMState.Crouch || p.fsm === PlayerFSMState.CrouchSlide,
              isUsingWeapon: true,
              isAiming: Boolean(p.isAiming),
              aimAngle: p.aimAngle || 0,
              equipState: 'firing',
              characterId: charId,
              characterName: p.name,
              recoilProgress,
            },
            {
              hideReticle: !p.isAiming,
            }
          );

          const isSilentPistol = p.equippedWeapon === WeaponType.SilencedPistol;
          const isFlashFrame =
            currentF === 0 ||
            (p.visualRecoilTicks !== undefined &&
              p.visualRecoilMaxTicks !== undefined &&
              p.visualRecoilTicks >= p.visualRecoilMaxTicks - 1);
          if (!isSilentPistol && isFlashFrame) {
            ctx.save();
            ctx.translate(kin.muzzleLocal.x, kin.muzzleLocal.y);
            ctx.rotate(kin.weaponAngle);
            ctx.fillStyle = p.equippedWeapon === WeaponType.FlareGun ? '#ef4444' : '#fde047';
            ctx.beginPath();
            ctx.arc(3, 0, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(0, -4);
            ctx.lineTo(13, 0);
            ctx.lineTo(0, 4);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        } else if (p.isTwoHandAttacking) {
          const custom2hKey = p.twoHandAttackWeapon || p.equippedWeapon;
          const custom2hSheet = isGymratFighter
            ? s.gymratTwoHandSheets[custom2hKey]
            : isSantaFighter
            ? s.santacloTwoHandSheets[custom2hKey]
            : null;
          if (custom2hSheet && custom2hSheet.complete && custom2hSheet.naturalWidth > 0) {
            const totalCols2h = isSantaFighter ? 5 : 6;
            const safeCol = Math.max(0, Math.min(totalCols2h - 1, p.twoHandAnimFrame || 0));
            const cellW = custom2hSheet.naturalWidth / totalCols2h;
            const cellH = custom2hSheet.naturalHeight;
            const targetDrawW = charW * (400 / 280);
            const targetDrawX = -targetDrawW * 0.36;
            const prevSmooth = ctx.imageSmoothingEnabled;
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(custom2hSheet, safeCol * cellW, 0, cellW, cellH, targetDrawX, drawY, targetDrawW, charH);
            ctx.imageSmoothingEnabled = prevSmooth;
          } else {
          const twoHandSpecRender = resolveNinjaTwoHandAnimSpec({
            charPrefix,
            equippedWeapon: p.twoHandAttackWeapon || p.equippedWeapon,
            faction: p.faction ?? (isP1 ? playerFaction : isP2Human ? botFaction : p.faction),
            fighterName: p.name,
            hasAxeSheetLoaded: !!(s.ninjaAxeAttackSheet && s.ninjaAxeAttackSheet.complete && s.ninjaAxeAttackSheet.naturalWidth > 0),
            hasBatSheetLoaded: !!(s.ninjaBatAttackSheet && s.ninjaBatAttackSheet.complete && s.ninjaBatAttackSheet.naturalWidth > 0),
            hasLeadPipeSheetLoaded: !!(s.ninjaLeadPipeAttackSheet && s.ninjaLeadPipeAttackSheet.complete && s.ninjaLeadPipeAttackSheet.naturalWidth > 0),
            hasHammerSheetLoaded: !!(s.ninjaHammerAttackSheet && s.ninjaHammerAttackSheet.complete && s.ninjaHammerAttackSheet.naturalWidth > 0),
            hasChainsawSheetLoaded: !!(s.ninjaChainsawAttackSheet && s.ninjaChainsawAttackSheet.complete && s.ninjaChainsawAttackSheet.naturalWidth > 0),
            hasChainSheetLoaded: !!(s.ninjaChainAttackSheet && s.ninjaChainAttackSheet.complete && s.ninjaChainAttackSheet.naturalWidth > 0),
            hasFlagpoleSheetLoaded: !!(s.ninjaFlagpoleAttackSheet && s.ninjaFlagpoleAttackSheet.complete && s.ninjaFlagpoleAttackSheet.naturalWidth > 0),
            hasChairSheetLoaded: !!(s.ninjaChairAttackSheet && s.ninjaChairAttackSheet.complete && s.ninjaChairAttackSheet.naturalWidth > 0),
            hasPipeSheetLoaded: !!(s.ninjaPipeAttackSheet && s.ninjaPipeAttackSheet.complete && s.ninjaPipeAttackSheet.naturalWidth > 0),
            hasBottleSheetLoaded: !!(s.ninjaBottleAttackSheet && s.ninjaBottleAttackSheet.complete && s.ninjaBottleAttackSheet.naturalWidth > 0),
            hasTeapotSheetLoaded: !!(s.ninjaTeapotAttackSheet && s.ninjaTeapotAttackSheet.complete && s.ninjaTeapotAttackSheet.naturalWidth > 0),
            hasPillowSheetLoaded: !!(s.ninjaPillowAttackSheet && s.ninjaPillowAttackSheet.complete && s.ninjaPillowAttackSheet.naturalWidth > 0),
            fallbackTotalFrames: isSantaFighter ? 5 : (cfg?.twoHandTotalFrames || 6),
            fallbackCols: cfg?.twoHandCols || 6,
            fallbackRows: cfg?.twoHandRows || 1,
          });

          const isCustomNinjaTwoHand = twoHandSpecRender.isUniqueAxe || twoHandSpecRender.isUniqueBat || twoHandSpecRender.isUniqueLeadPipe || twoHandSpecRender.isUniqueHammer || twoHandSpecRender.isUniqueChainsaw || twoHandSpecRender.isUniqueChain || twoHandSpecRender.isUniqueFlagpole || twoHandSpecRender.isUniqueChair || twoHandSpecRender.isUniquePipe || twoHandSpecRender.isUniqueBottle || twoHandSpecRender.isUniqueTeapot || twoHandSpecRender.isUniquePillow;
          const sheetToUse = twoHandSpecRender.isUniqueAxe
            ? s.ninjaAxeAttackSheet
            : twoHandSpecRender.isUniqueBat
            ? s.ninjaBatAttackSheet
            : twoHandSpecRender.isUniqueLeadPipe
            ? s.ninjaLeadPipeAttackSheet
            : twoHandSpecRender.isUniqueHammer
            ? s.ninjaHammerAttackSheet
            : twoHandSpecRender.isUniqueChainsaw
            ? s.ninjaChainsawAttackSheet
            : twoHandSpecRender.isUniqueChain
            ? s.ninjaChainAttackSheet
            : twoHandSpecRender.isUniqueFlagpole
            ? s.ninjaFlagpoleAttackSheet
            : twoHandSpecRender.isUniqueChair
            ? s.ninjaChairAttackSheet
            : twoHandSpecRender.isUniquePipe
            ? s.ninjaPipeAttackSheet
            : twoHandSpecRender.isUniqueBottle
            ? s.ninjaBottleAttackSheet
            : twoHandSpecRender.isUniqueTeapot
            ? s.ninjaTeapotAttackSheet
            : twoHandSpecRender.isUniquePillow
            ? s.ninjaPillowAttackSheet
            : (activeTwoHandSheet && activeTwoHandSheet.complete && activeTwoHandSheet.naturalWidth > 0)
            ? activeTwoHandSheet
            : ((activeMeleeSheet && activeMeleeSheet.complete && activeMeleeSheet.naturalWidth > 0) ? activeMeleeSheet : null);

          if (sheetToUse) {
            const isUsingTwoHandSheet = !isCustomNinjaTwoHand && sheetToUse === activeTwoHandSheet;
            const twoHandCols = isCustomNinjaTwoHand
              ? twoHandSpecRender.cols
              : isUsingTwoHandSheet
              ? (cfg?.twoHandCols || 6)
              : (cfg?.meleeCols || 6);
            const twoHandRows = isCustomNinjaTwoHand
              ? twoHandSpecRender.rows
              : isUsingTwoHandSheet
              ? (cfg?.twoHandRows || 1)
              : (cfg?.meleeRows || 1);
            const sheetKey = isCustomNinjaTwoHand
              ? twoHandSpecRender.metaKey
              : isUsingTwoHandSheet
              ? `${charPrefix}two_hand_attack`
              : `${charPrefix}melee`;
            const safeCol = Math.max(0, Math.min(twoHandCols - 1, p.twoHandAnimFrame || 0));
            const targetDrawW = charW * twoHandSpecRender.drawWidthRatio;
            const targetDrawX = -targetDrawW / 2;

            // Estela fantasma y resplandor exclusivos del Ninja durante el golpe en arco / sierra / botellazo / almohadazo (Frame 1)
            if (isCustomNinjaTwoHand && safeCol === 1) {
              const jitterX = twoHandSpecRender.isUniqueChainsaw ? Math.sin(s.worldTick * 1.9) * 1.1 : 0;
              const jitterY = twoHandSpecRender.isUniqueChainsaw ? Math.cos(s.worldTick * 2.3) * 0.6 : 0;
              ctx.save();
              ctx.translate(twoHandSpecRender.isUniqueBat ? -13 : -14, twoHandSpecRender.isUniqueBat ? -1 : -2);
              ctx.globalAlpha = 0.28;
              drawSheetFrame(ctx, sheetToUse, sheetKey, safeCol, twoHandCols, twoHandRows, targetDrawX, drawY, targetDrawW, charH);
              ctx.restore();

              ctx.save();
              ctx.translate(jitterX, jitterY);
              drawSheetFrame(ctx, sheetToUse, sheetKey, safeCol, twoHandCols, twoHandRows, targetDrawX, drawY, targetDrawW, charH);
              ctx.restore();
            } else {
              drawSheetFrame(ctx, sheetToUse, sheetKey, safeCol, twoHandCols, twoHandRows, targetDrawX, drawY, targetDrawW, charH);
            }
          } else if (idleImg && idleImg.complete && idleImg.naturalWidth > 0) {
            ctx.drawImage(idleImg, drawX, drawY, charW, charH);
          }

          const currentF = p.twoHandAnimFrame || 0;
          const totalTwoHandFrames = isCustomNinjaTwoHand
            ? twoHandSpecRender.totalFrames
            : (isSantaFighter ? 5 : (cfg?.twoHandTotalFrames || 6));
          const attackProgress = Math.min(1, Math.max(0, currentF / Math.max(1, totalTwoHandFrames - 1)));

          // Si el sprite ya incluye el arma y el arco de tajo dibujados, omitir la estela procedural y el overlay IK
          if (!twoHandSpecRender.skipProceduralOverlay) {
            // Estela pesada de impacto / onda expansiva / latigazo / sierra encendida
            if (p.equippedWeapon === WeaponType.Chainsaw) {
              ctx.save();
              ctx.strokeStyle = '#fbbf24';
              ctx.lineWidth = 2.2;
              for (let sp = 0; sp < 3; sp++) {
                const sy = -6 + Math.sin((s.worldTick + sp) * 1.9) * 8;
                ctx.beginPath();
                ctx.moveTo(28, sy);
                ctx.lineTo(38 + Math.random() * 10, sy - 4 + Math.random() * 8);
                ctx.stroke();
              }
              ctx.restore();
            } else if (p.equippedWeapon === WeaponType.Chain || p.equippedWeapon === WeaponType.Flagpole) {
              if (currentF >= 2 && currentF <= 4) {
                ctx.save();
                ctx.lineWidth = p.equippedWeapon === WeaponType.Chain ? 4 : 3.5;
                ctx.strokeStyle = p.equippedWeapon === WeaponType.Chain ? '#cbd5e1' : '#38bdf8';
                ctx.beginPath();
                ctx.moveTo(14, -4);
                ctx.quadraticCurveTo(58, currentF === 3 ? 6 : -14, 108, currentF === 3 ? 12 : -4);
                ctx.stroke();
                ctx.restore();
              }
            } else if (currentF >= 2 && currentF <= 4) {
              ctx.save();
              ctx.lineWidth = isSantaFighter ? 5.2 : 4.5;
              ctx.strokeStyle = p.equippedWeapon === WeaponType.Pillow ? '#f8fafc' : (isSantaFighter ? '#ef4444' : '#f97316');
              ctx.beginPath();
              if (currentF === 3) {
                // Impacto contra el suelo / arco grande hacia abajo y hacia adelante
                ctx.arc(22, 14, isSantaFighter ? 52 : 46, -Math.PI * 0.4, Math.PI * 0.45, false);
              } else {
                ctx.arc(14, -10, 42, -Math.PI * 0.6, Math.PI * 0.1, false);
              }
              ctx.stroke();
              ctx.restore();
            }

            // Arma pesada equipada con cinemática IK 2-Bone sincronizada al fotograma
            const wImg = s.weaponImages[p.equippedWeapon] || null;
            if (isWeaponSpriteDrawable(p.equippedWeapon, wImg)) {
              renderWeaponWithKinematics(
                ctx,
                wImg,
                p.equippedWeapon,
                fighterHandProfile,
                {
                  fsm: p.fsm,
                  animFrame: s.worldTick,
                  velocityY: p.velocityY,
                  onGround: p.onGround,
                  isWalking: false,
                  isRunning: false,
                  isRolling: false,
                  isCrouching: p.fsm === PlayerFSMState.Crouch,
                  isUsingWeapon: true,
                  isAiming: false,
                  aimAngle: p.aimAngle || 0,
                  characterId: charId,
                  characterName: p.name,
                  attackProgress,
                },
                {
                  isAttacking: true,
                  hideReticle: true,
                  overrideWeaponAngle:
                    p.equippedWeapon === WeaponType.Chainsaw && currentF >= 2 ? 0.08 : undefined,
                }
              );
            }
          }
          }
        } else if (
          (charId === 'ninja' || charId === 'gymrat' || charId === 'santaclo') &&
          p.equippedWeapon === WeaponType.Sword &&
          (p.isOneHandAttacking || p.isMeleeComboAttacking || p.isSliding || p.isChargingHeavy) &&
          ((charId === 'gymrat'
            ? s.gymratSwordComboSheet
            : charId === 'santaclo'
            ? s.santacloSwordComboSheet
            : s.swordComboSheet)?.complete) &&
          ((charId === 'gymrat'
            ? s.gymratSwordComboSheet
            : charId === 'santaclo'
            ? s.santacloSwordComboSheet
            : s.swordComboSheet)!.naturalWidth > 0)
        ) {
          const activeSwordSheet = (
            charId === 'gymrat'
              ? s.gymratSwordComboSheet
              : charId === 'santaclo'
              ? s.santacloSwordComboSheet
              : s.swordComboSheet
          )!;
          const swordCols = 4;
          const swordRows = 4;
          const sw = activeSwordSheet.naturalWidth / swordCols;
          const sh = activeSwordSheet.naturalHeight / swordRows;
          let sFrame = 0;
          if (p.isChargingHeavy) {
            sFrame = 2; // Carga alta
          } else if (p.isSliding) {
            sFrame = 10; // Slide rasante
          } else {
            const step = (p.comboStep ?? p.meleeComboStep ?? 0) % 3;
            const f = p.isOneHandAttacking ? (p.oneHandAnimFrame || 0) : (p.meleeAnimFrame || 0);
            if (f === 0) sFrame = 0; // Guardia
            else if (f === 1) sFrame = 2; // Alzada
            else if (f === 2) {
              if (step === 0) sFrame = 4; // Tajo 1 horizontal acero
              else if (step === 1) sFrame = 5; // Tajo 2 cleave diagonal acero
              else sFrame = 12; // Tajo 3 remate acero
            } else if (f === 3) sFrame = 6; // Barrido bajo
            else sFrame = 7; // Recuperación
          }
          const sCol = sFrame % swordCols;
          const sRow = Math.floor(sFrame / swordCols);
          const swordDrawW = charId === 'ninja' ? charW * (320 / 210) : charW * (420 / 280);
          const swordDrawH = charH;
          const swordDrawX = charId === 'ninja' ? -swordDrawW / 2 + 10 : -swordDrawW * 0.38;
          const swordDrawY = drawY;
          const prevSmooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(activeSwordSheet, sCol * sw, sRow * sh, sw, sh, swordDrawX, swordDrawY, swordDrawW, swordDrawH);
          ctx.imageSmoothingEnabled = prevSmooth;
        } else if (p.isOneHandAttacking) {
          const custom1hSheet = isGymratFighter
            ? s.gymratOneHandSheets[p.equippedWeapon]
            : isSantaFighter
            ? s.santacloOneHandSheets[p.equippedWeapon]
            : null;
          if (custom1hSheet && custom1hSheet.complete && custom1hSheet.naturalWidth > 0) {
            const safeCol = Math.max(0, Math.min(4, p.oneHandAnimFrame || 0));
            const cellW = custom1hSheet.naturalWidth / 5;
            const cellH = custom1hSheet.naturalHeight;
            const targetDrawW = charW * (400 / 280);
            const targetDrawX = -targetDrawW * 0.36;
            const prevSmooth = ctx.imageSmoothingEnabled;
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(custom1hSheet, safeCol * cellW, 0, cellW, cellH, targetDrawX, drawY, targetDrawW, charH);
            ctx.imageSmoothingEnabled = prevSmooth;
          } else {
          const animSpecRender = resolveNinjaOneHandAnimSpec({
            charPrefix,
            equippedWeapon: p.equippedWeapon,
            faction: p.faction ?? (isP1 ? playerFaction : isP2Human ? botFaction : p.faction),
            fighterName: p.name,
            hasKatanaSheetLoaded: !!(s.ninjaKatanaAttackSheet && s.ninjaKatanaAttackSheet.complete && s.ninjaKatanaAttackSheet.naturalWidth > 0),
            hasMacheteSheetLoaded: !!(s.ninjaMacheteAttackSheet && s.ninjaMacheteAttackSheet.complete && s.ninjaMacheteAttackSheet.naturalWidth > 0),
            hasKnifeSheetLoaded: !!(s.ninjaKnifeAttackSheet && s.ninjaKnifeAttackSheet.complete && s.ninjaKnifeAttackSheet.naturalWidth > 0),
            hasBatonSheetLoaded: !!(s.ninjaBatonAttackSheet && s.ninjaBatonAttackSheet.complete && s.ninjaBatonAttackSheet.naturalWidth > 0),
            hasShockBatonSheetLoaded: !!(s.ninjaShockBatonAttackSheet && s.ninjaShockBatonAttackSheet.complete && s.ninjaShockBatonAttackSheet.naturalWidth > 0),
            hasWhipSheetLoaded: !!(s.ninjaWhipAttackSheet && s.ninjaWhipAttackSheet.complete && s.ninjaWhipAttackSheet.naturalWidth > 0),
            hasCueStickSheetLoaded: !!(s.ninjaCueStickAttackSheet && s.ninjaCueStickAttackSheet.complete && s.ninjaCueStickAttackSheet.naturalWidth > 0),
            fallbackTotalFrames: cfg?.oneHandTotalFrames || 5,
            fallbackCols: cfg?.oneHandCols || 5,
            fallbackRows: cfg?.oneHandRows || 1,
          });

          const sheetToUse = animSpecRender.isUniqueMachete
            ? s.ninjaMacheteAttackSheet
            : animSpecRender.isUniqueKnife
            ? s.ninjaKnifeAttackSheet
            : animSpecRender.isUniqueBaton
            ? s.ninjaBatonAttackSheet
            : animSpecRender.isUniqueShockBaton
            ? s.ninjaShockBatonAttackSheet
            : animSpecRender.isUniqueWhip
            ? s.ninjaWhipAttackSheet
            : animSpecRender.isUniqueCueStick
            ? s.ninjaCueStickAttackSheet
            : animSpecRender.isUniqueKatana
            ? s.ninjaKatanaAttackSheet
            : (activeOneHandSheet && activeOneHandSheet.complete && activeOneHandSheet.naturalWidth > 0)
            ? activeOneHandSheet
            : ((activeMeleeSheet && activeMeleeSheet.complete && activeMeleeSheet.naturalWidth > 0) ? activeMeleeSheet : null);

          if (sheetToUse) {
            const isUsingCustomNinjaSheet =
              animSpecRender.isUniqueMachete ||
              animSpecRender.isUniqueKnife ||
              animSpecRender.isUniqueBaton ||
              animSpecRender.isUniqueShockBaton ||
              animSpecRender.isUniqueWhip ||
              animSpecRender.isUniqueCueStick ||
              animSpecRender.isUniqueKatana;
            const isUsingOneHandSheet = !isUsingCustomNinjaSheet && sheetToUse === activeOneHandSheet;
            const oneHandCols = isUsingCustomNinjaSheet
              ? animSpecRender.cols
              : isUsingOneHandSheet
              ? (cfg?.oneHandCols || 5)
              : (cfg?.meleeCols || 6);
            const oneHandRows = isUsingCustomNinjaSheet
              ? animSpecRender.rows
              : isUsingOneHandSheet
              ? (cfg?.oneHandRows || 1)
              : (cfg?.meleeRows || 1);
            const sheetKey = isUsingCustomNinjaSheet
              ? animSpecRender.metaKey
              : isUsingOneHandSheet
              ? `${charPrefix}one_hand_attack`
              : `${charPrefix}melee`;
            const safeCol = Math.max(0, Math.min(oneHandCols - 1, p.oneHandAnimFrame || 0));
            const targetDrawW = charW * animSpecRender.drawWidthRatio;
            const targetDrawX = -targetDrawW / 2;

            // Estela fantasma exclusiva del Ninja durante tajo ígneo, estocada sombría, porrazo, relámpago, latigazo o estoque shinobi
            if (
              ((animSpecRender.isUniqueMachete || animSpecRender.isUniqueKnife || animSpecRender.isUniqueShockBaton || animSpecRender.isUniqueWhip || animSpecRender.isUniqueCueStick) && safeCol === 1) ||
              (animSpecRender.isUniqueBaton && safeCol === 2)
            ) {
              ctx.save();
              ctx.translate(
                animSpecRender.isUniqueMachete
                  ? -12
                  : animSpecRender.isUniqueShockBaton || animSpecRender.isUniqueCueStick
                  ? -13
                  : animSpecRender.isUniqueWhip
                  ? -12
                  : animSpecRender.isUniqueBaton
                  ? -10
                  : -8,
                animSpecRender.isUniqueShockBaton ? -3 : 0
              );
              ctx.globalAlpha = animSpecRender.isUniqueShockBaton
                ? 0.3
                : animSpecRender.isUniqueMachete || animSpecRender.isUniqueWhip || animSpecRender.isUniqueCueStick
                ? 0.28
                : animSpecRender.isUniqueBaton
                ? 0.25
                : 0.24;
              if (animSpecRender.isUniqueShockBaton) {
              } else if (animSpecRender.isUniqueWhip || animSpecRender.isUniqueCueStick) {
              }
              drawSheetFrame(ctx, sheetToUse, sheetKey, safeCol, oneHandCols, oneHandRows, targetDrawX, drawY, targetDrawW, charH);
              ctx.restore();
            }

            if ((animSpecRender.isUniqueShockBaton || animSpecRender.isUniqueWhip || animSpecRender.isUniqueCueStick) && safeCol === 1) {
              ctx.save();
              drawSheetFrame(ctx, sheetToUse, sheetKey, safeCol, oneHandCols, oneHandRows, targetDrawX, drawY, targetDrawW, charH);
              ctx.restore();
            } else {
              drawSheetFrame(ctx, sheetToUse, sheetKey, safeCol, oneHandCols, oneHandRows, targetDrawX, drawY, targetDrawW, charH);
            }
          } else if (idleImg && idleImg.complete && idleImg.naturalWidth > 0) {
            ctx.drawImage(idleImg, drawX, drawY, charW, charH);
          }

          // Si el sprite ya incluye el arma y la estela de corte dibujadas, omitir la estela procedural y el overlay IK
          if (!animSpecRender.skipProceduralOverlay) {
            // Estela dinámica de corte/impacto rápido en frames activos (frames 1, 2, 3)
            if ((p.oneHandAnimFrame || 0) >= 1 && (p.oneHandAnimFrame || 0) <= 3) {
              const isBladeCut = isOneHandBladeWeapon(p.equippedWeapon);
              const isShockWeapon = p.equippedWeapon === WeaponType.ShockBaton;
              const trailColor = isGymratFighter
                ? '#f97316'
                : isBladeCut
                ? '#38bdf8'
                : isShockWeapon
                ? '#60a5fa'
                : '#f59e0b';
              ctx.save();
              ctx.lineWidth = isGymratFighter ? 4.2 : (isBladeCut ? 3.5 : 3.2);
              ctx.strokeStyle = trailColor;
              ctx.beginPath();
              if (p.equippedWeapon === WeaponType.Whip) {
                ctx.lineWidth = 3.2;
                ctx.strokeStyle = '#f59e0b';
                ctx.moveTo(14, -2);
                ctx.quadraticCurveTo(56, (p.oneHandAnimFrame || 0) === 2 ? -12 : 10, 96, 2);
              } else if (isGymratFighter && (p.oneHandAnimFrame || 0) === 2) {
                ctx.moveTo(14, -4);
                ctx.lineTo(48, -4);
              } else {
                ctx.arc(12, -4, isBladeCut ? 40 : 36, -Math.PI * 0.35, Math.PI * 0.25, false);
              }
              ctx.stroke();
              ctx.restore();
            }

            // Arma equipada en la mano con cinemática IK 2-Bone sincronizada al swing
            const wImg = s.weaponImages[p.equippedWeapon] || null;
            if (isWeaponSpriteDrawable(p.equippedWeapon, wImg)) {
              const totalOneHandFrames = cfg?.oneHandTotalFrames || 5;
              const attackProgress = Math.min(
                1,
                Math.max(0, (p.oneHandAnimFrame || 0) / Math.max(1, totalOneHandFrames - 1))
              );
              renderWeaponWithKinematics(
                ctx,
                wImg,
                p.equippedWeapon,
                fighterHandProfile,
                {
                  fsm: p.fsm,
                  animFrame: s.worldTick,
                  velocityY: p.velocityY,
                  onGround: p.onGround,
                  isWalking: false,
                  isRunning: false,
                  isRolling: false,
                  isCrouching: p.fsm === PlayerFSMState.Crouch,
                  isUsingWeapon: true,
                  isAiming: false,
                  aimAngle: p.aimAngle || 0,
                  characterId: charId,
                  characterName: p.name,
                  attackProgress,
                },
                {
                  isAttacking: true,
                  hideReticle: true,
                }
              );
            }
          }
          }
        } else if (
          p.isMeleeComboAttacking &&
          ((s.ninjaUnarmedAttackSheet &&
            s.ninjaUnarmedAttackSheet.complete &&
            s.ninjaUnarmedAttackSheet.naturalWidth > 0 &&
            isNinjaFighterIdentity(charPrefix, p.faction ?? (isP1 ? playerFaction : isP2Human ? botFaction : p.faction), p.name)) ||
            (activeMeleeSheet &&
              activeMeleeSheet.complete &&
              activeMeleeSheet.naturalWidth > 0))
        ) {
          const unarmedAnimSpec = resolveNinjaUnarmedAnimSpec({
            charPrefix,
            faction: p.faction ?? (isP1 ? playerFaction : isP2Human ? botFaction : p.faction),
            fighterName: p.name,
            hasUnarmedSheetLoaded: !!(s.ninjaUnarmedAttackSheet && s.ninjaUnarmedAttackSheet.complete && s.ninjaUnarmedAttackSheet.naturalWidth > 0),
            fallbackCols: cfg?.meleeCols || 6,
            fallbackRows: cfg?.meleeRows || 3,
            fallbackTotalFrames: cfg?.meleeTotalFramesPerRow || 6,
          });

          if (isGymratFighter && activeMeleeSheet) {
            const meleeCols = 6;
            const meleeRows = 3;
            const safeRow = Math.max(0, Math.min(meleeRows - 1, p.meleeComboStep || 0));
            const safeCol = Math.max(0, Math.min(meleeCols - 1, p.meleeAnimFrame || 0));
            const frameIndex = safeRow * meleeCols + safeCol;
            drawSheetFrame(ctx, activeMeleeSheet, 'gymrat_melee', frameIndex, meleeCols, meleeRows, drawX, drawY, charW, charH);

            if (isOneHandBluntWeapon(p.equippedWeapon)) {
              const wImg = s.weaponImages[p.equippedWeapon] || null;
              if (isWeaponSpriteDrawable(p.equippedWeapon, wImg)) {
                renderWeaponWithKinematics(
                  ctx,
                  wImg,
                  p.equippedWeapon,
                  fighterHandProfile,
                  {
                    fsm: p.fsm,
                    animFrame: s.worldTick,
                    velocityY: p.velocityY,
                    onGround: p.onGround,
                    isWalking: false,
                    isRunning: false,
                    isRolling: false,
                    isCrouching: p.fsm === PlayerFSMState.Crouch,
                    isUsingWeapon: true,
                    characterId: 'gymrat',
                    characterName: p.name,
                    attackProgress: Math.min(1, Math.max(0, p.meleeAnimFrame / 5)),
                  },
                  {
                    isAttacking: true,
                    hideReticle: true,
                  }
                );
              }
            }
          } else if (isSantaFighter && activeMeleeSheet) {
            // Santa Claus ("Veterano Pesado"): Combo 6x3 de 3 golpes defensivos (Derechazo -> Patada Bota -> Remate Saco)
            const meleeCols = 6;
            const meleeRows = 3;
            const safeRow = Math.max(0, Math.min(meleeRows - 1, p.meleeComboStep || 0));
            const safeCol = Math.max(0, Math.min(meleeCols - 1, p.meleeAnimFrame || 0));
            const frameIndex = safeRow * meleeCols + safeCol;
            drawSheetFrame(ctx, activeMeleeSheet, 'santaclo_melee', frameIndex, meleeCols, meleeRows, drawX, drawY, charW, charH);

            if (isOneHandBluntWeapon(p.equippedWeapon)) {
              const wImg = s.weaponImages[p.equippedWeapon] || null;
              if (isWeaponSpriteDrawable(p.equippedWeapon, wImg)) {
                renderWeaponWithKinematics(
                  ctx,
                  wImg,
                  p.equippedWeapon,
                  fighterHandProfile,
                  {
                    fsm: p.fsm,
                    animFrame: s.worldTick,
                    velocityY: p.velocityY,
                    onGround: p.onGround,
                    isWalking: false,
                    isRunning: false,
                    isRolling: false,
                    isCrouching: p.fsm === PlayerFSMState.Crouch,
                    isUsingWeapon: true,
                    characterId: 'santaclo',
                    characterName: p.name,
                    attackProgress: Math.min(1, Math.max(0, p.meleeAnimFrame / 5)),
                  },
                  {
                    isAttacking: true,
                    hideReticle: true,
                  }
                );
              }
            }
          } else if (USE_LEGACY_SINGLE_UNARMED && unarmedAnimSpec.isUniqueUnarmed && s.ninjaUnarmedAttackSheet) {
            const safeFrame = Math.max(0, Math.min(unarmedAnimSpec.totalFrames - 1, p.meleeAnimFrame || 0));
            const targetDrawW = charW * unarmedAnimSpec.drawWidthRatio;
            const targetDrawX = -targetDrawW / 2;

            // Estela fantasma shinobi durante la patada voladora (Frame 1) y puño relámpago (Frame 2)
            if (safeFrame === 1 || safeFrame === 2) {
              ctx.save();
              ctx.translate(safeFrame === 2 ? -13 : -10, safeFrame === 1 ? -2 : 0);
              ctx.globalAlpha = safeFrame === 2 ? 0.3 : 0.24;
              drawSheetFrame(
                ctx,
                s.ninjaUnarmedAttackSheet,
                unarmedAnimSpec.metaKey,
                safeFrame,
                unarmedAnimSpec.cols,
                unarmedAnimSpec.rows,
                targetDrawX,
                drawY,
                targetDrawW,
                charH
              );
              ctx.restore();
            }

            if (safeFrame === 2) {
              ctx.save();
              drawSheetFrame(
                ctx,
                s.ninjaUnarmedAttackSheet,
                unarmedAnimSpec.metaKey,
                safeFrame,
                unarmedAnimSpec.cols,
                unarmedAnimSpec.rows,
                targetDrawX,
                drawY,
                targetDrawW,
                charH
              );
              ctx.restore();
            } else {
              drawSheetFrame(
                ctx,
                s.ninjaUnarmedAttackSheet,
                unarmedAnimSpec.metaKey,
                safeFrame,
                unarmedAnimSpec.cols,
                unarmedAnimSpec.rows,
                targetDrawX,
                drawY,
                targetDrawW,
                charH
              );
            }
          } else if (activeMeleeSheet) {
            const meleeCols = cfg?.meleeCols || 6;
            const meleeRows = cfg?.meleeRows || 3;
            const safeRow = Math.max(0, Math.min(meleeRows - 1, p.meleeComboStep));
            const safeCol = Math.max(0, Math.min(meleeCols - 1, p.meleeAnimFrame));
            const frameIndex = safeRow * meleeCols + safeCol;
            const targetDrawW = charId === 'bot' ? charW * (140 / 120) : charW * (300 / 210);
            const targetDrawX = charId === 'bot' ? -targetDrawW * 0.43 : -targetDrawW / 2;

            drawSheetFrame(ctx, activeMeleeSheet, `${charPrefix}melee`, frameIndex, meleeCols, meleeRows, targetDrawX, drawY, targetDrawW, charH);

            if (isOneHandBluntWeapon(p.equippedWeapon)) {
              const wImg = s.weaponImages[p.equippedWeapon] || null;
              if (isWeaponSpriteDrawable(p.equippedWeapon, wImg)) {
                renderWeaponWithKinematics(
                  ctx,
                  wImg,
                  p.equippedWeapon,
                  fighterHandProfile,
                  {
                    fsm: p.fsm,
                    animFrame: s.worldTick,
                    velocityY: p.velocityY,
                    onGround: p.onGround,
                    isWalking: false,
                    isRunning: false,
                    isRolling: false,
                    isCrouching: p.fsm === PlayerFSMState.Crouch,
                    isUsingWeapon: true,
                    characterId: charId,
                    characterName: p.name,
                    attackProgress: Math.min(1, Math.max(0, p.meleeAnimFrame / 5)),
                  },
                  {
                    isAttacking: true,
                    hideReticle: true,
                  }
                );
              }
            }
          }
        } else if (
          !p.onGround &&
          !isRolling &&
          cfg?.hasJumpSheet &&
          jumpSheet &&
          jumpSheet.complete &&
          jumpSheet.naturalWidth > 0
        ) {
          const isGymrat = isGymratFighter;
          const isSanta = isSantaFighter;

          const jumpCols = cfg.jumpCols || (isGymrat || isSanta ? 6 : 3);
          const jumpRows = cfg.jumpRows || (isGymrat || isSanta ? 1 : 2);
          const totalJumpFrames = cfg.jumpTotalFrames || 6;

          const jumpFrameW = jumpSheet.naturalWidth / jumpCols;
          const jumpFrameH = jumpSheet.naturalHeight / jumpRows;

          let jumpFrame = 0;
          if (isSanta) {
            // Lógica de Física (Santa Claus):
            // Frame 1 (idx 0): Reposo/Preparación (en el suelo)
            // Frames 2 y 3 (idx 1 y 2): Impulso (cuando presiona el botón de salto y comienza a subir)
            // Frame 4 (idx 3): Punto máximo (cuando la velocidad vertical llega a 0 en el ápice)
            // Frame 5 (idx 4): Caída (pausa en el aire mientras desciende hasta tocar el suelo)
            // Frame 6 (idx 5): Aterrizaje al colisionar con el suelo (reproducido al tocar suelo)
            if (p.velocityY < -260) {
              jumpFrame = 1; // Frame 2: Impulso inicial de despegue
            } else if (p.velocityY < -40) {
              jumpFrame = 2; // Frame 3: Impulso en ascenso
            } else if (p.velocityY < 150) {
              jumpFrame = 3; // Frame 4: Punto máximo / ápice (vy ≈ 0)
            } else {
              jumpFrame = 4; // Frame 5: Caída libre pausada en el aire hasta tocar el suelo
            }
          } else if (isGymrat) {
            // Lógica de Física (Gymrat):
            // Frame 1 (idx 0): Reposo (antes de saltar)
            // Frames 2 y 3 (idx 1 y 2): Impulso (cuando presionas el botón de salto y sube)
            // Frames 4 y 5 (idx 3 y 4): Caída (pausa en frame 4 mientras cae en el aire sin loop)
            if (p.velocityY < -260) {
              jumpFrame = 1; // Frame 2: Impulso inicial de despegue
            } else if (p.velocityY < -40) {
              jumpFrame = 2; // Frame 3: Impulso en ascenso
            } else if (p.velocityY < 160) {
              jumpFrame = 3; // Frame 4: Transición en el ápice / inicio de caída
            } else {
              jumpFrame = 4; // Frame 5: Caída libre pausada en el aire
            }
          } else {
            // Sincronización precisa con el arco de física vertical para Ninja y bots estándar (intacto):
            // Frame 0: Impulso inicial / despegue (vy < -350)
            // Frame 1: Ascenso veloz (vy entre -350 y -100)
            // Frame 2: Ápice / cúspide del salto (vy entre -100 y +120)
            // Frame 3: Comienzo del descenso (vy entre +120 y +320)
            // Frame 4: Caída libre en el aire (se mantiene aquí mientras siga cayendo en el aire)
            if (p.velocityY < -350) {
              jumpFrame = 0;
            } else if (p.velocityY < -100) {
              jumpFrame = 1;
            } else if (p.velocityY < 120) {
              jumpFrame = 2;
            } else if (p.velocityY < 320) {
              jumpFrame = 3;
            } else {
              jumpFrame = 4; // Pausa y se mantiene en el frame de caída si sigue en el aire
            }
          }

          const safeFrame = Math.min(totalJumpFrames - 1, Math.max(0, jumpFrame));
          drawSheetFrame(ctx, jumpSheet, `${charPrefix}jump`, safeFrame, jumpCols, jumpRows, drawX, drawY, charW, charH);
        } else if (
          isRolling &&
          cfg?.hasRollSheet &&
          rollSheet &&
          rollSheet.complete &&
          rollSheet.naturalWidth > 0
        ) {
          const rollCols = cfg.rollCols || 7;
          const rollRows = cfg.rollRows || 1;
          const totalRollFrames = cfg.rollTotalFrames || 7;

          // Progreso continuo de 0 a 1 durante la rodada (ejecuta los 7 frames una sola vez sin loop)
          const rollProgress = isP1
            ? s.p1Controller.rollProgress
            : isP2Human
            ? s.p2Controller.rollProgress
            : Math.min(1, Math.max(0, 1 - (p.rollTicks / (GameConstants.RollDurationTicks || 21))));

          const safeFrame = Math.min(totalRollFrames - 1, Math.max(0, Math.floor(rollProgress * totalRollFrames)));
          drawSheetFrame(ctx, rollSheet, `${charPrefix}roll`, safeFrame, rollCols, rollRows, drawX, drawY, charW, charH);
        } else if (
          charId === 'ninja' &&
          isBladeAttacking &&
          s.swordComboSheet &&
          s.swordComboSheet.complete &&
          s.swordComboSheet.naturalWidth > 0
        ) {
          const swordCols = 4;
          const swordRows = 4;
          const sw = s.swordComboSheet.naturalWidth / swordCols;
          const sh = s.swordComboSheet.naturalHeight / swordRows;
          let sFrame = 0;
          if (p.isChargingHeavy) {
            sFrame = 2; // Guardia alta cargando poder
          } else if (p.isSliding) {
            sFrame = 10; // Tajo rasante rozando el suelo
          } else if (p.fsm === PlayerFSMState.MeleeAttack) {
            if (p.comboStep === 0) sFrame = 4; // Tajo 1 horizontal con arco
            else if (p.comboStep === 1) sFrame = 5; // Tajo 2 cleave diagonal
            else sFrame = 12; // Tajo 3 estocada / remate devastador
          }
          const sCol = sFrame % swordCols;
          const sRow = Math.floor(sFrame / swordCols);
          const sx = sCol * sw;
          const sy = sRow * sh;

          const swordDrawW = charW * (320 / 210);
          const swordDrawH = charH;
          const swordDrawX = -swordDrawW / 2 + 10;
          const swordDrawY = drawY;

          ctx.drawImage(s.swordComboSheet, sx, sy, sw, sh, swordDrawX, swordDrawY, swordDrawW, swordDrawH);
        } else if (
          ((isGymratFighter && (p.gymratLandingTicks || 0) > 0) ||
           (isSantaFighter && (p.santaLandingTicks || 0) > 0)) &&
          p.onGround &&
          !isWalking &&
          !isRolling &&
          !isBladeAttacking &&
          jumpSheet &&
          jumpSheet.complete &&
          jumpSheet.naturalWidth > 0
        ) {
          // Frame 6 (índice 5): Aterrizaje al colisionar con el suelo
          const jumpCols = cfg?.jumpCols || 6;
          const jumpRows = cfg?.jumpRows || 1;
          const safeFrame = 5;
          drawSheetFrame(ctx, jumpSheet, `${charPrefix}jump`, safeFrame, jumpCols, jumpRows, drawX, drawY, charW, charH);
        } else if (
          (isGymratFighter || isSantaFighter) &&
          p.onGround &&
          p.fsm === PlayerFSMState.Crouch &&
          !isWalking &&
          !isRolling &&
          !isBladeAttacking &&
          jumpSheet &&
          jumpSheet.complete &&
          jumpSheet.naturalWidth > 0
        ) {
          // Frame 1 (índice 0): Reposo antes de saltar / agachado
          const jumpCols = cfg?.jumpCols || 6;
          const jumpRows = cfg?.jumpRows || 1;
          const safeFrame = 0;
          drawSheetFrame(ctx, jumpSheet, `${charPrefix}jump`, safeFrame, jumpCols, jumpRows, drawX, drawY, charW, charH);
        } else if (
          isWalking &&
          ((cfg?.hasRunSheet && Math.abs(p.velocityX) >= PLAYER_CONFIG.RUN_THRESHOLD && runSheet && runSheet.complete && runSheet.naturalWidth > 0) ||
           (cfg?.hasWalkSheet && sheet && sheet.complete && sheet.naturalWidth > 0))
        ) {
          const isRunning = Math.abs(p.velocityX) >= PLAYER_CONFIG.RUN_THRESHOLD && cfg?.hasRunSheet && runSheet && runSheet.complete && runSheet.naturalWidth > 0;
          const activeSheet = isRunning ? runSheet! : sheet!;
          const cols = isRunning ? (cfg.runCols || 6) : (cfg.cols || 6);
          const rows = isRunning ? (cfg.runRows || 1) : (cfg.rows || 1);
          const totalFrames = isRunning ? (cfg.runTotalFrames || 6) : (cfg.totalFrames || 6);
          const safeFrame = Math.max(0, Math.min(p.animFrame, totalFrames - 1));
          drawSheetFrame(ctx, activeSheet, isRunning ? `${charPrefix}run` : `${charPrefix}walk`, safeFrame, cols, rows, drawX, drawY, charW, charH);
        } else if (idleImg && idleImg.complete && idleImg.naturalWidth > 0) {
          // 2. Facción con su imagen oficial prevista (ej. assassin.png, Agent_2.png, etc.):
          // Se mantiene SIEMPRE la imagen correcta en todos los estados sin perderla ni deformarla.
          if (isRolling) {
            const rollTicksLeft = p.rollTicks > 0 ? p.rollTicks : 12;
            const rollProgress = Math.min(1, Math.max(0, 1 - (rollTicksLeft / (GameConstants.RollDurationTicks || 24))));
            ctx.rotate(rollProgress * Math.PI * 2);
            ctx.drawImage(idleImg, drawX, drawY, charW, charH);
          } else if (p.fsm === PlayerFSMState.Crouch) {
            ctx.translate(0, charH * 0.12);
            ctx.scale(1.05, 0.78);
            ctx.drawImage(idleImg, drawX, drawY, charW, charH);
          } else if (p.fsm === PlayerFSMState.KnockedDown) {
            ctx.translate(0, charH * 0.28);
            ctx.rotate(-Math.PI / 2);
            ctx.drawImage(idleImg, drawX, drawY, charW, charH);
          } else if (p.fsm === PlayerFSMState.GetUp) {
            // Animación suave de levantarse de -90° hasta 0° (de pie)
            const getUpTicksMax = 16;
            const remaining = Math.max(0, p.getUpTicks);
            const progress = Math.min(1, Math.max(0, 1 - (remaining / getUpTicksMax)));
            const angle = (-Math.PI / 2) * (1 - progress);
            const offsetY = (charH * 0.28) * (1 - progress);
            ctx.translate(0, offsetY);
            ctx.rotate(angle);
            ctx.drawImage(idleImg, drawX, drawY, charW, charH);
          } else if (isWalking) {
            // Ciclo de caminata dinámico y continuo con la imagen oficial prevista:
            // - Rebote de pasos (bobbing)
            // - Inclinación biomecánica hacia adelante/atrás (lean)
            // - Ligera compresión de impacto en cada paso
            const walkStep = (p.animFrame / 14) * Math.PI * 2;
            const walkBobY = -Math.abs(Math.sin(walkStep * 2)) * 3;
            const walkTilt = Math.sin(walkStep) * 0.07;
            const walkSquash = 1 + Math.sin(walkStep * 2) * 0.03;

            ctx.translate(0, walkBobY);
            ctx.rotate(walkTilt);
            ctx.scale(1 / walkSquash, walkSquash);
            ctx.drawImage(idleImg, drawX, drawY, charW, charH);
          } else if (!p.onGround) {
            // En el aire (salto / caída)
            if (p.velocityY < -60) {
              ctx.scale(0.95, 1.05);
            } else if (p.velocityY > 60) {
              ctx.rotate(0.05);
            }
            ctx.drawImage(idleImg, drawX, drawY, charW, charH);
          } else {
            // Posición estática (idle de pie): mantiene la imagen oficial exacta
            ctx.drawImage(idleImg, drawX, drawY, charW, charH);
          }
        } else if (sprite && sprite.complete && sprite.naturalWidth > 0) {
          ctx.drawImage(sprite, drawX, drawY, charW, charH);
        } else {
          ctx.fillStyle = isP1 ? '#0284c7' : '#e11d48';
          ctx.fillRect(drawX, drawY, charW, charH);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(drawX + 18, drawY + 10, 8, 8);
        }

        if (showLegacyWhiteFlash) {
          // Flash de impacto rápido para sprites legacy sin ctx.filter
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
          ctx.fillRect(
            Math.round(drawX + charW * 0.18),
            Math.round(drawY + charH * 0.1),
            Math.round(charW * 0.64),
            Math.round(charH * 0.8)
          );
          ctx.restore();
        }

        if (!isP1 && isDuplicateFaction) {
          // Distinción visual para bots de la misma facción: tinte de color suave y contorno con inst.color
          ctx.save();
          ctx.strokeStyle = nameTagColor;
          ctx.lineWidth = 2;
          ctx.strokeRect(drawX - 1, drawY - 1, charW + 2, charH + 2);

          ctx.globalCompositeOperation = 'source-atop';
          ctx.fillStyle = nameTagColor;
          ctx.globalAlpha = 0.22;
          ctx.fillRect(drawX, drawY, charW, charH);
          ctx.restore();
        }

        // Arma equipada en mano anclada al perfil único de cada protagonista (Ninja, Gymrat, Santa)
        // Si ya fue renderizado por Rigby2D o está ejecutando ataque/apuntado por capas, omitir este overlay
        const isLayeredNinjaAiming = isLayeredNinjaFirearm(charId, p.equippedWeapon) && Boolean(p.isAiming);
        if (!renderedByBotRigby && !isRigbyFighter && p.equippedWeapon !== WeaponType.Fists && !isBladeAttacking && !p.isMeleeComboAttacking && !p.isOneHandAttacking && !p.isTwoHandAttacking && !p.isPistolShooting && !p.isRifleShooting && !isLayeredNinjaAiming) {
          const wImg = s.weaponImages[p.equippedWeapon] || null;
          if (isWeaponSpriteDrawable(p.equippedWeapon, wImg)) {
            const isCrouching =
              p.fsm === PlayerFSMState.Crouch ||
              p.fsm === PlayerFSMState.CrouchSlide;
            const isRunningPose = Math.abs(p.velocityX) > 190 && p.onGround;
            const recoilProgress =
              p.visualRecoilMaxTicks && p.visualRecoilTicks
                ? Math.min(1, Math.max(0, p.visualRecoilTicks / p.visualRecoilMaxTicks))
                : 0;
            renderEquippedWeaponIdle(ctx, wImg, p.equippedWeapon, fighterHandProfile, {
              fsm: p.fsm,
              animFrame: p.animFrame,
              velocityY: p.velocityY,
              onGround: p.onGround,
              isWalking,
              isRunning: isRunningPose,
              isRolling: Boolean(isRolling),
              isCrouching,
              getUpTicks: p.getUpTicks,
              pickupAnimTicks: p.weaponPickupAnimTicks,
              isUsingWeapon: Boolean(p.isThrowing),
              isAiming: effectiveAim.isAimVisualActive,
              hasLockedAim: effectiveAim.hasLockedAim,
              aimAngle: effectiveAim.isAimVisualActive ? effectiveAim.aimAngle : (p.aimAngle || 0),
              weaponGuardTicks: p.weaponGuardTicks,
              equipState: p.equipState,
              characterId: charId,
              characterName: p.name,
              recoilProgress,
              bowChargeTicks: p.bowChargeTicks || 0,
            });
          }
        }

        // Destello blanco rápido aislado en scratch transparente (0 bloque blanco en Classic 2D y 0 contagio entre luchadores en WebGL2)
        if (p.hitFlashTicks > 0 && usingHitFlashScratch) {
          const flashScale = reduceImpactFlashes ? 0.4 : 1.0;
          ctx.save();
          ctx.globalCompositeOperation = 'source-atop';
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.92, p.hitFlashTicks * 0.25) * flashScale})`;
          ctx.fillRect(drawX - 18, drawY - 18, charW + 36, charH + 36);
          ctx.restore();
        }

        ctx.restore();
        if (usingHitFlashScratch && hitFlashScratchCanvasRef.current) {
          renderTargetCtx.drawImage(
            hitFlashScratchCanvasRef.current,
            Math.round(p.x - hitScratchOffsetX),
            Math.round(p.y - hitScratchOffsetY)
          );
        }
        ctx = worldCtx;

        // Lote 10 - Parte 5: Nametags sin solapamiento (desplazamiento vertical de 10px por solape a < 40px)
        let overlapOffset = 0;
        if (p.isAlive) {
          const aliveFighters = [s.p1, ...s.bots.map((b) => b.state)].filter((f) => f.isAlive);
          const pIndex = aliveFighters.findIndex((f) => f.id === p.id);
          if (pIndex > 0) {
            for (let i = 0; i < pIndex; i++) {
              if (Math.abs(aliveFighters[i].x - p.x) < 40) {
                overlapOffset += 10;
              }
            }
          }
        }
        const tagY = p.y - 46 - overlapOffset;

        // UI-01: Nombre del personaje sobre cabeza (barra de vida en tarjeta HUD retro)
        ctx.fillStyle = nameTagColor;
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(p.name, p.x, tagY);

        // Micro-medidor diegético discreto únicamente al tensar Arco (10–40f) o usar Láser (0–180f)
        if (p.isAlive && p.isChargingBow && (p.bowChargeTicks || 0) > 0) {
          const ratio = computeBowChargeMetrics(p.bowChargeTicks || 0).chargeRatio;
          const barW = 24;
          const barX = p.x - barW / 2;
          const barY = tagY - 12;
          ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
          ctx.fillRect(barX - 1, barY - 1, barW + 2, 5);
          ctx.fillStyle = ratio >= 0.99 ? '#facc15' : '#4ade80';
          ctx.fillRect(barX, barY, Math.max(2, barW * ratio), 3);
        } else if (
          p.isAlive &&
          p.equippedWeapon === WeaponType.Lazer &&
          ((p.laserHeatTicks || 0) > 0 || p.laserOverheated)
        ) {
          const heatRatio = Math.min(1, Math.max(0, (p.laserHeatTicks || 0) / 180));
          const barW = 24;
          const barX = p.x - barW / 2;
          const barY = tagY - 12;
          ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
          ctx.fillRect(barX - 1, barY - 1, barW + 2, 5);
          ctx.fillStyle = p.laserOverheated
            ? '#ef4444'
            : heatRatio > 0.75
            ? '#f97316'
            : '#22d3ee';
          ctx.fillRect(barX, barY, Math.max(2, barW * heatRatio), 3);
        }

        // FASE 2B: Telegrafiado táctico seco a 60 FPS (cero shadowBlur, cero ctx.filter)
        const botInstForUi = !isP1 && p.isBot ? s.bots.find((b) => b.id === playerId) : undefined;
        if (p.isAlive && botInstForUi) {
          const showAlertMark =
            (botInstForUi.ai.telegraphAlertTicks ?? 0) > 0 ||
            (p.rigbyActionAnim === 'heavy_hold' && (p.rigbyActionElapsed ?? 0) < 0.22);
          if (showAlertMark) {
            const alertX = Math.round(p.x);
            const alertY = Math.round(tagY - 22);
            ctx.fillStyle = '#09090b';
            ctx.fillRect(alertX - 2, alertY, 4, 9);
            ctx.fillRect(alertX - 2, alertY + 10, 4, 4);
            ctx.fillStyle = '#fde047';
            ctx.fillRect(alertX - 1, alertY + 1, 2, 7);
            ctx.fillRect(alertX - 1, alertY + 11, 2, 2);
          }
        }

        // Lote 10 - Parte 2: Overlay de depuración bajo ?debug=1 (sin ?debug=1 no dibuja nada)
        const isDebug = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1';
        if (isDebug && !isP1) {
          const inst = botInstForUi || s.bots.find((b) => b.id === playerId);
          if (inst) {
            ctx.save();
            ctx.font = 'bold 8px monospace';
            ctx.textAlign = 'center';
            const distStr = inst.lastInput?.distToTarget !== undefined ? `${inst.lastInput.distToTarget}px` : '-';
            const tgtStr = inst.currentTargetId !== undefined ? `T:${inst.currentTargetId}` : 'T:-';
            const pendStr = inst.ai.pendingState ? `→${inst.ai.pendingState}` : '';
            const actionStr = `${inst.lastInput?.melee ? ' [M]' : ''}${inst.lastInput?.fire ? ' [F]' : ''}`;
            const faceStr = p.facingRight ? 'R' : 'L';
            const line1 = `${inst.ai.currentState}${pendStr} (${faceStr})`;
            const line2 = `${tgtStr} d:${distStr}${actionStr}`;

            ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
            ctx.fillRect(p.x - 48, tagY - 26, 96, 20);
            ctx.strokeStyle = nameTagColor;
            ctx.lineWidth = 1;
            ctx.strokeRect(p.x - 48, tagY - 26, 96, 20);

            ctx.fillStyle = '#38bdf8';
            ctx.fillText(line1, p.x, tagY - 15);
            ctx.fillStyle = '#facc15';
            ctx.fillText(line2, p.x, tagY - 8);
            ctx.restore();
          }
        }

        if (showDebugOverlayRef.current || rigDebugUrlRef.current) {
          renderFighterDebugOverlay({
            ctx,
            fighter: p,
            charId,
            charW,
            charH,
            rigDebug: rigDebugUrlRef.current,
            slug: playerRigbySlug || botSlug || charId,
            livePose: fighterDynamicsRef.current.getPose(p.id),
            combatPose: combatFXStoreRef.current.getPose(p.id),
            expressionPose: expressionStoreRef.current.getPose(p.id),
            clothStore: clothStoreRef.current,
            deathPose: deathStoreRef.current.getPose(p.id),
            worldId: s.worldConfig?.id || worldId || 'classic',
            worldTick: s.worldTick,
          });
        }
      };

      // 9.5 SOMBRA BAJO LOS PIES (CONTACTO REAL ANCLADO A SUELAS + RECORTE DE PLATAFORMA, 0 ALLOCS)
      const shadowGeom = shadowScratchRef.current;
      const shadowParams = shadowParamsScratchRef.current;
      const renderGroundedShadow = (p: PlayerState, slug: string) => {
        if (!p.isAlive) return;
        const lp = fighterDynamicsRef.current.getPose(p.id);
        shadowParams.x = p.x;
        shadowParams.y = p.y;
        shadowParams.slug = slug;
        shadowParams.onGround = p.onGround;
        shadowParams.isAlive = p.isAlive;
        shadowParams.fsm = p.fsm;
        shadowParams.isRolling = p.fsm === PlayerFSMState.Roll;
        shadowParams.rootScaleX = lp ? lp.rootPose.scaleX : 1;
        shadowParams.platforms = s.platforms;
        shadowParams.precomputedGroundY = lp ? lp.trajectory.groundY : undefined;
        shadowParams.precomputedPlatMinX = lp ? lp.trajectory.groundPlatMinX : undefined;
        shadowParams.precomputedPlatMaxX = lp ? lp.trajectory.groundPlatMaxX : undefined;
        if (computeGroundedShadowInto(shadowParams, shadowGeom)) {
          drawGroundedShadow(ctx, shadowGeom);
        }
      };

      const p1ShadowSlug =
        toPlayerRigbySlug(playerFaction || BotFaction.Ninja) ||
        getBotSpriteSlug(s.p1.faction) ||
        'ninja';
      renderGroundedShadow(s.p1, p1ShadowSlug);
      for (const inst of s.bots) {
        const bShadowSlug =
          toPlayerRigbySlug(inst.faction) ||
          getBotSpriteSlug(inst.state.faction) ||
          'thug';
        renderGroundedShadow(inst.state, bShadowSlug);
      }

      // 9.8 SUBFASE 3C — TELA VERLET 2D CAPA TRASERA (worldCtx, solo tactical/ultra, NUNCA fighterCtx)
      const renderClothNow = gSet.graphicsQuality !== 'classic';
      if (renderClothNow) {
        renderClothSecondaryMotion(worldCtx, clothStoreRef.current, 'back');
      }

      try {
        renderFighter(s.p1, s.p1Sprite, '#38bdf8', 1, false);
        for (const inst of s.bots) {
          const isDuplicateFaction = gameMode !== 'local1v1' && s.bots.filter((b) => b.faction === inst.faction).length > 1;
          renderFighter(inst.state, inst.sprite || s.botSprite, inst.color, inst.id, isDuplicateFaction);
        }
      } finally {
        ctx = worldCtx;
      }

      // 10.7 SUBFASE 3C — TELA VERLET 2D CAPA DELANTERA (corbata opaca Agent sobre pecho en fighterCtx/worldCtx)
      if (renderClothNow) {
        renderClothSecondaryMotion(fighterCtx ?? worldCtx, clothStoreRef.current, 'front');
      }

      // 10.75 SUBFASE 3D — FX DE MUERTE ARTICULADA (gotas balísticas, polvo F4 y arma desprendida en worldCtx)
      renderArticulatedDeathWorldFX(
        worldCtx,
        deathStoreRef.current,
        s.weaponImages,
        Boolean(gSet.reduceImpactFlashes)
      );

      // 10.8. FOGONAZOS DEL CAÑÓN REALISTAS (1–2 frames cálidos, sin shadowBlur)
      renderMuzzleFlashes(ctx, s.muzzleFlashes);
      // 10.9. SUBFASE 3B — ESTELAS PIXEL-LOCKED, BACKBLAST Y CHISPAS DE CONTACTO (worldCtx, sin shadowBlur)
      renderCombatFXTrails(ctx, combatFXStoreRef.current, Boolean(gSet.reduceImpactFlashes));

      // 10.95. SUBFASE 4A — ANILLOS TÁCTICOS PIXEL-LOCKED DE PARRY/CLASH/HEADSHOT (sin shadowBlur, 0 allocs)
      {
        const rings = tacticalRingsRef.current;
        const reduceRings = Boolean(gSet.reduceImpactFlashes);
        for (let ri = 0; ri < rings.length; ri++) {
          const ring = rings[ri];
          if (!ring.active || ring.life <= 0) continue;
          const progress = 1 - ring.life / ring.maxLife;
          const radius = Math.round(4 + progress * ring.maxRadius);
          ctx.save();
          ctx.globalAlpha = (1 - progress) * (reduceRings ? 0.32 : 0.85);
          ctx.strokeStyle = ring.color;
          ctx.lineWidth = reduceRings ? 1.5 : 2;
          ctx.beginPath();
          ctx.arc(Math.round(ring.x), Math.round(ring.y), radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 11. PROYECTILES BALÍSTICOS REALISTAS Y ARROJADIZOS
      for (const pr of s.projectiles) {
        if (pr.isGrenade) {
          const gType = pr.grenadeType || GrenadeType.Frag;
          const gCfg = GRENADE_DATABASE[gType];
          const projSpriteKey: WeaponType | string = pr.weaponType ?? gCfg.iconUrl;
          const wImg = (pr.weaponType && s.weaponImages[pr.weaponType]) || s.grenadeImages[gType] || null;
          ctx.save();
          ctx.translate(pr.x, pr.y);

          // Si está pegado a una superficie (C4 / Mina), orientar adecuadamente
          if (pr.isStuck) {
            if (pr.stuckSurface === 'ceiling') {
              ctx.rotate(Math.PI);
            } else if (pr.stuckSurface === 'wall') {
              ctx.rotate(pr.rotation || Math.PI / 2);
            } else {
              ctx.rotate(0);
            }
          } else {
            ctx.rotate(pr.rotation || 0);
          }

          if (isWeaponSpriteDrawable(projSpriteKey, wImg)) {
            // Respaldo y contorno oscuro seco 1px (#09090b) para legibilidad sobre fondos Pixel-Art HD
            ctx.fillStyle = '#09090b';
            ctx.beginPath();
            ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
            ctx.fill();
            // Renderizado físico preciso con la imagen/modelo de la granada o arrojadizo equipado
            drawWeaponSprite(ctx, projSpriteKey, wImg, -11, -11, 22, 22);
            ctx.strokeStyle = '#09090b';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(0, 0, 8, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            // Contorno oscuro seco 1px (#09090b) + cuerpo de granada
            ctx.fillStyle = '#09090b';
            ctx.beginPath();
            ctx.arc(0, 0, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#475569';
            ctx.beginPath();
            ctx.arc(0, 0, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#09090b';
            ctx.fillRect(-3, -9, 6, 5);
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(-2, -8, 4, 3);
          }

          // Indicador luminoso de C4 y Minas cuando están adheridos (con respaldo 1px #09090b)
          if (pr.isStuck) {
            if (pr.weaponType === WeaponType.C4 && Math.floor(pr.lifeTicks / 10) % 2 === 0) {
              ctx.fillStyle = '#09090b';
              ctx.fillRect(-3.5, -6.5, 7, 7);
              ctx.fillStyle = '#ef4444';
              ctx.fillRect(-2.5, -5.5, 5, 5);
            } else if (pr.weaponType === WeaponType.Mine && Math.floor(pr.lifeTicks / 15) % 2 === 0) {
              ctx.fillStyle = '#09090b';
              ctx.fillRect(-3.5, -5.5, 7, 7);
              ctx.fillStyle = '#f59e0b';
              ctx.fillRect(-2.5, -4.5, 5, 5);
            }
          }

          ctx.restore();

          // Punto indicador parpadeante de alto contraste para granadas volando/rebotando antes de detonar
          if (!pr.isStuck && pr.weaponType !== WeaponType.Baseball) {
            const maxFuse = pr.maxLifeTicks || 85;
            const remainingTicks = Math.max(0, maxFuse - pr.lifeTicks);
            const isImminent = remainingTicks <= 36;
            const blinkPeriod = isImminent ? 4 : 9;
            if (Math.floor(pr.lifeTicks / blinkPeriod) % 2 === 0) {
              const dotX = Math.round(pr.x);
              const dotY = Math.round(pr.y - 11);
              ctx.fillStyle = '#09090b';
              ctx.fillRect(dotX - 3, dotY - 3, 6, 6);
              ctx.fillStyle = isImminent
                ? '#fef08a'
                : gType === GrenadeType.Molotov
                ? '#fb923c'
                : gType === GrenadeType.Smoke
                ? '#e2e8f0'
                : '#ef4444';
              ctx.fillRect(dotX - 2, dotY - 2, 4, 4);
              if (isImminent) {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(dotX - 1, dotY - 1, 2, 2);
              }
            }
          }
        } else {
          renderBallisticProjectile(ctx, pr);
        }
      }

      // 11.5. NUBES DE HUMO TÁCTICO
      for (const sc of s.smokeClouds) {
        const lifeRatio = Math.min(1, sc.remainingTicks / 60);
        ctx.save();
        ctx.fillStyle = `rgba(148, 163, 184, ${0.5 * lifeRatio})`;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, sc.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(203, 213, 225, ${0.35 * lifeRatio})`;
        ctx.beginPath();
        ctx.arc(sc.x - sc.radius * 0.25, sc.y - sc.radius * 0.15, sc.radius * 0.65, 0, Math.PI * 2);
        ctx.arc(sc.x + sc.radius * 0.28, sc.y + sc.radius * 0.1, sc.radius * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 11.8. CASQUILLOS CON FÍSICA Y REBOTE (Fase F7.1)
      renderShellCasings(ctx, s.shellCasings);

      // 12. PARTÍCULAS PIXEL-ART SECAS (Fase F7.3: bloques nítidos estilo Superfighters)
      for (const pt of s.particles) {
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
        const sz = Math.max(2, Math.round(pt.size * 1.6));
        ctx.fillRect(Math.round(pt.x - sz / 2), Math.round(pt.y - sz / 2), sz, sz);
        ctx.globalAlpha = 1;
      }

      // 13. TEXTOS FLOTANTES DESACTIVADOS (Estética limpia estilo Superfighters: sin letras de impacto en arena)
      if (s.floatingTexts.length > 0) {
        s.floatingTexts.length = 0;
      }

      // 13.8. Borde arquitectónico nítido de la arena (claridad visual al acercarse a una esquina en móvil)
      if (mobileActive) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 2;
        ctx.strokeRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
      }

      // 15. VISUALIZADOR DE HITBOXES (OPCIÓN MODO PRÁCTICA)
      if (showHitboxesRef.current) {
        ctx.save();
        // A) Plataformas (Amarillo brillante)
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
        ctx.lineWidth = 1.5;
        s.platforms.forEach((plat) => {
          ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
        });

        // B) Cajas de Colisión y Hurtboxes de Luchadores
        const allFightersToDraw = [s.p1, ...s.bots.map((b) => b.state)];
        allFightersToDraw.forEach((f) => {
          if (!f.isAlive) return;

          // Hurtbox del cuerpo (Azul cian)
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(f.x - 14, f.y - 28, 28, 56);

          // Caja de colisión física inferior (Verde)
          ctx.strokeStyle = 'rgba(34, 197, 94, 0.9)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(f.x - 10, f.y + 14, 20, 14);

          // Hitbox de ataque activo (Rojo translúcido)
          if (
            f.isMeleeComboAttacking ||
            f.isSwordAttacking ||
            f.isOneHandAttacking ||
            f.isTwoHandAttacking ||
            f.isSliding
          ) {
            const dir = f.facingRight ? 1 : -1;
            const reach = f.isSwordAttacking ? 74 : f.isOneHandAttacking ? 62 : 52;
            const atkX = dir > 0 ? f.x : f.x - reach;
            ctx.strokeStyle = 'rgba(239, 68, 68, 0.95)';
            ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
            ctx.lineWidth = 2;
            ctx.strokeRect(atkX, f.y - 18, reach, 36);
            ctx.fillRect(atkX, f.y - 18, reach, 36);
          }
        });

        // C) Proyectiles (Naranja)
        s.projectiles.forEach((pr) => {
          ctx.strokeStyle = 'rgba(249, 115, 22, 0.9)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, pr.isGrenade ? 8 : 4, 0, Math.PI * 2);
          ctx.stroke();
        });

        // D) Zona del Estante de Armas (Cian punteado)
        if (gameMode === 'practice') {
          ctx.strokeStyle = 'rgba(6, 182, 212, 0.9)';
          ctx.setLineDash([4, 4]);
          ctx.strokeRect(95, 430, 90, 75);
          ctx.setLineDash([]);
        }
        ctx.restore();
      }

      // 14.5. Restaurar transformación de cámara antes de efectos y anuncios en espacio de pantalla
      ctx.restore();

      // 13.5. DESTELLO DE CEGADORA Y TINTE SLO-MO (espacio de pantalla completo)
      if ((s.slowMoTicks || 0) > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(6, 182, 212, 0.08)';
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.restore();
      }
      if (s.flashbangFlash > 0.01) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.92, s.flashbangFlash)})`;
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.restore();
      }

      // 14. ANUNCIO CENTRAL (siempre centrado en el viewport real)
      if (s.announcement) {
        if (fighterCtx) {
          // Despejar siluetas dentro de la franja del anuncio para que ¡PELEA! siempre quede delante
          fighterCtx.save();
          fighterCtx.setTransform(1, 0, 0, 1, 0, 0);
          fighterCtx.clearRect(0, viewH / 2 - 33, viewW, 66);
          fighterCtx.restore();
        }
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.fillRect(0, viewH / 2 - 32, viewW, 64);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(0, viewH / 2 - 32, viewW, 64);
        ctx.fillStyle = '#facc15';
        ctx.font = '18px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(s.announcement, viewW / 2, viewH / 2 + 7);
        ctx.restore();
      }

      if (showDebugOverlayRef.current || rigDebugUrlRef.current) {
        renderDebugOverlayBanner(ctx, {
          rigDebug: rigDebugUrlRef.current,
          worldId: s.worldConfig?.id || worldId || 'classic',
          worldTick: s.worldTick,
        });
      }

      if (fighterCtx) {
        fighterCtx.restore();
      }

      if (frame.usingWebGL) {
        // Recolectar luces dinámicas de combate (máx. 8) y pintar emisivos en emissiveCtx (1/2 res)
        const dynLights: WorldPointLight[] = [];
        let explosionHeat = 0;

        if (emissiveCtx) {
          // 1) Fogonazos de cañón -> bloom cálido + luz puntual de impacto
          renderMuzzleFlashes(emissiveCtx, s.muzzleFlashes);
        }
        for (let i = 0; i < s.muzzleFlashes.length; i++) {
          const mf = s.muzzleFlashes[i];
          const lifeRatio = Math.max(0.25, mf.lifeTicks / Math.max(1, mf.maxLifeTicks));
          const isHeavyMuzzle =
            mf.weaponType === WeaponType.Shotgun ||
            mf.weaponType === WeaponType.SawedOff ||
            mf.weaponType === WeaponType.DarkShotgun ||
            mf.weaponType === WeaponType.Sniper ||
            mf.weaponType === WeaponType.Bazooka ||
            mf.weaponType === WeaponType.GLauncher;
          dynLights.push({
            x: mf.x,
            y: mf.y,
            radiusPx: isHeavyMuzzle ? 195 : 135,
            intensity: (isHeavyMuzzle ? 1.35 : 1.05) * lifeRatio,
            color: mf.weaponType === WeaponType.Lazer ? [0.22, 0.92, 1.0] : [1.0, 0.78, 0.36],
          });
          explosionHeat = Math.max(explosionHeat, (isHeavyMuzzle ? 0.38 : 0.22) * lifeRatio);
        }

        // 2) Zonas de fuego activo (Molotov / explosiones incendiarias)
        for (let i = 0; i < s.fireZones.length; i++) {
          const fz = s.fireZones[i];
          const flicker = 0.85 + 0.15 * Math.sin(s.worldTick * 0.45 + i * 2.1);
          dynLights.push({
            x: fz.x,
            y: fz.y - 6,
            radiusPx: fz.radius * 2.1,
            intensity: 0.92 * flicker,
            color: [1.0, 0.48, 0.12],
          });
          explosionHeat = Math.max(explosionHeat, 0.45 * flicker);
          if (emissiveCtx) {
            emissiveCtx.fillStyle = 'rgba(255, 130, 32, 0.85)';
            emissiveCtx.beginPath();
            emissiveCtx.arc(fz.x, fz.y, fz.radius * 0.85, 0, Math.PI * 2);
            emissiveCtx.fill();
          }
        }

        // 3) Proyectiles luminosos (Láser, Lanzallamas, Bazooka, Bengala, balas trazadoras)
        for (let i = 0; i < s.projectiles.length; i++) {
          const pr = s.projectiles[i];
          const isSpecialGlow =
            pr.weaponType === WeaponType.Lazer ||
            pr.weaponType === WeaponType.Flamethrower ||
            pr.weaponType === WeaponType.Bazooka ||
            pr.weaponType === WeaponType.FlareGun ||
            pr.weaponType === WeaponType.GLauncher;
          if (emissiveCtx) {
            if (!pr.isGrenade) {
              renderBallisticProjectile(emissiveCtx, pr);
            } else if (pr.grenadeType === GrenadeType.Molotov || pr.weaponType === WeaponType.Molotov) {
              emissiveCtx.fillStyle = '#fb923c';
              emissiveCtx.beginPath();
              emissiveCtx.arc(pr.x, pr.y, 7, 0, Math.PI * 2);
              emissiveCtx.fill();
            }
          }
          if (isSpecialGlow) {
            const isLaser = pr.weaponType === WeaponType.Lazer;
            const isFlare = pr.weaponType === WeaponType.FlareGun;
            dynLights.push({
              x: pr.x,
              y: pr.y,
              radiusPx: isLaser ? 135 : 150,
              intensity: isLaser ? 1.1 : 0.95,
              color: isLaser
                ? [0.22, 0.92, 1.0]
                : isFlare
                ? [1.0, 0.25, 0.4]
                : [1.0, 0.56, 0.16],
            });
            if (pr.weaponType === WeaponType.Flamethrower || pr.weaponType === WeaponType.Bazooka) {
              explosionHeat = Math.max(explosionHeat, 0.35);
            }
          }
        }

        // 4) Luchadores en llamas + barriles explosivos dañados (alerta incandescente)
        const allFighters = [s.p1, ...s.bots.map((b) => b.state)];
        for (let i = 0; i < allFighters.length; i++) {
          const f = allFighters[i];
          if (f.isAlive && (f.isOnFire || f.fireTicks > 0)) {
            dynLights.push({
              x: f.x,
              y: f.y - 8,
              radiusPx: 115,
              intensity: 0.85,
              color: [1.0, 0.46, 0.1],
            });
            if (emissiveCtx) {
              emissiveCtx.fillStyle = 'rgba(255, 118, 28, 0.72)';
              emissiveCtx.beginPath();
              emissiveCtx.arc(f.x, f.y - 4, 22, 0, Math.PI * 2);
              emissiveCtx.fill();
            }
          }
        }
        for (let i = 0; i < s.barrels.length; i++) {
          const b = s.barrels[i];
          if (b.health <= 0) continue;
          const isDamaged = b.health < b.maxHealth * 0.6;
          if (isDamaged && emissiveCtx) {
            const pulse = 0.55 + 0.45 * Math.sin(s.worldTick * 0.4 + i);
            emissiveCtx.fillStyle = `rgba(255, 72, 36, ${pulse})`;
            emissiveCtx.fillRect(b.x + 4, b.y + 4, b.w - 8, b.h - 8);
            dynLights.push({
              x: b.x + b.w / 2,
              y: b.y + b.h / 2,
              radiusPx: 90,
              intensity: 0.72 * pulse,
              color: [1.0, 0.28, 0.1],
            });
          }
        }

        // 5) Partículas calientes de explosión/chispas -> bloom y pulso cálido
        let hotParticleCount = 0;
        for (let i = 0; i < s.particles.length; i++) {
          const pt = s.particles[i];
          const isHot =
            pt.color === '#f97316' ||
            pt.color === '#fb923c' ||
            pt.color === '#facc15' ||
            pt.color === '#fde047' ||
            pt.color === '#ef4444' ||
            pt.color === '#22d3ee' ||
            pt.color === '#ffffff';
          if (!isHot) continue;
          hotParticleCount++;
          if (emissiveCtx) {
            emissiveCtx.fillStyle = pt.color;
            emissiveCtx.globalAlpha = Math.max(0, Math.min(1, pt.life / Math.max(1, pt.maxLife)));
            const sz = Math.max(3, Math.round(pt.size * 2.2));
            emissiveCtx.fillRect(Math.round(pt.x - sz / 2), Math.round(pt.y - sz / 2), sz, sz);
            emissiveCtx.globalAlpha = 1;
          }
        }
        if (hotParticleCount >= 6) {
          explosionHeat = Math.max(explosionHeat, Math.min(1, hotParticleCount / 22));
        }

        // 6) Visores, ópticas nocturnas y reactores emisivos sincronizados con cinemática viva (0 allocs por frame)
        const emSnaps = emissiveSnapshotsScratchRef.current;
        const totalEmFighters = 1 + s.bots.length;
        while (emSnaps.length < totalEmFighters) {
          emSnaps.push({
            id: 0,
            x: 0,
            y: 0,
            health: 0,
            facingRight: true,
            fsm: PlayerFSMState.Idle,
          });
        }
        emSnaps.length = totalEmFighters;
        const writeEmSnap = (slotIdx: number, st: PlayerState) => {
          const snap = emSnaps[slotIdx];
          const lp = fighterDynamicsRef.current.getPose(st.id);
          snap.id = st.id;
          snap.x = st.x;
          snap.y = st.y;
          snap.health = st.health;
          snap.facingRight = st.facingRight;
          snap.aimFacingRight = st.aimFacingRight;
          snap.isAiming = st.isAiming;
          snap.hasLockedAim = st.hasLockedAim;
          snap.fsm = st.fsm;
          snap.faction = st.faction;
          snap.liveHeadDx = lp ? lp.headWorldDelta.x : 0;
          snap.liveHeadDy = lp ? lp.headWorldDelta.y : 0;
          snap.liveTorsoDx = lp ? lp.torsoWorldDelta.x : 0;
          snap.liveTorsoDy = lp ? lp.torsoWorldDelta.y : 0;
        };
        writeEmSnap(0, s.p1);
        for (let bi = 0; bi < s.bots.length; bi++) {
          writeEmSnap(bi + 1, s.bots[bi].state);
        }
        renderFighterEmissives(
          emissiveCtx,
          emSnaps,
          s.worldTick / 60,
          dynLights,
          8
        );
        renderCombatFXEmissives(
          emissiveCtx,
          combatFXStoreRef.current,
          dynLights,
          Boolean(gSet.reduceImpactFlashes)
        );

        if (emissiveCtx) {
          emissiveCtx.restore();
        }

        const smokeList: WorldSmokeCircle[] = s.smokeClouds.map((sc) => ({
          x: sc.x,
          y: sc.y,
          radiusPx: sc.radius,
          alpha: Math.min(1, sc.remainingTicks / Math.max(1, sc.maxTicks)),
        }));

        const payload = buildCompositorFramePayload({
          worldId: worldCfg.id,
          quality: gSet.graphicsQuality,
          timeSec: s.worldTick / 60,
          camera: {
            camX: nextCam.camX,
            camY: nextCam.camY,
            zoom: nextCam.zoom,
            offsetX: camOffsetX,
            offsetY: camOffsetY,
            viewW,
            viewH,
          },
          lights: dynLights,
          platforms: s.platforms,
          smokeClouds: smokeList,
          impactInput: {
            hitStopTicks: s.hitStopTicks || 0,
            koSlowMoTicks: s.koSlowMoTicks || 0,
            screenShake: s.screenShake || 0,
            flashbangFlash: s.flashbangFlash || 0,
            explosionHeat,
            p1HpRatio: s.p1.maxHealth > 0 ? s.p1.health / s.p1.maxHealth : 1,
            reduceImpactFlashes: gSet.reduceImpactFlashes,
          },
        });

        surface.presentFrame(canvas, payload, glCanvasRef.current);
      } else {
        if (emissiveCtx) {
          emissiveCtx.restore();
        }
        surface.presentFrame(canvas, null, glCanvasRef.current);
      }
    };

    let lastTime = performance.now();
    let accumulator = 0;
    const FIXED_STEP_MS = 1000 / 60;
    const MAX_ACCUMULATOR = 100;

    const loop = (now: number) => {
      const frameTime = Math.min(now - lastTime, MAX_ACCUMULATOR);
      lastTime = now;

      if (!isPausedRef.current) {
        const isSlowMo = (stateRef.current?.slowMoTicks || 0) > 0;
        const isKoSlowMo = (stateRef.current?.koSlowMoTicks || 0) > 0;
        const stepMs = isSlowMo
          ? FIXED_STEP_MS * 1.9
          : isKoSlowMo
          ? FIXED_STEP_MS * 2.15
          : FIXED_STEP_MS;
        accumulator += frameTime;
        while (accumulator >= stepMs) {
          updateGame();
          accumulator -= stepMs;
        }
      } else {
        accumulator = 0;
      }

      renderGame();
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [maxRounds, restartRound]);

  return (
    <div
      className={`relative w-full h-full flex flex-col items-center select-none overflow-hidden bg-[#0d0f12] ${
        isMobile ? 'p-0 justify-between' : 'p-1.5 sm:p-2 justify-start'
      }`}
    >
      {isMobile ? (
        /* Header Único Ultra-Compacto para Móvil Horizontal: FighterBar + Acciones sin colisión */
        <div className="w-full bg-[#0d0f12] border-b-2 border-[#2f3640] px-1.5 py-0.5 flex items-center justify-between gap-1.5 shrink-0 z-20">
          <div className="flex-1 min-w-0">
            <FighterBar fighters={hudState.fighters} compactMobile />
          </div>

          <div className="shrink-0 flex items-center gap-1 font-pixel">
            <span className="px-1 text-[7px] text-[#fbbf24] font-bold whitespace-nowrap tabular-nums">
              {isCampaignMode && campaignWorld
                ? hudState.campaignStage === 'boss' || hudState.campaignStage === 'boss_alert'
                  ? `M${campaignWorld.worldNumber}${isCoopCampaign ? ' 2P' : ''} · JEFE FINAL`
                  : `M${campaignWorld.worldNumber}${isCoopCampaign ? ' 2P' : ''} · DUELO ${hudState.campaignCurrentDuel}/${hudState.campaignTotalDuels}`
                : hudState.maxRounds >= 999
                ? gameMode === 'practice'
                  ? 'PRÁC'
                  : `R${hudState.round}`
                : `R${hudState.round}/${hudState.maxRounds}`}
            </span>

            {gameMode === 'practice' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (stateRef.current) {
                      stateRef.current.keys = {};
                      stateRef.current.keysJustPressed = {};
                      stateRef.current.mouseFireJust = false;
                    }
                    setShowPracticeArsenal((prev) => !prev);
                    tutorialInputProgressRef.current.hasOpenedRack = true;
                    if (tutorialStepRef.current === 4) {
                      setTutorialStep(5);
                    }
                  }}
                  className="px-2 py-1 bg-[#f59e0b] active:translate-y-[2px] text-[#0d0f12] font-black text-[7px] border-2 border-[#e5e7eb] cursor-pointer whitespace-nowrap"
                >
                  ARMAS
                </button>
                <button
                  type="button"
                  onClick={() => setTutorialVisible((prev) => !prev)}
                  className="px-1.5 py-1 bg-[#161a20] active:translate-y-[2px] text-[#fbbf24] font-bold text-[7px] border-2 border-[#2f3640] cursor-pointer whitespace-nowrap"
                >
                  {tutorialVisible ? 'OCULTAR' : 'GUÍA'}
                </button>
              </>
            )}

            {!isFullscreen && (
              <button
                type="button"
                onClick={() => void enterFullscreenLandscape()}
                className="px-1.5 py-1 bg-[#161a20] active:translate-y-[2px] text-[#fbbf24] border-2 border-[#2f3640] text-[7px] font-pixel cursor-pointer whitespace-nowrap"
                title="Pantalla completa"
                aria-label="Pantalla completa"
              >
                ⛶
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsPaused(true)}
              className="px-2 py-1 bg-[#161a20] active:translate-y-[2px] text-[#e5e7eb] border-2 border-[#e5e7eb] text-[7px] font-pixel cursor-pointer whitespace-nowrap"
            >
              PAUSA
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* HUD Superior Escritorio: Mundo, Marcador central y botón Pausa */}
          <div className="w-full max-w-[1240px] shrink-0 bg-[#161a20] border-2 border-[#2f3640] border-b-0 px-3.5 py-1.5 sm:py-2 flex items-center justify-between text-[9px] font-pixel">
            <div className="flex items-center gap-2.5 text-[#d1d5db]">
              <span className="text-[#fbbf24] font-black uppercase tracking-wider">
                {isCampaignMode && campaignWorld
                  ? `MUNDO ${campaignWorld.worldNumber} · ${campaignWorld.name}`
                  : hudState.worldName}
              </span>
              <span className="text-[#2f3640]">|</span>
              <span className="text-[#e5e7eb] tabular-nums">
                {isCampaignMode && campaignWorld
                  ? hudState.campaignStage === 'boss' || hudState.campaignStage === 'boss_alert'
                    ? `MUNDO ${campaignWorld.worldNumber} · JEFE FINAL`
                    : `MUNDO ${campaignWorld.worldNumber} · DUELO ${hudState.campaignCurrentDuel}/${hudState.campaignTotalDuels}`
                  : gameMode === 'coop'
                  ? `OLEADA ${hudState.coopWave || 1}`
                  : hudState.maxRounds >= 999
                  ? `RONDA ${hudState.round} (INFINITO)`
                  : `RONDA ${hudState.round}/${hudState.maxRounds}`}
              </span>
            </div>

            {/* Centro de Pantalla: J1 vs COM / J2 / BOTS / Práctica / Modo Extremo */}
            <div className="flex items-center gap-3 font-pixel text-[9px]">
              {isCampaignMode && campaignWorld ? (
                <div className="flex items-center gap-2">
                  <span className="text-[#dc2626] font-black whitespace-nowrap">
                    {isCoopCampaign ? 'MODO EXTREMO 2P' : 'MODO EXTREMO'}
                  </span>
                  <span className="text-[#fbbf24]">{'★'.repeat(campaignWorld.intensity)}</span>
                  <span
                    className={`px-1.5 py-0.5 border text-[8px] font-black uppercase ${
                      hudState.campaignStage === 'boss' || hudState.campaignStage === 'boss_alert'
                        ? 'bg-[#dc2626] border-[#e5e7eb] text-white'
                        : 'bg-[#0d0f12] border-[#2f3640] text-[#d1d5db]'
                    }`}
                  >
                    {hudState.campaignStage === 'boss' || hudState.campaignStage === 'boss_alert'
                      ? `BOSS: ${campaignWorld.boss.name}`
                      : `JEFE: ${campaignWorld.boss.name}`}
                  </span>
                </div>
              ) : gameMode === 'practice' ? (
                <div className="flex items-center gap-2">
                  <span className="text-[#fbbf24] font-bold">J1</span>
                  <span className="text-[#6b7280] font-bold">VS</span>
                  <span className="text-[#e5e7eb]">
                    DUMMY ({practiceBotMode === 'adaptive' ? 'ADAPTATIVO' : practiceBotMode === 'quiet' ? 'QUIETO' : 'AGRESIVO'})
                  </span>
                  <button
                    type="button"
                    onClick={() => setTutorialVisible((prev) => !prev)}
                    className="ml-2 px-2.5 py-1 bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0d0f12] font-black text-[8px] border-2 border-[#e5e7eb] shadow-[2px_2px_0_#000] active:translate-y-[2px] transition-colors cursor-pointer"
                  >
                    {tutorialVisible ? 'OCULTAR GUÍA (H)' : 'VER GUÍA (H)'}
                  </button>
                </div>
              ) : gameMode === 'coop' ? (
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="text-[#fbbf24] font-bold">J1 + J2</span>
                  <span className="text-[#6b7280] font-bold px-1">VS</span>
                  <span className="text-[#e5e7eb] font-bold">
                    HORDA ({hudState.fighters.filter((f) => f.id >= 3 && f.isAlive).length}/{hudState.fighters.filter((f) => f.id >= 3).length})
                  </span>
                </div>
              ) : hudState.maxRounds >= 999 ? (
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="text-[#fbbf24] font-bold">J1 [{hudState.p1Score}]</span>
                  <span className="text-[#6b7280] font-bold px-1">VS</span>
                  <span className="text-[#e5e7eb] font-bold">
                    [{hudState.botScore}] {gameMode === 'local1v1' ? 'J2' : (hudState.fighters.length > 2 ? `BOTS (${hudState.fighters.length - 1})` : 'COM')}
                  </span>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[#fbbf24] font-bold">J1</span>
                    {Array.from({ length: Math.floor(hudState.maxRounds / 2) + 1 }).map((_, i) => (
                      <div
                        key={i}
                        className={`w-3.5 h-3.5 border-2 flex items-center justify-center ${
                          i < hudState.p1Score
                            ? 'bg-[#f59e0b] border-[#e5e7eb] text-[7px] font-bold text-[#0d0f12]'
                            : 'bg-[#090b0e] border-[#2f3640]'
                        }`}
                      >
                        {i < hudState.p1Score ? '■' : ''}
                      </div>
                    ))}
                  </div>

                  <span className="text-[#6b7280] font-bold px-1">VS</span>

                  <div className="flex items-center gap-1.5">
                    {Array.from({ length: Math.floor(hudState.maxRounds / 2) + 1 }).map((_, i) => (
                      <div
                        key={i}
                        className={`w-3.5 h-3.5 border-2 flex items-center justify-center ${
                          i < hudState.botScore
                            ? 'bg-[#f59e0b] border-[#e5e7eb] text-[7px] font-bold text-[#0d0f12]'
                            : 'bg-[#090b0e] border-[#2f3640]'
                        }`}
                      >
                        {i < hudState.botScore ? '■' : ''}
                      </div>
                    ))}
                    <span className="text-[#e5e7eb] font-bold">
                      {gameMode === 'local1v1' ? 'J2' : (hudState.fighters.length > 2 ? `BOTS (${hudState.fighters.length - 1})` : 'COM')}
                    </span>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsPaused(true)}
              className="px-3 py-1 bg-[#0d0f12] hover:bg-[#e5e7eb] hover:text-[#0d0f12] text-[#e5e7eb] border-2 border-[#e5e7eb] shadow-[3px_3px_0_#000] text-[9px] font-pixel transition-colors cursor-pointer active:translate-y-[2px]"
            >
              PAUSA (ESC)
            </button>
          </div>

          {/* Barra de Luchadores con Inventario de Ranuras */}
          <FighterBar fighters={hudState.fighters} />
        </>
      )}

      {/* Viewport del Canvas Retro */}
      <div
        className={
          isMobile
            ? 'flex-1 min-h-0 w-full flex items-stretch bg-[#0d0f12] overflow-hidden'
            : 'flex-1 min-h-0 w-full max-w-[1240px] flex items-center justify-center overflow-hidden'
        }
      >
        <div
          ref={mobileArenaSlotRef}
          data-testid={isMobile ? 'mobile-arena-safe-stage' : undefined}
          className={
            isMobile
              ? 'flex-1 min-w-0 h-full flex items-center justify-center bg-[#0d0f12] overflow-hidden'
              : 'w-full h-full flex items-center justify-center overflow-hidden [container-type:size]'
          }
        >
          <div
            ref={canvasViewportRef}
            style={isMobile ? { width: mobileArenaBox.w, height: mobileArenaBox.h } : undefined}
            className={
              isMobile
                ? 'relative w-full h-full bg-black shrink-0 overflow-hidden'
                : 'relative w-[min(100cqw,calc(100cqh*16/9))] h-[min(100cqh,calc(100cqw*9/16))] border-2 border-[#e5e7eb] bg-black shadow-[4px_4px_0_#000] overflow-hidden'
            }
          >
            <canvas
              ref={canvasRef}
              data-testid="arena-canvas"
              width={ARENA_WIDTH}
              height={ARENA_HEIGHT}
              onMouseDown={(e) => {
                sounds.resumeAudio();
                if (e.button === 0 && stateRef.current) {
                  stateRef.current.mouseFireJust = true;
                  stateRef.current.mouseFireHeld = true;
                }
              }}
              onMouseUp={(e) => {
                if (e.button === 0 && stateRef.current) {
                  stateRef.current.mouseFireHeld = false;
                }
              }}
              tabIndex={0}
              className="w-full h-full block focus:outline-none"
              style={{ imageRendering: 'pixelated' }}
            />
            <canvas
              ref={glCanvasRef}
              data-testid="arena-webgl-canvas"
              width={ARENA_WIDTH}
              height={ARENA_HEIGHT}
              className="pointer-events-none absolute inset-0 w-full h-full"
              style={{ imageRendering: 'pixelated', display: 'none' }}
            />

            {/* Rachas discretas de combate y Killfeed compacto */}
            <ArenaLiveOverlays
              killfeed={hudState.killfeed}
              playerStreak={hudState.playerStreak}
              playerRoundDamage={hudState.playerRoundDamage}
              visible={!isPaused && !hudState.isMatchOver && gameMode !== 'practice'}
            />

            {/* Banner Arcade: Transición entre Duelos (Modo Extremo) */}
            {isCampaignMode &&
              campaignWorld &&
              hudState.campaignStage === 'duel_intermission' &&
              !hudState.isMatchOver &&
              !isPaused && (
                <div className="pointer-events-none absolute inset-x-0 top-3 sm:top-6 z-30 flex justify-center px-3 font-pixel">
                  <div className="border-2 border-[#f59e0b] bg-[#161a20]/95 px-4 py-2 sm:px-6 sm:py-2.5 shadow-[4px_4px_0_#000] text-center max-w-md w-full">
                    <div className="text-[#fbbf24] font-black tracking-[0.16em] text-[9px] sm:text-[11px] uppercase">
                      DUELO {hudState.campaignCurrentDuel} / {hudState.campaignTotalDuels} · SIGUIENTE RIVAL
                    </div>
                    <div className="text-white font-black uppercase text-xs sm:text-sm mt-1 drop-shadow-[2px_2px_0_#000]">
                      {hudState.campaignNextRivalName}
                    </div>
                    <div className="text-[#86efac] text-[7px] sm:text-[8px] uppercase mt-0.5">
                      {isCoopCampaign
                        ? '+25% HP Y REANIMACIÓN DE ALIADO'
                        : '+25% HP RECUPERADO'}
                    </div>
                  </div>
                </div>
              )}

            {/* Banner Arcade: ¡ALERTA DE JEFE! (no bloquea el movimiento) */}
            {isCampaignMode &&
              campaignWorld &&
              hudState.campaignStage === 'boss_alert' &&
              !hudState.isMatchOver &&
              !isPaused && (
                <div className="pointer-events-none absolute inset-x-0 top-3 sm:top-6 z-30 flex justify-center px-3 font-pixel">
                  <div className="border-2 border-[#dc2626] bg-[#160a0d]/95 px-4 py-2 sm:px-6 sm:py-3 shadow-[4px_4px_0_#000] text-center max-w-md w-full">
                    <div className="flex items-center justify-center gap-2 text-[#dc2626] font-black tracking-[0.2em] text-[10px] sm:text-xs animate-pulse">
                      <span>⚠</span>
                      <span>¡ALERTA DE JEFE!</span>
                      <span>⚠</span>
                    </div>
                    <div className="text-[#fbbf24] font-black uppercase text-xs sm:text-sm mt-1 drop-shadow-[2px_2px_0_#000]">
                      {campaignWorld.boss.name}
                    </div>
                    <div className="text-[#d1d5db] text-[7px] sm:text-[8px] uppercase mt-0.5">
                      {campaignWorld.boss.title} ·{' '}
                      {isCoopCampaign
                        ? '+35% HP Y DOBLE SUMINISTRO LISTO'
                        : '+35% HP Y SUMINISTRO LISTO'}
                    </div>
                  </div>
                </div>
              )}

            {/* Barra de Vida Destacada del Jefe Final (badge rojo BOSS) */}
            {isCampaignMode &&
              hudState.campaignStage === 'boss' &&
              hudState.campaignBoss &&
              !hudState.isMatchOver &&
              !isPaused && (
                <div className="pointer-events-none absolute inset-x-0 top-1.5 sm:top-3 z-30 flex justify-center px-2 font-pixel">
                  <div
                    className={`border-2 border-[#dc2626] bg-[#120b0d]/92 shadow-[3px_3px_0_#000] w-full ${
                      isMobile ? 'max-w-[290px] px-2 py-1' : 'max-w-[440px] px-3 py-1.5'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="px-1.5 py-0.5 bg-[#dc2626] text-white text-[6px] sm:text-[7px] font-black shrink-0 border border-[#000]">
                          BOSS
                        </span>
                        <span
                          className={`font-black text-[#fbbf24] uppercase truncate ${
                            isMobile ? 'text-[7px]' : 'text-[9px]'
                          }`}
                        >
                          {hudState.campaignBoss.name}
                        </span>
                      </div>
                      <span
                        className={`text-[#fca5a5] tabular-nums shrink-0 ${
                          isMobile ? 'text-[6px]' : 'text-[8px]'
                        }`}
                      >
                        {hudState.campaignBoss.health}/{hudState.campaignBoss.maxHealth}
                      </span>
                    </div>
                    <div className="w-full h-2 sm:h-2.5 bg-[#090b0e] border border-[#7f1d1d] overflow-hidden">
                      <div
                        className="h-full bg-[#dc2626] transition-[width] duration-75"
                        style={{
                          width: `${Math.max(
                            0,
                            Math.min(
                              100,
                              (hudState.campaignBoss.health / hudState.campaignBoss.maxHealth) * 100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

            {/* Marcador Post-Ronda con MVP y métricas por luchador */}
            {hudState.roundSummary && !hudState.isMatchOver && !isPaused && (
              <MatchScoreboard
                mode="round"
                summary={hudState.roundSummary}
                p1Score={hudState.p1Score}
                botScore={hudState.botScore}
                fullscreenOverlay={isMobile}
                onNextRound={handleAdvanceNextRound}
              />
            )}

            {/* Cuadro Tutorial de Pasos Estilo Superfighters */}
            {gameMode === 'practice' && tutorialVisible && (
              <div className={`absolute left-1/2 -translate-x-1/2 z-20 pointer-events-auto ${isMobile ? 'top-1.5 w-[90%] max-w-[400px]' : 'top-4 w-[92%] max-w-[540px]'}`}>
                <div className={`bg-[#161a20]/95 border-2 border-[#e5e7eb] shadow-[4px_4px_0_#000] flex flex-col items-center text-center max-h-[80dvh] overflow-y-auto ${isMobile ? 'p-2' : 'p-3.5'}`}>
                  <div className="flex items-center justify-between w-full border-b-2 border-[#2f3640] pb-1.5 mb-1.5">
                    <span className="text-[7px] sm:text-[8px] text-[#9ca3af] font-pixel tabular-nums">
                      PASO {tutorialStep + 1}/{PRACTICE_TUTORIAL_STEPS.length}
                    </span>
                    <span className="text-[#fbbf24] font-pixel text-[8px] sm:text-[10px] tracking-widest font-black uppercase truncate px-2">
                      {PRACTICE_TUTORIAL_STEPS[tutorialStep]?.title || 'ENTRENAMIENTO'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTutorialVisible(false)}
                      className="text-[#9ca3af] hover:text-[#e5e7eb] bg-[#0d0f12] text-[8px] font-pixel px-1.5 py-0.5 border-2 border-[#2f3640] hover:border-[#e5e7eb] active:translate-y-[2px] transition-colors cursor-pointer shrink-0"
                      title="Ocultar guía (H)"
                    >
                      ✕
                    </button>
                  </div>

                  <p className={`text-[#e5e7eb] font-pixel leading-relaxed max-w-md ${isMobile ? 'text-[8px] my-1' : 'text-[10px] my-1.5'}`}>
                    {PRACTICE_TUTORIAL_STEPS[tutorialStep]?.description}
                  </p>

                  <div className={`w-full bg-[#0d0f12] border-2 border-[#2f3640] font-pixel text-[#fbbf24] flex items-center justify-center ${isMobile ? 'p-1 my-1 text-[7px]' : 'p-2 my-1.5 text-[9px]'}`}>
                    <span>META: {PRACTICE_TUTORIAL_STEPS[tutorialStep]?.goalText}</span>
                  </div>

                  <div className="flex items-center justify-between w-full mt-1.5 pt-2 border-t-2 border-[#2f3640] text-[8px] font-pixel">
                    <button
                      type="button"
                      onClick={() => setTutorialStep((prev) => Math.max(0, prev - 1))}
                      disabled={tutorialStep === 0}
                      className="px-2.5 py-1 bg-[#0d0f12] hover:bg-[#2f3640] disabled:opacity-30 disabled:pointer-events-none text-[#e5e7eb] border-2 border-[#2f3640] active:translate-y-[2px] transition-colors cursor-pointer"
                    >
                      ◀ ANTERIOR
                    </button>

                    <div className="flex items-center gap-1">
                      {PRACTICE_TUTORIAL_STEPS.map((_, idx) => (
                        <span
                          key={idx}
                          onClick={() => setTutorialStep(idx)}
                          className={`inline-block w-2.5 h-2.5 cursor-pointer border-2 ${
                            idx === tutorialStep
                              ? 'bg-[#f59e0b] border-[#e5e7eb]'
                              : idx < tutorialStep
                              ? 'bg-[#e5e7eb] border-[#e5e7eb]'
                              : 'bg-[#090b0e] border-[#2f3640]'
                          }`}
                          title={`Paso ${idx + 1}`}
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setTutorialStep((prev) => Math.min(PRACTICE_TUTORIAL_STEPS.length - 1, prev + 1))}
                      disabled={tutorialStep === PRACTICE_TUTORIAL_STEPS.length - 1}
                      className="px-2.5 py-1 bg-[#f59e0b] hover:bg-[#fbbf24] disabled:opacity-30 disabled:pointer-events-none text-[#0d0f12] font-black border-2 border-[#e5e7eb] active:translate-y-[2px] transition-colors cursor-pointer"
                    >
                      SIGUIENTE ▶
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Botón flotante para mostrar guía si fue ocultada */}
            {gameMode === 'practice' && !tutorialVisible && !isMobile && (
              <button
                type="button"
                onClick={() => setTutorialVisible(true)}
                className="absolute top-3 right-4 z-20 px-3 py-1.5 bg-[#161a20] hover:bg-[#2f3640] text-[#fbbf24] border-2 border-[#e5e7eb] text-[8px] font-pixel shadow-[3px_3px_0_#000] active:translate-y-[2px] transition-colors cursor-pointer"
              >
                MOSTRAR GUÍA (H)
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Controles táctiles Twin-Thumb Minimal (transparentes, monocromos, sobre pantalla completa) */}
      {isMobile &&
        !isPaused &&
        !showHudEditor &&
        !showPracticeArsenal &&
        !hudState.isMatchOver &&
        !hudState.campaignOutcome &&
        !hudState.roundSummary && (
          <MobilePSPControls
            onVirtualKey={handleVirtualKey}
            onDirectAim={handleMobileDirectAim}
            onCycleWeapon={handleMobileCycleWeapon}
            joystickSensitivity={gameSettings.joystickSensitivity}
            aimStickSensitivity={gameSettings.aimStickSensitivity}
            customHud={gameSettings.mobileHud.mode === 'custom' ? gameSettings.mobileHud : undefined}
          />
        )}

        {/* Modal de Arsenal (Armería de Práctica) */}
        {showPracticeArsenal && (
          <div className="fixed inset-0 z-50 bg-black/88 flex items-center justify-center p-2 sm:p-4">
            <div className="w-full max-w-6xl h-[92dvh] max-h-[92dvh] my-auto flex flex-col overflow-hidden border-2 border-[#f59e0b] shadow-[4px_4px_0_#000] bg-[#0d0f12]">
              <ArsenalView
                onBackToMenu={() => {
                  setShowPracticeArsenal(false);
                  if (stateRef.current) {
                    stateRef.current.keys = {};
                    stateRef.current.keysJustPressed = {};
                  }
                }}
                isPracticePicker={true}
                onEquipWeapon={handleEquipPracticeWeapon}
              />
            </div>
          </div>
        )}

        {/* Modal de Pausa Estilo Superfighters */}
        {isPaused && !hudState.isMatchOver && !showSettingsModal && !showHudEditor && (
          <div className="fixed inset-0 bg-black/88 flex flex-col items-center justify-center p-2 sm:p-4 z-50 font-pixel">
            <div
              className={`border-2 border-[#e5e7eb] bg-[#161a20] flex flex-col items-center w-full max-h-[92dvh] overflow-y-auto shadow-[4px_4px_0_#000] ${
                isMobile ? 'p-3 gap-2 max-w-md' : 'p-5 gap-2.5 max-w-sm'
              }`}
            >
              <h2 className="text-xs sm:text-sm font-black tracking-widest text-[#fbbf24] text-center uppercase border-b-2 border-[#2f3640] pb-2 w-full shrink-0">
                PARTIDA EN PAUSA
              </h2>

              <button
                type="button"
                onClick={() => {
                  if (stateRef.current) {
                    stateRef.current.keysJustPressed = {};
                  }
                  setIsPaused(false);
                }}
                className="w-full px-4 py-2.5 bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0d0f12] font-black font-pixel text-[10px] border-2 border-[#e5e7eb] shadow-[3px_3px_0_#000] active:translate-y-[2px] transition-colors cursor-pointer text-center"
              >
                CONTINUAR (ESC)
              </button>

              {gameMode !== 'practice' && (
                <button
                  type="button"
                  onClick={() => {
                    setIsPaused(false);
                    restartRound(isCampaignMode);
                  }}
                  className="w-full px-4 py-2.5 bg-[#0d0f12] hover:bg-[#e5e7eb] hover:text-[#0d0f12] text-[#e5e7eb] font-pixel text-[9px] border-2 border-[#2f3640] hover:border-[#e5e7eb] shadow-[3px_3px_0_#000] active:translate-y-[2px] transition-colors cursor-pointer text-center"
                >
                  {isCampaignMode ? 'REINTENTAR ETAPA' : 'REINICIAR RONDA'}
                </button>
              )}

              {/* Opciones exclusivas de MODO PRÁCTICA */}
              {gameMode === 'practice' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const modes: Array<'adaptive' | 'quiet' | 'aggressive'> = ['adaptive', 'quiet', 'aggressive'];
                      const nextIdx = (modes.indexOf(practiceBotMode) + 1) % modes.length;
                      setPracticeBotMode(modes[nextIdx]);
                    }}
                    className="w-full px-3 py-2 bg-[#0d0f12] hover:border-[#e5e7eb] text-[#d1d5db] font-pixel text-[8px] sm:text-[9px] border-2 border-[#2f3640] active:translate-y-[2px] transition-colors cursor-pointer flex items-center justify-between"
                  >
                    <span>BOT DUMMY</span>
                    <span className="text-[#fbbf24] font-bold uppercase">
                      {practiceBotMode === 'adaptive' ? 'ADAPTATIVO' : practiceBotMode === 'quiet' ? 'QUIETO' : 'AGRESIVO'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowHitboxes((prev) => !prev)}
                    className="w-full px-3 py-2 bg-[#0d0f12] hover:border-[#e5e7eb] text-[#d1d5db] font-pixel text-[8px] sm:text-[9px] border-2 border-[#2f3640] active:translate-y-[2px] transition-colors cursor-pointer flex items-center justify-between"
                  >
                    <span>HITBOXES</span>
                    <span className={showHitboxes ? 'text-[#fbbf24] font-bold' : 'text-[#6b7280]'}>
                      {showHitboxes ? 'ACTIVO' : 'APAGADO'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleResetDummy();
                      setIsPaused(false);
                    }}
                    className="w-full px-3 py-2 bg-[#0d0f12] hover:border-[#e5e7eb] text-[#e5e7eb] font-pixel text-[8px] sm:text-[9px] border-2 border-[#2f3640] active:translate-y-[2px] transition-colors cursor-pointer text-center"
                  >
                    RESTABLECER DUMMY
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTutorialStep(0);
                      setTutorialVisible(true);
                      tutorialInputProgressRef.current = {
                        moveTicks: 0,
                        hasJumped: false,
                        hasRolled: false,
                        hasMeleeHit: false,
                        hasOpenedRack: false,
                        hasShot: false,
                        hasGrenaded: false,
                      };
                      setIsPaused(false);
                    }}
                    className="w-full px-3 py-2 bg-[#0d0f12] hover:border-[#e5e7eb] text-[#e5e7eb] font-pixel text-[8px] sm:text-[9px] border-2 border-[#2f3640] active:translate-y-[2px] transition-colors cursor-pointer text-center"
                  >
                    REINICIAR TUTORIAL
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsPaused(false);
                      setShowPracticeArsenal(true);
                    }}
                    className="w-full px-3 py-2 bg-[#0d0f12] hover:bg-[#f59e0b] hover:text-[#0d0f12] text-[#fbbf24] font-pixel text-[8px] sm:text-[9px] border-2 border-[#f59e0b] shadow-[3px_3px_0_#000] active:translate-y-[2px] transition-colors cursor-pointer text-center"
                  >
                    ARMERÍA DE PRÁCTICA
                  </button>
                </>
              )}

              {gameMode === 'vsBot' && (
                <button
                  type="button"
                  onClick={() => {
                    const nextVal = !botPracticeMode;
                    setBotPracticeMode(nextVal);
                    if (stateRef.current) {
                      stateRef.current.botQuiet = nextVal;
                    }
                  }}
                  className="w-full px-3 py-2 bg-[#0d0f12] hover:border-[#e5e7eb] text-[#d1d5db] font-pixel text-[8px] sm:text-[9px] border-2 border-[#2f3640] active:translate-y-[2px] transition-colors cursor-pointer flex items-center justify-between"
                >
                  <span>MODO IA</span>
                  <span className={botPracticeMode ? 'text-[#fbbf24] font-bold' : 'text-[#9ca3af]'}>
                    {botPracticeMode ? 'BOT QUIETO' : 'IA ACTIVA'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowSettingsModal(true)}
                data-testid="open-settings-button"
                className="w-full px-4 py-2 bg-[#0d0f12] hover:border-[#e5e7eb] text-[#e5e7eb] font-pixel text-[9px] border-2 border-[#2f3640] shadow-[3px_3px_0_#000] active:translate-y-[2px] transition-colors cursor-pointer text-center"
              >
                AJUSTES
              </button>

              <button
                type="button"
                onClick={() => setShowControlsModal(true)}
                className="w-full px-4 py-2 bg-[#0d0f12] hover:border-[#e5e7eb] text-[#fbbf24] font-pixel text-[9px] border-2 border-[#2f3640] shadow-[3px_3px_0_#000] active:translate-y-[2px] transition-colors cursor-pointer text-center"
              >
                VER CONTROLES
              </button>

              <button
                type="button"
                onClick={() => setShowExitConfirm(true)}
                className="w-full px-4 py-2.5 bg-[#0d0f12] hover:bg-[#dc2626] hover:text-white text-[#dc2626] font-pixel text-[9px] border-2 border-[#dc2626] shadow-[3px_3px_0_#000] active:translate-y-[2px] transition-colors cursor-pointer text-center mt-1"
              >
                SALIR AL MENÚ
              </button>
            </div>
          </div>
        )}

        {/* Modal de Ajustes (Sensibilidad de Mira, Cámara y HUD Móvil) */}
        {isPaused && showSettingsModal && !showHudEditor && (
          <SettingsModal
            settings={gameSettings}
            isMobile={isMobile}
            onChange={(next) => setGameSettings(next)}
            onOpenMobileHudEditor={() => {
              setShowSettingsModal(false);
              setShowHudEditor(true);
            }}
            onClose={() => setShowSettingsModal(false)}
          />
        )}

        {/* Editor Visual Arrastrable en Vivo del HUD Móvil */}
        {isMobile && isPaused && showHudEditor && (
          <MobileHudEditor
            initialLayout={gameSettings.mobileHud}
            initialJoystickSensitivity={gameSettings.joystickSensitivity}
            initialAimStickSensitivity={gameSettings.aimStickSensitivity}
            onSave={(nextLayout, nextSens) => {
              setGameSettings((prev) => ({
                ...prev,
                mobileHud: nextLayout,
                ...(nextSens
                  ? {
                      joystickSensitivity: nextSens.joystickSensitivity,
                      aimStickSensitivity: nextSens.aimStickSensitivity,
                    }
                  : {}),
              }));
              setShowHudEditor(false);
              setShowSettingsModal(true);
            }}
            onResetSafe={() => {
              const defSettings = createDefaultGameSettings();
              setGameSettings((prev) => ({
                ...prev,
                mobileHud: defSettings.mobileHud,
                joystickSensitivity: defSettings.joystickSensitivity,
                aimStickSensitivity: defSettings.aimStickSensitivity,
              }));
            }}
            onCancel={() => {
              setShowHudEditor(false);
              setShowSettingsModal(true);
            }}
          />
        )}

        {/* Modal de Confirmación de Salida (Rojo peligro #dc2626) */}
        {showExitConfirm && (
          <div className="fixed inset-0 bg-black/90 flex flex-col items-center justify-center p-3 z-50 font-pixel">
            <div className="border-2 border-[#dc2626] bg-[#161a20] p-4 sm:p-5 flex flex-col items-center gap-3 max-w-sm w-full max-h-[90dvh] overflow-y-auto text-center shadow-[4px_4px_0_#000]">
              <span className="text-[#dc2626] text-xs font-black uppercase tracking-wider border-b-2 border-[#2f3640] pb-2 w-full">
                ¿ABANDONAR PARTIDA?
              </span>
              <p className="text-[#d1d5db] text-[9px] leading-relaxed">
                El progreso de la partida actual se perderá.
              </p>
              <div className="flex gap-2.5 w-full mt-1">
                <button
                  type="button"
                  onClick={onExitToMenu}
                  className="flex-1 px-4 py-2.5 bg-[#dc2626] hover:bg-[#b91c1c] text-white font-pixel text-[9px] border-2 border-[#e5e7eb] shadow-[3px_3px_0_#000] active:translate-y-[2px] transition-colors cursor-pointer"
                >
                  SÍ, SALIR
                </button>
                <button
                  type="button"
                  onClick={() => setShowExitConfirm(false)}
                  className="flex-1 px-4 py-2.5 bg-[#0d0f12] hover:bg-[#2f3640] text-[#e5e7eb] font-pixel text-[9px] border-2 border-[#2f3640] shadow-[3px_3px_0_#000] active:translate-y-[2px] transition-colors cursor-pointer"
                >
                  CANCELAR
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal de Guía de Controles Unificado */}
        {showControlsModal && (
          <div className="fixed inset-0 bg-black/90 flex flex-col items-center justify-center p-3 z-50 font-pixel">
            <div className="border-2 border-[#e5e7eb] bg-[#161a20] p-4 sm:p-5 flex flex-col items-center gap-3 max-w-md w-full max-h-[90dvh] overflow-y-auto shadow-[4px_4px_0_#000]">
              <h3 className="text-[11px] sm:text-xs font-black text-[#fbbf24] uppercase tracking-widest border-b-2 border-[#2f3640] pb-2 w-full text-center">
                GUÍA DE CONTROLES
              </h3>

              <div className="w-full space-y-2 text-[8px] sm:text-[9px] text-[#d1d5db]">
                <div className="p-2.5 border-2 border-[#2f3640] bg-[#0d0f12]">
                  <div className="text-[#fbbf24] font-bold mb-1 uppercase">{CONTROLS_TEXT.MOBILE_TITLE}</div>
                  <div className="leading-relaxed">• {CONTROLS_TEXT.MOBILE_MOVE}</div>
                  <div className="leading-relaxed mt-0.5">• {CONTROLS_TEXT.MOBILE_AIM_FIRE}</div>
                  <div className="text-[#9ca3af] leading-relaxed mt-0.5">• {CONTROLS_TEXT.MOBILE_ACTIONS}</div>
                </div>

                <div className="p-2.5 border-2 border-[#2f3640] bg-[#0d0f12]">
                  <div className="text-[#fbbf24] font-bold mb-1 uppercase">1 JUGADOR (PC / VS BOT)</div>
                  <div>{CONTROLS_TEXT.SOLO_MOVE} · E (Recoger) · 1-4 (Ranuras)</div>
                  <div className="text-[#9ca3af] mt-0.5">{CONTROLS_TEXT.SOLO_ACTIONS} · Mantener M = Apuntar</div>
                </div>

                <div className="p-2.5 border-2 border-[#2f3640] bg-[#0d0f12]">
                  <div className="text-[#fbbf24] font-bold mb-1 uppercase">DUELO 1v1 (2 JUGADORES)</div>
                  <div><span className="text-[#e5e7eb] font-bold">J1:</span> {CONTROLS_TEXT.P1_1V1_FULL}</div>
                  <div className="mt-1"><span className="text-[#e5e7eb] font-bold">J2:</span> {CONTROLS_TEXT.P2_1V1_FULL}</div>
                </div>

                <div className="text-[8px] text-[#fbbf24] bg-[#090b0e] p-2 border-2 border-[#2f3640]">
                  {CONTROLS_TEXT.ROLL_HINT}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowControlsModal(false)}
                className="w-full px-4 py-2.5 bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0d0f12] font-black font-pixel text-[9px] border-2 border-[#e5e7eb] shadow-[3px_3px_0_#000] active:translate-y-[2px] transition-colors cursor-pointer"
              >
                VOLVER (ESC)
              </button>
            </div>
          </div>
        )}

        {/* Modal de Fin de Partida (Campaña / Marcador Acumulado / Revancha) */}
        {hudState.isMatchOver && (
          isCampaignMode && campaignWorld ? (
            <div className="fixed inset-0 bg-black/90 flex flex-col items-center justify-center p-3 sm:p-6 z-50 font-pixel">
              <div
                className={`border-2 bg-[#161a20] p-4 sm:p-6 flex flex-col items-center gap-3 max-w-md w-full max-h-[92dvh] overflow-y-auto shadow-[4px_4px_0_#000] text-center ${
                  hudState.campaignOutcome === 'defeat'
                    ? 'border-[#dc2626]'
                    : hudState.campaignOutcome === 'campaign_complete'
                    ? 'border-[#fbbf24]'
                    : 'border-[#22c55e]'
                }`}
              >
                <div className="flex items-center gap-2 text-[8px] uppercase tracking-widest">
                  <span
                    className={`px-2 py-0.5 font-black border border-[#000] ${
                      hudState.campaignOutcome === 'defeat'
                        ? 'bg-[#dc2626] text-white'
                        : hudState.campaignOutcome === 'campaign_complete'
                        ? 'bg-[#fbbf24] text-[#0d0f12]'
                        : 'bg-[#22c55e] text-[#0d0f12]'
                    }`}
                  >
                    MUNDO {campaignWorld.worldNumber}/{CAMPAIGN_WORLDS.length}
                    {isCoopCampaign ? ' · 2P' : ''}
                  </span>
                  <span className="text-[#9ca3af]">{campaignWorld.name}</span>
                </div>

                <h2
                  className={`text-sm sm:text-lg font-black tracking-wider uppercase leading-snug ${
                    hudState.campaignOutcome === 'defeat'
                      ? 'text-[#dc2626]'
                      : 'text-[#fbbf24]'
                  }`}
                >
                  {hudState.campaignOutcome === 'campaign_complete'
                    ? isCoopCampaign
                      ? '★ ¡MODO EXTREMO 2P COMPLETADO! ★'
                      : '★ ¡MODO EXTREMO COMPLETADO! ★'
                    : hudState.campaignOutcome === 'world_cleared'
                    ? `¡MUNDO ${campaignWorld.worldNumber} SUPERADO!`
                    : isCoopCampaign
                    ? '¡AMBOS JUGADORES HAN CAÍDO EN MODO EXTREMO!'
                    : '¡DERROTA EN MODO EXTREMO!'}
                </h2>

                {hudState.campaignOutcome === 'defeat' ? (
                  <p className="text-[8px] sm:text-[9px] text-[#d1d5db] leading-relaxed">
                    {isCoopCampaign
                      ? 'Reintentad juntos la escalera cooperativa para llegar y derrotar a '
                      : 'Reintenta la escalera 1v1 para llegar y derrotar a '}
                    <span className="text-[#fca5a5] font-bold">{campaignWorld.boss.name}</span>.
                  </p>
                ) : (
                  <div className="w-full border-2 border-[#2f3640] bg-[#0d0f12] p-2.5 flex flex-col gap-1.5 text-[8px] sm:text-[9px]">
                    <div className="flex items-center justify-between">
                      <span className="text-[#9ca3af]">JEFE DERROTADO</span>
                      <span className="text-[#fca5a5] font-bold">{campaignWorld.boss.name}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#9ca3af]">PUNTUACIÓN</span>
                      <span className="text-[#fbbf24] font-black tabular-nums">
                        {hudState.campaignFinalScore} PTS
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#9ca3af]">PROGRESO EXTREMO</span>
                      <span className="text-[#86efac] font-bold tabular-nums">
                        {Math.max(hudState.campaignCompletedCount, campaignWorld.worldNumber)}/{CAMPAIGN_WORLDS.length} MUNDOS
                      </span>
                    </div>
                    {hudState.campaignOutcome === 'world_cleared' &&
                      campaignWorld.index + 1 < CAMPAIGN_WORLDS.length && (
                        <div className="mt-1 pt-1.5 border-t border-[#2f3640] text-[7px] sm:text-[8px] text-[#fbbf24] uppercase">
                          DESBLOQUEADO: MUNDO {campaignWorld.worldNumber + 1} ·{' '}
                          {CAMPAIGN_WORLDS[campaignWorld.index + 1].name}
                        </div>
                      )}
                    {hudState.campaignOutcome === 'campaign_complete' && (
                      <div className="mt-1 pt-1.5 border-t border-[#2f3640] text-[7px] sm:text-[8px] text-[#fbbf24] uppercase">
                        HAS SUPERADO LOS 7 MUNDOS Y DERROTADO AL TITÁN BLINDADO.
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-col gap-2 w-full mt-1">
                  {hudState.campaignOutcome === 'world_cleared' &&
                    campaignWorld.index + 1 < CAMPAIGN_WORLDS.length &&
                    onCampaignNextWorld && (
                      <button
                        type="button"
                        onClick={() => onCampaignNextWorld(campaignWorld.index + 1)}
                        className="w-full px-4 py-3 bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0d0f12] font-black font-pixel text-[10px] border-2 border-[#e5e7eb] shadow-[3px_3px_0_#000] active:translate-y-[2px] transition-colors cursor-pointer"
                      >
                        SIGUIENTE MUNDO →
                      </button>
                    )}

                  {hudState.campaignOutcome === 'defeat' ? (
                    <button
                      type="button"
                      onClick={() => restartRound(true)}
                      className="w-full px-4 py-3 bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0d0f12] font-black font-pixel text-[10px] border-2 border-[#e5e7eb] shadow-[3px_3px_0_#000] active:translate-y-[2px] transition-colors cursor-pointer"
                    >
                      REINTENTAR ETAPA (R)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => restartRound(true)}
                      className="w-full px-4 py-2.5 bg-[#0d0f12] hover:bg-[#2f3640] text-[#fbbf24] font-bold font-pixel text-[9px] border-2 border-[#2f3640] shadow-[3px_3px_0_#000] active:translate-y-[2px] transition-colors cursor-pointer"
                    >
                      REJUGAR MUNDO {campaignWorld.worldNumber}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onExitToMenu}
                    className="w-full px-4 py-2.5 bg-[#0d0f12] hover:bg-[#e5e7eb] hover:text-[#0d0f12] text-[#e5e7eb] font-pixel text-[9px] border-2 border-[#e5e7eb] shadow-[3px_3px_0_#000] active:translate-y-[2px] transition-colors cursor-pointer"
                  >
                    MAPA EXTREMO
                  </button>
                </div>
              </div>
            </div>
          ) : hudState.matchSummary ? (
            <MatchScoreboard
              mode="match"
              summary={hudState.matchSummary}
              p1Score={hudState.p1Score}
              botScore={hudState.botScore}
              matchHeadline={hudState.matchWinner}
              onRematch={() => restartRound(true)}
              onExitToMenu={onExitToMenu}
            />
          ) : (
            <div className="fixed inset-0 bg-black/90 flex flex-col items-center justify-center p-3 sm:p-6 gap-4 z-50 font-pixel">
              <div className="border-2 border-[#e5e7eb] bg-[#161a20] p-4 sm:p-6 flex flex-col items-center gap-3 sm:gap-4 max-w-md w-full max-h-[90dvh] overflow-y-auto shadow-[4px_4px_0_#000]">
                <h2 className="text-xl sm:text-2xl font-black tracking-wider text-[#fbbf24] text-center leading-relaxed">
                  {hudState.matchWinner}
                </h2>
                <p className="text-[#e5e7eb] text-xs text-center font-pixel tabular-nums">
                  MARCADOR FINAL: {hudState.p1Score} - {hudState.botScore}
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5 mt-2 w-full">
                  <button
                    type="button"
                    onClick={() => restartRound(true)}
                    className="flex-1 px-4 py-2.5 bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0d0f12] font-black font-pixel text-[10px] border-2 border-[#e5e7eb] shadow-[3px_3px_0_#000] transition-colors cursor-pointer active:translate-y-[2px]"
                  >
                    REVANCHA (R)
                  </button>
                  <button
                    type="button"
                    onClick={onExitToMenu}
                    className="flex-1 px-4 py-2.5 bg-[#0d0f12] hover:bg-[#e5e7eb] hover:text-[#0d0f12] text-[#e5e7eb] font-pixel text-[10px] border-2 border-[#e5e7eb] shadow-[3px_3px_0_#000] transition-colors cursor-pointer active:translate-y-[2px]"
                  >
                    MENÚ
                  </button>
                </div>
              </div>
            </div>
          )
        )}
    </div>
  );
};
