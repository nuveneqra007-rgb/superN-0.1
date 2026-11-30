// ==============================================================================
// fix_ninja_stitch.ts — Reensamblado exacto de piezas divididas entre celdas
// en ninja_walk.png, ninja_run.png y ninja_roll.png (sin cortes ni costuras blancas)
// ==============================================================================

import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';

const DIR = path.resolve('public/assets/sprites/player');

interface PixelBuf {
  w: number;
  h: number;
  data: Uint8Array;
}

function readSheet(file: string): PNG {
  return PNG.sync.read(fs.readFileSync(path.join(DIR, file)));
}

function writeSheet(file: string, w: number, h: number, data: Uint8Array): void {
  const out = new PNG({ width: w, height: h });
  out.data = Buffer.from(data);
  fs.writeFileSync(path.join(DIR, file), PNG.sync.write(out));
}

function extractRect(png: PNG, rx: number, ry: number, rw: number, rh: number): PixelBuf {
  const data = new Uint8Array(rw * rh * 4);
  for (let y = 0; y < rh; y++) {
    const sy = ry + y;
    if (sy < 0 || sy >= png.height) continue;
    for (let x = 0; x < rw; x++) {
      const sx = rx + x;
      if (sx < 0 || sx >= png.width) continue;
      const si = (sy * png.width + sx) * 4;
      const di = (y * rw + x) * 4;
      data[di] = png.data[si];
      data[di + 1] = png.data[si + 1];
      data[di + 2] = png.data[si + 2];
      data[di + 3] = png.data[si + 3];
    }
  }
  return { w: rw, h: rh, data };
}

function clearRect(buf: PixelBuf, minX: number, maxX: number, minY: number, maxY: number): void {
  for (let y = Math.max(0, minY); y <= Math.min(buf.h - 1, maxY); y++) {
    for (let x = Math.max(0, minX); x <= Math.min(buf.w - 1, maxX); x++) {
      const i = (y * buf.w + x) * 4;
      buf.data[i] = 0;
      buf.data[i + 1] = 0;
      buf.data[i + 2] = 0;
      buf.data[i + 3] = 0;
    }
  }
}

function concatHorizontal(left: PixelBuf, right: PixelBuf, gapOverlap = 0): PixelBuf {
  const lb = getBounds(left);
  const rb = getBounds(right);
  if (!lb) return right;
  if (!rb) return left;
  const lw = lb.maxX - lb.minX + 1;
  const rw = rb.maxX - rb.minX + 1;
  const totalW = lw + rw - gapOverlap;
  const h = Math.max(left.h, right.h);
  const data = new Uint8Array(totalW * h * 4);

  for (let y = 0; y < left.h; y++) {
    for (let x = lb.minX; x <= lb.maxX; x++) {
      const si = (y * left.w + x) * 4;
      if (left.data[si + 3] === 0) continue;
      const dx = x - lb.minX;
      const di = (y * totalW + dx) * 4;
      data[di] = left.data[si];
      data[di + 1] = left.data[si + 1];
      data[di + 2] = left.data[si + 2];
      data[di + 3] = left.data[si + 3];
    }
  }

  const rightOffsetX = lw - gapOverlap;
  for (let y = 0; y < right.h; y++) {
    for (let x = rb.minX; x <= rb.maxX; x++) {
      const si = (y * right.w + x) * 4;
      if (right.data[si + 3] === 0) continue;
      const dx = rightOffsetX + (x - rb.minX);
      if (dx < 0 || dx >= totalW) continue;
      const di = (y * totalW + dx) * 4;
      data[di] = right.data[si];
      data[di + 1] = right.data[si + 1];
      data[di + 2] = right.data[si + 2];
      data[di + 3] = right.data[si + 3];
    }
  }

  return { w: totalW, h, data };
}

function getBounds(buf: PixelBuf) {
  let minX = buf.w, maxX = -1, minY = buf.h, maxY = -1;
  for (let y = 0; y < buf.h; y++) {
    for (let x = 0; x < buf.w; x++) {
      if (buf.data[(y * buf.w + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return maxX >= minX ? { minX, maxX, minY, maxY, w: maxX - minX + 1, h: maxY - minY + 1 } : null;
}

function pack6Frames(frames: PixelBuf[], dstCellW: number, dstCellH: number, groundYs: number[]): { w: number; h: number; data: Uint8Array } {
  const outW = dstCellW * 6;
  const outH = dstCellH;
  const out = new Uint8Array(outW * outH * 4);

  for (let i = 0; i < 6; i++) {
    const f = frames[i];
    const b = getBounds(f);
    if (!b) continue;
    const ox = Math.max(4, Math.min(dstCellW - b.w - 4, Math.round(dstCellW / 2 - b.w / 2)));
    const oy = Math.max(4, Math.min(dstCellH - b.h - 2, groundYs[i] - (b.h - 1)));
    for (let y = b.minY; y <= b.maxY; y++) {
      for (let x = b.minX; x <= b.maxX; x++) {
        const si = (y * f.w + x) * 4;
        if (f.data[si + 3] === 0) continue;
        const dx = i * dstCellW + ox + (x - b.minX);
        const dy = oy + (y - b.minY);
        const di = (dy * outW + dx) * 4;
        out[di] = f.data[si];
        out[di + 1] = f.data[si + 1];
        out[di + 2] = f.data[si + 2];
        out[di + 3] = f.data[si + 3];
      }
    }
  }
  return { w: outW, h: outH, data: out };
}

function fixNinjaWalk(): void {
  const png = readSheet('ninja_walk.png');
  const cw = png.width / 6; // 200
  const frames: PixelBuf[] = [];
  for (let i = 0; i < 6; i++) {
    frames.push(extractRect(png, i * cw, 0, cw, png.height));
  }
  // C1 tiene residuo [15..28, 125..170] del puño derecho de F0: eliminarlo de C1
  clearRect(frames[1], 0, 28, 115, 180);

  const res = pack6Frames(frames, 210, 290, [275, 275, 275, 275, 275, 275]);
  writeSheet('ninja_walk.png', res.w, res.h, res.data);
  console.log('[FixNinja] ninja_walk.png limpiado ->', res.w, 'x', res.h);
}

function fixNinjaRun(): void {
  const png = readSheet('ninja_run.png');
  const cw = png.width / 6; // 200
  const c0 = extractRect(png, 0 * cw, 0, cw, png.height);
  const c1 = extractRect(png, 1 * cw, 0, cw, png.height);
  const c2 = extractRect(png, 2 * cw, 0, cw, png.height);
  const c3 = extractRect(png, 3 * cw, 0, cw, png.height);
  const c4 = extractRect(png, 4 * cw, 0, cw, png.height);
  const c5 = extractRect(png, 5 * cw, 0, cw, png.height);

  // C1 tiene puño suelto [4..25, 113..163] de F0 -> limpiarlo
  clearRect(c1, 0, 25, 100, 175);
  // C2 tiene cabeza/hombro derecho de F1 en [12..30, 40..152] -> extraerlo y pegarlo al borde derecho de F1!
  const f1RightPiece = extractRect(c2, 10, 0, 21, png.height);
  clearRect(f1RightPiece, 0, 21, 155, 290); // conservar solo la parte superior (cara/pecho) de F1
  clearRect(c2, 0, 32, 30, 160); // limpiarlo de C2 (conservar pierna trasera [12..50, 184..244] de F2)

  // Unir C1 (sin margen derecho vacío) + f1RightPiece sin costura
  const f1Stitched = concatHorizontal(c1, f1RightPiece, 0);

  // Limpiar bordes flotantes en esquina inferior derecha de C3 [162..181, 225..275] y C4 [181..194, 225..275]
  clearRect(c3, 160, 199, 220, 280);
  clearRect(c4, 179, 199, 220, 280);

  const res = pack6Frames([c0, f1Stitched, c2, c3, c4, c5], 230, 290, [275, 275, 275, 275, 275, 275]);
  writeSheet('ninja_run.png', res.w, res.h, res.data);
  console.log('[FixNinja] ninja_run.png reensamblado ->', res.w, 'x', res.h);
}

function fixNinjaRoll(): void {
  const png = readSheet('ninja_roll.png');
  const cw = png.width / 6; // 200
  const c0 = extractRect(png, 0 * cw, 0, cw, png.height);
  const c1 = extractRect(png, 1 * cw, 0, cw, png.height);
  const c2 = extractRect(png, 2 * cw, 0, cw, png.height);
  const c3 = extractRect(png, 3 * cw, 0, cw, png.height);
  const c4 = extractRect(png, 4 * cw, 0, cw, png.height);
  const c5 = extractRect(png, 5 * cw, 0, cw, png.height);

  // F1 = C1 + C2[4..41]
  const f1Right = extractRect(c2, 0, 0, 45, png.height);
  clearRect(c2, 0, 50, 0, png.height);
  const f1 = concatHorizontal(c1, f1Right, 0);

  // F2 = C2[91..199] + C3[4..51]
  const f2Right = extractRect(c3, 0, 0, 55, png.height);
  clearRect(c3, 0, 60, 0, png.height);
  const f2 = concatHorizontal(c2, f2Right, 0);

  // F3 = C3[95..199] + C4[5..13]
  const f3Right = extractRect(c4, 0, 0, 16, png.height);
  clearRect(c4, 0, 18, 0, png.height);
  const f3 = concatHorizontal(c3, f3Right, 0);

  const res = pack6Frames([c0, f1, f2, f3, c4, c5], 250, 290, [275, 275, 275, 252, 275, 275]);
  writeSheet('ninja_roll.png', res.w, res.h, res.data);
  console.log('[FixNinja] ninja_roll.png reensamblado ->', res.w, 'x', res.h);
}

fixNinjaWalk();
fixNinjaRun();
fixNinjaRoll();
