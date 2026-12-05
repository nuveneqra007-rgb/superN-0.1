// =============================================================
// shellCasings.ts — Física y renderizado pixel-art de casquillos
// con rebote contra plataformas, pool adaptativo y cero allocaciones por frame
// =============================================================

import { WeaponType } from '../WeaponData';

export type ShellCasingKind =
  | 'brass_small'
  | 'brass_rifle'
  | 'brass_heavy'
  | 'shotgun_red'
  | 'shotgun_dark';

export interface ShellCasing {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  vAngle: number;
  kind: ShellCasingKind;
  life: number;
  maxLife: number;
  bounces: number;
  resting: boolean;
  settled: boolean;
}

export interface CasingPlatform {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const MAX_SHELL_CASINGS = 70;
export const MOBILE_MAX_SHELL_CASINGS = 35;
const CASING_GRAVITY = 760;

export function getShellCasingKind(weaponType: WeaponType | string): ShellCasingKind | null {
  switch (weaponType) {
    case WeaponType.Pistol:
    case WeaponType.Pistol45:
    case WeaponType.SilencedPistol:
    case WeaponType.MachinePistol:
    case WeaponType.Uzi:
    case WeaponType.SilencedUzi:
    case WeaponType.SMG:
    case WeaponType.MP50:
      return 'brass_small';

    case WeaponType.Revolver:
    case WeaponType.Magnum:
    case WeaponType.Sniper:
    case WeaponType.M60:
      return 'brass_heavy';

    case WeaponType.Rifle:
    case WeaponType.Assault:
    case WeaponType.Carbine:
    case WeaponType.TommyGun:
      return 'brass_rifle';

    case WeaponType.Shotgun:
    case WeaponType.SawedOff:
      return 'shotgun_red';

    case WeaponType.DarkShotgun:
      return 'shotgun_dark';

    default:
      // Bow, Lazer, Flamethrower, Bazooka, FlareGun, GLauncher, melee, throwables -> sin casquillo
      return null;
  }
}

export function spawnShellCasing(
  casings: ShellCasing[],
  params: {
    x: number;
    y: number;
    facingRight: boolean;
    weaponType: WeaponType | string;
    rng?: () => number;
    maxCasings?: number;
  }
): ShellCasing | null {
  const kind = getShellCasingKind(params.weaponType);
  if (!kind) return null;

  const rand = params.rng ?? Math.random;
  const ejectDir = params.facingRight ? -1 : 1;
  const speedX = 55 + rand() * 70;
  const speedY = -(115 + rand() * 85);
  const poolCap = Math.max(1, params.maxCasings ?? MAX_SHELL_CASINGS);

  // Recorta excedente si se redujo el cap dinámicamente
  while (casings.length > poolCap) {
    casings.pop();
  }

  // Reutiliza el objeto más antiguo si el pool está lleno (cero allocaciones de objeto)
  if (casings.length >= poolCap) {
    let oldestIdx = 0;
    let lowestLife = casings[0].life;
    for (let i = 1; i < casings.length; i++) {
      if (casings[i].life < lowestLife) {
        lowestLife = casings[i].life;
        oldestIdx = i;
      }
    }
    const reused = casings[oldestIdx];
    reused.x = params.x;
    reused.y = params.y;
    reused.vx = ejectDir * speedX;
    reused.vy = speedY;
    reused.angle = rand() * Math.PI * 2;
    reused.vAngle = ejectDir * (8 + rand() * 10);
    reused.kind = kind;
    reused.life = 240;
    reused.maxLife = 240;
    reused.bounces = 0;
    reused.resting = false;
    reused.settled = false;
    return reused;
  }

  const casing: ShellCasing = {
    x: params.x,
    y: params.y,
    vx: ejectDir * speedX,
    vy: speedY,
    angle: rand() * Math.PI * 2,
    vAngle: ejectDir * (8 + rand() * 10),
    kind,
    life: 240, // ~4 segundos a 60Hz
    maxLife: 240,
    bounces: 0,
    resting: false,
    settled: false,
  };

  casings.push(casing);
  return casing;
}

export function stepShellCasings(
  casings: ShellCasing[],
  platforms: CasingPlatform[],
  dt: number,
  onFirstBounce?: (casing: ShellCasing) => void
): void {
  const platCount = platforms.length;
  for (let i = casings.length - 1; i >= 0; i--) {
    const c = casings[i];
    c.life--;
    if (c.life <= 0) {
      // Compactación O(1) swap-and-pop sin crear basura ni desplazar el array
      const lastIdx = casings.length - 1;
      if (i !== lastIdx) {
        casings[i] = casings[lastIdx];
      }
      casings.pop();
      continue;
    }

    // Casquillos en reposo omiten totalmente física y detección de colisiones
    if (c.settled || c.resting) continue;

    const prevY = c.y;
    c.vy += CASING_GRAVITY * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.angle += c.vAngle * dt;

    // Colisión con la parte superior de plataformas/suelo cuando cae
    if (c.vy > 0) {
      for (let pIdx = 0; pIdx < platCount; pIdx++) {
        const plat = platforms[pIdx];
        if (
          c.x >= plat.x &&
          c.x <= plat.x + plat.w &&
          prevY <= plat.y + 3 &&
          c.y >= plat.y - 1
        ) {
          c.y = plat.y - 1.5;
          if (c.bounces === 0 && onFirstBounce) {
            onFirstBounce(c);
          }
          c.bounces++;

          if (Math.abs(c.vy) < 48 || c.bounces >= 3) {
            c.vy = 0;
            c.vx *= 0.45;
            c.vAngle *= 0.25;
            if (Math.abs(c.vx) < 14 || c.bounces >= 4) {
              c.vx = 0;
              c.vAngle = 0;
              c.angle = 0; // reposa plano sobre el suelo
              c.resting = true;
              c.settled = true;
            }
          } else {
            c.vy = -c.vy * 0.42;
            c.vx *= 0.72;
            c.vAngle *= 0.68;
          }
          break;
        }
      }
    }
  }
}

function drawCasingRects(
  ctx: CanvasRenderingContext2D,
  kind: ShellCasingKind,
  ox: number,
  oy: number,
  w: number,
  h: number
): void {
  // Borde negro duro estilo Superfighters
  ctx.fillStyle = '#09090b';
  ctx.fillRect(ox - 1, oy - 1, w + 2, h + 2);

  if (kind === 'shotgun_red') {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(ox, oy, w - 2, h);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ox + w - 2, oy, 2, h);
  } else if (kind === 'shotgun_dark') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(ox, oy, w - 2, h);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(ox + w - 2, oy, 2, h);
  } else {
    ctx.fillStyle = kind === 'brass_heavy' ? '#f59e0b' : '#facc15';
    ctx.fillRect(ox, oy, w, h);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(ox, oy, Math.max(1, w - 2), 1);
  }
}

export function renderShellCasings(ctx: CanvasRenderingContext2D, casings: ShellCasing[]): void {
  const count = casings.length;
  if (count === 0) return;

  const prevSmooth = ctx.imageSmoothingEnabled;
  const prevAlpha = ctx.globalAlpha;
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < count; i++) {
    const c = casings[i];
    const alpha = c.life < 35 ? Math.max(0, c.life / 35) : 1;
    const isShotgun = c.kind === 'shotgun_red' || c.kind === 'shotgun_dark';
    const w = c.kind === 'brass_small' ? 4 : isShotgun ? 6 : c.kind === 'brass_heavy' ? 6 : 5;
    const h = isShotgun || c.kind === 'brass_heavy' ? 3 : 2;
    const rx = Math.round(c.x);
    const ry = Math.round(c.y);

    // Ruta rápida sin save/restore ni transformaciones matriciales para casquillos planos en reposo
    if (c.settled || c.resting || c.angle === 0) {
      ctx.globalAlpha = alpha;
      drawCasingRects(ctx, c.kind, rx - (w >> 1), ry - (h >> 1), w, h);
      continue;
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(rx, ry);
    ctx.rotate(c.angle);
    drawCasingRects(ctx, c.kind, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  ctx.globalAlpha = prevAlpha;
  ctx.imageSmoothingEnabled = prevSmooth;
}
