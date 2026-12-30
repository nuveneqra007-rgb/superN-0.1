// =============================================================
// BotFSM.ts — Máquina de estados y razonamiento táctico de la IA
// Soporta los 15 arquetipos canónicos con personalidad diferenciada,
// escalado por dificultad, línea de visión, navegación vertical
// y conservación inteligente de munición.
// =============================================================

import { BotAIType, BotFaction } from './BotData';
import {
  ActiveWorldHazardsInput,
  BotTacticalProfile,
  ExplosiveBarrelOpportunity,
  HazardStaticLike,
  SelectedBotWeaponPickup,
  SmokeCloudLike,
  SquadFlankBias,
  WorldWeaponPickupLike,
  computeBotAim,
  computeBotCombatTuning,
  computeSquadFlankBias,
  evaluateHazardThreat,
  findExplosiveBarrelOpportunity,
  findPlatformStepToward,
  getBotTacticalProfile,
  getBotWeaponMastery,
  getWeaponEffectiveRange,
  hasGroundAhead,
  hasLineOfSight,
  isCqcFirearm,
  isTelegraphedSightlineWeapon,
  selectBestWorldWeaponForBot,
  stepSmoothedAimAngle,
} from './BotTactics';
import { GameConstants } from './GameConstants';
import { PhysicsRect } from './PhysicsStep';
import { PlayerFSMState, PlayerState } from './PlayerState';
import { WeaponDatabase, WeaponType } from './WeaponData';

export enum BotAIState {
  Idle = 'Idle',
  Chase = 'Chase',
  Strafe = 'Strafe',
  Attack = 'Attack',
  Dodge = 'Dodge',
  Flee = 'Flee',
  Pickup = 'Pickup',
  Cover = 'Cover',
}

export interface BotFSMData {
  currentState: BotAIState;
  stateTicks: number;
  aiType: BotAIType;
  faction?: BotFaction;
  profile: BotTacticalProfile;
  difficulty: string;
  dodgeCooldown: number;
  strafeDirX: number;
  strafeTicks: number;
  jumpCooldown: number;
  pickupTicks: number;
  pickupCooldown: number;

  // Parámetros adaptativos por jerarquía (1..15) y dificultad global
  tier: number;
  skillRating: number;
  reactionTicks: number;
  aimError: number;
  maxAimTurnPerTick: number;
  recoilPerShot: number;
  maxRecoilBloom: number;
  dodgeChance: number;
  comboPauseTicks: number;
  currentComboPause: number;
  leadFactor: number;
  burstCooldownScale: number;
  engageDist: number;
  aimAcquireTicks: number;

  // Estado táctico de ráfagas, puntería suavizada, cercanía y LOS
  pendingState: BotAIState | null;
  pendingTimer: number;
  movementPattern: 'advance' | 'circle' | 'wait';
  movementPatternTicks: number;
  burstShotsFired: number;
  burstCooldownTicks: number;
  aimSettleTicks: number;
  smoothedAimAngle: number;
  aimBurstBloom: number;
  inEngageZone: boolean;
  hasLineOfSight: boolean;
  lastTargetFacingRight?: boolean;
  turnConfirmTicks: number;
  coverTicks: number;
  grenadeCooldown: number;

  // Detección de bloqueo, separación y desempate CQC
  stuckTicks?: number;
  lastStuckX?: number;
  lastStuckY?: number;
  stepBackTicks?: number;
  cqcStallTicks?: number;
  dodgeDirX?: number;

  // FASE 2B / 3: Conciencia de hazards, barriles explosivos, flanqueo y telegrafiado táctico
  hazardThreatActive?: boolean;
  hazardAvoidDirX?: -1 | 1 | 0;
  barrelTarget?: ExplosiveBarrelOpportunity | null;
  squadFlankBias?: SquadFlankBias | null;
  telegraphAlertTicks?: number;

  // Identidad de combate: saqueo inteligente y ritmo CQC por arquetipo
  selectedPickup?: SelectedBotWeaponPickup | null;
  cqcPostAttackDisengage?: boolean;
}

export function createBotFSMData(
  aiType: BotAIType,
  difficulty?: string,
  faction?: BotFaction
): BotFSMData {
  const diff = (difficulty || 'normal').toLowerCase();
  const profile = getBotTacticalProfile(faction);
  const tuning = computeBotCombatTuning(faction, diff);

  return {
    currentState: BotAIState.Idle,
    stateTicks: 0,
    aiType,
    faction,
    profile,
    difficulty: diff,
    dodgeCooldown: 0,
    strafeDirX: Math.random() < 0.5 ? 1 : -1,
    strafeTicks: 0,
    jumpCooldown: 0,
    pickupTicks: 0,
    pickupCooldown: 0,
    tier: tuning.tier,
    skillRating: tuning.skillRating,
    reactionTicks: tuning.reactionTicks,
    aimError: tuning.aimError,
    maxAimTurnPerTick: tuning.maxAimTurnPerTick,
    recoilPerShot: tuning.recoilPerShot,
    maxRecoilBloom: tuning.maxRecoilBloom,
    dodgeChance: tuning.dodgeChance,
    comboPauseTicks: tuning.comboPauseTicks,
    currentComboPause: 0,
    leadFactor: tuning.leadFactor,
    burstCooldownScale: tuning.burstCooldownScale,
    engageDist: tuning.engageDist,
    aimAcquireTicks: tuning.aimAcquireTicks,
    pendingState: null,
    pendingTimer: 0,
    movementPattern: 'advance',
    movementPatternTicks: Math.floor(35 + Math.random() * 35),
    burstShotsFired: 0,
    burstCooldownTicks: 0,
    aimSettleTicks: tuning.aimAcquireTicks,
    smoothedAimAngle: 0,
    aimBurstBloom: 0,
    inEngageZone: false,
    hasLineOfSight: true,
    lastTargetFacingRight: undefined,
    turnConfirmTicks: 0,
    coverTicks: 0,
    grenadeCooldown: 90,
    stuckTicks: 0,
    lastStuckX: undefined,
    lastStuckY: undefined,
    stepBackTicks: 0,
    cqcStallTicks: 0,
    dodgeDirX: 1,
    hazardThreatActive: false,
    hazardAvoidDirX: 0,
    barrelTarget: null,
    squadFlankBias: null,
    telegraphAlertTicks: 0,
    selectedPickup: null,
    cqcPostAttackDisengage: false,
  };
}

export interface BotInput {
  moveX: number;
  jump: boolean;
  crouch: boolean;
  melee: boolean;
  fire: boolean;
  aimFacingRight: boolean;
  aimAngle: number;
  smoothedAimAngle?: number;
  isAiming?: boolean;
  block?: boolean;
  preferSlide?: boolean;
  throwGrenade: boolean;
}

export interface BotEvaluateOptions {
  platforms?: PhysicsRect[];
  nearestWeaponType?: WeaponType | null;
  worldWeapons?: ReadonlyArray<WorldWeaponPickupLike>;
  hazards?: ReadonlyArray<HazardStaticLike>;
  activeHazards?: ActiveWorldHazardsInput;
  allyBots?: ReadonlyArray<Pick<PlayerState, 'id' | 'x' | 'y' | 'isAlive'>>;
}

export const BotAI = {
  evaluate(
    bot: PlayerState,
    ai: BotFSMData,
    target: PlayerState | null,
    projectileIncoming: boolean,
    nearestWeaponDist: number,
    options?: BotEvaluateOptions
  ): BotAIState {
    ai.stateTicks++;
    if (ai.dodgeCooldown > 0) ai.dodgeCooldown--;
    if (ai.pickupCooldown > 0) ai.pickupCooldown--;
    if (ai.currentComboPause > 0) ai.currentComboPause--;
    if (ai.burstCooldownTicks > 0) {
      ai.burstCooldownTicks--;
      if (ai.burstCooldownTicks === 0 && isTelegraphedSightlineWeapon(bot.equippedWeapon)) {
        ai.aimSettleTicks = Math.max(ai.aimSettleTicks, Math.min(ai.aimAcquireTicks, 12));
      }
    }
    if (ai.aimSettleTicks > 0) ai.aimSettleTicks--;
    if (ai.turnConfirmTicks > 0) ai.turnConfirmTicks--;
    if (ai.coverTicks > 0) ai.coverTicks--;
    if (ai.grenadeCooldown > 0) ai.grenadeCooldown--;
    if ((ai.telegraphAlertTicks ?? 0) > 0) ai.telegraphAlertTicks!--;
    if (ai.aimBurstBloom > 0) {
      ai.aimBurstBloom = Math.max(0, ai.aimBurstBloom - 0.008);
    }

    // Actualizar patrón dinámico de movimiento / patrulla activa (sin congelarse en 'wait')
    ai.movementPatternTicks--;
    if (ai.movementPatternTicks <= 0) {
      const roll = Math.random();
      if (roll < 0.68) {
        ai.movementPattern = 'advance';
        ai.movementPatternTicks = 28 + Math.floor(Math.random() * 36);
      } else {
        ai.movementPattern = 'circle';
        ai.strafeDirX = Math.random() < 0.5 ? 1 : -1;
        ai.movementPatternTicks = 20 + Math.floor(Math.random() * 26);
      }
    }

    // 0. Conciencia de peligros ambientales (barril dañado < 50% HP o prensa hidráulica descendiendo)
    const hazardThreat = evaluateHazardThreat(bot, options?.hazards, options?.activeHazards);
    ai.hazardThreatActive = hazardThreat.isThreatened;
    ai.hazardAvoidDirX = hazardThreat.avoidDirX;
    if (hazardThreat.isThreatened) {
      ai.barrelTarget = null;
      ai.squadFlankBias = null;
      ai.pendingState = null;
      ai.pendingTimer = 0;
      if (hazardThreat.shouldDodge && ai.dodgeCooldown <= 0) {
        ai.dodgeCooldown = 34;
        ai.dodgeDirX =
          hazardThreat.avoidDirX !== 0 ? hazardThreat.avoidDirX : bot.facingRight ? -1 : 1;
        ai.currentState = BotAIState.Dodge;
        return BotAIState.Dodge;
      }
      ai.currentState = BotAIState.Flee;
      return BotAIState.Flee;
    }

    if (!target || !target.isAlive) {
      ai.currentState = BotAIState.Idle;
      ai.hasLineOfSight = false;
      ai.inEngageZone = false;
      ai.cqcStallTicks = 0;
      ai.barrelTarget = null;
      ai.squadFlankBias = null;
      return BotAIState.Idle;
    }

    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const dist = Math.hypot(dx, dy);
    const targetIsRight = dx >= 0;

    // Retardo humano realista al cambiar de lado respecto al objetivo
    if (ai.lastTargetFacingRight !== undefined && ai.lastTargetFacingRight !== targetIsRight && Math.abs(dx) > 10) {
      ai.turnConfirmTicks = ai.difficulty === 'easy' ? 10 : ai.difficulty === 'hard' || ai.difficulty === 'expert' ? 4 : 7;
      ai.aimSettleTicks = Math.max(ai.aimSettleTicks, ai.turnConfirmTicks + 4);
    }
    if (Math.abs(dx) > 4) {
      ai.lastTargetFacingRight = targetIsRight;
    }

    // Línea de visión contra plataformas sólidas
    const platforms = options?.platforms;
    ai.hasLineOfSight = platforms && platforms.length > 0
      ? hasLineOfSight(bot.x, bot.y - 6, target.x, target.y - 6, platforms)
      : true;

    const faction = ai.faction ?? bot.faction ?? BotFaction.Thug;
    const wpnMastery = getBotWeaponMastery(faction, bot.equippedWeapon);
    const effectiveAimAcquireTicks = Math.max(
      4,
      Math.round(ai.aimAcquireTicks * wpnMastery.aimAcquireMult)
    );

    const wpnData = WeaponDatabase[bot.equippedWeapon];
    const hasUsableFirearm =
      !ai.profile.forbidsFirearms &&
      bot.equippedWeapon !== WeaponType.Fists &&
      wpnData?.category === 'Firearm' &&
      bot.ammo > 0 &&
      ai.profile.firearmAffinity > 0;
    const wpnRange = getWeaponEffectiveRange(bot.equippedWeapon);

    // Saqueo inteligente por maestría de armas cuando se pasan pickups del mundo
    ai.selectedPickup =
      options?.worldWeapons && options.worldWeapons.length > 0
        ? selectBestWorldWeaponForBot(
            faction,
            bot.equippedWeapon,
            bot.ammo,
            bot.x,
            bot.y,
            options.worldWeapons
          )
        : null;

    // Rango efectivo de combate: a distancia larga el bot patrulla o avanza SIN disparar
    const effectiveEngageDist = Math.min(ai.engageDist, wpnRange.maxFireDist + 20);
    const insideEngageRange = dist <= effectiveEngageDist;
    if (insideEngageRange && !ai.inEngageZone) {
      ai.inEngageZone = true;
      ai.aimSettleTicks = Math.max(ai.aimSettleTicks, effectiveAimAcquireTicks);
    } else if (!insideEngageRange && dist > effectiveEngageDist + 35) {
      ai.inEngageZone = false;
    }

    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);
    const inCqcRange = dist < 85 && absDy < 45;
    const hasCleanCqcFirearm =
      hasUsableFirearm &&
      ai.hasLineOfSight &&
      isCqcFirearm(bot.equippedWeapon) &&
      wpnRange.minSafeDist <= 25;

    // Oportunidad táctica de barril explosivo cerca del objetivo (<= 78px con LOS libre)
    const barrelSources = options?.activeHazards?.barrels ?? options?.hazards;
    const barrelOpportunity =
      hasUsableFirearm && barrelSources && barrelSources.length > 0
        ? findExplosiveBarrelOpportunity(bot, target, barrelSources, platforms ?? [])
        : null;
    ai.barrelTarget = barrelOpportunity;

    // Flanqueo y anti-apilamiento en Horda / Campaña 2P
    const squadFlank = computeSquadFlankBias(bot, options?.allyBots, target);
    ai.squadFlankBias = squadFlank;

    // Contador anti-estancamiento frente a frente (< 72 px al mismo nivel)
    if (dist < 72 && absDy < 48) {
      const isActivelyResolvingCqc =
        (ai.currentState === BotAIState.Attack && (ai.stepBackTicks ?? 0) <= 0 && ai.currentComboPause <= 0) ||
        ai.currentState === BotAIState.Dodge;
      ai.cqcStallTicks = isActivelyResolvingCqc ? 0 : (ai.cqcStallTicks ?? 0) + 1;
    } else {
      ai.cqcStallTicks = 0;
    }

    let desiredState = BotAIState.Chase;
    const meleeStyle = ai.profile.meleeStyle;

    // 1. Defensa reactiva / Dodge roll si viene proyectil real hacia el bot
    if (projectileIncoming && ai.dodgeCooldown <= 0 && ai.profile.dodgeMultiplier > 0.25) {
      if (Math.random() < ai.dodgeChance) {
        ai.dodgeCooldown = Math.max(24, 48 - (ai.reactionTicks <= 12 ? 14 : 0));
        ai.dodgeDirX = dx >= 0 ? -1 : 1;
        ai.currentState = BotAIState.Dodge;
        ai.pendingState = null;
        ai.pendingTimer = 0;
        return BotAIState.Dodge;
      } else {
        ai.dodgeCooldown = 18;
      }
    }

    // 1B. Desempate forzado si dos luchadores llevan > 18 ticks trabados en distancia melee (< 72 px)
    if ((ai.cqcStallTicks ?? 0) > 18) {
      ai.cqcStallTicks = 0;
      ai.stepBackTicks = 0;
      ai.currentComboPause = 0;
      ai.pendingState = null;
      ai.pendingTimer = 0;
      if (
        meleeStyle !== 'relentless_swarm' &&
        meleeStyle !== 'juggernaut_smash' &&
        meleeStyle !== 'colossus_smash' &&
        ai.dodgeCooldown <= 0 &&
        (ai.profile.meleeAffinity <= 0.4 || Math.random() < 0.35)
      ) {
        // Tiradores ruedan para abrir espacio; brawlers/asesinos ruedan cruzando al rival para flanquear
        ai.dodgeDirX = ai.profile.meleeAffinity <= 0.4 ? (dx >= 0 ? -1 : 1) : (dx >= 0 ? 1 : -1);
        ai.dodgeCooldown = 44;
        ai.currentState = BotAIState.Dodge;
        return BotAIState.Dodge;
      }
      ai.currentState = BotAIState.Attack;
      return BotAIState.Attack;
    }

    // 1C. Flanqueo anti-apilamiento en CQC: bot secundario rueda cruzando al rival para hacer pinza
    if (
      squadFlank.isSecondary &&
      squadFlank.shouldCrossTarget &&
      inCqcRange &&
      ai.dodgeCooldown <= 0 &&
      bot.onGround
    ) {
      ai.dodgeDirX = squadFlank.flankDirX !== 0 ? squadFlank.flankDirX : dx >= 0 ? 1 : -1;
      ai.dodgeCooldown = 50;
      ai.currentState = BotAIState.Dodge;
      ai.pendingState = null;
      ai.pendingTimer = 0;
      return BotAIState.Dodge;
    }

    // 2. Compromiso real en corta distancia (CQC < 85 px y mismo nivel) diferenciado por meleeStyle
    const tooCloseForRanged = hasUsableFirearm && dist < Math.max(46, wpnRange.minSafeDist * 0.55);
    if (inCqcRange && !hasCleanCqcFirearm) {
      if (meleeStyle === 'kite_evade') {
        // Francotirador evita CQC por completo: rueda alejándose siempre que tenga esquive libre
        if (ai.dodgeCooldown <= 0 && bot.onGround) {
          ai.dodgeDirX = dx >= 0 ? -1 : 1;
          ai.dodgeCooldown = 46;
          ai.currentState = BotAIState.Dodge;
          ai.pendingState = null;
          ai.pendingTimer = 0;
          return BotAIState.Dodge;
        }
        ai.pickupTicks = 0;
        desiredState = BotAIState.Attack;
      } else if (meleeStyle === 'flank_assassin') {
        // Asesino flanquea atravesando al enemigo hacia su espalda o se repliega tras cerrar ráfaga
        if (ai.currentComboPause > 0 && ai.dodgeCooldown <= 0 && bot.onGround) {
          ai.dodgeDirX = dx >= 0 ? -1 : 1;
          ai.dodgeCooldown = 40;
          ai.currentState = BotAIState.Dodge;
          ai.pendingState = null;
          ai.pendingTimer = 0;
          return BotAIState.Dodge;
        }
        if (absDx >= 26 && ai.dodgeCooldown <= 0 && bot.onGround) {
          ai.dodgeDirX = dx >= 0 ? 1 : -1; // Cruza atravesando al rival para atacar por la espalda
          ai.dodgeCooldown = 38;
          ai.currentState = BotAIState.Dodge;
          ai.pendingState = null;
          ai.pendingTimer = 0;
          return BotAIState.Dodge;
        }
        ai.pickupTicks = 0;
        desiredState = BotAIState.Attack;
      } else if (meleeStyle === 'slide_punk') {
        // Punk rueda atravesando si está pegado o entra directo a Attack para barrida agresiva
        if (absDx < 30 && ai.dodgeCooldown <= 0 && bot.onGround) {
          ai.dodgeDirX = dx >= 0 ? 1 : -1;
          ai.dodgeCooldown = 42;
          ai.currentState = BotAIState.Dodge;
          ai.pendingState = null;
          ai.pendingTimer = 0;
          return BotAIState.Dodge;
        }
        ai.pickupTicks = 0;
        desiredState = BotAIState.Attack;
      } else if (meleeStyle === 'quickdraw_duelist') {
        // Pistolero / Gánster: tras dar un golpe seco, rueda hacia atrás para recuperar distancia de duelo
        if (ai.cqcPostAttackDisengage && ai.dodgeCooldown <= 0 && bot.onGround) {
          ai.cqcPostAttackDisengage = false;
          ai.dodgeDirX = dx >= 0 ? -1 : 1;
          ai.dodgeCooldown = 48;
          ai.currentState = BotAIState.Dodge;
          ai.pendingState = null;
          ai.pendingTimer = 0;
          return BotAIState.Dodge;
        }
        ai.pickupTicks = 0;
        desiredState = BotAIState.Attack;
      } else if (
        meleeStyle !== 'counter_guard' &&
        meleeStyle !== 'martial_counter' &&
        meleeStyle !== 'riot_breach' &&
        meleeStyle !== 'tactical_cqc' &&
        ai.profile.meleeAffinity <= 0.35 &&
        hasUsableFirearm &&
        ai.dodgeCooldown <= 0
      ) {
        ai.dodgeDirX = dx >= 0 ? -1 : 1;
        ai.dodgeCooldown = 50;
        ai.currentState = BotAIState.Dodge;
        ai.pendingState = null;
        ai.pendingTimer = 0;
        return BotAIState.Dodge;
      } else {
        ai.pickupTicks = 0;
        desiredState = BotAIState.Attack;
      }
    } else if (
      dist <= GameConstants.AI_MeleeRange &&
      (!hasUsableFirearm || tooCloseForRanged || ai.profile.meleeAffinity >= 0.72)
    ) {
      ai.pickupTicks = 0;
      desiredState = BotAIState.Attack;
    }
    // 3. Huida táctica si está muy herido sin arma de fuego (solo arquetipos que huyen)
    else if (
      ai.profile.fleeThresholdRatio > 0 &&
      bot.health <= bot.maxHealth * ai.profile.fleeThresholdRatio &&
      !hasUsableFirearm &&
      dist < 220
    ) {
      desiredState = BotAIState.Flee;
    }
    // 4. Cobertura breve para arquetipos tácticos bajo fuego con salud media/baja
    else if (
      ai.profile.coverTendency >= 0.45 &&
      bot.health < bot.maxHealth * 0.52 &&
      projectileIncoming &&
      ai.coverTicks <= 0 &&
      dist > 95
    ) {
      ai.coverTicks = 32;
      desiredState = BotAIState.Cover;
    }
    // 5. Saqueo inteligente: busca armas firma o recarga útil respetando forbidsFirearms
    else if (
      ai.pickupCooldown <= 0 &&
      (ai.selectedPickup
        ? ai.selectedPickup.dist <=
            GameConstants.AI_WpnSearchInSight *
              (ai.selectedPickup.mastery.tier === 'signature' ? 1.15 : 1.0) &&
          (dist > 95 ||
            ai.profile.firearmAffinity >= 0.8 ||
            (ai.selectedPickup.mastery.tier === 'signature' && !inCqcRange))
        : !ai.profile.forbidsFirearms &&
          ai.profile.firearmAffinity > 0 &&
          !hasUsableFirearm &&
          nearestWeaponDist <= GameConstants.AI_WpnSearchInSight &&
          (!options?.nearestWeaponType ||
            getBotWeaponMastery(faction, options.nearestWeaponType).tier !== 'forbidden') &&
          (dist > 95 || ai.profile.firearmAffinity >= 0.8))
    ) {
      ai.pickupTicks++;
      if (ai.pickupTicks > 85) {
        ai.pickupCooldown = 160;
        ai.pickupTicks = 0;
        desiredState = BotAIState.Chase;
      } else {
        desiredState = BotAIState.Pickup;
      }
    }
    // 6. Combate a distancia (Strafe): en rango cercano-medio con LOS, o apuntando a barril explosivo junto al enemigo
    else if (
      hasUsableFirearm &&
      ((ai.inEngageZone &&
        dist <= effectiveEngageDist &&
        ai.hasLineOfSight &&
        dist <= wpnRange.maxFireDist + 20) ||
        (barrelOpportunity !== null &&
          barrelOpportunity.botDist <= Math.min(ai.engageDist + 45, wpnRange.maxFireDist)))
    ) {
      desiredState = BotAIState.Strafe;
    }
    // 7. Patrulla / aproximación SIEMPRE activa mientras exista un enemigo vivo (cero Idle congelado)
    else {
      desiredState = BotAIState.Chase;
    }

    // Detección de atasco físico en Chase / Pickup (nunca saltar si está pegado a un rival en CQC)
    if (
      target &&
      target.isAlive &&
      (ai.currentState === BotAIState.Idle || ai.currentState === BotAIState.Chase || ai.currentState === BotAIState.Pickup)
    ) {
      if (ai.stuckTicks === undefined) {
        ai.stuckTicks = 0;
        ai.lastStuckX = bot.x;
        ai.lastStuckY = bot.y;
      }
      ai.stuckTicks++;
      if (ai.stuckTicks > 48) {
        const moved = Math.hypot(bot.x - (ai.lastStuckX ?? bot.x), bot.y - (ai.lastStuckY ?? bot.y));
        if (moved < 12) {
          ai.strafeDirX = -ai.strafeDirX;
          if (ai.currentState === BotAIState.Pickup) {
            ai.pickupCooldown = 140;
            ai.pickupTicks = 0;
          }
          ai.pendingState = null;
          ai.pendingTimer = 0;

          if (absDx < 95 && absDy < 48) {
            // Pegado cuerpo a cuerpo contra otro luchador: atacar o rodar a través de él, JAMÁS saltar
            if (ai.dodgeCooldown <= 0 && Math.random() < 0.45) {
              ai.dodgeDirX = dx >= 0 ? 1 : -1;
              ai.dodgeCooldown = 46;
              ai.currentState = BotAIState.Dodge;
            } else {
              ai.stepBackTicks = 0;
              ai.currentState = BotAIState.Attack;
            }
          } else {
            ai.currentState = BotAIState.Chase;
            const hasRealStepUp =
              bot.onGround &&
              target.y < bot.y - 55 &&
              Boolean(
                platforms &&
                  platforms.length > 0 &&
                  findPlatformStepToward(bot.x, bot.y, target.x, target.y, platforms).shouldJump
              );
            if (hasRealStepUp) {
              ai.jumpCooldown = 0;
            }
          }
        }
        ai.stuckTicks = 0;
        ai.lastStuckX = bot.x;
        ai.lastStuckY = bot.y;
      }
    } else {
      ai.stuckTicks = 0;
      ai.lastStuckX = bot.x;
      ai.lastStuckY = bot.y;
    }

    // Transiciones urgentes inmediatas (salir de Idle al instante o comprometerse a melee en CQC)
    const isUrgentTransition =
      ai.currentState === BotAIState.Idle ||
      (desiredState === BotAIState.Attack && inCqcRange);
    if (isUrgentTransition) {
      ai.currentState = desiredState;
      ai.pendingState = null;
      ai.pendingTimer = 0;
    } else if (desiredState !== ai.currentState) {
      if (ai.pendingState !== desiredState) {
        ai.pendingState = desiredState;
        ai.pendingTimer = ai.reactionTicks;
      } else {
        ai.pendingTimer--;
        if (ai.pendingTimer <= 0) {
          ai.currentState = desiredState;
          ai.pendingState = null;
          if (desiredState === BotAIState.Strafe) {
            ai.aimSettleTicks = Math.max(
              ai.aimSettleTicks,
              Math.round(effectiveAimAcquireTicks * 0.65)
            );
          }
        }
      }
    } else if (ai.pendingState === ai.currentState) {
      ai.pendingState = null;
      ai.pendingTimer = 0;
    }

    return ai.currentState;
  },

  computeInput(
    bot: PlayerState,
    ai: BotFSMData,
    target: PlayerState | null,
    aiState: BotAIState,
    nearestWeaponPos: { x: number; y: number } | null,
    platforms?: PhysicsRect[]
  ): BotInput {
    let moveX = 0;
    let jump = false;
    let crouch = false;
    let melee = false;
    let fire = false;
    let block = false;
    let preferSlide = false;
    let throwGrenade = false;

    if (ai.jumpCooldown > 0) ai.jumpCooldown--;

    const faction = ai.faction ?? bot.faction ?? BotFaction.Thug;
    const wpnMastery = getBotWeaponMastery(faction, bot.equippedWeapon);

    const targetDx = target ? target.x - bot.x : 0;
    const targetDist = target ? Math.hypot(targetDx, target.y - bot.y) : 9999;
    const absDx = target ? Math.abs(targetDx) : 9999;
    const targetYDiff = target ? target.y - bot.y : 0;

    // Puntería con inercia angular humana + dispersión modulada por maestría del arma
    // Si hay oportunidad de barril explosivo en Strafe/Cover, apuntar directo al barril
    const useBarrelAim =
      Boolean(ai.barrelTarget) &&
      (aiState === BotAIState.Strafe || aiState === BotAIState.Cover);
    const effectiveAimTarget = useBarrelAim && ai.barrelTarget
      ? { x: ai.barrelTarget.x, y: ai.barrelTarget.y + 4, velocityX: 0, velocityY: 0 }
      : target;
    const idealAim = effectiveAimTarget
      ? computeBotAim(bot, effectiveAimTarget, 0, useBarrelAim ? 0 : ai.leadFactor, bot.equippedWeapon, false)
      : {
          aimFacingRight: bot.facingRight,
          aimAngle: 0,
          rawAngleToTarget: 0,
        };

    const masteryTurnPerTick =
      ai.maxAimTurnPerTick / Math.max(0.75, wpnMastery.aimAcquireMult);
    ai.smoothedAimAngle = stepSmoothedAimAngle(
      ai.smoothedAimAngle,
      idealAim.rawAngleToTarget,
      masteryTurnPerTick
    );

    const totalSpread = (ai.aimError + ai.aimBurstBloom) * wpnMastery.spreadMult;
    const shotJitter = target ? (Math.random() - 0.5) * 2 * totalSpread : 0;
    const finalAimAngle = Math.max(-1.32, Math.min(1.32, ai.smoothedAimAngle + shotJitter));

    const aimSolution = {
      aimFacingRight: idealAim.aimFacingRight,
      aimAngle: finalAimAngle,
      rawAngleToTarget: idealAim.rawAngleToTarget,
    };

    const wpnRange = getWeaponEffectiveRange(bot.equippedWeapon);
    const hasUsableFirearm =
      !ai.profile.forbidsFirearms &&
      bot.equippedWeapon !== WeaponType.Fists &&
      WeaponDatabase[bot.equippedWeapon]?.category === 'Firearm' &&
      bot.ammo > 0 &&
      ai.profile.firearmAffinity > 0;

    // Reglas estrictas anti-pogo-jump:
    //  1) Jamás saltar si el enemigo está cerca (< 95 px) y aproximadamente al mismo nivel (|dy| < 48).
    //  2) Exigir una diferencia vertical real (< -55 px) con el rival claramente arriba o sobre plataforma.
    const forbidCloseSameLevelJump =
      target !== null && absDx < 95 && Math.abs(targetYDiff) < 48;
    const targetClearlyAbove =
      target !== null && targetYDiff < -55 && (target.onGround || targetYDiff < -85);

    switch (aiState) {
      case BotAIState.Idle:
        moveX = Math.sin(ai.stateTicks * 0.05) > 0 ? 0.35 : -0.35;
        break;

      case BotAIState.Chase: {
        if (ai.currentComboPause > 0 && target) {
          moveX = target.x > bot.x ? -0.65 : 0.65;
        } else if (target) {
          const flank = ai.squadFlankBias;
          let goalX = target.x;
          let flankJumpStep: { moveTargetX: number; shouldJump: boolean } | null = null;

          if (flank?.isSecondary) {
            goalX = flank.preferredTargetX;
            if (
              flank.preferPlatformJump &&
              platforms &&
              platforms.length > 0 &&
              bot.onGround &&
              ai.jumpCooldown <= 0
            ) {
              const flankOffset = Math.sign(flank.preferredTargetX - bot.x) * Math.min(60, Math.abs(flank.preferredTargetX - bot.x));
              const platCandidate = findPlatformStepToward(
                bot.x,
                bot.y,
                bot.x + flankOffset,
                bot.y - 110,
                platforms
              );
              if (platCandidate.shouldJump) {
                flankJumpStep = platCandidate;
              }
            }
          }

          const stepNav = flankJumpStep
            ? flankJumpStep
            : platforms && platforms.length > 0 && targetClearlyAbove
            ? findPlatformStepToward(bot.x, bot.y, goalX, target.y, platforms)
            : {
                moveTargetX: goalX,
                shouldJump:
                  !platforms && targetClearlyAbove && !forbidCloseSameLevelJump && absDx < 140,
              };

          const navDx = stepNav.moveTargetX - bot.x;
          if (flank?.isSecondary && !flankJumpStep && !targetClearlyAbove) {
            moveX = flank.flankDirX !== 0 ? flank.flankDirX * 0.92 : navDx >= 0 ? 1 : -1;
          } else if (ai.movementPattern === 'circle' && absDx < 160 && absDx >= 85 && !stepNav.shouldJump) {
            moveX = ai.strafeDirX * 0.82;
          } else if (Math.abs(navDx) > 8) {
            moveX = navDx > 0 ? 1 : -1;
          } else {
            // Mantener avance táctico lateral en lugar de congelarse a 0
            moveX = ai.strafeDirX * 0.65;
          }

          if (
            bot.onGround &&
            ai.jumpCooldown <= 0 &&
            (Boolean(flankJumpStep) || !forbidCloseSameLevelJump) &&
            stepNav.shouldJump
          ) {
            jump = true;
            ai.jumpCooldown = 64;
          }
        }
        break;
      }

      case BotAIState.Attack: {
        const meleeStyle = ai.profile.meleeStyle;
        const targetAttackingClose = Boolean(
          target &&
            targetDist < 80 &&
            (target.fsm === PlayerFSMState.MeleeAttack ||
              target.isMeleeComboAttacking ||
              target.isSwordAttacking ||
              target.isOneHandAttacking ||
              target.isTwoHandAttacking)
        );

        if (meleeStyle === 'relentless_swarm') {
          // Zombi: persecución y zarpazos constantes sin huir ni retroceder
          ai.stepBackTicks = 0;
          ai.currentComboPause = 0;
          melee = true;
          if (target) {
            moveX = targetDx >= 0 ? 1 : -1;
          }
          break;
        }

        if (
          meleeStyle === 'charge_brawler' ||
          meleeStyle === 'colossus_smash' ||
          meleeStyle === 'berserk_frenzy' ||
          meleeStyle === 'juggernaut_smash'
        ) {
          // Presión frontal agresiva sin retroceder ni bloquear
          ai.stepBackTicks = 0;
          if (meleeStyle === 'berserk_frenzy' || meleeStyle === 'colossus_smash') {
            if (ai.currentComboPause > 0) {
              ai.currentComboPause = Math.max(0, ai.currentComboPause - 2);
            }
          }
          const advanceSpeed = meleeStyle === 'juggernaut_smash' ? 0.85 : 1.0;
          if (target && absDx > GameConstants.AI_MeleeRange * 0.25) {
            moveX = targetDx >= 0 ? advanceSpeed : -advanceSpeed;
          }
          melee = ai.currentComboPause <= 0;
          break;
        }

        if (meleeStyle === 'kite_evade') {
          // Francotirador: evita CQC por completo, retrocede buscando plataforma elevada
          if (target) {
            moveX = targetDx >= 0 ? -1 : 1;
            if (
              ai.profile.highGroundPreference &&
              bot.onGround &&
              ai.jumpCooldown <= 0 &&
              !forbidCloseSameLevelJump &&
              platforms &&
              platforms.length > 0
            ) {
              const escapeGoalX = Math.max(60, Math.min(900, bot.x + moveX * 120));
              const platStep = findPlatformStepToward(
                bot.x,
                bot.y,
                escapeGoalX,
                bot.y - 110,
                platforms
              );
              if (platStep.shouldJump) {
                jump = true;
                ai.jumpCooldown = 66;
              }
            }
            // Solo lanza un golpe defensivo de emergencia si el enemigo está encima (< 34px)
            melee = absDx < 34 && ai.currentComboPause <= 0;
          }
          break;
        }

        if (
          meleeStyle === 'counter_guard' ||
          meleeStyle === 'martial_counter' ||
          meleeStyle === 'riot_breach' ||
          meleeStyle === 'tactical_cqc'
        ) {
          // Guardia / bloqueo táctico frente a ataques cercanos o en pausa de combo, luego contraataque
          if (target && (targetAttackingClose || ai.currentComboPause > 0)) {
            block = true;
            melee = false;
            const retreatSpeed = meleeStyle === 'riot_breach' ? 0.22 : 0.55;
            moveX = targetDx >= 0 ? -retreatSpeed : retreatSpeed;
            break;
          }
          melee = true;
          if (target && absDx > GameConstants.AI_MeleeRange * 0.36) {
            moveX = targetDx >= 0 ? 0.92 : -0.92;
          }
          break;
        }

        if (meleeStyle === 'quickdraw_duelist') {
          // Duelista (Cowboy / Gangster): golpe seco + retroceso inmediato para recuperar distancia de fuego
          if (ai.stepBackTicks && ai.stepBackTicks > 0 && target) {
            ai.stepBackTicks--;
            moveX = targetDx >= 0 ? -0.95 : 0.95;
            melee = false;
            break;
          }
          if (ai.currentComboPause > 0 && target) {
            moveX = targetDx >= 0 ? -0.9 : 0.9;
            melee = false;
            break;
          }
          melee = true;
          if (target) {
            if (absDx > GameConstants.AI_MeleeRange * 0.45) {
              moveX = targetDx >= 0 ? 0.85 : -0.85;
            }
            ai.stepBackTicks = 10;
            ai.cqcPostAttackDisengage = true;
          }
          break;
        }

        if (meleeStyle === 'flank_assassin' || meleeStyle === 'slide_punk') {
          if (ai.currentComboPause > 0 && target) {
            moveX = targetDx >= 0 ? -0.95 : 0.95;
            melee = false;
            break;
          }
          melee = true;
          if (target) {
            moveX = targetDx >= 0 ? 1 : -1;
            if (
              bot.onGround &&
              ((meleeStyle === 'slide_punk' && absDx >= 34 && absDx <= 78) ||
                (meleeStyle === 'flank_assassin' && absDx >= 42 && absDx <= 76))
            ) {
              preferSlide = true;
            }
          }
          break;
        }

        // Estilo por defecto ('street_dirty' — Thug): oportunista con leve paso atrás si se solapa
        if (target) {
          if (Math.abs(targetDx) < 10 && (ai.cqcStallTicks ?? 0) < 10) {
            if (ai.stepBackTicks === undefined || ai.stepBackTicks <= 0) {
              ai.stepBackTicks = 4;
            }
          }
          if (ai.stepBackTicks && ai.stepBackTicks > 0) {
            ai.stepBackTicks--;
            moveX = targetDx >= 0 ? -0.85 : 0.85;
            melee = false;
            break;
          }
        }
        if (ai.currentComboPause > 0 && target) {
          moveX = target.x > bot.x ? -0.75 : 0.75;
          melee = false;
        } else {
          melee = true;
          if (absDx > GameConstants.AI_MeleeRange * 0.38) {
            moveX = target && target.x > bot.x ? 1 : -1;
          }
          // En combate melee JAMÁS saltar por pequeñas diferencias verticales (cero pogo-jump)
          if (
            bot.onGround &&
            ai.jumpCooldown <= 0 &&
            !forbidCloseSameLevelJump &&
            targetClearlyAbove &&
            platforms &&
            platforms.length > 0 &&
            target
          ) {
            const stepNav = findPlatformStepToward(bot.x, bot.y, target.x, target.y, platforms);
            if (stepNav.shouldJump) {
              jump = true;
              ai.jumpCooldown = 68;
            }
          }
        }
        break;
      }

      case BotAIState.Strafe: {
        ai.strafeTicks++;
        if (ai.strafeTicks > 40) {
          ai.strafeDirX = -ai.strafeDirX;
          ai.strafeTicks = 0;
        }

        const minIdeal = Math.max(ai.profile.preferredMinDist, wpnRange.minSafeDist);
        const maxIdeal = Math.min(ai.profile.preferredMaxDist, wpnRange.maxFireDist);

        if (target) {
          if (targetDist < minIdeal) {
            // Retroceder tácticamente manteniendo la mirada en el rival (sin darle la espalda al disparar)
            moveX = bot.x >= target.x ? 0.9 : -0.9;
          } else if (targetDist > maxIdeal) {
            // Acercarse al rango óptimo de su arma/arquetipo
            moveX = target.x >= bot.x ? 0.88 : -0.88;
          } else {
            // Baile táctico lateral en el rango óptimo
            moveX = ai.strafeDirX * 0.62;
          }

          // Tiradores de altura (Sniper, Soldier) buscan plataformas elevadas solo si el rival está claramente arriba
          if (
            ai.profile.highGroundPreference &&
            platforms &&
            platforms.length > 0 &&
            bot.onGround &&
            ai.jumpCooldown <= 0 &&
            !forbidCloseSameLevelJump &&
            targetClearlyAbove
          ) {
            const stepNav = findPlatformStepToward(bot.x, bot.y, target.x, target.y, platforms);
            if (stepNav.shouldJump) {
              jump = true;
              ai.jumpCooldown = 70;
            }
          }
        } else {
          moveX = ai.strafeDirX * 0.6;
        }

        // Control estricto de disparo: solo dispara en rango cercano-medio, con LOS, encare listo y ráfaga controlada
        const effectiveEngageDist = Math.min(ai.engageDist, wpnRange.maxFireDist + 20);
        const shotDist = useBarrelAim && ai.barrelTarget ? ai.barrelTarget.botDist : targetDist;
        const shotHasLos = useBarrelAim ? true : ai.hasLineOfSight;
        const inSafeRange =
          shotDist >= wpnRange.minSafeDist &&
          shotDist <= wpnRange.maxFireDist &&
          shotDist <= (useBarrelAim ? Math.min(ai.engageDist + 45, wpnRange.maxFireDist) : effectiveEngageDist);
        const canFireBurst =
          hasUsableFirearm &&
          bot.attackCooldown <= 0 &&
          shotHasLos &&
          inSafeRange &&
          ai.burstCooldownTicks <= 0 &&
          ai.aimSettleTicks <= 0 &&
          ai.turnConfirmTicks <= 0;

        if (canFireBurst) {
          fire = true;
          ai.aimBurstBloom = Math.min(ai.maxRecoilBloom, ai.aimBurstBloom + ai.recoilPerShot);
          ai.burstShotsFired++;
          const maxBurst = Math.max(1, ai.profile.burstShots);
          if (ai.burstShotsFired >= maxBurst) {
            ai.burstShotsFired = 0;
            ai.burstCooldownTicks = Math.max(
              10,
              Math.round(ai.profile.burstPauseTicks * ai.burstCooldownScale)
            );
          }
        }

        // Si el enemigo está demasiado cerca para un arma pesada/explosiva, golpe melee de emergencia
        if (target && targetDist <= 56 && wpnRange.minSafeDist > 50 && bot.attackCooldown <= 0) {
          fire = false;
          melee = true;
        }

        // Granadas tácticas inteligentes si el rival está en rango de combate medio
        if (
          target &&
          !fire &&
          ai.grenadeCooldown <= 0 &&
          bot.attackCooldown <= 0 &&
          targetDist >= 150 &&
          targetDist <= Math.min(360, effectiveEngageDist) &&
          Math.random() < 0.03 * ai.profile.grenadeTendency
        ) {
          throwGrenade = true;
          ai.grenadeCooldown = 180;
        }
        break;
      }

      case BotAIState.Dodge:
        if (bot.onGround) {
          crouch = true;
          moveX = ai.dodgeDirX ?? (target && target.x > bot.x ? -1 : 1);
        } else {
          // En el aire no spamear salto durante dodge; desplazar lateralmente
          moveX = ai.dodgeDirX ?? (target && target.x > bot.x ? -0.75 : 0.75);
        }
        break;

      case BotAIState.Flee:
        if (ai.hazardThreatActive && ai.hazardAvoidDirX) {
          moveX = ai.hazardAvoidDirX;
        } else if (target) {
          moveX = target.x > bot.x ? -1 : 1;
        }
        if (
          !ai.hazardThreatActive &&
          bot.onGround &&
          ai.jumpCooldown <= 0 &&
          !forbidCloseSameLevelJump &&
          targetClearlyAbove &&
          platforms &&
          platforms.length > 0 &&
          target
        ) {
          const stepNav = findPlatformStepToward(bot.x, bot.y, target.x, target.y, platforms);
          if (stepNav.shouldJump) {
            jump = true;
            ai.jumpCooldown = 72;
          }
        }
        break;

      case BotAIState.Pickup: {
        const pickupPos = ai.selectedPickup
          ? { x: ai.selectedPickup.pickup.x, y: ai.selectedPickup.pickup.y }
          : nearestWeaponPos;
        if (pickupPos) {
          const wpnAbove = pickupPos.y - bot.y < -55;
          const stepNav =
            platforms && platforms.length > 0 && wpnAbove
              ? findPlatformStepToward(bot.x, bot.y, pickupPos.x, pickupPos.y, platforms)
              : {
                  moveTargetX: pickupPos.x,
                  shouldJump: !platforms && wpnAbove && !forbidCloseSameLevelJump,
                };

          const navDx = stepNav.moveTargetX - bot.x;
          moveX = Math.abs(navDx) > 4 ? (navDx > 0 ? 1 : -1) : 0;
          if (
            bot.onGround &&
            ai.jumpCooldown <= 0 &&
            !forbidCloseSameLevelJump &&
            stepNav.shouldJump
          ) {
            jump = true;
            ai.jumpCooldown = 60;
          }
          if (Math.hypot(pickupPos.x - bot.x, pickupPos.y - bot.y) < 28) {
            crouch = true;
          }
        }
        break;
      }

      case BotAIState.Cover:
        crouch = true;
        moveX = 0;
        // Si tiene tiro limpio en rango cercano-medio después de cubrirse, responde con fuego breve
        if (
          target &&
          hasUsableFirearm &&
          ai.hasLineOfSight &&
          targetDist >= wpnRange.minSafeDist &&
          targetDist <= Math.min(ai.engageDist, wpnRange.maxFireDist) &&
          bot.attackCooldown <= 0 &&
          ai.burstCooldownTicks <= 0 &&
          ai.aimSettleTicks <= 0 &&
          ai.coverTicks < 10
        ) {
          fire = true;
          ai.aimBurstBloom = Math.min(ai.maxRecoilBloom, ai.aimBurstBloom + ai.recoilPerShot);
        }
        break;
    }

    const hasAimLos = ai.hasLineOfSight || Boolean(ai.barrelTarget);
    const isAiming = Boolean(
      target &&
        target.isAlive &&
        hasUsableFirearm &&
        hasAimLos &&
        !throwGrenade &&
        !block &&
        aiState !== BotAIState.Flee &&
        aiState !== BotAIState.Dodge &&
        aiState !== BotAIState.Pickup &&
        aiState !== BotAIState.Idle &&
        (aiState === BotAIState.Strafe ||
          aiState === BotAIState.Cover ||
          fire ||
          (ai.inEngageZone && (ai.aimSettleTicks > 0 || ai.burstShotsFired > 0)))
    );

    return {
      moveX,
      jump,
      crouch,
      melee,
      fire,
      aimFacingRight: aimSolution.aimFacingRight,
      aimAngle: aimSolution.aimAngle,
      smoothedAimAngle: ai.smoothedAimAngle,
      isAiming,
      block,
      preferSlide,
      throwGrenade,
    };
  },
};
