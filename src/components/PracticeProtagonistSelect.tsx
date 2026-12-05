import React, { useEffect } from 'react';
import { BotFaction } from '../game/BotData';
import { sounds } from '../game/SoundEffects';
import { useMobileDevice } from '../hooks/useMobileDevice';

interface PracticeProtagonistOption {
  faction: BotFaction;
  name: string;
  styleTag: string;
  sprite: string;
  stats: {
    vel: number;
    fue: number;
    agu: number;
  };
}

const PROTAGONISTS: PracticeProtagonistOption[] = [
  {
    faction: BotFaction.Ninja,
    name: 'NINJA',
    styleTag: 'ÁGIL · SIGILO',
    sprite: '/assets/sprites/player/ninja.png',
    stats: { vel: 5, fue: 3, agu: 3 },
  },
  {
    faction: BotFaction.Gymrat,
    name: 'GYMRAT',
    styleTag: 'FUERZA · BRUTAL',
    sprite: '/assets/sprites/player/gymrat.png',
    stats: { vel: 3, fue: 5, agu: 4 },
  },
  {
    faction: BotFaction.Santa,
    name: 'SANTA CLAUS',
    styleTag: 'PESADO · TANQUE',
    sprite: '/assets/sprites/player/santaclo.png',
    stats: { vel: 2, fue: 4, agu: 5 },
  },
];

interface PracticeProtagonistSelectProps {
  selectedFaction: BotFaction;
  onSelectFaction: (faction: BotFaction) => void;
  onConfirmEnter: (faction: BotFaction) => void;
  onBack: () => void;
}

const StatBarRow: React.FC<{ label: string; value: number; selected: boolean; compact: boolean }> = ({
  label,
  value,
  selected,
  compact,
}) => (
  <div className="w-full flex items-center justify-between gap-1.5">
    <span
      className={`font-pixel tracking-wider shrink-0 ${
        compact ? 'text-[6px] w-7' : 'text-[8px] w-9'
      } ${selected ? 'text-[#e5e7eb]' : 'text-[#9ca3af]'}`}
    >
      {label}
    </span>
    <div className="flex-1 flex items-center gap-[2px]">
      {Array.from({ length: 5 }).map((_, i) => {
        const filled = i < value;
        return (
          <span
            key={i}
            className={`flex-1 ${compact ? 'h-1.5' : 'h-2'} border ${
              filled
                ? selected
                  ? 'bg-[#f59e0b] border-[#fbbf24]'
                  : 'bg-[#e5e7eb] border-[#e5e7eb]'
                : 'bg-[#090b0e] border-[#2f3640]'
            }`}
          />
        );
      })}
    </div>
  </div>
);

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
    <div className="relative w-full h-dvh max-h-dvh flex flex-col items-center justify-between font-pixel text-[#e5e7eb] select-none overflow-hidden bg-[#0d0f12] sf-grid-bg">
      {/* Cabecera arcade industrial */}
      <header
        className={`relative z-10 w-full max-w-4xl flex items-center justify-between border-b-2 border-[#2f3640] bg-[#0d0f12] shrink-0 ${
          isMobile ? 'px-3 py-1.5' : 'px-6 py-3'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            sounds.playPickup();
            onBack();
          }}
          className={`inline-flex items-center gap-1.5 bg-[#161a20] border-2 border-[#e5e7eb] hover:bg-[#e5e7eb] hover:text-[#0d0f12] active:translate-y-[2px] shadow-[3px_3px_0_#000] uppercase tracking-wider transition-colors duration-100 cursor-pointer whitespace-nowrap shrink-0 ${
            isMobile ? 'px-2.5 py-1.5 text-[8px]' : 'px-3.5 py-2 text-[10px]'
          }`}
        >
          <span>{isMobile ? '◄ VOLVER' : '[ESC] VOLVER'}</span>
        </button>

        <div className="text-right min-w-0">
          <h1
            className={`font-black tracking-[0.2em] uppercase text-[#e5e7eb] whitespace-nowrap ${
              isMobile ? 'text-[10px]' : 'text-sm sm:text-base'
            }`}
          >
            MODO PRÁCTICA
          </h1>
          {!isMobile && (
            <p className="text-[8px] text-[#f59e0b] tracking-[0.18em] uppercase mt-0.5">
              ELIGE TU LUCHADOR
            </p>
          )}
        </div>
      </header>

      {/* Tarjetas industriales de luchadores */}
      <main
        className={`relative z-10 w-full max-w-4xl flex-1 min-h-0 flex items-center justify-center ${
          isMobile ? 'px-3 py-1.5' : 'px-6 py-4'
        }`}
      >
        <div
          className={`w-full grid grid-cols-3 items-stretch ${
            isMobile ? 'gap-2.5 max-w-2xl' : 'gap-5 sm:gap-6 max-w-3xl'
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
                className={`group relative flex flex-col items-center justify-between bg-[#161a20] border-2 transition-colors duration-100 cursor-pointer focus-visible:outline-none focus-visible:border-[#fbbf24] active:translate-y-[2px] text-left ${
                  isMobile ? 'p-2' : 'p-3.5 sm:p-4'
                } ${
                  isSelected
                    ? 'border-[#f59e0b] shadow-[4px_4px_0_#000]'
                    : 'border-[#2f3640] hover:border-[#e5e7eb] shadow-[3px_3px_0_#000]'
                }`}
              >
                {/* Encabezado de tarjeta */}
                <div
                  className={`w-full flex items-center justify-between border-b-2 pb-1 mb-1.5 ${
                    isSelected ? 'border-[#f59e0b]' : 'border-[#2f3640]'
                  }`}
                >
                  <span
                    className={`font-black tracking-wider uppercase truncate ${
                      isMobile ? 'text-[8px]' : 'text-[10px] sm:text-xs'
                    } ${isSelected ? 'text-[#fbbf24]' : 'text-[#e5e7eb]'}`}
                  >
                    {isSelected ? `► ${protag.name}` : protag.name}
                  </span>
                </div>

                {/* Retrato pixelado nítido */}
                <div
                  className={`w-full bg-[#090b0e] border-2 flex items-center justify-center overflow-hidden ${
                    isSelected ? 'border-[#e5e7eb]' : 'border-[#2f3640]'
                  } ${isMobile ? 'h-[72px] p-1' : 'h-28 sm:h-36 p-2'}`}
                >
                  <img
                    src={protag.sprite}
                    alt={protag.name}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    style={{ imageRendering: 'pixelated' }}
                    className={`w-auto object-contain transition-transform duration-100 ${
                      isMobile ? 'h-14' : 'h-24 sm:h-28'
                    } ${isSelected ? 'scale-105' : 'opacity-85 group-hover:opacity-100'}`}
                  />
                </div>

                {/* Estilo de combate + barras de perfil */}
                <div className={`w-full ${isMobile ? 'mt-1.5 space-y-1' : 'mt-2.5 space-y-1.5'}`}>
                  <div
                    className={`text-center uppercase tracking-wider truncate ${
                      isMobile ? 'text-[6px]' : 'text-[8px]'
                    } ${isSelected ? 'text-[#fbbf24]' : 'text-[#9ca3af]'}`}
                  >
                    {protag.styleTag}
                  </div>

                  <div className={`w-full ${isMobile ? 'space-y-0.5' : 'space-y-1 pt-1 border-t border-[#2f3640]'}`}>
                    <StatBarRow label="VEL" value={protag.stats.vel} selected={isSelected} compact={isMobile} />
                    <StatBarRow label="FUE" value={protag.stats.fue} selected={isSelected} compact={isMobile} />
                    <StatBarRow label="AGU" value={protag.stats.agu} selected={isSelected} compact={isMobile} />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </main>

      {/* Pie con CTA táctico único */}
      <footer
        className={`relative z-10 w-full max-w-4xl flex items-center justify-between border-t-2 border-[#2f3640] bg-[#0d0f12] shrink-0 ${
          isMobile ? 'px-3 py-1.5 justify-center' : 'px-6 py-3'
        }`}
      >
        {!isMobile && (
          <span className="text-[8px] text-[#9ca3af] tracking-wider uppercase">
            ← → CAMBIAR · ESPACIO ENTRAR · ESC VOLVER
          </span>
        )}
        <button
          type="button"
          data-testid="practice-enter-button"
          onClick={() => {
            sounds.playPickup();
            onConfirmEnter(current.faction);
          }}
          className={`border-2 border-[#e5e7eb] bg-[#f59e0b] hover:bg-[#fbbf24] active:translate-y-[2px] text-[#0d0f12] font-black tracking-[0.18em] uppercase transition-colors duration-100 cursor-pointer whitespace-nowrap shadow-[4px_4px_0_#000] ${
            isMobile ? 'px-8 py-2 text-[9px]' : 'px-10 py-2.5 text-[11px]'
          }`}
        >
          ENTRAR A PRÁCTICA ►
        </button>
      </footer>
    </div>
  );
};
