import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';

const SRC_PATH = path.resolve(
  'public/assets/aistudio/Gemini_Generated_Image_np1alvnp1alvnp1a_b630b79a.png'
);
const OUT_PNG = path.resolve('public/assets/sprites/player/ninja_axe_attack.png');
const OUT_META = path.resolve('public/assets/sprites/player/ninja_axe_attack.meta.json');

const CELL_W = 500;
const CELL_H = 360;
const GROUND_Y = 344;
const COLS = 3;
const ROWS = 1;
const SCALE = 220 / 426; // Iguala la altura ojo-a-suelo del Ninja (220px) a ninja_walk.png

interface SegmentSpec {
  sx0: number;
  sx1: number;
  sy0: number;
  sy1: number;
  anchorLocalXInSrc: number;
  targetAnchorXInCell: number;
  phase: 'windup' | 'active' | 'recovery';
  durationTicks: number;
}

const SEGMENTS: SegmentSpec[] = [
  {
    // Frame 0: Windup (hacha alzada a dos manos por encima de la cabeza)
    sx0: 28,
    sx1: 452,
    sy0: 38,
    sy1: 662,
    anchorLocalXInSrc: 222.5,
    targetAnchorXInCell: 180,
    phase: 'windup',
    durationTicks: 4,
  },
  {
    // Frame 1: Active (tajo descendente en arco ígneo blanco y naranja con estela de velocidad)
    sx0: 546,
    sx1: 1146,
    sy0: 19,
    sy1: 662,
    anchorLocalXInSrc: 206.5,
    targetAnchorXInCell: 180,
    phase: 'active',
    durationTicks: 5,
  },
  {
    // Frame 2: Recovery (postura baja agazapada tras el hachazo contra el suelo)
    sx0: 1185,
    sx1: 1555,
    sy0: 275,
    sy1: 662,
    anchorLocalXInSrc: 184.5,
    targetAnchorXInCell: 180,
    phase: 'recovery',
    durationTicks: 4,
  },
];

function downsamplePremultipliedBox(
  src: PNG,
  sx0: number,
  sy0: number,
  sw: number,
  sh: number,
  dw: number,
  dh: number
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
          const si = (sy * src.width + sx) * 4;
          const a = src.data[si + 3] / 255;
          let r = src.data[si];
          let g = src.data[si + 1];
          let b = src.data[si + 2];

          // Corrige artefactos magenta aislados en la estela naranja del arco de corte
          if (a > 0 && r > 150 && b > 100 && g < 110 && b > g + 25) {
            r = 255;
            g = 90;
            b = 18;
          }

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

    const resized = downsamplePremultipliedBox(src, seg.sx0, seg.sy0, sw, sh, dw, dh);

    const anchorScaledX = Math.round(seg.anchorLocalXInSrc * SCALE);
    const cellX = i * CELL_W;
    const ox = Math.max(4, Math.min(CELL_W - dw - 4, seg.targetAnchorXInCell - anchorScaledX));
    const oy = Math.max(2, Math.min(CELL_H - dh - 2, GROUND_Y - dh + 1));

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
    id: 'ninja_axe_attack',
    image: '/assets/sprites/player/ninja_axe_attack.png',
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
