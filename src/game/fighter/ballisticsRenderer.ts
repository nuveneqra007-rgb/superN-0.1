// ==============================================================================
// ballisticsRenderer.ts — Proyectiles y Fogonazos Balísticos Realistas 2D
// Estilo pixel-art seco Superfighters Deluxe: cero shadowBlur, cero ctx.filter,
// cero balas neón/arcoíris. Paleta cálida/metálica calibrada por calibre real.
// ==============================================================================

import { WeaponBallisticType, WeaponType } from '../WeaponData';

export type BallisticVisualClass =
  | 'light_tracer'
  | 'silenced_tracer'
  | 'rifle_tracer'
  | 'heavy_caliber'
  | 'pellet'
  | 'sniper_supersonic'
  | 'flame'
  | 'rocket'
  | 'launcher_round'
  | 'flare'
  | 'arrow'
  | 'laser';

export interface BallisticVisualStyle {
  visualClass: BallisticVisualClass;
  tipColor: string;
  bodyColor: string;
  trailColor: string;
  length: number;
  thickness: number;
  trailLength: number;
  muzzleCoreColor: string;
  muzzleSpikeColor: string;
  muzzleOuterColor: string;
  muzzleScale: number;
  smokePuff: boolean;
}

export interface BallisticProjectileLike {
  x: number;
  y: number;
  vx: number;
  vy: number;
  weaponType: WeaponType;
  lifeTicks: number;
  maxLifeTicks: number;
  ballisticType?: WeaponBallisticType;
  isRocket?: boolean;
  isLaser?: boolean;
  isFlame?: boolean;
  isArrow?: boolean;
  isFlare?: boolean;
  isLauncherRound?: boolean;
  isStealth?: boolean;
}

export interface MuzzleFlashEffect {
  x: number;
  y: number;
  angle: number;
  facingRight: boolean;
  weaponType: WeaponType;
  lifeTicks: number;
  maxLifeTicks: number;
  seed: number;
}

export const MAX_MUZZLE_FLASHES = 24;
export const READABILITY_OUTLINE_COLOR = '#09090b';

const LIGHT_TRACER_STYLE: BallisticVisualStyle = {
  visualClass: 'light_tracer',
  tipColor: '#fffbeb',
  bodyColor: '#fbbf24',
  trailColor: 'rgba(245, 158, 11, 0.35)',
  length: 8,
  thickness: 2,
  trailLength: 10,
  muzzleCoreColor: '#fffbeb',
  muzzleSpikeColor: '#fbbf24',
  muzzleOuterColor: '#ea580c',
  muzzleScale: 0.95,
  smokePuff: true,
};

const SILENCED_TRACER_STYLE: BallisticVisualStyle = {
  visualClass: 'silenced_tracer',
  tipColor: '#f8fafc',
  bodyColor: '#cbd5e1',
  trailColor: 'rgba(203, 213, 225, 0.24)',
  length: 7,
  thickness: 1.8,
  trailLength: 7,
  muzzleCoreColor: '#f8fafc',
  muzzleSpikeColor: '#cbd5e1',
  muzzleOuterColor: '#a1a1aa',
  muzzleScale: 0.35,
  smokePuff: true,
};

const RIFLE_TRACER_STYLE: BallisticVisualStyle = {
  visualClass: 'rifle_tracer',
  tipColor: '#ffffff',
  bodyColor: '#f59e0b',
  trailColor: 'rgba(226, 232, 240, 0.30)',
  length: 12,
  thickness: 2.2,
  trailLength: 18,
  muzzleCoreColor: '#fffbeb',
  muzzleSpikeColor: '#fbbf24',
  muzzleOuterColor: '#ea580c',
  muzzleScale: 1.2,
  smokePuff: true,
};

const HEAVY_CALIBER_STYLE: BallisticVisualStyle = {
  visualClass: 'heavy_caliber',
  tipColor: '#ffffff',
  bodyColor: '#fde68a',
  trailColor: 'rgba(251, 191, 36, 0.34)',
  length: 10,
  thickness: 2.8,
  trailLength: 13,
  muzzleCoreColor: '#fffbeb',
  muzzleSpikeColor: '#fbbf24',
  muzzleOuterColor: '#ea580c',
  muzzleScale: 1.15,
  smokePuff: true,
};

const PELLET_STYLE: BallisticVisualStyle = {
  visualClass: 'pellet',
  tipColor: '#fff7ed',
  bodyColor: '#fb923c',
  trailColor: 'rgba(251, 146, 60, 0.34)',
  length: 5,
  thickness: 2,
  trailLength: 7,
  muzzleCoreColor: '#fffbeb',
  muzzleSpikeColor: '#fbbf24',
  muzzleOuterColor: '#ea580c',
  muzzleScale: 1.45,
  smokePuff: true,
};

const SNIPER_SUPERSONIC_STYLE: BallisticVisualStyle = {
  visualClass: 'sniper_supersonic',
  tipColor: '#ffffff',
  bodyColor: '#e2e8f0',
  trailColor: 'rgba(226, 232, 240, 0.42)',
  length: 16,
  thickness: 2.4,
  trailLength: 34,
  muzzleCoreColor: '#fffbeb',
  muzzleSpikeColor: '#fbbf24',
  muzzleOuterColor: '#ea580c',
  muzzleScale: 1.35,
  smokePuff: true,
};

const FLAME_STYLE: BallisticVisualStyle = {
  visualClass: 'flame',
  tipColor: '#fef08a',
  bodyColor: '#f97316',
  trailColor: 'rgba(220, 38, 38, 0.45)',
  length: 10,
  thickness: 6,
  trailLength: 12,
  muzzleCoreColor: '#fef08a',
  muzzleSpikeColor: '#f97316',
  muzzleOuterColor: '#dc2626',
  muzzleScale: 0.75,
  smokePuff: false,
};

const ROCKET_STYLE: BallisticVisualStyle = {
  visualClass: 'rocket',
  tipColor: '#991b1b',
  bodyColor: '#475569',
  trailColor: 'rgba(148, 163, 184, 0.45)',
  length: 16,
  thickness: 6,
  trailLength: 14,
  muzzleCoreColor: '#fffbeb',
  muzzleSpikeColor: '#fbbf24',
  muzzleOuterColor: '#ea580c',
  muzzleScale: 1.4,
  smokePuff: true,
};

const LAUNCHER_ROUND_STYLE: BallisticVisualStyle = {
  visualClass: 'launcher_round',
  tipColor: '#d97706',
  bodyColor: '#374151',
  trailColor: 'rgba(148, 163, 184, 0.38)',
  length: 10,
  thickness: 6,
  trailLength: 10,
  muzzleCoreColor: '#fffbeb',
  muzzleSpikeColor: '#fbbf24',
  muzzleOuterColor: '#ea580c',
  muzzleScale: 1.15,
  smokePuff: true,
};

const FLARE_STYLE: BallisticVisualStyle = {
  visualClass: 'flare',
  tipColor: '#fff1f2',
  bodyColor: '#ef4444',
  trailColor: 'rgba(239, 68, 68, 0.36)',
  length: 8,
  thickness: 4,
  trailLength: 12,
  muzzleCoreColor: '#fff1f2',
  muzzleSpikeColor: '#f97316',
  muzzleOuterColor: '#dc2626',
  muzzleScale: 0.9,
  smokePuff: true,
};

const ARROW_STYLE: BallisticVisualStyle = {
  visualClass: 'arrow',
  tipColor: '#e2e8f0',
  bodyColor: '#92400e',
  trailColor: 'rgba(248, 250, 252, 0.25)',
  length: 16,
  thickness: 2,
  trailLength: 6,
  muzzleCoreColor: '#fffbeb',
  muzzleSpikeColor: '#fbbf24',
  muzzleOuterColor: '#ea580c',
  muzzleScale: 0,
  smokePuff: false,
};

const LASER_STYLE: BallisticVisualStyle = {
  visualClass: 'laser',
  tipColor: '#ffffff',
  bodyColor: '#dc2626',
  trailColor: 'rgba(34, 211, 238, 0.55)',
  length: 26,
  thickness: 3,
  trailLength: 10,
  muzzleCoreColor: '#ffffff',
  muzzleSpikeColor: '#22d3ee',
  muzzleOuterColor: '#dc2626',
  muzzleScale: 0.65,
  smokePuff: false,
};

/**
 * Resuelve el perfil balístico visual realista para cualquier WeaponType.
 * Garantiza que ningún arma de fuego estándar utilice colores neón o arcoíris.
 */
export function getBallisticVisualStyle(weaponType: WeaponType): BallisticVisualStyle {
  switch (weaponType) {
    case WeaponType.SilencedPistol:
    case WeaponType.SilencedUzi:
      return SILENCED_TRACER_STYLE;

    case WeaponType.Pistol:
    case WeaponType.Pistol45:
    case WeaponType.Uzi:
    case WeaponType.MachinePistol:
    case WeaponType.SMG:
    case WeaponType.MP50:
    case WeaponType.TommyGun:
      return LIGHT_TRACER_STYLE;

    case WeaponType.Assault:
    case WeaponType.Rifle:
    case WeaponType.Carbine:
    case WeaponType.M60:
      return RIFLE_TRACER_STYLE;

    case WeaponType.Revolver:
    case WeaponType.Magnum:
      return HEAVY_CALIBER_STYLE;

    case WeaponType.Shotgun:
    case WeaponType.SawedOff:
    case WeaponType.DarkShotgun:
      return PELLET_STYLE;

    case WeaponType.Sniper:
      return SNIPER_SUPERSONIC_STYLE;

    case WeaponType.Flamethrower:
      return FLAME_STYLE;

    case WeaponType.Bazooka:
      return ROCKET_STYLE;

    case WeaponType.GLauncher:
      return LAUNCHER_ROUND_STYLE;

    case WeaponType.FlareGun:
      return FLARE_STYLE;

    case WeaponType.Bow:
      return ARROW_STYLE;

    case WeaponType.Lazer:
      return LASER_STYLE;

    default:
      return LIGHT_TRACER_STYLE;
  }
}

export function spawnMuzzleFlash(
  flashes: MuzzleFlashEffect[],
  params: {
    x: number;
    y: number;
    angle: number;
    facingRight: boolean;
    weaponType: WeaponType;
    maxFlashes?: number;
  }
): void {
  const style = getBallisticVisualStyle(params.weaponType);
  if (style.muzzleScale <= 0) return;

  const limit = params.maxFlashes ?? MAX_MUZZLE_FLASHES;
  if (flashes.length >= limit) {
    flashes.shift();
  }

  flashes.push({
    x: params.x,
    y: params.y,
    angle: params.angle,
    facingRight: params.facingRight,
    weaponType: params.weaponType,
    lifeTicks: 0,
    maxLifeTicks: style.visualClass === 'silenced_tracer' ? 1 : 2,
    seed: Math.floor(Math.random() * 1000),
  });
}

export function stepMuzzleFlashes(flashes: MuzzleFlashEffect[]): void {
  for (let i = flashes.length - 1; i >= 0; i--) {
    flashes[i].lifeTicks += 1;
    if (flashes[i].lifeTicks >= flashes[i].maxLifeTicks) {
      flashes.splice(i, 1);
    }
  }
}

/**
 * Renderiza fogonazos cálidos realistas en 1–2 frames (sin shadowBlur ni filter).
 */
export function renderMuzzleFlashes(
  ctx: CanvasRenderingContext2D,
  flashes: readonly MuzzleFlashEffect[]
): void {
  for (const mf of flashes) {
    const style = getBallisticVisualStyle(mf.weaponType);
    if (style.muzzleScale <= 0) continue;

    const dir = mf.facingRight ? 1 : -1;
    const worldAngle = mf.facingRight ? mf.angle : Math.PI - mf.angle;
    const sc = style.muzzleScale;
    const isFrame1 = mf.lifeTicks === 0;
    const jitterY = ((mf.seed % 3) - 1) * 0.8;

    ctx.save();
    ctx.translate(Math.round(mf.x), Math.round(mf.y));
    ctx.rotate(worldAngle);

    if (style.visualClass === 'silenced_tracer') {
      // Respaldo seco 1px #09090b + fogonazo mínimo y discreto para silenciadas
      ctx.fillStyle = READABILITY_OUTLINE_COLOR;
      ctx.fillRect(-1, -2.5, 8, 5);
      ctx.fillStyle = 'rgba(203, 213, 225, 0.55)';
      ctx.fillRect(1, -1.5, 5, 3);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, -1, 3, 2);
      ctx.restore();
      continue;
    }

    if (isFrame1) {
      // Frame 1: Picos cálidos naranja-ámbar + núcleo blanco incandescente con respaldo seco 1px #09090b
      const mainLen = Math.round(11 * sc);
      const wingLen = Math.round(5.5 * sc);
      const coreW = Math.max(3, Math.round(5 * sc));
      const coreH = Math.max(2, Math.round(3 * sc));
      const coreY = Math.round(-1.5 * sc);

      // Respaldo seco de alto contraste 1px #09090b detrás del núcleo y silueta del fogonazo
      ctx.fillStyle = READABILITY_OUTLINE_COLOR;
      ctx.fillRect(-1, coreY - 1, coreW + 2, coreH + 2);
      ctx.beginPath();
      ctx.moveTo(-1, -4.5 * sc);
      ctx.lineTo(mainLen + 1.5, jitterY);
      ctx.lineTo(-1, 4.5 * sc);
      ctx.lineTo(1, 0);
      ctx.closePath();
      ctx.fill();

      // Halo exterior seco (naranja quemado, sin blur)
      ctx.fillStyle = style.muzzleOuterColor;
      ctx.beginPath();
      ctx.moveTo(0, -3.5 * sc);
      ctx.lineTo(mainLen, jitterY);
      ctx.lineTo(0, 3.5 * sc);
      ctx.lineTo(2, 0);
      ctx.closePath();
      ctx.fill();

      // Picos diagonales superior/inferior
      ctx.fillStyle = style.muzzleSpikeColor;
      ctx.beginPath();
      ctx.moveTo(1, -1.5 * sc);
      ctx.lineTo(wingLen, -5.5 * sc);
      ctx.lineTo(4.5 * sc, -1 * sc);
      ctx.lineTo(Math.round(9 * sc), jitterY);
      ctx.lineTo(4.5 * sc, 1 * sc);
      ctx.lineTo(wingLen, 5.5 * sc);
      ctx.lineTo(1, 1.5 * sc);
      ctx.closePath();
      ctx.fill();

      // Núcleo blanco-caliente
      ctx.fillStyle = style.muzzleCoreColor;
      ctx.fillRect(0, coreY, coreW, coreH);

      // Bocanada gris breve en el cañón
      if (style.smokePuff) {
        ctx.fillStyle = 'rgba(203, 213, 225, 0.32)';
        ctx.fillRect(Math.round(3 * sc), Math.round(-4.5 * sc), Math.round(4 * sc), Math.round(3 * sc));
      }
    } else {
      // Frame 2: Respaldo 1px #09090b + brasa remanente compacta + humo gris disipándose
      const emberW = Math.max(3, Math.round(5 * sc));
      ctx.fillStyle = READABILITY_OUTLINE_COLOR;
      ctx.fillRect(0, -2.5, emberW + 2, 5);
      ctx.fillStyle = style.muzzleOuterColor;
      ctx.fillRect(1, -1.5, emberW, 3);
      ctx.fillStyle = style.muzzleSpikeColor;
      ctx.fillRect(1, -1, Math.max(2, Math.round(3 * sc)), 2);

      if (style.smokePuff) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.34)';
        ctx.fillRect(Math.round(4 * sc), Math.round(-4 * sc - dir * 0.5), Math.round(5 * sc), Math.round(3.5 * sc));
        ctx.fillStyle = 'rgba(203, 213, 225, 0.22)';
        ctx.fillRect(Math.round(7 * sc), Math.round(-2 * sc), Math.round(4 * sc), Math.round(3 * sc));
      }
    }

    ctx.restore();
  }
}

/**
 * Renderiza proyectiles balísticos y especiales con estética pixel-art realista.
 * NO renderiza granadas arrojadizas (`isGrenade`), que conservan su sprite dedicado.
 */
export function renderBallisticProjectile(
  ctx: CanvasRenderingContext2D,
  pr: BallisticProjectileLike
): void {
  const style = getBallisticVisualStyle(pr.weaponType);
  const angle = Math.atan2(pr.vy, pr.vx);

  // 1. Lanzagranadas M79 (cápsula 40mm metálica oscura + banda latón + rastro gris)
  if (pr.isLauncherRound || style.visualClass === 'launcher_round') {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(angle);

    // Rastro breve de humo gris
    ctx.fillStyle = 'rgba(148, 163, 184, 0.36)';
    ctx.fillRect(-14, -2, 8, 4);
    ctx.fillStyle = 'rgba(203, 213, 225, 0.22)';
    ctx.fillRect(-19, -1.5, 5, 3);

    // Contorno seco 1px alto contraste (#09090b) detrás del casquillo y la ojiva
    ctx.fillStyle = READABILITY_OUTLINE_COLOR;
    ctx.fillRect(-7, -4, 9, 8);
    ctx.fillRect(1, -3.5, 5, 7);

    // Casquillo metálico oscuro + ojiva latón
    ctx.fillStyle = '#374151';
    ctx.fillRect(-6, -3, 7, 6);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(-6, 1, 7, 2);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(1, -2.5, 4, 5);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(3, -1.5, 2, 3);
    ctx.restore();
    return;
  }

  // 2. Cohete de Bazooka (ojiva metálica oscura + propulsor naranja corto + humo gris)
  if (pr.isRocket || style.visualClass === 'rocket') {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(angle);

    // Rastro de humo gris detrás del propulsor
    ctx.fillStyle = 'rgba(148, 163, 184, 0.42)';
    ctx.fillRect(-23, -2.5, 9, 5);
    ctx.fillStyle = 'rgba(100, 116, 139, 0.28)';
    ctx.fillRect(-30, -3.5, 7, 7);

    // Propulsor naranja corto y seco
    const flameLen = pr.lifeTicks % 2 === 0 ? 7 : 5;
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(-9 - flameLen, -2.5, flameLen, 5);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-9 - Math.max(2, flameLen - 3), -1.5, Math.max(2, flameLen - 3), 3);

    // Contorno seco 1px alto contraste (#09090b) detrás de aletas, cuerpo y ojiva
    ctx.fillStyle = READABILITY_OUTLINE_COLOR;
    ctx.fillRect(-11, -5.5, 6, 11);
    ctx.fillRect(-9, -4, 15, 8);
    ctx.fillRect(5, -3, 5, 6);
    ctx.fillRect(9, -2, 4, 4);

    // Aletas de acero oscuro
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-10, -4.5, 4, 9);

    // Cuerpo metálico oscuro pixel-art
    ctx.fillStyle = '#475569';
    ctx.fillRect(-8, -3, 13, 6);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-7, -2, 11, 1.5);

    // Ojiva militar oscura
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.moveTo(5, -3);
    ctx.lineTo(12, 0);
    ctx.lineTo(5, 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(10, -0.8, 2, 1.6);

    ctx.restore();
    return;
  }

  // 3. Láser industrial limpio (núcleo blanco + borde nítido rojo/cian, sin glow borroso)
  if (pr.isLaser || style.visualClass === 'laser') {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(angle);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(-14, -2, 28, 4);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-14, -2, 28, 1);
    ctx.fillRect(-14, 1, 28, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-13, -1, 26, 2);
    ctx.restore();
    return;
  }

  // 4. Lanzallamas: lengua de fuego realista (amarillo-blanco -> naranja -> brasa roja -> humo oscuro)
  if (pr.isFlame || style.visualClass === 'flame') {
    const progress = Math.min(1, pr.lifeTicks / Math.max(1, pr.maxLifeTicks));
    const lifeRatio = 1 - progress;
    const baseSize = Math.round(5 + progress * 11);
    const tailX = pr.x - pr.vx * 0.022;
    const tailY = pr.y - pr.vy * 0.022;

    ctx.save();

    // Humo oscuro en fase final de la llama
    if (progress > 0.45) {
      ctx.globalAlpha = Math.min(0.5, (progress - 0.4) * 0.8);
      ctx.fillStyle = '#27272a';
      const smokeSz = Math.round(baseSize * 1.1);
      ctx.fillRect(Math.round(tailX - smokeSz / 2), Math.round(tailY - smokeSz / 2 - 3), smokeSz, smokeSz);
    }

    // Brasa roja exterior
    ctx.globalAlpha = Math.max(0.25, lifeRatio * 0.82);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(Math.round(pr.x - baseSize / 2), Math.round(pr.y - baseSize / 2), baseSize, baseSize);

    // Cuerpo naranja vivo
    const midSize = Math.max(3, Math.round(baseSize * 0.68));
    ctx.globalAlpha = Math.max(0.35, lifeRatio * 0.92);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(Math.round(pr.x - midSize / 2), Math.round(pr.y - midSize / 2), midSize, midSize);

    // Núcleo amarillo-blanco incandescente (solo mientras la llama está joven)
    if (progress < 0.7) {
      const coreSize = Math.max(2, Math.round(baseSize * 0.38));
      ctx.globalAlpha = Math.max(0.45, lifeRatio);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(
        Math.round(pr.x + pr.vx * 0.006 - coreSize / 2),
        Math.round(pr.y + pr.vy * 0.006 - coreSize / 2),
        coreSize,
        coreSize
      );
    }

    ctx.restore();
    return;
  }

  // 5. Flecha física de Arco (asta madera #92400e, punta acero #e2e8f0, plumas #f8fafc)
  if (pr.isArrow || style.visualClass === 'arrow') {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(angle);
    // Contorno seco 1px alto contraste (#09090b) detrás de plumas, asta y punta
    ctx.fillStyle = READABILITY_OUTLINE_COLOR;
    ctx.fillRect(-12, -3.5, 6, 7);
    ctx.fillRect(-10, -2, 18, 4);
    ctx.fillRect(6, -3.2, 4, 6.4);
    ctx.fillRect(9, -2, 4, 4);
    // Asta de madera
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-9, -1, 16, 2);
    // Punta de acero
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(7, -2.2);
    ctx.lineTo(12, 0);
    ctx.lineTo(7, 2.2);
    ctx.closePath();
    ctx.fill();
    // Plumas traseras blancas
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-11, -2.5, 4, 1.5);
    ctx.fillRect(-11, 1, 4, 1.5);
    ctx.restore();
    return;
  }

  // 6. Bengala incandescente de FlareGun (#fff1f2 / #ef4444 + chispas/humo)
  if (pr.isFlare || style.visualClass === 'flare') {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(angle);
    // Estela corta de humo + brasa roja
    ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.fillRect(-13, -2, 7, 4);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
    ctx.fillRect(-8, -2, 6, 4);
    // Contorno seco 1px alto contraste (#09090b)
    ctx.fillStyle = READABILITY_OUTLINE_COLOR;
    ctx.fillRect(-4, -4, 8, 8);
    // Cuerpo incandescente
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-3, -3, 6, 6);
    ctx.fillStyle = '#fff1f2';
    ctx.fillRect(-1.5, -1.5, 3, 3);
    ctx.restore();
    return;
  }

  // 7. Perdigones de escopeta (Shotgun, SawedOff, DarkShotgun): blanco-naranja incandescentes
  if (pr.ballisticType === 'pellet_spread' || style.visualClass === 'pellet') {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(angle);
    // Cola corta de pólvora cálida
    ctx.fillStyle = style.trailColor;
    ctx.fillRect(-9, -0.8, 6, 1.6);
    // Contorno seco 1px alto contraste (#09090b) detrás del cuerpo y punta
    ctx.fillStyle = READABILITY_OUTLINE_COLOR;
    ctx.fillRect(-4, -2, 8.2, 4);
    // Cuerpo naranja caliente
    ctx.fillStyle = style.bodyColor;
    ctx.fillRect(-3, -1, 4, 2);
    // Punta blanco-caliente
    ctx.fillStyle = style.tipColor;
    ctx.fillRect(1, -1, 2.2, 2);
    ctx.restore();
    return;
  }

  // 8. Francotirador calibre .50: proyectil supersónico plateado/blanco + estela de aire fina
  if (pr.ballisticType === 'sniper_pierce' || style.visualClass === 'sniper_supersonic') {
    const fade = Math.max(0.25, 1 - pr.lifeTicks / Math.max(1, pr.maxLifeTicks));
    ctx.save();
    ctx.translate(pr.x, pr.y);
    ctx.rotate(angle);

    // Estela fina supersónica de aire comprimido
    ctx.globalAlpha = fade;
    ctx.fillStyle = style.trailColor;
    ctx.fillRect(-style.trailLength - 6, -0.8, style.trailLength, 1.6);

    // Contorno seco 1px alto contraste (#09090b) detrás del cuerpo y punta .50
    ctx.globalAlpha = 1;
    ctx.fillStyle = READABILITY_OUTLINE_COLOR;
    ctx.fillRect(-7, -2.2, 17, 4.4);

    // Cuerpo plateado .50
    ctx.fillStyle = style.bodyColor;
    ctx.fillRect(-6, -1.2, 10, 2.4);

    // Punta blanco supersónico
    ctx.fillStyle = style.tipColor;
    ctx.fillRect(4, -1.2, 5, 2.4);

    ctx.restore();
    return;
  }

  // 9. Balas balísticas estándar (Pistolas, SMGs, Silenciadas, Rifles de Asalto, M60, Revolver, Magnum)
  const halfThick = style.thickness / 2;
  const tipLen = style.visualClass === 'heavy_caliber' ? 4 : style.visualClass === 'rifle_tracer' ? 4.5 : 3;
  const bodyLen = Math.max(3, style.length - tipLen);

  ctx.save();
  ctx.translate(pr.x, pr.y);
  ctx.rotate(angle);

  // Estela fina corta translúcida
  ctx.fillStyle = style.trailColor;
  ctx.fillRect(-bodyLen - style.trailLength, -halfThick * 0.75, style.trailLength, style.thickness * 0.75);

  // Contorno seco 1px alto contraste (#09090b) detrás del cuerpo y la punta
  ctx.fillStyle = READABILITY_OUTLINE_COLOR;
  ctx.fillRect(-bodyLen - 1, -halfThick - 1, bodyLen + tipLen + 2, style.thickness + 2);

  // Cuerpo latón/ámbar/acero
  ctx.fillStyle = style.bodyColor;
  ctx.fillRect(-bodyLen, -halfThick, bodyLen, style.thickness);

  // Punta blanco-caliente
  ctx.fillStyle = style.tipColor;
  ctx.fillRect(0, -halfThick, tipLen, style.thickness);

  ctx.restore();
}
