// =============================================================
// feelConfig.ts — Calibración de Feel Superfighters (Fase F7.2–F7.3)
// Hitstop por calibre, retroceso direccional de cámara, remate KO
// y reacción visual de golpe (flinch).
// =============================================================

import { WeaponType } from '../WeaponData';

export interface CameraKick {
  kickX: number;
  kickY: number;
  shake: number;
}

export interface HitStopCalibration {
  hitStopTicks: number;
  koSlowMoTicks: number;
  extraShake: number;
}

export interface FlinchTransform {
  tiltRad: number;
  offsetX: number;
  showWhiteFlash: boolean;
}

/**
 * Calcula el tirón direccional de cámara (en sentido opuesto al disparo)
 * y la sacudida calibrada según el calibre del arma.
 */
export function computeFirearmCameraKick(
  weaponType: WeaponType | string,
  dir: 1 | -1,
  aimAngleRad: number,
  isSantaHeavyArsenal = false
): CameraKick {
  let magnitude = 2.6;
  let shake = 2.5;

  switch (weaponType) {
    case WeaponType.SilencedPistol:
    case WeaponType.SilencedUzi:
    case WeaponType.Bow:
      magnitude = 1.1;
      shake = 1.0;
      break;
    case WeaponType.Uzi:
    case WeaponType.SMG:
    case WeaponType.MP50:
    case WeaponType.MachinePistol:
    case WeaponType.Flamethrower:
      magnitude = 1.8;
      shake = 1.8;
      break;
    case WeaponType.Pistol:
    case WeaponType.Pistol45:
    case WeaponType.Assault:
    case WeaponType.Carbine:
    case WeaponType.Rifle:
    case WeaponType.TommyGun:
    case WeaponType.Lazer:
      magnitude = 2.8;
      shake = 2.6;
      break;
    case WeaponType.Revolver:
    case WeaponType.Magnum:
    case WeaponType.FlareGun:
    case WeaponType.M60:
      magnitude = 4.6;
      shake = 4.5;
      break;
    case WeaponType.Shotgun:
    case WeaponType.SawedOff:
    case WeaponType.DarkShotgun:
    case WeaponType.Sniper:
    case WeaponType.GLauncher:
      magnitude = 6.5;
      shake = 6.2;
      break;
    case WeaponType.Bazooka:
      magnitude = 9.2;
      shake = 9.0;
      break;
    default:
      magnitude = 2.4;
      shake = 2.2;
      break;
  }

  // Heavy Arsenal (Santaclo): disparo más firme y controlado (-25% kick)
  const controlMult = isSantaHeavyArsenal ? 0.75 : 1.0;
  const effMag = magnitude * controlMult;

  const shotCos = Math.cos(aimAngleRad) * dir;
  const shotSin = Math.sin(aimAngleRad);

  return {
    kickX: -shotCos * effMag,
    kickY: -shotSin * effMag * 0.65,
    shake: shake * controlMult,
  };
}

/**
 * Calibra el hitstop (freeze seco de impacto) para que las ráfagas rápidas
 * no traben el ritmo, mientras escopetas/Magnum/Sniper/remates/KO golpean seco.
 */
export function computeCalibratedHitStop(params: {
  weaponType?: WeaponType | string;
  isKO: boolean;
  isHeavyOrFinisher?: boolean;
  isRapidFire?: boolean;
}): HitStopCalibration {
  if (params.isKO) {
    return {
      hitStopTicks: 6,
      koSlowMoTicks: 18,
      extraShake: 10,
    };
  }

  if (params.isHeavyOrFinisher) {
    return {
      hitStopTicks: 4,
      koSlowMoTicks: 0,
      extraShake: 4,
    };
  }

  const wt = params.weaponType;
  if (
    params.isRapidFire ||
    wt === WeaponType.Uzi ||
    wt === WeaponType.SilencedUzi ||
    wt === WeaponType.SMG ||
    wt === WeaponType.MP50 ||
    wt === WeaponType.MachinePistol ||
    wt === WeaponType.Flamethrower
  ) {
    return {
      hitStopTicks: 1,
      koSlowMoTicks: 0,
      extraShake: 0,
    };
  }

  if (
    wt === WeaponType.Shotgun ||
    wt === WeaponType.SawedOff ||
    wt === WeaponType.DarkShotgun ||
    wt === WeaponType.Magnum ||
    wt === WeaponType.Sniper ||
    wt === WeaponType.Bazooka ||
    wt === WeaponType.GLauncher
  ) {
    return {
      hitStopTicks: 4,
      koSlowMoTicks: 0,
      extraShake: 3,
    };
  }

  return {
    hitStopTicks: 2,
    koSlowMoTicks: 0,
    extraShake: 0,
  };
}

/**
 * Calcula la inclinación y desplazamiento visual del torso al recibir un impacto (flinch),
 * sin modificar la hitbox física.
 */
export function computeFlinchTransform(params: {
  hitstunTicks: number;
  hitFlashTicks: number;
  facingRight: boolean;
  lastHitDir?: number;
}): FlinchTransform {
  const showWhiteFlash = params.hitFlashTicks > 0;
  if (params.hitstunTicks <= 0 && params.hitFlashTicks <= 0) {
    return { tiltRad: 0, offsetX: 0, showWhiteFlash: false };
  }

  const intensity = Math.min(1, Math.max(params.hitstunTicks / 12, params.hitFlashTicks / 3));
  // Dirección visual en espacio local del luchador (ya espejado si mira a la izquierda)
  const worldPush = params.lastHitDir || (params.facingRight ? -1 : 1);
  const localPush = params.facingRight ? worldPush : -worldPush;

  return {
    tiltRad: localPush * 0.19 * intensity, // hasta ~11 grados secos hacia atrás
    offsetX: localPush * 4.0 * intensity,
    showWhiteFlash,
  };
}
