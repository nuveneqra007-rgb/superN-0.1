// =============================================================
// botRigbyRenderer.ts — Cargador, selector de animación y
// renderizador Rigby2D + weapon_socket para los 15 bots canónicos.
//
// GARANTÍA DE AISLAMIENTO:
//   - Exclusivo para los 15 bots enemigos (thug..tank).
//   - Jamás procesa ni altera a Ninja, Gymrat o Santaclo.
// =============================================================

import botRigbyMetaRaw from '../../data/botRigbyMeta.json';
import { clampAimAngle } from '../WeaponKinematics';
import { getWeaponGripConfig } from '../WeaponGripData';
import { WeaponDatabase, WeaponType } from '../WeaponData';
import { renderAimPointer } from '../WeaponRenderer';
import { PlayerFSMState, PlayerState } from '../PlayerState';
import { PLAYER_CONFIG } from '../PlayerController';
import { GameConstants } from '../GameConstants';
import { BotSpriteSlug } from './botSpritePack';

export type BotRigbyAnimName =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'roll'
  | 'unarmed'
  | 'melee1h'
  | 'melee2h'
  | 'heavy_hold'
  | 'shoot1h'
  | 'shoot2h'
  | 'throw';

export type BotRigbyEventKind = 'impact' | 'fire' | 'release' | null;

export interface BotRigbyFrameMeta {
  t: number;
  rect: [number, number, number, number];
  hand: [number, number];
  offHand: [number, number];
  angleDeg: number;
  event: BotRigbyEventKind;
  showWeapon: boolean;
}

export interface BotRigbyBotEntry {
  sheetUrl: string;
  handColor: string;
  scale: number;
}

export interface BotRigbyMeta {
  version: string;
  frameWidth: number;
  frameHeight: number;
  origin: [number, number];
  fps: number;
  bots: Record<BotSpriteSlug, BotRigbyBotEntry>;
  animations: Record<BotRigbyAnimName, BotRigbyFrameMeta[]>;
}

export const BOT_RIGBY_META: BotRigbyMeta = botRigbyMetaRaw as unknown as BotRigbyMeta;

export const ALL_BOT_RIGBY_ANIMS: readonly BotRigbyAnimName[] = [
  'idle',
  'walk',
  'run',
  'jump',
  'roll',
  'unarmed',
  'melee1h',
  'melee2h',
  'heavy_hold',
  'shoot1h',
  'shoot2h',
  'throw',
];

/**
 * Escala base de conversión desde el espacio de celda Rigby2D (personaje ~88px en celda 148×157)
 * al espacio de pantalla de SuperN (~64px de altura visible, alineado con HitboxStand y protagonistas).
 */
export const BOT_RIGBY_BASE_SCALE = 0.74;

/**
 * Distancia desde el centro físico p.y hasta la planta de los pies en coordenadas locales.
 * Respeta el cambio de hitbox al agacharse o rodar para evitar hundimiento en plataformas.
 */
export function getBotRigbyFeetLocalY(fsm: PlayerFSMState): number {
  const isLow =
    fsm === PlayerFSMState.Crouch ||
    fsm === PlayerFSMState.CrouchSlide ||
    fsm === PlayerFSMState.Roll;
  const halfH = (isLow ? GameConstants.HitboxCrouch.y : GameConstants.HitboxStand.y) / 2;
  return halfH + 2;
}

// Caché perezoso por slug (cero descargas duplicadas y cero allocations en el render loop)
const rigbyAtlasCache: Partial<Record<BotSpriteSlug, HTMLImageElement>> = {};

export function getBotRigbySheetUrl(slug: BotSpriteSlug | null): string | null {
  if (!slug) return null;
  return BOT_RIGBY_META.bots[slug]?.sheetUrl ?? null;
}

export function getBotRigbyBotEntry(slug: BotSpriteSlug | null): BotRigbyBotEntry | null {
  if (!slug) return null;
  return BOT_RIGBY_META.bots[slug] ?? null;
}

export function getBotRigbySheetImage(slug: BotSpriteSlug | null): HTMLImageElement | null {
  if (!slug || typeof Image === 'undefined') return null;
  const cached = rigbyAtlasCache[slug];
  if (cached) return cached;
  const entry = BOT_RIGBY_META.bots[slug];
  if (!entry) return null;
  const img = new Image();
  img.src = entry.sheetUrl;
  rigbyAtlasCache[slug] = img;
  return img;
}

export function preloadBotRigbySheet(slug: BotSpriteSlug | null): void {
  getBotRigbySheetImage(slug);
}

/**
 * Resuelve la animación de combate Rigby2D para cualquiera de las 53 armas
 * usando `getWeaponGripConfig(weaponType).carryPose` y las propiedades de porte.
 */
export function resolveBotRigbyAttackAnim(
  equippedWeaponType: WeaponType | string | null | undefined
): BotRigbyAnimName {
  if (
    !equippedWeaponType ||
    equippedWeaponType === WeaponType.Fists ||
    equippedWeaponType === 'Fist' ||
    equippedWeaponType === 'None'
  ) {
    return 'unarmed';
  }

  const wpnType = equippedWeaponType as WeaponType;
  const grip = getWeaponGripConfig(wpnType);

  // Armas pesadas continuas (Chainsaw, Flamethrower, M60 o cualquiera con chainsawVibration / waistMountY)
  if (
    wpnType === WeaponType.Chainsaw ||
    wpnType === WeaponType.Flamethrower ||
    wpnType === WeaponType.M60 ||
    (grip.chainsawVibration !== undefined && grip.chainsawVibration > 0) ||
    (grip.waistMountY !== undefined && grip.waistMountY !== 0)
  ) {
    return 'heavy_hold';
  }

  switch (grip.carryPose) {
    case 'one_hand_blade':
    case 'one_hand_blunt':
      return 'melee1h';
    case 'two_hand_heavy':
      return 'melee2h';
    case 'pistol':
      return 'shoot1h';
    case 'rifle':
      return 'shoot2h';
    case 'throwable':
      return 'throw';
    default:
      return 'unarmed';
  }
}

/**
 * Determina si el arma equipada es un arma a distancia capaz de apuntar con puntero táctico
 * (excluye puños y armas cuerpo a cuerpo).
 */
export function isBotRigbyAimableWeapon(
  equippedWeaponType: WeaponType | string | null | undefined
): boolean {
  if (
    !equippedWeaponType ||
    equippedWeaponType === WeaponType.Fists ||
    equippedWeaponType === 'Fist' ||
    equippedWeaponType === 'None'
  ) {
    return false;
  }
  const wpn = WeaponDatabase[equippedWeaponType as WeaponType];
  return Boolean(wpn && wpn.category === 'Firearm');
}

export interface BotRigbyAnimStateLike {
  fsm: PlayerFSMState;
  onGround: boolean;
  velocityX: number;
  velocityY?: number;
  isMovingHorizontally?: boolean;
  rollTicks?: number;
  isThrowing?: boolean;
  isAiming?: boolean;
  isMeleeComboAttacking?: boolean;
  isOneHandAttacking?: boolean;
  isTwoHandAttacking?: boolean;
  isSwordAttacking?: boolean;
  isPistolShooting?: boolean;
  isRifleShooting?: boolean;
  autoFireActive?: boolean;
  isChargingHeavy?: boolean;
  isUsingWeapon?: boolean;
  rigbyActionAnim?: BotRigbyAnimName | null;
}

/**
 * Selector canónico de estado Rigby2D (12 animaciones) para cualquier bot y arma.
 */
export function resolveBotRigbyAnim(
  bot: BotRigbyAnimStateLike,
  equippedWeaponType: WeaponType | string | null | undefined
): BotRigbyAnimName {
  // 1. Rodada (siempre máxima prioridad de movimiento evasivo)
  if (bot.fsm === PlayerFSMState.Roll || (bot.rollTicks !== undefined && bot.rollTicks > 0)) {
    return 'roll';
  }

  // 2. Lanzamiento de arrojadizo activo (independiente del arma principal equipada)
  if (bot.isThrowing || bot.fsm === PlayerFSMState.ThrowWeapon) {
    return 'throw';
  }

  // 3. Secuencia de acción Rigby2D en curso (reproducción completa desde frame 0 sin cortes)
  if (bot.rigbyActionAnim) {
    return bot.rigbyActionAnim;
  }

  // 4. Ataque / disparo / uso de arma
  const isAttacking =
    bot.fsm === PlayerFSMState.MeleeAttack ||
    bot.fsm === PlayerFSMState.RangedFire ||
    Boolean(bot.isMeleeComboAttacking) ||
    Boolean(bot.isOneHandAttacking) ||
    Boolean(bot.isTwoHandAttacking) ||
    Boolean(bot.isSwordAttacking) ||
    Boolean(bot.isPistolShooting) ||
    Boolean(bot.isRifleShooting) ||
    Boolean(bot.autoFireActive) ||
    Boolean(bot.isChargingHeavy) ||
    Boolean(bot.isUsingWeapon);

  if (isAttacking) {
    return resolveBotRigbyAttackAnim(equippedWeaponType);
  }

  // 4.5. Apuntado activo con arma a distancia (levanta el arma y apunta en vivo incluso quieto o caminando)
  if (
    Boolean(bot.isAiming) &&
    bot.fsm !== PlayerFSMState.KnockedDown &&
    bot.fsm !== PlayerFSMState.GetUp &&
    bot.fsm !== PlayerFSMState.Hitstun &&
    bot.fsm !== PlayerFSMState.Dead &&
    isBotRigbyAimableWeapon(equippedWeaponType)
  ) {
    return resolveBotRigbyAttackAnim(equippedWeaponType);
  }

  // 5. Locomoción
  if (!bot.onGround) {
    return 'jump';
  }

  const speedX = Math.abs(bot.velocityX);
  if (
    speedX >= PLAYER_CONFIG.RUN_THRESHOLD ||
    bot.fsm === PlayerFSMState.Run ||
    bot.fsm === PlayerFSMState.Sprint
  ) {
    return 'run';
  }

  if (bot.isMovingHorizontally || speedX > 8 || bot.fsm === PlayerFSMState.Walk) {
    return 'walk';
  }

  return 'idle';
}

export function getBotRigbyAnimFrames(anim: BotRigbyAnimName): BotRigbyFrameMeta[] {
  return BOT_RIGBY_META.animations[anim] || BOT_RIGBY_META.animations.idle;
}

export function getBotRigbyAnimDurationSec(anim: BotRigbyAnimName): number {
  const frames = getBotRigbyAnimFrames(anim);
  return frames.length / BOT_RIGBY_META.fps;
}

/**
 * Selecciona el índice de frame exacto para una animación Rigby2D según tiempo/progreso.
 * Garantiza reproducción completa desde frame 0 en ataques y ciclos suaves en locomoción.
 */
export function selectBotRigbyFrameIndex(
  anim: BotRigbyAnimName,
  elapsedSec: number,
  options?: {
    rollProgress?: number;
    velocityY?: number;
  }
): number {
  const frames = getBotRigbyAnimFrames(anim);
  const count = frames.length;
  if (count <= 1) return 0;

  if (anim === 'roll') {
    const progress = Math.min(0.9999, Math.max(0, options?.rollProgress ?? (elapsedSec * BOT_RIGBY_META.fps) / count));
    return Math.min(count - 1, Math.floor(progress * count));
  }

  if (anim === 'jump') {
    const vy = options?.velocityY;
    if (vy !== undefined) {
      if (vy < -320) return 0;
      if (vy < -140) return 1;
      if (vy < 40) return 2;
      if (vy < 200) return 3;
      if (vy < 360) return 4;
      return count - 1;
    }
    return Math.min(count - 1, Math.max(0, Math.floor(elapsedSec * BOT_RIGBY_META.fps)));
  }

  // Animaciones de combate (one-shot desde frame 0 hasta el final sin congelarse)
  if (
    anim === 'unarmed' ||
    anim === 'melee1h' ||
    anim === 'melee2h' ||
    anim === 'heavy_hold' ||
    anim === 'shoot1h' ||
    anim === 'shoot2h' ||
    anim === 'throw'
  ) {
    const raw = Math.floor(Math.max(0, elapsedSec) * BOT_RIGBY_META.fps);
    return Math.min(count - 1, raw);
  }

  // Locomoción cíclica: idle, walk, run
  const raw = Math.floor(Math.max(0, elapsedSec) * BOT_RIGBY_META.fps);
  return raw % count;
}

export interface StepBotRigbyActionResult {
  frameIndex: number;
  frame: BotRigbyFrameMeta;
  eventFired: BotRigbyEventKind;
  completed: boolean;
}

/**
 * Avanza una animación de combate Rigby2D un paso dtSec (normalmente 1/60s),
 * reportando el frame actual, si tocó un evento de combate ('impact' | 'fire' | 'release')
 * y si la secuencia completa terminó.
 */
export function stepBotRigbyAction(
  anim: BotRigbyAnimName,
  prevElapsedSec: number,
  dtSec: number,
  alreadyTriggeredEvent: boolean
): { nextElapsedSec: number } & StepBotRigbyActionResult {
  const frames = getBotRigbyAnimFrames(anim);
  const fps = BOT_RIGBY_META.fps;
  const nextElapsedSec = prevElapsedSec + dtSec;
  const rawFrame = Math.floor(nextElapsedSec * fps);
  const completed = rawFrame >= frames.length;
  const frameIndex = Math.min(frames.length - 1, Math.max(0, rawFrame));
  const frame = frames[frameIndex];

  // Si se saltó un frame o estamos en un frame con evento, dispararlo exactamente una vez
  let eventFired: BotRigbyEventKind = null;
  if (!alreadyTriggeredEvent) {
    const prevFrame = Math.max(0, Math.floor(prevElapsedSec * fps));
    const checkEnd = Math.min(frames.length - 1, frameIndex);
    for (let i = prevFrame; i <= checkEnd; i++) {
      if (frames[i].event !== null) {
        eventFired = frames[i].event;
        break;
      }
    }
  }

  return {
    nextElapsedSec,
    frameIndex,
    frame,
    eventFired,
    completed,
  };
}

export interface BotRigbyWeaponTransform {
  showWeapon: boolean;
  handX: number;
  handY: number;
  angleRad: number;
  drawW: number;
  drawH: number;
  offsetX: number;
  offsetY: number;
  drawFistOverlay: boolean;
  fistSize: number;
  handColor: string;
  muzzleLocalX: number;
  muzzleLocalY: number;
}

/**
 * Calcula la transformación exacta de `weapon_socket` en coordenadas locales del luchador
 * (ya dentro del contexto traducido a `(p.x, p.y)` y espejado por `scale(facing, 1)`).
 */
export function computeBotRigbyWeaponTransform(params: {
  slug: BotSpriteSlug;
  anim: BotRigbyAnimName;
  frame: BotRigbyFrameMeta;
  weaponType: WeaponType;
  fsm: PlayerFSMState;
  aimAngle?: number;
  isAiming?: boolean;
  worldTick?: number;
  isHolstered?: boolean;
}): BotRigbyWeaponTransform {
  const botMeta = BOT_RIGBY_META.bots[params.slug];
  const scale = BOT_RIGBY_BASE_SCALE * botMeta.scale;
  const originX = BOT_RIGBY_META.origin[0];
  const originY = BOT_RIGBY_META.origin[1];
  const feetLocalY = getBotRigbyFeetLocalY(params.fsm);

  let handX = (params.frame.hand[0] - originX) * scale;
  let handY = feetLocalY + (params.frame.hand[1] - originY) * scale;

  const grip = getWeaponGripConfig(params.weaponType);
  const isFists = params.weaponType === WeaponType.Fists;
  const showWeapon =
    !isFists &&
    !params.isHolstered &&
    params.anim !== 'roll' &&
    params.anim !== 'unarmed' &&
    params.frame.showWeapon;

  if (grip.shoulderMountY) {
    handY += grip.shoulderMountY * botMeta.scale;
  }
  if (grip.waistMountY) {
    handY += grip.waistMountY * botMeta.scale;
  }

  // Micro-vibración en heavy_hold durante frames de impacto (Chainsaw / Flamethrower / M60)
  if (params.anim === 'heavy_hold' && params.frame.event === 'impact') {
    const vib = grip.chainsawVibration ?? 1.2;
    const tick = params.worldTick ?? 0;
    handX += Math.sin(tick * 2.3) * vib;
    handY += Math.cos(tick * 2.9) * vib;
  }

  const baseAngleRad = (params.frame.angleDeg * Math.PI) / 180;
  const isAimedAnim =
    params.anim === 'shoot1h' ||
    params.anim === 'shoot2h' ||
    params.anim === 'heavy_hold';
  const clampedAim = clampAimAngle(params.aimAngle ?? 0);
  const angleRad = isAimedAnim || Boolean(params.isAiming) ? baseAngleRad + clampedAim : baseAngleRad;

  const wScale = botMeta.scale;
  const drawW = grip.drawW * wScale;
  const drawH = grip.drawH * wScale;
  const offsetX = -grip.gripX * drawW;
  const offsetY = -grip.gripY * drawH;

  // Boca exacta del arma en espacio local (usada para proyectiles y fogonazos)
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);
  const mx = grip.muzzleX * wScale;
  const my = grip.muzzleY * wScale;
  const muzzleLocalX = handX + mx * cosA - my * sinA;
  const muzzleLocalY = handY + mx * sinA + my * cosA;

  return {
    showWeapon,
    handX,
    handY,
    angleRad,
    drawW,
    drawH,
    offsetX,
    offsetY,
    drawFistOverlay: showWeapon && !grip.shoulderMountY,
    fistSize: Math.round(6 * botMeta.scale),
    handColor: botMeta.handColor,
    muzzleLocalX,
    muzzleLocalY,
  };
}

/**
 * Calcula las coordenadas mundiales exactas de la boca del cañón / mano de lanzamiento
 * de un bot Rigby2D para alinear balas, llamas, fogonazos y granadas con el sprite.
 */
export function computeBotRigbyMuzzleWorld(params: {
  slug: BotSpriteSlug;
  bot: Pick<PlayerState, 'x' | 'y' | 'facingRight' | 'aimFacingRight' | 'aimAngle' | 'isAiming' | 'fsm' | 'equippedWeapon' | 'rigbyActionAnim' | 'rigbyActionElapsed' | 'rigbyAnim' | 'rigbyAnimTime'>;
  anim?: BotRigbyAnimName;
  weaponType?: WeaponType;
  worldTick?: number;
}): { x: number; y: number; handWorldX: number; handWorldY: number } {
  const anim = params.anim ?? params.bot.rigbyActionAnim ?? params.bot.rigbyAnim ?? 'shoot2h';
  const isStaticAimHold =
    Boolean(params.bot.isAiming) &&
    params.bot.rigbyActionAnim !== anim &&
    (anim === 'shoot1h' || anim === 'shoot2h' || anim === 'heavy_hold');
  const elapsed = isStaticAimHold
    ? 0
    : params.bot.rigbyActionAnim
    ? (params.bot.rigbyActionElapsed ?? 0)
    : (params.bot.rigbyAnimTime ?? 0);
  const frames = getBotRigbyAnimFrames(anim);
  const frameIdx = selectBotRigbyFrameIndex(anim, elapsed);
  const frame = frames[frameIdx];

  const weaponType = params.weaponType ?? params.bot.equippedWeapon;
  const transform = computeBotRigbyWeaponTransform({
    slug: params.slug,
    anim,
    frame,
    weaponType,
    fsm: params.bot.fsm,
    aimAngle: params.bot.aimAngle ?? 0,
    isAiming: Boolean(params.bot.isAiming),
    worldTick: params.worldTick ?? 0,
  });

  const facingRight = params.bot.aimFacingRight ?? params.bot.facingRight;
  const dir = facingRight ? 1 : -1;

  return {
    x: params.bot.x + dir * transform.muzzleLocalX,
    y: params.bot.y + transform.muzzleLocalY,
    handWorldX: params.bot.x + dir * transform.handX,
    handWorldY: params.bot.y + transform.handY,
  };
}

export interface RenderBotRigbyParams {
  ctx: CanvasRenderingContext2D;
  slug: BotSpriteSlug;
  bot: PlayerState;
  weaponImages: Partial<Record<WeaponType, HTMLImageElement>>;
  worldTick: number;
  isRolling: boolean;
  rollProgress: number;
  isHolstered?: boolean;
  overrideWeaponType?: WeaponType;
}

/**
 * Renderiza el frame Rigby2D del bot alineado a sus pies (`origin: [74, 112]`)
 * + el arma real en `weapon_socket` + el puño pixel-art cerrado encima del mango.
 * Retorna true si el atlas ya estaba cargado y se dibujó; false mientras carga.
 */
export function renderBotRigby(params: RenderBotRigbyParams): boolean {
  const { ctx, slug, bot, weaponImages, worldTick, isRolling, rollProgress, isHolstered } = params;
  const sheetImg = getBotRigbySheetImage(slug);
  if (!sheetImg || !sheetImg.complete || sheetImg.naturalWidth <= 0) {
    return false;
  }

  const botMeta = BOT_RIGBY_META.bots[slug];
  if (!botMeta) return false;

  const anim: BotRigbyAnimName = isRolling
    ? 'roll'
    : resolveBotRigbyAnim(bot, bot.equippedWeapon);
  const frames = getBotRigbyAnimFrames(anim);
  const isStaticAimHold =
    Boolean(bot.isAiming) &&
    bot.rigbyActionAnim !== anim &&
    (anim === 'shoot1h' || anim === 'shoot2h' || anim === 'heavy_hold');
  const elapsedSec = isStaticAimHold
    ? 0
    : bot.rigbyActionAnim === anim
    ? (bot.rigbyActionElapsed ?? 0)
    : (bot.rigbyAnimTime ?? 0);

  const frameIdx = selectBotRigbyFrameIndex(anim, elapsedSec, {
    rollProgress,
    velocityY: bot.velocityY,
  });
  const frame = frames[frameIdx];

  const scale = BOT_RIGBY_BASE_SCALE * botMeta.scale;
  const originX = BOT_RIGBY_META.origin[0];
  const originY = BOT_RIGBY_META.origin[1];
  const feetLocalY = getBotRigbyFeetLocalY(bot.fsm);

  const [sx, sy, sw, sh] = frame.rect;
  const destX = -originX * scale;
  const destY = feetLocalY - originY * scale;
  const destW = sw * scale;
  const destH = sh * scale;

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  ctx.save();

  // Transformaciones de postura física para derribo / levantarse / agachado
  if (bot.fsm === PlayerFSMState.KnockedDown) {
    ctx.translate(0, feetLocalY - 12);
    ctx.rotate(-Math.PI / 2);
    ctx.translate(0, -(feetLocalY - 12));
  } else if (bot.fsm === PlayerFSMState.GetUp) {
    const remaining = Math.max(0, bot.getUpTicks);
    const progress = Math.min(1, Math.max(0, 1 - remaining / 16));
    const angle = (-Math.PI / 2) * (1 - progress);
    ctx.translate(0, feetLocalY - 12);
    ctx.rotate(angle);
    ctx.translate(0, -(feetLocalY - 12));
  } else if (bot.fsm === PlayerFSMState.Crouch && !isRolling) {
    ctx.translate(0, feetLocalY);
    ctx.scale(1.04, 0.84);
    ctx.translate(0, -feetLocalY);
  }

  // 1. Cuerpo Rigby2D pixel-perfect alineado a origin [74, 112]
  ctx.drawImage(sheetImg, sx, sy, sw, sh, destX, destY, destW, destH);

  // 2. Arma real montada en weapon_socket (`frame.hand` + `frame.angleDeg` + `aimAngle`)
  const displayWeapon =
    params.overrideWeaponType ??
    (anim === 'throw' && bot.rigbyThrowWeaponType ? bot.rigbyThrowWeaponType : bot.equippedWeapon);

  if (displayWeapon !== WeaponType.Fists) {
    const weaponImg = weaponImages[displayWeapon];
    if (weaponImg && weaponImg.complete && weaponImg.naturalWidth > 0) {
      const wt = computeBotRigbyWeaponTransform({
        slug,
        anim,
        frame,
        weaponType: displayWeapon,
        fsm: bot.fsm,
        aimAngle: bot.aimAngle ?? 0,
        isAiming: Boolean(bot.isAiming),
        worldTick,
        isHolstered,
      });

      if (wt.showWeapon) {
        ctx.save();
        ctx.translate(wt.handX, wt.handY);
        ctx.rotate(wt.angleRad);
        ctx.drawImage(weaponImg, wt.offsetX, wt.offsetY, wt.drawW, wt.drawH);
        ctx.restore();

        // 3. Puño pixel-art cerrado encima del mango para agarre real (omitido en armas al hombro como Bazooka)
        if (wt.drawFistOverlay) {
          const fistSize = wt.fistSize;
          const fx = Math.round(wt.handX - fistSize / 2);
          const fy = Math.round(wt.handY - fistSize / 2);
          ctx.fillStyle = '#000000';
          ctx.fillRect(fx - 1, fy - 1, fistSize + 2, fistSize + 2);
          ctx.fillStyle = wt.handColor;
          ctx.fillRect(fx, fy, fistSize, fistSize);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
          ctx.fillRect(fx + 1, fy + 1, Math.max(2, fistSize - 2), 1);
        }

        // 4. Puntero táctico unificado (bolita amarilla / cian en Láser / roja en Sniper-Bengala)
        if (Boolean(bot.isAiming) && isBotRigbyAimableWeapon(displayWeapon)) {
          renderAimPointer(
            ctx,
            displayWeapon,
            wt.muzzleLocalX,
            wt.muzzleLocalY,
            clampAimAngle(bot.aimAngle ?? 0)
          );
        }
      }
    }
  }

  ctx.restore();
  ctx.imageSmoothingEnabled = prevSmooth;
  return true;
}

/**
 * Dibuja al bot Rigby2D derribado / KO usando su propio atlas Rigby2D (frame 0 de idle).
 */
export function renderDeadBotRigby(
  ctx: CanvasRenderingContext2D,
  slug: BotSpriteSlug
): boolean {
  const sheetImg = getBotRigbySheetImage(slug);
  if (!sheetImg || !sheetImg.complete || sheetImg.naturalWidth <= 0) {
    return false;
  }
  const botMeta = BOT_RIGBY_META.bots[slug];
  if (!botMeta) return false;
  const frame = BOT_RIGBY_META.animations.idle[0];
  const scale = BOT_RIGBY_BASE_SCALE * botMeta.scale;
  const originX = BOT_RIGBY_META.origin[0];
  const originY = BOT_RIGBY_META.origin[1];
  const [sx, sy, sw, sh] = frame.rect;

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    sheetImg,
    sx,
    sy,
    sw,
    sh,
    -originX * scale,
    34 - originY * scale,
    sw * scale,
    sh * scale
  );
  ctx.imageSmoothingEnabled = prevSmooth;
  return true;
}
