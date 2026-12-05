// =============================================================
// SettingsModal.tsx — Ajustes detallados de sensibilidad, cámara
// y acceso al editor HUD móvil desde el menú de Pausa.
// =============================================================

import React from 'react';
import { GameSettings, createDefaultGameSettings } from '../game/GameSettings';
import { CONTROLS_TEXT } from '../game/Controls';

interface SettingsModalProps {
  settings: GameSettings;
  isMobile: boolean;
  onChange: (next: GameSettings) => void;
  onOpenMobileHudEditor: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  isMobile,
  onChange,
  onOpenMobileHudEditor,
  onClose,
}) => {
  const updateField = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const handleResetAll = () => {
    onChange(createDefaultGameSettings());
  };

  const handleResetMobileHudSafe = () => {
    const def = createDefaultGameSettings();
    onChange({
      ...settings,
      mobileHud: def.mobileHud,
    });
  };

  return (
    <div
      data-testid="settings-modal"
      className="fixed inset-0 bg-black/90 flex flex-col items-center justify-center p-2 sm:p-4 z-50 font-pixel"
    >
      <div
        className={`border-2 border-white bg-black flex flex-col w-full max-h-[92dvh] overflow-y-auto shadow-[0_0_24px_rgba(0,0,0,0.9)] ${
          isMobile ? 'p-3 gap-2.5 max-w-lg' : 'p-5 gap-3.5 max-w-md'
        }`}
      >
        <div className="flex items-center justify-between border-b-2 border-white/25 pb-2">
          <h2 className="text-xs sm:text-sm font-bold tracking-widest text-yellow-400 uppercase">
            AJUSTES DEL JUEGO
          </h2>
          <span className="text-[8px] font-mono-code text-neutral-400 uppercase">
            {isMobile ? 'MÓVIL' : 'PC'}
          </span>
        </div>

        {/* Sección 1: Sensibilidad de Mira y Controles */}
        <div className="space-y-2.5">
          <div className="text-[9px] text-cyan-300 uppercase tracking-wider">
            Mira y Respuesta
          </div>

          <div className="bg-neutral-950 border border-white/25 p-2.5 space-y-2">
            <label className="block space-y-1">
              <div className="flex items-center justify-between text-[9px] text-neutral-200">
                <span>SENSIBILIDAD DE MIRA</span>
                <span className="font-mono-code tabular-nums text-yellow-300 font-bold">
                  {settings.aimSensitivity.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.2}
                step={0.05}
                value={settings.aimSensitivity}
                aria-label="Sensibilidad de mira"
                onChange={(e) => updateField('aimSensitivity', parseFloat(e.target.value))}
                className="w-full accent-yellow-400 cursor-pointer"
              />
            </label>

            {isMobile && (
              <label className="block space-y-1 pt-1 border-t border-white/10">
                <div className="flex items-center justify-between text-[9px] text-neutral-200">
                  <span>SENSIBILIDAD JOYSTICK</span>
                  <span className="font-mono-code tabular-nums text-cyan-300 font-bold">
                    {settings.joystickSensitivity.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1.8}
                  step={0.05}
                  value={settings.joystickSensitivity}
                  aria-label="Sensibilidad joystick"
                  onChange={(e) => updateField('joystickSensitivity', parseFloat(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>
            )}
          </div>
        </div>

        {/* Sección 2: Cámara y Pantalla */}
        <div className="space-y-2.5">
          <div className="text-[9px] text-cyan-300 uppercase tracking-wider">
            Cámara y Pantalla
          </div>

          <div className="bg-neutral-950 border border-white/25 p-2.5 space-y-2">
            <label className="block space-y-1">
              <div className="flex items-center justify-between text-[9px] text-neutral-200">
                <span>SEGUIMIENTO DE CÁMARA</span>
                <span className="font-mono-code tabular-nums text-yellow-300 font-bold">
                  {Math.round(settings.cameraFollowStrength * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.cameraFollowStrength}
                aria-label="Seguimiento de cámara"
                onChange={(e) => updateField('cameraFollowStrength', parseFloat(e.target.value))}
                className="w-full accent-yellow-400 cursor-pointer"
              />
            </label>

            <label className="block space-y-1 pt-1 border-t border-white/10">
              <div className="flex items-center justify-between text-[9px] text-neutral-200">
                <span>ZOOM AL APUNTAR</span>
                <span className="font-mono-code tabular-nums text-yellow-300 font-bold">
                  {settings.aimZoomAmount.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={1.0}
                max={1.25}
                step={0.01}
                value={settings.aimZoomAmount}
                aria-label="Zoom al apuntar"
                onChange={(e) => updateField('aimZoomAmount', parseFloat(e.target.value))}
                className="w-full accent-yellow-400 cursor-pointer"
              />
            </label>

            <label className="block space-y-1 pt-1 border-t border-white/10">
              <div className="flex items-center justify-between text-[9px] text-neutral-200">
                <span>SACUDIDA DE PANTALLA</span>
                <span className="font-mono-code tabular-nums text-yellow-300 font-bold">
                  {Math.round(settings.screenShakeIntensity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.1}
                value={settings.screenShakeIntensity}
                aria-label="Sacudida de pantalla"
                onChange={(e) => updateField('screenShakeIntensity', parseFloat(e.target.value))}
                className="w-full accent-yellow-400 cursor-pointer"
              />
            </label>

            {isMobile && (
              <>
                <label className="block space-y-1 pt-1 border-t border-white/10">
                  <div className="flex items-center justify-between text-[9px] text-neutral-200">
                    <span>ZOOM CÁMARA MÓVIL</span>
                    <span className="font-mono-code tabular-nums text-cyan-300 font-bold">
                      {settings.mobileCameraZoom.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1.0}
                    max={1.55}
                    step={0.05}
                    value={settings.mobileCameraZoom}
                    aria-label="Zoom cámara móvil"
                    onChange={(e) => updateField('mobileCameraZoom', parseFloat(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </label>

                <div className="flex items-center justify-between pt-1.5 border-t border-white/10 gap-2">
                  <span className="text-[9px] text-neutral-200">DESPEJE DE ESQUINAS</span>
                  <button
                    type="button"
                    onClick={() => updateField('mobileCornerMargin', !settings.mobileCornerMargin)}
                    className={`min-h-[36px] px-3 py-1 border text-[8px] font-pixel uppercase cursor-pointer transition whitespace-nowrap ${
                      settings.mobileCornerMargin
                        ? 'border-yellow-400 bg-yellow-400/15 text-yellow-300'
                        : 'border-neutral-700 bg-neutral-900 text-neutral-400'
                    }`}
                  >
                    {settings.mobileCornerMargin ? 'ACTIVO' : 'APAGADO'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Sección 3: Controles HUD Móvil (Exclusivo para dispositivos móviles/táctiles) */}
        {isMobile && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[9px] text-emerald-300 uppercase tracking-wider">
                Controles HUD Móvil
              </span>
              <span className="text-[8px] font-mono-code text-neutral-400">
                {settings.mobileHud.mode === 'custom' ? 'Libre personalizado' : 'Zona segura'}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                onClick={onOpenMobileHudEditor}
                data-testid="open-mobile-hud-editor"
                className="flex-1 px-3 py-2.5 min-h-[44px] bg-emerald-950/80 hover:bg-emerald-800 text-emerald-200 border-2 border-emerald-400 text-[9px] font-pixel cursor-pointer transition text-center whitespace-nowrap"
              >
                EDITAR POSICIÓN HUD (EN VIVO)
              </button>

              {settings.mobileHud.mode === 'custom' && (
                <button
                  onClick={handleResetMobileHudSafe}
                  className="px-3 py-2.5 min-h-[44px] bg-neutral-900 hover:bg-neutral-800 text-amber-300 border border-amber-400/70 text-[8px] font-pixel cursor-pointer transition whitespace-nowrap"
                >
                  VOLVER A ZONA SEGURA
                </button>
              )}
            </div>
          </div>
        )}

        {/* Sección 4: Guía rápida de controles (Móvil + PC) */}
        <div className="space-y-2">
          <div className="text-[9px] text-cyan-300 uppercase tracking-wider">
            Guía de Controles
          </div>
          <div className="bg-neutral-950 border border-white/25 p-2.5 space-y-2 text-[8px] leading-relaxed text-neutral-300">
            <div>
              <div className="text-white font-bold uppercase mb-0.5">{CONTROLS_TEXT.MOBILE_TITLE}</div>
              <div>• {CONTROLS_TEXT.MOBILE_MOVE}</div>
              <div>• {CONTROLS_TEXT.MOBILE_AIM_FIRE}</div>
              <div>• {CONTROLS_TEXT.MOBILE_ACTIONS}</div>
            </div>
            <div className="pt-1.5 border-t border-white/10">
              <div className="text-yellow-300 font-bold uppercase mb-0.5">PC / TECLADO</div>
              <div>• {CONTROLS_TEXT.SOLO_MOVE} · {CONTROLS_TEXT.SOLO_ACTIONS}</div>
              <div>• Mantener M = Apuntar · E = Recoger · 1-4 = Ranuras · {CONTROLS_TEXT.ROLL_HINT}</div>
            </div>
          </div>
        </div>

        {/* Acciones finales */}
        <div className="flex items-center gap-2 pt-2 border-t border-white/20">
          <button
            onClick={handleResetAll}
            className="px-3 py-2.5 min-h-[42px] bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-white/50 text-[8px] font-pixel cursor-pointer transition whitespace-nowrap"
          >
            RESTABLECER
          </button>
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 min-h-[42px] bg-yellow-400 hover:bg-yellow-300 text-black font-bold border-2 border-white text-[10px] font-pixel cursor-pointer transition text-center whitespace-nowrap"
          >
            GUARDAR Y VOLVER
          </button>
        </div>
      </div>
    </div>
  );
};
