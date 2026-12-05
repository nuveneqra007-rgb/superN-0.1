// ==============================================================================
// ModeSelectScreen.tsx — Selección de Modo de Juego Estilo SUPERFIGHTERS
// Estética arcade industrial oscura (#0d0f12 / #161a20), bordes pixel de 2px,
// acento táctico ámbar (#f59e0b / #fbbf24), cero glows neón ni glassmorphism.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import { sounds } from '../game/SoundEffects';
import { Volume2, VolumeX, ChevronRight, X } from 'lucide-react';
import { CONTROLS_TEXT } from '../game/Controls';
import { useMobileDevice } from '../hooks/useMobileDevice';
import { CAMPAIGN_WORLDS, loadCampaignProgress } from '../game/CampaignData';

export type GameMode = 'vsBot' | 'local1v1' | 'practice' | 'coop' | 'campaign';

interface ModeSelectScreenProps {
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  onConfirmMode: (mode: GameMode) => void;
  onBackToLanding: () => void;
}

interface PrimaryOption {
  id: 'campaign' | 'solo' | 'versus' | 'tutorial' | 'config';
  title: string;
  tag: string;
  accent?: 'campaign';
  subOptions: {
    id: string;
    title: string;
    action: () => void;
  }[];
}

export const ModeSelectScreen: React.FC<ModeSelectScreenProps> = ({
  selectedMode,
  onSelectMode,
  onConfirmMode,
  onBackToLanding,
}) => {
  const { isMobile } = useMobileDevice();
  const [muted, setMuted] = useState<boolean>(sounds.getMuted());
  const campaignProgress = loadCampaignProgress();
  const [activePrimaryIdx, setActivePrimaryIdx] = useState<number>(
    selectedMode === 'campaign'
      ? 0
      : selectedMode === 'local1v1' || selectedMode === 'coop'
      ? 2
      : 0
  );
  const [isSubMenuFocused, setIsSubMenuFocused] = useState<boolean>(false);
  const [activeSubIdx, setActiveSubIdx] = useState<number>(0);
  const [activeModal, setActiveModal] = useState<'tutorial' | 'config' | null>(null);

  const toggleSound = useCallback(() => {
    const next = !muted;
    sounds.setMuted(next);
    setMuted(next);
    sounds.playPickup();
  }, [muted]);

  const startCampaign = useCallback(() => {
    sounds.playPickup();
    onSelectMode('campaign');
    onConfirmMode('campaign');
  }, [onSelectMode, onConfirmMode]);

  const startSolo = useCallback(() => {
    sounds.playPickup();
    onSelectMode('vsBot');
    onConfirmMode('vsBot');
  }, [onSelectMode, onConfirmMode]);

  const startPractice = useCallback(() => {
    sounds.playPickup();
    onSelectMode('practice');
    onConfirmMode('practice');
  }, [onSelectMode, onConfirmMode]);

  const startVersus = useCallback(() => {
    sounds.playPickup();
    onSelectMode('local1v1');
    onConfirmMode('local1v1');
  }, [onSelectMode, onConfirmMode]);

  const startCoop = useCallback(() => {
    sounds.playPickup();
    onSelectMode('coop');
    onConfirmMode('coop');
  }, [onSelectMode, onConfirmMode]);

  const completedWorldsCount = campaignProgress.completedWorldIds.length;
  const nextWorldNumber = Math.min(CAMPAIGN_WORLDS.length, campaignProgress.unlockedWorldIndex + 1);

  const allPrimaryOptions: PrimaryOption[] = [
    {
      id: 'campaign',
      title: 'CAMPAÑA · 7 MUNDOS',
      tag: `${completedWorldsCount}/${CAMPAIGN_WORLDS.length}`,
      accent: 'campaign',
      subOptions: [
        {
          id: 'campaign-enter',
          title:
            completedWorldsCount > 0
              ? `CONTINUAR (MUNDO ${nextWorldNumber})`
              : 'INICIAR CAMPAÑA ARCADE',
          action: startCampaign,
        },
        {
          id: 'campaign-practice',
          title: 'PRÁCTICA RÁPIDA',
          action: startPractice,
        },
      ],
    },
    {
      id: 'solo',
      title: '1 JUGADOR',
      tag: 'SOLO',
      subOptions: [
        {
          id: 'solo-campaign',
          title: 'CAMPAÑA · 7 MUNDOS',
          action: startCampaign,
        },
        {
          id: 'solo-vs-bot',
          title: 'DUELO VS BOT (IA)',
          action: startSolo,
        },
        {
          id: 'solo-practice',
          title: 'MODO PRÁCTICA',
          action: startPractice,
        },
      ],
    },
    {
      id: 'versus',
      title: '2 JUGADORES',
      tag: 'LOCAL',
      subOptions: [
        {
          id: 'vs-local',
          title: '1 VS 1 LOCAL',
          action: startVersus,
        },
        {
          id: 'vs-coop',
          title: 'COOPERATIVO (HORDA)',
          action: startCoop,
        },
      ],
    },
    {
      id: 'tutorial',
      title: 'TUTORIAL',
      tag: 'GUÍA',
      subOptions: [
        {
          id: 'tut-moves',
          title: 'CONTROLES BÁSICOS',
          action: () => {
            sounds.playPickup();
            setActiveModal('tutorial');
          },
        },
        {
          id: 'tut-weapons',
          title: 'COMBOS Y ARMAS',
          action: () => {
            sounds.playPickup();
            setActiveModal('tutorial');
          },
        },
      ],
    },
    {
      id: 'config',
      title: 'CONFIGURACIÓN',
      tag: 'AJUSTES',
      subOptions: [
        {
          id: 'cfg-sound',
          title: muted ? 'SONIDO SFX: NO' : 'SONIDO SFX: SÍ',
          action: toggleSound,
        },
        {
          id: 'cfg-keys',
          title: 'MAPA DE TECLAS',
          action: () => {
            sounds.playPickup();
            setActiveModal('config');
          },
        },
      ],
    },
  ];

  // En móvil/táctil se habilita únicamente 1 JUGADOR (VS Bot y Práctica)
  const primaryOptions = isMobile
    ? allPrimaryOptions.filter((opt) => opt.id !== 'versus')
    : allPrimaryOptions;

  const currentPrimary = primaryOptions[activePrimaryIdx] ?? primaryOptions[0];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key;

      if (activeModal) {
        if (key === 'Escape' || key === ' ' || key === 'Enter') {
          e.preventDefault();
          sounds.playPickup();
          setActiveModal(null);
        }
        return;
      }

      if (key === 'Escape') {
        e.preventDefault();
        sounds.playPickup();
        if (isSubMenuFocused) {
          setIsSubMenuFocused(false);
        } else {
          onBackToLanding();
        }
        return;
      }

      if (isSubMenuFocused) {
        if (key === 'ArrowUp' || key === 'w' || key === 'W') {
          e.preventDefault();
          sounds.playPickup();
          setActiveSubIdx((prev) => (prev > 0 ? prev - 1 : currentPrimary.subOptions.length - 1));
        } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
          e.preventDefault();
          sounds.playPickup();
          setActiveSubIdx((prev) => (prev < currentPrimary.subOptions.length - 1 ? prev + 1 : 0));
        } else if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
          e.preventDefault();
          sounds.playPickup();
          setIsSubMenuFocused(false);
        } else if (key === ' ' || key === 'Enter') {
          e.preventDefault();
          const sub = currentPrimary.subOptions[activeSubIdx];
          if (sub) sub.action();
        }
        return;
      }

      if (key === 'ArrowUp' || key === 'w' || key === 'W') {
        e.preventDefault();
        sounds.playPickup();
        setActivePrimaryIdx((prev) => (prev > 0 ? prev - 1 : primaryOptions.length - 1));
        setActiveSubIdx(0);
      } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
        e.preventDefault();
        sounds.playPickup();
        setActivePrimaryIdx((prev) => (prev < primaryOptions.length - 1 ? prev + 1 : 0));
        setActiveSubIdx(0);
      } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
        e.preventDefault();
        sounds.playPickup();
        setIsSubMenuFocused(true);
        setActiveSubIdx(0);
      } else if (key === ' ' || key === 'Enter') {
        e.preventDefault();
        if (currentPrimary.id === 'campaign') {
          startCampaign();
        } else if (currentPrimary.id === 'solo') {
          startSolo();
        } else if (currentPrimary.id === 'versus') {
          startVersus();
        } else if (currentPrimary.id === 'tutorial') {
          sounds.playPickup();
          setActiveModal('tutorial');
        } else if (currentPrimary.id === 'config') {
          sounds.playPickup();
          setIsSubMenuFocused(true);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isSubMenuFocused,
    activePrimaryIdx,
    activeSubIdx,
    currentPrimary,
    primaryOptions.length,
    activeModal,
    startCampaign,
    startSolo,
    startVersus,
    onBackToLanding,
  ]);

  return (
    <div className="relative w-full h-dvh max-h-dvh flex flex-col justify-between font-pixel select-none overflow-hidden bg-[#0d0f12] text-[#e5e7eb] sf-grid-bg">
      {/* Silueta industrial de fondo (acero oscuro plano, sin brillos neón) */}
      <div className="absolute inset-0 pointer-events-none z-0 flex items-end justify-end overflow-hidden">
        <svg
          className="w-full h-full max-h-[82vh] opacity-65"
          viewBox="0 0 1000 600"
          preserveAspectRatio="xMaxYMax slice"
          style={{ shapeRendering: 'crispEdges' }}
        >
          {/* Siluetas lejanas de almacenes */}
          <g fill="#12161c">
            <rect x="440" y="130" width="90" height="470" />
            <rect x="570" y="95" width="130" height="505" />
            <rect x="740" y="150" width="105" height="450" />
            <rect x="880" y="110" width="120" height="490" />
          </g>
          {/* Ventanas industriales discretas en ámbar apagado */}
          <g fill="#f59e0b" opacity="0.45">
            <rect x="595" y="130" width="6" height="8" />
            <rect x="615" y="130" width="6" height="8" />
            <rect x="655" y="165" width="6" height="8" />
            <rect x="905" y="145" width="6" height="8" />
            <rect x="935" y="185" width="6" height="8" />
          </g>

          {/* Muelle / suelo industrial */}
          <rect x="340" y="520" width="660" height="80" fill="#161a20" />
          <line x1="340" y1="520" x2="1000" y2="520" stroke="#f59e0b" strokeWidth="4" />
          <g stroke="#0d0f12" strokeWidth="6">
            <line x1="360" y1="520" x2="380" y2="532" />
            <line x1="410" y1="520" x2="430" y2="532" />
            <line x1="460" y1="520" x2="480" y2="532" />
            <line x1="510" y1="520" x2="530" y2="532" />
            <line x1="560" y1="520" x2="580" y2="532" />
            <line x1="610" y1="520" x2="630" y2="532" />
            <line x1="660" y1="520" x2="680" y2="532" />
            <line x1="710" y1="520" x2="730" y2="532" />
            <line x1="760" y1="520" x2="780" y2="532" />
            <line x1="810" y1="520" x2="830" y2="532" />
            <line x1="860" y1="520" x2="880" y2="532" />
            <line x1="910" y1="520" x2="930" y2="532" />
            <line x1="960" y1="520" x2="980" y2="532" />
          </g>

          {/* Plataforma intermedia */}
          <rect x="420" y="420" width="180" height="14" fill="#1e242d" />
          <line x1="420" y1="420" x2="600" y2="420" stroke="#2f3640" strokeWidth="2" />
          <rect x="440" y="434" width="8" height="86" fill="#13171d" />
          <rect x="570" y="434" width="8" height="86" fill="#13171d" />

          {/* Pasarela elevada */}
          <rect x="660" y="340" width="220" height="16" fill="#1e242d" />
          <line x1="660" y1="340" x2="880" y2="340" stroke="#f59e0b" strokeWidth="2" />
          <line x1="660" y1="316" x2="880" y2="316" stroke="#2f3640" strokeWidth="2" />
          <line x1="700" y1="316" x2="700" y2="340" stroke="#2f3640" strokeWidth="2" />
          <line x1="770" y1="316" x2="770" y2="340" stroke="#2f3640" strokeWidth="2" />
          <line x1="840" y1="316" x2="840" y2="340" stroke="#2f3640" strokeWidth="2" />

          {/* Cajas metálicas */}
          <rect x="450" y="388" width="32" height="32" fill="#232933" stroke="#090b0e" strokeWidth="2" />
          <line x1="450" y1="388" x2="482" y2="420" stroke="#090b0e" strokeWidth="1.5" />
          <line x1="482" y1="388" x2="450" y2="420" stroke="#090b0e" strokeWidth="1.5" />
          <rect x="830" y="476" width="44" height="44" fill="#161a20" stroke="#2f3640" strokeWidth="2" />
          <rect x="795" y="488" width="24" height="32" fill="#7f1d1d" stroke="#090b0e" strokeWidth="2" />
        </svg>

        {/* Personajes en escena estática (sin halos neón) */}
        {!isMobile && (
          <>
            <div
              className="absolute z-10 flex flex-col items-center pointer-events-none"
              style={{ right: '34%', bottom: '29%' }}
            >
              <img
                src="/assets/sprites/player/ninja.png"
                alt="Ninja"
                className="w-16 h-18 sm:w-20 sm:h-22 object-contain"
                style={{ imageRendering: 'pixelated' }}
              />
              <span className="text-[7px] text-[#fbbf24] bg-[#0d0f12] px-1.5 py-0.5 border border-[#2f3640] mt-1">
                J1 · NINJA
              </span>
            </div>

            <div
              className="absolute z-10 flex flex-col items-center pointer-events-none"
              style={{ right: '14%', bottom: '42%' }}
            >
              <img
                src="/assets/sprites/bot/assassin.png"
                alt="Rival IA"
                className="w-16 h-18 sm:w-20 sm:h-22 object-contain -scale-x-100"
                style={{ imageRendering: 'pixelated' }}
              />
              <span className="text-[7px] text-[#e5e7eb] bg-[#0d0f12] px-1.5 py-0.5 border border-[#2f3640] mt-1">
                RIVAL · IA
              </span>
            </div>
          </>
        )}

        {/* Scrim sólido lateral para legibilidad impecable */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(to right, rgba(13, 15, 18, 0.96) 0%, rgba(13, 15, 18, 0.9) 42%, rgba(13, 15, 18, 0.55) 70%, rgba(13, 15, 18, 0.25) 100%)',
          }}
        />
      </div>

      {/* Header superior industrial */}
      <header
        className={`relative z-20 w-full flex items-center justify-between border-b-2 border-[#2f3640] bg-[#0d0f12] shrink-0 ${
          isMobile ? 'px-3 py-1.5' : 'px-6 py-3'
        }`}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              sounds.playPickup();
              onBackToLanding();
            }}
            className={`bg-[#161a20] border-2 border-[#e5e7eb] hover:bg-[#e5e7eb] hover:text-[#0d0f12] active:translate-y-[2px] shadow-[3px_3px_0_#000] transition-colors duration-100 cursor-pointer whitespace-nowrap ${
              isMobile ? 'px-2.5 py-1.5 text-[8px]' : 'px-3 py-1.5 text-[9px]'
            }`}
            title="Volver a la portada (ESC)"
          >
            ◄ VOLVER
          </button>

          <div className={`flex items-center font-black tracking-[0.22em] text-[#e5e7eb] drop-shadow-[3px_3px_0_#000] ${isMobile ? 'text-xs' : 'text-base sm:text-lg'}`}>
            <span>super</span>
            <span className="text-[#dc2626] drop-shadow-[3px_3px_0_#000]">N</span>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleSound}
          className="p-2 bg-[#161a20] border-2 border-[#2f3640] hover:border-[#e5e7eb] active:translate-y-[2px] shadow-[3px_3px_0_#000] transition-colors duration-100 cursor-pointer"
          title={muted ? 'Activar sonido' : 'Silenciar'}
          aria-label={muted ? 'Activar sonido' : 'Silenciar'}
        >
          {muted ? (
            <VolumeX className="w-3.5 h-3.5 text-[#dc2626]" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-[#fbbf24]" />
          )}
        </button>
      </header>

      {/* Menú principal en 2 columnas limpias */}
      <main
        className={`relative z-20 flex-1 flex items-center min-h-0 overflow-y-auto ${
          isMobile ? 'px-4 py-2' : 'px-6 sm:px-12 md:px-16'
        }`}
      >
        <div
          className={`flex items-start w-full max-w-4xl ${
            isMobile ? 'flex-row gap-5' : 'flex-col md:flex-row gap-8 md:gap-12'
          }`}
        >
          {/* Columna izquierda: opciones principales */}
          <div className={`flex flex-col items-stretch ${isMobile ? 'gap-2 min-w-[180px]' : 'gap-3 min-w-[270px]'}`}>
            {primaryOptions.map((opt, idx) => {
              const isSelected = activePrimaryIdx === idx;
              return (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() => {
                    sounds.playPickup();
                    setActivePrimaryIdx(idx);
                    setActiveSubIdx(0);
                    if (opt.id === 'campaign') startCampaign();
                    else if (opt.id === 'solo') startSolo();
                    else if (opt.id === 'versus') startVersus();
                    else if (opt.id === 'tutorial') setActiveModal('tutorial');
                    else if (opt.id === 'config') setIsSubMenuFocused(true);
                  }}
                  onMouseEnter={() => {
                    if (activePrimaryIdx !== idx) {
                      sounds.playPickup();
                      setActivePrimaryIdx(idx);
                      setActiveSubIdx(0);
                    }
                  }}
                  className={`group flex items-center justify-between gap-3 border-2 transition-colors duration-100 cursor-pointer active:translate-y-[2px] text-left ${
                    isMobile ? 'px-3 py-2 min-h-[38px]' : 'px-4 py-3'
                  } ${
                    isSelected
                      ? opt.accent === 'campaign'
                        ? 'bg-[#1a1215] border-[#dc2626] text-[#fbbf24] shadow-[4px_4px_0_#000]'
                        : 'bg-[#161a20] border-[#f59e0b] text-[#fbbf24] shadow-[4px_4px_0_#000]'
                      : opt.accent === 'campaign'
                      ? 'bg-[#140e10] border-[#7f1d1d] text-[#f3f4f6] hover:border-[#dc2626] hover:text-[#fbbf24] shadow-[3px_3px_0_#000]'
                      : 'bg-[#0d0f12] border-[#2f3640] text-[#9ca3af] hover:border-[#e5e7eb] hover:text-[#e5e7eb] shadow-[3px_3px_0_#000]'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={`text-xs sm:text-sm ${
                        isSelected
                          ? opt.accent === 'campaign'
                            ? 'text-[#dc2626]'
                            : 'text-[#fbbf24]'
                          : 'text-transparent'
                      }`}
                      aria-hidden="true"
                    >
                      ►
                    </span>
                    <span
                      className={`font-black tracking-[0.14em] uppercase whitespace-nowrap ${
                        isMobile ? 'text-[9px]' : 'text-xs sm:text-sm'
                      }`}
                    >
                      {opt.title}
                    </span>
                  </span>
                  <span
                    className={`text-[7px] sm:text-[8px] tracking-widest whitespace-nowrap ${
                      opt.accent === 'campaign'
                        ? 'text-[#dc2626] font-black'
                        : 'text-[#6b7280]'
                    }`}
                  >
                    {opt.tag}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Columna derecha: sub-opciones contextuales */}
          {currentPrimary && currentPrimary.subOptions.length > 0 && (
            <div
              className={`bg-[#161a20] border-2 border-[#2f3640] shadow-[4px_4px_0_#000] flex flex-col items-stretch ${
                isMobile ? 'p-2.5 gap-2 flex-1 max-w-[280px]' : 'p-4 gap-2.5 min-w-[280px]'
              }`}
            >
              <div className="flex items-center justify-between border-b-2 border-[#2f3640] pb-1.5 text-[8px] sm:text-[9px] text-[#9ca3af] tracking-[0.2em] uppercase">
                <span>OPCIONES</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#f59e0b]" />
              </div>

              {currentPrimary.subOptions.map((sub, sIdx) => {
                const isSubActive = activeSubIdx === sIdx;
                return (
                  <button
                    type="button"
                    key={sub.id}
                    onClick={() => {
                      sounds.playPickup();
                      setActiveSubIdx(sIdx);
                      sub.action();
                    }}
                    onMouseEnter={() => {
                      if (activeSubIdx !== sIdx) {
                        sounds.playPickup();
                        setActiveSubIdx(sIdx);
                      }
                    }}
                    className={`flex items-center gap-2 border-2 transition-colors duration-100 cursor-pointer active:translate-y-[2px] text-left ${
                      isMobile ? 'px-2.5 py-2 min-h-[40px]' : 'px-3 py-2.5'
                    } ${
                      isSubActive && isSubMenuFocused
                        ? 'bg-[#f59e0b] border-[#e5e7eb] text-[#0d0f12]'
                        : isSubActive
                        ? 'bg-[#0d0f12] border-[#f59e0b] text-[#fbbf24]'
                        : 'bg-[#090b0e] border-[#2f3640] text-[#d1d5db] hover:border-[#e5e7eb] hover:text-white'
                    }`}
                  >
                    <span className="text-[10px]" aria-hidden="true">
                      ►
                    </span>
                    <span
                      className={`font-bold tracking-[0.12em] uppercase whitespace-nowrap truncate ${
                        isMobile ? 'text-[9px]' : 'text-[10px] sm:text-xs'
                      }`}
                    >
                      {sub.title}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Pie sobrio sin ruido ni blur */}
      <footer
        className={`relative z-20 w-full flex items-center justify-between border-t-2 border-[#2f3640] bg-[#0d0f12] shrink-0 ${
          isMobile ? 'px-3 py-1.5' : 'px-6 py-3'
        }`}
      >
        <div className="text-[7px] sm:text-[8px] text-[#9ca3af] tracking-wider uppercase">
          {isMobile ? 'MODO TÁCTIL · 1 JUGADOR' : 'ARCADE INDUSTRIAL · SELECCIÓN DE MODO'}
        </div>

        {!isMobile && (
          <div className="flex items-center gap-4 text-[8px] text-[#9ca3af] tracking-wider uppercase">
            <span>
              <strong className="text-[#fbbf24]">FLECHAS</strong> NAVEGAR
            </span>
            <span>·</span>
            <span>
              <strong className="text-[#fbbf24]">ESPACIO</strong> ACEPTAR
            </span>
            <span>·</span>
            <span>
              <strong className="text-[#fbbf24]">ESC</strong> VOLVER
            </span>
          </div>
        )}
      </footer>

      {/* Modal unificado Superfighters: Tutorial y Configuración */}
      {activeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85">
          <div className="relative w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-[#161a20] border-2 border-[#e5e7eb] p-3.5 sm:p-5 shadow-[4px_4px_0_#000] font-pixel text-left">
            <div className="flex items-center justify-between border-b-2 border-[#2f3640] pb-2.5 mb-3.5">
              <span className="text-[10px] sm:text-xs font-black tracking-widest text-[#fbbf24] uppercase">
                {activeModal === 'tutorial' ? 'GUÍA DE COMBATE' : 'CONFIGURACIÓN Y TECLAS'}
              </span>
              <button
                type="button"
                onClick={() => {
                  sounds.playPickup();
                  setActiveModal(null);
                }}
                className="p-1.5 bg-[#0d0f12] border-2 border-[#2f3640] hover:border-[#e5e7eb] text-[#e5e7eb] active:translate-y-[2px] cursor-pointer"
                aria-label="Cerrar modal"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {activeModal === 'tutorial' ? (
              <div className="space-y-2.5 text-[9px] sm:text-[10px] text-[#d1d5db] leading-relaxed font-mono-code uppercase">
                <div className="bg-[#0d0f12] border-2 border-[#2f3640] p-2.5">
                  <strong className="text-[#fbbf24] font-pixel text-[8px] block mb-1">
                    1. MOVIMIENTO BÁSICO
                  </strong>
                  <span>WASD o FLECHAS para moverte y saltar. Shift o Q para correr.</span>
                </div>

                <div className="bg-[#0d0f12] border-2 border-[#2f3640] p-2.5">
                  <strong className="text-[#fbbf24] font-pixel text-[8px] block mb-1">
                    2. RODAR TÁCTICO (EVASIÓN)
                  </strong>
                  <span>{CONTROLS_TEXT.ROLL_HINT}</span>
                </div>

                <div className="bg-[#0d0f12] border-2 border-[#2f3640] p-2.5">
                  <strong className="text-[#fbbf24] font-pixel text-[8px] block mb-1">
                    3. COMBATE Y ARMAS
                  </strong>
                  <span>N = Golpe cuerpo a cuerpo · M = Disparo · Coma (,) = Granada · E = Recoger · 1-4 = Ranuras.</span>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 text-[9px] sm:text-[10px] text-[#d1d5db] font-mono-code uppercase">
                <div className="bg-[#0d0f12] border-2 border-[#2f3640] p-2.5">
                  <strong className="text-[#fbbf24] font-pixel text-[8px] block mb-1">1 JUGADOR</strong>
                  <span>{CONTROLS_TEXT.SOLO_FULL}</span>
                </div>

                <div className="bg-[#0d0f12] border-2 border-[#2f3640] p-2.5">
                  <strong className="text-[#e5e7eb] font-pixel text-[8px] block mb-1">2 JUGADORES (J1)</strong>
                  <span>{CONTROLS_TEXT.P1_1V1_FULL}</span>
                </div>

                <div className="bg-[#0d0f12] border-2 border-[#2f3640] p-2.5">
                  <strong className="text-[#e5e7eb] font-pixel text-[8px] block mb-1">2 JUGADORES (J2)</strong>
                  <span>{CONTROLS_TEXT.P2_1V1_FULL}</span>
                </div>

                <div className="flex items-center justify-between bg-[#0d0f12] border-2 border-[#2f3640] p-2.5">
                  <span className="font-pixel text-[8px] text-[#e5e7eb]">EFECTOS DE SONIDO</span>
                  <button
                    type="button"
                    onClick={toggleSound}
                    className={`px-3 py-1.5 border-2 font-pixel text-[8px] active:translate-y-[2px] cursor-pointer shadow-[3px_3px_0_#000] ${
                      muted
                        ? 'bg-[#dc2626] border-[#e5e7eb] text-white'
                        : 'bg-[#f59e0b] border-[#e5e7eb] text-[#0d0f12] font-bold'
                    }`}
                  >
                    {muted ? 'SILENCIADO' : 'ACTIVO'}
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 pt-3 border-t-2 border-[#2f3640] flex justify-end">
              <button
                type="button"
                onClick={() => {
                  sounds.playPickup();
                  setActiveModal(null);
                }}
                className="px-4 py-2 bg-[#f59e0b] hover:bg-[#fbbf24] border-2 border-[#e5e7eb] text-[#0d0f12] font-bold active:translate-y-[2px] shadow-[3px_3px_0_#000] text-[9px] cursor-pointer"
              >
                CERRAR (ESC)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ModeSelectScreen;
