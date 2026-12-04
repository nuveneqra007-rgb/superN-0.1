import React, { useEffect } from 'react';
import { ArrowLeft, Play, Dumbbell, Shield, Flame } from 'lucide-react';
import { BotFaction } from '../game/BotData';

interface PracticeProtagonistOption {
  faction: BotFaction;
  name: string;
  subtitle: string;
  sprite: string;
  accent: string;
  borderActive: string;
  glow: string;
  badge: string;
}

const PROTAGONISTS: PracticeProtagonistOption[] = [
  {
    faction: BotFaction.Ninja,
    name: 'NINJA',
    subtitle: 'Shinobi táctico · Combo Taijutsu y agilidad',
    sprite: '/assets/sprites/player/ninja.png',
    accent: 'text-sky-400',
    borderActive: 'border-sky-400 bg-sky-950/40',
    glow: 'shadow-[0_0_28px_rgba(56,189,248,0.28)]',
    badge: 'VELOZ',
  },
  {
    faction: BotFaction.Gymrat,
    name: 'GYMRAT',
    subtitle: 'Luchador brutal · Agarre, fuerza y potencia',
    sprite: '/assets/sprites/player/gymrat.png',
    accent: 'text-amber-400',
    borderActive: 'border-amber-400 bg-amber-950/40',
    glow: 'shadow-[0_0_28px_rgba(251,191,36,0.28)]',
    badge: 'FUERZA',
  },
  {
    faction: BotFaction.Santa,
    name: 'SANTACLO',
    subtitle: 'Veterano pesado · Resistencia y armamento',
    sprite: '/assets/sprites/player/santaclo.png',
    accent: 'text-rose-400',
    borderActive: 'border-rose-400 bg-rose-950/40',
    glow: 'shadow-[0_0_28px_rgba(251,113,133,0.28)]',
    badge: 'PESADO',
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
  const activeIndex = Math.max(
    0,
    PROTAGONISTS.findIndex((p) => p.faction === selectedFaction)
  );
  const current = PROTAGONISTS[activeIndex] || PROTAGONISTS[0];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        const next = PROTAGONISTS[(activeIndex + 1) % PROTAGONISTS.length];
        onSelectFaction(next.faction);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        const prev = PROTAGONISTS[(activeIndex - 1 + PROTAGONISTS.length) % PROTAGONISTS.length];
        onSelectFaction(prev.faction);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onConfirmEnter(current.faction);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, current.faction, onSelectFaction, onConfirmEnter, onBack]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-between px-4 py-5 sm:py-8 bg-gradient-to-b from-neutral-950 via-neutral-900 to-neutral-950 text-neutral-100 select-none overflow-y-auto">
      {/* Barra superior */}
      <div className="w-full max-w-4xl flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-neutral-700 bg-neutral-900/90 hover:bg-neutral-800 active:scale-95 text-xs sm:text-sm font-bold tracking-wider uppercase transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver
        </button>

        <div className="text-right">
          <p className="text-[11px] uppercase tracking-[0.22em] text-amber-400 font-bold">
            Gimnasio de Práctica
          </p>
          <h1 className="text-lg sm:text-2xl font-black tracking-tight uppercase">
            Elegir Protagonista
          </h1>
        </div>
      </div>

      {/* Tarjetas de los 3 Protagonistas */}
      <div className="w-full max-w-4xl my-4 sm:my-6">
        <p className="text-center text-xs sm:text-sm text-neutral-400 mb-4 sm:mb-6">
          Selecciona el protagonista que quieres probar en la arena de práctica (← / → y Enter, o toca una tarjeta).
        </p>

        <div className="grid grid-cols-3 gap-3 sm:gap-5">
          {PROTAGONISTS.map((protag) => {
            const isSelected = protag.faction === current.faction;
            return (
              <button
                key={protag.faction}
                type="button"
                onClick={() => onSelectFaction(protag.faction)}
                onDoubleClick={() => onConfirmEnter(protag.faction)}
                className={`group relative flex flex-col items-center justify-between rounded-xl border-2 p-3 sm:p-5 transition-all duration-150 cursor-pointer active:scale-[0.98] ${
                  isSelected
                    ? `${protag.borderActive} ${protag.glow} scale-[1.02]`
                    : 'border-neutral-800 bg-neutral-900/70 hover:border-neutral-600 hover:bg-neutral-900'
                }`}
              >
                <span
                  className={`text-[10px] sm:text-xs font-extrabold tracking-widest uppercase px-2 py-0.5 rounded-full border ${
                    isSelected
                      ? 'border-current bg-neutral-950/70 ' + protag.accent
                      : 'border-neutral-700 text-neutral-400 bg-neutral-950/40'
                  }`}
                >
                  {protag.badge}
                </span>

                <div className="my-3 sm:my-5 h-24 sm:h-36 flex items-center justify-center">
                  <img
                    src={protag.sprite}
                    alt={protag.name}
                    draggable={false}
                    style={{ imageRendering: 'pixelated' }}
                    className={`h-20 sm:h-32 w-auto object-contain transition-transform duration-150 ${
                      isSelected ? 'scale-110' : 'opacity-80 group-hover:opacity-100'
                    }`}
                  />
                </div>

                <div className="text-center">
                  <div className={`text-sm sm:text-xl font-black tracking-wider ${isSelected ? protag.accent : 'text-neutral-200'}`}>
                    {protag.name}
                  </div>
                  <p className="hidden sm:block text-xs text-neutral-400 mt-1 leading-snug">
                    {protag.subtitle}
                  </p>
                </div>

                {isSelected && (
                  <div className="mt-2 sm:mt-3 text-[10px] sm:text-xs font-bold uppercase tracking-widest text-neutral-200">
                    ● Seleccionado
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Botón principal de entrada */}
      <div className="w-full max-w-4xl flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={() => onConfirmEnter(current.faction)}
          className="w-full sm:w-auto min-w-[260px] inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-neutral-950 font-black text-sm sm:text-base tracking-wider uppercase shadow-lg shadow-amber-500/20 transition cursor-pointer"
        >
          <Play className="w-5 h-5 fill-current" />
          Entrar a Práctica con {current.name}
        </button>
        <div className="flex items-center gap-4 text-[11px] text-neutral-500">
          <span className="inline-flex items-center gap-1"><Dumbbell className="w-3.5 h-3.5" /> Armas ilimitadas</span>
          <span className="inline-flex items-center gap-1"><Shield className="w-3.5 h-3.5" /> Bot dummy</span>
          <span className="inline-flex items-center gap-1"><Flame className="w-3.5 h-3.5" /> Presiona Enter</span>
        </div>
      </div>
    </div>
  );
};
