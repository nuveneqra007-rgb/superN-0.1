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
  findPlatformStepToward,
  getBotTacticalProfile,
  getWeaponEffectiveRange,
  hasLineOfSight,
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

  // Parámetros adaptativos por dificultad
  reactionTicks: number;
  aimError: number;
  dodgeChance: number;
  comboPauseTicks: number;
  currentComboPause: number;
  leadFactor: number;
  burstCooldownScale: number;

  // Estado táctico de ráfagas, puntería y LOS
  pendingState: BotAIState | null;
  pendingTimer: number;
  movementPattern: 'advance' | 'circle' | 'wait';
  movementPatternTicks: number;
  burstShotsFired: number;
  burstCooldownTicks: number;
  aimSettleTicks: number;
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

  let reactionTicks = 14;
  let baseDodgeChance = 0.48;
  let aimError = 0.10;
  let comboPauseTicks = 18;
  let baseLead = 0.55;
  let burstCooldownScale = 1.0;

  if (diff === 'easy') {
    reactionTicks = 24;
    baseDodgeChance = 0.22;
    aimError = 0.22;
    comboPauseTicks = 32;
    baseLead = 0.18;
    burstCooldownScale = 1.45;
  } else if (diff === 'hard' || diff === 'expert') {
    reactionTicks = 7;
    baseDodgeChance = 0.78;
    aimError = 0.03;
    comboPauseTicks = 8;
    baseLead = 0.95;
    burstCooldownScale = 0.72;
  }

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
    reactionTicks,
    aimError,
    dodgeChance: Math.min(0.92, baseDodgeChance * profile.dodgeMultiplier),
    comboPauseTicks,
    currentComboPause: 0,
    leadFactor: baseLead * profile.leadMultiplier,
    burstCooldownScale,
    pendingState: null,
    pendingTimer: 0,
    movementPattern: 'advance',
    movementPatternTicks: Math.floor(35 + Math.random() * 35),
    burstShotsFired: 0,
    burstCooldownTicks: 0,
    aimSettleTicks: 6,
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

    // Actualizar patrón dinámico de movimiento / fintas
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
      return BotAIState.Idle;
    }

    const dx = target.x - bot.x;
    const dy = target.y - bot.y;
    const dist = Math.hypot(dx, dy);
    const targetIsRight = dx >= 0;

    // Retardo humano realista al cambiar de lado respecto al objetivo
    if (ai.lastTargetFacingRight !== undefined && ai.lastTargetFacingRight !== targetIsRight && Math.abs(dx) > 10) {
      ai.turnConfirmTicks = ai.difficulty === 'easy' ? 7 : ai.difficulty === 'hard' || ai.difficulty === 'expert' ? 2 : 4;
      ai.aimSettleTicks = Math.max(ai.aimSettleTicks, ai.turnConfirmTicks + 2);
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

    let desiredState = BotAIState.Chase;

    // 1. Defensa reactiva / Dodge roll si viene proyectil real hacia el bot
    if (projectileIncoming && ai.dodgeCooldown <= 0 && ai.profile.dodgeMultiplier > 0.25) {
      if (Math.random() < ai.dodgeChance) {
        ai.dodgeCooldown = Math.max(24, 46 - (ai.reactionTicks <= 10 ? 16 : 0));
        ai.currentState = BotAIState.Dodge;
        ai.pendingState = null;
        ai.pendingTimer = 0;
        return BotAIState.Dodge;
      } else {
        ai.dodgeCooldown = 16;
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
    // 6. Combate a distancia (Strafe) si tiene arma con balas, tiene línea de visión y está en rango útil
    else if (
      hasUsableFirearm &&
      dist <= GameConstants.AI_DetectionRange &&
      ai.hasLineOfSight &&
      dist <= wpnRange.maxFireDist + 40
    ) {
      desiredState = BotAIState.Strafe;
    }
    // 7. Persecución / flanqueo para cerrar rango efectivo o conseguir línea de visión
    else if (dist <= GameConstants.AI_DetectionRange) {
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

    // Tiempo de reacción humano en transiciones tácticas (inmediato ante peligro melee o tiro limpio en Strafe)
    const isUrgentMelee = desiredState === BotAIState.Attack && dist < 44;
    const isUrgentStrafe = desiredState === BotAIState.Strafe && hasUsableFirearm && ai.hasLineOfSight && dist < wpnRange.optimalMax;
    if (isUrgentMelee || (isUrgentStrafe && ai.currentState !== BotAIState.Strafe && ai.pendingState === null && ai.reactionTicks <= 10)) {
      ai.currentState = desiredState;
      ai.pendingState = null;
      ai.pendingTimer = 0;
      if (desiredState === BotAIState.Strafe) {
        ai.aimSettleTicks = Math.max(ai.aimSettleTicks, Math.round(ai.reactionTicks * 0.45));
      }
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
            ai.aimSettleTicks = Math.max(ai.aimSettleTicks, 5);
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

    // Puntería precisa en 2 ejes sincronizada con el objetivo
    const aimSolution = target
      ? computeBotAim(bot, target, ai.aimError, ai.leadFactor, bot.equippedWeapon, true)
      : {
          aimFacingRight: bot.facingRight,
          aimAngle: 0,
          rawAngleToTarget: 0,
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

        // Control estricto de disparo: solo dispara con LOS, rango seguro/efectivo, ráfaga lista y sin girar de espaldas
        const inSafeRange = targetDist >= wpnRange.minSafeDist && targetDist <= wpnRange.maxFireDist;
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
          ai.burstShotsFired++;
          const maxBurst = Math.max(1, ai.profile.burstShots);
          if (ai.burstShotsFired >= maxBurst) {
            ai.burstShotsFired = 0;
            ai.burstCooldownTicks = Math.max(
              8,
              Math.round(ai.profile.burstPauseTicks * ai.burstCooldownScale)
            );
          }
        }

        // Si el enemigo está demasiado cerca para un arma pesada/explosiva, golpe melee de emergencia
        if (target && targetDist <= 42 && wpnRange.minSafeDist > 50 && bot.attackCooldown <= 0) {
          fire = false;
          melee = true;
        }

        // Granadas tácticas inteligentes si el rival está en distancia media y bloqueado o agrupado
        if (
          target &&
          !fire &&
          ai.grenadeCooldown <= 0 &&
          bot.attackCooldown <= 0 &&
          targetDist >= 150 &&
          targetDist <= 380 &&
          Math.random() < 0.035 * ai.profile.grenadeTendency
        ) {
          throwGrenade = true;
          ai.grenadeCooldown = 160;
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
        // Si tiene tiro limpio en Strafe después de cubrirse y el enemigo está cerca, responde con fuego breve
        if (
          target &&
          hasUsableFirearm &&
          ai.hasLineOfSight &&
          targetDist >= wpnRange.minSafeDist &&
          targetDist <= wpnRange.maxFireDist &&
          bot.attackCooldown <= 0 &&
          ai.burstCooldownTicks <= 0 &&
          ai.coverTicks < 10
        ) {
          fire = true;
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
