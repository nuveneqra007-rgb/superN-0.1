// =============================================================
// FighterEmissives.ts — Máscaras emisivas deterministas (Fase 2A-2)
//
// Proyecta visores, ópticas nocturnas, sensores y reactores reales
// de los 5 arquetipos con hardware/ojos luminosos (Boss_Tank,
// Assassin, Sniper, MetroCop, Mutant) directamente al buffer
// emisivo 1/2-res del Compositor WebGL2 (Dual-Kawase Selective Bloom).
//
// Invariantes:
//  - Cero shadowBlur, cero ctx.filter, cero texturas extra en red.
//  - Aislado de playerRigbyRenderer.ts y botRigbyRenderer.ts.
//  - Jamás emite brillo falso sobre ropa o tela (Ninja/Gymrat/Santaclo/Thug/etc. -> null).
// =============================================================

import { BotFaction } from '../BotData';
import { PlayerFSMState } from '../PlayerState';
import type { WorldPointLight } from './webgl/BiomeLighting';

export interface FighterEmissiveEmitterDef {
  /** Desplazamiento X en píxeles de mundo mirando a la derecha (se invierte al mirar a la izquierda). */
  dx: number;
  /** Desplazamiento Y en píxeles de mundo respecto a fighter.y estando de pie. */
  dy: number;
  /** Ancho del foco emisivo en píxeles de mundo (se dibuja con fillRect pixel-locked). */
  w: number;
  /** Alto del foco emisivo en píxeles de mundo. */
  h: number;
  /** Color CSS brillante para el buffer emisivo Dual-Kawase. */
  color: string;
  /** Opacidad base [0..1]. */
  alpha: number;
  /** Amplitud de pulso sutil [0..0.35]. */
  pulseAmp: number;
  /** Frecuencia angular del pulso (rad/s). */
  pulseSpeed: number;
  /** Incremento de intensidad cuando el peleador está apuntando (ópticas/visores). */
  aimBoost: number;
  /** Región corporal para ajustar agachado (cabeza baja más que torso). */
  region: 'head' | 'torso';
}

export interface FighterEmissiveLightDef {
  dx: number;
  dy: number;
  radiusPx: number;
  intensity: number;
  color: [number, number, number];
}

export interface FighterEmissiveProfile {
  faction: BotFaction;
  emitters: readonly FighterEmissiveEmitterDef[];
  /** Luz puntual dinámica opcional (solo Boss_Tank para el reactor pectoral). */
  pointLight?: FighterEmissiveLightDef;
}

export interface EmissiveFighterSnapshot {
  id: number;
  x: number;
  y: number;
  health: number;
  facingRight: boolean;
  aimFacingRight?: boolean;
  isAiming?: boolean;
  hasLockedAim?: boolean;
  fsm: PlayerFSMState;
  faction?: BotFaction | string;
  liveHeadDx?: number;
  liveHeadDy?: number;
  liveTorsoDx?: number;
  liveTorsoDy?: number;
}

export interface ComputedEmissiveNode {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  alpha: number;
}

const FIGHTER_EMISSIVE_PROFILES: Partial<Record<BotFaction, FighterEmissiveProfile>> = {
  // Titán Blindado (Jefe Final): visor naranja + sensor frontal cian + reactor pectoral pulsante
  [BotFaction.Boss_Tank]: {
    faction: BotFaction.Boss_Tank,
    emitters: [
      {
        dx: 4,
        dy: -24,
        w: 8,
        h: 3,
        color: '#ff9224',
        alpha: 0.94,
        pulseAmp: 0.08,
        pulseSpeed: 4.2,
        aimBoost: 0.12,
        region: 'head',
      },
      {
        dx: 2,
        dy: -29,
        w: 4,
        h: 3,
        color: '#38e8ff',
        alpha: 0.88,
        pulseAmp: 0.14,
        pulseSpeed: 5.5,
        aimBoost: 0.08,
        region: 'head',
      },
      {
        dx: 2,
        dy: -8,
        w: 6,
        h: 6,
        color: '#ff7a18',
        alpha: 0.92,
        pulseAmp: 0.22,
        pulseSpeed: 3.4,
        aimBoost: 0.06,
        region: 'torso',
      },
    ],
    pointLight: {
      dx: 3,
      dy: -10,
      radiusPx: 76,
      intensity: 0.44,
      color: [1.0, 0.52, 0.14],
    },
  },

  // Asesino: gafas de visión nocturna cian gemelas bajo la capucha
  [BotFaction.Assassin]: {
    faction: BotFaction.Assassin,
    emitters: [
      {
        dx: 5,
        dy: -22,
        w: 7,
        h: 3,
        color: '#22e8ff',
        alpha: 0.92,
        pulseAmp: 0.1,
        pulseSpeed: 3.8,
        aimBoost: 0.14,
        region: 'head',
      },
    ],
  },

  // Francotirador: óptica táctica cian (brilla más al fijar mira)
  [BotFaction.Sniper]: {
    faction: BotFaction.Sniper,
    emitters: [
      {
        dx: 5,
        dy: -23,
        w: 7,
        h: 3,
        color: '#22d3ee',
        alpha: 0.84,
        pulseAmp: 0.08,
        pulseSpeed: 3.0,
        aimBoost: 0.22,
        region: 'head',
      },
    ],
  },

  // Metrocop: franja policial LED cian en el casco + visor azul táctico
  [BotFaction.MetroCop]: {
    faction: BotFaction.MetroCop,
    emitters: [
      {
        dx: 2,
        dy: -26,
        w: 5,
        h: 3,
        color: '#38d9ff',
        alpha: 0.82,
        pulseAmp: 0.16,
        pulseSpeed: 4.8,
        aimBoost: 0.08,
        region: 'head',
      },
      {
        dx: 5,
        dy: -21,
        w: 6,
        h: 3,
        color: '#0ea5e9',
        alpha: 0.72,
        pulseAmp: 0.06,
        pulseSpeed: 3.2,
        aimBoost: 0.1,
        region: 'head',
      },
    ],
  },

  // Mutante: ojos radioactivos verde lima
  [BotFaction.Mutant]: {
    faction: BotFaction.Mutant,
    emitters: [
      {
        dx: 5,
        dy: -22,
        w: 6,
        h: 3,
        color: '#a3e635',
        alpha: 0.86,
        pulseAmp: 0.18,
        pulseSpeed: 2.9,
        aimBoost: 0.06,
        region: 'head',
      },
    ],
  },
};

export function getFighterEmissiveProfile(
  faction: BotFaction | string | undefined
): FighterEmissiveProfile | null {
  if (!faction) return null;
  const profile = FIGHTER_EMISSIVE_PROFILES[faction as BotFaction];
  return profile ?? null;
}

export function computeFighterEmissiveNodes(
  fighter: EmissiveFighterSnapshot,
  timeSec: number
): ComputedEmissiveNode[] {
  if (fighter.health <= 0 || fighter.fsm === PlayerFSMState.Dead) return [];
  // Durante rodada compacta o derribo boca abajo se apagan/atenúan los visores para evitar desfase
  if (
    fighter.fsm === PlayerFSMState.Roll ||
    fighter.fsm === PlayerFSMState.KnockedDown ||
    fighter.fsm === PlayerFSMState.GetUp
  ) {
    return [];
  }

  const profile = getFighterEmissiveProfile(fighter.faction);
  if (!profile) return [];

  const isAimActive = Boolean(fighter.isAiming || fighter.hasLockedAim);
  const effectiveFacingRight =
    isAimActive && fighter.aimFacingRight !== undefined
      ? fighter.aimFacingRight
      : fighter.facingRight;
  const dir = effectiveFacingRight ? 1 : -1;

  const isCrouching =
    fighter.fsm === PlayerFSMState.Crouch || fighter.fsm === PlayerFSMState.CrouchSlide;

  const nodes: ComputedEmissiveNode[] = [];
  for (let i = 0; i < profile.emitters.length; i++) {
    const em = profile.emitters[i];
    const crouchDy = isCrouching ? (em.region === 'head' ? 11 : 6) : 0;
    const liveDx = em.region === 'head' ? (fighter.liveHeadDx ?? 0) : (fighter.liveTorsoDx ?? 0);
    const liveDy = em.region === 'head' ? (fighter.liveHeadDy ?? 0) : (fighter.liveTorsoDy ?? 0);
    const pulse = 1 - em.pulseAmp * 0.5 + Math.sin(timeSec * em.pulseSpeed + fighter.id * 1.7 + i * 1.3) * (em.pulseAmp * 0.5);
    const alpha = Math.max(0.1, Math.min(1, (em.alpha + (isAimActive ? em.aimBoost : 0)) * pulse));

    const cx = fighter.x + em.dx * dir + liveDx;
    const cy = fighter.y + em.dy + crouchDy + liveDy;
    nodes.push({
      x: Math.round(cx - em.w * 0.5),
      y: Math.round(cy - em.h * 0.5),
      w: em.w,
      h: em.h,
      color: em.color,
      alpha,
    });
  }

  return nodes;
}

/**
 * Dibuja los focos emisivos (visores/ópticas/reactores) de todos los peleadores activos
 * sobre el buffer emisivo 1/2-res del compositor WebGL2 y agrega la luz puntual del
 * reactor del Boss_Tank si hay cupo en dynLights (máx. 8).
 */
export function renderFighterEmissives(
  emissiveCtx: CanvasRenderingContext2D | null,
  fighters: readonly EmissiveFighterSnapshot[],
  timeSec: number,
  dynLights?: WorldPointLight[],
  maxDynLights = 8
): number {
  let drawn = 0;
  for (let fi = 0; fi < fighters.length; fi++) {
    const f = fighters[fi];
    const nodes = computeFighterEmissiveNodes(f, timeSec);
    if (nodes.length === 0) continue;

    if (emissiveCtx) {
      for (let ni = 0; ni < nodes.length; ni++) {
        const n = nodes[ni];
        emissiveCtx.globalAlpha = n.alpha;
        emissiveCtx.fillStyle = n.color;
        emissiveCtx.fillRect(n.x, n.y, n.w, n.h);
        drawn++;
      }
      emissiveCtx.globalAlpha = 1;
    }

    if (dynLights && dynLights.length < maxDynLights) {
      const profile = getFighterEmissiveProfile(f.faction);
      if (profile?.pointLight) {
        const pl = profile.pointLight;
        const dir = f.facingRight ? 1 : -1;
        const pulse = 0.86 + 0.14 * Math.sin(timeSec * 3.4 + f.id);
        dynLights.push({
          x: f.x + pl.dx * dir + (f.liveTorsoDx ?? 0),
          y: f.y + pl.dy + (f.liveTorsoDy ?? 0),
          radiusPx: pl.radiusPx,
          intensity: pl.intensity * pulse,
          color: pl.color,
        });
      }
    }
  }
  return drawn;
}
