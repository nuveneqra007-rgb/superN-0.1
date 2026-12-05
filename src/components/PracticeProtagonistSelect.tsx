import React, { useEffect } from 'react';
import { BotFaction } from '../game/BotData';
import { sounds } from '../game/SoundEffects';
import { GameBackdrop } from './GameBackdrop';
import { useMobileDevice } from '../hooks/useMobileDevice';

interface PracticeProtagonistOption {
  faction: BotFaction;
  name: string;
  sprite: string;
}

const PROTAGONISTS: PracticeProtagonistOption[] = [
  {
    faction: BotFaction.Ninja,
    name: 'NINJA',
    sprite: '/assets/sprites/player/ninja.png',
  },
  {
    faction: BotFaction.Gymrat,
    name: 'GYMRAT',
    sprite: '/assets/sprites/player/gymrat.png',
  },
  {
    faction: BotFaction.Santa,
    name: 'SANTA CLAUS',
    sprite: '/assets/sprites/player/santaclo.png',
  },
];

interface PracticeProtagonistSelectProps {
  selectedFaction: BotFaction;
  onSelectFaction: (faction: BotFaction) => void;
  onConfirmEnter: (faction: BotFaction) => void;
  onBack: () => void;
}

export const PracticeProtagonistSelect: React.FC<PracticeProtagonistSelectProps> = ({
  selectedFaction,
  onSelectFaction,
  onConfirmEnter,
  onBack,
}) => {
  const { isMobile } = useMobileDevice();
  const activeIndex = Math.max(
    0,
    PROTAGONISTS.findIndex((p) => p.faction === selectedFaction)
  );
  const current = PROTAGONISTS[activeIndex] || PROTAGONISTS[0];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        sounds.playPickup();
        const next = PROTAGONISTS[(activeIndex + 1) % PROTAGONISTS.length];
        onSelectFaction(next.faction);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        sounds.playPickup();
        const prev = PROTAGONISTS[(activeIndex - 1 + PROTAGONISTS.length) % PROTAGONISTS.length];
        onSelectFaction(prev.faction);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        sounds.playPickup();
        onConfirmEnter(current.faction);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        sounds.playPickup();
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, current.faction, onSelectFaction, onConfirmEnter, onBack]);

  return (
    <div className="relative w-full h-dvh flex flex-col items-center justify-between font-pixel text-neutral-100 select-none overflow-hidden bg-neutral-950">
      <GameBackdrop />

      {/* Cabecera minimalista coherente con el resto del juego */}
      <header
        className={`relative z-10 w-full max-w-4xl flex items-center justify-between shrink-0 ${
          isMobile ? 'px-3 pt-2 pb-1' : 'px-6 pt-5 pb-2'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            sounds.playPickup();
            onBack();
          }}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 bg-black border-2 border-white hover:bg-white hover:text-black active:scale-95 text-[9px] sm:text-[10px] uppercase tracking-wider transition cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>{isMobile ? '◄ VOLVER' : '[ESC] VOLVER'}</span>
        </button>

        <h1
          className={`font-black tracking-[0.22em] uppercase text-white text-right whitespace-nowrap ${
            isMobile ? 'text-xs' : 'text-sm sm:text-lg'
          }`}
        >
          PRÁCTICA
        </h1>
      </header>

      {/* Tarjetas negras minimalistas: solo sprite y nombre */}
      <main
        className={`relative z-10 w-full max-w-4xl flex-1 min-h-0 flex items-center justify-center ${
          isMobile ? 'px-3 py-1' : 'px-6 py-4'
        }`}
      >
        <div
          className={`w-full grid grid-cols-3 items-stretch ${
            isMobile ? 'gap-2.5 max-w-2xl' : 'gap-5 sm:gap-7 max-w-3xl'
          }`}
        >
          {PROTAGONISTS.map((protag) => {
            const isSelected = protag.faction === current.faction;
            return (
              <button
                key={protag.faction}
                type="button"
                data-testid={`practice-card-${protag.faction}`}
                onClick={() => {
                  sounds.playPickup();
                  onSelectFaction(protag.faction);
                }}
                onDoubleClick={() => {
                  sounds.playPickup();
                  onConfirmEnter(protag.faction);
                }}
                className={`group relative flex flex-col items-center justify-between bg-black border-2 transition-transform transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 active:scale-[0.98] ${
                  isMobile ? 'px-2 py-3 min-h-[155px]' : 'px-4 py-6 sm:py-8 min-h-[240px] sm:min-h-[290px]'
                } ${
                  isSelected
                    ? 'border-yellow-400 shadow-[0_0_24px_rgba(250,204,21,0.2)] scale-[1.02]'
                    : 'border-neutral-800 hover:border-white/70'
                }`}
              >
                <div
                  className={`w-full flex-1 flex items-center justify-center ${
                    isMobile ? 'h-20' : 'h-32 sm:h-40'
                  }`}
                >
                  <img
                    src={protag.sprite}
                    alt={protag.name}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    style={{ imageRendering: 'pixelated' }}
                    className={`w-auto object-contain transition-transform duration-150 ${
                      isMobile ? 'h-16' : 'h-24 sm:h-32'
                    } ${
                      isSelected ? 'scale-110' : 'opacity-75 group-hover:opacity-100'
                    }`}
                  />
                </div>

                <div
                  className={`w-full border-t pt-2.5 mt-2 flex items-center justify-center gap-1.5 ${
                    isSelected ? 'border-yellow-400/50' : 'border-neutral-900'
                  }`}
                >
                  {isSelected && (
                    <span className="text-yellow-400 text-[9px] sm:text-xs" aria-hidden="true">
                      ►
                    </span>
                  )}
                  <span
                    className={`font-black tracking-wider uppercase whitespace-nowrap truncate ${
                      isMobile ? 'text-[9px]' : 'text-[11px] sm:text-sm'
                    } ${isSelected ? 'text-yellow-300' : 'text-neutral-300 group-hover:text-white'}`}
                  >
                    {protag.name}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </main>

      {/* Acción principal única */}
      <footer
        className={`relative z-10 w-full max-w-4xl flex items-center justify-center shrink-0 ${
          isMobile ? 'px-3 pb-2.5 pt-1' : 'px-6 pb-6 pt-2'
        }`}
      >
        <button
          type="button"
          data-testid="practice-enter-button"
          onClick={() => {
            sounds.playPickup();
            onConfirmEnter(current.faction);
          }}
          className={`min-h-[44px] border-2 border-yellow-400 bg-yellow-400 hover:bg-yellow-300 active:scale-[0.98] text-black font-black tracking-[0.2em] uppercase transition cursor-pointer whitespace-nowrap shadow-[0_0_18px_rgba(250,204,21,0.28)] ${
            isMobile ? 'px-8 py-2 text-[10px]' : 'px-12 py-3 text-xs sm:text-sm'
          }`}
        >
          ENTRAR
        </button>
      </footer>
    </div>
  );
};
