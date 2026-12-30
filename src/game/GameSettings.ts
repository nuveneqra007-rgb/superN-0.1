// =============================================================
// GameSettings.ts — Preferencias de sensibilidad, cámara y HUD
// Persistido en localStorage; lógica pura verificable con tests.
// =============================================================

export type MobileHudControlId =
  | 'joystick'
  | 'buttonsGroup'
  | 'triangle'
  | 'square'
  | 'circle'
  | 'cross'
  | 'roll'
  | 'swap';

export interface HudElementTransform {
  xPct: number;
  yPct: number;
  scale: number;
  opacity: number;
}

export interface MobileHudSettings {
  mode: 'safe' | 'custom';
  buttonArrangement: 'grouped' | 'individual';
  joystick: HudElementTransform;
  buttonsGroup: HudElementTransform;
  individualButtons: {
    triangle: HudElementTransform; // Bomba / Granada
    square: HudElementTransform;   // Melee
    circle: HudElementTransform;   // Fuego · Mira 360°
    cross: HudElementTransform;    // Salto
    roll?: HudElementTransform;    // Roll (izquierda, opcional por compatibilidad legacy)
    swap?: HudElementTransform;    // Arma / Recoger (derecha, opcional por compatibilidad legacy)
  };
}

export type GraphicsQuality = 'classic' | 'tactical' | 'ultra';

export interface GameSettings {
  aimSensitivity: number;        // 0.40 .. 2.20 (defecto 1.0)
  joystickSensitivity: number;   // 0.60 .. 1.80 (defecto 1.0)
  aimStickSensitivity: number;   // 0.60 .. 1.80 (defecto 1.0)
  cameraFollowStrength: number;  // 0.00 .. 1.00 (defecto 0.35)
  aimZoomAmount: number;         // 1.00 .. 1.25 (defecto 1.00)
  screenShakeIntensity: number;  // 0.00 .. 1.50 (defecto 1.00)
  mobileCameraZoom: number;      // 1.00 .. 1.55 (defecto 1.35)
  mobileCornerMargin: boolean;   // despeje de esquinas en bordes móvil (defecto true)
  graphicsQuality: GraphicsQuality; // 'classic' (2D) | 'tactical' (WebGL2 ligero) | 'ultra' (WebGL2 + Bloom)
  reduceImpactFlashes: boolean;  // accesibilidad: atenúa flashes/aberración reactiva (defecto false)
  mobileHud: MobileHudSettings;
}

export const GAME_SETTINGS_STORAGE_KEY = 'supern_game_settings_v1';

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  aimSensitivity: 1.0,
  joystickSensitivity: 1.0,
  aimStickSensitivity: 1.0,
  cameraFollowStrength: 0.35,
  aimZoomAmount: 1.0,
  screenShakeIntensity: 1.0,
  mobileCameraZoom: 1.35,
  mobileCornerMargin: true,
  graphicsQuality: 'ultra',
  reduceImpactFlashes: false,
  mobileHud: {
    mode: 'safe',
    buttonArrangement: 'individual',
    joystick: { xPct: 12, yPct: 76, scale: 1.0, opacity: 0.78 },
    buttonsGroup: { xPct: 86, yPct: 73, scale: 1.0, opacity: 0.78 },
    individualButtons: {
      triangle: { xPct: 86, yPct: 50, scale: 1.0, opacity: 0.78 }, // Bomba
      square: { xPct: 76, yPct: 78, scale: 1.0, opacity: 0.78 },   // Melee
      circle: { xPct: 89, yPct: 76, scale: 1.0, opacity: 0.78 },   // Fuego · Mira 360°
      cross: { xPct: 78, yPct: 58, scale: 1.0, opacity: 0.78 },    // Salto
      roll: { xPct: 10, yPct: 52, scale: 1.0, opacity: 0.78 },     // Roll
      swap: { xPct: 94, yPct: 56, scale: 1.0, opacity: 0.78 },     // Arma
    },
  },
};

export function createDefaultGameSettings(): GameSettings {
  return {
    ...DEFAULT_GAME_SETTINGS,
    mobileHud: {
      mode: DEFAULT_GAME_SETTINGS.mobileHud.mode,
      buttonArrangement: DEFAULT_GAME_SETTINGS.mobileHud.buttonArrangement,
      joystick: { ...DEFAULT_GAME_SETTINGS.mobileHud.joystick },
      buttonsGroup: { ...DEFAULT_GAME_SETTINGS.mobileHud.buttonsGroup },
      individualButtons: {
        triangle: { ...DEFAULT_GAME_SETTINGS.mobileHud.individualButtons.triangle },
        square: { ...DEFAULT_GAME_SETTINGS.mobileHud.individualButtons.square },
        circle: { ...DEFAULT_GAME_SETTINGS.mobileHud.individualButtons.circle },
        cross: { ...DEFAULT_GAME_SETTINGS.mobileHud.individualButtons.cross },
        roll: { ...DEFAULT_GAME_SETTINGS.mobileHud.individualButtons.roll! },
        swap: { ...DEFAULT_GAME_SETTINGS.mobileHud.individualButtons.swap! },
      },
    },
  };
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function sanitizeTransform(
  raw: Partial<HudElementTransform> | undefined,
  fallback: HudElementTransform
): HudElementTransform {
  return {
    xPct: clamp(raw?.xPct ?? fallback.xPct, 5, 95),
    yPct: clamp(raw?.yPct ?? fallback.yPct, 12, 93),
    scale: clamp(raw?.scale ?? fallback.scale, 0.75, 1.35),
    opacity: clamp(raw?.opacity ?? fallback.opacity, 0.35, 1.0),
  };
}

export function clampGameSettings(partial?: Partial<GameSettings> | null): GameSettings {
  const def = createDefaultGameSettings();
  if (!partial || typeof partial !== 'object') return def;

  const rawHud = partial.mobileHud;
  return {
    aimSensitivity: clamp(partial.aimSensitivity ?? def.aimSensitivity, 0.4, 2.2),
    joystickSensitivity: clamp(partial.joystickSensitivity ?? def.joystickSensitivity, 0.6, 1.8),
    aimStickSensitivity: clamp(partial.aimStickSensitivity ?? def.aimStickSensitivity, 0.6, 1.8),
    cameraFollowStrength: clamp(partial.cameraFollowStrength ?? def.cameraFollowStrength, 0, 1),
    aimZoomAmount: clamp(partial.aimZoomAmount ?? def.aimZoomAmount, 1.0, 1.25),
    screenShakeIntensity: clamp(partial.screenShakeIntensity ?? def.screenShakeIntensity, 0, 1.5),
    mobileCameraZoom: clamp(partial.mobileCameraZoom ?? def.mobileCameraZoom, 1.0, 1.55),
    mobileCornerMargin:
      partial.mobileCornerMargin === undefined
        ? def.mobileCornerMargin
        : Boolean(partial.mobileCornerMargin),
    graphicsQuality:
      partial.graphicsQuality === 'classic' ||
      partial.graphicsQuality === 'tactical' ||
      partial.graphicsQuality === 'ultra'
        ? partial.graphicsQuality
        : def.graphicsQuality,
    reduceImpactFlashes:
      partial.reduceImpactFlashes === undefined
        ? def.reduceImpactFlashes
        : Boolean(partial.reduceImpactFlashes),
    mobileHud: {
      mode: rawHud?.mode === 'custom' ? 'custom' : 'safe',
      buttonArrangement: rawHud?.buttonArrangement === 'grouped' ? 'grouped' : 'individual',
      joystick: sanitizeTransform(rawHud?.joystick, def.mobileHud.joystick),
      buttonsGroup: sanitizeTransform(rawHud?.buttonsGroup, def.mobileHud.buttonsGroup),
      individualButtons: {
        triangle: sanitizeTransform(rawHud?.individualButtons?.triangle, def.mobileHud.individualButtons.triangle),
        square: sanitizeTransform(rawHud?.individualButtons?.square, def.mobileHud.individualButtons.square),
        circle: sanitizeTransform(rawHud?.individualButtons?.circle, def.mobileHud.individualButtons.circle),
        cross: sanitizeTransform(rawHud?.individualButtons?.cross, def.mobileHud.individualButtons.cross),
        roll: sanitizeTransform(rawHud?.individualButtons?.roll, def.mobileHud.individualButtons.roll!),
        swap: sanitizeTransform(rawHud?.individualButtons?.swap, def.mobileHud.individualButtons.swap!),
      },
    },
  };
}

/**
 * Restablece únicamente la pieza `id` del HUD móvil a sus valores por defecto,
 * conservando intactas todas las demás piezas y el modo actual.
 */
export function resetSingleMobileHudControl(
  hud: MobileHudSettings,
  id: MobileHudControlId
): MobileHudSettings {
  const defHud = DEFAULT_GAME_SETTINGS.mobileHud;
  const next: MobileHudSettings = {
    mode: hud.mode,
    buttonArrangement: hud.buttonArrangement,
    joystick: { ...hud.joystick },
    buttonsGroup: { ...hud.buttonsGroup },
    individualButtons: {
      triangle: { ...hud.individualButtons.triangle },
      square: { ...hud.individualButtons.square },
      circle: { ...hud.individualButtons.circle },
      cross: { ...hud.individualButtons.cross },
      roll: { ...(hud.individualButtons.roll ?? defHud.individualButtons.roll!) },
      swap: { ...(hud.individualButtons.swap ?? defHud.individualButtons.swap!) },
    },
  };

  if (id === 'joystick') {
    next.joystick = { ...defHud.joystick };
  } else if (id === 'buttonsGroup') {
    next.buttonsGroup = { ...defHud.buttonsGroup };
  } else {
    next.individualButtons[id] = { ...defHud.individualButtons[id]! };
  }
  return next;
}

export function loadGameSettings(): GameSettings {
  if (typeof window === 'undefined') return createDefaultGameSettings();
  try {
    const raw = window.localStorage.getItem(GAME_SETTINGS_STORAGE_KEY);
    if (!raw) return createDefaultGameSettings();
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return clampGameSettings(parsed);
  } catch {
    return createDefaultGameSettings();
  }
}

export function saveGameSettings(settings: GameSettings): GameSettings {
  const safe = clampGameSettings(settings);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(GAME_SETTINGS_STORAGE_KEY, JSON.stringify(safe));
    } catch {
      // Ignorar errores de cuota o modo privado
    }
  }
  return safe;
}

export interface CameraTransformInput {
  arenaWidth: number;
  arenaHeight: number;
  viewportWidth?: number;
  viewportHeight?: number;
  focusX: number;
  focusY: number;
  aimDirX: number;
  aimDirY: number;
  isAiming: boolean;
  cameraFollowStrength: number;
  aimZoomAmount: number;
  baseZoom?: number;
  edgeOverscrollX?: number;
  edgeOverscrollTop?: number;
  edgeOverscrollBottom?: number;
  prevCamX: number;
  prevCamY: number;
  prevZoom: number;
}

export interface CameraTransformOutput {
  camX: number;
  camY: number;
  zoom: number;
}

function clampAxisWithCenterFallback(
  value: number,
  minVal: number,
  maxVal: number,
  fallbackCenter: number
): number {
  if (minVal > maxVal) return fallbackCenter;
  return clamp(value, minVal, maxVal);
}

/**
 * Calcula zoom y paneo suave de cámara.
 * - En escritorio (baseZoom = 1, overscroll = 0) mantiene el encuadre acotado estrictamente a la arena.
 * - En móvil soporta viewport panorámico real, zoom cercano de seguimiento y margen de overscroll
 *   en esquinas para que los ataques en los bordes nunca queden tapados por los controles táctiles.
 */
export function computeArenaCameraTransform(input: CameraTransformInput): CameraTransformOutput {
  const {
    arenaWidth,
    arenaHeight,
    viewportWidth = arenaWidth,
    viewportHeight = arenaHeight,
    focusX,
    focusY,
    aimDirX,
    aimDirY,
    isAiming,
    cameraFollowStrength,
    aimZoomAmount,
    baseZoom = 1.0,
    edgeOverscrollX = 0,
    edgeOverscrollTop = 0,
    edgeOverscrollBottom = 0,
    prevCamX,
    prevCamY,
    prevZoom,
  } = input;

  const follow = clamp(cameraFollowStrength, 0, 1);
  const clampedBaseZoom = clamp(baseZoom, 1.0, 1.55);
  const maxAimZoom = clamp(aimZoomAmount, 1.0, 1.25);

  const aimMultiplier = isAiming
    ? maxAimZoom
    : maxAimZoom > 1.001
    ? 1.0 + (maxAimZoom - 1.0) * 0.25 * follow
    : 1.0;

  const desiredZoom = clamp(clampedBaseZoom * aimMultiplier, 1.0, 1.85);
  const lerpZoom = prevZoom + (desiredZoom - prevZoom) * 0.14;
  const zoom = clamp(
    Math.abs(lerpZoom - desiredZoom) < 0.001 ? desiredZoom : lerpZoom,
    1.0,
    1.85
  );

  const halfW = viewportWidth / (2 * zoom);
  const halfH = viewportHeight / (2 * zoom);

  const overscrollX = Math.max(0, edgeOverscrollX);
  const overscrollTop = Math.max(0, edgeOverscrollTop);
  const overscrollBottom = Math.max(0, edgeOverscrollBottom);

  // Cuando hay cámara cercana o margen de esquinas activo (móvil), garantizamos
  // un seguimiento fluido fuerte para que el personaje siempre se mantenga cómodo y visible.
  const effectiveFollow =
    clampedBaseZoom > 1.01 || overscrollX > 0 ? Math.max(follow, 0.88) : follow;

  const leadX = aimDirX * (isAiming ? 120 : 48) * follow;
  const leadY = aimDirY * (isAiming ? 65 : 20) * follow;

  const targetX = arenaWidth / 2 + (focusX + leadX - arenaWidth / 2) * effectiveFollow;
  const targetY = arenaHeight / 2 + (focusY + leadY - arenaHeight / 2) * effectiveFollow;

  const minCamX = halfW - overscrollX;
  const maxCamX = arenaWidth - halfW + overscrollX;
  const minCamY = halfH - overscrollTop;
  const maxCamY = arenaHeight - halfH + overscrollBottom;

  const clampedTargetX = clampAxisWithCenterFallback(targetX, minCamX, maxCamX, arenaWidth / 2);
  const clampedTargetY = clampAxisWithCenterFallback(targetY, minCamY, maxCamY, arenaHeight / 2);

  const followRate = 0.08 + effectiveFollow * 0.16;
  const camX = clampAxisWithCenterFallback(
    prevCamX + (clampedTargetX - prevCamX) * followRate,
    minCamX,
    maxCamX,
    arenaWidth / 2
  );
  const camY = clampAxisWithCenterFallback(
    prevCamY + (clampedTargetY - prevCamY) * followRate,
    minCamY,
    maxCamY,
    arenaHeight / 2
  );

  return { camX, camY, zoom };
}
