// ==============================================================================
// CampaignSelectScreen.tsx — Selector de Mundos de Modo Extremo (7 Mundos · Duelos 1v1 + Jefes)
// Estética industrial Superfighters Deluxe (#0d0f12 / #161a20), bordes pixel 2px,
// sombras duras negras, acento ámbar (#f59e0b) y rojo peligro/BOSS (#dc2626).
// 100% adaptable a PC y móvil horizontal (h-dvh sin desbordes).
// ==============================================================================

import React, { useEffect, useState, useCallback } from 'react';
import { Lock, Check, Skull, Trophy, RotateCcw, Volume2, VolumeX, Play } from 'lucide-react';
import {
  CAMPAIGN_WORLDS,
  CampaignProgress,
  isCampaignCompleted,
  isWorldCompleted,
  isWorldUnlocked,
  loadCampaignProgress,
  resetCampaignProgress,
} from '../game/CampaignData';
import { BotFaction, getBotArchetype } from '../game/BotData';
import { getWorldConfig } from '../game/WorldData';
import { getWeapon } from '../game/WeaponData';
import { sounds } from '../game/SoundEffects';
import { useMobileDevice } from '../hooks/useMobileDevice';

import { CAMPAIGN_COOP_BOSS_HP_MULT } from '../game/CampaignData';

interface CampaignSelectScreenProps {
  gameMode?: 'campaign' | 'campaignCoop';
  playerFaction: BotFaction;
  onChangePlayerFaction: (faction: BotFaction) => void;
  p2Faction?: BotFaction;
  onChangeP2Faction?: (faction: BotFaction) => void;
  initialWorldIndex?: number;
  onStartWorld: (worldIndex: number) => void;
  onBack: () => void;
}

const PLAYABLE_PROTAGONISTS: {
  faction: BotFaction;
  label: string;
  tag: string;
  sprite: string;
}[] = [
  {
    faction: BotFaction.Ninja,
    label: 'NINJA',
    tag: 'ÁGIL',
    sprite: '/assets/sprites/player/ninja.png',
  },
  {
    faction: BotFaction.Gymrat,
    label: 'GYMRAT',
    tag: 'FUERZA',
    sprite: '/assets/sprites/player/gymrat.png',
  },
  {
    faction: BotFaction.Santa,
    label: 'SANTACLO',
    tag: 'TANQUE',
    sprite: '/assets/sprites/player/santaclo.png',
  },
];

const DIFFICULTY_LABELS: Record<string, string> = {
  easy: 'FÁCIL',
  normal: 'NORMAL',
  hard: 'DIFÍCIL',
  expert: 'EXPERTO',
};

export const CampaignSelectScreen: React.FC<CampaignSelectScreenProps> = ({
  gameMode = 'campaign',
  playerFaction,
  onChangePlayerFaction,
  p2Faction = BotFaction.Gymrat,
  onChangeP2Faction,
  initialWorldIndex,
  onStartWorld,
  onBack,
}) => {
  const isCoopCampaign = gameMode === 'campaignCoop';
  const { isMobile } = useMobileDevice();
  const [progress, setProgress] = useState<CampaignProgress>(() => loadCampaignProgress());
  const [selectedIndex, setSelectedIndex] = useState<number>(() => {
    const prog = loadCampaignProgress();
    if (
      typeof initialWorldIndex === 'number' &&
      initialWorldIndex >= 0 &&
      initialWorldIndex < CAMPAIGN_WORLDS.length
    ) {
      return initialWorldIndex;
    }
    return prog.unlockedWorldIndex;
  });
  const [muted, setMuted] = useState<boolean>(sounds.getMuted());
  const [confirmReset, setConfirmReset] = useState<boolean>(false);

  const selectedWorld = CAMPAIGN_WORLDS[selectedIndex] ?? CAMPAIGN_WORLDS[0];
  const worldCfg = getWorldConfig(selectedWorld.worldId);
  const bossArch = getBotArchetype(selectedWorld.boss.faction);
  const bossWeaponName = selectedWorld.boss.weapon
    ? getWeapon(selectedWorld.boss.weapon)?.name ?? 'ARMA'
    : 'PUÑOS';
  const unlocked = isWorldUnlocked(progress, selectedWorld.index);
  const completed = isWorldCompleted(progress, selectedWorld.worldId);
  const allCleared = isCampaignCompleted(progress);
  const completedCount = progress.completedWorldIds.length;

  const toggleSound = useCallback(() => {
    const next = !muted;
    sounds.setMuted(next);
    setMuted(next);
    sounds.playPickup();
  }, [muted]);

  const handleLaunch = useCallback(() => {
    if (!isWorldUnlocked(progress, selectedIndex)) return;
    sounds.playRoundGong(true);
    onStartWorld(selectedIndex);
  }, [progress, selectedIndex, onStartWorld]);

  const handleResetConfirm = useCallback(() => {
    sounds.playPickup();
    const fresh = resetCampaignProgress();
    setProgress(fresh);
    setSelectedIndex(0);
    setConfirmReset(false);
  }, []);

  // Navegación por teclado (PC)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (confirmReset) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setConfirmReset(false);
        }
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        sounds.playPickup();
        onBack();
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        sounds.playPickup();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : CAMPAIGN_WORLDS.length - 1));
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        sounds.playPickup();
        setSelectedIndex((prev) => (prev < CAMPAIGN_WORLDS.length - 1 ? prev + 1 : 0));
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleLaunch();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmReset, handleLaunch, onBack]);

  // Recargar progreso si cambia en localStorage al volver de una partida
  useEffect(() => {
    setProgress(loadCampaignProgress());
  }, []);

  return (
    <div className="relative w-full h-dvh max-h-dvh flex flex-col justify-between font-pixel select-none overflow-hidden bg-[#0d0f12] text-[#e5e7eb] sf-grid-bg">
      {/* Header superior industrial */}
      <header
        className={`relative z-20 w-full flex items-center justify-between gap-2 border-b-2 border-[#2f3640] bg-[#0d0f12] shrink-0 ${
          isMobile ? 'px-2.5 py-1.5' : 'px-5 py-2.5'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              sounds.playPickup();
              onBack();
            }}
            className={`bg-[#161a20] border-2 border-[#e5e7eb] hover:bg-[#e5e7eb] hover:text-[#0d0f12] active:translate-y-[2px] shadow-[3px_3px_0_#000] transition-colors cursor-pointer whitespace-nowrap ${
              isMobile ? 'px-2 py-1 text-[8px]' : 'px-3 py-1.5 text-[9px]'
            }`}
          >
            ◄ VOLVER
          </button>

          <div
            className={`flex items-center font-black tracking-[0.2em] text-[#e5e7eb] drop-shadow-[3px_3px_0_#000] ${
              isMobile ? 'text-xs' : 'text-base'
            }`}
          >
            <span>super</span>
            <span className="text-[#dc2626] drop-shadow-[3px_3px_0_#000]">N</span>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`border-2 border-[#dc2626] bg-[#1a0f12] text-[#fbbf24] font-black tracking-wider uppercase whitespace-nowrap ${
                isMobile ? 'px-1.5 py-0.5 text-[7px]' : 'px-2.5 py-1 text-[8px]'
              }`}
            >
              {isCoopCampaign ? 'MODO EXTREMO (CO-OP)' : 'MODO EXTREMO'}
            </span>
            {!isMobile && (
              <span className="hidden lg:inline-block text-[7px] text-[#9ca3af] tracking-widest uppercase whitespace-nowrap">
                {isCoopCampaign
                  ? 'CAMPAÑA COOPERATIVA · 2 JUGADORES (LOCAL)'
                  : '7 MUNDOS · DUELOS 1v1 + JEFES'}
              </span>
            )}
          </div>
        </div>

        {/* Progreso global + controles */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            className={`hidden sm:flex items-center gap-2 border-2 border-[#2f3640] bg-[#161a20] ${
              isMobile ? 'px-2 py-1 text-[7px]' : 'px-3 py-1.5 text-[8px]'
            }`}
          >
            <Trophy className="w-3 h-3 text-[#fbbf24] shrink-0" />
            <span className="text-[#fbbf24] tabular-nums">
              {completedCount}/{CAMPAIGN_WORLDS.length}
            </span>
            <span className="text-[#6b7280]">|</span>
            <span className="text-[#9ca3af] tabular-nums">
              PTS {progress.bestScore}
            </span>
          </div>

          {completedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                sounds.playPickup();
                setConfirmReset(true);
              }}
              className="p-1.5 bg-[#161a20] border-2 border-[#2f3640] hover:border-[#dc2626] text-[#9ca3af] hover:text-[#dc2626] active:translate-y-[2px] shadow-[3px_3px_0_#000] transition-colors cursor-pointer"
              title="Reiniciar progreso de Modo Extremo"
              aria-label="Reiniciar progreso de Modo Extremo"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={toggleSound}
            className="p-1.5 bg-[#161a20] border-2 border-[#2f3640] hover:border-[#e5e7eb] active:translate-y-[2px] shadow-[3px_3px_0_#000] transition-colors cursor-pointer"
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

      {/* Franja compacta: Selector de Protagonista + Barra de Progreso */}
      <section
        className={`relative z-20 w-full border-b-2 border-[#2f3640] bg-[#12151a] flex items-center justify-between gap-2 shrink-0 ${
          isMobile ? 'px-2.5 py-1' : 'px-5 py-2'
        }`}
      >
        {isCoopCampaign ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            {/* Selector J1 */}
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="flex flex-col leading-tight shrink-0">
                <span className={`text-[#fbbf24] font-black uppercase ${isMobile ? 'text-[7px]' : 'text-[8px]'}`}>
                  J1:
                </span>
                {!isMobile && (
                  <span className="text-[6px] text-[#6b7280] uppercase whitespace-nowrap">
                    WASD · F/G/H
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                {PLAYABLE_PROTAGONISTS.map((hero) => {
                  const active = playerFaction === hero.faction;
                  return (
                    <button
                      key={`p1-${hero.faction}`}
                      type="button"
                      onClick={() => {
                        sounds.playPickup();
                        onChangePlayerFaction(hero.faction);
                      }}
                      className={`flex items-center gap-1 border-2 transition-colors cursor-pointer active:translate-y-[1px] ${
                        isMobile ? 'px-1.5 py-0.5' : 'px-2 py-1'
                      } ${
                        active
                          ? 'bg-[#161a20] border-[#f59e0b] text-[#fbbf24] shadow-[2px_2px_0_#000]'
                          : 'bg-[#0d0f12] border-[#2f3640] text-[#9ca3af] hover:border-[#e5e7eb] hover:text-[#e5e7eb]'
                      }`}
                    >
                      <img
                        src={hero.sprite}
                        alt={`J1 ${hero.label}`}
                        className={isMobile ? 'w-3.5 h-3.5 object-contain' : 'w-4 h-4 object-contain'}
                        style={{ imageRendering: 'pixelated' }}
                      />
                      <span className={isMobile ? 'text-[6px]' : 'text-[7px]'}>{hero.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <span className="hidden sm:inline-block text-[#2f3640] text-[10px] select-none">|</span>

            {/* Selector J2 */}
            <div className="flex items-center gap-1.5 min-w-0">
              <div className="flex flex-col leading-tight shrink-0">
                <span className={`text-[#38bdf8] font-black uppercase ${isMobile ? 'text-[7px]' : 'text-[8px]'}`}>
                  J2:
                </span>
                {!isMobile && (
                  <span className="text-[6px] text-[#6b7280] uppercase whitespace-nowrap">
                    FLECHAS · N/M/,
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                {PLAYABLE_PROTAGONISTS.map((hero) => {
                  const active = p2Faction === hero.faction;
                  return (
                    <button
                      key={`p2-${hero.faction}`}
                      type="button"
                      onClick={() => {
                        sounds.playPickup();
                        onChangeP2Faction?.(hero.faction);
                      }}
                      className={`flex items-center gap-1 border-2 transition-colors cursor-pointer active:translate-y-[1px] ${
                        isMobile ? 'px-1.5 py-0.5' : 'px-2 py-1'
                      } ${
                        active
                          ? 'bg-[#161a20] border-[#38bdf8] text-[#7dd3fc] shadow-[2px_2px_0_#000]'
                          : 'bg-[#0d0f12] border-[#2f3640] text-[#9ca3af] hover:border-[#e5e7eb] hover:text-[#e5e7eb]'
                      }`}
                    >
                      <img
                        src={hero.sprite}
                        alt={`J2 ${hero.label}`}
                        className={isMobile ? 'w-3.5 h-3.5 object-contain' : 'w-4 h-4 object-contain'}
                        style={{ imageRendering: 'pixelated' }}
                      />
                      <span className={isMobile ? 'text-[6px]' : 'text-[7px]'}>{hero.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span
              className={`text-[#9ca3af] uppercase tracking-wider shrink-0 ${
                isMobile ? 'text-[7px]' : 'text-[8px]'
              }`}
            >
              LUCHADOR:
            </span>
            <div className="flex items-center gap-1.5">
              {PLAYABLE_PROTAGONISTS.map((hero) => {
                const active = playerFaction === hero.faction;
                return (
                  <button
                    key={hero.faction}
                    type="button"
                    onClick={() => {
                      sounds.playPickup();
                      onChangePlayerFaction(hero.faction);
                    }}
                    className={`flex items-center gap-1.5 border-2 transition-colors cursor-pointer active:translate-y-[1px] ${
                      isMobile ? 'px-2 py-0.5' : 'px-2.5 py-1'
                    } ${
                      active
                        ? 'bg-[#161a20] border-[#f59e0b] text-[#fbbf24] shadow-[2px_2px_0_#000]'
                        : 'bg-[#0d0f12] border-[#2f3640] text-[#9ca3af] hover:border-[#e5e7eb] hover:text-[#e5e7eb]'
                    }`}
                  >
                    <img
                      src={hero.sprite}
                      alt={hero.label}
                      className={isMobile ? 'w-4 h-4 object-contain' : 'w-5 h-5 object-contain'}
                      style={{ imageRendering: 'pixelated' }}
                    />
                    <span className={isMobile ? 'text-[7px]' : 'text-[8px]'}>{hero.label}</span>
                    {!isMobile && (
                      <span className="text-[7px] text-[#6b7280]">{hero.tag}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Barra compacta de avance */}
        <div className="flex items-center gap-2 shrink-0">
          {allCleared && (
            <span className="px-1.5 py-0.5 bg-[#fbbf24] text-[#0d0f12] text-[7px] font-black border border-[#000]">
              ★ CAMPEÓN
            </span>
          )}
          <div className="flex items-center gap-1" aria-label="Progreso de mundos">
            {CAMPAIGN_WORLDS.map((w) => {
              const wDone = isWorldCompleted(progress, w.worldId);
              const wOpen = isWorldUnlocked(progress, w.index);
              return (
                <span
                  key={w.worldId}
                  className={`inline-block border border-[#000] ${
                    isMobile ? 'w-2.5 h-2.5' : 'w-3.5 h-2.5'
                  } ${
                    wDone
                      ? 'bg-[#22c55e]'
                      : wOpen
                      ? 'bg-[#f59e0b]'
                      : 'bg-[#262b34]'
                  }`}
                />
              );
            })}
          </div>
          <span className={`text-[#9ca3af] tabular-nums ${isMobile ? 'text-[7px]' : 'text-[8px]'}`}>
            RACHA {progress.bestStreak}
          </span>
        </div>
      </section>

      {/* Cuerpo principal: 2 columnas limpias (Lista de 7 Mundos + Ficha Táctica del Mundo/Jefe) */}
      <main
        className={`relative z-20 flex-1 min-h-0 flex ${
          isMobile ? 'flex-row gap-2.5 p-2' : 'flex-col md:flex-row gap-4 p-4 sm:p-5'
        } max-w-6xl w-full mx-auto overflow-hidden`}
      >
        {/* Columna izquierda: 7 Mundos en secuencia */}
        <div
          className={`flex flex-col gap-1.5 overflow-y-auto pr-1 ${
            isMobile ? 'w-[54%]' : 'w-full md:w-[54%]'
          }`}
        >
          {CAMPAIGN_WORLDS.map((world) => {
            const wUnlocked = isWorldUnlocked(progress, world.index);
            const wCompleted = isWorldCompleted(progress, world.worldId);
            const isSelected = selectedIndex === world.index;
            const stars = '★'.repeat(world.intensity);

            return (
              <button
                key={world.worldId}
                type="button"
                onClick={() => {
                  sounds.playPickup();
                  setSelectedIndex(world.index);
                }}
                onDoubleClick={() => {
                  if (wUnlocked) {
                    sounds.playRoundGong(true);
                    onStartWorld(world.index);
                  }
                }}
                className={`w-full flex items-center justify-between gap-2 border-2 text-left transition-colors cursor-pointer ${
                  isMobile ? 'px-2.5 py-1.5' : 'px-3.5 py-2.5'
                } ${
                  isSelected
                    ? wUnlocked
                      ? 'bg-[#1a1f28] border-[#f59e0b] text-[#fbbf24] shadow-[4px_4px_0_#000]'
                      : 'bg-[#161a20] border-[#6b7280] text-[#9ca3af] shadow-[3px_3px_0_#000]'
                    : wUnlocked
                    ? 'bg-[#12161c] border-[#2f3640] text-[#e5e7eb] hover:border-[#9ca3af] shadow-[2px_2px_0_#000]'
                    : 'bg-[#0b0d10] border-[#1f242c] text-[#525866] hover:border-[#374151]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {/* Número de mundo */}
                  <div
                    className={`shrink-0 flex items-center justify-center border-2 font-black tabular-nums ${
                      isMobile ? 'w-6 h-6 text-[8px]' : 'w-8 h-8 text-[10px]'
                    } ${
                      wCompleted
                        ? 'bg-[#14532d] border-[#22c55e] text-[#86efac]'
                        : wUnlocked
                        ? world.worldNumber === 7
                          ? 'bg-[#450a0a] border-[#dc2626] text-[#fca5a5]'
                          : 'bg-[#1c1917] border-[#f59e0b] text-[#fbbf24]'
                        : 'bg-[#111318] border-[#2f3640] text-[#4b5563]'
                    }`}
                  >
                    {wUnlocked ? `0${world.worldNumber}` : <Lock className="w-3 h-3" />}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`font-black uppercase truncate ${
                          isMobile ? 'text-[8px]' : 'text-[10px]'
                        }`}
                      >
                        {world.name}
                      </span>
                      {world.worldNumber === 7 && (
                        <span className="px-1 py-0.5 bg-[#dc2626] text-white text-[6px] font-black shrink-0">
                          FINAL
                        </span>
                      )}
                    </div>
                    <div
                      className={`flex items-center gap-2 mt-0.5 ${
                        isMobile ? 'text-[6px]' : 'text-[7px]'
                      }`}
                    >
                      <span className={wUnlocked ? 'text-[#fbbf24]' : 'text-[#4b5563]'}>
                        {stars}
                      </span>
                      <span className="text-[#9ca3af] truncate">
                        {world.stageEnemies.length}{' '}
                        {world.stageEnemies.length === 1
                          ? isCoopCampaign
                            ? 'DUELO 2v1'
                            : 'DUELO 1v1'
                          : isCoopCampaign
                          ? 'DUELOS 2v1'
                          : 'DUELOS 1v1'}{' '}
                        + JEFE
                      </span>
                    </div>
                  </div>
                </div>

                {/* Estado derecha */}
                <div className="flex flex-col items-end shrink-0 gap-0.5">
                  {wCompleted ? (
                    <span
                      className={`flex items-center gap-1 px-1.5 py-0.5 bg-[#14532d] border border-[#22c55e] text-[#86efac] ${
                        isMobile ? 'text-[6px]' : 'text-[7px]'
                      }`}
                    >
                      <Check className="w-2.5 h-2.5" />
                      LISTO
                    </span>
                  ) : wUnlocked ? (
                    <span
                      className={`px-1.5 py-0.5 bg-[#1c1917] border border-[#f59e0b] text-[#fbbf24] ${
                        isMobile ? 'text-[6px]' : 'text-[7px]'
                      }`}
                    >
                      ABIERTO
                    </span>
                  ) : (
                    <span
                      className={`px-1.5 py-0.5 bg-[#111318] border border-[#2f3640] text-[#6b7280] ${
                        isMobile ? 'text-[6px]' : 'text-[7px]'
                      }`}
                    >
                      BLOQ.
                    </span>
                  )}
                  {!isMobile && (
                    <span className="text-[6px] text-[#dc2626] uppercase tracking-wider truncate max-w-[130px]">
                      {world.boss.name}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Columna derecha: Dossier Táctico del Mundo Seleccionado */}
        <div
          className={`flex flex-col justify-between border-2 border-[#2f3640] bg-[#161a20] shadow-[4px_4px_0_#000] overflow-y-auto ${
            isMobile ? 'w-[46%] p-2.5 gap-2' : 'w-full md:w-[46%] p-4 gap-3'
          }`}
        >
          <div className="flex flex-col gap-2">
            {/* Banner del escenario */}
            <div
              className={`border-2 border-[#2f3640] relative overflow-hidden ${
                isMobile ? 'p-2' : 'p-3'
              }`}
              style={{
                background: `linear-gradient(135deg, ${worldCfg.sky[0]} 0%, ${worldCfg.sky[1]} 100%)`,
              }}
            >
              <div className="relative z-10 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[7px] text-[#fbbf24] uppercase tracking-widest drop-shadow-[1px_1px_0_#000]">
                    MUNDO {selectedWorld.worldNumber} / {CAMPAIGN_WORLDS.length}
                  </div>
                  <h2
                    className={`font-black text-white uppercase tracking-wider drop-shadow-[2px_2px_0_#000] truncate ${
                      isMobile ? 'text-[10px]' : 'text-sm'
                    }`}
                  >
                    {selectedWorld.name}
                  </h2>
                  <p className="text-[7px] text-[#e5e7eb] drop-shadow-[1px_1px_0_#000] mt-0.5 truncate">
                    {selectedWorld.subtitle}
                  </p>
                </div>
                <span className="px-1.5 py-0.5 bg-[#0d0f12] border border-[#f59e0b] text-[#fbbf24] text-[7px] shrink-0">
                  {'★'.repeat(selectedWorld.intensity)}
                </span>
              </div>
            </div>

            {/* Escalera de duelos 1v1 secuenciales */}
            <div className="border-2 border-[#2f3640] bg-[#0d0f12] p-2">
              <div className="flex items-center justify-between text-[7px] text-[#9ca3af] uppercase mb-1.5">
                <span>
                  {isCoopCampaign
                    ? `ESCALERA CO-OP (${selectedWorld.stageEnemies.length} + JEFE)`
                    : `ESCALERA 1v1 (${selectedWorld.stageEnemies.length} + JEFE)`}
                </span>
                <span className="text-[#fbbf24]">
                  {isCoopCampaign ? '2 JUGADORES VS RIVAL' : '1 VS 1 SECUENCIAL'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {selectedWorld.stageEnemies.map((enemy, i) => {
                  const arch = getBotArchetype(enemy.faction);
                  return (
                    <React.Fragment key={`${enemy.faction}-${i}`}>
                      <span className="px-1.5 py-0.5 bg-[#161a20] border border-[#2f3640] text-[#e5e7eb] text-[7px] uppercase">
                        <span className="text-[#fbbf24] mr-1">{i + 1}.</span>
                        {arch.name}
                      </span>
                      <span className="text-[7px] text-[#6b7280]" aria-hidden="true">
                        →
                      </span>
                    </React.Fragment>
                  );
                })}
                <span className="px-1.5 py-0.5 bg-[#450a0a] border border-[#dc2626] text-[#fca5a5] text-[7px] font-black uppercase">
                  JEFE
                </span>
              </div>
            </div>

            {/* Etapa 2: Tarjeta del Jefe Final */}
            <div className="border-2 border-[#dc2626] bg-[#1a0f12] p-2 sm:p-2.5 shadow-[3px_3px_0_#000]">
              <div className="flex items-center justify-between gap-1 mb-1.5">
                <span className="flex items-center gap-1 text-[7px] text-[#fca5a5] font-black uppercase tracking-wider">
                  <Skull className="w-3 h-3 text-[#dc2626]" />
                  JEFE FINAL DEL MUNDO
                </span>
                <span className="px-1.5 py-0.5 bg-[#dc2626] text-white text-[6px] font-black">
                  BOSS
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="w-11 h-11 sm:w-12 sm:h-12 bg-[#0d0f12] border-2 border-[#7f1d1d] flex items-center justify-center shrink-0">
                  <img
                    src={bossArch.spriteUrl}
                    alt={selectedWorld.boss.name}
                    className="w-9 h-9 sm:w-10 sm:h-10 object-contain"
                    style={{ imageRendering: 'pixelated' }}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div
                    className={`font-black text-[#fbbf24] uppercase truncate ${
                      isMobile ? 'text-[8px]' : 'text-[10px]'
                    }`}
                  >
                    {selectedWorld.boss.name}
                  </div>
                  <div className="text-[7px] text-[#d1d5db] uppercase mt-0.5 truncate">
                    {selectedWorld.boss.title}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[6px] sm:text-[7px]">
                    <span className="px-1 py-0.5 bg-[#0d0f12] border border-[#dc2626] text-[#fca5a5] tabular-nums">
                      HP{' '}
                      {(
                        selectedWorld.boss.hpMultiplier *
                        (isCoopCampaign ? CAMPAIGN_COOP_BOSS_HP_MULT : 1)
                      ).toFixed(2)}
                      x
                    </span>
                    <span className="px-1 py-0.5 bg-[#0d0f12] border border-[#2f3640] text-[#fbbf24]">
                      IA {DIFFICULTY_LABELS[selectedWorld.boss.difficulty] ?? 'ALTA'}
                    </span>
                    <span className="px-1 py-0.5 bg-[#0d0f12] border border-[#2f3640] text-[#d1d5db] truncate max-w-[110px]">
                      {bossWeaponName}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Botón de lanzamiento / estado bloqueado */}
          <div className="flex flex-col gap-1.5 pt-1">
            {completed && (
              <div className="flex items-center justify-between text-[7px] text-[#86efac] px-1">
                <span>MUNDO SUPERADO</span>
                <span className="tabular-nums">
                  MEJOR: {progress.worldBestScores[selectedWorld.worldId] ?? selectedWorld.baseClearScore} PTS
                </span>
              </div>
            )}

            <button
              type="button"
              disabled={!unlocked}
              onClick={handleLaunch}
              className={`w-full flex items-center justify-center gap-2 border-2 font-black uppercase tracking-wider transition-colors ${
                isMobile ? 'py-2 text-[9px]' : 'py-3 text-[11px]'
              } ${
                unlocked
                  ? 'bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0d0f12] border-[#e5e7eb] shadow-[4px_4px_0_#000] active:translate-y-[2px] cursor-pointer'
                  : 'bg-[#111318] text-[#6b7280] border-[#2f3640] cursor-not-allowed'
              }`}
            >
              {unlocked ? (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>
                    {completed
                      ? `REJUGAR MUNDO ${selectedWorld.worldNumber}${isCoopCampaign ? ' (2P)' : ''}`
                      : `INICIAR MUNDO ${selectedWorld.worldNumber}${isCoopCampaign ? ' (2P)' : ''}`}
                  </span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>SUPERA EL MUNDO {selectedWorld.worldNumber - 1}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </main>

      {/* Modal de confirmación para reiniciar campaña */}
      {confirmReset && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center p-3 z-50">
          <div className="border-2 border-[#dc2626] bg-[#161a20] p-4 flex flex-col items-center gap-3 max-w-sm w-full shadow-[4px_4px_0_#000] text-center">
            <h3 className="text-[10px] text-[#dc2626] font-black uppercase border-b-2 border-[#2f3640] pb-2 w-full">
              ¿REINICIAR PROGRESO DE MODO EXTREMO?
            </h3>
            <p className="text-[8px] text-[#d1d5db] leading-relaxed">
              Se volverán a bloquear los mundos 2 al 7 y se reiniciará tu puntuación de Modo Extremo.
            </p>
            <div className="flex gap-2 w-full">
              <button
                type="button"
                onClick={handleResetConfirm}
                className="flex-1 py-2 bg-[#dc2626] hover:bg-[#b91c1c] text-white border-2 border-[#e5e7eb] text-[8px] font-black shadow-[3px_3px_0_#000] cursor-pointer"
              >
                SÍ, REINICIAR
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="flex-1 py-2 bg-[#0d0f12] hover:bg-[#2f3640] text-[#e5e7eb] border-2 border-[#2f3640] text-[8px] font-black shadow-[3px_3px_0_#000] cursor-pointer"
              >
                CANCELAR
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
