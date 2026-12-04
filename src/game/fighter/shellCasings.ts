// =============================================================
// shellCasings.ts — Física y renderizado pixel-art de casquillos
// con rebote contra plataformas y sonido metálico (Fase F7.1)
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
}

export interface CasingPlatform {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const MAX_SHELL_CASINGS = 90;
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
  }
): ShellCasing | null {
  const kind = getShellCasingKind(params.weaponType);
  if (!kind) return null;

  const rand = params.rng ?? Math.random;
  const ejectDir = params.facingRight ? -1 : 1;
  const speedX = 55 + rand() * 70;
  const speedY = -(115 + rand() * 85);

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
  };

  casings.push(casing);
  if (casings.length > MAX_SHELL_CASINGS) {
    casings.splice(0, casings.length - MAX_SHELL_CASINGS);
  }
  return casing;
}

export function stepShellCasings(
  casings: ShellCasing[],
  platforms: CasingPlatform[],
  dt: number,
  onFirstBounce?: (casing: ShellCasing) => void
): void {
  for (let i = casings.length - 1; i >= 0; i--) {
    const c = casings[i];
    c.life--;
    if (c.life <= 0) {
      casings.splice(i, 1);
      continue;
    }

    if (c.resting) continue;

    const prevY = c.y;
    c.vy += CASING_GRAVITY * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.angle += c.vAngle * dt;

    // Colisión con la parte superior de plataformas/suelo cuando cae
    if (c.vy > 0) {
      for (let pIdx = 0; pIdx < platforms.length; pIdx++) {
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

          if (Math.abs(c.vy) < 42 || c.bounces >= 4) {
            c.vy = 0;
            c.vx *= 0.55;
            c.vAngle *= 0.35;
            if (Math.abs(c.vx) < 8) {
              c.vx = 0;
              c.vAngle = 0;
              c.angle = 0; // reposa plano sobre el suelo
              c.resting = true;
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

export function renderShellCasings(ctx: CanvasRenderingContext2D, casings: ShellCasing[]): void {
  if (casings.length === 0) return;

  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < casings.length; i++) {
    const c = casings[i];
    const alpha = c.life < 35 ? Math.max(0, c.life / 35) : 1;
    const isShotgun = c.kind === 'shotgun_red' || c.kind === 'shotgun_dark';
    const w = c.kind === 'brass_small' ? 4 : isShotgun ? 6 : c.kind === 'brass_heavy' ? 6 : 5;
    const h = isShotgun || c.kind === 'brass_heavy' ? 3 : 2;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(c.x), Math.round(c.y));
    ctx.rotate(c.angle);

    // Borde negro duro estilo Superfighters
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2);

    if (c.kind === 'shotgun_red') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-w / 2, -h / 2, w - 2, h);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(w / 2 - 2, -h / 2, 2, h);
    } else if (c.kind === 'shotgun_dark') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(-w / 2, -h / 2, w - 2, h);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(w / 2 - 2, -h / 2, 2, h);
    } else {
      ctx.fillStyle = c.kind === 'brass_heavy' ? '#f59e0b' : '#facc15';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-w / 2, -h / 2, Math.max(1, w - 2), 1);
    }

    ctx.restore();
  }

  ctx.imageSmoothingEnabled = prevSmooth;
}
