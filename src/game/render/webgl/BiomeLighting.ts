// =============================================================
// BiomeLighting.ts — Perfiles Pixel-Locked por bioma + proyección
// de luces dinámicas, haces volumétricos, oclusores, humo y
// envolvente de color grading reactivo (100 % lógica pura testeable).
// =============================================================

import { PhysicsRect } from '../../PhysicsStep';
import { GraphicsQuality } from '../../GameSettings';

export type RGB = readonly [number, number, number];

export interface BiomeLightShaftSpec {
  /** Origen en coordenadas de mundo (ARENA_WIDTH = 960, ARENA_HEIGHT = 540) */
  worldX: number;
  worldY: number;
  /** Inclinación horizontal del haz por unidad vertical (+ derecha, - izquierda) */
  slopeX: number;
  /** Semiancho del haz en píxeles de mundo en su origen */
  topHalfWidth: number;
  /** Expansión del haz al bajar (píxeles de mundo a altura total) */
  spreadWidth: number;
  /** Intensidad aditiva suave (0..1) */
  intensity: number;
  color: RGB;
}

export interface BiomeReflectionSpec {
  enabled: boolean;
  /** Coordenada Y en mundo donde empieza la superficie reflectante (ej. agua o charco) */
  surfaceWorldY: number;
  /** Profundidad máxima de reflexión en píxeles de mundo */
  maxDepthPx: number;
  /** Fuerza base del reflejo (0..0.65) */
  strength: number;
  /** Amplitud de onda pixel-locked en píxeles de mundo */
  rippleAmpPx: number;
  /** Velocidad de animación de ondas */
  rippleSpeed: number;
  /** Tinte multiplicativo del líquido / metal */
  tint: RGB;
}

export interface BiomeGradingSpec {
  /** Tinte sutil de sombras (alrededor de [1, 1, 1]) */
  shadowTint: RGB;
  /** Tinte sutil de luces altas */
  highlightTint: RGB;
  /** Contraste base (0.95..1.18) */
  contrast: number;
  /** Saturación base (0.85..1.20) */
  saturation: number;
  /** Fuerza de viñeta perimetral sutil (0..0.45) */
  vignette: number;
}

export interface BiomeLightingProfile {
  worldId: string;
  /** Dirección normalizada de luz global en UV (x: +derecha, y: +arriba en WebGL) */
  dirLightDir: readonly [number, number];
  dirLightColor: RGB;
  dirLightStrength: number;
  /** Luz ambiental base para el mundo (protege legibilidad) */
  ambientColor: RGB;
  /** Tinte ambiental que absorben los 18 peleadores para integrarse al bioma */
  fighterTint: RGB;
  /** Color y fuerza del Rim Light direccional de 1–2 px sobre siluetas de personajes */
  rimColor: RGB;
  rimStrength: number;
  /** Luz secundaria desde abajo (lava en Fundición, ácido en Tóxico, neón en Metro) */
  uplightColor: RGB;
  uplightStrength: number;
  /** Fuerza del Selective Dual-Kawase Bloom en modo Ultra */
  bloomStrength: number;
  shafts: readonly BiomeLightShaftSpec[];
  reflection: BiomeReflectionSpec;
  grading: BiomeGradingSpec;
}

export const BIOME_LIGHTING_PROFILES: Record<string, BiomeLightingProfile> = {
  classic: {
    worldId: 'classic',
    dirLightDir: [-0.28, 0.96],
    dirLightColor: [1.0, 0.9, 0.72],
    dirLightStrength: 0.28,
    ambientColor: [0.88, 0.9, 0.95],
    fighterTint: [1.0, 0.97, 0.93],
    rimColor: [1.0, 0.88, 0.64],
    rimStrength: 0.62,
    uplightColor: [0.35, 0.42, 0.55],
    uplightStrength: 0.08,
    bloomStrength: 0.58,
    shafts: [
      { worldX: 220, worldY: 48, slopeX: 0.04, topHalfWidth: 14, spreadWidth: 86, intensity: 0.16, color: [1.0, 0.88, 0.65] },
      { worldX: 480, worldY: 48, slopeX: 0.0, topHalfWidth: 16, spreadWidth: 94, intensity: 0.19, color: [1.0, 0.9, 0.7] },
      { worldX: 740, worldY: 48, slopeX: -0.04, topHalfWidth: 14, spreadWidth: 86, intensity: 0.16, color: [1.0, 0.88, 0.65] },
    ],
    reflection: {
      enabled: true,
      surfaceWorldY: 501,
      maxDepthPx: 42,
      strength: 0.18,
      rippleAmpPx: 0.6,
      rippleSpeed: 1.4,
      tint: [0.68, 0.74, 0.82],
    },
    grading: {
      shadowTint: [0.92, 0.95, 1.04],
      highlightTint: [1.05, 1.01, 0.94],
      contrast: 1.06,
      saturation: 1.04,
      vignette: 0.22,
    },
  },
  puerto: {
    worldId: 'puerto',
    dirLightDir: [0.38, 0.92],
    dirLightColor: [1.0, 0.78, 0.48],
    dirLightStrength: 0.34,
    ambientColor: [0.76, 0.84, 0.98],
    fighterTint: [0.94, 0.96, 1.05],
    rimColor: [0.58, 0.82, 1.0],
    rimStrength: 0.76,
    uplightColor: [0.22, 0.54, 0.66],
    uplightStrength: 0.18,
    bloomStrength: 0.66,
    shafts: [
      { worldX: 250, worldY: 42, slopeX: 0.14, topHalfWidth: 18, spreadWidth: 105, intensity: 0.21, color: [1.0, 0.76, 0.42] },
      { worldX: 720, worldY: 42, slopeX: -0.1, topHalfWidth: 18, spreadWidth: 105, intensity: 0.19, color: [0.72, 0.88, 1.0] },
    ],
    reflection: {
      enabled: true,
      surfaceWorldY: 418,
      maxDepthPx: 122,
      strength: 0.48,
      rippleAmpPx: 2.6,
      rippleSpeed: 3.1,
      tint: [0.38, 0.68, 0.82],
    },
    grading: {
      shadowTint: [0.85, 0.94, 1.08],
      highlightTint: [1.08, 0.98, 0.86],
      contrast: 1.09,
      saturation: 1.08,
      vignette: 0.28,
    },
  },
  fundicion: {
    worldId: 'fundicion',
    dirLightDir: [0.18, 0.98],
    dirLightColor: [1.0, 0.74, 0.42],
    dirLightStrength: 0.3,
    ambientColor: [0.96, 0.84, 0.78],
    fighterTint: [1.06, 0.95, 0.88],
    rimColor: [1.0, 0.58, 0.22],
    rimStrength: 0.82,
    uplightColor: [1.0, 0.4, 0.1],
    uplightStrength: 0.36,
    bloomStrength: 0.74,
    shafts: [
      { worldX: 328, worldY: 96, slopeX: 0.05, topHalfWidth: 18, spreadWidth: 92, intensity: 0.21, color: [1.0, 0.72, 0.38] },
      { worldX: 626, worldY: 96, slopeX: -0.05, topHalfWidth: 18, spreadWidth: 92, intensity: 0.21, color: [1.0, 0.66, 0.32] },
    ],
    reflection: {
      enabled: true,
      surfaceWorldY: 503,
      maxDepthPx: 44,
      strength: 0.28,
      rippleAmpPx: 1.2,
      rippleSpeed: 2.2,
      tint: [1.0, 0.56, 0.26],
    },
    grading: {
      shadowTint: [1.04, 0.9, 0.84],
      highlightTint: [1.1, 0.96, 0.82],
      contrast: 1.11,
      saturation: 1.1,
      vignette: 0.28,
    },
  },
  cyberpunk: {
    worldId: 'cyberpunk',
    dirLightDir: [-0.35, 0.93],
    dirLightColor: [0.46, 0.92, 1.0],
    dirLightStrength: 0.34,
    ambientColor: [0.84, 0.86, 1.0],
    fighterTint: [0.95, 0.97, 1.06],
    rimColor: [0.32, 0.94, 1.0],
    rimStrength: 0.84,
    uplightColor: [0.95, 0.28, 0.76],
    uplightStrength: 0.24,
    bloomStrength: 0.76,
    shafts: [
      { worldX: 308, worldY: 102, slopeX: 0.08, topHalfWidth: 16, spreadWidth: 92, intensity: 0.24, color: [0.3, 0.92, 1.0] },
      { worldX: 648, worldY: 102, slopeX: -0.08, topHalfWidth: 16, spreadWidth: 92, intensity: 0.23, color: [1.0, 0.34, 0.78] },
    ],
    reflection: {
      enabled: true,
      surfaceWorldY: 503,
      maxDepthPx: 46,
      strength: 0.34,
      rippleAmpPx: 1.1,
      rippleSpeed: 2.0,
      tint: [0.58, 0.88, 1.0],
    },
    grading: {
      shadowTint: [0.88, 0.92, 1.1],
      highlightTint: [1.04, 1.0, 1.06],
      contrast: 1.11,
      saturation: 1.12,
      vignette: 0.27,
    },
  },
  toxico: {
    worldId: 'toxico',
    dirLightDir: [0.1, 0.99],
    dirLightColor: [0.76, 0.96, 0.84],
    dirLightStrength: 0.28,
    ambientColor: [0.84, 0.96, 0.88],
    fighterTint: [0.94, 1.04, 0.94],
    rimColor: [0.46, 1.0, 0.42],
    rimStrength: 0.82,
    uplightColor: [0.32, 0.98, 0.24],
    uplightStrength: 0.38,
    bloomStrength: 0.72,
    shafts: [
      { worldX: 290, worldY: 36, slopeX: 0.04, topHalfWidth: 18, spreadWidth: 90, intensity: 0.19, color: [0.64, 1.0, 0.72] },
      { worldX: 670, worldY: 36, slopeX: -0.04, topHalfWidth: 18, spreadWidth: 90, intensity: 0.19, color: [0.64, 1.0, 0.72] },
    ],
    reflection: {
      enabled: true,
      surfaceWorldY: 500,
      maxDepthPx: 48,
      strength: 0.38,
      rippleAmpPx: 2.1,
      rippleSpeed: 2.6,
      tint: [0.44, 0.96, 0.36],
    },
    grading: {
      shadowTint: [0.88, 1.02, 0.92],
      highlightTint: [0.96, 1.08, 0.92],
      contrast: 1.09,
      saturation: 1.08,
      vignette: 0.26,
    },
  },
  foso: {
    worldId: 'foso',
    dirLightDir: [0.0, 1.0],
    dirLightColor: [1.0, 0.92, 0.76],
    dirLightStrength: 0.36,
    ambientColor: [0.84, 0.84, 0.88],
    fighterTint: [1.02, 0.98, 0.94],
    rimColor: [1.0, 0.82, 0.48],
    rimStrength: 0.78,
    uplightColor: [0.72, 0.28, 0.2],
    uplightStrength: 0.14,
    bloomStrength: 0.62,
    shafts: [
      { worldX: 480, worldY: 28, slopeX: 0.0, topHalfWidth: 36, spreadWidth: 165, intensity: 0.26, color: [1.0, 0.9, 0.7] },
    ],
    reflection: {
      enabled: false,
      surfaceWorldY: 505,
      maxDepthPx: 24,
      strength: 0,
      rippleAmpPx: 0,
      rippleSpeed: 0,
      tint: [1, 1, 1],
    },
    grading: {
      shadowTint: [0.94, 0.91, 0.96],
      highlightTint: [1.08, 1.01, 0.9],
      contrast: 1.12,
      saturation: 1.02,
      vignette: 0.34,
    },
  },
  azotea: {
    worldId: 'azotea',
    dirLightDir: [-0.42, 0.9],
    dirLightColor: [0.72, 0.86, 1.0],
    dirLightStrength: 0.34,
    ambientColor: [0.78, 0.86, 1.0],
    fighterTint: [0.92, 0.96, 1.06],
    rimColor: [0.68, 0.88, 1.0],
    rimStrength: 0.8,
    uplightColor: [0.96, 0.64, 0.3],
    uplightStrength: 0.16,
    bloomStrength: 0.68,
    shafts: [
      { worldX: 210, worldY: 20, slopeX: 0.22, topHalfWidth: 22, spreadWidth: 120, intensity: 0.2, color: [0.72, 0.86, 1.0] },
      { worldX: 760, worldY: 20, slopeX: -0.2, topHalfWidth: 20, spreadWidth: 110, intensity: 0.17, color: [0.82, 0.9, 1.0] },
    ],
    reflection: {
      enabled: true,
      surfaceWorldY: 502,
      maxDepthPx: 46,
      strength: 0.36,
      rippleAmpPx: 1.8,
      rippleSpeed: 3.6,
      tint: [0.56, 0.72, 0.94],
    },
    grading: {
      shadowTint: [0.86, 0.92, 1.08],
      highlightTint: [1.02, 1.02, 1.08],
      contrast: 1.09,
      saturation: 1.05,
      vignette: 0.28,
    },
  },
  training: {
    worldId: 'training',
    dirLightDir: [-0.15, 0.99],
    dirLightColor: [1.0, 0.96, 0.88],
    dirLightStrength: 0.22,
    ambientColor: [0.94, 0.95, 0.98],
    fighterTint: [1.0, 1.0, 1.0],
    rimColor: [0.96, 0.92, 0.78],
    rimStrength: 0.52,
    uplightColor: [0.4, 0.52, 0.7],
    uplightStrength: 0.06,
    bloomStrength: 0.5,
    shafts: [
      { worldX: 240, worldY: 54, slopeX: 0.02, topHalfWidth: 14, spreadWidth: 82, intensity: 0.13, color: [1.0, 0.96, 0.86] },
      { worldX: 480, worldY: 54, slopeX: 0.0, topHalfWidth: 16, spreadWidth: 88, intensity: 0.15, color: [1.0, 0.97, 0.9] },
      { worldX: 720, worldY: 54, slopeX: -0.02, topHalfWidth: 14, spreadWidth: 82, intensity: 0.13, color: [1.0, 0.96, 0.86] },
    ],
    reflection: {
      enabled: false,
      surfaceWorldY: 505,
      maxDepthPx: 20,
      strength: 0,
      rippleAmpPx: 0,
      rippleSpeed: 0,
      tint: [1, 1, 1],
    },
    grading: {
      shadowTint: [0.96, 0.97, 1.02],
      highlightTint: [1.03, 1.01, 0.97],
      contrast: 1.04,
      saturation: 1.02,
      vignette: 0.16,
    },
  },
};

export function getBiomeLightingProfile(worldId: string | null | undefined): BiomeLightingProfile {
  if (worldId && Object.prototype.hasOwnProperty.call(BIOME_LIGHTING_PROFILES, worldId)) {
    return BIOME_LIGHTING_PROFILES[worldId];
  }
  return BIOME_LIGHTING_PROFILES.classic;
}

export interface CameraProjectionState {
  camX: number;
  camY: number;
  zoom: number;
  offsetX: number; // shakeX + camKickX * shakeMult
  offsetY: number; // shakeY + camKickY * shakeMult
  viewW: number;
  viewH: number;
}

export interface WorldPointLight {
  x: number;
  y: number;
  radiusPx: number;
  intensity: number;
  color: RGB;
}

export interface WorldSmokeCircle {
  x: number;
  y: number;
  radiusPx: number;
  alpha: number;
}

export interface ImpactGradingInput {
  hitStopTicks: number;
  koSlowMoTicks: number;
  screenShake: number;
  flashbangFlash: number;
  explosionHeat: number;
  p1HpRatio: number;
  reduceImpactFlashes: boolean;
}

export interface ProjectedLightUV {
  u: number;
  v: number;
  radiusUV: number;
  intensity: number;
  color: RGB;
}

export interface ProjectedShaftUV {
  originU: number;
  originV: number;
  slopeX: number;
  topHalfU: number;
  spreadU: number;
  intensity: number;
  color: RGB;
}

export interface ProjectedOccluderUV {
  u0: number;
  vBot: number;
  u1: number;
  vTop: number;
}

export interface ProjectedSmokeUV {
  u: number;
  v: number;
  radiusUV: number;
  alpha: number;
}

export interface ImpactEnvelope {
  /** Contraste/desaturación dramática breve en HitStop / KO (0..1) */
  dramaticPunch: number;
  /** Aberración cromática radial en píxeles normalizados (0..1) */
  chromaticAberration: number;
  /** Pulso cálido por explosiones o fuego cercano (0..1) */
  warmPulse: number;
  /** Tensión periférica por vida crítica < 25 % (0..1) */
  lowHpTension: number;
}

export interface CompositorFramePayload {
  profile: BiomeLightingProfile;
  quality: GraphicsQuality;
  timeSec: number;
  viewW: number;
  viewH: number;
  pixelGridX: number;
  pixelGridY: number;
  lights: ProjectedLightUV[];
  shafts: ProjectedShaftUV[];
  occluders: ProjectedOccluderUV[];
  smokeClouds: ProjectedSmokeUV[];
  reflectionSurfaceV: number;
  reflectionDepthV: number;
  reflectionRippleAmpU: number;
  impact: ImpactEnvelope;
}

export const MAX_DYNAMIC_LIGHTS = 8;
export const MAX_LIGHT_SHAFTS = 4;
export const MAX_OCCLUDERS = 8;
export const MAX_SMOKE_CLOUDS = 4;

/**
 * Convierte coordenadas del mundo ArenaCanvas al espacio UV WebGL (UNPACK_FLIP_Y = true):
 * u ∈ [0, 1] izquierda->derecha · v ∈ [0, 1] abajo->arriba.
 */
export function projectWorldToUV(
  worldX: number,
  worldY: number,
  cam: CameraProjectionState
): { u: number; v: number } {
  const safeW = Math.max(1, cam.viewW);
  const safeH = Math.max(1, cam.viewH);
  const screenX = safeW * 0.5 + (worldX - cam.camX + cam.offsetX) * cam.zoom;
  const screenY = safeH * 0.5 + (worldY - cam.camY + cam.offsetY) * cam.zoom;
  return {
    u: screenX / safeW,
    v: 1.0 - screenY / safeH,
  };
}

export function computeImpactEnvelope(input: ImpactGradingInput): ImpactEnvelope {
  const clamp01 = (x: number) => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));
  const accessMult = input.reduceImpactFlashes ? 0.25 : 1.0;

  const koStrength = input.koSlowMoTicks > 0 ? clamp01(input.koSlowMoTicks / 18) : 0;
  const hitStrength = input.hitStopTicks >= 2 ? clamp01(input.hitStopTicks / 6) * 0.72 : 0;
  const dramaticPunch = clamp01(Math.max(koStrength, hitStrength)) * accessMult;

  const shakeNorm = clamp01((input.screenShake - 2.5) / 14);
  const chromaticAberration =
    clamp01(Math.max(koStrength * 0.85, hitStrength * 0.6, shakeNorm * 0.65)) * accessMult;

  const warmPulse = clamp01(input.explosionHeat) * (input.reduceImpactFlashes ? 0.45 : 1.0);

  const hpClamped = clamp01(input.p1HpRatio);
  const lowHpTension = hpClamped < 0.28 && hpClamped > 0 ? clamp01((0.28 - hpClamped) / 0.28) : 0;

  return {
    dramaticPunch,
    chromaticAberration,
    warmPulse,
    lowHpTension,
  };
}

/**
 * Construye el payload completo de uniforms en UV WebGL para un frame del compositor.
 */
export function buildCompositorFramePayload(params: {
  worldId: string;
  quality: GraphicsQuality;
  timeSec: number;
  camera: CameraProjectionState;
  lights: readonly WorldPointLight[];
  platforms: readonly PhysicsRect[];
  smokeClouds: readonly WorldSmokeCircle[];
  impactInput: ImpactGradingInput;
}): CompositorFramePayload {
  const profile = getBiomeLightingProfile(params.worldId);
  const cam = params.camera;
  const safeW = Math.max(1, cam.viewW);
  const safeH = Math.max(1, cam.viewH);

  // Priorizar luces dinámicas de mayor intensidad y radio (máx. 8)
  const projectedLights: ProjectedLightUV[] = [];
  const sortedLights =
    params.lights.length <= MAX_DYNAMIC_LIGHTS
      ? params.lights
      : [...params.lights]
          .sort((a, b) => b.intensity * b.radiusPx - a.intensity * a.radiusPx)
          .slice(0, MAX_DYNAMIC_LIGHTS);

  for (let i = 0; i < sortedLights.length && projectedLights.length < MAX_DYNAMIC_LIGHTS; i++) {
    const l = sortedLights[i];
    if (l.intensity <= 0.01 || l.radiusPx <= 1) continue;
    const uv = projectWorldToUV(l.x, l.y, cam);
    projectedLights.push({
      u: uv.u,
      v: uv.v,
      radiusUV: Math.max(0.01, (l.radiusPx * cam.zoom) / safeH),
      intensity: Math.min(2.0, l.intensity),
      color: l.color,
    });
  }

  // Proyectar haces volumétricos del bioma (máx. 4)
  const projectedShafts: ProjectedShaftUV[] = [];
  for (let i = 0; i < profile.shafts.length && projectedShafts.length < MAX_LIGHT_SHAFTS; i++) {
    const sh = profile.shafts[i];
    const origin = projectWorldToUV(sh.worldX, sh.worldY, cam);
    projectedShafts.push({
      originU: origin.u,
      originV: origin.v,
      slopeX: sh.slopeX * (safeH / safeW),
      topHalfU: (sh.topHalfWidth * cam.zoom) / safeW,
      spreadU: (sh.spreadWidth * cam.zoom) / safeW,
      intensity: sh.intensity,
      color: sh.color,
    });
  }

  // Seleccionar plataformas horizontales elevadas (no suelo ni muros laterales) como oclusores de haces
  const projectedOccluders: ProjectedOccluderUV[] = [];
  for (let i = 0; i < params.platforms.length && projectedOccluders.length < MAX_OCCLUDERS; i++) {
    const p = params.platforms[i];
    // Ignorar muros laterales verticales altos y suelo inferior
    if (p.h > 140 && p.w <= 40) continue;
    if (p.y >= 490) continue;
    if (p.w < 36) continue;
    const tl = projectWorldToUV(p.x, p.y, cam);
    const br = projectWorldToUV(p.x + p.w, p.y + Math.min(p.h, 28), cam);
    projectedOccluders.push({
      u0: tl.u,
      vBot: br.v,
      u1: br.u,
      vTop: tl.v,
    });
  }

  // Proyectar nubes de humo táctico para scatter boost volumétrico (máx. 4)
  const projectedSmoke: ProjectedSmokeUV[] = [];
  for (let i = 0; i < params.smokeClouds.length && projectedSmoke.length < MAX_SMOKE_CLOUDS; i++) {
    const sc = params.smokeClouds[i];
    if (sc.alpha <= 0.02 || sc.radiusPx <= 2) continue;
    const uv = projectWorldToUV(sc.x, sc.y, cam);
    projectedSmoke.push({
      u: uv.u,
      v: uv.v,
      radiusUV: (sc.radiusPx * cam.zoom) / safeH,
      alpha: Math.min(1, sc.alpha),
    });
  }

  const reflSurf = projectWorldToUV(0, profile.reflection.surfaceWorldY, cam);
  const reflectionDepthV = (profile.reflection.maxDepthPx * cam.zoom) / safeH;
  const reflectionRippleAmpU = (profile.reflection.rippleAmpPx * cam.zoom) / safeW;

  // Rejilla de píxel bloqueada al tamaño de píxel lógico de la arena (480x270 = pixel-art 2x crisp)
  const pixelGridX = Math.max(120, Math.round(safeW * 0.5));
  const pixelGridY = Math.max(68, Math.round(safeH * 0.5));

  return {
    profile,
    quality: params.quality,
    timeSec: params.timeSec,
    viewW: safeW,
    viewH: safeH,
    pixelGridX,
    pixelGridY,
    lights: projectedLights,
    shafts: projectedShafts,
    occluders: projectedOccluders,
    smokeClouds: projectedSmoke,
    reflectionSurfaceV: reflSurf.v,
    reflectionDepthV,
    reflectionRippleAmpU,
    impact: computeImpactEnvelope(params.impactInput),
  };
}
