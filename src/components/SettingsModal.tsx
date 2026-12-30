// =============================================================
// SettingsModal.tsx — Ajustes de sensibilidad, cámara y HUD móvil
// Unificado al sistema arcade industrial SUPERFIGHTERS.
// =============================================================

import React from 'react';
import { GameSettings, GraphicsQuality, createDefaultGameSettings } from '../game/GameSettings';
import { CONTROLS_TEXT } from '../game/Controls';

const GRAPHICS_QUALITY_OPTIONS: Array<{ id: GraphicsQuality; label: string; hint: string }> = [
  { id: 'classic', label: 'CLÁSICO 2D', hint: 'Canvas 2D puro (máxima compatibilidad)' },
  { id: 'tactical', label: 'TÁCTICO', hint: 'WebGL2 luces + rim + reflejos sin bloom' },
  { id: 'ultra', label: 'ULTRA WEBGL2', hint: 'Pixel-Locked completo + Dual-Kawase Bloom' },
];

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
      className="fixed inset-0 bg-black/88 flex flex-col items-center justify-center p-2 sm:p-4 z-50 font-pixel"
    >
      <div
        className={`border-2 border-[#e5e7eb] bg-[#161a20] flex flex-col w-full max-h-[92dvh] overflow-y-auto shadow-[4px_4px_0_#000] ${
          isMobile ? 'p-3 gap-2.5 max-w-lg' : 'p-5 gap-3.5 max-w-md'
        }`}
      >
        <div className="flex items-center justify-between border-b-2 border-[#2f3640] pb-2">
          <h2 className="text-[11px] sm:text-xs font-black tracking-widest text-[#fbbf24] uppercase">
            AJUSTES DEL JUEGO
          </h2>
          <span className="text-[8px] font-mono-code text-[#9ca3af] uppercase">
            {isMobile ? 'MÓVIL' : 'PC'}
          </span>
        </div>

        {/* Sección 1: Mira y Respuesta */}
        <div className="space-y-1.5">
          <div className="text-[8px] text-[#9ca3af] uppercase tracking-widest">
            MIRA Y RESPUESTA
          </div>

          <div className="bg-[#0d0f12] border-2 border-[#2f3640] p-2.5 space-y-2">
            <label className="block space-y-1">
              <div className="flex items-center justify-between text-[8px] sm:text-[9px] text-[#e5e7eb]">
                <span>SENSIBILIDAD DE MIRA</span>
                <span className="font-mono-code tabular-nums text-[#fbbf24] font-bold">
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
                className="w-full accent-[#f59e0b] cursor-pointer"
              />
            </label>

            {isMobile && (
              <>
                <label className="block space-y-1 pt-1.5 border-t border-[#2f3640]">
                  <div className="flex items-center justify-between text-[8px] sm:text-[9px] text-[#e5e7eb]">
                    <span>SENSIBILIDAD STICK MOV</span>
                    <span className="font-mono-code tabular-nums text-[#fbbf24] font-bold">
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
                    className="w-full accent-[#f59e0b] cursor-pointer"
                  />
                </label>

                <label className="block space-y-1 pt-1.5 border-t border-[#2f3640]">
                  <div className="flex items-center justify-between text-[8px] sm:text-[9px] text-[#e5e7eb]">
                    <span>SENSIBILIDAD STICK MIRA</span>
                    <span className="font-mono-code tabular-nums text-[#fbbf24] font-bold">
                      {settings.aimStickSensitivity.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={1.8}
                    step={0.05}
                    value={settings.aimStickSensitivity}
                    aria-label="Sensibilidad stick mira"
                    onChange={(e) => updateField('aimStickSensitivity', parseFloat(e.target.value))}
                    className="w-full accent-[#f59e0b] cursor-pointer"
                  />
                </label>
              </>
            )}
          </div>
        </div>

        {/* Sección 2: Cámara y Pantalla */}
        <div className="space-y-1.5">
          <div className="text-[8px] text-[#9ca3af] uppercase tracking-widest">
            CÁMARA Y PANTALLA
          </div>

          <div className="bg-[#0d0f12] border-2 border-[#2f3640] p-2.5 space-y-2">
            <label className="block space-y-1">
              <div className="flex items-center justify-between text-[8px] sm:text-[9px] text-[#e5e7eb]">
                <span>SEGUIMIENTO DE CÁMARA</span>
                <span className="font-mono-code tabular-nums text-[#fbbf24] font-bold">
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
                className="w-full accent-[#f59e0b] cursor-pointer"
              />
            </label>

            <label className="block space-y-1 pt-1.5 border-t border-[#2f3640]">
              <div className="flex items-center justify-between text-[8px] sm:text-[9px] text-[#e5e7eb]">
                <span>ZOOM AL APUNTAR</span>
                <span className="font-mono-code tabular-nums text-[#fbbf24] font-bold">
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
                className="w-full accent-[#f59e0b] cursor-pointer"
              />
            </label>

            <label className="block space-y-1 pt-1.5 border-t border-[#2f3640]">
              <div className="flex items-center justify-between text-[8px] sm:text-[9px] text-[#e5e7eb]">
                <span>SACUDIDA DE PANTALLA</span>
                <span className="font-mono-code tabular-nums text-[#fbbf24] font-bold">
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
                className="w-full accent-[#f59e0b] cursor-pointer"
              />
            </label>

            {isMobile && (
              <>
                <label className="block space-y-1 pt-1.5 border-t border-[#2f3640]">
                  <div className="flex items-center justify-between text-[8px] sm:text-[9px] text-[#e5e7eb]">
                    <span>ZOOM CÁMARA MÓVIL</span>
                    <span className="font-mono-code tabular-nums text-[#fbbf24] font-bold">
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
                    className="w-full accent-[#f59e0b] cursor-pointer"
                  />
                </label>

                <div className="flex items-center justify-between pt-1.5 border-t border-[#2f3640] gap-2">
                  <span className="text-[8px] sm:text-[9px] text-[#e5e7eb]">DESPEJE DE ESQUINAS</span>
                  <button
                    type="button"
                    onClick={() => updateField('mobileCornerMargin', !settings.mobileCornerMargin)}
                    className={`min-h-[36px] px-3 py-1 border-2 text-[8px] font-pixel uppercase cursor-pointer active:translate-y-[2px] shadow-[2px_2px_0_#000] transition-colors whitespace-nowrap ${
                      settings.mobileCornerMargin
                        ? 'border-[#e5e7eb] bg-[#f59e0b] text-[#0d0f12] font-bold'
                        : 'border-[#2f3640] bg-[#161a20] text-[#9ca3af]'
                    }`}
                  >
                    {settings.mobileCornerMargin ? 'ACTIVO' : 'APAGADO'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Sección 2B: Gráficos y Shaders WebGL2 */}
        <div className="space-y-1.5">
          <div className="text-[8px] text-[#9ca3af] uppercase tracking-widest">
            GRÁFICOS Y SHADERS
          </div>
          <div className="bg-[#0d0f12] border-2 border-[#2f3640] p-2.5 space-y-2">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[8px] sm:text-[9px] text-[#e5e7eb]">
                <span>CALIDAD GRÁFICA</span>
                <span className="font-mono-code text-[7px] text-[#fbbf24]">60 FPS</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5" data-testid="graphics-quality-selector">
                {GRAPHICS_QUALITY_OPTIONS.map((opt) => {
                  const active = settings.graphicsQuality === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`graphics-quality-${opt.id}`}
                      title={opt.hint}
                      onClick={() => updateField('graphicsQuality', opt.id)}
                      className={`min-h-[34px] px-1.5 py-1 border-2 text-[6.5px] sm:text-[7px] font-pixel uppercase cursor-pointer active:translate-y-[2px] shadow-[2px_2px_0_#000] transition-colors text-center ${
                        active
                          ? 'border-[#e5e7eb] bg-[#f59e0b] text-[#0d0f12] font-black'
                          : 'border-[#2f3640] bg-[#161a20] text-[#d1d5db] hover:border-[#9ca3af]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-1.5 border-t border-[#2f3640] gap-2">
              <span className="text-[8px] sm:text-[9px] text-[#e5e7eb]">REDUCIR FLASHES</span>
              <button
                type="button"
                data-testid="toggle-reduce-impact-flashes"
                onClick={() => updateField('reduceImpactFlashes', !settings.reduceImpactFlashes)}
                className={`min-h-[34px] px-3 py-1 border-2 text-[7.5px] font-pixel uppercase cursor-pointer active:translate-y-[2px] shadow-[2px_2px_0_#000] transition-colors whitespace-nowrap ${
                  settings.reduceImpactFlashes
                    ? 'border-[#e5e7eb] bg-[#f59e0b] text-[#0d0f12] font-bold'
                    : 'border-[#2f3640] bg-[#161a20] text-[#9ca3af]'
                }`}
              >
                {settings.reduceImpactFlashes ? 'ACTIVO' : 'NORMAL'}
              </button>
            </div>
          </div>
        </div>

        {/* Sección 3: Controles HUD Móvil */}
        {isMobile && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[8px] text-[#9ca3af] uppercase tracking-widest">
                CONTROLES HUD MÓVIL
              </span>
              <span className="text-[8px] font-mono-code text-[#fbbf24]">
                {settings.mobileHud.mode === 'custom' ? 'Personalizado' : 'Zona segura'}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={onOpenMobileHudEditor}
                data-testid="open-mobile-hud-editor"
                className="flex-1 px-3 py-2.5 min-h-[42px] bg-[#0d0f12] hover:bg-[#e5e7eb] hover:text-[#0d0f12] text-[#fbbf24] border-2 border-[#f59e0b] shadow-[3px_3px_0_#000] text-[8px] sm:text-[9px] font-pixel cursor-pointer active:translate-y-[2px] transition-colors text-center whitespace-nowrap"
              >
                EDITAR POSICIÓN HUD (EN VIVO)
              </button>

              {settings.mobileHud.mode === 'custom' && (
                <button
                  type="button"
                  onClick={handleResetMobileHudSafe}
                  className="px-3 py-2.5 min-h-[42px] bg-[#0d0f12] hover:bg-[#2f3640] text-[#e5e7eb] border-2 border-[#2f3640] shadow-[3px_3px_0_#000] text-[8px] font-pixel cursor-pointer active:translate-y-[2px] transition-colors whitespace-nowrap"
                >
                  ZONA SEGURA
                </button>
              )}
            </div>
          </div>
        )}

        {/* Sección 4: Guía rápida de controles */}
        <div className="space-y-1.5">
          <div className="text-[8px] text-[#9ca3af] uppercase tracking-widest">
            GUÍA DE CONTROLES
          </div>
          <div className="bg-[#0d0f12] border-2 border-[#2f3640] p-2.5 space-y-2 text-[8px] leading-relaxed text-[#d1d5db]">
            <div>
              <div className="text-[#fbbf24] font-bold uppercase mb-0.5">{CONTROLS_TEXT.MOBILE_TITLE}</div>
              <div>• {CONTROLS_TEXT.MOBILE_MOVE}</div>
              <div>• {CONTROLS_TEXT.MOBILE_AIM_FIRE}</div>
              <div>• {CONTROLS_TEXT.MOBILE_ACTIONS}</div>
            </div>
            <div className="pt-1.5 border-t border-[#2f3640]">
              <div className="text-[#e5e7eb] font-bold uppercase mb-0.5">PC / TECLADO</div>
              <div>
                • {CONTROLS_TEXT.SOLO_MOVE} · {CONTROLS_TEXT.SOLO_ACTIONS}
              </div>
              <div>
                • Mantener M = Apuntar · E = Recoger · 1-4 = Ranuras · {CONTROLS_TEXT.ROLL_HINT}
              </div>
            </div>
          </div>
        </div>

        {/* Acciones finales */}
        <div className="flex items-center gap-2 pt-2 border-t-2 border-[#2f3640]">
          <button
            type="button"
            onClick={handleResetAll}
            className="px-3 py-2.5 min-h-[42px] bg-[#0d0f12] hover:bg-[#2f3640] text-[#d1d5db] border-2 border-[#2f3640] shadow-[3px_3px_0_#000] text-[8px] font-pixel cursor-pointer active:translate-y-[2px] transition-colors whitespace-nowrap"
          >
            RESTABLECER
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2.5 min-h-[42px] bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0d0f12] font-black border-2 border-[#e5e7eb] shadow-[3px_3px_0_#000] text-[9px] sm:text-[10px] font-pixel cursor-pointer active:translate-y-[2px] transition-colors text-center whitespace-nowrap"
          >
            GUARDAR Y VOLVER
          </button>
        </div>
      </div>
    </div>
  );
};
