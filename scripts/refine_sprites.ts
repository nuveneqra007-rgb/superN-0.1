// ==============================================================================
// refine_sprites.ts — Refinamiento Determinista Pixel-Grid de Protagonistas
// Procesa hojas prioritarias de Ninja, Gymrat y Santa Claus:
// 1. Elimina artefactos sueltos (barras divisorias negras y puntos aislados).
// 2. Limpia píxeles semitransparentes residuales (halo alfa).
// 3. Repara costuras verticales transparentes (1-2px) en ninja_run y ninja_roll.
// 4. Iguala la escala corporal entre cuadros dentro de cada hoja (nearest-neighbor).
// 5. Compacta ninja_roll a 6x1 y normaliza santaclo_melee a 6x1 fluido.
// 6. Bloquea groundY uniforme y centerX centrado por celda.
// ==============================================================================

import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';

const PLAYER_SPRITE_DIR = path.resolve('public/assets/sprites/player');

interface PixelBuffer {
  w: number;
  h: number;
  data: Uint8Array;
}

interface BBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  w: number;
  h: number;
}

function readPng(file: string): PNG {
  return PNG.sync.read(fs.readFileSync(path.join(PLAYER_SPRITE_DIR, file)));
}

function writePng(file: string, w: number, h: number, data: Uint8Array): void {
  const out = new PNG({ width: w, height: h });
  out.data = Buffer.from(data);
  fs.writeFileSync(path.join(PLAYER_SPRITE_DIR, file), PNG.sync.write(out));
}

function extractCell(png: PNG, cellX: number, cellY: number, cellW: number, cellH: number): PixelBuffer {
  const data = new Uint8Array(cellW * cellH * 4);
  for (let y = 0; y < cellH; y++) {
    const sy = cellY + y;
    if (sy < 0 || sy >= png.height) continue;
    for (let x = 0; x < cellW; x++) {
      const sx = cellX + x;
      if (sx < 0 || sx >= png.width) continue;
      const srcIdx = (sy * png.width + sx) * 4;
      const dstIdx = (y * cellW + x) * 4;
      data[dstIdx] = png.data[srcIdx];
      data[dstIdx + 1] = png.data[srcIdx + 1];
      data[dstIdx + 2] = png.data[srcIdx + 2];
      data[dstIdx + 3] = png.data[srcIdx + 3];
    }
  }
  return { w: cellW, h: cellH, data };
}

function getBBox(buf: PixelBuffer, alphaThreshold = 20): BBox | null {
  let minX = buf.w;
  let maxX = -1;
  let minY = buf.h;
  let maxY = -1;
  for (let y = 0; y < buf.h; y++) {
    for (let x = 0; x < buf.w; x++) {
      const a = buf.data[(y * buf.w + x) * 4 + 3];
      if (a > alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  return { minX, maxX, minY, maxY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/**
 * Limpia halos alfa débiles (< 128 -> 0, >= 128 -> 255 para pixel art nítido)
 */
function cleanAlphaFringes(buf: PixelBuffer, cutoff = 110): void {
  for (let i = 0; i < buf.data.length; i += 4) {
    const a = buf.data[i + 3];
    if (a < cutoff) {
      buf.data[i] = 0;
      buf.data[i + 1] = 0;
      buf.data[i + 2] = 0;
      buf.data[i + 3] = 0;
    } else if (a < 255) {
      buf.data[i + 3] = 255;
    }
  }
}

/**
 * Elimina componentes desconectados pequeños (barras divisorias sueltas y puntos de ruido).
 * Conserva el cuerpo principal del personaje y partes legítimas cercanas (manos/ojos si separados).
 */
function removeStrayArtifacts(buf: PixelBuffer, minComponentSize = 250): void {
  const { w, h, data } = buf;
  const visited = new Uint8Array(w * h);
  interface Comp {
    pixels: number[];
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  }
  const comps: Comp[] = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx0 = y * w + x;
      if (visited[idx0] || data[idx0 * 4 + 3] === 0) continue;
      const q = [idx0];
      visited[idx0] = 1;
      const pixels: number[] = [];
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      while (q.length > 0) {
        const cur = q.pop()!;
        pixels.push(cur);
        const cx = cur % w;
        const cy = Math.floor(cur / w);
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = cx + dx;
            const ny = cy + dy;
            if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
              const ni = ny * w + nx;
              if (!visited[ni] && data[ni * 4 + 3] > 0) {
                visited[ni] = 1;
                q.push(ni);
              }
            }
          }
        }
      }
      comps.push({ pixels, minX, maxX, minY, maxY });
    }
  }

  if (comps.length <= 1) return;
  comps.sort((a, b) => b.pixels.length - a.pixels.length);
  const main = comps[0];

  for (let i = 1; i < comps.length; i++) {
    const c = comps[i];
    const cw = c.maxX - c.minX + 1;
    const ch = c.maxY - c.minY + 1;
    const aspect = ch / Math.max(1, cw);
    // Eliminar siempre líneas verticales finas sueltas o motas pequeñas
    const isThinVerticalBar = cw <= 7 && ch >= 16 && aspect >= 3.2;
    const isSmallNoise = c.pixels.length < minComponentSize;
    // Conservar si es grande (>= 250) y no es barra vertical
    if (isThinVerticalBar || isSmallNoise) {
      // Si está completamente dentro de la caja horizontal del personaje y tiene tamaño medio (>60) y no es barra,
      // verificar si está lejos (>12px) del cuerpo principal; si es mota < 45px, siempre eliminar.
      const distToMain =
        Math.max(0, main.minX - c.maxX, c.minX - main.maxX) +
        Math.max(0, main.minY - c.maxY, c.minY - main.maxY);
      if (isThinVerticalBar || c.pixels.length < 150 || distToMain > 10) {
        for (const p of c.pixels) {
          const p4 = p * 4;
          data[p4] = 0;
          data[p4 + 1] = 0;
          data[p4 + 2] = 0;
          data[p4 + 3] = 0;
        }
      }
    }
  }
}

/**
 * Repara grietas verticales transparentes de 1-2px dentro de la silueta del sprite
 * (detectadas en ninja_run y ninja_roll tras reescalados previos).
 */
function healVerticalTearSeams(buf: PixelBuffer): void {
  const { w, h, data } = buf;
  const box = getBBox(buf);
  if (!box) return;

  for (let x = box.minX + 2; x <= box.maxX - 2; x++) {
    let transparentInteriorRows = 0;
    let bridgeableRows = 0;
    for (let y = box.minY; y <= box.maxY; y++) {
      const aCur = data[(y * w + x) * 4 + 3];
      const aL1 = data[(y * w + (x - 1)) * 4 + 3];
      const aR1 = data[(y * w + (x + 1)) * 4 + 3];
      const aR2 = x + 2 < w ? data[(y * w + (x + 2)) * 4 + 3] : 0;
      if (aCur === 0 && aL1 > 0 && (aR1 > 0 || aR2 > 0)) {
        transparentInteriorRows++;
        bridgeableRows++;
      } else if (aCur > 0) {
        transparentInteriorRows = Math.max(0, transparentInteriorRows);
      }
    }
    // Si una columna interna tiene un corte vertical continuo de píxeles rodeados por ambos lados
    if (bridgeableRows >= 12) {
      for (let y = box.minY; y <= box.maxY; y++) {
        const curIdx = (y * w + x) * 4;
        if (data[curIdx + 3] === 0) {
          const lIdx = (y * w + (x - 1)) * 4;
          const r1Idx = (y * w + (x + 1)) * 4;
          const r2Idx = x + 2 < w ? (y * w + (x + 2)) * 4 : -1;
          if (data[lIdx + 3] > 0 && (data[r1Idx + 3] > 0 || (r2Idx >= 0 && data[r2Idx + 3] > 0))) {
            // Rellenar con píxel vecino izquierdo para mantener bloques pixel art limpios
            data[curIdx] = data[lIdx];
            data[curIdx + 1] = data[lIdx + 1];
            data[curIdx + 2] = data[lIdx + 2];
            data[curIdx + 3] = 255;
          }
        }
      }
    }
  }
}

/**
 * Recorta a bounding box y reescala proporcionalmente usando nearest-neighbor puro.
 */
function cropAndScaleNearest(buf: PixelBuffer, scale: number): PixelBuffer {
  const box = getBBox(buf);
  if (!box) return { w: 1, h: 1, data: new Uint8Array(4) };
  const dstW = Math.max(1, Math.round(box.w * scale));
  const dstH = Math.max(1, Math.round(box.h * scale));
  const dst = new Uint8Array(dstW * dstH * 4);

  for (let y = 0; y < dstH; y++) {
    const sy = Math.min(box.maxY, box.minY + Math.floor(y / scale));
    for (let x = 0; x < dstW; x++) {
      const sx = Math.min(box.maxX, box.minX + Math.floor(x / scale));
      const sIdx = (sy * buf.w + sx) * 4;
      const dIdx = (y * dstW + x) * 4;
      dst[dIdx] = buf.data[sIdx];
      dst[dIdx + 1] = buf.data[sIdx + 1];
      dst[dIdx + 2] = buf.data[sIdx + 2];
      dst[dIdx + 3] = buf.data[sIdx + 3];
    }
  }
  return { w: dstW, h: dstH, data: dst };
}

/**
 * Calcula el centro horizontal ponderado por masa de píxeles (cadera/pies) para evitar saltos por brazo extendido.
 */
function computeMassCenterX(sprite: PixelBuffer): number {
  let sumX = 0;
  let count = 0;
  // Concentrar peso en la mitad inferior/media (torso + cadera + pies, y >= 35%)
  const startY = Math.floor(sprite.h * 0.25);
  for (let y = startY; y < sprite.h; y++) {
    for (let x = 0; x < sprite.w; x++) {
      if (sprite.data[(y * sprite.w + x) * 4 + 3] > 128) {
        sumX += x;
        count++;
      }
    }
  }
  if (count === 0) return Math.round(sprite.w / 2);
  return Math.round(sumX / count);
}

/**
 * Compone un sprite recortado dentro de un canvas de celda objetivo, alineado al centroX y groundY.
 */
function blitToSheetCell(
  sheet: Uint8Array,
  sheetW: number,
  cellX: number,
  cellY: number,
  cellW: number,
  cellH: number,
  sprite: PixelBuffer,
  targetCenterX: number,
  targetGroundY: number,
  useMassCenter = false
): void {
  const spriteAnchorX = useMassCenter ? computeMassCenterX(sprite) : Math.round(sprite.w / 2);
  let offsetX = targetCenterX - spriteAnchorX;
  let offsetY = targetGroundY - (sprite.h - 1);

  // Clamp seguro para no recortar nunca ningún borde dentro de la celda
  offsetX = Math.max(4, Math.min(cellW - sprite.w - 4, offsetX));
  offsetY = Math.max(4, Math.min(cellH - sprite.h - 2, offsetY));

  for (let y = 0; y < sprite.h; y++) {
    const dy = cellY + offsetY + y;
    if (dy < cellY || dy >= cellY + cellH) continue;
    for (let x = 0; x < sprite.w; x++) {
      const sIdx = (y * sprite.w + x) * 4;
      if (sprite.data[sIdx + 3] === 0) continue;
      const dx = cellX + offsetX + x;
      if (dx < cellX || dx >= cellX + cellW) continue;
      const dIdx = (dy * sheetW + dx) * 4;
      sheet[dIdx] = sprite.data[sIdx];
      sheet[dIdx + 1] = sprite.data[sIdx + 1];
      sheet[dIdx + 2] = sprite.data[sIdx + 2];
      sheet[dIdx + 3] = sprite.data[sIdx + 3];
    }
  }
}

function processGenericGridSheet(
  file: string,
  srcCols: number,
  srcRows: number,
  opts: {
    dstCols?: number;
    dstRows?: number;
    dstCellW?: number;
    dstCellH?: number;
    frameIndices?: number[]; // Subconjunto/reordenamiento (e.g. compactar 7 -> 6 o expandir 5 -> 6)
    targetGroundY?: number;
    frameGroundYOverrides?: Record<number, number>; // groundY para frames aéreos específicos
    scaleOverrides?: Record<number, number>; // escala explícita por frame de destino
    targetHeights?: Record<number, number>; // altura objetivo por frame de destino
    healSeams?: boolean;
    minArtifactSize?: number;
    useMassCenter?: boolean;
  } = {}
): void {
  const png = readPng(file);
  const srcCellW = Math.floor(png.width / srcCols);
  const srcCellH = Math.floor(png.height / srcRows);

  const dstCols = opts.dstCols ?? srcCols;
  const dstRows = opts.dstRows ?? srcRows;
  const dstCellW = opts.dstCellW ?? srcCellW;
  const dstCellH = opts.dstCellH ?? srcCellH;
  const dstW = dstCols * dstCellW;
  const dstH = dstRows * dstCellH;
  const out = new Uint8Array(dstW * dstH * 4);

  const totalDst = dstCols * dstRows;
  const indices = opts.frameIndices ?? Array.from({ length: totalDst }, (_, i) => i);
  const targetGroundY = opts.targetGroundY ?? (dstCellH - 15);
  const targetCenterX = Math.round(dstCellW / 2);

  for (let dstIdx = 0; dstIdx < indices.length; dstIdx++) {
    const srcIdx = indices[dstIdx];
    const sCol = srcIdx % srcCols;
    const sRow = Math.floor(srcIdx / srcCols);
    const cell = extractCell(png, sCol * srcCellW, sRow * srcCellH, srcCellW, srcCellH);

    cleanAlphaFringes(cell, 110);
    removeStrayArtifacts(cell, opts.minArtifactSize ?? 220);
    if (opts.healSeams) {
      healVerticalTearSeams(cell);
    }

    const box = getBBox(cell);
    if (!box) continue;

    let scale = opts.scaleOverrides?.[dstIdx] ?? 1.0;
    const targetH = opts.targetHeights?.[dstIdx];
    if (targetH && box.h > 0) {
      scale = targetH / box.h;
    }

    const sprite = cropAndScaleNearest(cell, scale);
    const dCol = dstIdx % dstCols;
    const dRow = Math.floor(dstIdx / dstCols);
    const gY = opts.frameGroundYOverrides?.[dstIdx] ?? targetGroundY;

    blitToSheetCell(
      out,
      dstW,
      dCol * dstCellW,
      dRow * dstCellH,
      dstCellW,
      dstCellH,
      sprite,
      targetCenterX,
      gY,
      opts.useMassCenter ?? false
    );
  }

  writePng(file, dstW, dstH, out);
  console.log(`[Refine] ${file} -> ${dstW}x${dstH} (${dstCols}x${dstRows}, cell ${dstCellW}x${dstCellH})`);
}

function runAllRefinements(): void {
  console.log('[RefineSprites] Iniciando refinamiento determinista de los 3 protagonistas...');

  // ── 1. NINJA ──────────────────────────────────────────────────
  // ninja_walk: ampliar celda a 200x290 (1200x290 6x1) para evitar recorte en bordes laterales,
  // fijar groundY = 275 e igualar altura frame 2 (277 -> 260) con frames 0,1,3,4,5 (~256-264).
  processGenericGridSheet('ninja_walk.png', 6, 1, {
    dstCellW: 200,
    dstCellH: 290,
    targetGroundY: 275,
    targetHeights: {
      0: 256,
      1: 256,
      2: 256,
      3: 256,
      4: 256,
      5: 256,
    },
    useMassCenter: true,
  });

  // ninja_run: reparar grietas verticales, restaurar frame 1 (195 -> 241), ampliar celda a 200x290 (1200x290 6x1), groundY = 275.
  processGenericGridSheet('ninja_run.png', 6, 1, {
    dstCellW: 200,
    dstCellH: 290,
    targetGroundY: 275,
    healSeams: true,
    targetHeights: {
      0: 242,
      1: 238, // Frame 1 restaurado de 195px a altura real de carrera
      2: 241,
      3: 241,
      4: 238,
      5: 241,
    },
    useMassCenter: true,
  });

  // ninja_jump (3x2 = 600x580): evitar clipping superior en F2 (subido a y=0) y alinear groundY en suelo/arco aéreo.
  processGenericGridSheet('ninja_jump.png', 3, 2, {
    dstCols: 3,
    dstRows: 2,
    dstCellW: 200,
    dstCellH: 290,
    targetGroundY: 275,
    targetHeights: {
      0: 242,
      1: 262,
      2: 238,
      3: 242,
      4: 240,
      5: 242,
    },
    frameGroundYOverrides: {
      0: 275, // Despegue en suelo
      1: 272, // Impulso alto
      2: 254, // Ápice en el aire (sin cortar la cabeza en y=0!)
      3: 274, // Descenso
      4: 258, // Caída compacta en aire
      5: 275, // Aterrizaje en suelo
    },
  });

  // ninja_roll: compactar de 7x1 -> 6x1 (1200x290) conservando los 6 cuadros continuos limpios [0, 1, 2, 3, 5, 6]
  // reparando grietas verticales y alineando altura/groundY del giro.
  processGenericGridSheet('ninja_roll.png', 7, 1, {
    dstCols: 6,
    dstRows: 1,
    dstCellW: 200,
    dstCellH: 290,
    frameIndices: [0, 1, 2, 3, 5, 6],
    targetGroundY: 275,
    healSeams: true,
    frameGroundYOverrides: {
      0: 275,
      1: 275,
      2: 275,
      3: 252, // Ovillo giratorio centrado en trayectoria baja
      4: 275,
      5: 275,
    },
    targetHeights: {
      0: 202,
      1: 182,
      2: 182,
      3: 184, // Ovillo proporcional (no encogido)
      4: 184,
      5: 224,
    },
  });

  // ninja_melee (6x3 = 18 cuadros): limpiar bordes/alfas, preservar combo de 3 golpes exacto a groundY=274
  processGenericGridSheet('ninja_melee.png', 6, 3, {
    dstCols: 6,
    dstRows: 3,
    dstCellW: 220,
    dstCellH: 290,
    targetGroundY: 274,
  });

  // ── 2. GYMRAT ─────────────────────────────────────────────────
  // gymrat_walk: cuadros 3-5 miden 386px (+52px) vs 0-2 que miden 334px. Igualar todos a 334px!
  processGenericGridSheet('gymrat_walk.png', 6, 1, {
    dstCellW: 280,
    dstCellH: 400,
    targetGroundY: 388,
    targetHeights: {
      0: 334,
      1: 334,
      2: 334,
      3: 334,
      4: 334,
      5: 334,
    },
    useMassCenter: true,
  });

  // gymrat_run: igualar altura muscular (319..373 -> 334px homogéneo), groundY = 388
  processGenericGridSheet('gymrat_run.png', 6, 1, {
    dstCellW: 300,
    dstCellH: 400,
    targetGroundY: 388,
    targetHeights: {
      0: 334,
      1: 330,
      2: 328,
      3: 336,
      4: 334,
      5: 334,
    },
    useMassCenter: true,
  });

  // gymrat_jump: centrar para quitar recorte lateral y alinear suelo/ápice
  processGenericGridSheet('gymrat_jump.png', 6, 1, {
    dstCellW: 300,
    dstCellH: 400,
    targetGroundY: 385,
    frameGroundYOverrides: {
      0: 385,
      1: 385,
      2: 350, // Ascenso en el aire
      3: 344, // Ápice
      4: 368, // Caída
      5: 385, // Aterrizaje
    },
    targetHeights: {
      0: 292,
      1: 330,
      2: 296,
      3: 306,
      4: 308,
      5: 294,
    },
  });

  // gymrat_roll: suavizar salto vertical de cuadros 2 y 3 (302/317 -> 360) y mantener escala
  processGenericGridSheet('gymrat_roll.png', 6, 1, {
    dstCellW: 300,
    dstCellH: 400,
    targetGroundY: 385,
    frameGroundYOverrides: {
      0: 385,
      1: 385,
      2: 362, // Bola rodada al ras
      3: 360, // Giro invertido
      4: 385,
      5: 385,
    },
    targetHeights: {
      0: 334,
      1: 280,
      2: 224,
      3: 290,
      4: 262,
      5: 334,
    },
  });

  // gymrat_melee: cuadros 3-5 saltan de ~290px a 372px! Normalizar toda la secuencia a ~312-324px constante
  processGenericGridSheet('gymrat_melee.png', 6, 1, {
    dstCellW: 350,
    dstCellH: 400,
    targetGroundY: 385,
    targetHeights: {
      0: 306,
      1: 294,
      2: 290,
      3: 326, // Patada alta proporcionada a su tamaño real sin inflarse +25%
      4: 326, // Rodillazo/gancho proporcionado
      5: 308,
    },
    useMassCenter: true,
  });

  // ── 3. SANTA CLAUS ────────────────────────────────────────────
  // santaclo_walk: eliminar barras verticales negras entre celdas, centrar X en 160, groundY=315
  processGenericGridSheet('santaclo_walk.png', 6, 1, {
    dstCellW: 320,
    dstCellH: 320,
    targetGroundY: 315,
    minArtifactSize: 400,
    targetHeights: {
      0: 296,
      1: 296,
      2: 296,
      3: 296,
      4: 296,
      5: 296,
    },
    useMassCenter: true,
  });

  // santaclo_run: eliminar motas sueltas, igualar F3 (289->296), centrar X en 160, groundY=315
  processGenericGridSheet('santaclo_run.png', 6, 1, {
    dstCellW: 320,
    dstCellH: 320,
    targetGroundY: 315,
    minArtifactSize: 400,
    targetHeights: {
      0: 296,
      1: 296,
      2: 296,
      3: 296,
      4: 296,
      5: 296,
    },
    useMassCenter: true,
  });

  // santaclo_jump: limpiar ruido disperso y alinear baseline
  processGenericGridSheet('santaclo_jump.png', 6, 1, {
    dstCellW: 320,
    dstCellH: 320,
    targetGroundY: 312,
    minArtifactSize: 400,
    frameGroundYOverrides: {
      0: 312,
      1: 306,
      2: 302,
      3: 288, // Ápice en el aire sin caída brusca
      4: 304,
      5: 312, // Aterrizaje
    },
    targetHeights: {
      0: 274,
      1: 304,
      2: 306,
      3: 266,
      4: 298,
      5: 268,
    },
    useMassCenter: true,
  });

  // santaclo_roll: limpiar motas, centrar X, bloquear groundY=312
  processGenericGridSheet('santaclo_roll.png', 6, 1, {
    dstCellW: 320,
    dstCellH: 320,
    targetGroundY: 312,
    minArtifactSize: 400,
    frameGroundYOverrides: {
      0: 312,
      1: 312,
      2: 294,
      3: 294,
      4: 312,
      5: 312,
    },
    targetHeights: {
      0: 278,
      1: 254,
      2: 218,
      3: 218,
      4: 258,
      5: 290,
    },
  });

  // santaclo_melee: expandir 5x1 -> 6x1 fluido [0=Guardia, 1=Puño, 2=Transición, 3=Patada Alta, 4=Remate, 5=Retorno Guardia]
  processGenericGridSheet('santaclo_melee.png', 5, 1, {
    dstCols: 6,
    dstRows: 1,
    dstCellW: 320,
    dstCellH: 320,
    frameIndices: [0, 1, 2, 3, 4, 0],
    targetGroundY: 314,
    minArtifactSize: 400,
    targetHeights: {
      0: 276,
      1: 276,
      2: 274,
      3: 278,
      4: 268,
      5: 276,
    },
    useMassCenter: true,
  });

  // ── 4. LIMPIEZA ALFA SUAVE EN HOJAS DE APOYO DE ATAQUE Y DISPARO ──
  const supportSheets: Array<[string, number, number]> = [
    ['one_hand_attack.png', 5, 1],
    ['two_hand_attack.png', 6, 1],
    ['pistol_shoot.png', 4, 1],
    ['rifle_shoot.png', 4, 1],
    ['throw_up.png', 5, 1],
    ['gymrat_one_hand_attack.png', 5, 1],
    ['gymrat_two_hand_attack.png', 6, 1],
    ['gymrat_pistol_shoot.png', 4, 1],
    ['gymrat_rifle_shoot.png', 4, 1],
    ['gymrat_throw_up.png', 5, 1],
    ['santaclo_one_hand_attack.png', 5, 1],
    ['santaclo_two_hand_attack.png', 5, 1],
    ['santaclo_pistol_shoot.png', 4, 1],
    ['santaclo_rifle_shoot.png', 4, 1],
    ['santaclo_throw_up.png', 5, 1],
    ['santaclo_one_hand_shoot.png', 4, 1],
    ['santaclo_two_hand_shoot.png', 4, 1],
  ];
  for (const [f, cols, rows] of supportSheets) {
    const p = path.join(PLAYER_SPRITE_DIR, f);
    if (!fs.existsSync(p)) continue;
    const png = readPng(f);
    const cellW = Math.floor(png.width / cols);
    const cellH = Math.floor(png.height / rows);
    // Encontrar groundY predominante para alinear suavemente sin deformar anclajes de disparo
    let sumGy = 0;
    let countGy = 0;
    for (let i = 0; i < cols * rows; i++) {
      const c = extractCell(png, (i % cols) * cellW, Math.floor(i / cols) * cellH, cellW, cellH);
      const b = getBBox(c);
      if (b) {
        sumGy += b.maxY;
        countGy++;
      }
    }
    const avgGy = countGy > 0 ? Math.round(sumGy / countGy) : cellH - 12;
    processGenericGridSheet(f, cols, rows, {
      targetGroundY: avgGy,
      minArtifactSize: 180,
      useMassCenter: false,
    });
  }

  console.log('[RefineSprites] Refinamiento completado con éxito.');
}

runAllRefinements();
