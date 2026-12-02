import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';

const SRC_PATH = path.resolve(
  'public/assets/aistudio/0ee97576-f1ae-4a4b-bf1f-3dea7e007f2d_2c6ca4d2.png'
);
const OUT_PNG = path.resolve('public/assets/sprites/player/ninja_flagpole_attack.png');
const OUT_META = path.resolve('public/assets/sprites/player/ninja_flagpole_attack.meta.json');

const CELL_W = 560;
const CELL_H = 360;
const GROUND_Y = 341;
const COLS = 3;
const ROWS = 1;
// En la hoja fuente la altura del cuerpo erguido del Ninja (capucha y=140 a pies y=623) es 484 px.
// Escala a 256 px para igualar exactamente a ninja_walk.png.
const SCALE = 256 / 484;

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
  excludePixel?: (srcX: number, srcY: number) => boolean;
}

const SEGMENTS: SegmentSpec[] = [
  {
    // Frame 0: Windup (preparando la estocada con el asta de bandera a dos manos)
    sx0: 14,
    sx1: 636,
    sy0: 139,
    sy1: 623,
    footMaxYInSrc: 623,
    anchorLocalXInSrc: 325 - 14,
    targetAnchorXInCell: 210,
    phase: 'windup',
    durationTicks: 4,
    excludePixel: (x, y) =>
      // Excluir pie trasero de Frame 1, líneas de velocidad inferiores de Frame 1 y bandera superior de Frame 1
      (x >= 604 && y >= 315) || (x >= 624 && y <= 235),
  },
  {
    // Frame 1: Active (estocada horizontal hacia adelante con bandera ondeando y estela naranja en arco)
    sx0: 606,
    sx1: 1302,
    sy0: 25,
    sy1: 623,
    footMaxYInSrc: 623,
    anchorLocalXInSrc: 812 - 606,
    targetAnchorXInCell: 210,
    phase: 'active',
    durationTicks: 5,
    excludePixel: (x, y) =>
      // Excluir punta dorada de Frame 0 a la izquierda y asta/bandera/cuerpo de Frame 2 abajo a la derecha
      (x <= 637 && y >= 242 && y <= 315) || (x >= 1115 && y >= 395),
  },
  {
    // Frame 2: Recovery (postura firme baja con el asta horizontal y la bandera colgando)
    sx0: 1118,
    sx1: 1681,
    sy0: 168,
    sy1: 623,
    footMaxYInSrc: 623,
    anchorLocalXInSrc: 1437 - 1118,
    targetAnchorXInCell: 210,
    phase: 'recovery',
    durationTicks: 4,
    excludePixel: (x, y) =>
      // Excluir lanza horizontal y arco naranja superior de Frame 1
      x <= 1310 && y <= 394,
  },
];

function cleanPixelColor(
  x: number,
  y: number,
  r: number,
  g: number,
  b: number,
  a: number
): [number, number, number, number] {
  if (a <= 16) return [0, 0, 0, 0];

  // Suaviza únicamente motas oscuras violáceas bajo las piernas del traje (y >= 490, fuera de la bandera)
  const inSuitLower =
    y >= 490 && ((x >= 250 && x <= 430) || (x >= 760 && x <= 940) || (x >= 1390 && x <= 1540));
  if (inSuitLower && r < 110 && b < 110 && g < 36 && r > g + 14 && b > g + 14) {
    const lum = Math.min(18, Math.round((r + g + b) / 6));
    return [lum, lum, lum, a];
  }

  return [r, g, b, a];
}

function downsamplePremultipliedBox(
  src: PNG,
  seg: SegmentSpec,
  sw: number,
  sh: number,
  dw: number,
  dh: number
): Uint8Array {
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
          sumW += w;
          if (seg.excludePixel && seg.excludePixel(sx, sy)) continue;

          const si = (sy * src.width + sx) * 4;
          const [cr, cg, cb, ca] = cleanPixelColor(
            sx,
            sy,
            src.data[si],
            src.data[si + 1],
            src.data[si + 2],
            src.data[si + 3]
          );
          const a = ca / 255;

          sumA += a * w;
          sumR += cr * a * w;
          sumG += cg * a * w;
          sumB += cb * a * w;
        }
      }

      if (sumW > 0 && sumA > 0) {
        const avgA = sumA / sumW;
        const alphaByte = Math.round(avgA * 255);
        if (alphaByte >= 16) {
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

    const resized = downsamplePremultipliedBox(src, seg, sw, sh, dw, dh);

    const anchorScaledX = Math.round(seg.anchorLocalXInSrc * SCALE);
    const footBottomInDh = Math.round((seg.footMaxYInSrc - seg.sy0) * SCALE);
    const cellX = i * CELL_W;
    const ox = Math.max(4, Math.min(CELL_W - dw - 4, seg.targetAnchorXInCell - anchorScaledX));
    const oy = Math.max(2, Math.min(CELL_H - dh - 2, GROUND_Y - footBottomInDh));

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
    id: 'ninja_flagpole_attack',
    image: '/assets/sprites/player/ninja_flagpole_attack.png',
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
