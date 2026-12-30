import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GAME_SETTINGS,
  clampGameSettings,
  computeArenaCameraTransform,
  createDefaultGameSettings,
  resetSingleMobileHudControl,
} from './GameSettings';
import { PlayerFSM } from './PlayerFSM';
import { createPlayerState, PlayerFSMState } from './PlayerState';
import { separateOverlappingFighters } from './PhysicsStep';

test('clampGameSettings acota sensibilidades y diseño HUD dentro de rangos válidos', () => {
  const clamped = clampGameSettings({
    aimSensitivity: 9.9,
    joystickSensitivity: 0.01,
    cameraFollowStrength: 2,
    aimZoomAmount: 4,
    screenShakeIntensity: -1,
    mobileHud: {
      mode: 'custom',
      buttonArrangement: 'individual',
      joystick: { xPct: 0, yPct: 120, scale: 3, opacity: 0 },
      buttonsGroup: { xPct: 99, yPct: -10, scale: 0.2, opacity: 2 },
      individualButtons: {
        triangle: { xPct: 50, yPct: 50, scale: 1.1, opacity: 0.8 },
        square: { xPct: 40, yPct: 60, scale: 1.0, opacity: 0.9 },
        circle: { xPct: 60, yPct: 60, scale: 1.0, opacity: 0.9 },
        cross: { xPct: 50, yPct: 75, scale: 1.0, opacity: 0.9 },
      },
    },
  });

  assert.equal(clamped.aimSensitivity, 2.2);
  assert.equal(clamped.joystickSensitivity, 0.6);
  assert.equal(clamped.cameraFollowStrength, 1);
  assert.equal(clamped.aimZoomAmount, 1.25);
  assert.equal(clamped.screenShakeIntensity, 0);
  assert.equal(clamped.mobileHud.mode, 'custom');
  assert.equal(clamped.mobileHud.buttonArrangement, 'individual');
  assert.equal(clamped.mobileHud.joystick.xPct, 5);
  assert.equal(clamped.mobileHud.joystick.yPct, 93);
  assert.equal(clamped.mobileHud.joystick.scale, 1.35);
  assert.equal(clamped.mobileHud.joystick.opacity, 0.35);
  // Compatibilidad hacia atrás: roll y swap faltantes en localStorage legacy se hidratan con defecto válido
  assert.ok(clamped.mobileHud.individualButtons.roll);
  assert.ok(clamped.mobileHud.individualButtons.swap);
  assert.equal(
    clamped.mobileHud.individualButtons.roll?.xPct,
    DEFAULT_GAME_SETTINGS.mobileHud.individualButtons.roll?.xPct
  );
  assert.equal(
    clamped.mobileHud.individualButtons.swap?.xPct,
    DEFAULT_GAME_SETTINGS.mobileHud.individualButtons.swap?.xPct
  );

  // Cuando roll y swap se envían fuera de rango, también se acotan correctamente
  const customRollSwap = clampGameSettings({
    mobileHud: {
      ...DEFAULT_GAME_SETTINGS.mobileHud,
      mode: 'custom',
      buttonArrangement: 'individual',
      individualButtons: {
        ...DEFAULT_GAME_SETTINGS.mobileHud.individualButtons,
        roll: { xPct: -10, yPct: 120, scale: 2.5, opacity: 0.1 },
        swap: { xPct: 110, yPct: 2, scale: 0.2, opacity: 1.9 },
      },
    },
  });
  assert.equal(customRollSwap.mobileHud.individualButtons.roll?.xPct, 5);
  assert.equal(customRollSwap.mobileHud.individualButtons.roll?.yPct, 93);
  assert.equal(customRollSwap.mobileHud.individualButtons.roll?.scale, 1.35);
  assert.equal(customRollSwap.mobileHud.individualButtons.roll?.opacity, 0.35);
  assert.equal(customRollSwap.mobileHud.individualButtons.swap?.xPct, 95);
  assert.equal(customRollSwap.mobileHud.individualButtons.swap?.yPct, 12);
  assert.equal(customRollSwap.mobileHud.individualButtons.swap?.scale, 0.75);
  assert.equal(customRollSwap.mobileHud.individualButtons.swap?.opacity, 1.0);

  const def = createDefaultGameSettings();
  assert.equal(def.mobileHud.mode, DEFAULT_GAME_SETTINGS.mobileHud.mode);
  assert.notEqual(def.mobileHud, DEFAULT_GAME_SETTINGS.mobileHud);
});

test('computeArenaCameraTransform respeta zoom 1.00x sin recortar bordes y acota zoom activo', () => {
  const fullView = computeArenaCameraTransform({
    arenaWidth: 960,
    arenaHeight: 540,
    focusX: 40,
    focusY: 480,
    aimDirX: -1,
    aimDirY: 0,
    isAiming: true,
    cameraFollowStrength: 0.8,
    aimZoomAmount: 1.0,
    prevCamX: 480,
    prevCamY: 270,
    prevZoom: 1.0,
  });
  assert.equal(fullView.zoom, 1.0);
  assert.equal(fullView.camX, 480);
  assert.equal(fullView.camY, 270);

  let state = { camX: 480, camY: 270, zoom: 1.0 };
  for (let i = 0; i < 40; i++) {
    state = computeArenaCameraTransform({
      arenaWidth: 960,
      arenaHeight: 540,
      focusX: 60,
      focusY: 470,
      aimDirX: -1,
      aimDirY: 0,
      isAiming: true,
      cameraFollowStrength: 1.0,
      aimZoomAmount: 1.25,
      prevCamX: state.camX,
      prevCamY: state.camY,
      prevZoom: state.zoom,
    });
  }
  assert.ok(state.zoom > 1.2 && state.zoom <= 1.25);
  const halfW = 960 / (2 * state.zoom);
  const halfH = 540 / (2 * state.zoom);
  assert.ok(state.camX >= halfW && state.camX <= 960 - halfW);
  assert.ok(state.camY >= halfH && state.camY <= 540 - halfH);
});

test('PlayerFSM sale limpiamente de Roll a Idle al terminar rollTicks (evita bot atrapado rodando)', () => {
  const bot = createPlayerState(2, 'MATÓN', true, 500, 460);
  const entered = PlayerFSM.tryTransition(bot, PlayerFSMState.Roll);
  assert.equal(entered, true);
  assert.equal(bot.fsm, PlayerFSMState.Roll);

  // Mientras rollTicks > 0, no se debe interrumpir con Walk/Run
  assert.equal(PlayerFSM.canTransition(bot.fsm, PlayerFSMState.Run, bot), false);

  // Al completar la duración de la rodada, debe volver a Idle automáticamente
  for (let i = 0; i < 40; i++) {
    PlayerFSM.tick(bot);
  }
  assert.equal(bot.fsm, PlayerFSMState.Idle);
  assert.equal(bot.rollTicks, 0);
});

test('separateOverlappingFighters separa suavemente luchadores superpuestos en el mismo eje X', () => {
  const p1 = createPlayerState(1, 'NINJA', false, 480, 460);
  const maton = createPlayerState(2, 'MATÓN', true, 480, 460);

  for (let i = 0; i < 10; i++) {
    separateOverlappingFighters([p1, maton], 960, 22);
  }
  assert.ok(Math.abs(maton.x - p1.x) >= 21.5, `Separación insuficiente: ${Math.abs(maton.x - p1.x)}`);
});

test('computeArenaCameraTransform en móvil aplica zoom cercano y margen de esquinas para despejar controles', () => {
  const clamped = clampGameSettings({ mobileCameraZoom: 2.4, mobileCornerMargin: false });
  assert.equal(clamped.mobileCameraZoom, 1.55);
  assert.equal(clamped.mobileCornerMargin, false);

  // Teléfono panorámico (~20:9 => viewport lógico 1200x540), jugador en la esquina inferior izquierda (x=24, y=500)
  let state = { camX: 480, camY: 270, zoom: 1.35 };
  const viewW = 1200;
  const viewH = 540;
  const baseZoom = 1.35;
  const overscrollX = Math.round((viewW / baseZoom) * 0.19);
  const overscrollBottom = Math.round((viewH / baseZoom) * 0.16);

  for (let i = 0; i < 50; i++) {
    state = computeArenaCameraTransform({
      arenaWidth: 960,
      arenaHeight: 540,
      viewportWidth: viewW,
      viewportHeight: viewH,
      focusX: 24,
      focusY: 500,
      aimDirX: -1,
      aimDirY: 0,
      isAiming: false,
      cameraFollowStrength: 0.35,
      aimZoomAmount: 1.0,
      baseZoom,
      edgeOverscrollX: overscrollX,
      edgeOverscrollTop: 22,
      edgeOverscrollBottom: overscrollBottom,
      prevCamX: state.camX,
      prevCamY: state.camY,
      prevZoom: state.zoom,
    });
  }

  assert.ok(Math.abs(state.zoom - 1.35) < 0.01);
  // Posición en pantalla de la esquina izquierda (x=24): debe quedar despejada hacia el interior (>16% del ancho)
  const playerScreenX = (24 - state.camX) * state.zoom + viewW / 2;
  assert.ok(
    playerScreenX / viewW > 0.16,
    `La esquina izquierda quedó demasiado pegada al borde: ${(playerScreenX / viewW).toFixed(3)}`
  );
  // Posición vertical del suelo (y=500): debe elevarse por encima del borde inferior (<84% del alto)
  const playerScreenY = (500 - state.camY) * state.zoom + viewH / 2;
  assert.ok(
    playerScreenY / viewH < 0.84,
    `El borde inferior quedó demasiado bajo: ${(playerScreenY / viewH).toFixed(3)}`
  );
});

test('DEFAULT_GAME_SETTINGS usa modo individual por defecto y acota aimStickSensitivity con compatibilidad legacy', () => {
  assert.equal(DEFAULT_GAME_SETTINGS.mobileHud.buttonArrangement, 'individual');
  assert.equal(DEFAULT_GAME_SETTINGS.aimStickSensitivity, 1.0);

  // Legacy JSON sin aimStickSensitivity hidrata a 1.0
  const legacyHydrated = clampGameSettings({
    aimSensitivity: 1.2,
    joystickSensitivity: 1.1,
  });
  assert.equal(legacyHydrated.aimStickSensitivity, 1.0);
  assert.equal(legacyHydrated.mobileHud.buttonArrangement, 'individual');

  // Acotación en extremos [0.60, 1.80]
  assert.equal(clampGameSettings({ aimStickSensitivity: 0.1 }).aimStickSensitivity, 0.6);
  assert.equal(clampGameSettings({ aimStickSensitivity: 3.5 }).aimStickSensitivity, 1.8);
  assert.equal(clampGameSettings({ aimStickSensitivity: 1.35 }).aimStickSensitivity, 1.35);
});

test('resetSingleMobileHudControl restablece solo la pieza solicitada sin alterar las demás', () => {
  const base = createDefaultGameSettings().mobileHud;
  const customized = {
    ...base,
    mode: 'custom' as const,
    buttonArrangement: 'individual' as const,
    joystick: { xPct: 22, yPct: 68, scale: 1.25, opacity: 0.7 },
    buttonsGroup: { xPct: 80, yPct: 62, scale: 1.2, opacity: 0.65 },
    individualButtons: {
      ...base.individualButtons,
      circle: { xPct: 77, yPct: 66, scale: 1.3, opacity: 0.6 },
      square: { xPct: 65, yPct: 72, scale: 0.9, opacity: 0.8 },
      roll: { xPct: 60, yPct: 85, scale: 1.15, opacity: 0.75 },
    },
  };

  // Restablecer solo el joystick deja intactos circle, square, roll y buttonsGroup
  const afterJoystickReset = resetSingleMobileHudControl(customized, 'joystick');
  assert.deepEqual(afterJoystickReset.joystick, DEFAULT_GAME_SETTINGS.mobileHud.joystick);
  assert.deepEqual(afterJoystickReset.individualButtons.circle, customized.individualButtons.circle);
  assert.deepEqual(afterJoystickReset.individualButtons.square, customized.individualButtons.square);
  assert.deepEqual(afterJoystickReset.individualButtons.roll, customized.individualButtons.roll);
  assert.deepEqual(afterJoystickReset.buttonsGroup, customized.buttonsGroup);
  assert.equal(afterJoystickReset.mode, 'custom');
  assert.equal(afterJoystickReset.buttonArrangement, 'individual');

  // Restablecer solo circle deja intacto el joystick y square
  const afterCircleReset = resetSingleMobileHudControl(customized, 'circle');
  assert.deepEqual(
    afterCircleReset.individualButtons.circle,
    DEFAULT_GAME_SETTINGS.mobileHud.individualButtons.circle
  );
  assert.deepEqual(afterCircleReset.joystick, customized.joystick);
  assert.deepEqual(afterCircleReset.individualButtons.square, customized.individualButtons.square);
  assert.deepEqual(afterCircleReset.individualButtons.roll, customized.individualButtons.roll);
});

test('graphicsQuality y reduceImpactFlashes tienen valores por defecto seguros y retrocompatibilidad legacy', () => {
  assert.equal(DEFAULT_GAME_SETTINGS.graphicsQuality, 'ultra');
  assert.equal(DEFAULT_GAME_SETTINGS.reduceImpactFlashes, false);

  const legacy = clampGameSettings({ aimSensitivity: 1.1 });
  assert.equal(legacy.graphicsQuality, 'ultra');
  assert.equal(legacy.reduceImpactFlashes, false);

  assert.equal(clampGameSettings({ graphicsQuality: 'classic' }).graphicsQuality, 'classic');
  assert.equal(clampGameSettings({ graphicsQuality: 'tactical' }).graphicsQuality, 'tactical');
  assert.equal(
    clampGameSettings({ graphicsQuality: 'invalid' as unknown as 'ultra' }).graphicsQuality,
    'ultra'
  );
  assert.equal(clampGameSettings({ reduceImpactFlashes: true }).reduceImpactFlashes, true);
});

