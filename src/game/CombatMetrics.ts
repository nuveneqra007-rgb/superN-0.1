// =============================================================
// CombatMetrics.ts — Seguimiento de métricas de combate por ronda/partida,
// rachas del jugador, eventos de Killfeed y cálculo de MVP
// =============================================================

import { BotFaction } from './BotData';
import { WeaponType } from './WeaponData';

export interface FighterCombatStats {
  id: number;
  name: string;
  color: string;
  faction?: BotFaction;
  isPlayer: boolean;
  kills: number;
  deaths: number;
  damageDealt: number;
  damageTaken: number;
  shotsFired: number;
  shotsHit: number;
  meleeHits: number;
  knockdowns: number;
  disarms: number;
  headshots: number;
  parries: number;
  rollDodges: number;
  currentStreak: number;
  bestStreak: number;
  roundsWon: number;
}

export interface KillfeedEntry {
  id: number;
  killerName: string;
  killerColor: string;
  victimName: string;
  victimColor: string;
  weaponLabel: string;
  kind: 'kill' | 'explosion' | 'disarm' | 'fire';
  remainingTicks: number;
}

export interface ScoreboardRow extends FighterCombatStats {
  accuracy: number;
  isMvp: boolean;
}

export interface RoundSummarySnapshot {
  roundNumber: number;
  winnerName: string;
  winnerColor: string;
  mvpId: number | null;
  mvpName: string;
  mvpReason: string;
  rows: ScoreboardRow[];
}

export class CombatMetricsTracker {
  private roundStats = new Map<number, FighterCombatStats>();
  private matchStats = new Map<number, FighterCombatStats>();
  private killfeed: KillfeedEntry[] = [];
  private nextEventId = 1;

  registerFighter(fighter: {
    id: number;
    name: string;
    color: string;
    faction?: BotFaction;
    isPlayer: boolean;
    roundsWon?: number;
  }): void {
    const ensureEntry = (map: Map<number, FighterCombatStats>) => {
      const existing = map.get(fighter.id);
      if (existing) {
        existing.name = fighter.name;
        existing.color = fighter.color;
        existing.faction = fighter.faction;
        if (fighter.roundsWon !== undefined) {
          existing.roundsWon = fighter.roundsWon;
        }
        return;
      }
      map.set(fighter.id, {
        id: fighter.id,
        name: fighter.name,
        color: fighter.color,
        faction: fighter.faction,
        isPlayer: fighter.isPlayer,
        kills: 0,
        deaths: 0,
        damageDealt: 0,
        damageTaken: 0,
        shotsFired: 0,
        shotsHit: 0,
        meleeHits: 0,
        knockdowns: 0,
        disarms: 0,
        headshots: 0,
        parries: 0,
        rollDodges: 0,
        currentStreak: 0,
        bestStreak: 0,
        roundsWon: fighter.roundsWon ?? 0,
      });
    };

    ensureEntry(this.roundStats);
    ensureEntry(this.matchStats);
  }

  resetRound(): void {
    const preservedMeta = Array.from(this.matchStats.values()).map((s) => ({
      id: s.id,
      name: s.name,
      color: s.color,
      faction: s.faction,
      isPlayer: s.isPlayer,
      roundsWon: s.roundsWon,
    }));
    this.roundStats.clear();
    for (const f of preservedMeta) {
      this.registerFighter(f);
    }
    this.killfeed = [];
  }

  resetMatch(): void {
    this.roundStats.clear();
    this.matchStats.clear();
    this.killfeed = [];
  }

  recordShotFired(shooterId: number, pellets: number = 1): void {
    const count = Math.max(1, pellets);
    for (const map of [this.roundStats, this.matchStats]) {
      const st = map.get(shooterId);
      if (st) st.shotsFired += count;
    }
  }

  recordHit(params: {
    attackerId?: number;
    victimId: number;
    damage: number;
    isProjectile: boolean;
    isMelee: boolean;
    causedKnockdown: boolean;
    causedDeath: boolean;
    weaponLabel?: string;
    kind?: 'kill' | 'explosion' | 'disarm' | 'fire';
  }): void {
    const dmg = Math.max(0, Math.round(params.damage));

    for (const map of [this.roundStats, this.matchStats]) {
      const victim = map.get(params.victimId);
      if (victim) {
        victim.damageTaken += dmg;
        if (params.causedDeath) {
          victim.deaths += 1;
          victim.currentStreak = 0;
        }
      }

      if (params.attackerId !== undefined && params.attackerId !== params.victimId) {
        const attacker = map.get(params.attackerId);
        if (attacker) {
          attacker.damageDealt += dmg;
          if (params.isProjectile) attacker.shotsHit += 1;
          if (params.isMelee) attacker.meleeHits += 1;
          if (params.causedKnockdown) attacker.knockdowns += 1;
          if (params.causedDeath) attacker.kills += 1;

          // Racha de impactos/bajas encadenadas
          if (dmg >= 4) {
            attacker.currentStreak += 1;
            if (attacker.currentStreak > attacker.bestStreak) {
              attacker.bestStreak = attacker.currentStreak;
            }
          }
        }
      }
    }

    if (params.causedDeath) {
      const killer = params.attackerId !== undefined ? this.roundStats.get(params.attackerId) : undefined;
      const victim = this.roundStats.get(params.victimId);
      if (victim) {
        this.pushKillfeed({
          killerName: killer && killer.id !== victim.id ? killer.name : 'ARENA',
          killerColor: killer && killer.id !== victim.id ? killer.color : '#f59e0b',
          victimName: victim.name,
          victimColor: victim.color,
          weaponLabel: params.weaponLabel || 'ELIMINACIÓN',
          kind: params.kind || 'kill',
        });
      }
    }
  }

  recordDisarm(attackerId: number | undefined, victimId: number): void {
    const victim = this.roundStats.get(victimId);
    const attacker = attackerId !== undefined ? this.roundStats.get(attackerId) : undefined;
    if (attacker) {
      for (const map of [this.roundStats, this.matchStats]) {
        const st = map.get(attacker.id);
        if (st) st.disarms += 1;
      }
    }
    if (victim && attacker) {
      this.pushKillfeed({
        killerName: attacker.name,
        killerColor: attacker.color,
        victimName: victim.name,
        victimColor: victim.color,
        weaponLabel: 'DESARME',
        kind: 'disarm',
      });
    }
  }

  recordHeadshot(attackerId?: number): void {
    if (attackerId === undefined) return;
    const r = this.roundStats.get(attackerId);
    if (r) r.headshots += 1;
    const m = this.matchStats.get(attackerId);
    if (m) m.headshots += 1;
  }

  recordParry(fighterId: number): void {
    const r = this.roundStats.get(fighterId);
    if (r) r.parries += 1;
    const m = this.matchStats.get(fighterId);
    if (m) m.parries += 1;
  }

  recordRollDodge(fighterId: number): void {
    const r = this.roundStats.get(fighterId);
    if (r) r.rollDodges += 1;
    const m = this.matchStats.get(fighterId);
    if (m) m.rollDodges += 1;
  }

  recordRoundWin(winnerId: number): void {
    const m = this.matchStats.get(winnerId);
    if (m) m.roundsWon += 1;
    const r = this.roundStats.get(winnerId);
    if (r) r.roundsWon += 1;
  }

  pushKillfeed(entry: Omit<KillfeedEntry, 'id' | 'remainingTicks'>): void {
    this.killfeed.unshift({
      ...entry,
      id: this.nextEventId++,
      remainingTicks: 240,
    });
    if (this.killfeed.length > 3) {
      this.killfeed.length = 3;
    }
  }

  tickKillfeed(): void {
    for (let i = this.killfeed.length - 1; i >= 0; i--) {
      this.killfeed[i].remainingTicks--;
      if (this.killfeed[i].remainingTicks <= 0) {
        this.killfeed.splice(i, 1);
      }
    }
  }

  getKillfeed(): KillfeedEntry[] {
    return this.killfeed.map((k) => ({ ...k }));
  }

  getFighterStreak(fighterId: number): number {
    return this.roundStats.get(fighterId)?.currentStreak ?? 0;
  }

  getFighterDamage(fighterId: number): number {
    return this.roundStats.get(fighterId)?.damageDealt ?? 0;
  }

  buildSummary(
    scope: 'round' | 'match',
    roundNumber: number,
    winnerName: string,
    winnerColor: string
  ): RoundSummarySnapshot {
    const source = scope === 'round' ? this.roundStats : this.matchStats;
    const list = Array.from(source.values());

    let mvp: FighterCombatStats | null = null;
    let mvpScore = -1;
    for (const st of list) {
      const composite = st.kills * 120 + st.damageDealt + st.knockdowns * 20 + st.roundsWon * 100;
      if (composite > mvpScore) {
        mvpScore = composite;
        mvp = st;
      }
    }

    let mvpReason = 'Mayor impacto en combate';
    if (mvp) {
      if (mvp.kills >= 2) mvpReason = `${mvp.kills} bajas · ${mvp.damageDealt} daño`;
      else if (mvp.damageDealt > 0) mvpReason = `${mvp.damageDealt} daño infligido`;
      else if (mvp.roundsWon > 0) mvpReason = `${mvp.roundsWon} rondas ganadas`;
    }

    const rows: ScoreboardRow[] = list
      .map((st) => ({
        ...st,
        accuracy: st.shotsFired > 0 ? Math.min(100, Math.round((st.shotsHit / st.shotsFired) * 100)) : 0,
        isMvp: mvp !== null && st.id === mvp.id,
      }))
      .sort((a, b) => {
        if (b.roundsWon !== a.roundsWon) return b.roundsWon - a.roundsWon;
        if (b.kills !== a.kills) return b.kills - a.kills;
        return b.damageDealt - a.damageDealt;
      });

    return {
      roundNumber,
      winnerName,
      winnerColor,
      mvpId: mvp?.id ?? null,
      mvpName: mvp?.name ?? '—',
      mvpReason,
      rows,
    };
  }
}

export function formatWeaponKillLabel(weaponType?: WeaponType): string {
  if (!weaponType || weaponType === WeaponType.Fists) return 'PUÑOS';
  return weaponType.toUpperCase();
}
