// =============================================================
// MobilePSPControls.tsx — Controles táctiles estilo PSP (Multi-Touch)
// Lado izquierdo: Joystick analógico virtual (caminar, correr, saltar, agacharse, apuntar)
// Lado derecho: Botonera clásica PSP (△ Granada, □ Melee, ○ Disparo/Apunte, ✕ Saltar)
// + Botón E (Armero en Práctica) y Pausa.
// =============================================================

import React, { useRef, useState, useCallback } from 'react';

interface MobilePSPControlsProps {
  onVirtualKey: (code: string, pressed: boolean) => void;
  dockSide?: 'left' | 'right' | 'both';
}

export const MobilePSPControls: React.FC<MobilePSPControlsProps> = ({
  onVirtualKey,
  dockSide = 'both',
}) => {
  const stickBaseRef = useRef<HTMLDivElement>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const activeStickKeysRef = useRef<Set<string>>(new Set());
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
      const maxRadius = rect.width * 0.42;

      let dx = clientX - centerX;
      let dy = clientY - centerY;
      const dist = Math.hypot(dx, dy);

      if (dist > maxRadius) {
        const scale = maxRadius / dist;
        dx *= scale;
        dy *= scale;
      }

      setKnobPos({ x: dx, y: dy });

      const normX = dx / maxRadius;
      const normY = dy / maxRadius;
      const next = new Set<string>();

      // Eje horizontal (deadzone 0.22, correr > 0.72)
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
    [updateStickKeys]
  );

  const resetStick = useCallback(() => {
    stickPointerIdRef.current = null;
    setKnobPos({ x: 0, y: 0 });
    updateStickKeys(new Set());
  }, [updateStickKeys]);

  const bindActionButton = (id: string, keyCode: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setPressedBtns((prev) => ({ ...prev, [id]: true }));
      onVirtualKey(keyCode, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setPressedBtns((prev) => ({ ...prev, [id]: false }));
      onVirtualKey(keyCode, false);
    },
    onPointerCancel: (e: React.PointerEvent) => {
      e.preventDefault();
      setPressedBtns((prev) => ({ ...prev, [id]: false }));
      onVirtualKey(keyCode, false);
    },
  });

  const joystickNode = (
    <div
      ref={stickBaseRef}
      data-testid="mobile-joystick"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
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
      className="relative w-24 h-24 rounded-full bg-neutral-900/75 border-2 border-white/30 shadow-[0_0_16px_rgba(0,0,0,0.75)] flex items-center justify-center touch-none pointer-events-auto select-none"
    >
      {/* Anillo interior PSP */}
      <div className="w-14 h-14 rounded-full border border-white/15 pointer-events-none" />

      {/* Knob móvil texturizado PSP */}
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
