// =============================================================
// MobileHudEditor.tsx — Editor visual arrastrable en vivo (Móvil)
// Paridad 1:1 con los controles Twin-Thumb Minimal (monocromos y
// transparentes con los mismos iconos de lucide-react):
//  - Izquierda: Stick de Movimiento + botón Roll
//  - Derecha: Stick Fuego · Mira 360° + Melee, Salto, Bomba y Arma
// Soporta arrastre libre, escala, opacidad, modo Agrupado o
// Individual y restablecimiento por defecto.
// =============================================================

import React, { useRef, useState } from 'react';
import {
  Crosshair,
  Swords,
  ArrowUp,
  Bomb,
  RotateCw,
  Repeat,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import {
  DEFAULT_GAME_SETTINGS,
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

type IndividualControlKey = 'triangle' | 'square' | 'circle' | 'cross' | 'roll' | 'swap';

const CONTROL_LABELS: Record<MobileHudControlId, string> = {
  joystick: 'STICK MOVIMIENTO',
  buttonsGroup: 'BLOQUE DERECHO',
  circle: 'FUEGO · MIRA 360°',
  square: 'MELEE',
  cross: 'SALTO',
  triangle: 'BOMBA',
  roll: 'ROLL',
  swap: 'ARMA',
};

function clampPct(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function hydrateLayout(layout: MobileHudSettings): MobileHudSettings {
  const defInd = DEFAULT_GAME_SETTINGS.mobileHud.individualButtons;
  return {
    mode: 'custom',
    buttonArrangement: layout.buttonArrangement,
    joystick: { ...layout.joystick },
    buttonsGroup: { ...layout.buttonsGroup },
    individualButtons: {
      triangle: { ...layout.individualButtons.triangle },
      square: { ...layout.individualButtons.square },
      circle: { ...layout.individualButtons.circle },
      cross: { ...layout.individualButtons.cross },
      roll: { ...(layout.individualButtons.roll ?? defInd.roll!) },
      swap: { ...(layout.individualButtons.swap ?? defInd.swap!) },
    },
  };
}

export const MobileHudEditor: React.FC<MobileHudEditorProps> = ({
  initialLayout,
  onSave,
  onResetSafe,
  onCancel,
}) => {
  const [draft, setDraft] = useState<MobileHudSettings>(() => hydrateLayout(initialLayout));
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
    return (
      draft.individualButtons[id] ??
      DEFAULT_GAME_SETTINGS.mobileHud.individualButtons[id]!
    );
  };

  const updateTransform = (id: MobileHudControlId, patch: Partial<HudElementTransform>) => {
    setDraft((prev) => {
      if (id === 'joystick') {
        return { ...prev, joystick: { ...prev.joystick, ...patch } };
      }
      if (id === 'buttonsGroup') {
        return { ...prev, buttonsGroup: { ...prev.buttonsGroup, ...patch } };
      }
      const prevBtn =
        prev.individualButtons[id] ??
        DEFAULT_GAME_SETTINGS.mobileHud.individualButtons[id]!;
      return {
        ...prev,
        individualButtons: {
          ...prev.individualButtons,
          [id]: { ...prevBtn, ...patch },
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
        xPct: Math.round(clampPct(ds.origXPct + dxPct, 5, 95) * 10) / 10,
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
    setDraft(hydrateLayout({ ...def, buttonArrangement: draft.buttonArrangement }));
    if (draft.buttonArrangement === 'grouped' && selectedId !== 'joystick') {
      setSelectedId('buttonsGroup');
    }
    onResetSafe();
  };

  // Estilos monocromos transparentes 1:1 con MobilePSPControls (cero arcoíris, cero backdrop-blur)
  const minimalBtnBase =
    'rounded-full border border-white/25 bg-black/25 text-white/80 flex flex-col items-center justify-center pointer-events-none select-none';

  const renderMoveStickVisual = (withRoll: boolean) => (
    <div className="relative flex flex-col items-start gap-2.5 pointer-events-none select-none">
      {withRoll && (
        <div className={`ml-1 w-11 h-11 ${minimalBtnBase}`}>
          <RotateCw className="w-4 h-4 stroke-[2.2]" />
          <span className="text-[7px] font-bold tracking-wider uppercase opacity-75 mt-0.5">
            Roll
          </span>
        </div>
      )}

      <div className="relative w-28 h-28 rounded-full border border-white/25 bg-black/25 flex items-center justify-center">
        <ChevronLeft className="absolute left-1.5 w-3.5 h-3.5 text-white/35" />
        <ChevronRight className="absolute right-1.5 w-3.5 h-3.5 text-white/35" />
        <ChevronDown className="absolute bottom-1.5 w-3.5 h-3.5 text-white/30" />
        <div className="w-14 h-14 rounded-full border border-white/15" />
        <div className="absolute w-11 h-11 rounded-full border border-white/40 bg-white/12 flex items-center justify-center">
          <div className="w-2.5 h-2.5 rounded-full bg-white/55" />
        </div>
      </div>
    </div>
  );

  const renderFireAimStickVisual = () => (
    <div className="relative w-[76px] h-[76px] rounded-full border border-white/30 bg-black/25 flex items-center justify-center pointer-events-none select-none">
      <div className="w-10 h-10 rounded-full border border-white/35 bg-white/10 text-white/85 flex items-center justify-center">
        <Crosshair className="w-5 h-5 stroke-[2]" />
      </div>
      <span className="absolute -bottom-4 text-[7px] font-bold tracking-widest uppercase text-white/45 whitespace-nowrap">
        Fuego · Mira
      </span>
    </div>
  );

  const individualSpecs: Array<{
    id: IndividualControlKey;
    sizeClass: string;
    label?: string;
    icon: React.ReactNode;
    isFireStick?: boolean;
  }> = [
    {
      id: 'roll',
      sizeClass: 'w-11 h-11',
      label: 'Roll',
      icon: <RotateCw className="w-4 h-4 stroke-[2.2]" />,
    },
    {
      id: 'triangle',
      sizeClass: 'w-11 h-11',
      label: 'Bomba',
      icon: <Bomb className="w-4 h-4 stroke-[2]" />,
    },
    {
      id: 'swap',
      sizeClass: 'w-9 h-9',
      icon: <Repeat className="w-3.5 h-3.5 stroke-[2]" />,
    },
    {
      id: 'cross',
      sizeClass: 'w-12 h-12',
      label: 'Salto',
      icon: <ArrowUp className="w-5 h-5 stroke-[2.2]" />,
    },
    {
      id: 'square',
      sizeClass: 'w-14 h-14',
      label: 'Melee',
      icon: <Swords className="w-5 h-5 stroke-[2]" />,
    },
    {
      id: 'circle',
      sizeClass: '',
      icon: null,
      isFireStick: true,
    },
  ];

  return (
    <div
      data-testid="mobile-hud-editor"
      className="fixed inset-0 z-50 bg-black/60 select-none touch-none overflow-hidden font-pixel"
    >
      {/* Barra superior compacta estilo Superfighters */}
      <div className="fixed top-1.5 left-1/2 -translate-x-1/2 z-50 w-[97%] max-w-3xl bg-[#161a20] border-2 border-[#e5e7eb] px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-[4px_4px_0_#000]">
        <div className="flex items-center gap-2">
          <span className="text-[7px] sm:text-[8px] text-[#fbbf24] uppercase font-black whitespace-nowrap">
            {CONTROL_LABELS[selectedId]}
          </span>
          <button
            type="button"
            onClick={toggleArrangement}
            className="px-2 py-1 bg-[#0d0f12] hover:border-[#e5e7eb] active:translate-y-[2px] text-[#e5e7eb] border-2 border-[#f59e0b] text-[7px] cursor-pointer whitespace-nowrap"
          >
            {draft.buttonArrangement === 'grouped' ? 'MODO: AGRUPADO' : 'MODO: INDIVIDUAL'}
          </button>
        </div>

        <div className="flex items-center gap-2.5 text-[7px] text-[#e5e7eb]">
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
              className="w-16 accent-[#f59e0b] cursor-pointer"
            />
            <span className="font-mono-code tabular-nums text-[#fbbf24] w-7">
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
              className="w-16 accent-[#f59e0b] cursor-pointer"
            />
            <span className="font-mono-code tabular-nums text-[#fbbf24] w-7">
              {Math.round(activeTransform.opacity * 100)}%
            </span>
          </label>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleResetDefault}
            className="px-2 py-1 bg-[#0d0f12] hover:bg-[#2f3640] active:translate-y-[2px] text-[#fbbf24] border-2 border-[#2f3640] text-[7px] cursor-pointer whitespace-nowrap"
          >
            RESTABLECER
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-2 py-1 bg-[#0d0f12] hover:bg-[#2f3640] active:translate-y-[2px] text-[#d1d5db] border-2 border-[#2f3640] text-[7px] cursor-pointer whitespace-nowrap"
          >
            CANCELAR
          </button>
          <button
            type="button"
            onClick={() => onSave({ ...draft, mode: 'custom' })}
            data-testid="hud-editor-save"
            className="px-2.5 py-1 bg-[#f59e0b] hover:bg-[#fbbf24] active:translate-y-[2px] text-[#0d0f12] font-black border-2 border-[#e5e7eb] text-[7px] cursor-pointer whitespace-nowrap shadow-[2px_2px_0_#000]"
          >
            GUARDAR
          </button>
        </div>
      </div>

      {/* Indicación discreta centrada */}
      <div className="fixed bottom-1.5 left-1/2 -translate-x-1/2 pointer-events-none text-[7px] text-[#e5e7eb] bg-[#0d0f12]/90 px-2.5 py-1 border-2 border-[#2f3640] whitespace-nowrap">
        ARRASTRA CUALQUIER CONTROL PARA REUBICARLO · TOCA UNO PARA AJUSTAR TAMAÑO U OPACIDAD
      </div>

      {/* Control Izquierdo: Stick Movimiento (+ Roll cuando está en modo Agrupado) */}
      <div
        data-testid="hud-editor-joystick"
        {...startDrag('joystick')}
        style={{
          left: `${draft.joystick.xPct}%`,
          top: `${draft.joystick.yPct}%`,
          transform: `translate(-50%, -50%) scale(${draft.joystick.scale})`,
          opacity: draft.joystick.opacity,
        }}
        className={`fixed cursor-move touch-none p-1.5 border-2 border-dashed ${
          selectedId === 'joystick' ? 'border-[#fbbf24]' : 'border-white/25'
        }`}
      >
        {renderMoveStickVisual(draft.buttonArrangement === 'grouped')}
      </div>

      {/* Controles Derechos (y Roll/Arma sueltos en Individual) */}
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
          className={`fixed cursor-move touch-none p-1.5 border-2 border-dashed ${
            selectedId === 'buttonsGroup' ? 'border-[#fbbf24]' : 'border-white/25'
          }`}
        >
          {/* Arco satelital derecho 1:1 con MobilePSPControls */}
          <div className="relative w-[198px] h-[176px] pointer-events-none select-none">
            <div className={`absolute top-0 right-[34px] w-11 h-11 ${minimalBtnBase}`}>
              <Bomb className="w-4 h-4 stroke-[2]" />
              <span className="text-[7px] font-bold uppercase tracking-wider opacity-75">Bomba</span>
            </div>

            <div className={`absolute top-[22px] right-0 w-9 h-9 ${minimalBtnBase}`}>
              <Repeat className="w-3.5 h-3.5 stroke-[2]" />
            </div>

            <div className={`absolute top-[30px] left-[22px] w-12 h-12 ${minimalBtnBase}`}>
              <ArrowUp className="w-5 h-5 stroke-[2.2]" />
              <span className="text-[7px] font-bold uppercase tracking-wider opacity-75">Salto</span>
            </div>

            <div className={`absolute bottom-[14px] left-0 w-14 h-14 ${minimalBtnBase}`}>
              <Swords className="w-5 h-5 stroke-[2]" />
              <span className="text-[7px] font-bold uppercase tracking-wider opacity-75 mt-0.5">
                Melee
              </span>
            </div>

            <div className="absolute bottom-[16px] right-[14px]">
              {renderFireAimStickVisual()}
            </div>
          </div>
        </div>
      ) : (
        individualSpecs.map((btn) => {
          const t = getTransform(btn.id);
          const isSelected = selectedId === btn.id;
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
              className={`fixed cursor-move touch-none rounded-full p-1 border-2 border-dashed ${
                isSelected ? 'border-[#fbbf24]' : 'border-white/25'
              }`}
            >
              {btn.isFireStick ? (
                renderFireAimStickVisual()
              ) : (
                <div className={`${btn.sizeClass} ${minimalBtnBase}`}>
                  {btn.icon}
                  {btn.label && (
                    <span className="text-[7px] font-bold uppercase tracking-wider opacity-75 mt-0.5">
                      {btn.label}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
};
