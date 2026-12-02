import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';

const SRC_PATH = path.resolve(
  'public/assets/aistudio/1b2639c0-dc5a-468d-9625-5083bf0fcb52_50f8f4fa.png'
);
const OUT_PNG = path.resolve('public/assets/sprites/player/ninja_pillow_attack.png');
const OUT_META = path.resolve('public/assets/sprites/player/ninja_pillow_attack.meta.json');

const CELL_W = 540;
const CELL_H = 320;
const GROUND_Y = 300;
const COLS = 3;
const ROWS = 1;
// En la hoja fuente la altura erguida del Ninja (capucha en y=86 a pies en y=550..551) es 465 px.
// Escala a 256 px para igualar exactamente a ninja_walk.png.
const SCALE = 256 / 465;

interface SegmentSpec {
  sx0: number;
  sx1: number;
  sy0: number;
  sy1: number;
  footMaxYInSrc: number;
  anchorLocalXInSrc: number;
  targetAnchorXInCell: number;
  phase: 'windup' | 'active' | 'recovery';
  durationTicks: number;
}

const SEGMENTS: SegmentSpec[] = [
  {
    // Frame 0: Windup (almohada blanca alzada atrás con brazo derecho y brazo izquierdo apuntando al frente)
    sx0: 41,
    sx1: 552,
    sy0: 67,
    sy1: 553,
    footMaxYInSrc: 551,
    anchorLocalXInSrc: 256,
    targetAnchorXInCell: 200,
    phase: 'windup',
    durationTicks: 3,
  },
  {
    // Frame 1: Active (arremetida hacia adelante descargando la almohada contra el suelo con estallido de plumas)
    sx0: 628,
    sx1: 1255,
    sy0: 86,
    sy1: 552,
    footMaxYInSrc: 550,
    anchorLocalXInSrc: 245,
    targetAnchorXInCell: 215,
    phase: 'active',
    durationTicks: 4,
  },
  {
    // Frame 2: Recovery (Ninja sosteniendo la almohada a un costado entre plumas flotando en el aire)
    sx0: 1287,
    sx1: 1775,
    sy0: 65,
    sy1: 552,
    footMaxYInSrc: 550,
    anchorLocalXInSrc: 254,
    targetAnchorXInCell: 200,
    phase: 'recovery',
    durationTicks: 4,
  },
];

function cleanPixelColor(r: number, g: number, b: number, a: number): [number, number, number, number] {
  if (a <= 16) return [0, 0, 0, 0];

  const isMagentaChroma = Math.abs(r - b) < 68 && r > g + 35 && b > g + 35;

  // Elimina fondo, halo exterior o bolsillo chroma-key magenta entre bota y nube de plumas
  if ((isMagentaChroma && r > 115 && b > 115 && g < 135) || (Math.abs(r - b) < 88 && r > g + 35 && b > g + 25 && a < 72)) {
    return [0, 0, 0, 0];
  }

  // Neutraliza leve tinte rosado/lavanda alrededor de plumas blancas sin borrar las plumas flotantes
  if (r > 195 && b > 195 && g >= 145 && Math.abs(r - b) <= 35 && r > g + 14 && b > g + 14) {
    return [246, 248, 252, a];
  }

  // Normaliza borde oscuro con tinte púrpura/magenta a contorno negro limpio
  if (r < 145 && b < 145 && g < 55 && (r > g + 12 || b > g + 12)) {
    const lum = Math.min(18, Math.round((r + g + b) / 6));
    return [lum, lum, lum, a];
  }

  return [r, g, b, a];
}

function downsamplePremultipliedBox(src: PNG, seg: SegmentSpec, dw: number, dh: number): Uint8Array {
  const sw = seg.sx1 - seg.sx0 + 1;
  const sh = seg.sy1 - seg.sy0 + 1;
  const out = new Uint8Array(dw * dh * 4);
  const scaleX = sw / dw;
  const scaleY = sh / dh;

  for (let dy = 0; dy < dh; dy++) {
    const fsy0 = seg.sy0 + dy * scaleY;
    const fsy1 = seg.sy0 + (dy + 1) * scaleY;
    const iy0 = Math.max(seg.sy0, Math.floor(fsy0));
    const iy1 = Math.min(seg.sy1, Math.floor(fsy1));

    for (let dx = 0; dx < dw; dx++) {
      const fsx0 = seg.sx0 + dx * scaleX;
      const fsx1 = seg.sx0 + (dx + 1) * scaleX;
      const ix0 = Math.max(seg.sx0, Math.floor(fsx0));
      const ix1 = Math.min(seg.sx1, Math.floor(fsx1));

      let sumW = 0;
      let sumA = 0;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;

      for (let sy = iy0; sy <= iy1; sy++) {
        const wy = Math.min(fsy1, sy + 1) - Math.max(fsy0, sy);
        if (wy <= 0) continue;
        for (let sx = ix0; sx <= ix1; sx++) {
          const wx = Math.min(fsx1, sx + 1) - Math.max(fsx0, sx);
          if (wx <= 0) continue;
          const w = wx * wy;
          const si = (sy * src.width + sx) * 4;
          const [r, g, b, rawA] = cleanPixelColor(
            src.data[si],
            src.data[si + 1],
            src.data[si + 2],
            src.data[si + 3]
          );
          const a = rawA / 255;

          sumW += w;
          sumA += a * w;
          sumR += r * a * w;
          sumG += g * a * w;
          sumB += b * a * w;
        }
      }

      if (sumW > 0 && sumA > 0) {
        const avgA = sumA / sumW;
        const alphaByte = Math.round(avgA * 255);
        if (alphaByte >= 18) {
          const di = (dy * dw + dx) * 4;
          out[di] = Math.min(255, Math.round(sumR / sumA));
          out[di + 1] = Math.min(255, Math.round(sumG / sumA));
          out[di + 2] = Math.min(255, Math.round(sumB / sumA));
          out[di + 3] = alphaByte > 240 ? 255 : alphaByte;
        }
      }
    }
  }
  return out;
}

function main() {
  const src = PNG.sync.read(fs.readFileSync(SRC_PATH));
  const outW = CELL_W * COLS;
  const outH = CELL_H * ROWS;
  const outPng = new PNG({ width: outW, height: outH });
  outPng.data.fill(0);

  const framesMeta: Array<Record<string, unknown>> = [];

  for (let i = 0; i < SEGMENTS.length; i++) {
    const seg = SEGMENTS[i];
    const sw = seg.sx1 - seg.sx0 + 1;
    const sh = seg.sy1 - seg.sy0 + 1;
    const dw = Math.round(sw * SCALE);
    const dh = Math.round(sh * SCALE);

    const resized = downsamplePremultipliedBox(src, seg, dw, dh);

    const anchorScaledX = Math.round(seg.anchorLocalXInSrc * SCALE);
    const footHeightScaled = Math.round((seg.footMaxYInSrc - seg.sy0 + 1) * SCALE);
    const cellX = i * CELL_W;
    const ox = Math.max(4, Math.min(CELL_W - dw - 4, seg.targetAnchorXInCell - anchorScaledX));
    const oy = Math.max(2, Math.min(CELL_H - dh - 2, GROUND_Y - footHeightScaled + 1));

    let minX = CELL_W;
    let maxX = -1;
    let minY = CELL_H;
    let maxY = -1;

    for (let y = 0; y < dh; y++) {
      for (let x = 0; x < dw; x++) {
        const si = (y * dw + x) * 4;
        const a = resized[si + 3];
        if (a === 0) continue;
        const cx = ox + x;
        const cy = oy + y;
        if (cx < 0 || cx >= CELL_W || cy < 0 || cy >= CELL_H) continue;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        const di = (cy * outW + (cellX + cx)) * 4;
        outPng.data[di] = resized[si];
        outPng.data[di + 1] = resized[si + 1];
        outPng.data[di + 2] = resized[si + 2];
        outPng.data[di + 3] = a;
      }
    }

    const fw = maxX - minX + 1;
    const fh = maxY - minY + 1;
    framesMeta.push({
      index: i,
      x: cellX + minX,
      y: minY,
      w: fw,
      h: fh,
      anchorX: Math.round(fw / 2),
      anchorY: fh - 1,
      cellX,
      cellY: 0,
      cellW: CELL_W,
      cellH: CELL_H,
      groundY: GROUND_Y,
      centerX: cellX + Math.round(CELL_W / 2),
      phase: seg.phase,
      durationTicks: seg.durationTicks,
    });

    console.log(
      `Frame ${i} (${seg.phase}): dw=${dw}, dh=${dh}, ox=${ox}, oy=${oy}, bbox=[${minX},${minY},${fw},${fh}], maxY=${maxY}`
    );
  }

  fs.writeFileSync(OUT_PNG, PNG.sync.write(outPng));

  const metaObj = {
    id: 'ninja_pillow_attack',
    image: '/assets/sprites/player/ninja_pillow_attack.png',
    cols: COLS,
    rows: ROWS,
    totalFrames: COLS,
    width: outW,
    height: outH,
    hitFrame: 1,
    frames: framesMeta,
    frameDurations: SEGMENTS.map((s) => s.durationTicks),
  };
  fs.writeFileSync(OUT_META, JSON.stringify(metaObj, null, 2) + '\n');
  console.log('Generated:', OUT_PNG, outW, 'x', outH);
}

main();
