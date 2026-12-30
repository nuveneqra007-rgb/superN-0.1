// =============================================================
// MobileHudEditor.tsx — Editor visual pieza por pieza en vivo (Móvil)
// Paridad 1:1 con los controles Twin-Thumb Minimal (monocromos y
// transparentes con los mismos iconos de lucide-react):
//  - Abre directamente en modo INDIVIDUAL con las 7 piezas editables
//    por separado (Stick Mov, Fuego·Mira, Melee, Salto, Bomba, Roll, Arma).
//  - Todas las piezas inician tocables y arrastrables directamente en
//    pantalla (toque rápido < 4px selecciona sin mover; arrastre mueve),
//    manteniendo el bloqueo opcional ("SOLO ESTA PIEZA") en la barra superior.
//  - Empuje fino X/Y (±1%), escala, opacidad, sensibilidad del stick
//    seleccionado y botones "RESTABLECER PIEZA" / "RESTABLECER TODO".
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
  ChevronUp,
  ChevronDown,
  Lock,
  Unlock,
} from 'lucide-react';
import {
  DEFAULT_GAME_SETTINGS,
  HudElementTransform,
  MobileHudControlId,
  MobileHudSettings,
  createDefaultGameSettings,
  resetSingleMobileHudControl,
} from '../game/GameSettings';

export interface MobileHudEditorSensitivities {
  joystickSensitivity: number;
  aimStickSensitivity: number;
}

interface MobileHudEditorProps {
  initialLayout: MobileHudSettings;
  initialJoystickSensitivity?: number;
  initialAimStickSensitivity?: number;
  onSave: (layout: MobileHudSettings, sensitivities?: MobileHudEditorSensitivities) => void;
  onResetSafe: () => void;
  onCancel: () => void;
}

type IndividualControlKey = 'triangle' | 'square' | 'circle' | 'cross' | 'roll' | 'swap';

const CONTROL_LABELS: Record<MobileHudControlId, string> = {
  joystick: 'STICK MOV',
  buttonsGroup: 'BLOQUE DER',
  circle: 'FUEGO · MIRA',
  square: 'MELEE',
  cross: 'SALTO',
  triangle: 'BOMBA',
  roll: 'ROLL',
  swap: 'ARMA',
};

const INDIVIDUAL_SELECTOR_ORDER: MobileHudControlId[] = [
  'joystick',
  'circle',
  'square',
  'cross',
  'triangle',
  'roll',
  'swap',
];

const GROUPED_SELECTOR_ORDER: MobileHudControlId[] = ['joystick', 'buttonsGroup'];

function clampPct(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function hydrateLayout(layout: MobileHudSettings, forceIndividual = false): MobileHudSettings {
  const defInd = DEFAULT_GAME_SETTINGS.mobileHud.individualButtons;
  return {
    mode: 'custom',
    buttonArrangement: forceIndividual ? 'individual' : layout.buttonArrangement,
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
  initialJoystickSensitivity = DEFAULT_GAME_SETTINGS.joystickSensitivity,
  initialAimStickSensitivity = DEFAULT_GAME_SETTINGS.aimStickSensitivity,
  onSave,
  onResetSafe,
  onCancel,
}) => {
  // Abrir directamente en modo 'individual' con todas las piezas tocables y arrastrables en pantalla
  const [draft, setDraft] = useState<MobileHudSettings>(() =>
    hydrateLayout(initialLayout, true)
  );
  const [selectedId, setSelectedId] = useState<MobileHudControlId>('joystick');
  const [isolateSelected, setIsolateSelected] = useState<boolean>(false);
  const [draftJoystickSens, setDraftJoystickSens] = useState<number>(initialJoystickSensitivity);
  const [draftAimStickSens, setDraftAimStickSens] = useState<number>(initialAimStickSensitivity);

  const dragStateRef = useRef<{
    id: MobileHudControlId;
    pointerId: number;
    startX: number;
    startY: number;
    origXPct: number;
    origYPct: number;
    hasMoved: boolean;
  } | null>(null);

  const isIsolationActive = isolateSelected && draft.buttonArrangement === 'individual';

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

  const nudgeSelected = (dxPct: number, dyPct: number) => {
    const cur = getTransform(selectedId);
    updateTransform(selectedId, {
      xPct: Math.round(clampPct(cur.xPct + dxPct, 5, 95) * 10) / 10,
      yPct: Math.round(clampPct(cur.yPct + dyPct, 14, 92) * 10) / 10,
    });
  };

  const startDrag = (id: MobileHudControlId) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (isIsolationActive && selectedId !== id) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // Algunos WebViews móviles o eventos sintéticos no soportan pointer capture
      }
      setSelectedId(id);
      const t = getTransform(id);
      dragStateRef.current = {
        id,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        origXPct: t.xPct,
        origYPct: t.yPct,
        hasMoved: false,
      };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds || ds.id !== id || ds.pointerId !== e.pointerId) return;
      e.preventDefault();
      const rawDx = e.clientX - ds.startX;
      const rawDy = e.clientY - ds.startY;
      // Umbral mínimo de 4px para que un toque rápido seleccione la pieza sin desplazarla por error
      if (!ds.hasMoved && Math.hypot(rawDx, rawDy) < 4) {
        return;
      }
      ds.hasMoved = true;
      const vw = Math.max(320, window.innerWidth);
      const vh = Math.max(240, window.innerHeight);
      const dxPct = (rawDx / vw) * 100;
      const dyPct = (rawDy / vh) * 100;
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

  const handleResetPiece = () => {
    setDraft((prev) => resetSingleMobileHudControl(prev, selectedId));
    if (selectedId === 'joystick') {
      setDraftJoystickSens(DEFAULT_GAME_SETTINGS.joystickSensitivity);
    } else if (selectedId === 'circle') {
      setDraftAimStickSens(DEFAULT_GAME_SETTINGS.aimStickSensitivity);
    }
  };

  const handleResetAll = () => {
    const def = createDefaultGameSettings();
    setDraft(hydrateLayout({ ...def.mobileHud, buttonArrangement: draft.buttonArrangement }));
    setDraftJoystickSens(def.joystickSensitivity);
    setDraftAimStickSens(def.aimStickSensitivity);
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

  const selectorItems =
    draft.buttonArrangement === 'individual'
      ? INDIVIDUAL_SELECTOR_ORDER
      : GROUPED_SELECTOR_ORDER;

  const isJoystickDimmed = isIsolationActive && selectedId !== 'joystick';

  return (
    <div
      data-testid="mobile-hud-editor"
      className="fixed inset-0 z-50 bg-black/62 select-none touch-none overflow-hidden font-pixel"
    >
      {/* Barra superior compacta pieza por pieza estilo Superfighters */}
      <div className="fixed top-1 left-1/2 -translate-x-1/2 z-50 w-[98%] max-w-4xl bg-[#161a20] border-2 border-[#e5e7eb] px-2 py-1.5 flex flex-col gap-1.5 shadow-[4px_4px_0_#000]">
        {/* Fila 1: Selector de piezas + Bloqueo de aislamiento + Modo + Acciones */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div
            data-testid="hud-editor-piece-selector"
            className="flex flex-wrap items-center gap-1"
          >
            {selectorItems.map((id) => {
              const active = selectedId === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`hud-editor-select-${id}`}
                  onClick={() => setSelectedId(id)}
                  className={`px-1.5 py-0.5 border text-[6.5px] sm:text-[7px] uppercase cursor-pointer whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#f59e0b] text-[#0d0f12] font-black border-[#e5e7eb]'
                      : 'bg-[#0d0f12] text-[#d1d5db] border-[#2f3640] hover:border-[#9ca3af]'
                  }`}
                >
                  {CONTROL_LABELS[id]}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1">
            {draft.buttonArrangement === 'individual' && (
              <button
                type="button"
                data-testid="hud-editor-isolate-toggle"
                onClick={() => setIsolateSelected((v) => !v)}
                className={`px-1.5 py-0.5 border text-[6.5px] sm:text-[7px] uppercase cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                  isolateSelected
                    ? 'bg-[#0d0f12] text-[#fbbf24] border-[#fbbf24]'
                    : 'bg-[#0d0f12] text-[#9ca3af] border-[#2f3640]'
                }`}
                title="Bloquea las demás piezas para editar solo la seleccionada"
              >
                {isolateSelected ? (
                  <Lock className="w-2.5 h-2.5 shrink-0" />
                ) : (
                  <Unlock className="w-2.5 h-2.5 shrink-0" />
                )}
                <span>{isolateSelected ? 'SOLO ESTA PIEZA' : 'TODAS LIBRES'}</span>
              </button>
            )}

            <button
              type="button"
              data-testid="hud-editor-mode-toggle"
              onClick={toggleArrangement}
              className="px-1.5 py-0.5 bg-[#0d0f12] hover:border-[#e5e7eb] text-[#d1d5db] border border-[#2f3640] text-[6.5px] sm:text-[7px] cursor-pointer whitespace-nowrap"
            >
              {draft.buttonArrangement === 'grouped' ? 'MODO: AGRUPADO' : 'MODO: INDIVIDUAL'}
            </button>
          </div>
        </div>

        {/* Fila 2: Empuje fino X/Y + Sliders de escala/opacidad/sensibilidad + Resets y Guardar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2f3640] pt-1">
          <div className="flex flex-wrap items-center gap-2 text-[6.5px] sm:text-[7px] text-[#e5e7eb]">
            {/* Empuje fino ±1% */}
            <div className="flex items-center gap-0.5 bg-[#0d0f12] border border-[#2f3640] px-1 py-0.5">
              <button
                type="button"
                data-testid="hud-editor-nudge-left"
                aria-label="Mover izquierda 1 por ciento"
                onClick={() => nudgeSelected(-1, 0)}
                className="p-0.5 text-[#fbbf24] hover:bg-[#2f3640] cursor-pointer flex items-center justify-center"
              >
                <ChevronLeft className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
              <button
                type="button"
                data-testid="hud-editor-nudge-up"
                aria-label="Mover arriba 1 por ciento"
                onClick={() => nudgeSelected(0, -1)}
                className="p-0.5 text-[#fbbf24] hover:bg-[#2f3640] cursor-pointer flex items-center justify-center"
              >
                <ChevronUp className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
              <button
                type="button"
                data-testid="hud-editor-nudge-down"
                aria-label="Mover abajo 1 por ciento"
                onClick={() => nudgeSelected(0, 1)}
                className="p-0.5 text-[#fbbf24] hover:bg-[#2f3640] cursor-pointer flex items-center justify-center"
              >
                <ChevronDown className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
              <button
                type="button"
                data-testid="hud-editor-nudge-right"
                aria-label="Mover derecha 1 por ciento"
                onClick={() => nudgeSelected(1, 0)}
                className="p-0.5 text-[#fbbf24] hover:bg-[#2f3640] cursor-pointer flex items-center justify-center"
              >
                <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
              <span className="font-mono-code tabular-nums text-[#9ca3af] pl-1 whitespace-nowrap">
                {Math.round(activeTransform.xPct)}%,{Math.round(activeTransform.yPct)}%
              </span>
            </div>

            <label className="flex items-center gap-1 whitespace-nowrap">
              <span>TAMAÑO</span>
              <input
                type="range"
                min={0.75}
                max={1.35}
                step={0.05}
                value={activeTransform.scale}
                aria-label="Tamaño del control"
                onChange={(e) => updateTransform(selectedId, { scale: parseFloat(e.target.value) })}
                className="w-14 accent-[#f59e0b] cursor-pointer"
              />
              <span className="font-mono-code tabular-nums text-[#fbbf24] w-7">
                {Math.round(activeTransform.scale * 100)}%
              </span>
            </label>

            <label className="flex items-center gap-1 whitespace-nowrap">
              <span>OPACIDAD</span>
              <input
                type="range"
                min={0.35}
                max={1.0}
                step={0.05}
                value={activeTransform.opacity}
                aria-label="Opacidad del control"
                onChange={(e) => updateTransform(selectedId, { opacity: parseFloat(e.target.value) })}
                className="w-14 accent-[#f59e0b] cursor-pointer"
              />
              <span className="font-mono-code tabular-nums text-[#fbbf24] w-7">
                {Math.round(activeTransform.opacity * 100)}%
              </span>
            </label>

            {selectedId === 'joystick' && (
              <label className="flex items-center gap-1 whitespace-nowrap">
                <span>SENS MOV</span>
                <input
                  type="range"
                  min={0.6}
                  max={1.8}
                  step={0.05}
                  value={draftJoystickSens}
                  aria-label="Sensibilidad stick movimiento"
                  onChange={(e) => setDraftJoystickSens(parseFloat(e.target.value))}
                  className="w-14 accent-[#f59e0b] cursor-pointer"
                />
                <span className="font-mono-code tabular-nums text-[#fbbf24] w-7">
                  {draftJoystickSens.toFixed(2)}x
                </span>
              </label>
            )}

            {selectedId === 'circle' && (
              <label className="flex items-center gap-1 whitespace-nowrap">
                <span>SENS MIRA</span>
                <input
                  type="range"
                  min={0.6}
                  max={1.8}
                  step={0.05}
                  value={draftAimStickSens}
                  aria-label="Sensibilidad stick mira"
                  onChange={(e) => setDraftAimStickSens(parseFloat(e.target.value))}
                  className="w-14 accent-[#f59e0b] cursor-pointer"
                />
                <span className="font-mono-code tabular-nums text-[#fbbf24] w-7">
                  {draftAimStickSens.toFixed(2)}x
                </span>
              </label>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              data-testid="hud-editor-reset-piece"
              onClick={handleResetPiece}
              className="px-1.5 py-1 bg-[#0d0f12] hover:bg-[#2f3640] active:translate-y-[2px] text-[#fbbf24] border border-[#f59e0b] text-[6.5px] sm:text-[7px] cursor-pointer whitespace-nowrap"
            >
              RESTABLECER PIEZA
            </button>
            <button
              type="button"
              data-testid="hud-editor-reset-all"
              onClick={handleResetAll}
              className="px-1.5 py-1 bg-[#0d0f12] hover:bg-[#2f3640] active:translate-y-[2px] text-[#d1d5db] border border-[#2f3640] text-[6.5px] sm:text-[7px] cursor-pointer whitespace-nowrap"
            >
              RESTABLECER TODO
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="px-1.5 py-1 bg-[#0d0f12] hover:bg-[#2f3640] active:translate-y-[2px] text-[#d1d5db] border border-[#2f3640] text-[6.5px] sm:text-[7px] cursor-pointer whitespace-nowrap"
            >
              CANCELAR
            </button>
            <button
              type="button"
              onClick={() =>
                onSave(
                  { ...draft, mode: 'custom' },
                  {
                    joystickSensitivity: draftJoystickSens,
                    aimStickSensitivity: draftAimStickSens,
                  }
                )
              }
              data-testid="hud-editor-save"
              className="px-2 py-1 bg-[#f59e0b] hover:bg-[#fbbf24] active:translate-y-[2px] text-[#0d0f12] font-black border-2 border-[#e5e7eb] text-[6.5px] sm:text-[7px] cursor-pointer whitespace-nowrap shadow-[2px_2px_0_#000]"
            >
              GUARDAR
            </button>
          </div>
        </div>
      </div>

      {/* Indicación discreta centrada */}
      <div className="fixed bottom-1.5 left-1/2 -translate-x-1/2 pointer-events-none text-[6.5px] sm:text-[7px] text-[#e5e7eb] bg-[#0d0f12]/90 px-2.5 py-1 border-2 border-[#2f3640] whitespace-nowrap">
        {isIsolationActive
          ? `EDITANDO: ${CONTROL_LABELS[selectedId]} · ARRASTRA O USA FLECHAS ±1% (OTRAS PIEZAS BLOQUEADAS)`
          : `EDITANDO: ${CONTROL_LABELS[selectedId]} · TOCA Y ARRASTRA CUALQUIER BOTÓN EN PANTALLA · AJUSTA TAMAÑO U OPACIDAD ARRIBA`}
      </div>

      {/* Control Izquierdo: Stick Movimiento (+ Roll cuando está en modo Agrupado) */}
      <div
        data-testid="hud-editor-joystick"
        {...startDrag('joystick')}
        style={{
          left: `${draft.joystick.xPct}%`,
          top: `${draft.joystick.yPct}%`,
          transform: `translate(-50%, -50%) scale(${draft.joystick.scale})`,
          opacity: isJoystickDimmed ? Math.max(0.22, draft.joystick.opacity * 0.42) : draft.joystick.opacity,
        }}
        className={`fixed touch-none p-1.5 border-2 border-dashed ${
          selectedId === 'joystick'
            ? 'border-[#fbbf24] shadow-[0_0_0_2px_rgba(251,191,36,0.35)] z-40 cursor-move'
            : isJoystickDimmed
            ? 'border-white/15 z-20 pointer-events-none'
            : 'border-white/30 z-30 cursor-move'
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
            selectedId === 'buttonsGroup' ? 'border-[#fbbf24] z-40' : 'border-white/25 z-30'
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
          const isDimmed = isIsolationActive && !isSelected;
          return (
            <div
              key={btn.id}
              data-testid={`hud-editor-btn-${btn.id}`}
              {...startDrag(btn.id)}
              style={{
                left: `${t.xPct}%`,
                top: `${t.yPct}%`,
                transform: `translate(-50%, -50%) scale(${t.scale})`,
                opacity: isDimmed ? Math.max(0.22, t.opacity * 0.42) : t.opacity,
              }}
              className={`fixed touch-none rounded-full p-1 border-2 border-dashed ${
                isSelected
                  ? 'border-[#fbbf24] shadow-[0_0_0_2px_rgba(251,191,36,0.35)] z-40 cursor-move'
                  : isDimmed
                  ? 'border-white/15 z-20 pointer-events-none'
                  : 'border-white/30 z-30 cursor-move'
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
