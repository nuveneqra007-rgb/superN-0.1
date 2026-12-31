// =============================================================
// ClothSecondaryMotion.ts — Motor de Tela Verlet 2D Pixel-Locked (Subfase 3C)
//
// Invariantes estrictas:
//  - 100 % puro y determinista (testeable en Node sin DOM).
//  - CERO asignaciones de memoria en rutas calientes (stepInto / render).
//  - CERO ctx.shadowBlur / ctx.filter.
//  - Solo se simula y dibuja en calidad 'tactical' y 'ultra' (0 coste en 'classic').
//  - Se dibuja estrictamente en worldCtx ('back' antes del peleador, 'front' después),
//    NUNCA en fighterCtx para no contaminar el rim-light Sobel de WebGL2 Ultra.
// =============================================================

export const CLOTH_MAX_SLOTS = 24;
export const CLOTH_MAX_STRANDS = 2;
export const CLOTH_MAX_NODES = 5;
export const CLOTH_TELEPORT_THRESHOLD_PX = 60;

export type ClothLayer = 'back' | 'front';
export type ClothAnchorPart = 'head' | 'torso';

export interface BiomeWindProfile {
  readonly worldId: string;
  readonly baseX: number;
  readonly gustAmpX: number;
  readonly gustFreqHz: number;
  readonly baseY: number;
  readonly turbAmpY: number;
}

export const BIOME_WIND_PROFILES: Readonly<Record<string, BiomeWindProfile>> = Object.freeze({
  classic: Object.freeze({
    worldId: 'classic',
    baseX: 16,
    gustAmpX: 6,
    gustFreqHz: 0.35,
    baseY: 0,
    turbAmpY: 2,
  }),
  puerto: Object.freeze({
    worldId: 'puerto',
    baseX: -68,
    gustAmpX: 18,
    gustFreqHz: 0.55,
    baseY: 4,
    turbAmpY: 8,
  }),
  fundicion: Object.freeze({
    worldId: 'fundicion',
    baseX: 18,
    gustAmpX: 10,
    gustFreqHz: 0.85,
    baseY: -56,
    turbAmpY: 18,
  }),
  cyberpunk: Object.freeze({
    worldId: 'cyberpunk',
    baseX: -36,
    gustAmpX: 14,
    gustFreqHz: 0.62,
    baseY: 6,
    turbAmpY: 6,
  }),
  toxico: Object.freeze({
    worldId: 'toxico',
    baseX: 24,
    gustAmpX: 12,
    gustFreqHz: 0.42,
    baseY: -14,
    turbAmpY: 8,
  }),
  foso: Object.freeze({
    worldId: 'foso',
    baseX: 14,
    gustAmpX: 6,
    gustFreqHz: 0.28,
    baseY: 3,
    turbAmpY: 3,
  }),
  azotea: Object.freeze({
    worldId: 'azotea',
    baseX: -130,
    gustAmpX: 28,
    gustFreqHz: 0.72,
    baseY: -8,
    turbAmpY: 14,
  }),
  training: Object.freeze({
    worldId: 'training',
    baseX: 0,
    gustAmpX: 0,
    gustFreqHz: 0,
    baseY: 0,
    turbAmpY: 0,
  }),
});

export interface BiomeWindSample {
  wx: number;
  wy: number;
}

export function getBiomeWind(
  worldId: string,
  timeSec: number,
  out: BiomeWindSample
): BiomeWindSample {
  let profile = worldId ? BIOME_WIND_PROFILES[worldId] : undefined;
  if (!profile && worldId) {
    profile = BIOME_WIND_PROFILES[worldId.trim().toLowerCase()];
  }
  if (!profile) {
    profile = BIOME_WIND_PROFILES.classic;
  }
  if (profile.gustFreqHz <= 0 && profile.baseX === 0 && profile.baseY === 0) {
    out.wx = 0;
    out.wy = 0;
    return out;
  }
  const t = Number.isFinite(timeSec) ? timeSec : 0;
  const omega = profile.gustFreqHz * Math.PI * 2;
  const gust = Math.sin(t * omega) * 0.7 + Math.sin(t * omega * 1.73 + 1.1) * 0.3;
  const turb = Math.cos(t * omega * 1.37 + 0.6);
  out.wx = profile.baseX + profile.gustAmpX * gust;
  out.wy = profile.baseY + profile.turbAmpY * turb;
  return out;
}

export interface ClothStrandConfig {
  readonly anchorPart: ClothAnchorPart;
  readonly anchorOffsetX: number;
  readonly anchorOffsetY: number;
  readonly nodeCount: number;
  readonly segLenPx: number;
  readonly widthStartPx: number;
  readonly widthEndPx: number;
  readonly gravity: number;
  readonly drag: number;
  readonly damping: number;
  readonly windScale: number;
  readonly colorPrimary: string;
  readonly colorSecondary: string;
  readonly colorTip?: string;
  readonly outlineColor: string;
}

export interface ClothProfile {
  readonly slug: string;
  readonly layer: ClothLayer;
  readonly strands: readonly ClothStrandConfig[];
}

export const CLOTH_PROFILES: Readonly<Record<string, ClothProfile>> = Object.freeze({
  ninja: Object.freeze({
    slug: 'ninja',
    layer: 'back',
    strands: Object.freeze([
      Object.freeze({
        anchorPart: 'head',
        anchorOffsetX: -5,
        anchorOffsetY: -22,
        nodeCount: 5,
        segLenPx: 4.6,
        widthStartPx: 4,
        widthEndPx: 2,
        gravity: 240,
        drag: 3.1,
        damping: 0.91,
        windScale: 1.15,
        colorPrimary: '#dc2626',
        colorSecondary: '#991b1b',
        outlineColor: '#09090b',
      }),
      Object.freeze({
        anchorPart: 'torso',
        anchorOffsetX: -4,
        anchorOffsetY: 3,
        nodeCount: 4,
        segLenPx: 4.2,
        widthStartPx: 3,
        widthEndPx: 2,
        gravity: 290,
        drag: 2.6,
        damping: 0.9,
        windScale: 0.95,
        colorPrimary: '#991b1b',
        colorSecondary: '#dc2626',
        outlineColor: '#09090b',
      }),
    ]),
  }),
  gymrat: Object.freeze({
    slug: 'gymrat',
    layer: 'back',
    strands: Object.freeze([
      Object.freeze({
        anchorPart: 'torso',
        anchorOffsetX: -7,
        anchorOffsetY: 4,
        nodeCount: 4,
        segLenPx: 4.4,
        widthStartPx: 4,
        widthEndPx: 3,
        gravity: 340,
        drag: 2.2,
        damping: 0.88,
        windScale: 0.8,
        colorPrimary: '#e2e8f0',
        colorSecondary: '#94a3b8',
        outlineColor: '#09090b',
      }),
    ]),
  }),
  santaclo: Object.freeze({
    slug: 'santaclo',
    layer: 'back',
    strands: Object.freeze([
      Object.freeze({
        anchorPart: 'head',
        anchorOffsetX: -6,
        anchorOffsetY: -18,
        nodeCount: 5,
        segLenPx: 4.4,
        widthStartPx: 4,
        widthEndPx: 3,
        gravity: 265,
        drag: 2.8,
        damping: 0.9,
        windScale: 1.05,
        colorPrimary: '#dc2626',
        colorSecondary: '#b91c1c',
        colorTip: '#f8fafc',
        outlineColor: '#09090b',
      }),
    ]),
  }),
  mutant: Object.freeze({
    slug: 'mutant',
    layer: 'back',
    strands: Object.freeze([
      Object.freeze({
        anchorPart: 'torso',
        anchorOffsetX: -8,
        anchorOffsetY: 2,
        nodeCount: 5,
        segLenPx: 4.6,
        widthStartPx: 4,
        widthEndPx: 2,
        gravity: 310,
        drag: 2.5,
        damping: 0.89,
        windScale: 0.92,
        colorPrimary: '#cbd5e1',
        colorSecondary: '#64748b',
        colorTip: '#4d7c0f',
        outlineColor: '#09090b',
      }),
      Object.freeze({
        anchorPart: 'torso',
        anchorOffsetX: -5,
        anchorOffsetY: 5,
        nodeCount: 4,
        segLenPx: 4.2,
        widthStartPx: 3,
        widthEndPx: 2,
        gravity: 325,
        drag: 2.3,
        damping: 0.88,
        windScale: 0.85,
        colorPrimary: '#94a3b8',
        colorSecondary: '#64748b',
        colorTip: '#4d7c0f',
        outlineColor: '#09090b',
      }),
    ]),
  }),
  agent: Object.freeze({
    slug: 'agent',
    layer: 'front',
    strands: Object.freeze([
      Object.freeze({
        anchorPart: 'torso',
        anchorOffsetX: 3,
        anchorOffsetY: -12,
        nodeCount: 4,
        segLenPx: 3.8,
        widthStartPx: 3,
        widthEndPx: 2,
        gravity: 320,
        drag: 2.4,
        damping: 0.89,
        windScale: 0.85,
        colorPrimary: '#dc2626',
        colorSecondary: '#991b1b',
        outlineColor: '#09090b',
      }),
    ]),
  }),
  assassin: Object.freeze({
    slug: 'assassin',
    layer: 'back',
    strands: Object.freeze([
      Object.freeze({
        anchorPart: 'head',
        anchorOffsetX: -5,
        anchorOffsetY: -21,
        nodeCount: 5,
        segLenPx: 4.8,
        widthStartPx: 4,
        widthEndPx: 2,
        gravity: 225,
        drag: 3.2,
        damping: 0.92,
        windScale: 1.2,
        colorPrimary: '#334155',
        colorSecondary: '#1e293b',
        outlineColor: '#09090b',
      }),
    ]),
  }),
  cowboy: Object.freeze({
    slug: 'cowboy',
    layer: 'back',
    strands: Object.freeze([
      Object.freeze({
        anchorPart: 'head',
        anchorOffsetX: -5,
        anchorOffsetY: -17,
        nodeCount: 4,
        segLenPx: 4.1,
        widthStartPx: 3,
        widthEndPx: 2,
        gravity: 255,
        drag: 2.9,
        damping: 0.9,
        windScale: 1.1,
        colorPrimary: '#dc2626',
        colorSecondary: '#991b1b',
        outlineColor: '#09090b',
      }),
      Object.freeze({
        anchorPart: 'head',
        anchorOffsetX: -3,
        anchorOffsetY: -15,
        nodeCount: 4,
        segLenPx: 3.7,
        widthStartPx: 3,
        widthEndPx: 2,
        gravity: 270,
        drag: 2.7,
        damping: 0.9,
        windScale: 1.0,
        colorPrimary: '#991b1b',
        colorSecondary: '#dc2626',
        outlineColor: '#09090b',
      }),
    ]),
  }),
  berserker: Object.freeze({
    slug: 'berserker',
    layer: 'back',
    strands: Object.freeze([
      Object.freeze({
        anchorPart: 'torso',
        anchorOffsetX: -8,
        anchorOffsetY: -2,
        nodeCount: 5,
        segLenPx: 4.7,
        widthStartPx: 4,
        widthEndPx: 2,
        gravity: 295,
        drag: 2.6,
        damping: 0.9,
        windScale: 1.0,
        colorPrimary: '#b91c1c',
        colorSecondary: '#d97706',
        outlineColor: '#09090b',
      }),
      Object.freeze({
        anchorPart: 'torso',
        anchorOffsetX: -5,
        anchorOffsetY: 3,
        nodeCount: 4,
        segLenPx: 4.3,
        widthStartPx: 3,
        widthEndPx: 2,
        gravity: 315,
        drag: 2.4,
        damping: 0.89,
        windScale: 0.92,
        colorPrimary: '#d97706',
        colorSecondary: '#b91c1c',
        outlineColor: '#09090b',
      }),
    ]),
  }),
});

export function getClothProfile(slug: string | null | undefined): ClothProfile | null {
  if (!slug) return null;
  const direct = CLOTH_PROFILES[slug];
  if (direct !== undefined) return direct;
  return CLOTH_PROFILES[slug.trim().toLowerCase()] ?? null;
}

export interface StepClothInput {
  id: number;
  slug: string;
  worldId: string;
  worldTick: number;
  dtSec: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingRight: boolean;
  isAlive: boolean;
  isRolling: boolean;
  groundY: number;
  liveHeadDx: number;
  liveHeadDy: number;
  liveTorsoDx: number;
  liveTorsoDy: number;
}

export interface ClothFighterSlot {
  id: number;
  active: boolean;
  initialized: boolean;
  slug: string;
  profile: ClothProfile | null;
  lastFighterX: number;
  lastFighterY: number;
  facingRight: boolean;
  isAlive: boolean;
  strandCount: number;
  readonly nodeCounts: Uint8Array;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly prevX: Float32Array;
  readonly prevY: Float32Array;
}

function createEmptyClothSlot(): ClothFighterSlot {
  const bufLen = CLOTH_MAX_STRANDS * CLOTH_MAX_NODES;
  return {
    id: -1,
    active: false,
    initialized: false,
    slug: '',
    profile: null,
    lastFighterX: 0,
    lastFighterY: 0,
    facingRight: true,
    isAlive: true,
    strandCount: 0,
    nodeCounts: new Uint8Array(CLOTH_MAX_STRANDS),
    x: new Float32Array(bufLen),
    y: new Float32Array(bufLen),
    prevX: new Float32Array(bufLen),
    prevY: new Float32Array(bufLen),
  };
}

function clampFinite(v: number, fallback: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return fallback;
  if (v < min) return min;
  if (v > max) return max;
  return v;
}

export class ClothSecondaryMotionStore {
  private readonly slots: ClothFighterSlot[];
  private slotCount = 0;
  private readonly windScratch: BiomeWindSample = { wx: 0, wy: 0 };

  constructor() {
    this.slots = new Array<ClothFighterSlot>(CLOTH_MAX_SLOTS);
    for (let i = 0; i < CLOTH_MAX_SLOTS; i++) {
      this.slots[i] = createEmptyClothSlot();
    }
  }

  public reset(): void {
    for (let i = 0; i < this.slotCount; i++) {
      const s = this.slots[i];
      s.id = -1;
      s.active = false;
      s.initialized = false;
      s.slug = '';
      s.profile = null;
      s.strandCount = 0;
      s.nodeCounts[0] = 0;
      s.nodeCounts[1] = 0;
    }
    this.slotCount = 0;
  }

  public getSlotCount(): number {
    return this.slotCount;
  }

  public getSlotByIndex(index: number): ClothFighterSlot | null {
    if (index < 0 || index >= this.slotCount) return null;
    return this.slots[index];
  }

  public getSlot(fighterId: number): ClothFighterSlot | null {
    for (let i = 0; i < this.slotCount; i++) {
      const s = this.slots[i];
      if (s.id === fighterId && s.active) return s;
    }
    return null;
  }

  private getOrCreateSlot(fighterId: number): ClothFighterSlot | null {
    for (let i = 0; i < this.slotCount; i++) {
      if (this.slots[i].id === fighterId) {
        return this.slots[i];
      }
    }
    if (this.slotCount >= CLOTH_MAX_SLOTS) return null;
    const slot = this.slots[this.slotCount++];
    slot.id = fighterId;
    slot.active = true;
    slot.initialized = false;
    return slot;
  }

  public stepInto(input: StepClothInput): ClothFighterSlot | null {
    const profile = getClothProfile(input.slug);
    if (!profile) {
      const existing = this.getSlot(input.id);
      if (existing) {
        existing.active = false;
        existing.profile = null;
        existing.strandCount = 0;
      }
      return null;
    }

    const slot = this.getOrCreateSlot(input.id);
    if (!slot) return null;

    const dt = clampFinite(input.dtSec, 1 / 60, 1 / 240, 1 / 30);
    const dt2 = dt * dt;
    const timeSec = (Number.isFinite(input.worldTick) ? input.worldTick : 0) / 60;
    const dir = input.facingRight ? 1 : -1;
    const fx = Number.isFinite(input.x) ? input.x : 0;
    const fy = Number.isFinite(input.y) ? input.y : 0;
    const vx = clampFinite(input.vx, 0, -900, 900);
    const vy = clampFinite(input.vy, 0, -900, 900);
    const groundY = Number.isFinite(input.groundY) ? input.groundY : fy + 36;
    const floorY = groundY - 1;
    const headDx = clampFinite(input.liveHeadDx, 0, -40, 40);
    const headDy = clampFinite(input.liveHeadDy, 0, -40, 40);
    const torsoDx = clampFinite(input.liveTorsoDx, 0, -40, 40);
    const torsoDy = clampFinite(input.liveTorsoDy, 0, -40, 40);

    const dxMove = fx - slot.lastFighterX;
    const dyMove = fy - slot.lastFighterY;
    const jumpedFar =
      !slot.initialized ||
      slot.slug !== profile.slug ||
      dxMove * dxMove + dyMove * dyMove > CLOTH_TELEPORT_THRESHOLD_PX * CLOTH_TELEPORT_THRESHOLD_PX;

    slot.active = true;
    slot.slug = profile.slug;
    slot.profile = profile;
    slot.facingRight = input.facingRight;
    slot.isAlive = input.isAlive;
    slot.lastFighterX = fx;
    slot.lastFighterY = fy;

    const strands = profile.strands;
    const strandCount = Math.min(CLOTH_MAX_STRANDS, strands.length);
    slot.strandCount = strandCount;

    getBiomeWind(input.worldId, timeSec, this.windScratch);
    const windX = this.windScratch.wx;
    const windY = this.windScratch.wy;

    const xs = slot.x;
    const ys = slot.y;
    const pxs = slot.prevX;
    const pys = slot.prevY;

    for (let sIdx = 0; sIdx < strandCount; sIdx++) {
      const cfg = strands[sIdx];
      const n = Math.min(CLOTH_MAX_NODES, Math.max(2, cfg.nodeCount));
      slot.nodeCounts[sIdx] = n;
      const base = sIdx * CLOTH_MAX_NODES;

      const liveDx = cfg.anchorPart === 'head' ? headDx : torsoDx;
      const liveDy = cfg.anchorPart === 'head' ? headDy : torsoDy;
      let ax = fx + dir * cfg.anchorOffsetX + liveDx;
      let ay = fy + cfg.anchorOffsetY + liveDy;
      if (!input.isAlive) {
        // Al caer KO, acercar el ancla al plano del suelo para drapeado natural
        const koAnchorX = fx - dir * 16 + dir * cfg.anchorOffsetX * 0.4;
        const koAnchorY = Math.min(floorY - 3, groundY - 7);
        ax = koAnchorX;
        ay = koAnchorY;
      } else if (ay > floorY - 2) {
        ay = floorY - 2;
      }

      if (jumpedFar) {
        const trailDir = profile.layer === 'front' ? dir * 0.25 : -dir * 0.85;
        for (let i = 0; i < n; i++) {
          const idx = base + i;
          const nx = ax + trailDir * i * cfg.segLenPx;
          let ny = ay + i * cfg.segLenPx * (profile.layer === 'front' ? 0.92 : 0.45);
          if (ny > floorY) ny = floorY;
          xs[idx] = nx;
          ys[idx] = ny;
          pxs[idx] = nx;
          pys[idx] = ny;
        }
        continue;
      }

      // Si el ancla salta bruscamente (p. ej. transición KO al suelo), trasladar la cadena para evitar estiramiento
      const anchorShiftX = ax - xs[base];
      const anchorShiftY = ay - ys[base];
      if (anchorShiftX * anchorShiftX + anchorShiftY * anchorShiftY > (cfg.segLenPx * 3) * (cfg.segLenPx * 3)) {
        for (let i = 1; i < n; i++) {
          const idx = base + i;
          xs[idx] += anchorShiftX;
          ys[idx] = Math.min(floorY, ys[idx] + anchorShiftY);
          pxs[idx] = xs[idx];
          pys[idx] = ys[idx];
        }
      }

      // Pin node 0 al ancla real del cuerpo
      xs[base] = ax;
      ys[base] = ay;
      pxs[base] = ax;
      pys[base] = ay;

      const dragAx = -vx * cfg.drag;
      const dragAy = -vy * cfg.drag * 0.35;
      const rollDamp = input.isRolling ? 0.72 : input.isAlive ? 1.0 : 0.76;
      const damp = cfg.damping * rollDamp;
      const speedMag = Math.abs(vx) + Math.abs(windX);
      const flutterAmp = input.isAlive && !input.isRolling ? Math.min(48, speedMag * 0.28) : 0;

      for (let i = 1; i < n; i++) {
        const idx = base + i;
        const cx = xs[idx];
        const cy = ys[idx];
        const px = pxs[idx];
        const py = pys[idx];

        const vxStep = clampFinite((cx - px) * damp, 0, -18, 18);
        const vyStep = clampFinite((cy - py) * damp, 0, -18, 18);

        const flutterY =
          flutterAmp > 0.5
            ? Math.sin(timeSec * 8.2 + i * 1.25 + slot.id * 0.73 + sIdx * 1.9) * flutterAmp
            : 0;
        const effWindScale = input.isAlive ? cfg.windScale : cfg.windScale * 0.22;
        const accX = windX * effWindScale + (input.isAlive ? dragAx : 0);
        const accY = cfg.gravity + windY * effWindScale + (input.isAlive ? dragAy : 0) + flutterY;

        let nx = cx + vxStep + accX * dt2;
        let ny = cy + vyStep + accY * dt2;

        if (input.isRolling) {
          // Recoger la tela hacia el cuerpo durante el giro del Roll
          nx += (ax - nx) * 0.22;
          ny += (ay - ny) * 0.22;
        }

        if (!Number.isFinite(nx) || !Number.isFinite(ny)) {
          nx = ax - dir * i * cfg.segLenPx * 0.7;
          ny = Math.min(floorY, ay + i * cfg.segLenPx * 0.5);
        }

        pxs[idx] = cx;
        pys[idx] = cy;
        xs[idx] = nx;
        ys[idx] = ny > floorY ? floorY : ny;
      }

      // Relajación de restricciones de distancia (2 iteraciones + proyección forward exacta)
      const segLen = cfg.segLenPx;
      for (let iter = 0; iter < 2; iter++) {
        xs[base] = ax;
        ys[base] = ay;
        for (let i = 1; i < n; i++) {
          const iPrev = base + i - 1;
          const iCurr = base + i;
          const dx = xs[iCurr] - xs[iPrev];
          const dy = ys[iCurr] - ys[iPrev];
          const distSq = dx * dx + dy * dy;
          if (distSq < 1e-6) {
            xs[iCurr] = xs[iPrev] - dir * segLen * 0.5;
            ys[iCurr] = Math.min(floorY, ys[iPrev] + segLen * 0.86);
            continue;
          }
          const dist = Math.sqrt(distSq);
          const diff = (dist - segLen) / dist;
          if (i === 1) {
            xs[iCurr] -= dx * diff;
            ys[iCurr] -= dy * diff;
          } else {
            xs[iPrev] += dx * diff * 0.35;
            ys[iPrev] += dy * diff * 0.35;
            xs[iCurr] -= dx * diff * 0.65;
            ys[iCurr] -= dy * diff * 0.65;
          }
          if (ys[iPrev] > floorY) ys[iPrev] = floorY;
          if (ys[iCurr] > floorY) ys[iCurr] = floorY;
        }
      }

      // Proyección forward final con pivote fijo en nodo 0 para garantizar longitud ±0.2 px incluso junto al suelo
      xs[base] = ax;
      ys[base] = ay;
      for (let i = 1; i < n; i++) {
        const iPrev = base + i - 1;
        const iCurr = base + i;
        let dx = xs[iCurr] - xs[iPrev];
        let dy = ys[iCurr] - ys[iPrev];
        const distSq = dx * dx + dy * dy;
        if (distSq < 1e-8) {
          dx = -dir;
          dy = 0;
        } else {
          const invDist = 1 / Math.sqrt(distSq);
          dx *= invDist;
          dy *= invDist;
        }
        let nx = xs[iPrev] + dx * segLen;
        let ny = ys[iPrev] + dy * segLen;
        if (ny > floorY) {
          ny = floorY;
          const remY = ny - ys[iPrev];
          const horizSq = segLen * segLen - remY * remY;
          const horiz = horizSq > 0 ? Math.sqrt(horizSq) : 0;
          const signX = dx >= 0 ? 1 : -1;
          nx = xs[iPrev] + signX * horiz;
        }
        xs[iCurr] = nx;
        ys[iCurr] = ny;
      }
    }

    slot.initialized = true;
    return slot;
  }
}

/**
 * Renderiza toda la tela Verlet 2D pixel-locked de una capa ('back' o 'front') en worldCtx.
 * CERO allocations, CERO ctx.shadowBlur, CERO ctx.filter.
 */
export function renderClothSecondaryMotion(
  ctx: CanvasRenderingContext2D,
  store: ClothSecondaryMotionStore,
  layer: ClothLayer
): void {
  const count = store.getSlotCount();
  if (count <= 0) return;

  ctx.save();
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';

  for (let i = 0; i < count; i++) {
    const slot = store.getSlotByIndex(i);
    if (!slot || !slot.active || !slot.initialized || !slot.profile) continue;
    if (slot.profile.layer !== layer) continue;

    const strands = slot.profile.strands;
    const strandCount = slot.strandCount;
    const xs = slot.x;
    const ys = slot.y;

    for (let sIdx = 0; sIdx < strandCount; sIdx++) {
      const cfg = strands[sIdx];
      const n = slot.nodeCounts[sIdx];
      if (n < 2) continue;
      const base = sIdx * CLOTH_MAX_NODES;
      const segs = n - 1;

      // Pasada 1: Contorno seco 1px (#09090b) para legibilidad pixel-art HD
      ctx.strokeStyle = cfg.outlineColor;
      for (let k = 0; k < segs; k++) {
        const t = segs > 1 ? k / (segs - 1) : 0;
        const w = Math.max(2, Math.round(cfg.widthStartPx + (cfg.widthEndPx - cfg.widthStartPx) * t));
        const x0 = Math.round(xs[base + k]);
        const y0 = Math.round(ys[base + k]);
        const x1 = Math.round(xs[base + k + 1]);
        const y1 = Math.round(ys[base + k + 1]);
        ctx.lineWidth = w + 2;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }

      // Pasada 2: Núcleo de color + sombra/punta pixel-locked
      for (let k = 0; k < segs; k++) {
        const t = segs > 1 ? k / (segs - 1) : 0;
        const w = Math.max(2, Math.round(cfg.widthStartPx + (cfg.widthEndPx - cfg.widthStartPx) * t));
        const x0 = Math.round(xs[base + k]);
        const y0 = Math.round(ys[base + k]);
        const x1 = Math.round(xs[base + k + 1]);
        const y1 = Math.round(ys[base + k + 1]);
        const isLast = k === segs - 1;
        ctx.strokeStyle =
          isLast && cfg.colorTip
            ? cfg.colorTip
            : k % 2 === 1
              ? cfg.colorSecondary
              : cfg.colorPrimary;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }

      // Remate pixel-locked limpio en la punta final
      const tipX = Math.round(xs[base + n - 1]);
      const tipY = Math.round(ys[base + n - 1]);
      const tipW = Math.max(2, Math.round(cfg.widthEndPx));
      const halfTip = Math.floor(tipW * 0.5);
      ctx.fillStyle = cfg.outlineColor;
      ctx.fillRect(tipX - halfTip - 1, tipY - halfTip - 1, tipW + 2, tipW + 2);
      ctx.fillStyle = cfg.colorTip ?? cfg.colorSecondary;
      ctx.fillRect(tipX - halfTip, tipY - halfTip, tipW, tipW);
    }
  }

  ctx.restore();
}
