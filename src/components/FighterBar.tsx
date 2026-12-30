// =============================================================
// FighterBar.tsx — HUD Superior de Combate Estilo SUPERFIGHTERS
// Estética arcade industrial: acero oscuro (#0d0f12 / #161a20),
// barra de vida segmentada nítida, acento ámbar (#f59e0b / #fbbf24),
// rojo peligro (#dc2626) solo para vida crítica (<=30%) y KO.
// =============================================================

import React from 'react';
import { WeaponType } from '../game/WeaponData';
import { GrenadeType } from '../game/GrenadeSystem';

export const SHOW_ENERGY_BAR = false;

export interface FighterSlotInfo {
  weaponType?: WeaponType | GrenadeType;
  iconUrl: string;
  ammo?: number;
  count?: number;
  isEmpty?: boolean;
}

export interface FighterBarData {
  id: number;
  name: string;
  color: string;
  portrait?: string;
  health: number;
  maxHealth: number;
  energy?: number;
  isAlive: boolean;
  score: number;
  activeSlot: 'melee' | 'handgun' | 'primary' | 'throwable';
  slots: {
    melee: FighterSlotInfo;
    handgun: FighterSlotInfo;
    primary: FighterSlotInfo;
    throwable: FighterSlotInfo;
  };
}

interface FighterBarProps {
  fighters: FighterBarData[];
  compactMobile?: boolean;
}

export const FighterBar: React.FC<FighterBarProps> = ({ fighters, compactMobile = false }) => {
  if (!fighters || fighters.length === 0) return null;

  const isCompactMode = fighters.length >= 4;

  const renderSlotBox = (
    slotKey: 'melee' | 'handgun' | 'primary' | 'throwable',
    slotInfo: FighterSlotInfo,
    isActive: boolean,
    slotNumber: string
  ) => {
    const empty = slotInfo.isEmpty;
    const hasIcon = Boolean(slotInfo.iconUrl && !empty);

    let counterText: string | null = null;
    if (slotKey === 'handgun' || slotKey === 'primary') {
      if (!empty && slotInfo.ammo !== undefined && slotInfo.ammo >= 0) {
        counterText = slotInfo.ammo.toString().padStart(2, '0');
      }
    } else if (slotKey === 'throwable') {
      if (slotInfo.count !== undefined && slotInfo.count > 0) {
        counterText = slotInfo.count.toString().padStart(2, '0');
      }
    }

    return (
      <div
        key={slotKey}
        className={`relative flex flex-col items-center justify-between border-2 transition-colors duration-100 ${
          compactMobile ? 'w-[22px] h-[22px]' : 'w-[34px] h-[34px]'
        } ${
          isActive
            ? 'bg-[#161a20] border-[#f59e0b] z-10'
            : empty
            ? 'bg-[#090b0e] border-[#2f3640]/70 opacity-60'
            : 'bg-[#090b0e] border-[#2f3640]'
        }`}
        title={`Ranura ${slotNumber}: ${slotKey}`}
      >
        <span
          className={`absolute top-[1px] left-[2px] font-pixel leading-none pointer-events-none ${
            compactMobile ? 'text-[5px]' : 'text-[6px]'
          } ${isActive ? 'text-[#fbbf24]' : 'text-[#6b7280]'}`}
        >
          {slotNumber}
        </span>

        <div
          className={`w-full flex items-center justify-center overflow-hidden ${
            compactMobile ? 'h-[13px] pt-0.5' : 'h-[21px] pt-1'
          }`}
        >
          {hasIcon ? (
            <img
              src={slotInfo.iconUrl}
              alt={slotKey}
              className={`object-contain ${
                compactMobile ? 'max-h-[11px] max-w-[17px]' : 'max-h-[17px] max-w-[26px]'
              }`}
              style={{ imageRendering: 'pixelated' }}
            />
          ) : (
            <div className="w-2 h-[2px] bg-[#2f3640]" />
          )}
        </div>

        <div className="w-full text-center pb-[1px] bg-[#0d0f12] leading-none">
          <span
            className={`font-pixel font-bold tabular-nums ${
              compactMobile ? 'text-[5px]' : 'text-[7px]'
            } ${
              counterText !== null
                ? counterText === '00'
                  ? 'text-[#dc2626]'
                  : 'text-[#fbbf24]'
                : 'text-transparent'
            }`}
          >
            {counterText ?? '--'}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      data-testid="fighter-bar"
      className={`w-full max-w-[1240px] shrink-0 flex items-center justify-between font-pixel overflow-hidden select-none ${
        compactMobile
          ? 'bg-transparent border-0 px-0 py-0 gap-1.5 shadow-none'
          : 'bg-[#0d0f12] border-2 border-[#2f3640] px-2.5 py-1.5 gap-2 shadow-[4px_4px_0_#000]'
      }`}
    >
      {fighters.map((f, idx) => {
        const isPlayer = idx === 0;
        const useCompact = isCompactMode && !isPlayer;
        const hpPercent = Math.max(0, Math.min(100, (f.health / (f.maxHealth || 100)) * 100));
        const isCriticalHp = hpPercent <= 30;
        const isMidHp = hpPercent > 30 && hpPercent <= 60;

        const activeSlotInfo = f.slots[f.activeSlot] || f.slots.melee;

        return (
          <div
            key={f.id}
            className={`flex items-center border-2 transition-colors flex-1 min-w-0 ${
              compactMobile ? 'gap-1.5 px-1.5 py-0.5 bg-[#0d0f12]/90' : 'gap-2 px-2 py-1.5 bg-[#161a20]'
            } ${
              !f.isAlive
                ? 'opacity-45 grayscale border-[#dc2626]'
                : isPlayer
                ? 'border-[#e5e7eb]'
                : 'border-[#2f3640]'
            }`}
            style={{ maxWidth: useCompact ? (compactMobile ? '128px' : '225px') : undefined }}
          >
            {/* Retrato pixelado */}
            <div
              className={`relative shrink-0 border-2 bg-[#090b0e] flex items-center justify-center overflow-hidden ${
                compactMobile ? 'w-6 h-6' : 'w-9 h-9'
              } ${!f.isAlive ? 'border-[#dc2626]' : isPlayer ? 'border-[#f59e0b]' : 'border-[#2f3640]'}`}
            >
              {f.portrait ? (
                <img
                  src={f.portrait}
                  alt={f.name}
                  className="w-full h-full object-cover scale-125 translate-y-1"
                  style={{ imageRendering: 'pixelated' }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[9px] font-bold text-[#e5e7eb]">
                  {f.name.slice(0, 2)}
                </div>
              )}
              {!f.isAlive && (
                <div className="absolute inset-0 bg-[#dc2626]/85 flex items-center justify-center text-[7px] text-white font-black">
                  KO
                </div>
              )}
            </div>

            {/* Columna central: Nombre, barra segmentada y ranuras */}
            <div className="flex flex-col justify-center gap-1 min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1 leading-none">
                <span
                  className={`font-bold truncate tracking-wider uppercase ${
                    compactMobile ? 'text-[7px]' : 'text-[9px]'
                  } ${isPlayer ? 'text-[#fbbf24]' : 'text-[#e5e7eb]'}`}
                  title={f.name}
                >
                  {f.name}
                </span>
                <span
                  className={`text-[#fbbf24] font-bold shrink-0 tabular-nums ${
                    compactMobile ? 'text-[7px]' : 'text-[8px]'
                  }`}
                >
                  ★{f.score}
                </span>
              </div>

              {/* Barra de Vida Segmentada Superfighters + Valor HP separado sin solape */}
              <div className="flex items-center gap-1.5 w-full">
                <div
                  className={`flex-1 bg-[#090b0e] border-2 overflow-hidden relative ${
                    compactMobile ? 'h-2.5' : 'h-3'
                  } ${isCriticalHp ? 'border-[#dc2626]' : 'border-[#2f3640]'}`}
                >
                  <div
                    className={`h-full transition-[width] duration-100 ${
                      isCriticalHp
                        ? 'bg-[#dc2626]'
                        : isMidHp
                        ? 'bg-[#f59e0b]'
                        : 'bg-[#e5e7eb]'
                    }`}
                    style={{ width: `${hpPercent}%` }}
                  />
                  {/* Divisiones verticales pixeladas */}
                  <div className="absolute inset-0 sf-hp-segments pointer-events-none" />
                </div>
                <span
                  className={`shrink-0 font-bold leading-none tabular-nums min-w-[22px] text-right ${
                    compactMobile ? 'text-[6px]' : 'text-[7px]'
                  } ${isCriticalHp ? 'text-[#f87171]' : isMidHp ? 'text-[#fbbf24]' : 'text-[#e5e7eb]'}`}
                >
                  {Math.round(f.health)}
                </span>
              </div>

              {/* Barra de energía opcional */}
              {SHOW_ENERGY_BAR && f.energy !== undefined && (
                <div className="w-full h-1 bg-[#090b0e] border border-[#2f3640] overflow-hidden">
                  <div
                    className="h-full bg-[#fbbf24]"
                    style={{ width: `${Math.max(0, Math.min(100, f.energy))}%` }}
                  />
                </div>
              )}

              {/* Ranuras de armas */}
              {useCompact ? (
                <div className="flex items-center gap-1.5 pt-0.5">
                  <div
                    className="relative flex items-center justify-center w-7 h-5 bg-[#090b0e] border-2 border-[#f59e0b]"
                    title={`Equipada: ${f.activeSlot}`}
                  >
                    {activeSlotInfo.iconUrl ? (
                      <img
                        src={activeSlotInfo.iconUrl}
                        alt="arma"
                        className="max-h-3.5 max-w-5 object-contain"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    ) : (
                      <span className="text-[7px] text-[#9ca3af]">P</span>
                    )}
                  </div>
                  <span className="text-[8px] text-[#fbbf24] font-pixel tabular-nums">
                    {activeSlotInfo.ammo !== undefined && activeSlotInfo.ammo > 0
                      ? `x${activeSlotInfo.ammo}`
                      : activeSlotInfo.count !== undefined && activeSlotInfo.count > 0
                      ? `x${activeSlotInfo.count}`
                      : ''}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1 pt-0.5">
                  {renderSlotBox('melee', f.slots.melee, f.activeSlot === 'melee', 'N')}
                  {(() => {
                    const firearmSlot = !f.slots.primary.isEmpty ? f.slots.primary : f.slots.handgun;
                    const firearmKey = !f.slots.primary.isEmpty ? 'primary' : 'handgun';
                    const isFirearmActive = f.activeSlot === 'primary' || f.activeSlot === 'handgun';
                    return renderSlotBox(firearmKey, firearmSlot, isFirearmActive, 'M');
                  })()}
                  {renderSlotBox('throwable', f.slots.throwable, f.activeSlot === 'throwable', ',')}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default FighterBar;
