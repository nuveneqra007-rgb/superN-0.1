// =============================================================
// mobileControlsLogic.ts — Lógica pura de controles táctiles
// modernos Twin-Thumb Minimal (movimiento izquierdo puro +
// stick de mira 360° integrado en el botón de disparo derecho).
// =============================================================

import { clampAimAngle } from '../WeaponKinematics';

export interface MobileMoveStickOutput {
  moveDir: -1 | 0 | 1;
  sprint: boolean;
  crouch: boolean;
  knobX: number;
  knobY: number;
}

export interface MobileAimStickOutput {
  isDraggingAim: boolean;
  aimAngle: number;
  facingRight: boolean;
  autoFire: boolean;
  knobX: number;
  knobY: number;
  normDist: number;
}

/**
 * Procesa el stick izquierdo: SOLO movimiento horizontal (caminar/correr)
 * y agacharse abajo. Nunca dispara salto accidental ni interfiere con la mira.
 */
export function computeMobileMovementFromStick(
  dx: number,
  dy: number,
  maxRadius: number,
  sensitivity = 1.0
): MobileMoveStickOutput {
  const safeMax = Math.max(16, maxRadius);
  const dist = Math.hypot(dx, dy);
  let clampedX = dx;
  let clampedY = dy;
  if (dist > safeMax) {
    const sc = safeMax / dist;
    clampedX *= sc;
    clampedY *= sc;
  }

  const sens = Math.max(0.6, Math.min(1.8, sensitivity));
  const normX = (clampedX / safeMax) * sens;
  const normY = (clampedY / safeMax) * sens;

  let moveDir: -1 | 0 | 1 = 0;
  let sprint = false;
  if (normX < -0.20) {
    moveDir = -1;
    if (Math.abs(normX) > 0.72) sprint = true;
  } else if (normX > 0.20) {
    moveDir = 1;
    if (Math.abs(normX) > 0.72) sprint = true;
  }

  const crouch = normY > 0.50;

  return {
    moveDir,
    sprint,
    crouch,
    knobX: clampedX,
    knobY: clampedY,
  };
}

/**
 * Procesa el stick de mira 360° integrado en el botón derecho de Disparo.
 * - Debajo de deadzone (18%): se comporta como Tap rápido sin alterar la dirección.
 * - Encima de deadzone: apunta directamente hacia (dx, dy) en 360° (aimAngle + facingRight).
 * - Al llevarlo al borde exterior (>= 85%): activa autoFire para ráfagas en automáticas.
 */
export function computeMobileAimFromStick(
  dx: number,
  dy: number,
  maxRadius: number,
  currentFacingRight = true,
  sensitivity = 1.0
): MobileAimStickOutput {
  const safeMax = Math.max(16, maxRadius);
  const sens = Math.max(0.6, Math.min(1.8, Number.isFinite(sensitivity) ? sensitivity : 1.0));
  const dist = Math.hypot(dx, dy);
  let clampedX = dx;
  let clampedY = dy;
  if (dist > safeMax) {
    const sc = safeMax / dist;
    clampedX *= sc;
    clampedY *= sc;
  }

  const normDist = Math.min(1, (dist / safeMax) * sens);
  if (normDist < 0.18) {
    return {
      isDraggingAim: false,
      aimAngle: 0,
      facingRight: currentFacingRight,
      autoFire: false,
      knobX: clampedX,
      knobY: clampedY,
      normDist,
    };
  }

  const facingRight = clampedX === 0 ? currentFacingRight : clampedX > 0;
  const verticalGain = 0.65 + 0.35 * sens;
  const aimAngle = clampAimAngle(Math.atan2(clampedY * verticalGain, Math.abs(clampedX)));

  return {
    isDraggingAim: true,
    aimAngle,
    facingRight,
    autoFire: normDist >= 0.85,
    knobX: clampedX,
    knobY: clampedY,
    normDist,
  };
}
