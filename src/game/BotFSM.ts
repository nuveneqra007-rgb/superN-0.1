// =============================================================
// BotFSM.ts — Máquina de estados y razonamiento táctico de la IA
// Soporta los 15 arquetipos canónicos con personalidad diferenciada,
// escalado por dificultad, línea de visión, navegación vertical
// y conservación inteligente de munición.
// =============================================================

import { BotAIType, BotFaction } from './BotData';
import {
  BotTacticalProfile,
  computeBotAim,
  computeBotCombatTuning,
  findPlatformStepToward,
  getBotTacticalProfile,
  getWeaponEffectiveRange,
  hasLineOfSight,
  stepSmoothedAimAngle,
} from './BotTactics';
import { GameConstants } from './GameConstants';
import { PhysicsRect } from './PhysicsStep';
import { PlayerState } from './PlayerState';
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

  // Detección de bloqueo y separación
  stuckTicks?: number;
  lastStuckX?: number;
  lastStuckY?: number;
  stepBackTicks?: number;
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
  throwGrenade: boolean;
}

export interface BotEvaluateOptions {
  platforms?: PhysicsRect[];
  nearestWeaponType?: WeaponType | null;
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
    if (ai.burstCooldownTicks > 0) ai.burstCooldownTicks--;
    if (ai.aimSettleTicks > 0) ai.aimSettleTicks--;
    if (ai.turnConfirmTicks > 0) ai.turnConfirmTicks--;
    if (ai.coverTicks > 0) ai.coverTicks--;
    if (ai.grenadeCooldown > 0) ai.grenadeCooldown--;
    if (ai.aimBurstBloom > 0) {
      ai.aimBurstBloom = Math.max(0, ai.aimBurstBloom - 0.008);
    }

    // Actualizar patrón dinámico de movimiento / patrulla
    ai.movementPatternTicks--;
    if (ai.movementPatternTicks <= 0) {
      const roll = Math.random();
      if (roll < 0.58) {
        ai.movementPattern = 'advance';
        ai.movementPatternTicks = 28 + Math.floor(Math.random() * 40);
      } else if (roll < 0.86) {
        ai.movementPattern = 'circle';
        ai.strafeDirX = Math.random() < 0.5 ? 1 : -1;
        ai.movementPatternTicks = 22 + Math.floor(Math.random() * 30);
      } else {
        ai.movementPattern = 'wait';
        ai.movementPatternTicks = 12 + Math.floor(Math.random() * 14);
      }
    }

    if (!target || !target.isAlive) {
      ai.currentState = BotAIState.Idle;
      ai.hasLineOfSight = false;
      ai.inEngageZone = false;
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

    const wpnData = WeaponDatabase[bot.equippedWeapon];
    const hasUsableFirearm =
      bot.equippedWeapon !== WeaponType.Fists &&
      wpnData?.category === 'Firearm' &&
      bot.ammo > 0 &&
      ai.profile.firearmAffinity > 0;
    const wpnRange = getWeaponEffectiveRange(bot.equippedWeapon);

    // Rango efectivo de combate: a distancia larga el bot patrulla o avanza SIN disparar
    const effectiveEngageDist = Math.min(ai.engageDist, wpnRange.maxFireDist + 20);
    const insideEngageRange = dist <= effectiveEngageDist;
    if (insideEngageRange && !ai.inEngageZone) {
      ai.inEngageZone = true;
      ai.aimSettleTicks = Math.max(ai.aimSettleTicks, ai.aimAcquireTicks);
    } else if (!insideEngageRange && dist > effectiveEngageDist + 35) {
      ai.inEngageZone = false;
    }

    let desiredState = BotAIState.Chase;

    // 1. Defensa reactiva / Dodge roll si viene proyectil real hacia el bot
    if (projectileIncoming && ai.dodgeCooldown <= 0 && ai.profile.dodgeMultiplier > 0.25) {
      if (Math.random() < ai.dodgeChance) {
        ai.dodgeCooldown = Math.max(24, 48 - (ai.reactionTicks <= 12 ? 14 : 0));
        ai.currentState = BotAIState.Dodge;
        ai.pendingState = null;
        ai.pendingTimer = 0;
        return BotAIState.Dodge;
      } else {
        ai.dodgeCooldown = 18;
      }
    }

    // 2. Combate Melee inminente (o si el enemigo está demasiado cerca para armas explosivas / sniper)
    const tooCloseForRanged = hasUsableFirearm && dist < Math.max(46, wpnRange.minSafeDist * 0.55);
    if (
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
    // 5. Recoger arma si está desarmado (o si es tirador con melee/sin balas) y el arma está alcanzable
    else if (
      ai.profile.firearmAffinity > 0 &&
      !hasUsableFirearm &&
      nearestWeaponDist <= GameConstants.AI_WpnSearchInSight &&
      ai.pickupCooldown <= 0 &&
      (dist > 95 || ai.profile.firearmAffinity >= 0.8)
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
    // 6. Combate a distancia (Strafe): SOLO si ya entró en rango cercano-medio y tiene LOS
    else if (
      hasUsableFirearm &&
      ai.inEngageZone &&
      dist <= effectiveEngageDist &&
      ai.hasLineOfSight &&
      dist <= wpnRange.maxFireDist + 20
    ) {
      desiredState = BotAIState.Strafe;
    }
    // 7. Aproximación / patrulla sin disparar mientras esté lejos o sin línea de visión
    else if (dist <= GameConstants.AI_DetectionRange * 1.45) {
      desiredState = BotAIState.Chase;
    } else {
      desiredState = BotAIState.Idle;
    }

    // Detección de atasco físico en Idle / Chase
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
      if (ai.stuckTicks > 70) {
        const moved = Math.hypot(bot.x - (ai.lastStuckX ?? bot.x), bot.y - (ai.lastStuckY ?? bot.y));
        if (moved < 12) {
          ai.strafeDirX = -ai.strafeDirX;
          if (ai.currentState === BotAIState.Pickup) {
            ai.pickupCooldown = 140;
            ai.pickupTicks = 0;
          }
          ai.currentState = BotAIState.Chase;
          ai.pendingState = null;
          ai.pendingTimer = 0;
          if (bot.onGround && target.y < bot.y - 15) {
            ai.jumpCooldown = 0;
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

    // Tiempo de reacción humano en transiciones tácticas (sin snap instantáneo al entrar en rango de disparo)
    const isUrgentMelee = desiredState === BotAIState.Attack && dist < 44;
    if (isUrgentMelee) {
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
            ai.aimSettleTicks = Math.max(ai.aimSettleTicks, Math.round(ai.aimAcquireTicks * 0.65));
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
    let throwGrenade = false;

    if (ai.jumpCooldown > 0) ai.jumpCooldown--;

    const targetDx = target ? target.x - bot.x : 0;
    const targetDist = target ? Math.hypot(targetDx, target.y - bot.y) : 9999;
    const absDx = target ? Math.abs(targetDx) : 9999;
    const targetYDiff = target ? target.y - bot.y : 0;

    // Puntería con inercia angular humana + dispersión y bloom de retroceso (adiós aimbot)
    const idealAim = target
      ? computeBotAim(bot, target, 0, ai.leadFactor, bot.equippedWeapon, false)
      : {
          aimFacingRight: bot.facingRight,
          aimAngle: 0,
          rawAngleToTarget: 0,
        };

    ai.smoothedAimAngle = stepSmoothedAimAngle(
      ai.smoothedAimAngle,
      idealAim.rawAngleToTarget,
      ai.maxAimTurnPerTick
    );

    const totalSpread = ai.aimError + ai.aimBurstBloom;
    const shotJitter = target ? (Math.random() - 0.5) * 2 * totalSpread : 0;
    const finalAimAngle = Math.max(-1.32, Math.min(1.32, ai.smoothedAimAngle + shotJitter));

    const aimSolution = {
      aimFacingRight: idealAim.aimFacingRight,
      aimAngle: finalAimAngle,
      rawAngleToTarget: idealAim.rawAngleToTarget,
    };

    const wpnRange = getWeaponEffectiveRange(bot.equippedWeapon);
    const hasUsableFirearm =
      bot.equippedWeapon !== WeaponType.Fists &&
      WeaponDatabase[bot.equippedWeapon]?.category === 'Firearm' &&
      bot.ammo > 0 &&
      ai.profile.firearmAffinity > 0;

    switch (aiState) {
      case BotAIState.Idle:
        moveX = Math.sin(ai.stateTicks * 0.05) > 0 ? 0.25 : -0.25;
        break;

      case BotAIState.Chase: {
        if (ai.currentComboPause > 0 && target) {
          moveX = target.x > bot.x ? -0.65 : 0.65;
        } else if (target) {
          const stepNav =
            platforms && platforms.length > 0 && targetYDiff < -35
              ? findPlatformStepToward(bot.x, bot.y, target.x, target.y, platforms)
              : { moveTargetX: target.x, shouldJump: targetYDiff < -25 };

          const navDx = stepNav.moveTargetX - bot.x;
          if (ai.movementPattern === 'wait' && !hasUsableFirearm) {
            moveX = 0;
          } else if (ai.movementPattern === 'circle' && absDx < 160 && !stepNav.shouldJump) {
            moveX = ai.strafeDirX * 0.78;
          } else if (Math.abs(navDx) > 8) {
            moveX = navDx > 0 ? 1 : -1;
          }

          if (bot.onGround && ai.jumpCooldown <= 0) {
            if (stepNav.shouldJump || (ai.profile.flankJumpTendency > 0.7 && absDx < 170 && Math.random() < 0.04)) {
              jump = true;
              ai.jumpCooldown = 32;
            }
          }
        }
        break;
      }

      case BotAIState.Attack: {
        if (target) {
          if (Math.abs(targetDx) < 14) {
            if (ai.stepBackTicks === undefined || ai.stepBackTicks <= 0) {
              ai.stepBackTicks = 8;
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
          moveX = target.x > bot.x ? -0.8 : 0.8;
          melee = false;
        } else {
          melee = true;
          if (absDx > GameConstants.AI_MeleeRange * 0.42) {
            moveX = target && target.x > bot.x ? 1 : -1;
          }
          if (bot.onGround && targetYDiff < -22 && ai.jumpCooldown <= 0) {
            jump = true;
            ai.jumpCooldown = 28;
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

          // Tiradores de altura (Sniper, Soldier) buscan plataformas elevadas si están debajo
          if (
            ai.profile.highGroundPreference &&
            platforms &&
            platforms.length > 0 &&
            bot.onGround &&
            ai.jumpCooldown <= 0 &&
            targetYDiff < -25
          ) {
            const stepNav = findPlatformStepToward(bot.x, bot.y, target.x, target.y, platforms);
            if (stepNav.shouldJump) {
              jump = true;
              ai.jumpCooldown = 36;
            }
          }
        } else {
          moveX = ai.strafeDirX * 0.6;
        }

        // Control estricto de disparo: solo dispara en rango cercano-medio, con LOS, encare listo y ráfaga controlada
        const effectiveEngageDist = Math.min(ai.engageDist, wpnRange.maxFireDist + 20);
        const inSafeRange =
          targetDist >= wpnRange.minSafeDist &&
          targetDist <= wpnRange.maxFireDist &&
          targetDist <= effectiveEngageDist;
        const canFireBurst =
          hasUsableFirearm &&
          bot.attackCooldown <= 0 &&
          ai.hasLineOfSight &&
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
        if (target && targetDist <= 42 && wpnRange.minSafeDist > 50 && bot.attackCooldown <= 0) {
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
          moveX = target && target.x > bot.x ? -1 : 1;
        } else if (ai.jumpCooldown <= 0) {
          jump = true;
          ai.jumpCooldown = 30;
        }
        break;

      case BotAIState.Flee:
        if (target) {
          moveX = target.x > bot.x ? -1 : 1;
        }
        if (bot.onGround && ai.jumpCooldown <= 0 && targetYDiff < -20) {
          jump = true;
          ai.jumpCooldown = 40;
        }
        break;

      case BotAIState.Pickup:
        if (nearestWeaponPos) {
          const stepNav =
            platforms && platforms.length > 0 && nearestWeaponPos.y - bot.y < -30
              ? findPlatformStepToward(bot.x, bot.y, nearestWeaponPos.x, nearestWeaponPos.y, platforms)
              : { moveTargetX: nearestWeaponPos.x, shouldJump: nearestWeaponPos.y - bot.y < -20 };

          const navDx = stepNav.moveTargetX - bot.x;
          moveX = Math.abs(navDx) > 4 ? (navDx > 0 ? 1 : -1) : 0;
          if (bot.onGround && ai.jumpCooldown <= 0 && stepNav.shouldJump) {
            jump = true;
            ai.jumpCooldown = 32;
          }
          if (Math.hypot(nearestWeaponPos.x - bot.x, nearestWeaponPos.y - bot.y) < 28) {
            crouch = true;
          }
        }
        break;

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

    return {
      moveX,
      jump,
      crouch,
      melee,
      fire,
      aimFacingRight: aimSolution.aimFacingRight,
      aimAngle: aimSolution.aimAngle,
      throwGrenade,
    };
  },
};
