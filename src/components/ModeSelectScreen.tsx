// ==============================================================================
// ModeSelectScreen.tsx — Selección de Modo de Juego Estilo SUPERFIGHTERS
// Estética arcade industrial oscura (#0d0f12 / #161a20), bordes pixel de 2px,
// sombras duras negras, acento ámbar (#f59e0b / #fbbf24) y rojo extremo (#dc2626).
// PC: 1 JUGADOR (3 tarjetas) + 2 JUGADORES (LOCAL) (2 tarjetas).
// Móvil horizontal: únicamente 1 JUGADOR (3 tarjetas grandes táctiles sin scroll).
// ==============================================================================

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { sounds } from '../game/SoundEffects';
import {
  Volume2,
  VolumeX,
  X,
  Flame,
  Swords,
  Dumbbell,
  Users,
  ShieldAlert,
  BookOpen,
  Keyboard,
} from 'lucide-react';
import { CONTROLS_TEXT } from '../game/Controls';
import { useMobileDevice } from '../hooks/useMobileDevice';
import { CAMPAIGN_WORLDS, loadCampaignProgress } from '../game/CampaignData';

export type GameMode =
  | 'vsBot'
  | 'local1v1'
  | 'practice'
  | 'coop'
  | 'campaign'
  | 'campaignCoop';

interface ModeSelectScreenProps {
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  onConfirmMode: (mode: GameMode) => void;
  onBackToLanding: () => void;
}

interface ModeCardItem {
  mode: GameMode;
  section: 'solo' | 'local';
  title: string;
  subtitle: string;
  badge: string;
  cta: string;
  featured?: boolean;
  icon: 'flame' | 'bot' | 'practice' | 'duel' | 'coop';
}

export const ModeSelectScreen: React.FC<ModeSelectScreenProps> = ({
  selectedMode,
  onSelectMode,
  onConfirmMode,
  onBackToLanding,
}) => {
  const { isMobile } = useMobileDevice();
  const [muted, setMuted] = useState<boolean>(sounds.getMuted());
  const [activeModal, setActiveModal] = useState<'tutorial' | 'config' | null>(null);

  const campaignProgress = useMemo(() => loadCampaignProgress(), []);
  const completedWorldsCount = campaignProgress.completedWorldIds.length;
  const nextWorldNumber = Math.min(
    CAMPAIGN_WORLDS.length,
    campaignProgress.unlockedWorldIndex + 1
  );

  const soloCards = useMemo<ModeCardItem[]>(
    () => [
      {
        mode: 'campaign',
        section: 'solo',
        title: 'MODO EXTREMO',
        subtitle: '7 MUNDOS · DUELOS 1v1 + JEFES',
        badge: `${completedWorldsCount}/${CAMPAIGN_WORLDS.length} MUNDOS`,
        cta:
          completedWorldsCount > 0
            ? `CONTINUAR M${nextWorldNumber}`
            : 'INICIAR ESCALERA',
        featured: true,
        icon: 'flame',
      },
      {
        mode: 'vsBot',
        section: 'solo',
        title: '1 VS BOT',
        subtitle: 'COMBATE RÁPIDO PERSONALIZABLE',
        badge: 'IA TÁCTICA',
        cta: 'CONFIGURAR DUELO',
        icon: 'bot',
      },
      {
        mode: 'practice',
        section: 'solo',
        title: 'MODO PRÁCTICA',
        subtitle: 'GIMNASIO, TUTORIAL Y ARMERÍA',
        badge: 'ENTRENAR',
        cta: 'ENTRAR AL DOJO',
        icon: 'practice',
      },
    ],
    [completedWorldsCount, nextWorldNumber]
  );

  const localCards = useMemo<ModeCardItem[]>(
    () => [
      {
        mode: 'campaignCoop',
        section: 'local',
        title: 'MODO EXTREMO (CO-OP)',
        subtitle: '7 MUNDOS · CAMPAÑA 2P + JEFES',
        badge: `${completedWorldsCount}/${CAMPAIGN_WORLDS.length} MUNDOS`,
        cta:
          completedWorldsCount > 0
            ? `CONTINUAR M${nextWorldNumber} (2P)`
            : 'INICIAR CAMPAÑA 2P',
        featured: true,
        icon: 'flame',
      },
      {
        mode: 'local1v1',
        section: 'local',
        title: 'DUELO 1 VS 1',
        subtitle: 'TECLADO COMPARTIDO',
        badge: 'VERSUS 2P',
        cta: 'JUGAR 1 VS 1',
        icon: 'duel',
      },
      {
        mode: 'coop',
        section: 'local',
        title: 'MODO HORDA (CO-OP)',
        subtitle: 'SUPERVIVENCIA EN EQUIPO',
        badge: 'CO-OP 2P',
        cta: 'RESISTIR OLEADAS',
        icon: 'coop',
      },
    ],
    [completedWorldsCount, nextWorldNumber]
  );

  const visibleCards = useMemo<ModeCardItem[]>(
    () => (isMobile ? soloCards : [...soloCards, ...localCards]),
    [isMobile, soloCards, localCards]
  );

  const [focusedIdx, setFocusedIdx] = useState<number>(() => {
    const idx = visibleCards.findIndex((c) => c.mode === selectedMode);
    return idx >= 0 ? idx : 0;
  });

  useEffect(() => {
    if (focusedIdx >= visibleCards.length) {
      setFocusedIdx(0);
    }
  }, [focusedIdx, visibleCards.length]);

  const toggleSound = useCallback(() => {
    const next = !muted;
    sounds.setMuted(next);
    setMuted(next);
    sounds.playPickup();
  }, [muted]);

  const launchMode = useCallback(
    (mode: GameMode) => {
      sounds.playPickup();
      onSelectMode(mode);
      onConfirmMode(mode);
    },
    [onSelectMode, onConfirmMode]
  );

  // Navegación con teclado para las 2 filas en PC (fila 1: 0..2, fila 2: 3..4)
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
        onBackToLanding();
        return;
      }

      if (key === 'ArrowRight' || key === 'd' || key === 'D') {
        e.preventDefault();
        sounds.playPickup();
        setFocusedIdx((prev) => (prev + 1) % visibleCards.length);
      } else if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
        e.preventDefault();
        sounds.playPickup();
        setFocusedIdx((prev) => (prev > 0 ? prev - 1 : visibleCards.length - 1));
      } else if (key === 'ArrowDown' || key === 's' || key === 'S') {
        if (!isMobile) {
          e.preventDefault();
          sounds.playPickup();
          setFocusedIdx((prev) => {
            if (prev < 3) return Math.min(visibleCards.length - 1, prev + 3);
            return prev - 3;
          });
        }
      } else if (key === 'ArrowUp' || key === 'w' || key === 'W') {
        if (!isMobile) {
          e.preventDefault();
          sounds.playPickup();
          setFocusedIdx((prev) => {
            if (prev >= 3) return prev - 3;
            return Math.min(visibleCards.length - 1, prev + 3);
          });
        }
      } else if (key === 'Enter' || key === ' ') {
        e.preventDefault();
        const target = visibleCards[focusedIdx];
        if (target) launchMode(target.mode);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeModal, focusedIdx, isMobile, launchMode, onBackToLanding, visibleCards]);

  const renderCardIcon = (icon: ModeCardItem['icon'], active: boolean, featured?: boolean) => {
    const sizeClass = isMobile ? 'w-5 h-5' : 'w-6 h-6';
    const colorClass = featured
      ? active
        ? 'text-[#fbbf24]'
        : 'text-[#dc2626]'
      : active
      ? 'text-[#fbbf24]'
      : 'text-[#9ca3af]';

    switch (icon) {
      case 'flame':
        return <Flame className={`${sizeClass} ${colorClass} shrink-0`} />;
      case 'bot':
        return <Swords className={`${sizeClass} ${colorClass} shrink-0`} />;
      case 'practice':
        return <Dumbbell className={`${sizeClass} ${colorClass} shrink-0`} />;
      case 'duel':
        return <Users className={`${sizeClass} ${colorClass} shrink-0`} />;
      case 'coop':
        return <ShieldAlert className={`${sizeClass} ${colorClass} shrink-0`} />;
    }
  };

  const renderModeCard = (card: ModeCardItem, flatIndex: number) => {
    const isFocused = focusedIdx === flatIndex;
    const isFeatured = Boolean(card.featured);

    const cardSurfaceClass = isFeatured
      ? isFocused
        ? 'bg-[#1c1114] border-[#fbbf24] text-[#fbbf24] shadow-[4px_4px_0_#000]'
        : 'bg-[#170f12] border-[#dc2626] text-[#f3f4f6] hover:border-[#fbbf24] shadow-[4px_4px_0_#000]'
      : isFocused
      ? 'bg-[#181d25] border-[#f59e0b] text-[#fbbf24] shadow-[4px_4px_0_#000]'
      : 'bg-[#12161c] border-[#2f3640] text-[#e5e7eb] hover:border-[#9ca3af] shadow-[3px_3px_0_#000]';

    return (
      <button
        key={card.mode}
        type="button"
        onClick={() => launchMode(card.mode)}
        onMouseEnter={() => {
          if (focusedIdx !== flatIndex) {
            sounds.playPickup();
            setFocusedIdx(flatIndex);
          }
        }}
        className={`group relative flex flex-col justify-between text-left border-2 transition-colors duration-100 cursor-pointer active:translate-y-[2px] ${cardSurfaceClass} ${
          isMobile ? 'p-3 min-h-[146px] h-full' : 'p-4 min-h-[132px]'
        }`}
      >
        {/* Franja superior destacada en Modo Extremo */}
        {isFeatured && (
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#dc2626]" aria-hidden="true" />
        )}

        {/* Encabezado de tarjeta */}
        <div className="flex items-start justify-between gap-2 w-full">
          <div
            className={`flex items-center justify-center border-2 ${
              isMobile ? 'w-9 h-9' : 'w-10 h-10'
            } ${
              isFeatured
                ? 'bg-[#0d0f12] border-[#dc2626]'
                : isFocused
                ? 'bg-[#0d0f12] border-[#f59e0b]'
                : 'bg-[#0d0f12] border-[#2f3640]'
            }`}
          >
            {renderCardIcon(card.icon, isFocused, isFeatured)}
          </div>

          <span
            className={`px-1.5 py-0.5 border font-black tracking-wider uppercase whitespace-nowrap ${
              isMobile ? 'text-[6px]' : 'text-[7px]'
            } ${
              isFeatured
                ? 'bg-[#dc2626] border-[#fbbf24] text-white'
                : isFocused
                ? 'bg-[#1c1917] border-[#f59e0b] text-[#fbbf24]'
                : 'bg-[#0d0f12] border-[#2f3640] text-[#9ca3af]'
            }`}
          >
            {card.badge}
          </span>
        </div>

        {/* Título y descripción */}
        <div className="mt-2.5 mb-2 min-w-0">
          <div
            className={`font-black tracking-[0.1em] uppercase leading-snug ${
              isMobile ? 'text-[10px]' : 'text-xs sm:text-[13px]'
            } ${isFeatured ? 'text-[#fbbf24]' : isFocused ? 'text-[#fbbf24]' : 'text-white'}`}
          >
            {card.title}
          </div>
          <p
            className={`mt-1 uppercase leading-relaxed ${
              isMobile ? 'text-[7px]' : 'text-[8px]'
            } ${isFeatured ? 'text-[#fca5a5]' : 'text-[#9ca3af]'}`}
          >
            {card.subtitle}
          </p>
        </div>

        {/* Pie de acción */}
        <div
          className={`flex items-center justify-between border-t-2 pt-2 text-[7px] sm:text-[8px] font-black tracking-widest uppercase ${
            isFeatured
              ? 'border-[#451419] text-[#fbbf24]'
              : isFocused
              ? 'border-[#2f3640] text-[#fbbf24]'
              : 'border-[#232933] text-[#9ca3af] group-hover:text-[#e5e7eb]'
          }`}
        >
          <span className="truncate">{card.cta}</span>
          <span aria-hidden="true">►</span>
        </div>
      </button>
    );
  };

  return (
    <div className="relative w-full h-dvh max-h-dvh flex flex-col justify-between font-pixel select-none overflow-hidden bg-[#0d0f12] text-[#e5e7eb] sf-grid-bg">
      {/* Silueta industrial de fondo discreta */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <svg
          className="w-full h-full opacity-45"
          viewBox="0 0 1000 600"
          preserveAspectRatio="xMaxYMax slice"
          style={{ shapeRendering: 'crispEdges' }}
        >
          <g fill="#12161c">
            <rect x="60" y="180" width="90" height="420" />
            <rect x="180" y="140" width="120" height="460" />
            <rect x="580" y="110" width="130" height="490" />
            <rect x="740" y="160" width="110" height="440" />
            <rect x="880" y="120" width="120" height="480" />
          </g>
          <g fill="#f59e0b" opacity="0.35">
            <rect x="605" y="145" width="6" height="8" />
            <rect x="635" y="145" width="6" height="8" />
            <rect x="905" y="160" width="6" height="8" />
            <rect x="935" y="195" width="6" height="8" />
          </g>
          <rect x="0" y="535" width="1000" height="65" fill="#161a20" />
          <line x1="0" y1="535" x2="1000" y2="535" stroke="#2f3640" strokeWidth="3" />
        </svg>
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(to bottom, rgba(13, 15, 18, 0.84) 0%, rgba(13, 15, 18, 0.72) 55%, rgba(13, 15, 18, 0.94) 100%)',
          }}
        />
      </div>

      {/* Header superior industrial */}
      <header
        className={`relative z-20 w-full flex items-center justify-between gap-2 border-b-2 border-[#2f3640] bg-[#0d0f12] shrink-0 ${
          isMobile ? 'px-3 py-1.5' : 'px-6 py-3'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              sounds.playPickup();
              onBackToLanding();
            }}
            className={`bg-[#161a20] border-2 border-[#e5e7eb] hover:bg-[#e5e7eb] hover:text-[#0d0f12] active:translate-y-[2px] shadow-[3px_3px_0_#000] transition-colors duration-100 cursor-pointer whitespace-nowrap ${
              isMobile ? 'px-2.5 py-1 text-[8px]' : 'px-3 py-1.5 text-[9px]'
            }`}
            title="Volver a la portada (ESC)"
          >
            ◄ VOLVER
          </button>

          <div
            className={`flex items-center font-black tracking-[0.22em] text-[#e5e7eb] drop-shadow-[3px_3px_0_#000] ${
              isMobile ? 'text-xs' : 'text-base sm:text-lg'
            }`}
          >
            <span>super</span>
            <span className="text-[#dc2626] drop-shadow-[3px_3px_0_#000]">N</span>
          </div>
        </div>

        {/* Barra de utilidades: Tutorial, Teclas y Sonido */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              sounds.playPickup();
              setActiveModal('tutorial');
            }}
            className={`flex items-center gap-1.5 bg-[#161a20] border-2 border-[#2f3640] hover:border-[#f59e0b] hover:text-[#fbbf24] active:translate-y-[2px] shadow-[3px_3px_0_#000] transition-colors cursor-pointer uppercase ${
              isMobile ? 'px-2 py-1 text-[7px]' : 'px-2.5 py-1.5 text-[8px]'
            }`}
            title="Guía de combate"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#fbbf24]" />
            <span>TUTORIAL</span>
          </button>

          {!isMobile && (
            <button
              type="button"
              onClick={() => {
                sounds.playPickup();
                setActiveModal('config');
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#161a20] border-2 border-[#2f3640] hover:border-[#e5e7eb] hover:text-white active:translate-y-[2px] shadow-[3px_3px_0_#000] transition-colors cursor-pointer text-[8px] uppercase"
              title="Mapa de teclas y ajustes"
            >
              <Keyboard className="w-3.5 h-3.5 text-[#9ca3af]" />
              <span>TECLAS</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleSound}
            className="p-1.5 sm:p-2 bg-[#161a20] border-2 border-[#2f3640] hover:border-[#e5e7eb] active:translate-y-[2px] shadow-[3px_3px_0_#000] transition-colors duration-100 cursor-pointer"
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

      {/* Cuerpo principal organizado por secciones claras (1 JUGADOR / 2 JUGADORES LOCAL) */}
      <main
        className={`relative z-20 flex-1 min-h-0 flex flex-col justify-center w-full max-w-5xl mx-auto ${
          isMobile ? 'px-3 py-2 overflow-hidden' : 'px-6 py-4 overflow-y-auto'
        }`}
      >
        <div className={`w-full flex flex-col ${isMobile ? 'gap-2' : 'gap-5'}`}>
          {/* SECCIÓN 1: 1 JUGADOR (PC y Móvil) */}
          <section aria-label="Modos de 1 jugador" className="w-full">
            <div
              className={`flex items-center justify-between border-b-2 border-[#2f3640] ${
                isMobile ? 'pb-1 mb-2' : 'pb-2 mb-3'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="inline-block w-2.5 h-2.5 bg-[#f59e0b] border border-[#000]" />
                <h2
                  className={`font-black tracking-[0.18em] text-[#fbbf24] uppercase ${
                    isMobile ? 'text-[9px]' : 'text-[11px] sm:text-xs'
                  }`}
                >
                  1 JUGADOR
                </h2>
              </div>
              <span
                className={`text-[#9ca3af] tracking-widest uppercase ${
                  isMobile ? 'text-[6px]' : 'text-[8px]'
                }`}
              >
                {isMobile ? 'SELECCIONA TU MODO' : 'ESCALERA · COMBATE · DOJO'}
              </span>
            </div>

            <div
              className={`grid grid-cols-3 ${
                isMobile ? 'gap-2.5 items-stretch' : 'gap-4'
              }`}
            >
              {soloCards.map((card, idx) => renderModeCard(card, idx))}
            </div>
          </section>

          {/* SECCIÓN 2: 2 JUGADORES (LOCAL) — Exclusiva de PC */}
          {!isMobile && (
            <section aria-label="Modos de 2 jugadores local" className="w-full">
              <div className="flex items-center justify-between border-b-2 border-[#2f3640] pb-2 mb-3">
                <div className="flex items-center gap-2">
                  <span className="inline-block w-2.5 h-2.5 bg-[#e5e7eb] border border-[#000]" />
                  <h2 className="font-black tracking-[0.18em] text-[#e5e7eb] uppercase text-[11px] sm:text-xs">
                    2 JUGADORES (LOCAL)
                  </h2>
                </div>
                <span className="text-[#9ca3af] tracking-widest uppercase text-[8px]">
                  MISMO TECLADO · SIN CONEXIÓN
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {localCards.map((card, idx) =>
                  renderModeCard(card, soloCards.length + idx)
                )}
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Pie sobrio sin ruido ni blur */}
      <footer
        className={`relative z-20 w-full flex items-center justify-between border-t-2 border-[#2f3640] bg-[#0d0f12] shrink-0 ${
          isMobile ? 'px-3 py-1.5' : 'px-6 py-2.5'
        }`}
      >
        <div className="text-[7px] sm:text-[8px] text-[#9ca3af] tracking-wider uppercase">
          {isMobile
            ? 'MODO TÁCTIL · 1 JUGADOR'
            : 'ARCADE INDUSTRIAL · SELECCIÓN DE MODO'}
        </div>

        {!isMobile && (
          <div className="flex items-center gap-4 text-[8px] text-[#9ca3af] tracking-wider uppercase">
            <span>
              <strong className="text-[#fbbf24]">FLECHAS</strong> NAVEGAR
            </span>
            <span>·</span>
            <span>
              <strong className="text-[#fbbf24]">ENTER</strong> JUGAR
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
                {activeModal === 'tutorial'
                  ? 'GUÍA DE COMBATE'
                  : 'CONFIGURACIÓN Y TECLAS'}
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
                  <span>
                    WASD o FLECHAS para moverte y saltar. Shift o Q para correr.
                  </span>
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
                  <span>
                    N = Golpe cuerpo a cuerpo · M = Disparo · Coma (,) = Granada · E = Recoger · 1-4 = Ranuras.
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 text-[9px] sm:text-[10px] text-[#d1d5db] font-mono-code uppercase">
                <div className="bg-[#0d0f12] border-2 border-[#2f3640] p-2.5">
                  <strong className="text-[#fbbf24] font-pixel text-[8px] block mb-1">
                    1 JUGADOR
                  </strong>
                  <span>{CONTROLS_TEXT.SOLO_FULL}</span>
                </div>

                <div className="bg-[#0d0f12] border-2 border-[#2f3640] p-2.5">
                  <strong className="text-[#e5e7eb] font-pixel text-[8px] block mb-1">
                    2 JUGADORES (J1)
                  </strong>
                  <span>{CONTROLS_TEXT.P1_1V1_FULL}</span>
                </div>

                <div className="bg-[#0d0f12] border-2 border-[#2f3640] p-2.5">
                  <strong className="text-[#e5e7eb] font-pixel text-[8px] block mb-1">
                    2 JUGADORES (J2)
                  </strong>
                  <span>{CONTROLS_TEXT.P2_1V1_FULL}</span>
                </div>

                <div className="flex items-center justify-between bg-[#0d0f12] border-2 border-[#2f3640] p-2.5">
                  <span className="font-pixel text-[8px] text-[#e5e7eb]">
                    EFECTOS DE SONIDO
                  </span>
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
