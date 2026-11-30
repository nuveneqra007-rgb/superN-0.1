// =============================================================
// MobileHudEditor.tsx — Editor visual arrastrable en vivo (Móvil)
// Permite mover libremente el Joystick y los 4 botones PSP por
// toda la pantalla, alternar modo agrupado o individual, y
// ajustar tamaño (escala) y opacidad en tiempo real.
// =============================================================

import React, { useRef, useState } from 'react';
import {
  HudElementTransform,
  MobileHudControlId,
  MobileHudSettings,
  createDefaultGameSettings,
} from '../game/GameSettings';

interface MobileHudEditorProps {
  initialLayout: MobileHudSettings;
  onSave: (layout: MobileHudSettings) => void;
  onResetSafe: () => void;
  onCancel: () => void;
}

const CONTROL_LABELS: Record<MobileHudControlId, string> = {
  joystick: 'JOYSTICK',
  buttonsGroup: 'BOTONERA PSP',
  triangle: '△ BOMBA',
  square: '□ MELEE',
  circle: '○ FUEGO',
  cross: '✕ SALTO',
};

function clampPct(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export const MobileHudEditor: React.FC<MobileHudEditorProps> = ({
  initialLayout,
  onSave,
  onResetSafe,
  onCancel,
}) => {
  const [draft, setDraft] = useState<MobileHudSettings>(() => ({
    mode: 'custom',
    buttonArrangement: initialLayout.buttonArrangement,
    joystick: { ...initialLayout.joystick },
    buttonsGroup: { ...initialLayout.buttonsGroup },
    individualButtons: {
      triangle: { ...initialLayout.individualButtons.triangle },
      square: { ...initialLayout.individualButtons.square },
      circle: { ...initialLayout.individualButtons.circle },
      cross: { ...initialLayout.individualButtons.cross },
    },
  }));
  const [selectedId, setSelectedId] = useState<MobileHudControlId>('joystick');
  const dragStateRef = useRef<{
    id: MobileHudControlId;
    pointerId: number;
    startX: number;
    startY: number;
    origXPct: number;
    origYPct: number;
  } | null>(null);

  const getTransform = (id: MobileHudControlId): HudElementTransform => {
    if (id === 'joystick') return draft.joystick;
    if (id === 'buttonsGroup') return draft.buttonsGroup;
    return draft.individualButtons[id];
  };

  const updateTransform = (id: MobileHudControlId, patch: Partial<HudElementTransform>) => {
    setDraft((prev) => {
      if (id === 'joystick') {
        return { ...prev, joystick: { ...prev.joystick, ...patch } };
      }
      if (id === 'buttonsGroup') {
        return { ...prev, buttonsGroup: { ...prev.buttonsGroup, ...patch } };
      }
      return {
        ...prev,
        individualButtons: {
          ...prev.individualButtons,
          [id]: { ...prev.individualButtons[id], ...patch },
        },
      };
    });
  };

  const startDrag = (id: MobileHudControlId) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setSelectedId(id);
      const t = getTransform(id);
      dragStateRef.current = {
        id,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        origXPct: t.xPct,
        origYPct: t.yPct,
      };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds || ds.id !== id || ds.pointerId !== e.pointerId) return;
      e.preventDefault();
      const vw = Math.max(320, window.innerWidth);
      const vh = Math.max(240, window.innerHeight);
      const dxPct = ((e.clientX - ds.startX) / vw) * 100;
      const dyPct = ((e.clientY - ds.startY) / vh) * 100;
      updateTransform(id, {
        xPct: Math.round(clampPct(ds.origXPct + dxPct, 6, 94) * 10) / 10,
        yPct: Math.round(clampPct(ds.origYPct + dyPct, 14, 92) * 10) / 10,
      });
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (dragStateRef.current?.pointerId === e.pointerId) {
        dragStateRef.current = null;
      }
    },
    onPointerCancel: () => {
      dragStateRef.current = null;
    },
  });

  const activeTransform = getTransform(selectedId);

  const toggleArrangement = () => {
    setDraft((prev) => {
      const nextArr = prev.buttonArrangement === 'grouped' ? 'individual' : 'grouped';
      if (nextArr === 'individual' && selectedId === 'buttonsGroup') {
        setSelectedId('circle');
      } else if (nextArr === 'grouped' && selectedId !== 'joystick') {
        setSelectedId('buttonsGroup');
      }
      return { ...prev, buttonArrangement: nextArr };
    });
  };

  const handleResetDefault = () => {
    const def = createDefaultGameSettings().mobileHud;
    setDraft({
      ...def,
      mode: 'safe',
    });
    onResetSafe();
  };

  const individualSpecs: Array<{
    id: 'triangle' | 'square' | 'circle' | 'cross';
    symbol: string;
    label: string;
    border: string;
    text: string;
  }> = [
    { id: 'triangle', symbol: '△', label: 'Bomba', border: 'border-emerald-400', text: 'text-emerald-300' },
    { id: 'square', symbol: '□', label: 'Melee', border: 'border-pink-400', text: 'text-pink-300' },
    { id: 'circle', symbol: '○', label: 'Fuego', border: 'border-rose-400', text: 'text-rose-300' },
    { id: 'cross', symbol: '✕', label: 'Salto', border: 'border-sky-400', text: 'text-sky-300' },
  ];

  return (
    <div
      data-testid="mobile-hud-editor"
      className="fixed inset-0 z-50 bg-black/55 select-none touch-none overflow-hidden font-pixel"
    >
      {/* Barra superior compacta de edición */}
      <div className="fixed top-1.5 left-1/2 -translate-x-1/2 z-50 w-[96%] max-w-2xl bg-black/95 border-2 border-white px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-2xl">
        <div className="flex items-center gap-2">
          <span className="text-[8px] text-yellow-400 uppercase font-bold whitespace-nowrap">
            {CONTROL_LABELS[selectedId]}
          </span>
          <button
            onClick={toggleArrangement}
            className="px-2 py-1 bg-neutral-900 active:bg-neutral-700 text-cyan-300 border border-cyan-400/70 text-[7px] cursor-pointer whitespace-nowrap"
          >
            {draft.buttonArrangement === 'grouped' ? 'BOTONES: GRUPO' : 'BOTONES: SUELTOS'}
          </button>
        </div>

        <div className="flex items-center gap-3 text-[7px] text-neutral-200">
          <label className="flex items-center gap-1.5 whitespace-nowrap">
            <span>TAMAÑO</span>
            <input
              type="range"
              min={0.75}
              max={1.35}
              step={0.05}
              value={activeTransform.scale}
              aria-label="Tamaño del control"
              onChange={(e) => updateTransform(selectedId, { scale: parseFloat(e.target.value) })}
              className="w-16 accent-yellow-400 cursor-pointer"
            />
            <span className="font-mono-code tabular-nums text-yellow-300 w-7">
              {Math.round(activeTransform.scale * 100)}%
            </span>
          </label>

          <label className="flex items-center gap-1.5 whitespace-nowrap">
            <span>OPACIDAD</span>
            <input
              type="range"
              min={0.35}
              max={1.0}
              step={0.05}
              value={activeTransform.opacity}
              aria-label="Opacidad del control"
              onChange={(e) => updateTransform(selectedId, { opacity: parseFloat(e.target.value) })}
              className="w-16 accent-cyan-400 cursor-pointer"
            />
            <span className="font-mono-code tabular-nums text-cyan-300 w-7">
              {Math.round(activeTransform.opacity * 100)}%
            </span>
          </label>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={handleResetDefault}
            className="px-2 py-1 bg-neutral-900 active:bg-neutral-700 text-amber-300 border border-amber-400/70 text-[7px] cursor-pointer whitespace-nowrap"
          >
            RESTABLECER
          </button>
          <button
            onClick={onCancel}
            className="px-2 py-1 bg-neutral-900 active:bg-neutral-700 text-neutral-300 border border-white/50 text-[7px] cursor-pointer whitespace-nowrap"
          >
            CANCELAR
          </button>
          <button
            onClick={() => onSave({ ...draft, mode: 'custom' })}
            data-testid="hud-editor-save"
            className="px-2.5 py-1 bg-emerald-500 active:bg-emerald-400 text-black font-bold border border-white text-[7px] cursor-pointer whitespace-nowrap"
          >
            GUARDAR
          </button>
        </div>
      </div>

      {/* Indicación discreta centrada */}
      <div className="fixed bottom-1.5 left-1/2 -translate-x-1/2 pointer-events-none text-[7px] text-white/80 bg-black/75 px-2.5 py-0.5 border border-white/25 whitespace-nowrap">
        ARRASTRA EL JOYSTICK O LOS BOTONES A CUALQUIER ZONA DE LA PANTALLA
      </div>

      {/* Control 1: Joystick Arrastrable */}
      <div
        data-testid="hud-editor-joystick"
        {...startDrag('joystick')}
        style={{
          left: `${draft.joystick.xPct}%`,
          top: `${draft.joystick.yPct}%`,
          transform: `translate(-50%, -50%) scale(${draft.joystick.scale})`,
          opacity: draft.joystick.opacity,
        }}
        className={`fixed cursor-move touch-none rounded-full p-1 ${
          selectedId === 'joystick' ? 'ring-2 ring-yellow-400' : 'ring-1 ring-white/40'
        }`}
      >
        <div className="relative w-24 h-24 rounded-full bg-neutral-900/80 border-2 border-white/40 flex items-center justify-center">
          <div className="w-14 h-14 rounded-full border border-white/20" />
          <div className="absolute w-11 h-11 rounded-full bg-neutral-700/90 border-2 border-white/50" />
        </div>
      </div>

      {/* Control 2: Botonera PSP (Agrupada o Individual) */}
      {draft.buttonArrangement === 'grouped' ? (
        <div
          data-testid="hud-editor-buttons-group"
          {...startDrag('buttonsGroup')}
          style={{
            left: `${draft.buttonsGroup.xPct}%`,
            top: `${draft.buttonsGroup.yPct}%`,
            transform: `translate(-50%, -50%) scale(${draft.buttonsGroup.scale})`,
            opacity: draft.buttonsGroup.opacity,
          }}
          className={`fixed cursor-move touch-none p-1 rounded-xl ${
            selectedId === 'buttonsGroup' ? 'ring-2 ring-yellow-400' : 'ring-1 ring-white/40'
          }`}
        >
          <div className="relative w-32 h-32 pointer-events-none">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-11 h-11 rounded-full border-2 border-emerald-400 bg-neutral-900/80 flex flex-col items-center justify-center">
              <span className="text-sm font-black text-emerald-300 leading-none">△</span>
              <span className="text-[6px] font-mono-code text-white/80 uppercase">Bomba</span>
            </div>
            <div className="absolute top-1/2 left-0 -translate-y-1/2 w-11 h-11 rounded-full border-2 border-pink-400 bg-neutral-900/80 flex flex-col items-center justify-center">
              <span className="text-sm font-black text-pink-300 leading-none">□</span>
              <span className="text-[6px] font-mono-code text-white/80 uppercase">Melee</span>
            </div>
            <div className="absolute top-1/2 right-0 -translate-y-1/2 w-11 h-11 rounded-full border-2 border-rose-400 bg-neutral-900/80 flex flex-col items-center justify-center">
              <span className="text-sm font-black text-rose-300 leading-none">○</span>
              <span className="text-[6px] font-mono-code text-white/80 uppercase">Fuego</span>
            </div>
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-11 h-11 rounded-full border-2 border-sky-400 bg-neutral-900/80 flex flex-col items-center justify-center">
              <span className="text-sm font-black text-sky-300 leading-none">✕</span>
              <span className="text-[6px] font-mono-code text-white/80 uppercase">Salto</span>
            </div>
          </div>
        </div>
      ) : (
        individualSpecs.map((btn) => {
          const t = draft.individualButtons[btn.id];
          return (
            <div
              key={btn.id}
              data-testid={`hud-editor-btn-${btn.id}`}
              {...startDrag(btn.id)}
              style={{
                left: `${t.xPct}%`,
                top: `${t.yPct}%`,
                transform: `translate(-50%, -50%) scale(${t.scale})`,
                opacity: t.opacity,
              }}
              className={`fixed cursor-move touch-none rounded-full p-0.5 ${
                selectedId === btn.id ? 'ring-2 ring-yellow-400' : 'ring-1 ring-white/40'
              }`}
            >
              <div
                className={`w-12 h-12 rounded-full border-2 ${btn.border} bg-neutral-900/85 flex flex-col items-center justify-center pointer-events-none`}
              >
                <span className={`text-sm font-black ${btn.text} leading-none`}>{btn.symbol}</span>
                <span className="text-[6px] font-mono-code text-white/80 uppercase">{btn.label}</span>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};
