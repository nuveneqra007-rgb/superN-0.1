// =============================================================
// debugOverlay.ts — Overlay visual de depuración (tecla F3)
// Muestra en vivo los puntos anatómicos y de disparo:
//   - Hitbox del luchador (cian punteado)
//   - foot (verde)
//   - shoulder (magenta)
//   - grip / hand (cian) y foregripHand (azul)
//   - muzzle (amarillo) + línea de apuntado
// =============================================================

import { PlayerFSMState, PlayerState } from '../PlayerState';
import { GameConstants } from '../GameConstants';
import { CharacterId } from '../CharacterData';
import { clampAimAngle, computeWeaponKinematics } from '../WeaponKinematics';
import {
  computeLayeredNinjaFirearmAnchorsWorld,
  isLayeredNinjaFirearm,
  resolveNinjaAimBodyFrame,
  resolveNinjaFirearmArmFrame,
} from './layeredRenderer';

export interface FighterDebugOverlayParams {
  ctx: CanvasRenderingContext2D;
  fighter: PlayerState;
  charId: CharacterId | string;
  charW: number;
  charH: number;
}

function drawAnchorDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  label: string,
  crosshair: boolean = false
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5;

  if (crosshair) {
    ctx.beginPath();
    ctx.moveTo(rx - 6, ry);
    ctx.lineTo(rx + 6, ry);
    ctx.moveTo(rx, ry - 6);
    ctx.lineTo(rx, ry + 6);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = 'bold 9px monospace';
  ctx.fillStyle = '#000000';
  ctx.fillText(label, rx + 5, ry - 3);
  ctx.fillStyle = color;
  ctx.fillText(label, rx + 4, ry - 4);
  ctx.restore();
}

export function renderFighterDebugOverlay({
  ctx,
  fighter,
  charId,
  charW,
  charH,
}: FighterDebugOverlayParams): void {
  if (!fighter.isAlive) return;

  const facingRight = fighter.aimFacingRight ?? fighter.facingRight;
  const dir: 1 | -1 = facingRight ? 1 : -1;
  const aimAngle = clampAimAngle(fighter.aimAngle || 0);
  const isCrouching =
    fighter.fsm === PlayerFSMState.Crouch || fighter.fsm === PlayerFSMState.CrouchSlide;

  const useLayeredFirearm =
    isLayeredNinjaFirearm(charId, fighter.equippedWeapon) &&
    Boolean(fighter.isAiming || fighter.isPistolShooting || fighter.isRifleShooting);

  const layeredAnchors = useLayeredFirearm
    ? computeLayeredNinjaFirearmAnchorsWorld({
        charId,
        x: fighter.x,
        y: fighter.y,
        facingRight,
        weaponType: fighter.equippedWeapon,
        aimAngle,
        charH,
        bodyFrame: resolveNinjaAimBodyFrame(fighter),
        armFrame: resolveNinjaFirearmArmFrame(fighter),
      })
    : null;

  const kin = computeWeaponKinematics({
    characterId: charId,
    characterName: fighter.name,
    weaponType: fighter.equippedWeapon,
    aimAngle,
    isAiming: Boolean(fighter.isAiming || fighter.isPistolShooting || fighter.isRifleShooting),
    isCrouching,
    bowChargeTicks: fighter.bowChargeTicks || 0,
  });

  const wx = (localX: number) => fighter.x + dir * localX;
  const wy = (localY: number) => fighter.y + localY;
  const shWorld = layeredAnchors ? layeredAnchors.shoulder : { x: wx(kin.shoulder.x), y: wy(kin.shoulder.y) };
  const grWorld = layeredAnchors ? layeredAnchors.grip : { x: wx(kin.hand.x), y: wy(kin.hand.y) };
  const mzWorld = layeredAnchors ? layeredAnchors.muzzle : { x: wx(kin.muzzleLocal.x), y: wy(kin.muzzleLocal.y) };

  ctx.save();

  // 1. Hitbox del personaje (Stand vs Crouch)
  const hb = isCrouching ? GameConstants.HitboxCrouch : GameConstants.HitboxStand;
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(
    Math.round(fighter.x - hb.x / 2),
    Math.round(fighter.y - hb.y / 2),
    Math.round(hb.x),
    Math.round(hb.y)
  );
  ctx.setLineDash([]);

  // 2. Caja de dibujo del sprite (charW × charH)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.strokeRect(
    Math.round(fighter.x - charW / 2),
    Math.round(fighter.y - charH / 2),
    charW,
    charH
  );

  // 3. Línea de hueso hombro → mano (o codo)
  ctx.strokeStyle = 'rgba(236, 72, 153, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(shWorld.x, shWorld.y);
  if (!layeredAnchors) {
    ctx.lineTo(wx(kin.elbow.x), wy(kin.elbow.y));
  }
  ctx.lineTo(grWorld.x, grWorld.y);
  ctx.stroke();

  // 4. Línea de apuntado desde muzzle
  const mzX = mzWorld.x;
  const mzY = mzWorld.y;
  const aimLen = 110;
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
  ctx.lineWidth = 1.25;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(mzX, mzY);
  ctx.lineTo(mzX + Math.cos(aimAngle) * dir * aimLen, mzY + Math.sin(aimAngle) * aimLen);
  ctx.stroke();
  ctx.setLineDash([]);

  // 5. Puntos anatómicos y de arma
  drawAnchorDot(ctx, fighter.x, fighter.y + charH / 2 - 2, '#22c55e', 'FOOT', true);
  drawAnchorDot(ctx, shWorld.x, shWorld.y, '#ec4899', 'SH');
  drawAnchorDot(ctx, grWorld.x, grWorld.y, '#22d3ee', 'GR');
  if (layeredAnchors) {
    drawAnchorDot(ctx, layeredAnchors.eject.x, layeredAnchors.eject.y, '#4ade80', 'EJ');
  } else if (kin.isTwoHanded && kin.foregripHand) {
    drawAnchorDot(ctx, wx(kin.foregripHand.x), wy(kin.foregripHand.y), '#60a5fa', 'FG');
  }
  drawAnchorDot(ctx, mzX, mzY, '#facc15', 'MZ', true);

  // 6. Etiqueta compacta de métricas arriba del luchador
  const aimDeg = Math.round((aimAngle * 180) / Math.PI);
  const activeFrame = fighter.isPistolShooting
    ? `pF${fighter.pistolAnimFrame || 0}`
    : fighter.isRifleShooting
    ? `rF${fighter.rifleAnimFrame || 0}`
    : fighter.isOneHandAttacking
    ? `1hF${fighter.oneHandAnimFrame || 0}`
    : fighter.isTwoHandAttacking
    ? `2hF${fighter.twoHandAnimFrame || 0}`
    : `fsm:${fighter.fsm}`;
  const info = `${fighter.equippedWeapon} | ${aimDeg}° | ${activeFrame}`;
  ctx.font = 'bold 10px monospace';
  const tw = ctx.measureText(info).width;
  const bx = Math.round(fighter.x - tw / 2 - 4);
  const by = Math.round(fighter.y - charH / 2 - 24);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.fillRect(bx, by, tw + 8, 14);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(info, bx + 4, by + 10);

  ctx.restore();
}

export function renderDebugOverlayBanner(ctx: CanvasRenderingContext2D): void {
  const text = '[F3] DEBUG OVERLAY · SH(magenta) GR(cian) FG(azul) MZ(amarillo) FOOT(verde)';
  ctx.save();
  ctx.font = 'bold 11px monospace';
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(10, 10, tw + 14, 20);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 1;
  ctx.strokeRect(10, 10, tw + 14, 20);
  ctx.fillStyle = '#facc15';
  ctx.fillText(text, 17, 24);
  ctx.restore();
}
