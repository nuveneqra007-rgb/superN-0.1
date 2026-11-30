// =============================================================
// MatchSetupModal.tsx — Menú de Configuración de Partida Pop-up
// Estética retro Superfighters:
// - Fondo oscurecido con respecto a la selección de personajes
// - Caja central rectangular con borde blanco sólido
// - Caja superior pequeña con preview del mapa (? si es RANDOM)
// - Opciones: FIGHT!, MAP, GAME MODE, RESET
// - Cursor triángulo ◄ con navegación por flechas Arriba/Abajo
// - Cambio de valores con flechas Izquierda/Derecha
// - Enter en FIGHT! para iniciar la partida
// =============================================================

import React, { useState, useEffect, useCallback } from 'react';
import { sounds } from '../game/SoundEffects';
import { BATTLE_WORLDS } from '../game/WorldData';
import { useMobileDevice } from '../hooks/useMobileDevice';

export type GameModeOption = 'INFINITE' | '5 ROUNDS' | '3 ROUNDS' | '7 ROUNDS' | '1 ROUND';

export interface MapOption {
  id: string; // 'RANDOM' | 'classic' | 'desert' | 'industrial'
  name: string;
  previewUrl?: string;
}

const MAP_OPTIONS: MapOption[] = [
  { id: 'RANDOM', name: 'RANDOM' },
  { id: 'classic', name: 'ARENA CLASICA', previewUrl: '/assets/backgrounds/warehouse.jpg' },
  { id: 'puerto', name: 'PUERTO MALDITO', previewUrl: '/assets/aistudio/image_26e47cf6.png' },
  { id: 'fundicion', name: 'FUNDICION ROJA', previewUrl: '/assets/aistudio/image_57664f22.png' },
  { id: 'cyberpunk', name: 'METRO NEON', previewUrl: '/assets/aistudio/image_43c2b272.png' },
  { id: 'toxico', name: 'LAB TOXICO', previewUrl: '/assets/aistudio/image_6f961c12.png' },
  { id: 'foso', name: 'FOSO БОЙ', previewUrl: '/assets/aistudio/image_3d8d2fc4.png' },
  { id: 'azotea', name: 'AZOTEA HOTEL', previewUrl: '/assets/aistudio/image_e12875f3.png' },
];

const GAME_MODE_OPTIONS: GameModeOption[] = [
  'INFINITE',
  '5 ROUNDS',
  '3 ROUNDS',
  '7 ROUNDS',
  '1 ROUND',
];

interface MatchSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartFight: (worldId: string, rounds: number, modeName: GameModeOption) => void;
}

export const MatchSetupModal: React.FC<MatchSetupModalProps> = ({
  isOpen,
  onClose,
  onStartFight,
}) => {
  const { isMobile } = useMobileDevice();
  // Cursor de selección (0: FIGHT!, 1: MAP, 2: GAME MODE, 3: RESET)
  const [selectedRow, setSelectedRow] = useState<number>(0);

  // Valores seleccionados
  const [mapIndex, setMapIndex] = useState<number>(0); // 0 = RANDOM
  const [gameModeIndex, setGameModeIndex] = useState<number>(0); // 0 = INFINITE

  const currentMap = MAP_OPTIONS[mapIndex];
  const currentGameMode = GAME_MODE_OPTIONS[gameModeIndex];

  // Cambiar de mapa
  const cycleMap = useCallback((delta: -1 | 1) => {
    sounds.playPickup();
    setMapIndex((prev) => (prev + delta + MAP_OPTIONS.length) % MAP_OPTIONS.length);
  }, []);

  // Cambiar modo de juego
  const cycleGameMode = useCallback((delta: -1 | 1) => {
    sounds.playPickup();
    setGameModeIndex((prev) => (prev + delta + GAME_MODE_OPTIONS.length) % GAME_MODE_OPTIONS.length);
  }, []);

  // Restablecer valores a por defecto (RANDOM / INFINITE)
  const handleReset = useCallback(() => {
    sounds.playPickup();
    setMapIndex(0);
    setGameModeIndex(0);
  }, []);

  // Iniciar combate
  const handleFight = useCallback(() => {
    sounds.playPickup();

    let finalWorldId = currentMap.id;
    if (finalWorldId === 'RANDOM') {
      const playableWorlds = BATTLE_WORLDS.map((w) => w.id);
      finalWorldId = playableWorlds[Math.floor(Math.random() * playableWorlds.length)];
    }

    let finalRounds = 999; // Modo infinito
    if (currentGameMode === '5 ROUNDS') finalRounds = 5;
    else if (currentGameMode === '3 ROUNDS') finalRounds = 3;
    else if (currentGameMode === '7 ROUNDS') finalRounds = 7;
    else if (currentGameMode === '1 ROUND') finalRounds = 1;

    onStartFight(finalWorldId, finalRounds, currentGameMode);
  }, [currentMap, currentGameMode, onStartFight]);

  // Manejo de teclado (Arriba/Abajo para cursor, Izquierda/Derecha para valores, Enter para acción)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignorar si hay inputs de texto
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      const key = e.key;

      if (key === 'Escape') {
        e.preventDefault();
        sounds.playPickup();
        onClose();
        return;
      }

      // Mover cursor verticalmente
      if (key === 'ArrowUp' || key === 'w' || key === 'W') {
        e.preventDefault();
        sounds.playPickup();
        setSelectedRow((prev) => (prev - 1 + 4) % 4);
        return;
      }

      if (key === 'ArrowDown' || key === 's' || key === 'S') {
        e.preventDefault();
        sounds.playPickup();
        setSelectedRow((prev) => (prev + 1) % 4);
        return;
      }

      // Modificar valores horizontalmente
      if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
        e.preventDefault();
        if (selectedRow === 1) {
          cycleMap(-1);
        } else if (selectedRow === 2) {
          cycleGameMode(-1);
        }
        return;
      }

      if (key === 'ArrowRight' || key === 'd' || key === 'D') {
        e.preventDefault();
        if (selectedRow === 1) {
          cycleMap(1);
        } else if (selectedRow === 2) {
          cycleGameMode(1);
        }
        return;
      }

      // Ejecutar opción seleccionada con Enter o Espacio
      if (key === 'Enter' || key === ' ') {
        e.preventDefault();
        if (selectedRow === 0) {
          handleFight();
        } else if (selectedRow === 1) {
          cycleMap(1);
        } else if (selectedRow === 2) {
          cycleGameMode(1);
        } else if (selectedRow === 3) {
          handleReset();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedRow, cycleMap, cycleGameMode, handleFight, handleReset, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 select-none">
      {/* ── FONDO OSCURECIDO (DARKENED OVERLAY) ── */}
      <div
        className="absolute inset-0 bg-black/75 backdrop-blur-[1px] transition-opacity duration-200"
        onClick={() => {
          sounds.playPickup();
          onClose();
        }}
      />

      {/* ── CAJA CENTRAL RECTANGULAR CON BORDE BLANCO SÓLIDO (2 columnas en móvil landscape) ── */}
      <div
        className={`relative z-10 w-full bg-black border-2 border-white text-white font-pixel shadow-[0_0_24px_rgba(0,0,0,0.95)] max-h-[92dvh] overflow-y-auto ${
          isMobile ? 'max-w-[560px] p-3' : 'max-w-[460px] p-4 sm:p-5'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={isMobile ? 'flex flex-row items-stretch gap-3' : 'flex flex-col'}>
          {/* ── VISTA PREVIA DEL MAPA (O ? SI ES RANDOM) ── */}
          <div
            className={`border-2 border-white bg-black flex items-center justify-center relative overflow-hidden ${
              isMobile ? 'w-[42%] min-h-[165px] shrink-0' : 'w-full h-36 sm:h-40 mb-5'
            }`}
          >
            {currentMap.id === 'RANDOM' ? (
              <div className="w-16 h-16 border-2 border-white rounded-xl flex items-center justify-center shadow-inner">
                <span className="text-4xl font-black text-white select-none animate-pulse">
                  ?
                </span>
              </div>
            ) : currentMap.previewUrl ? (
              <div className="w-full h-full relative flex items-center justify-center">
                <img
                  src={currentMap.previewUrl}
                  alt={currentMap.name}
                  className="w-full h-full object-cover [image-rendering:pixelated]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
                <div className="absolute bottom-1.5 left-2 right-2 text-center text-[10px] text-yellow-300 font-black tracking-widest uppercase bg-black/60 py-0.5 border-t border-white/30">
                  {currentMap.name}
                </div>
              </div>
            ) : (
              <div className="text-xs text-neutral-500">MAPA SIN PREVIEW</div>
            )}
          </div>

          {/* ── LISTA DE OPCIONES Y VALORES ── */}
          <div className={`flex-1 flex flex-col justify-between tracking-widest uppercase ${isMobile ? 'space-y-2 text-[11px]' : 'space-y-3.5 text-xs sm:text-sm'}`}>
          {/* 1. FIGHT! */}
          <button
            type="button"
            onClick={() => {
              setSelectedRow(0);
              handleFight();
            }}
            onMouseEnter={() => setSelectedRow(0)}
            className={`w-full text-left flex items-center justify-between cursor-pointer py-1.5 px-2 transition rounded bg-transparent ${
              selectedRow === 0 ? 'bg-neutral-900 border border-white shadow-[0_0_8px_rgba(255,255,255,0.3)] text-yellow-300' : 'border border-transparent text-neutral-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className={selectedRow === 0 ? 'text-white font-black' : 'text-neutral-200'}>
                FIGHT!
              </span>
              {selectedRow === 0 && (
                <span className="text-yellow-400 text-base font-black animate-pulse leading-none">
                  ◄
                </span>
              )}
            </div>
          </button>

          {/* 2. MAP */}
          <div
            onClick={() => setSelectedRow(1)}
            onMouseEnter={() => setSelectedRow(1)}
            className={`flex items-center justify-between cursor-pointer py-1.5 px-2 transition rounded ${
              selectedRow === 1 ? 'bg-neutral-900 border border-white shadow-[0_0_8px_rgba(255,255,255,0.3)]' : 'border border-transparent text-neutral-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className={selectedRow === 1 ? 'text-white font-black' : 'text-neutral-200'}>
                MAP
              </span>
              {selectedRow === 1 && (
                <span className="text-yellow-400 text-base font-black animate-pulse leading-none">
                  ◄
                </span>
              )}
            </div>

            {/* Selector de Valor: ◀ NOMBRE ▶ */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedRow(1);
                  cycleMap(-1);
                }}
                className="text-white hover:text-yellow-300 px-1 text-sm font-black transition cursor-pointer active:scale-125"
                title="Mapa anterior (Flecha Izq)"
              >
                ◀
              </button>

              <span
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedRow(1);
                  cycleMap(1);
                }}
                className="text-yellow-300 font-black tracking-wider text-xs sm:text-sm min-w-[120px] sm:min-w-[140px] text-center uppercase"
              >
                {currentMap.name}
              </span>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedRow(1);
                  cycleMap(1);
                }}
                className="text-white hover:text-yellow-300 px-1 text-sm font-black transition cursor-pointer active:scale-125"
                title="Siguiente mapa (Flecha Der)"
              >
                ▶
              </button>
            </div>
          </div>

          {/* 3. ROUNDS */}
          <div
            onClick={() => setSelectedRow(2)}
            onMouseEnter={() => setSelectedRow(2)}
            className={`flex items-center justify-between cursor-pointer py-1.5 px-2 transition rounded ${
              selectedRow === 2 ? 'bg-neutral-900 border border-white shadow-[0_0_8px_rgba(255,255,255,0.3)]' : 'border border-transparent text-neutral-200'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className={selectedRow === 2 ? 'text-white font-black' : 'text-neutral-300'}>
                ROUNDS
              </span>
              {selectedRow === 2 && (
                <span className="text-yellow-400 text-base font-black animate-pulse leading-none">
                  ◄
                </span>
              )}
            </div>

            {/* Selector de Rondas */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedRow(2);
                  cycleGameMode(-1);
                }}
                className="text-white hover:text-yellow-300 px-1 text-sm font-black transition cursor-pointer active:scale-125"
                title="Rondas anterior (Flecha Izq)"
              >
                ◀
              </button>

              <span
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedRow(2);
                  cycleGameMode(1);
                }}
                className="text-yellow-300 font-black tracking-wider text-xs sm:text-sm min-w-[120px] sm:min-w-[140px] text-center uppercase"
              >
                {currentGameMode}
              </span>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedRow(2);
                  cycleGameMode(1);
                }}
                className="text-white hover:text-yellow-300 px-1 text-sm font-black transition cursor-pointer active:scale-125"
                title="Siguiente modo (Flecha Der)"
              >
                ▶
              </button>
            </div>
          </div>

          {/* 4. RESET (y CERRAR en móvil) */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedRow(3);
                handleReset();
              }}
              onMouseEnter={() => setSelectedRow(3)}
              className={`flex-1 text-left flex items-center justify-between cursor-pointer py-1.5 px-2 transition rounded bg-transparent ${
                selectedRow === 3 ? 'bg-neutral-900 border border-white shadow-[0_0_8px_rgba(255,255,255,0.3)] text-yellow-300' : 'border border-transparent text-neutral-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className={selectedRow === 3 ? 'text-white font-black' : 'text-neutral-200'}>
                  RESET
                </span>
                {selectedRow === 3 && (
                  <span className="text-yellow-400 text-base font-black animate-pulse leading-none">
                    ◄
                  </span>
                )}
              </div>
            </button>

            {isMobile && (
              <button
                type="button"
                onClick={() => {
                  sounds.playPickup();
                  onClose();
                }}
                className="px-3 py-1.5 bg-neutral-900 border border-white/60 text-neutral-300 text-[10px] font-bold uppercase rounded cursor-pointer"
              >
                VOLVER
              </button>
            )}
          </div>
        </div>
        </div>

        {/* ── GUÍA RÁPIDA DE TECLAS EN EL PIE DEL POP-UP (solo escritorio) ── */}
        {!isMobile && (
          <div className="mt-5 pt-3 border-t border-white/20 flex items-center justify-between text-xs text-neutral-300 tracking-wider">
            <span>▲▼ SELECT</span>
            <span>◄► CHANGE</span>
            <span>ENTER OK</span>
            <span>ESC CLOSE</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default MatchSetupModal;
