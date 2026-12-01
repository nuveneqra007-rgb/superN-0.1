// =============================================================
// MobilePSPControls.tsx — Controles táctiles estilo PSP (Multi-Touch)
// Soporta rieles laterales seguros (por defecto) o posicionamiento
// libre personalizado en toda la pantalla desde el Editor HUD.
// =============================================================

import React, { useRef, useState, useCallback, useEffect } from 'react';
import { MobileHudSettings } from '../game/GameSettings';

interface MobilePSPControlsProps {
  onVirtualKey: (code: string, pressed: boolean) => void;
  dockSide?: 'left' | 'right' | 'both';
  joystickSensitivity?: number;
  customHud?: MobileHudSettings;
  resetSignal?: number;
}

export const MobilePSPControls: React.FC<MobilePSPControlsProps> = ({
  onVirtualKey,
  dockSide = 'both',
  joystickSensitivity = 1.0,
  customHud,
  resetSignal = 0,
}) => {
  const stickBaseRef = useRef<HTMLDivElement>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const activeStickKeysRef = useRef<Set<string>>(new Set());
  const activeButtonKeysRef = useRef<Map<string, string>>(new Map());
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [pressedBtns, setPressedBtns] = useState<Record<string, boolean>>({});

  const updateStickKeys = useCallback(
    (nextKeys: Set<string>) => {
      const prev = activeStickKeysRef.current;
      prev.forEach((k) => {
        if (!nextKeys.has(k)) {
          onVirtualKey(k, false);
        }
      });
      nextKeys.forEach((k) => {
        if (!prev.has(k)) {
          onVirtualKey(k, true);
        }
      });
      activeStickKeysRef.current = nextKeys;
    },
    [onVirtualKey]
  );

  const processStickPosition = useCallback(
    (clientX: number, clientY: number) => {
      const base = stickBaseRef.current;
      if (!base) return;
      const rect = base.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const maxRadius = Math.max(16, rect.width * 0.42);

      let dx = clientX - centerX;
      let dy = clientY - centerY;
      const dist = Math.hypot(dx, dy);

      if (dist > maxRadius) {
        const scale = maxRadius / dist;
        dx *= scale;
        dy *= scale;
      }

      const cssScale = rect.width / 96;
      setKnobPos({ x: dx / Math.max(0.5, cssScale), y: dy / Math.max(0.5, cssScale) });

      const sens = Math.max(0.6, Math.min(1.8, joystickSensitivity));
      const normX = (dx / maxRadius) * sens;
      const normY = (dy / maxRadius) * sens;
      const next = new Set<string>();

      // Eje horizontal (deadzone 0.22, correr > 0.72 modulados por sensibilidad)
      if (normX < -0.22) {
        next.add('KeyA');
        if (Math.abs(normX) > 0.72) next.add('ShiftLeft');
      } else if (normX > 0.22) {
        next.add('KeyD');
        if (Math.abs(normX) > 0.72) next.add('ShiftLeft');
      }

      // Eje vertical (arriba = saltar/apuntar arriba, abajo = agachar/apuntar abajo)
      if (normY < -0.45) {
        next.add('KeyW');
      } else if (normY > 0.42) {
        next.add('KeyS');
      }

      updateStickKeys(next);
    },
    [updateStickKeys, joystickSensitivity]
  );

  const resetStick = useCallback(() => {
    stickPointerIdRef.current = null;
    setKnobPos({ x: 0, y: 0 });
    updateStickKeys(new Set());
  }, [updateStickKeys]);

  const resetAllControls = useCallback(() => {
    resetStick();
    if (activeButtonKeysRef.current.size > 0) {
      activeButtonKeysRef.current.forEach((keyCode) => {
        onVirtualKey(keyCode, false);
      });
      activeButtonKeysRef.current.clear();
    }
    setPressedBtns({});
  }, [resetStick, onVirtualKey]);

  useEffect(() => {
    resetAllControls();
  }, [resetSignal, resetAllControls]);

  useEffect(() => {
    const handleGlobalRelease = () => {
      resetAllControls();
    };
    window.addEventListener('blur', handleGlobalRelease);
    window.addEventListener('orientationchange', handleGlobalRelease);
    document.addEventListener('visibilitychange', handleGlobalRelease);
    return () => {
      window.removeEventListener('blur', handleGlobalRelease);
      window.removeEventListener('orientationchange', handleGlobalRelease);
      document.removeEventListener('visibilitychange', handleGlobalRelease);
    };
  }, [resetAllControls]);

  const bindActionButton = (id: string, keyCode: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer already inactive
      }
      activeButtonKeysRef.current.set(id, keyCode);
      setPressedBtns((prev) => ({ ...prev, [id]: true }));
      onVirtualKey(keyCode, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      activeButtonKeysRef.current.delete(id);
      setPressedBtns((prev) => ({ ...prev, [id]: false }));
      onVirtualKey(keyCode, false);
    },
    onPointerCancel: (e: React.PointerEvent) => {
      e.preventDefault();
      activeButtonKeysRef.current.delete(id);
      setPressedBtns((prev) => ({ ...prev, [id]: false }));
      onVirtualKey(keyCode, false);
    },
    onLostPointerCapture: () => {
      if (activeButtonKeysRef.current.has(id)) {
        activeButtonKeysRef.current.delete(id);
        setPressedBtns((prev) => ({ ...prev, [id]: false }));
        onVirtualKey(keyCode, false);
      }
    },
  });

  const joystickNode = (
    <div
      ref={stickBaseRef}
      data-testid="mobile-joystick"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        } catch {
          // Ignore if pointer already inactive
        }
        stickPointerIdRef.current = e.pointerId;
        processStickPosition(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (stickPointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        processStickPosition(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (stickPointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        resetStick();
      }}
      onPointerCancel={(e) => {
        if (stickPointerIdRef.current !== e.pointerId) return;
        resetStick();
      }}
      onLostPointerCapture={(e) => {
        if (stickPointerIdRef.current !== e.pointerId) return;
        resetStick();
      }}
      className="relative w-24 h-24 rounded-full bg-neutral-900/75 border-2 border-white/30 shadow-[0_0_16px_rgba(0,0,0,0.75)] flex items-center justify-center touch-none pointer-events-auto select-none"
    >
      <div className="w-14 h-14 rounded-full border border-white/15 pointer-events-none" />
      <div
        style={{
          transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
        }}
        className="absolute w-11 h-11 rounded-full bg-gradient-to-b from-neutral-600/90 to-neutral-900/95 border-2 border-white/45 shadow-[0_4px_10px_rgba(0,0,0,0.8)] flex items-center justify-center pointer-events-none"
      >
        <div className="w-5 h-5 rounded-full border border-white/15 bg-neutral-800/85" />
      </div>
    </div>
  );

  const buttonsNode = (
    <div
      data-testid="mobile-psp-buttons"
      className="relative w-32 h-32 sm:w-34 sm:h-34 pointer-events-auto touch-none select-none"
    >
      {/* △ Triángulo (Arriba) — Granadas */}
      <button
        {...bindActionButton('triangle', 'Comma')}
        aria-label="Granada"
        className={`absolute top-0 left-1/2 -translate-x-1/2 w-11 h-11 rounded-full border-2 flex flex-col items-center justify-center transition-transform touch-none ${
          pressedBtns.triangle
            ? 'bg-emerald-500/85 border-emerald-200 scale-90'
            : 'bg-neutral-900/75 border-emerald-400/75'
        } shadow-lg`}
      >
        <span className="text-sm font-black text-emerald-300 leading-none">△</span>
        <span className="text-[6px] font-mono-code text-white/80 uppercase">Bomba</span>
      </button>

      {/* □ Cuadrado (Izquierda) — Melee / Espada */}
      <button
        {...bindActionButton('square', 'KeyN')}
        aria-label="Combate Melee"
        className={`absolute top-1/2 left-0 -translate-y-1/2 w-11 h-11 rounded-full border-2 flex flex-col items-center justify-center transition-transform touch-none ${
          pressedBtns.square
            ? 'bg-pink-500/85 border-pink-200 scale-90'
            : 'bg-neutral-900/75 border-pink-400/75'
        } shadow-lg`}
      >
        <span className="text-sm font-black text-pink-300 leading-none">□</span>
        <span className="text-[6px] font-mono-code text-white/80 uppercase">Melee</span>
      </button>

      {/* ○ Círculo (Derecha) — Disparar / Apuntar */}
      <button
        {...bindActionButton('circle', 'KeyM')}
        aria-label="Disparar o Apuntar"
        className={`absolute top-1/2 right-0 -translate-y-1/2 w-11 h-11 rounded-full border-2 flex flex-col items-center justify-center transition-transform touch-none ${
          pressedBtns.circle
            ? 'bg-rose-500/90 border-rose-200 scale-90'
            : 'bg-neutral-900/75 border-rose-400/80'
        } shadow-lg`}
      >
        <span className="text-sm font-black text-rose-300 leading-none">○</span>
        <span className="text-[6px] font-mono-code text-white/80 uppercase">Fuego</span>
      </button>

      {/* ✕ Equis (Abajo) — Saltar */}
      <button
        {...bindActionButton('cross', 'KeyW')}
        aria-label="Saltar"
        className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-11 h-11 rounded-full border-2 flex flex-col items-center justify-center transition-transform touch-none ${
          pressedBtns.cross
            ? 'bg-sky-500/90 border-sky-200 scale-90'
            : 'bg-neutral-900/75 border-sky-400/80'
        } shadow-lg`}
      >
        <span className="text-sm font-black text-sky-300 leading-none">✕</span>
        <span className="text-[6px] font-mono-code text-white/80 uppercase">Salto</span>
      </button>
    </div>
  );

  // Modo personalizado libre sobre pantalla completa
  if (customHud && customHud.mode === 'custom') {
    const individualSpecs: Array<{
      id: 'triangle' | 'square' | 'circle' | 'cross';
      keyCode: string;
      aria: string;
      symbol: string;
      label: string;
      activeCls: string;
      idleCls: string;
      textCls: string;
    }> = [
      {
        id: 'triangle',
        keyCode: 'Comma',
        aria: 'Granada',
        symbol: '△',
        label: 'Bomba',
        activeCls: 'bg-emerald-500/85 border-emerald-200 scale-90',
        idleCls: 'bg-neutral-900/75 border-emerald-400/75',
        textCls: 'text-emerald-300',
      },
      {
        id: 'square',
        keyCode: 'KeyN',
        aria: 'Combate Melee',
        symbol: '□',
        label: 'Melee',
        activeCls: 'bg-pink-500/85 border-pink-200 scale-90',
        idleCls: 'bg-neutral-900/75 border-pink-400/75',
        textCls: 'text-pink-300',
      },
      {
        id: 'circle',
        keyCode: 'KeyM',
        aria: 'Disparar o Apuntar',
        symbol: '○',
        label: 'Fuego',
        activeCls: 'bg-rose-500/90 border-rose-200 scale-90',
        idleCls: 'bg-neutral-900/75 border-rose-400/80',
        textCls: 'text-rose-300',
      },
      {
        id: 'cross',
        keyCode: 'KeyW',
        aria: 'Saltar',
        symbol: '✕',
        label: 'Salto',
        activeCls: 'bg-sky-500/90 border-sky-200 scale-90',
        idleCls: 'bg-neutral-900/75 border-sky-400/80',
        textCls: 'text-sky-300',
      },
    ];

    return (
      <div
        data-testid="mobile-custom-hud-overlay"
        className="fixed inset-0 z-30 pointer-events-none select-none touch-none"
      >
        <div
          style={{
            left: `${customHud.joystick.xPct}%`,
            top: `${customHud.joystick.yPct}%`,
            transform: `translate(-50%, -50%) scale(${customHud.joystick.scale})`,
            opacity: customHud.joystick.opacity,
          }}
          className="fixed pointer-events-auto"
        >
          {joystickNode}
        </div>

        {customHud.buttonArrangement === 'grouped' ? (
          <div
            style={{
              left: `${customHud.buttonsGroup.xPct}%`,
              top: `${customHud.buttonsGroup.yPct}%`,
              transform: `translate(-50%, -50%) scale(${customHud.buttonsGroup.scale})`,
              opacity: customHud.buttonsGroup.opacity,
            }}
            className="fixed pointer-events-auto"
          >
            {buttonsNode}
          </div>
        ) : (
          <div data-testid="mobile-psp-buttons" className="contents">
            {individualSpecs.map((btn) => {
              const t = customHud.individualButtons[btn.id];
              return (
                <button
                  key={btn.id}
                  {...bindActionButton(btn.id, btn.keyCode)}
                  aria-label={btn.aria}
                  style={{
                    left: `${t.xPct}%`,
                    top: `${t.yPct}%`,
                    transform: `translate(-50%, -50%) scale(${t.scale})`,
                    opacity: t.opacity,
                  }}
                  className={`fixed pointer-events-auto w-12 h-12 rounded-full border-2 flex flex-col items-center justify-center transition-transform touch-none shadow-lg ${
                    pressedBtns[btn.id] ? btn.activeCls : btn.idleCls
                  }`}
                >
                  <span className={`text-sm font-black ${btn.textCls} leading-none`}>{btn.symbol}</span>
                  <span className="text-[6px] font-mono-code text-white/80 uppercase">{btn.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (dockSide === 'left') {
    return (
      <div className="w-full flex items-end justify-center select-none touch-none">
        {joystickNode}
      </div>
    );
  }

  if (dockSide === 'right') {
    return (
      <div className="w-full flex items-end justify-center select-none touch-none">
        {buttonsNode}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-40 pointer-events-none select-none touch-none">
      <div className="absolute bottom-3 left-3 sm:bottom-5 sm:left-5 pointer-events-auto">
        {joystickNode}
      </div>
      <div className="absolute bottom-3 right-3 sm:bottom-5 sm:right-5 pointer-events-auto">
        {buttonsNode}
      </div>
    </div>
  );
};
