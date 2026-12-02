import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';

const SRC_PATH = path.resolve(
  'public/assets/aistudio/Gemini_Generated_Image_t907j2t907j2t907_e4eeeefc.png'
);
const OUT_PNG = path.resolve('public/assets/sprites/player/ninja_unarmed_attack.png');
const OUT_META = path.resolve('public/assets/sprites/player/ninja_unarmed_attack.meta.json');

const CELL_W = 480;
const CELL_H = 340;
const GROUND_Y = 324;
const SOURCE_GROUND_Y = 548;
const COLS = 5;
const ROWS = 1;
const SCALE = 84 / 91; // Iguala el ancho real de cabeza del Ninja (84px) a ninja_walk.png

interface SegmentSpec {
  sx0: number;
  sx1: number;
  sy0: number;
  sy1: number;
  anchorLocalXInSrc: number;
  targetAnchorXInCell: number;
  phase: 'windup' | 'active' | 'recovery';
  durationTicks: number;
  excludePixel?: (sx: number, sy: number) => boolean;
}

const SEGMENTS: SegmentSpec[] = [
  {
    // Frame 0: Windup (postura baja agazapada preparando la acometida cuerpo a cuerpo)
    sx0: 45,
    sx1: 264,
    sy0: 282,
    sy1: 548,
    anchorLocalXInSrc: 138,
    targetAnchorXInCell: 210,
    phase: 'windup',
    durationTicks: 2,
  },
  {
    // Frame 1: Active 1 (patada voladora acrobática hacia adelante en el aire)
    sx0: 297,
    sx1: 562,
    sy0: 202,
    sy1: 502,
    anchorLocalXInSrc: 127,
    targetAnchorXInCell: 210,
    phase: 'active',
    durationTicks: 3,
  },
  {
    // Frame 2: Active 2 (puñetazo relámpago aéreo con onda expansiva blanca y naranja)
    sx0: 583,
    sx1: 889,
    sy0: 202,
    sy1: 514,
    anchorLocalXInSrc: 116,
    targetAnchorXInCell: 210,
    phase: 'active',
    durationTicks: 4,
  },
  {
    // Frame 3: Recovery 1 (recogida aérea de rodilla antes de caer al suelo)
    sx0: 905,
    sx1: 1080,
    sy0: 202,
    sy1: 516,
    anchorLocalXInSrc: 121,
    targetAnchorXInCell: 210,
    phase: 'recovery',
    durationTicks: 3,
    // Excluye chispas de polvo del Frame 4 que invaden abajo a la derecha
    excludePixel: (sx, sy) => sx >= 1038 && sy >= 480,
  },
  {
    // Frame 4: Recovery 2 (aterrizaje heroico en un puño sobre el suelo con chispas de polvo)
    sx0: 1040,
    sx1: 1365,
    sy0: 303,
    sy1: 548,
    anchorLocalXInSrc: 204,
    targetAnchorXInCell: 210,
    phase: 'recovery',
    durationTicks: 4,
    // Excluye la rodilla/pie del Frame 3 que invaden arriba a la izquierda
    excludePixel: (sx, sy) => sx <= 1085 && sy <= 480,
  },
];

function downsamplePremultipliedBox(
  src: PNG,
  sx0: number,
  sy0: number,
  sw: number,
  sh: number,
  dw: number,
  dh: number,
  excludePixel?: (sx: number, sy: number) => boolean
): Uint8Array {
  const out = new Uint8Array(dw * dh * 4);
  const scaleX = sw / dw;
  const scaleY = sh / dh;

  for (let dy = 0; dy < dh; dy++) {
    const fsy0 = sy0 + dy * scaleY;
    const fsy1 = sy0 + (dy + 1) * scaleY;
    const iy0 = Math.max(0, Math.floor(fsy0));
    const iy1 = Math.min(src.height - 1, Math.floor(fsy1));

    for (let dx = 0; dx < dw; dx++) {
      const fsx0 = sx0 + dx * scaleX;
      const fsx1 = sx0 + (dx + 1) * scaleX;
      const ix0 = Math.max(0, Math.floor(fsx0));
      const ix1 = Math.min(src.width - 1, Math.floor(fsx1));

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
          if (excludePixel && excludePixel(sx, sy)) continue;
          const si = (sy * src.width + sx) * 4;
          const a = src.data[si + 3] / 255;
          sumA += a * w;
          sumR += src.data[si] * a * w;
          sumG += src.data[si + 1] * a * w;
          sumB += src.data[si + 2] * a * w;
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

    const resized = downsamplePremultipliedBox(
      src,
      seg.sx0,
      seg.sy0,
      sw,
      sh,
      dw,
      dh,
      seg.excludePixel
    );

    const anchorScaledX = Math.round(seg.anchorLocalXInSrc * SCALE);
    const cellX = i * CELL_W;
    const ox = Math.max(4, Math.min(CELL_W - dw - 4, seg.targetAnchorXInCell - anchorScaledX));
    // Preserva la elevación aérea real relativa al suelo de origen (SOURCE_GROUND_Y = 548)
    const rawOy = Math.round(GROUND_Y - (SOURCE_GROUND_Y - seg.sy0 + 1) * SCALE) + 1;
    const oy = Math.max(2, Math.min(CELL_H - dh - 2, rawOy));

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
    id: 'ninja_unarmed_attack',
    image: '/assets/sprites/player/ninja_unarmed_attack.png',
    cols: COLS,
    rows: ROWS,
    totalFrames: COLS,
    width: outW,
    height: outH,
    hitFrame: 1,
    hitFrames: [1, 2],
    frames: framesMeta,
    frameDurations: SEGMENTS.map((s) => s.durationTicks),
  };
  fs.writeFileSync(OUT_META, JSON.stringify(metaObj, null, 2) + '\n');
  console.log('Generated:', OUT_PNG, outW, 'x', outH);
}

main();
