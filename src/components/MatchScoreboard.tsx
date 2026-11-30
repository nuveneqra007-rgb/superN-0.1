import React from 'react';
import { KillfeedEntry, RoundSummarySnapshot } from '../game/CombatMetrics';

interface ArenaLiveOverlaysProps {
  killfeed: KillfeedEntry[];
  playerStreak: number;
  playerRoundDamage: number;
  visible: boolean;
}

export const ArenaLiveOverlays: React.FC<ArenaLiveOverlaysProps> = ({
  killfeed,
  playerStreak,
  playerRoundDamage,
  visible,
}) => {
  if (!visible) return null;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-2 z-20 px-2.5 flex items-start justify-between gap-2 font-pixel">
      {/* Racha discreta del jugador (arriba izquierda) */}
      <div>
        {playerStreak >= 2 && (
          <div className="bg-black/85 border border-amber-400/80 px-2 py-1 flex items-center gap-2 shadow-md">
            <span className="text-[9px] text-amber-300 font-bold tracking-wider uppercase tabular-nums">
              RACHA x{playerStreak}
            </span>
            <span className="text-[8px] text-neutral-400">|</span>
            <span className="text-[8px] text-cyan-300 tabular-nums">
              {playerRoundDamage} DAÑO
            </span>
          </div>
        )}
      </div>

      {/* Killfeed compacto (arriba derecha, máx. 3 eventos) */}
      {killfeed.length > 0 && (
        <div className="flex flex-col items-end gap-1 max-w-[260px]">
          {killfeed.slice(0, 3).map((ev) => (
            <div
              key={ev.id}
              className="bg-black/85 border border-white/25 border-r-2 px-2 py-0.5 text-[8px] flex items-center gap-1.5 shadow-sm"
              style={{ borderRightColor: ev.killerColor }}
            >
              <span className="font-bold truncate max-w-[78px]" style={{ color: ev.killerColor }}>
                {ev.killerName}
              </span>
              <span className="text-neutral-400 text-[7px] uppercase">[{ev.weaponLabel}]</span>
              <span className="font-bold truncate max-w-[78px]" style={{ color: ev.victimColor }}>
                {ev.victimName}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface MatchScoreboardProps {
  mode: 'round' | 'match';
  summary: RoundSummarySnapshot;
  p1Score: number;
  botScore: number;
  matchHeadline?: string;
  fullscreenOverlay?: boolean;
  onNextRound?: () => void;
  onRematch?: () => void;
  onExitToMenu?: () => void;
}

export const MatchScoreboard: React.FC<MatchScoreboardProps> = ({
  mode,
  summary,
  p1Score,
  botScore,
  matchHeadline,
  fullscreenOverlay = false,
  onNextRound,
  onRematch,
  onExitToMenu,
}) => {
  const isMatch = mode === 'match';
  const useFixed = isMatch || fullscreenOverlay;

  return (
    <div
      className={`${
        useFixed ? 'fixed inset-0 z-50 bg-black/90' : 'absolute inset-0 z-30 bg-black/80'
      } flex items-center justify-center p-2 sm:p-4 font-pixel`}
    >
      <div className="border-2 border-white bg-neutral-950 p-3 sm:p-5 flex flex-col gap-2.5 sm:gap-3 max-w-xl w-full max-h-[92dvh] overflow-y-auto shadow-[0_0_28px_rgba(0,0,0,0.9)]">
        {/* Cabecera */}
        <div className="flex flex-col items-center text-center border-b border-white/20 pb-2.5 gap-1">
          <span className="text-[9px] text-cyan-400 tracking-widest uppercase">
            {isMatch ? 'RESUMEN FINAL DE PARTIDA' : `FIN DE RONDA ${summary.roundNumber}`}
          </span>
          <h2 className="text-lg sm:text-2xl font-bold tracking-wider text-yellow-400 leading-tight uppercase">
            {isMatch ? matchHeadline || summary.winnerName : `${summary.winnerName}`}
          </h2>
          <p className="text-[10px] text-neutral-300 tabular-nums">
            MARCADOR: {p1Score} - {botScore}
          </p>
        </div>

        {/* Destacado MVP */}
        <div className="bg-neutral-900 border border-yellow-400/70 px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-1.5 py-0.5 bg-yellow-400 text-black text-[8px] font-bold tracking-wider shrink-0">
              MVP
            </span>
            <span className="text-[10px] text-white font-bold truncate">{summary.mvpName}</span>
          </div>
          <span className="text-[9px] text-amber-300 tabular-nums shrink-0">{summary.mvpReason}</span>
        </div>

        {/* Tabla de métricas por luchador */}
        <div className="w-full overflow-x-auto border border-white/25 bg-black/60">
          <table className="w-full text-left border-collapse text-[8px] sm:text-[9px] tabular-nums">
            <thead>
              <tr className="border-b border-white/25 text-neutral-400 bg-neutral-900/90">
                <th className="py-1.5 px-2 font-bold">LUCHADOR</th>
                <th className="py-1.5 px-1.5 text-right font-bold">R</th>
                <th className="py-1.5 px-1.5 text-right font-bold">BAJAS</th>
                <th className="py-1.5 px-1.5 text-right font-bold">DAÑO</th>
                <th className="py-1.5 px-1.5 text-right font-bold">PREC.</th>
                <th className="py-1.5 px-2 text-right font-bold">DERR.</th>
              </tr>
            </thead>
            <tbody>
              {summary.rows.map((row) => (
                <tr
                  key={row.id}
                  className={`border-b border-white/10 last:border-b-0 ${
                    row.isPlayer ? 'bg-cyan-950/35' : 'bg-transparent'
                  }`}
                >
                  <td className="py-1.5 px-2 font-bold">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="inline-block w-2 h-2 shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      <span className="truncate max-w-[135px]" style={{ color: row.isPlayer ? '#67e8f9' : '#f5f5f5' }}>
                        {row.name}
                      </span>
                      {row.isMvp && (
                        <span className="px-1 py-0.2 border border-yellow-400 text-yellow-300 text-[7px] shrink-0">
                          MVP
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-yellow-300 font-bold">{row.roundsWon}</td>
                  <td className="py-1.5 px-1.5 text-right text-white">{row.kills}</td>
                  <td className="py-1.5 px-1.5 text-right text-amber-300">{row.damageDealt}</td>
                  <td className="py-1.5 px-1.5 text-right text-cyan-300">{row.accuracy}%</td>
                  <td className="py-1.5 px-2 text-right text-neutral-300">{row.knockdowns}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Acciones */}
        {isMatch ? (
          <div className="flex flex-col sm:flex-row gap-2.5 w-full pt-1">
            {onRematch && (
              <button
                onClick={onRematch}
                className="flex-1 px-4 py-2.5 bg-yellow-400 hover:bg-yellow-300 text-black font-pixel text-[10px] border-2 border-white transition cursor-pointer active:translate-y-0.5"
              >
                REVANCHA (R)
              </button>
            )}
            {onExitToMenu && (
              <button
                onClick={onExitToMenu}
                className="flex-1 px-4 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white font-pixel text-[10px] border-2 border-white transition cursor-pointer active:translate-y-0.5"
              >
                MENÚ
              </button>
            )}
          </div>
        ) : (
          onNextRound && (
            <div className="flex justify-end pt-1">
              <button
                onClick={onNextRound}
                className="px-4 py-2 bg-yellow-400 hover:bg-yellow-300 text-black font-pixel text-[9px] border-2 border-white transition cursor-pointer"
              >
                SIGUIENTE RONDA ▶
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
};
