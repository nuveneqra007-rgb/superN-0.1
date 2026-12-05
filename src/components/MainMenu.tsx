// =============================================================
// MainMenu.tsx — Selección de Luchadores Estilo SUPERFIGHTERS
// Estética arcade industrial oscura (#0d0f12 / #161a20), bordes
// pixel nítidos de 2px, acento táctico ámbar (#f59e0b / #fbbf24),
// sombras duras pixel arcade y respuesta mecánica al clic.
// =============================================================

import React, { useState, useEffect, useCallback } from 'react';
import {
  BotFaction,
  getBotArchetype,
  CANONICAL_BOT_FACTIONS,
  BotSlotConfig,
  MAX_BOTS,
} from '../game/BotData';
import { sounds } from '../game/SoundEffects';
import { Swords, Volume2, VolumeX } from 'lucide-react';
import { GameMode } from './ModeSelectScreen';
import { MatchSetupModal, GameModeOption } from './MatchSetupModal';
import { useMobileDevice } from '../hooks/useMobileDevice';

interface MainMenuProps {
  gameMode: GameMode;
  selectedPlayerFaction: BotFaction;
  onSelectPlayerFaction: (faction: BotFaction) => void;
  selectedBotFaction: BotFaction;
  onSelectBotFaction: (faction: BotFaction) => void;
  rounds: number;
  onSelectRounds: (rounds: number) => void;
  onGoToWorldSelect: (playerFaction: BotFaction, botFaction: BotFaction, rounds: number) => void;
  onStartFightWithConfig?: (
    playerFaction: BotFaction,
    botFaction: BotFaction,
    worldId: string,
    rounds: number,
    botSlots?: BotSlotConfig[]
  ) => void;
  initialShowMatchSetup?: boolean;
  onOpenArsenal: () => void;
  onBackToLanding: () => void;
}

type ComOption = 'RANDOM' | BotFaction;
const COM_OPTIONS: ComOption[] = ['RANDOM', ...CANONICAL_BOT_FACTIONS];
const DIFFICULTIES: ('easy' | 'normal' | 'hard')[] = ['easy', 'normal', 'hard'];

const DIFFICULTY_LABEL: Record<'easy' | 'normal' | 'hard', string> = {
  easy: 'FÁCIL',
  normal: 'NORMAL',
  hard: 'DIFÍCIL',
};

interface ProtagonistVisual {
  id: string;
  name: string;
  tag: string;
  spriteUrl: string;
  fallbackUrl?: string;
  isPlayable: boolean;
}

const GYMRAT_SPRITE_BASE64 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEUAAABLCAYAAAAmh0pZAAADk0lEQVR4AeyasXLTQBCG1xTUKZ2KFAy14AHAj8IwdDQ8AEWY4RWoYHgWw1AzrhmKUMVlBlzRmD3Fe/ol78mS7uRTnM3c5tar83+rT7c5Wc4Dsp89AgZlDwmRQTEoCgElZCvFoCgElJCtFIOiEFBCtlIMikJACdlKMSgKASVkK8WgKASU0OmuFOVku4ZioWx5otTGknlbLJS82Y80u0FRwCaDsv34ioaaklfWUDIoWc8i8eQGRQEaBWX77jmJofbszRfqY/jeKfhRUKZwAmPkYFAUqlFQZh++kRhd/yKx2i4UKDEco+SVNRQFJWvmI05uUBS4sVBmrFmalJHrOVa188dEO5tyyVQJk31DiDDEj10pojNSn0e2DUrfRwLVGcBOVAXrHt7c1Y/kf9UGJX92mTIwKAr4JhRfMvKZpnMPjw5ktyl7ZVIXwp0IfT7mc2A/S2tCyZLE1CY1KMoVcVD8csVSKZf+7qYLfXdzJoZ6uJugj2PQD42ZQik5KJir+UzAoDCEZusEJbTUpYxcj6WHJRB6bzMRef319z8SQx0+7suc/VFbJyijZjBBcYOiXBQHZcbx0lwZiMlTNNeHSqOxvFkmvr149JDEWtRGLSUHpWXu+3noGFDuHNkmlLKM+CxmUkau59dVw8cC6Fcj/ANsV3oYxp0ISw/jIT9UwqyfvJSaUHgOawZFWQNtUNRScuXUx3BOLJlaPPDdEI45pt8G5Zh5TGoug6Jcjq5QfCmxRsjnQ7dtPp+TWFEUVOzs6acfpNn5558kdqvgf/u5aiUL/9XgRyZ0ukJJOOX0pQyKco1GgbLZbEhsvV6TmDJ/GZKxri8D1S+8MfOlxIdDPh+Kb6NAiU8rr4JBUfjHQvHLGz+b/H37jMSuXz8hsdVqRSvFZKzr8QYPNTl3Pxf7o7ZYKKMml0u8M5RcCeaYdwgUv4wby7vKH74vwpsuHqDuGrUx+DgCdBpz+RxYM3kbAiV5ElMTNCjKFUkHBZY6Pj3jObFk+KXa/JgupaQqJAymg5IwqdxSBkW5Al2h+L/2L4sLEnv//Q+JDSgZTGdsfZzroN8VykGhUxpgUJSrGYSyXC63YlIurr84OyOxy+WKxIjI7yDU4Ue0Xe90xUTb9aLtepbspc/jB7cglMGKJ/BGg6JcxCCUxWJBi53h+65ubkjsclGQGI/xOwj7B5toux4HXyXSR82+fhBKX6G7O34/c4Oyz4T+AwAA//9ZbFPuAAAABklEQVQDAD60V3dfWp08AAAAAElFTkSuQmCC';

const PROTAGONISTS: ProtagonistVisual[] = [
  {
    id: 'ninja',
    name: 'NINJA',
    tag: 'LISTO',
    spriteUrl: '/assets/sprites/player/ninja.png',
    isPlayable: true,
  },
  {
    id: 'gymrat',
    name: 'GYMRAT',
    tag: 'LISTO',
    spriteUrl: '/assets/sprites/player/gymrat.png',
    fallbackUrl: GYMRAT_SPRITE_BASE64,
    isPlayable: true,
  },
  {
    id: 'santaclo',
    name: 'SANTA CLAUS',
    tag: 'LISTO',
    spriteUrl: '/assets/sprites/player/santaclo.png',
    isPlayable: true,
  },
];

export const MainMenu: React.FC<MainMenuProps> = ({
  gameMode,
  selectedPlayerFaction: _selectedPlayerFaction,
  onSelectPlayerFaction,
  selectedBotFaction,
  onSelectBotFaction,
  rounds: _rounds,
  onSelectRounds,
  onGoToWorldSelect,
  onStartFightWithConfig,
  initialShowMatchSetup = false,
  onOpenArsenal,
  onBackToLanding,
}) => {
  const isLocal1v1 = gameMode === 'local1v1';
  const isCoop = gameMode === 'coop';
  const isTwoPlayers = isLocal1v1 || isCoop;
  const { isMobile, viewportWidth, viewportHeight } = useMobileDevice();
  const [muted, setMuted] = useState<boolean>(sounds.getMuted());
  const [showMatchSetup, setShowMatchSetup] = useState<boolean>(initialShowMatchSetup);

  const [protagonistIdx, setProtagonistIdx] = useState<number>(0);
  const currentProtagonist = PROTAGONISTS[protagonistIdx];

  const [p2ProtagonistIdx, setP2ProtagonistIdx] = useState<number>(0);
  const currentP2Protagonist = PROTAGONISTS[p2ProtagonistIdx];

  const [numBots, setNumBots] = useState<number>(1);

  const [botSlots, setBotSlots] = useState<BotSlotConfig[]>([
    { faction: 'RANDOM', difficulty: 'normal', team: 'independent' },
    { faction: 'RANDOM', difficulty: 'normal', team: 'independent' },
    { faction: 'RANDOM', difficulty: 'normal', team: 'independent' },
    { faction: 'RANDOM', difficulty: 'normal', team: 'independent' },
    { faction: 'RANDOM', difficulty: 'normal', team: 'independent' },
  ]);

  const [focusedSlotIdx, setFocusedSlotIdx] = useState<number>(0);
  const [focusedPanel, setFocusedPanel] = useState<'p1' | 'com' | 'bots' | 'accept'>('com');

  const toggleSound = () => {
    const next = !muted;
    sounds.setMuted(next);
    setMuted(next);
  };

  const cyclePlayerProtagonist = useCallback((delta: -1 | 1) => {
    sounds.playPickup();
    setProtagonistIdx((prev) => (prev + delta + PROTAGONISTS.length) % PROTAGONISTS.length);
  }, []);

  const cycleP2Protagonist = useCallback((delta: -1 | 1) => {
    sounds.playPickup();
    setP2ProtagonistIdx((prev) => (prev + delta + PROTAGONISTS.length) % PROTAGONISTS.length);
  }, []);

  const cycleSlotFaction = useCallback(
    (slotIdx: number, delta: -1 | 1) => {
      sounds.playPickup();
      setBotSlots((prev) => {
        const next = [...prev];
        const currentFaction = next[slotIdx].faction;
        const currIdx = COM_OPTIONS.indexOf(currentFaction);
        const nextIdx = (currIdx + delta + COM_OPTIONS.length) % COM_OPTIONS.length;
        next[slotIdx] = { ...next[slotIdx], faction: COM_OPTIONS[nextIdx] };
        if (slotIdx === 0 && COM_OPTIONS[nextIdx] !== 'RANDOM') {
          onSelectBotFaction(COM_OPTIONS[nextIdx] as BotFaction);
        }
        return next;
      });
    },
    [onSelectBotFaction]
  );

  const cycleSlotDifficulty = useCallback((slotIdx: number, delta: -1 | 1) => {
    sounds.playPickup();
    setBotSlots((prev) => {
      const next = [...prev];
      const currDiff = next[slotIdx].difficulty;
      const currIdx = DIFFICULTIES.indexOf(currDiff);
      const nextIdx = (currIdx + delta + DIFFICULTIES.length) % DIFFICULTIES.length;
      next[slotIdx] = { ...next[slotIdx], difficulty: DIFFICULTIES[nextIdx] };
      return next;
    });
  }, []);

  const cycleNumBots = useCallback((delta: -1 | 1) => {
    sounds.playPickup();
    setNumBots((prev) => {
      const next = prev + delta;
      if (next < 1) return MAX_BOTS;
      if (next > MAX_BOTS) return 1;
      return next;
    });
  }, []);

  const handleExecuteFight = useCallback(
    (chosenWorldId: string, finalRounds: number, _modeName: GameModeOption) => {
      sounds.playPickup();

      const activeSlots = botSlots.slice(0, numBots);
      const explicitFactions = new Set<BotFaction>();
      activeSlots.forEach((slot) => {
        if (slot.faction !== 'RANDOM') {
          explicitFactions.add(slot.faction);
        }
      });

      let availableFactions = CANONICAL_BOT_FACTIONS.filter((f) => !explicitFactions.has(f));

      const resolvedSlots: BotSlotConfig[] = activeSlots.map((slot) => {
        if (slot.faction === 'RANDOM') {
          if (availableFactions.length === 0) {
            availableFactions = [...CANONICAL_BOT_FACTIONS];
          }
          const randIndex = Math.floor(Math.random() * availableFactions.length);
          const randFaction = availableFactions.splice(randIndex, 1)[0];
          return { ...slot, faction: randFaction };
        }
        return slot;
      });

      const firstBotFaction = (resolvedSlots[0].faction as BotFaction) || selectedBotFaction;

      const selectedP1Faction =
        currentProtagonist.id === 'gymrat'
          ? BotFaction.Gymrat
          : currentProtagonist.id === 'santaclo'
          ? BotFaction.Santa
          : BotFaction.Ninja;

      const selectedP2Faction =
        currentP2Protagonist.id === 'gymrat'
          ? BotFaction.Gymrat
          : currentP2Protagonist.id === 'santaclo'
          ? BotFaction.Santa
          : BotFaction.Ninja;

      onSelectPlayerFaction(selectedP1Faction);

      const effectiveP1 = selectedP1Faction;
      const effectiveP2 = isTwoPlayers ? selectedP2Faction : firstBotFaction;
      onSelectBotFaction(effectiveP2);

      const matchRounds = isCoop ? 999 : finalRounds;

      if (onStartFightWithConfig) {
        onStartFightWithConfig(effectiveP1, effectiveP2, chosenWorldId, matchRounds, resolvedSlots);
      } else {
        onSelectRounds(matchRounds);
        onGoToWorldSelect(effectiveP1, effectiveP2, matchRounds);
      }
    },
    [
      botSlots,
      numBots,
      selectedBotFaction,
      onSelectBotFaction,
      onSelectPlayerFaction,
      currentProtagonist,
      currentP2Protagonist,
      isTwoPlayers,
      isCoop,
      onStartFightWithConfig,
      onSelectRounds,
      onGoToWorldSelect,
    ]
  );

  const canStartMatch = currentProtagonist.isPlayable && (!isTwoPlayers || currentP2Protagonist.isPlayable);

  const handleConfirm = useCallback(() => {
    if (!currentProtagonist.isPlayable || (isTwoPlayers && !currentP2Protagonist.isPlayable)) {
      sounds.playDryFire();
      return;
    }
    sounds.playPickup();
    setShowMatchSetup(true);
  }, [currentProtagonist.isPlayable, isTwoPlayers, currentP2Protagonist.isPlayable]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showMatchSetup) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      const key = e.key;

      if (key === 'Escape') {
        e.preventDefault();
        sounds.playPickup();
        onBackToLanding();
        return;
      }

      if (key === ' ' || key === 'Enter') {
        e.preventDefault();
        handleConfirm();
        return;
      }

      if (key === 'ArrowLeft') {
        e.preventDefault();
        if (focusedPanel === 'p1') {
          cyclePlayerProtagonist(-1);
        } else if (focusedPanel === 'com') {
          if (isTwoPlayers) {
            cycleP2Protagonist(-1);
          } else {
            cycleSlotFaction(focusedSlotIdx, -1);
          }
        } else if (focusedPanel === 'bots') {
          cycleNumBots(-1);
        } else if (focusedPanel === 'accept') {
          setFocusedPanel(isTwoPlayers ? 'com' : 'bots');
        }
      } else if (key === 'ArrowRight') {
        e.preventDefault();
        if (focusedPanel === 'p1') {
          cyclePlayerProtagonist(1);
        } else if (focusedPanel === 'com') {
          if (isTwoPlayers) {
            cycleP2Protagonist(1);
          } else {
            cycleSlotFaction(focusedSlotIdx, 1);
          }
        } else if (focusedPanel === 'bots') {
          cycleNumBots(1);
        }
      } else if (key === 'ArrowUp') {
        e.preventDefault();
        if (focusedPanel === 'accept') {
          setFocusedPanel(isTwoPlayers ? 'com' : 'bots');
        } else if (focusedPanel === 'bots') {
          setFocusedPanel('com');
        } else if (focusedPanel === 'com') {
          setFocusedPanel('p1');
        }
      } else if (key === 'ArrowDown') {
        e.preventDefault();
        if (focusedPanel === 'p1') {
          setFocusedPanel('com');
        } else if (focusedPanel === 'com') {
          setFocusedPanel(isTwoPlayers ? 'accept' : 'bots');
        } else if (focusedPanel === 'bots') {
          setFocusedPanel('accept');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    focusedPanel,
    focusedSlotIdx,
    cycleSlotFaction,
    cycleNumBots,
    cyclePlayerProtagonist,
    cycleP2Protagonist,
    handleConfirm,
    onBackToLanding,
    showMatchSetup,
    isTwoPlayers,
  ]);

  const modeSubtitle = isCoop
    ? 'COOPERATIVO · HORDA'
    : isLocal1v1
    ? 'DUELO 1 VS 1'
    : '1 VS BOT · ARENA';

  return (
    <div className="relative w-full h-dvh max-h-dvh flex flex-col justify-between items-center bg-[#0d0f12] text-[#e5e7eb] font-pixel overflow-hidden select-none sf-grid-bg">
      {/* Cabecera Arcade Industrial */}
      <header
        className={`w-full flex items-center justify-between border-b-2 border-[#2f3640] bg-[#0d0f12] shrink-0 z-10 ${
          isMobile ? 'px-3 py-1.5' : 'px-6 py-2.5'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            sounds.playPickup();
            onBackToLanding();
          }}
          className={`inline-flex items-center gap-1.5 bg-[#161a20] border-2 border-[#e5e7eb] hover:bg-[#e5e7eb] hover:text-[#0d0f12] active:translate-y-[2px] shadow-[3px_3px_0_#000] transition-colors duration-100 cursor-pointer whitespace-nowrap ${
            isMobile ? 'px-2.5 py-1 text-[8px]' : 'px-3 py-1.5 text-[9px]'
          }`}
          title="Volver (ESC)"
        >
          <span>{isMobile ? '◄ VOLVER' : '[ESC] VOLVER'}</span>
        </button>

        <div className="text-center flex items-center gap-2.5 sm:flex-col sm:gap-0.5 min-w-0">
          <div
            className={`font-black tracking-[0.22em] text-[#e5e7eb] whitespace-nowrap drop-shadow-[3px_3px_0_#000] ${
              isMobile ? 'text-xs' : 'text-lg sm:text-xl'
            }`}
          >
            super<span className="text-[#dc2626] drop-shadow-[3px_3px_0_#000]">N</span>
          </div>
          <div
            className={`text-[#9ca3af] tracking-[0.18em] font-bold uppercase whitespace-nowrap ${
              isMobile ? 'text-[7px]' : 'text-[9px]'
            }`}
          >
            {modeSubtitle}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sounds.playPickup();
              onOpenArsenal();
            }}
            className={`flex items-center gap-1.5 bg-[#161a20] border-2 border-[#e5e7eb] hover:bg-[#e5e7eb] hover:text-[#0d0f12] active:translate-y-[2px] shadow-[3px_3px_0_#000] transition-colors duration-100 cursor-pointer whitespace-nowrap ${
              isMobile ? 'px-2.5 py-1 text-[8px]' : 'px-3 py-1.5 text-[9px]'
            }`}
            title="Ver Arsenal"
          >
            <Swords className="w-3.5 h-3.5" />
            <span className={isMobile ? 'inline' : 'hidden sm:inline'}>ARSENAL</span>
          </button>

          <button
            type="button"
            onClick={toggleSound}
            className="p-1.5 bg-[#161a20] border-2 border-[#2f3640] hover:border-[#e5e7eb] active:translate-y-[2px] shadow-[3px_3px_0_#000] transition-colors duration-100 cursor-pointer"
            title={muted ? 'Activar sonido' : 'Silenciar'}
            aria-label={muted ? 'Activar sonido' : 'Silenciar'}
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#dc2626]" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#fbbf24]" />
            )}
          </button>
        </div>
      </header>

      {/* Contenido Principal */}
      {isMobile && !isTwoPlayers ? (
        /* Layout móvil horizontal (1 VS BOT): escala limpia sin desbordes ni recortes */
        <main className="w-full flex-1 flex items-center justify-center px-2 py-1 min-h-0 overflow-hidden z-10">
          <div
            style={{
              transform: `scale(${Math.min(
                1,
                Math.max(0.68, Math.min((viewportWidth - 16) / 760, (viewportHeight - 48) / 270))
              )})`,
              transformOrigin: 'center center',
            }}
            className="w-[750px] flex flex-row items-stretch justify-center gap-2.5 shrink-0"
          >
            {/* Columna Izquierda: J1 + Número de Bots + Siguiente */}
            <div className="w-[210px] shrink-0 flex flex-col justify-between gap-2">
              <div
                onClick={() => setFocusedPanel('p1')}
                className={`bg-[#161a20] border-2 p-2 flex flex-col items-center text-center cursor-pointer shadow-[4px_4px_0_#000] ${
                  focusedPanel === 'p1' ? 'border-[#f59e0b]' : 'border-[#e5e7eb]'
                }`}
              >
                <div className="text-[9px] font-black tracking-widest text-[#e5e7eb] border-b-2 border-[#2f3640] pb-1 w-full uppercase flex items-center justify-between">
                  <span>JUGADOR 1</span>
                  <span className="text-[8px] text-[#fbbf24]">J1</span>
                </div>
                <div className="w-14 h-14 my-1.5 border-2 border-[#2f3640] bg-[#090b0e] flex items-center justify-center p-1 overflow-hidden">
                  <img
                    src={currentProtagonist.spriteUrl}
                    alt={currentProtagonist.name}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (currentProtagonist.fallbackUrl && img.src !== currentProtagonist.fallbackUrl) {
                        img.src = currentProtagonist.fallbackUrl;
                      }
                    }}
                    className="max-h-full max-w-full object-contain [image-rendering:pixelated]"
                  />
                </div>
                <div className="flex items-center justify-between w-full">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFocusedPanel('p1');
                      cyclePlayerProtagonist(-1);
                    }}
                    className="text-xs text-[#9ca3af] hover:text-[#fbbf24] px-1.5 py-0.5 font-bold cursor-pointer active:translate-y-[2px]"
                  >
                    ◀
                  </button>
                  <div className="text-[10px] font-black tracking-wider uppercase truncate text-[#fbbf24]">
                    {currentProtagonist.name}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFocusedPanel('p1');
                      cyclePlayerProtagonist(1);
                    }}
                    className="text-xs text-[#9ca3af] hover:text-[#fbbf24] px-1.5 py-0.5 font-bold cursor-pointer active:translate-y-[2px]"
                  >
                    ▶
                  </button>
                </div>
              </div>

              {/* Selector Número de Bots */}
              <div className="bg-[#161a20] border-2 border-[#2f3640] px-2 py-1.5 flex flex-col items-center shadow-[3px_3px_0_#000]">
                <div className="text-[8px] tracking-widest text-[#9ca3af] uppercase mb-1 font-bold">
                  BOTS EN ARENA
                </div>
                <div className="flex items-center justify-between w-full gap-1">
                  {Array.from({ length: MAX_BOTS }, (_, i) => i + 1).map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => {
                        sounds.playPickup();
                        setNumBots(num);
                      }}
                      className={`flex-1 py-1 text-[10px] font-black border-2 transition-colors duration-100 cursor-pointer active:translate-y-[2px] tabular-nums ${
                        numBots === num
                          ? 'border-[#e5e7eb] bg-[#f59e0b] text-[#0d0f12]'
                          : 'border-[#2f3640] text-[#9ca3af] bg-[#090b0e] hover:border-[#e5e7eb]'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>

              {/* CTA Siguiente */}
              <button
                type="button"
                onClick={handleConfirm}
                disabled={!canStartMatch}
                className={`w-full py-2 px-2 border-2 text-[9px] font-black tracking-wider uppercase transition-colors duration-100 cursor-pointer active:translate-y-[2px] shadow-[4px_4px_0_#000] ${
                  canStartMatch
                    ? 'border-[#e5e7eb] bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0d0f12]'
                    : 'border-[#2f3640] text-[#6b7280] bg-[#161a20] opacity-60'
                }`}
              >
                {canStartMatch ? 'SIGUIENTE: MAPA ►' : 'BLOQUEADO'}
              </button>
            </div>

            {/* Columna Derecha: 5 Ranuras COM */}
            <div className="flex-1 min-w-0 grid grid-cols-5 gap-1.5 items-stretch">
              {Array.from({ length: MAX_BOTS }).map((_, slotIdx) => {
                const isActive = slotIdx < numBots;
                const slot = botSlots[slotIdx] || { faction: 'RANDOM', difficulty: 'normal', team: 'independent' };
                const isRandom = slot.faction === 'RANDOM';
                const arch = isRandom ? null : getBotArchetype(slot.faction as BotFaction);
                const isSlotFocused = focusedPanel === 'com' && focusedSlotIdx === slotIdx;

                if (!isActive) {
                  return (
                    <button
                      type="button"
                      key={slotIdx}
                      onClick={() => {
                        sounds.playPickup();
                        setNumBots(slotIdx + 1);
                      }}
                      className="border-2 border-dashed border-[#2f3640] bg-[#0d0f12] hover:border-[#9ca3af] flex flex-col items-center justify-center p-1.5 cursor-pointer transition-colors"
                    >
                      <span className="text-[8px] text-[#6b7280] font-black tracking-widest uppercase mb-1.5">
                        COM {slotIdx + 1}
                      </span>
                      <div className="w-12 h-12 border-2 border-[#2f3640] bg-[#090b0e] flex items-center justify-center">
                        <span className="text-xl font-black text-[#4b5563]">+</span>
                      </div>
                      <span className="text-[7px] text-[#6b7280] uppercase mt-2">ACTIVAR</span>
                    </button>
                  );
                }

                return (
                  <div
                    key={slotIdx}
                    onClick={() => {
                      setFocusedPanel('com');
                      setFocusedSlotIdx(slotIdx);
                    }}
                    className={`bg-[#161a20] border-2 p-1.5 flex flex-col items-center justify-between text-center cursor-pointer shadow-[3px_3px_0_#000] ${
                      isSlotFocused ? 'border-[#f59e0b]' : 'border-[#2f3640] hover:border-[#e5e7eb]'
                    }`}
                  >
                    <div className="text-[8px] font-black tracking-widest text-[#e5e7eb] border-b-2 border-[#2f3640] pb-0.5 w-full uppercase">
                      COM {slotIdx + 1}
                    </div>
                    <div className="w-12 h-12 my-1 border-2 border-[#2f3640] bg-[#090b0e] flex items-center justify-center p-1">
                      {isRandom ? (
                        <div className="text-lg font-black text-[#fbbf24]">?</div>
                      ) : arch?.spriteUrl ? (
                        <img
                          src={arch.spriteUrl}
                          alt={arch.name}
                          className="max-h-full max-w-full object-contain [image-rendering:pixelated]"
                        />
                      ) : (
                        <div className="text-base font-black text-[#6b7280]">?</div>
                      )}
                    </div>
                    <div className="w-full flex items-center justify-between">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFocusedSlotIdx(slotIdx);
                          cycleSlotFaction(slotIdx, -1);
                        }}
                        className="text-[#9ca3af] hover:text-[#fbbf24] font-black text-[10px] px-1 cursor-pointer active:translate-y-[2px]"
                      >
                        ◀
                      </button>
                      <div className="text-[8px] font-black text-[#fbbf24] uppercase truncate">
                        {isRandom ? 'ALEAT.' : arch?.name || slot.faction}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFocusedSlotIdx(slotIdx);
                          cycleSlotFaction(slotIdx, 1);
                        }}
                        className="text-[#9ca3af] hover:text-[#fbbf24] font-black text-[10px] px-1 cursor-pointer active:translate-y-[2px]"
                      >
                        ▶
                      </button>
                    </div>
                    <div className="w-full flex items-center justify-between border-t-2 border-[#2f3640] pt-1 mt-0.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFocusedSlotIdx(slotIdx);
                          cycleSlotDifficulty(slotIdx, -1);
                        }}
                        className="text-[#9ca3af] hover:text-[#e5e7eb] font-black text-[9px] px-0.5 cursor-pointer"
                      >
                        ◄
                      </button>
                      <span className="text-[7px] font-bold text-[#d1d5db] uppercase">
                        {DIFFICULTY_LABEL[slot.difficulty]}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFocusedSlotIdx(slotIdx);
                          cycleSlotDifficulty(slotIdx, 1);
                        }}
                        className="text-[#9ca3af] hover:text-[#e5e7eb] font-black text-[9px] px-0.5 cursor-pointer"
                      >
                        ►
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </main>
      ) : (
        <main className="w-full max-w-5xl flex-1 flex flex-col justify-center items-center py-2 px-3 min-h-0 overflow-y-auto z-10 gap-3">
          {/* Tarjetas Jugador 1 (+ Jugador 2 en local/coop) */}
          <div className="flex items-center justify-center gap-4 sm:gap-6">
            {/* Tarjeta JUGADOR 1 */}
            <div
              onClick={() => setFocusedPanel('p1')}
              className={`w-48 sm:w-56 bg-[#161a20] border-2 p-3 flex flex-col items-center justify-between text-center transition-colors duration-100 cursor-pointer shadow-[4px_4px_0_#000] ${
                focusedPanel === 'p1' ? 'border-[#f59e0b]' : 'border-[#e5e7eb]'
              }`}
            >
              <div className="text-[10px] font-black tracking-widest text-[#e5e7eb] border-b-2 border-[#2f3640] pb-1.5 w-full uppercase flex items-center justify-between">
                <span>JUGADOR 1</span>
                <span className="text-[9px] text-[#fbbf24]">J1</span>
              </div>

              <div className="relative w-20 h-20 sm:w-24 sm:h-24 my-2 border-2 border-[#2f3640] bg-[#090b0e] flex items-center justify-center p-1.5 overflow-hidden">
                <img
                  src={currentProtagonist.spriteUrl}
                  alt={currentProtagonist.name}
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.dataset.failedOnce) {
                      img.dataset.failedOnce = '1';
                      if (currentProtagonist.id === 'gymrat') {
                        img.src = '/assets/sprites/player/gymrat.png';
                        return;
                      }
                    }
                    if (currentProtagonist.fallbackUrl && img.src !== currentProtagonist.fallbackUrl) {
                      img.src = currentProtagonist.fallbackUrl;
                    }
                  }}
                  className={`max-h-full max-w-full object-contain [image-rendering:pixelated] ${
                    currentProtagonist.isPlayable ? '' : 'grayscale opacity-50'
                  }`}
                />
                {!currentProtagonist.isPlayable && (
                  <div className="absolute inset-0 bg-[#0d0f12]/80 flex items-center justify-center">
                    <span className="text-[8px] font-black text-white bg-[#dc2626] px-1.5 py-0.5 border border-[#e5e7eb]">
                      BLOQUEADO
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between w-full">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFocusedPanel('p1');
                    cyclePlayerProtagonist(-1);
                  }}
                  className="text-xs text-[#9ca3af] hover:text-[#fbbf24] px-1.5 py-0.5 font-bold cursor-pointer active:translate-y-[2px]"
                  title="Personaje anterior"
                >
                  ◀
                </button>
                <div className="text-[11px] font-black tracking-wider uppercase truncate text-[#fbbf24]">
                  {currentProtagonist.name}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFocusedPanel('p1');
                    cyclePlayerProtagonist(1);
                  }}
                  className="text-xs text-[#9ca3af] hover:text-[#fbbf24] px-1.5 py-0.5 font-bold cursor-pointer active:translate-y-[2px]"
                  title="Siguiente personaje"
                >
                  ▶
                </button>
              </div>
            </div>

            {isTwoPlayers && (
              <div
                onClick={() => setFocusedPanel('com')}
                className={`w-48 sm:w-56 bg-[#161a20] border-2 p-3 flex flex-col items-center justify-between text-center transition-colors duration-100 cursor-pointer shadow-[4px_4px_0_#000] ${
                  focusedPanel === 'com' ? 'border-[#f59e0b]' : 'border-[#e5e7eb]'
                }`}
              >
                <div className="text-[10px] font-black tracking-widest text-[#e5e7eb] border-b-2 border-[#2f3640] pb-1.5 w-full uppercase flex items-center justify-between">
                  <span>{isCoop ? 'JUGADOR 2 (ALIADO)' : 'JUGADOR 2'}</span>
                  <span className="text-[9px] text-[#fbbf24]">{isCoop ? 'COOP' : 'J2'}</span>
                </div>

                <div className="relative w-20 h-20 sm:w-24 sm:h-24 my-2 border-2 border-[#2f3640] bg-[#090b0e] flex items-center justify-center p-1.5 overflow-hidden">
                  <img
                    src={currentP2Protagonist.spriteUrl}
                    alt={currentP2Protagonist.name}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.failedOnce) {
                        img.dataset.failedOnce = '1';
                        if (currentP2Protagonist.id === 'gymrat') {
                          img.src = '/assets/sprites/player/gymrat.png';
                          return;
                        }
                      }
                      if (currentP2Protagonist.fallbackUrl && img.src !== currentP2Protagonist.fallbackUrl) {
                        img.src = currentP2Protagonist.fallbackUrl;
                      }
                    }}
                    className={`max-h-full max-w-full object-contain [image-rendering:pixelated] ${
                      currentP2Protagonist.isPlayable ? '' : 'grayscale opacity-50'
                    }`}
                  />
                </div>

                <div className="flex items-center justify-between w-full">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFocusedPanel('com');
                      cycleP2Protagonist(-1);
                    }}
                    className="text-xs text-[#9ca3af] hover:text-[#fbbf24] px-1.5 py-0.5 font-bold cursor-pointer active:translate-y-[2px]"
                    title="Personaje anterior J2"
                  >
                    ◀
                  </button>
                  <div className="text-[11px] font-black tracking-wider uppercase truncate text-[#fbbf24]">
                    {currentP2Protagonist.name}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFocusedPanel('com');
                      cycleP2Protagonist(1);
                    }}
                    className="text-xs text-[#9ca3af] hover:text-[#fbbf24] px-1.5 py-0.5 font-bold cursor-pointer active:translate-y-[2px]"
                    title="Siguiente personaje J2"
                  >
                    ▶
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Ranuras de Bots (1 VS BOT) */}
          {!isTwoPlayers && (
            <div className="w-full flex flex-wrap items-center justify-center gap-2.5">
              {Array.from({ length: MAX_BOTS }).map((_, slotIdx) => {
                const isActive = slotIdx < numBots;
                const slot = botSlots[slotIdx] || { faction: 'RANDOM', difficulty: 'normal', team: 'independent' };
                const isRandom = slot.faction === 'RANDOM';
                const arch = isRandom ? null : getBotArchetype(slot.faction as BotFaction);
                const isSlotFocused = focusedPanel === 'com' && focusedSlotIdx === slotIdx;

                if (!isActive) {
                  return (
                    <button
                      type="button"
                      key={slotIdx}
                      onClick={() => {
                        sounds.playPickup();
                        setNumBots(slotIdx + 1);
                      }}
                      className="w-36 sm:w-40 h-44 border-2 border-dashed border-[#2f3640] bg-[#0d0f12] hover:border-[#9ca3af] flex flex-col items-center justify-center text-center cursor-pointer transition-colors"
                    >
                      <span className="text-[9px] text-[#6b7280] font-black tracking-widest uppercase mb-2">
                        COM {slotIdx + 1}
                      </span>
                      <div className="w-14 h-14 border-2 border-[#2f3640] bg-[#090b0e] flex items-center justify-center">
                        <span className="text-2xl font-black text-[#4b5563]">+</span>
                      </div>
                      <span className="text-[8px] text-[#6b7280] tracking-widest uppercase mt-2">
                        VACÍO
                      </span>
                    </button>
                  );
                }

                return (
                  <div
                    key={slotIdx}
                    onClick={() => {
                      setFocusedPanel('com');
                      setFocusedSlotIdx(slotIdx);
                    }}
                    className={`w-36 sm:w-40 bg-[#161a20] border-2 p-2.5 flex flex-col items-center justify-between text-center transition-colors duration-100 cursor-pointer shadow-[4px_4px_0_#000] ${
                      isSlotFocused ? 'border-[#f59e0b]' : 'border-[#2f3640] hover:border-[#e5e7eb]'
                    }`}
                  >
                    <div className="text-[9px] font-black tracking-widest text-[#e5e7eb] border-b-2 border-[#2f3640] pb-1 w-full uppercase">
                      COM {slotIdx + 1}
                    </div>

                    <div className="w-16 h-16 my-1.5 border-2 border-[#2f3640] bg-[#090b0e] flex items-center justify-center p-1">
                      {isRandom ? (
                        <div className="text-2xl font-black text-[#fbbf24]">?</div>
                      ) : arch?.spriteUrl ? (
                        <img
                          src={arch.spriteUrl}
                          alt={arch.name}
                          className="max-h-full max-w-full object-contain [image-rendering:pixelated]"
                        />
                      ) : (
                        <div className="text-xl font-black text-[#6b7280]">?</div>
                      )}
                    </div>

                    <div className="w-full flex items-center justify-between">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFocusedPanel('com');
                          setFocusedSlotIdx(slotIdx);
                          cycleSlotFaction(slotIdx, -1);
                        }}
                        className="text-[#9ca3af] hover:text-[#fbbf24] font-black text-xs px-1 cursor-pointer active:translate-y-[2px]"
                        title="Anterior facción"
                      >
                        ◀
                      </button>
                      <div className="text-[10px] font-black tracking-wider text-[#fbbf24] uppercase truncate px-0.5">
                        {isRandom ? 'ALEATORIO' : arch?.name || slot.faction}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFocusedPanel('com');
                          setFocusedSlotIdx(slotIdx);
                          cycleSlotFaction(slotIdx, 1);
                        }}
                        className="text-[#9ca3af] hover:text-[#fbbf24] font-black text-xs px-1 cursor-pointer active:translate-y-[2px]"
                        title="Siguiente facción"
                      >
                        ▶
                      </button>
                    </div>

                    <div className="w-full flex items-center justify-between mt-1.5 border-t-2 border-[#2f3640] pt-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFocusedPanel('com');
                          setFocusedSlotIdx(slotIdx);
                          cycleSlotDifficulty(slotIdx, -1);
                        }}
                        className="text-[#9ca3af] hover:text-[#e5e7eb] font-black text-[10px] px-1 cursor-pointer"
                        title="Dificultad anterior"
                      >
                        ◄
                      </button>
                      <span className="text-[9px] font-bold tracking-wider text-[#d1d5db] uppercase">
                        {DIFFICULTY_LABEL[slot.difficulty]}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFocusedPanel('com');
                          setFocusedSlotIdx(slotIdx);
                          cycleSlotDifficulty(slotIdx, 1);
                        }}
                        className="text-[#9ca3af] hover:text-[#e5e7eb] font-black text-[10px] px-1 cursor-pointer"
                        title="Siguiente dificultad"
                      >
                        ►
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Selector de Cantidad de Bots (1–5) */}
          {!isTwoPlayers && (
            <div
              onClick={() => setFocusedPanel('bots')}
              className={`w-full max-w-sm bg-[#161a20] border-2 px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer shadow-[3px_3px_0_#000] ${
                focusedPanel === 'bots' ? 'border-[#f59e0b]' : 'border-[#2f3640] hover:border-[#e5e7eb]'
              }`}
            >
              <span className="text-[9px] tracking-widest text-[#e5e7eb] uppercase font-bold whitespace-nowrap">
                BOTS EN ARENA
              </span>

              <div className="flex items-center gap-1.5">
                {Array.from({ length: MAX_BOTS }, (_, i) => i + 1).map((num) => {
                  const isSelected = numBots === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        sounds.playPickup();
                        setNumBots(num);
                        setFocusedPanel('bots');
                      }}
                      className={`w-8 h-8 text-[11px] font-black border-2 transition-colors duration-100 cursor-pointer active:translate-y-[2px] tabular-nums ${
                        isSelected
                          ? 'border-[#e5e7eb] bg-[#f59e0b] text-[#0d0f12]'
                          : 'border-[#2f3640] bg-[#090b0e] text-[#9ca3af] hover:border-[#e5e7eb] hover:text-white'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* CTA Principal */}
          <button
            type="button"
            onClick={handleConfirm}
            onMouseEnter={() => setFocusedPanel('accept')}
            disabled={!canStartMatch}
            className={`px-7 py-2.5 border-2 text-[11px] sm:text-xs font-black tracking-[0.18em] transition-colors duration-100 uppercase shadow-[4px_4px_0_#000] active:translate-y-[2px] ${
              !canStartMatch
                ? 'border-[#2f3640] text-[#6b7280] bg-[#161a20] cursor-not-allowed opacity-60'
                : 'border-[#e5e7eb] bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0d0f12] cursor-pointer'
            }`}
          >
            {!canStartMatch ? 'SELECCIONA UN LUCHADOR' : 'SIGUIENTE: ELEGIR ESCENARIO ►'}
          </button>
        </main>
      )}

      {/* Pie discreto solo en escritorio */}
      {!isMobile && (
        <footer className="w-full text-center py-2 border-t-2 border-[#2f3640] bg-[#0d0f12] text-[8px] text-[#9ca3af] tracking-wider uppercase shrink-0">
          <strong className="text-[#fbbf24]">FLECHAS</strong> NAVEGAR ·{' '}
          <strong className="text-[#fbbf24]">ESPACIO</strong> ACEPTAR ·{' '}
          <strong className="text-[#fbbf24]">ESC</strong> VOLVER
        </footer>
      )}

      {/* Pop-up de Configuración de Combate */}
      <MatchSetupModal
        isOpen={showMatchSetup}
        onClose={() => setShowMatchSetup(false)}
        onStartFight={handleExecuteFight}
      />
    </div>
  );
};

export default MainMenu;
