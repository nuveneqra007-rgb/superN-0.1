// =============================================================
// WeaponFireSystem.ts — Motor unificado de disparo y balística
// Centraliza generación de proyectiles (balas, perdigones,
// cohetes de Bazooka, granadas de lanzador, llamas, láser y flechas)
// y dispara el perfil sonoro correspondiente al arma.
// =============================================================

import { GrenadeType } from './GrenadeSystem';
import { sounds } from './SoundEffects';
import {
  WeaponBallisticType,
  WeaponType,
  getWeapon,
  getWeaponBallisticType,
  getWeaponSoundProfile,
} from './WeaponData';
import { computeBowChargeMetrics } from './WeaponKinematics';

export interface FiredProjectileSpec {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  onFireDuration: number;
  explosionRadius: number;
  shooterId: number;
  weaponType: WeaponType;
  pelletCount: number;
  lifeTicks: number;
  maxLifeTicks: number;
  color: string;
  ballisticType?: WeaponBallisticType;
  gravity?: number;
  isRocket?: boolean;
  isLaser?: boolean;
  isFlame?: boolean;
  isArrow?: boolean;
  isFlare?: boolean;
  isGrenade?: boolean;
  isLauncherRound?: boolean;
  grenadeType?: GrenadeType;
  rotation?: number;
  rotationSpeed?: number;
  pierceRemaining?: number;
  hitFighterIds?: number[];
  lifestealRatio?: number;
  isStealth?: boolean;
  knockbackOverrideX?: number;
  armorPierceRatio?: number;
  burnDamagePerTick?: number;
  maxBounces?: number;
  bounceCount?: number;
  stunTicks?: number;
  bowChargeRatio?: number;
}

export interface FireWeaponParams {
  weaponType: WeaponType;
  shooterId: number;
  muzzleX: number;
  muzzleY: number;
  dir: 1 | -1;
  damageMultiplier: number;
  nextEntityId: () => number;
  bulletColor?: string;
  aimAngle?: number;
  bowChargeTicks?: number;
}

export interface FireWeaponResult {
  projectiles: FiredProjectileSpec[];
  ballisticType: WeaponBallisticType;
  recoilForce: number;
  screenShake: number;
  sparkColor: string;
  sparkCount: number;
}

/**
 * Crea los proyectiles y dispara el sonido correcto para cualquier WeaponType.
 */
export function fireWeaponProjectiles(params: FireWeaponParams): FireWeaponResult {
  const {
    weaponType,
    shooterId,
    muzzleX,
    muzzleY,
    dir,
    damageMultiplier,
    nextEntityId,
    bulletColor,
  } = params;

  const wpn = getWeapon(weaponType);
  const ballisticType = getWeaponBallisticType(weaponType);
  const soundProfile = getWeaponSoundProfile(weaponType);

  sounds.playWeaponSound(soundProfile);

  const projectiles: FiredProjectileSpec[] = [];
  const totalDamage = (wpn.damage || 15) * damageMultiplier;
  const baseAim = params.aimAngle || 0;

  if (ballisticType === 'rocket') {
    const speed = wpn.projectileSpeed || 480;
    const rocketDamage = Math.max(65, wpn.damage || 65) * damageMultiplier;
    projectiles.push({
      id: nextEntityId(),
      x: muzzleX,
      y: muzzleY,
      vx: dir * speed * Math.cos(baseAim),
      vy: speed * Math.sin(baseAim),
      damage: rocketDamage,
      onFireDuration: wpn.onFireDuration || 120,
      explosionRadius: wpn.explosionRadius || 65,
      shooterId,
      weaponType,
      pelletCount: 1,
      lifeTicks: 0,
      maxLifeTicks: 130,
      color: '#f97316',
      ballisticType,
      isRocket: true,
      rotation: dir > 0 ? baseAim : Math.PI - baseAim,
    });

    return {
      projectiles,
      ballisticType,
      recoilForce: 115,
      screenShake: 9,
      sparkColor: '#fb923c',
      sparkCount: 14,
    };
  }

  const clampForwardAngle = (rad: number): number =>
    Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, rad));

  if (ballisticType === 'grenade_launcher') {
    const speed = wpn.projectileSpeed || 540;
    const launchAngle = clampForwardAngle(baseAim - 0.28);
    projectiles.push({
      id: nextEntityId(),
      x: muzzleX,
      y: muzzleY,
      vx: dir * speed * Math.cos(launchAngle),
      vy: speed * Math.sin(launchAngle),
      damage: totalDamage,
      onFireDuration: wpn.onFireDuration || 0,
      explosionRadius: wpn.explosionRadius || 55,
      shooterId,
      weaponType,
      pelletCount: 1,
      lifeTicks: 0,
      maxLifeTicks: 110,
      color: '#22c55e',
      ballisticType,
      gravity: 540,
      isGrenade: false,
      isLauncherRound: true,
      rotation: 0,
    });

    return {
      projectiles,
      ballisticType,
      recoilForce: 80,
      screenShake: 7,
      sparkColor: '#fde047',
      sparkCount: 8,
    };
  }

  if (ballisticType === 'flame_stream') {
    // Chorro denso de llamas siguiendo θ hasta ~50px de alcance real
    const flameCount = 2;
    const speed = 215;
    const flamePalette = ['#ef4444', '#f97316', '#fb923c', '#facc15', '#fef08a'];
    for (let i = 0; i < flameCount; i++) {
      const coneNorm = flameCount > 1 ? i / (flameCount - 1) - 0.5 : 0;
      const jitter = (Math.random() - 0.5) * 0.08;
      const angle = clampForwardAngle(baseAim + coneNorm * 0.16 + jitter);
      const spd = speed * (0.9 + Math.random() * 0.18);
      projectiles.push({
        id: nextEntityId(),
        x: muzzleX + dir * (2 + Math.random() * 4),
        y: muzzleY + (Math.random() - 0.5) * 4,
        vx: dir * spd * Math.cos(angle),
        vy: spd * Math.sin(angle) - 8 - Math.random() * 10,
        damage: 1.5 * damageMultiplier,
        onFireDuration: wpn.onFireDuration || 180,
        burnDamagePerTick: 5 / 60,
        explosionRadius: 0,
        shooterId,
        weaponType,
        pelletCount: flameCount,
        lifeTicks: 0,
        maxLifeTicks: 14,
        color: flamePalette[(i + Math.floor(Math.random() * 3)) % flamePalette.length],
        ballisticType,
        isFlame: true,
        stunTicks: 2,
      });
    }

    return {
      projectiles,
      ballisticType,
      recoilForce: 8,
      screenShake: 2,
      sparkColor: '#f97316',
      sparkCount: 5,
    };
  }

  if (ballisticType === 'laser_beam') {
    const speed = wpn.projectileSpeed || 1650;
    projectiles.push({
      id: nextEntityId(),
      x: muzzleX,
      y: muzzleY,
      vx: dir * speed * Math.cos(baseAim),
      vy: speed * Math.sin(baseAim),
      damage: (wpn.damage || 2) * damageMultiplier,
      onFireDuration: 0,
      explosionRadius: 0,
      shooterId,
      weaponType,
      pelletCount: 1,
      lifeTicks: 0,
      maxLifeTicks: 24,
      color: '#22d3ee',
      ballisticType,
      isLaser: true,
      stunTicks: 2,
    });

    return {
      projectiles,
      ballisticType,
      recoilForce: 6,
      screenShake: 1.5,
      sparkColor: '#67e8f9',
      sparkCount: 4,
    };
  }

  if (ballisticType === 'arrow') {
    const bowMetrics = computeBowChargeMetrics(params.bowChargeTicks ?? 10);
    const speed = bowMetrics.projectileSpeed;
    const arrowAngle = clampForwardAngle(baseAim - 0.06);
    projectiles.push({
      id: nextEntityId(),
      x: muzzleX,
      y: muzzleY,
      vx: dir * speed * Math.cos(arrowAngle),
      vy: speed * Math.sin(arrowAngle),
      damage: bowMetrics.damage * damageMultiplier,
      onFireDuration: 0,
      explosionRadius: 0,
      shooterId,
      weaponType,
      pelletCount: 1,
      lifeTicks: 0,
      maxLifeTicks: 95,
      color: '#fde68a',
      ballisticType,
      gravity: 300,
      isArrow: true,
      isStealth: true,
      bowChargeRatio: bowMetrics.chargeRatio,
    });

    return {
      projectiles,
      ballisticType,
      recoilForce: 10,
      screenShake: 1.5 + bowMetrics.chargeRatio * 2,
      sparkColor: '#fef3c7',
      sparkCount: 0,
    };
  }

  // Pistola de bengalas: proyectil luminoso en arco que incendia (10 DMG/s × 5s = 300f)
  if (ballisticType === 'flare') {
    const speed = wpn.projectileSpeed || 540;
    const flareAngle = clampForwardAngle(baseAim - 0.08);
    projectiles.push({
      id: nextEntityId(),
      x: muzzleX,
      y: muzzleY,
      vx: dir * speed * Math.cos(flareAngle),
      vy: speed * Math.sin(flareAngle),
      damage: (wpn.damage || 5) * damageMultiplier,
      onFireDuration: wpn.onFireDuration || 300,
      burnDamagePerTick: 10 / 60,
      explosionRadius: 0,
      shooterId,
      weaponType,
      pelletCount: 1,
      lifeTicks: 0,
      maxLifeTicks: 90,
      color: '#ef4444',
      ballisticType,
      gravity: 220,
      isFlare: true,
    });

    return {
      projectiles,
      ballisticType,
      recoilForce: 28,
      screenShake: 3,
      sparkColor: '#ef4444',
      sparkCount: 10,
    };
  }

  // Escopetas: abanico real de 6 perdigones y corto alcance
  if (ballisticType === 'pellet_spread') {
    const count = Math.max(6, wpn.pelletCount || 6);
    const isSawedOff = weaponType === WeaponType.SawedOff;
    const isDark = weaponType === WeaponType.DarkShotgun;
    const spreadDeg = isSawedOff ? 24 : isDark ? 18 : 16;
    const spreadRad = (spreadDeg * Math.PI) / 180;
    const maxLife = isSawedOff ? 16 : isDark ? 19 : 18;
    const baseSpeed = wpn.projectileSpeed || 680;
    const pelletDamage = (isSawedOff ? 15 : 10) * damageMultiplier;

    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) - 0.5 : 0;
      const jitter = ((Math.random() - 0.5) * 3 * Math.PI) / 180;
      const angle = clampForwardAngle(baseAim + t * spreadRad + jitter);
      const spd = baseSpeed * (0.92 + Math.random() * 0.16);

      projectiles.push({
        id: nextEntityId(),
        x: muzzleX,
        y: muzzleY,
        vx: dir * spd * Math.cos(angle),
        vy: spd * Math.sin(angle),
        damage: pelletDamage,
        onFireDuration: 0,
        explosionRadius: 0,
        shooterId,
        weaponType,
        pelletCount: count,
        lifeTicks: 0,
        maxLifeTicks: maxLife,
        color: '#fb923c',
        ballisticType,
        lifestealRatio: isDark ? 0.5 : undefined,
        knockbackOverrideX: isSawedOff ? 290 : undefined,
      });
    }

    return {
      projectiles,
      ballisticType,
      recoilForce: isSawedOff ? 95 : 75,
      screenShake: 7,
      sparkColor: '#fbbf24',
      sparkCount: 10,
    };
  }

  // Balas convencionales, silenciadas, Magnum (perfora 2) y Francotirador (perfora a todos)
  const count = wpn.pelletCount || 1;
  const baseSpeed =
    ballisticType === 'sniper_pierce'
      ? wpn.projectileSpeed || 1500
      : wpn.projectileSpeed || 900;
  const maxLife = 65;
  const isStealth =
    ballisticType === 'silenced_bullet' ||
    weaponType === WeaponType.SilencedPistol ||
    weaponType === WeaponType.SilencedUzi ||
    Boolean(wpn.isStealth);
  const pierceRemaining =
    weaponType === WeaponType.Magnum
      ? 2
      : ballisticType === 'sniper_pierce' || weaponType === WeaponType.Sniper
      ? 99
      : undefined;
  const isHeavyCaliber =
    weaponType === WeaponType.Magnum || weaponType === WeaponType.Revolver;
  const isRifleCaliber =
    weaponType === WeaponType.Assault ||
    weaponType === WeaponType.Rifle ||
    weaponType === WeaponType.Carbine ||
    weaponType === WeaponType.M60;
  const projColor = isStealth
    ? '#cbd5e1'
    : ballisticType === 'sniper_pierce'
    ? '#e2e8f0'
    : isHeavyCaliber
    ? '#fde68a'
    : isRifleCaliber
    ? '#f59e0b'
    : '#fbbf24';
  void bulletColor;

  for (let i = 0; i < count; i++) {
    const spreadAngle = ((Math.random() - 0.5) * ((wpn.accuracyDeg || 3) * Math.PI)) / 180;
    const finalAngle = clampForwardAngle(baseAim + spreadAngle);
    projectiles.push({
      id: nextEntityId(),
      x: muzzleX,
      y: muzzleY,
      vx: dir * baseSpeed * Math.cos(finalAngle),
      vy: baseSpeed * Math.sin(finalAngle),
      damage: totalDamage / count,
      onFireDuration: wpn.onFireDuration || 0,
      explosionRadius: wpn.explosionRadius || 0,
      shooterId,
      weaponType,
      pelletCount: count,
      lifeTicks: 0,
      maxLifeTicks: maxLife,
      color: projColor,
      ballisticType,
      pierceRemaining,
      hitFighterIds: pierceRemaining ? [] : undefined,
      isStealth,
    });
  }

  const recoilForce =
    ballisticType === 'sniper_pierce'
      ? 95
      : soundProfile === 'magnum'
      ? 65
      : soundProfile === 'rifle'
      ? 45
      : 25;

  const screenShake = Math.min(10, Math.max(2, (wpn.damage || 15) / 5));

  return {
    projectiles,
    ballisticType,
    recoilForce,
    screenShake,
    sparkColor: isStealth ? '#cbd5e1' : '#fbbf24',
    sparkCount: isStealth ? 2 : 7,
  };
}
