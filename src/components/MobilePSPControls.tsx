// =============================================================
// MobilePSPControls.tsx — Controles táctiles modernos
// "Twin-Thumb Minimal" (Stealth Glass, monocromo y transparente):
//  - Pulgar izquierdo: movimiento puro (caminar/sprint/agachar) + Roll
//    sin interferir jamás con el salto ni con la mira.
//  - Pulgar derecho: botón principal FUEGO/MIRA 360° (tap dispara,
//    arrastrar apunta en 360° real sin detener tu movimiento) + arco
//    satelital minimalista (Melee, Salto, Bomba, Arma).
//  - 100% compatible con el Editor HUD personalizado.
// =============================================================

import React, { useRef, useState, useCallback, useEffect } from 'react';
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
import { DEFAULT_GAME_SETTINGS, MobileHudSettings } from '../game/GameSettings';
import {
  computeMobileAimFromStick,
  computeMobileMovementFromStick,
} from '../game/fighter/mobileControlsLogic';

export interface MobileDirectAimPayload {
  active: boolean;
  aimAngle: number;
  facingRight: boolean;
  autoFire: boolean;
}

interface MobilePSPControlsProps {
  onVirtualKey: (code: string, pressed: boolean) => void;
  onDirectAim?: (aim: MobileDirectAimPayload) => void;
  onCycleWeapon?: () => void;
  dockSide?: 'left' | 'right' | 'both';
  joystickSensitivity?: number;
  aimStickSensitivity?: number;
  customHud?: MobileHudSettings;
}

const triggerHaptic = (ms = 8) => {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // ignore unsupported browsers
  }
};

export const MobilePSPControls: React.FC<MobilePSPControlsProps> = ({
  onVirtualKey,
  onDirectAim,
  onCycleWeapon,
  dockSide = 'both',
  joystickSensitivity = 1.0,
  aimStickSensitivity = 1.0,
  customHud,
}) => {
  // ── Left thumb: pure movement stick ──
  const stickBaseRef = useRef<HTMLDivElement>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const activeStickKeysRef = useRef<Set<string>>(new Set());
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isSprinting, setIsSprinting] = useState(false);

  // ── Right thumb: integrated 360° Drag-to-Aim + Tap-to-Fire stick ──
  const aimBaseRef = useRef<HTMLDivElement>(null);
  const aimPointerIdRef = useRef<number | null>(null);
  const lastFacingRef = useRef<boolean>(true);
  const lastAimAngleRef = useRef<number>(0);
  const [aimKnob, setAimKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isAimHolding, setIsAimHolding] = useState(false);
  const [isAimDragging, setIsAimDragging] = useState(false);
  const [isAimAutoFire, setIsAimAutoFire] = useState(false);

  const [pressedBtns, setPressedBtns] = useState<Record<string, boolean>>({});

  // Al desmontar (pausa, resumen de ronda, armería o fin de partida), liberar TODAS las teclas virtuales
  // para evitar que el personaje arranque corriendo solo en la siguiente ronda.
  const onVirtualKeyRef = useRef(onVirtualKey);
  onVirtualKeyRef.current = onVirtualKey;
  const onDirectAimRef = useRef(onDirectAim);
  onDirectAimRef.current = onDirectAim;

  useEffect(() => {
    return () => {
      const release = onVirtualKeyRef.current;
      activeStickKeysRef.current.forEach((k) => release(k, false));
      activeStickKeysRef.current = new Set();
      ['KeyA', 'KeyD', 'KeyS', 'KeyW', 'ShiftLeft', 'KeyM', 'KeyN', 'Comma', 'KeyE'].forEach(
        (code) => release(code, false)
      );
      onDirectAimRef.current?.({
        active: false,
        aimAngle: lastAimAngleRef.current,
        facingRight: lastFacingRef.current,
        autoFire: false,
      });
    };
  }, []);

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

  const processMoveStick = useCallback(
    (clientX: number, clientY: number) => {
      const base = stickBaseRef.current;
      if (!base) return;
      const rect = base.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const maxRadius = Math.max(18, rect.width * 0.42);

      const res = computeMobileMovementFromStick(
        clientX - centerX,
        clientY - centerY,
        maxRadius,
        joystickSensitivity
      );

      const cssScale = rect.width / 112;
      setKnobPos({
        x: res.knobX / Math.max(0.5, cssScale),
        y: res.knobY / Math.max(0.5, cssScale),
      });
      setIsSprinting(res.sprint);

      const next = new Set<string>();
      if (res.moveDir === -1) {
        next.add('KeyA');
        lastFacingRef.current = false;
      } else if (res.moveDir === 1) {
        next.add('KeyD');
        lastFacingRef.current = true;
      }
      if (res.sprint) next.add('ShiftLeft');
      if (res.crouch) next.add('KeyS');

      updateStickKeys(next);
    },
    [updateStickKeys, joystickSensitivity]
  );

  const resetMoveStick = useCallback(() => {
    stickPointerIdRef.current = null;
    setKnobPos({ x: 0, y: 0 });
    setIsSprinting(false);
    updateStickKeys(new Set());
  }, [updateStickKeys]);

  // ── Aim + Fire Stick handlers (right thumb) ──
  const processAimStick = useCallback(
    (clientX: number, clientY: number) => {
      const base = aimBaseRef.current;
      if (!base) return;
      const rect = base.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const maxRadius = Math.max(24, rect.width * 0.48);

      const res = computeMobileAimFromStick(
        clientX - centerX,
        clientY - centerY,
        maxRadius,
        lastFacingRef.current,
        aimStickSensitivity
      );

      const cssScale = rect.width / 76;
      setAimKnob({
        x: res.knobX / Math.max(0.5, cssScale),
        y: res.knobY / Math.max(0.5, cssScale),
      });
      setIsAimDragging(res.isDraggingAim);
      setIsAimAutoFire(res.autoFire);

      if (res.isDraggingAim) {
        lastFacingRef.current = res.facingRight;
        lastAimAngleRef.current = res.aimAngle;
        onDirectAim?.({
          active: true,
          aimAngle: res.aimAngle,
          facingRight: res.facingRight,
          autoFire: res.autoFire,
        });
      }
    },
    [onDirectAim, aimStickSensitivity]
  );

  const releaseAimStick = useCallback(() => {
    aimPointerIdRef.current = null;
    setIsAimHolding(false);
    setIsAimDragging(false);
    setIsAimAutoFire(false);
    setAimKnob({ x: 0, y: 0 });
    onVirtualKey('KeyM', false);
    onDirectAim?.({
      active: false,
      aimAngle: lastAimAngleRef.current,
      facingRight: lastFacingRef.current,
      autoFire: false,
    });
  }, [onVirtualKey, onDirectAim]);

  const bindActionButton = (id: string, keyCode: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setPressedBtns((prev) => ({ ...prev, [id]: true }));
      triggerHaptic(8);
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

  // Botón de Roll dedicado: dispara Down + Shift brevemente para rodar al instante
  const bindRollButton = () => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setPressedBtns((prev) => ({ ...prev, roll: true }));
      triggerHaptic(10);
      onVirtualKey('ShiftLeft', true);
      onVirtualKey('KeyS', true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setPressedBtns((prev) => ({ ...prev, roll: false }));
      onVirtualKey('KeyS', false);
      if (!activeStickKeysRef.current.has('ShiftLeft')) {
        onVirtualKey('ShiftLeft', false);
      }
    },
    onPointerCancel: (e: React.PointerEvent) => {
      e.preventDefault();
      setPressedBtns((prev) => ({ ...prev, roll: false }));
      onVirtualKey('KeyS', false);
      if (!activeStickKeysRef.current.has('ShiftLeft')) {
        onVirtualKey('ShiftLeft', false);
      }
    },
  });

  // Clases minimalistas monocromas y transparentes sin backdrop-blur costoso en GPU móvil
  const minimalBtnBase =
    'rounded-full border flex flex-col items-center justify-center transition-all duration-100 touch-none select-none';
  const minimalIdle = 'bg-black/25 border-white/22 text-white/70 opacity-75 active:scale-95';
  const minimalActive = 'bg-white/26 border-white/90 text-white opacity-100 scale-92';

  // ── Left Movement Controls (Stick + Roll) ──
  const rollButtonNode = (
    <button
      type="button"
      {...bindRollButton()}
      aria-label="Rodar"
      className={`w-11 h-11 pointer-events-auto ${minimalBtnBase} ${
        pressedBtns.roll ? minimalActive : minimalIdle
      }`}
    >
      <RotateCw className="w-4 h-4 stroke-[2.2]" />
      <span className="text-[7px] font-bold tracking-wider uppercase opacity-75 mt-0.5">
        Roll
      </span>
    </button>
  );

  // Pad de Movimiento Puro (solo Izq / Der / Sprint / Agachar — nunca salta ni mueve mira)
  const moveStickOnlyNode = (
    <div
      ref={stickBaseRef}
      data-testid="mobile-joystick"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        stickPointerIdRef.current = e.pointerId;
        processMoveStick(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (stickPointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        processMoveStick(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (stickPointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        resetMoveStick();
      }}
      onPointerCancel={(e) => {
        if (stickPointerIdRef.current !== e.pointerId) return;
        resetMoveStick();
      }}
      className={`relative w-28 h-28 rounded-full border flex items-center justify-center touch-none pointer-events-auto select-none transition-all duration-100 ${
        isSprinting
          ? 'bg-black/30 border-white/75 opacity-100'
          : knobPos.x !== 0 || knobPos.y !== 0
          ? 'bg-black/25 border-white/45 opacity-95'
          : 'bg-black/22 border-white/20 opacity-70'
      }`}
    >
      {/* Indicadores sutiles monocromos (Izq, Der, Abajo — sin arriba) */}
      <ChevronLeft className="absolute left-1.5 w-3.5 h-3.5 text-white/30 pointer-events-none" />
      <ChevronRight className="absolute right-1.5 w-3.5 h-3.5 text-white/30 pointer-events-none" />
      <ChevronDown className="absolute bottom-1.5 w-3.5 h-3.5 text-white/25 pointer-events-none" />

      {/* Anillo interior discreto */}
      <div className="w-14 h-14 rounded-full border border-white/10 pointer-events-none" />

      {/* Pulgar flotante monocromo */}
      <div
        style={{
          transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
        }}
        className={`absolute w-11 h-11 rounded-full border flex items-center justify-center pointer-events-none transition-colors ${
          isSprinting
            ? 'bg-white/30 border-white/90'
            : 'bg-white/12 border-white/38'
        }`}
      >
        <div className="w-2.5 h-2.5 rounded-full bg-white/55" />
      </div>
    </div>
  );

  const leftClusterNode = (
    <div className="relative flex flex-col items-start gap-2.5 pointer-events-none select-none touch-none">
      {/* Botón dedicado ROLL (minimalista, encima del stick izquierdo) */}
      <div className="ml-1">{rollButtonNode}</div>
      {moveStickOnlyNode}
    </div>
  );

  // Botón ARMA / SWAP reutilizable (tanto en modo agrupado como individual)
  const swapButtonNode = (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setPressedBtns((prev) => ({ ...prev, swap: true }));
        triggerHaptic(8);
        if (onCycleWeapon) {
          onCycleWeapon();
        } else {
          onVirtualKey('KeyE', true);
        }
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setPressedBtns((prev) => ({ ...prev, swap: false }));
        if (!onCycleWeapon) onVirtualKey('KeyE', false);
      }}
      onPointerCancel={() => {
        setPressedBtns((prev) => ({ ...prev, swap: false }));
        if (!onCycleWeapon) onVirtualKey('KeyE', false);
      }}
      aria-label="Cambiar o recoger arma"
      className={`w-9 h-9 pointer-events-auto ${minimalBtnBase} ${
        pressedBtns.swap ? minimalActive : minimalIdle
      }`}
    >
      <Repeat className="w-3.5 h-3.5 stroke-[2]" />
    </button>
  );

  // ── Right Combat & 360° Aim Cluster ──
  const fireAimStickNode = (
    <div
      ref={aimBaseRef}
      data-testid="mobile-aim-fire-stick"
      role="button"
      aria-label="Disparar y Apuntar 360 grados"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        aimPointerIdRef.current = e.pointerId;
        setIsAimHolding(true);
        triggerHaptic(10);
        onVirtualKey('KeyM', true);
        processAimStick(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (aimPointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        processAimStick(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (aimPointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        releaseAimStick();
      }}
      onPointerCancel={(e) => {
        if (aimPointerIdRef.current !== e.pointerId) return;
        releaseAimStick();
      }}
      className={`relative w-[76px] h-[76px] rounded-full border flex items-center justify-center touch-none pointer-events-auto select-none transition-all duration-100 ${
        isAimDragging
          ? 'bg-black/35 border-white/90 opacity-100 scale-105'
          : isAimHolding
          ? 'bg-white/25 border-white/85 opacity-100 scale-95'
          : 'bg-black/25 border-white/25 opacity-75'
      }`}
    >
      {/* Aro exterior sutil visible solo mientras arrastras para apuntar */}
      {isAimDragging && (
        <div
          className={`absolute -inset-3 rounded-full border pointer-events-none ${
            isAimAutoFire ? 'border-white/80' : 'border-white/30'
          }`}
        />
      )}

      {/* Retícula central / deslizador de mira */}
      <div
        style={{
          transform: `translate(${aimKnob.x}px, ${aimKnob.y}px)`,
        }}
        className={`w-10 h-10 rounded-full border flex flex-col items-center justify-center pointer-events-none transition-colors ${
          isAimDragging
            ? 'bg-white/28 border-white/90 text-white'
            : 'bg-white/10 border-white/30 text-white/80'
        }`}
      >
        <Crosshair className="w-5 h-5 stroke-[2]" />
      </div>
      {!isAimDragging && (
        <span className="absolute -bottom-4 text-[7px] font-bold tracking-widest uppercase text-white/40 pointer-events-none whitespace-nowrap">
          Fuego · Mira
        </span>
      )}
    </div>
  );

  const rightClusterNode = (
    <div
      data-testid="mobile-psp-buttons"
      className="relative w-[198px] h-[176px] pointer-events-none touch-none select-none"
    >
      {/* BOMBA / ARROJADIZA (arriba del botón de fuego) */}
      <button
        type="button"
        {...bindActionButton('triangle', 'Comma')}
        aria-label="Granada"
        className={`absolute top-0 right-[34px] w-11 h-11 pointer-events-auto ${minimalBtnBase} ${
          pressedBtns.triangle ? minimalActive : minimalIdle
        }`}
      >
        <Bomb className="w-4 h-4 stroke-[2]" />
        <span className="text-[7px] font-bold uppercase tracking-wider opacity-75">Bomba</span>
      </button>

      {/* ARMA / SWAP (esquina superior derecha discreta) */}
      <div className="absolute top-[22px] right-0">{swapButtonNode}</div>

      {/* SALTO (arco superior izquierdo del pulgar derecho) */}
      <button
        type="button"
        {...bindActionButton('cross', 'KeyW')}
        aria-label="Saltar"
        className={`absolute top-[30px] left-[22px] w-12 h-12 pointer-events-auto ${minimalBtnBase} ${
          pressedBtns.cross ? minimalActive : minimalIdle
        }`}
      >
        <ArrowUp className="w-5 h-5 stroke-[2.2]" />
        <span className="text-[7px] font-bold uppercase tracking-wider opacity-75">Salto</span>
      </button>

      {/* MELEE (izquierda directa del botón de fuego — grande para combos rápidos) */}
      <button
        type="button"
        {...bindActionButton('square', 'KeyN')}
        aria-label="Combate Melee"
        className={`absolute bottom-[14px] left-0 w-14 h-14 pointer-events-auto ${minimalBtnBase} ${
          pressedBtns.square ? minimalActive : minimalIdle
        }`}
      >
        <Swords className="w-5 h-5 stroke-[2]" />
        <span className="text-[7px] font-bold uppercase tracking-wider opacity-75 mt-0.5">
          Melee
        </span>
      </button>

      {/* BOTÓN PRINCIPAL FUEGO + STICK DE MIRA 360° */}
      <div className="absolute bottom-[16px] right-[14px]">
        {fireAimStickNode}
      </div>
    </div>
  );

  // ── Modo personalizado libre sobre pantalla completa (Editor HUD 1:1) ──
  if (customHud && customHud.mode === 'custom') {
    const defInd = DEFAULT_GAME_SETTINGS.mobileHud.individualButtons;
    const rollTransform = customHud.individualButtons.roll ?? defInd.roll!;
    const swapTransform = customHud.individualButtons.swap ?? defInd.swap!;

    const individualActionSpecs: Array<{
      id: 'triangle' | 'square' | 'cross';
      keyCode: string;
      aria: string;
      label: string;
      sizeClass: string;
      icon: React.ReactNode;
    }> = [
      {
        id: 'triangle',
        keyCode: 'Comma',
        aria: 'Granada',
        label: 'Bomba',
        sizeClass: 'w-11 h-11',
        icon: <Bomb className="w-4 h-4 stroke-[2]" />,
      },
      {
        id: 'square',
        keyCode: 'KeyN',
        aria: 'Combate Melee',
        label: 'Melee',
        sizeClass: 'w-14 h-14',
        icon: <Swords className="w-5 h-5 stroke-[2]" />,
      },
      {
        id: 'cross',
        keyCode: 'KeyW',
        aria: 'Saltar',
        label: 'Salto',
        sizeClass: 'w-12 h-12',
        icon: <ArrowUp className="w-5 h-5 stroke-[2.2]" />,
      },
    ];

    const isGrouped = customHud.buttonArrangement === 'grouped';
    const circleTransform = customHud.individualButtons.circle;

    return (
      <div
        data-testid="mobile-custom-hud-overlay"
        className="fixed inset-0 z-30 pointer-events-none select-none touch-none"
      >
        {/* Izquierda: Stick + Roll juntos en Agrupado, o solo Stick en Individual */}
        <div
          style={{
            left: `${customHud.joystick.xPct}%`,
            top: `${customHud.joystick.yPct}%`,
            transform: `translate(-50%, -50%) scale(${customHud.joystick.scale})`,
            opacity: customHud.joystick.opacity,
          }}
          className="fixed pointer-events-auto"
        >
          {isGrouped ? leftClusterNode : moveStickOnlyNode}
        </div>

        {isGrouped ? (
          <div
            style={{
              left: `${customHud.buttonsGroup.xPct}%`,
              top: `${customHud.buttonsGroup.yPct}%`,
              transform: `translate(-50%, -50%) scale(${customHud.buttonsGroup.scale})`,
              opacity: customHud.buttonsGroup.opacity,
            }}
            className="fixed pointer-events-auto"
          >
            {rightClusterNode}
          </div>
        ) : (
          <div data-testid="mobile-psp-buttons" className="contents">
            {/* ROLL individual */}
            <div
              style={{
                left: `${rollTransform.xPct}%`,
                top: `${rollTransform.yPct}%`,
                transform: `translate(-50%, -50%) scale(${rollTransform.scale})`,
                opacity: rollTransform.opacity,
              }}
              className="fixed pointer-events-auto"
            >
              {rollButtonNode}
            </div>

            {/* FUEGO · MIRA 360° individual */}
            <div
              style={{
                left: `${circleTransform.xPct}%`,
                top: `${circleTransform.yPct}%`,
                transform: `translate(-50%, -50%) scale(${circleTransform.scale})`,
                opacity: circleTransform.opacity,
              }}
              className="fixed pointer-events-auto"
            >
              {fireAimStickNode}
            </div>

            {/* ARMA / SWAP individual */}
            <div
              style={{
                left: `${swapTransform.xPct}%`,
                top: `${swapTransform.yPct}%`,
                transform: `translate(-50%, -50%) scale(${swapTransform.scale})`,
                opacity: swapTransform.opacity,
              }}
              className="fixed pointer-events-auto"
            >
              {swapButtonNode}
            </div>

            {/* BOMBA, MELEE y SALTO individuales con tamaños 1:1 */}
            {individualActionSpecs.map((btn) => {
              const t = customHud.individualButtons[btn.id];
              return (
                <button
                  key={btn.id}
                  type="button"
                  {...bindActionButton(btn.id, btn.keyCode)}
                  aria-label={btn.aria}
                  style={{
                    left: `${t.xPct}%`,
                    top: `${t.yPct}%`,
                    transform: `translate(-50%, -50%) scale(${t.scale})`,
                    opacity: t.opacity,
                  }}
                  className={`fixed pointer-events-auto ${btn.sizeClass} ${minimalBtnBase} ${
                    pressedBtns[btn.id] ? minimalActive : minimalIdle
                  }`}
                >
                  {btn.icon}
                  <span className="text-[7px] font-bold uppercase tracking-wider opacity-75 mt-0.5">
                    {btn.label}
                  </span>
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
        {leftClusterNode}
      </div>
    );
  }

  if (dockSide === 'right') {
    return (
      <div className="w-full flex items-end justify-center select-none touch-none">
        {rightClusterNode}
      </div>
    );
  }

  // Modo overlay minimalista transparente sobre pantalla completa (recomendado para máxima visibilidad)
  return (
    <div
      data-testid="mobile-minimal-overlay"
      className="fixed inset-0 z-30 pointer-events-none select-none touch-none"
    >
      <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-5">
        {leftClusterNode}
      </div>
      <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-5">
        {rightClusterNode}
      </div>
    </div>
  );
};
