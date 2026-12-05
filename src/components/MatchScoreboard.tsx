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
          <div className="bg-[#0d0f12]/90 border-2 border-[#f59e0b] px-2 py-1 flex items-center gap-2 shadow-[3px_3px_0_#000]">
            <span className="text-[8px] text-[#fbbf24] font-bold tracking-wider uppercase tabular-nums">
              RACHA x{playerStreak}
            </span>
            <span className="text-[8px] text-[#6b7280]">·</span>
            <span className="text-[8px] text-[#e5e7eb] tabular-nums">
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
              className="bg-[#0d0f12]/90 border-2 border-[#2f3640] px-2 py-0.5 text-[7px] flex items-center gap-1.5 shadow-[2px_2px_0_#000]"
            >
              <span className="font-bold truncate max-w-[76px] text-[#fbbf24]">
                {ev.killerName}
              </span>
              <span className="text-[#9ca3af] uppercase">[{ev.weaponLabel}]</span>
              <span className="font-bold truncate max-w-[76px] text-[#dc2626]">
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
        useFixed ? 'fixed inset-0 z-50 bg-black/88' : 'absolute inset-0 z-30 bg-black/80'
      } flex items-center justify-center p-2 sm:p-4 font-pixel`}
    >
      <div className="border-2 border-[#e5e7eb] bg-[#161a20] p-3 sm:p-5 flex flex-col gap-2.5 sm:gap-3 max-w-xl w-full max-h-[92dvh] overflow-y-auto shadow-[4px_4px_0_#000]">
        {/* Cabecera */}
        <div className="flex flex-col items-center text-center border-b-2 border-[#2f3640] pb-2.5 gap-1">
          <span className="text-[8px] text-[#9ca3af] tracking-widest uppercase">
            {isMatch ? 'RESUMEN FINAL DE PARTIDA' : `FIN DE RONDA ${summary.roundNumber}`}
          </span>
          <h2 className="text-base sm:text-xl font-black tracking-wider text-[#fbbf24] leading-tight uppercase">
            {isMatch ? matchHeadline || summary.winnerName : summary.winnerName}
          </h2>
          <p className="text-[9px] text-[#e5e7eb] tabular-nums">
            MARCADOR: {p1Score} - {botScore}
          </p>
        </div>

        {/* Destacado MVP */}
        <div className="bg-[#0d0f12] border-2 border-[#f59e0b] px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-1.5 py-0.5 bg-[#f59e0b] text-[#0d0f12] text-[8px] font-black tracking-wider shrink-0">
              MVP
            </span>
            <span className="text-[9px] sm:text-[10px] text-[#e5e7eb] font-bold truncate">
              {summary.mvpName}
            </span>
          </div>
          <span className="text-[8px] sm:text-[9px] text-[#fbbf24] tabular-nums shrink-0">
            {summary.mvpReason}
          </span>
        </div>

        {/* Tabla de métricas por luchador */}
        <div className="w-full overflow-x-auto border-2 border-[#2f3640] bg-[#090b0e]">
          <table className="w-full text-left border-collapse text-[8px] sm:text-[9px] tabular-nums">
            <thead>
              <tr className="border-b-2 border-[#2f3640] text-[#9ca3af] bg-[#0d0f12]">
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
                  className={`border-b border-[#2f3640] last:border-b-0 ${
                    row.isPlayer ? 'bg-[#161a20]' : 'bg-transparent'
                  }`}
                >
                  <td className="py-1.5 px-2 font-bold">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="inline-block w-2 h-2 shrink-0 border border-[#0d0f12]"
                        style={{ backgroundColor: row.isPlayer ? '#f59e0b' : '#9ca3af' }}
                      />
                      <span
                        className={`truncate max-w-[135px] ${
                          row.isPlayer ? 'text-[#fbbf24]' : 'text-[#e5e7eb]'
                        }`}
                      >
                        {row.name}
                      </span>
                      {row.isMvp && (
                        <span className="text-[#fbbf24] text-[7px] shrink-0">★</span>
                      )}
                    </div>
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-[#fbbf24] font-bold">{row.roundsWon}</td>
                  <td className="py-1.5 px-1.5 text-right text-[#e5e7eb]">{row.kills}</td>
                  <td className="py-1.5 px-1.5 text-right text-[#d1d5db]">{row.damageDealt}</td>
                  <td className="py-1.5 px-1.5 text-right text-[#9ca3af]">{row.accuracy}%</td>
                  <td className="py-1.5 px-2 text-right text-[#9ca3af]">{row.knockdowns}</td>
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
                type="button"
                onClick={onRematch}
                className="flex-1 px-4 py-2.5 bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0d0f12] font-black font-pixel text-[10px] border-2 border-[#e5e7eb] shadow-[3px_3px_0_#000] transition-colors duration-100 cursor-pointer active:translate-y-[2px]"
              >
                REVANCHA (R)
              </button>
            )}
            {onExitToMenu && (
              <button
                type="button"
                onClick={onExitToMenu}
                className="flex-1 px-4 py-2.5 bg-[#0d0f12] hover:bg-[#e5e7eb] hover:text-[#0d0f12] text-[#e5e7eb] font-pixel text-[10px] border-2 border-[#e5e7eb] shadow-[3px_3px_0_#000] transition-colors duration-100 cursor-pointer active:translate-y-[2px]"
              >
                MENÚ
              </button>
            )}
          </div>
        ) : (
          onNextRound && (
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onNextRound}
                className="px-4 py-2 bg-[#f59e0b] hover:bg-[#fbbf24] text-[#0d0f12] font-black font-pixel text-[9px] border-2 border-[#e5e7eb] shadow-[3px_3px_0_#000] transition-colors duration-100 cursor-pointer active:translate-y-[2px]"
              >
                SIGUIENTE RONDA ►
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
};
