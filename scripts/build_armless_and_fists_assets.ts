import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

type RGBA = [number, number, number, number];
type HeroId = 'ninja' | 'gymrat' | 'santaclo';
type SheetKind = 'idle' | 'walk' | 'run' | 'jump' | 'shoot' | 'attack';

const TRANSPARENT: RGBA = [0, 0, 0, 0];
const BLACK: RGBA = [0, 0, 0, 255];

function hexToRgba(hex: string): RGBA {
  const c = hex.replace('#', '');
  return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16), 255];
}

function getPx(png: PNG, x: number, y: number): RGBA {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return TRANSPARENT;
  const i = (y * png.width + x) * 4;
  return [png.data[i], png.data[i + 1], png.data[i + 2], png.data[i + 3]];
}

function setPx(png: PNG, x: number, y: number, c: RGBA): void {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const i = (y * png.width + x) * 4;
  png.data[i] = c[0];
  png.data[i + 1] = c[1];
  png.data[i + 2] = c[2];
  png.data[i + 3] = c[3];
}

function readOriginalPng(relPath: string): PNG {
  const backupPath = relPath.startsWith('public/assets/characters/')
    ? path.resolve('/tmp/orig_sprites/characters', relPath.replace('public/assets/characters/', ''))
    : path.resolve('/tmp/orig_sprites/player', relPath.replace('public/assets/sprites/player/', ''));
  const srcPath = fs.existsSync(backupPath) ? backupPath : path.resolve(process.cwd(), relPath);
  return PNG.sync.read(fs.readFileSync(srcPath));
}

function writeOutPng(relPath: string, png: PNG): void {
  const outPath = path.resolve(process.cwd(), relPath);
  fs.writeFileSync(outPath, PNG.sync.write(png));
}

function extractCell(sheet: PNG, col: number, row: number, cols: number, rows: number): PNG {
  const cw = Math.floor(sheet.width / cols);
  const ch = Math.floor(sheet.height / rows);
  const cell = new PNG({ width: cw, height: ch });
  const sx0 = col * cw;
  const sy0 = row * ch;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const p = getPx(sheet, sx0 + x, sy0 + y);
      if (p[3] < 90) {
        setPx(cell, x, y, TRANSPARENT);
      } else {
        setPx(cell, x, y, [p[0], p[1], p[2], 255]);
      }
    }
  }
  return cell;
}

function blitCell(dst: PNG, cell: PNG, col: number, row: number): void {
  const sx0 = col * cell.width;
  const sy0 = row * cell.height;
  for (let y = 0; y < cell.height; y++) {
    for (let x = 0; x < cell.width; x++) {
      setPx(dst, sx0 + x, sy0 + y, getPx(cell, x, y));
    }
  }
}

interface BBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function getOpaqueBBox(png: PNG, x0 = 0, y0 = 0, x1 = png.width - 1, y1 = png.height - 1): BBox | null {
  let minX = png.width;
  let maxX = -1;
  let minY = png.height;
  let maxY = -1;
  for (let y = Math.max(0, y0); y <= Math.min(png.height - 1, y1); y++) {
    for (let x = Math.max(0, x0); x <= Math.min(png.width - 1, x1); x++) {
      if (getPx(png, x, y)[3] > 80) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return maxX >= 0 ? { minX, maxX, minY, maxY } : null;
}

function isSkinPixel(p: RGBA): boolean {
  const [r, g, b, a] = p;
  if (a < 80) return false;
  return r > 175 && g > 90 && g < 185 && b > 45 && b < 145 && r - b > 45;
}

function isRedCoatPixel(p: RGBA): boolean {
  const [r, g, b, a] = p;
  if (a < 80) return false;
  return r > 110 && g < 75 && b < 75 && r - g > 55;
}

function isWhitePixel(p: RGBA): boolean {
  const [r, g, b, a] = p;
  return a > 80 && r > 195 && g > 195 && b > 195;
}

function isDarkPixel(p: RGBA): boolean {
  const [r, g, b, a] = p;
  if (a < 80) return false;
  return r < 55 && g < 55 && b < 55;
}

function medianSpanInWindow(
  png: PNG,
  yStart: number,
  yEnd: number,
  xMin: number,
  xMax: number
): { midX: number; width: number; left: number; right: number } {
  const mids: number[] = [];
  const lefts: number[] = [];
  const rights: number[] = [];
  const x0 = Math.max(0, Math.round(xMin));
  const x1 = Math.min(png.width - 1, Math.round(xMax));
  for (let y = Math.max(0, Math.round(yStart)); y <= Math.min(png.height - 1, Math.round(yEnd)); y++) {
    let l = png.width;
    let r = -1;
    for (let x = x0; x <= x1; x++) {
      if (getPx(png, x, y)[3] > 80) {
        if (x < l) l = x;
        if (x > r) r = x;
      }
    }
    if (r >= l && r - l >= 3) {
      mids.push((l + r) / 2);
      lefts.push(l);
      rights.push(r);
    }
  }
  if (mids.length === 0) {
    const fallbackMid = (x0 + x1) / 2;
    return { midX: fallbackMid, width: 12, left: fallbackMid - 6, right: fallbackMid + 6 };
  }
  mids.sort((a, b) => a - b);
  lefts.sort((a, b) => a - b);
  rights.sort((a, b) => a - b);
  const midX = mids[Math.floor(mids.length * 0.5)];
  const left = lefts[Math.floor(lefts.length * 0.5)];
  const right = rights[Math.floor(rights.length * 0.5)];
  return { midX, width: Math.max(4, right - left), left, right };
}

/**
 * Finds the central head landmark in a cell while ignoring overhead raised arms,
 * swords, guns, and muzzle flashes.
 */
function findHeadLandmarks(
  cell: PNG,
  hero: HeroId,
  bbox: BBox,
  block: number,
  legMidX: number
): { headCenterX: number; headTopY: number; neckY: number } {
  const searchX0 = Math.max(0, Math.round(legMidX - block * 8.5));
  const searchX1 = Math.min(cell.width - 1, Math.round(legMidX + block * 8.5));
  const upperLimitY = Math.max(bbox.minY, Math.round(bbox.maxY - block * 26.5));
  const lowerLimitY = Math.min(bbox.maxY - Math.round(block * 7), Math.round(bbox.minY + (bbox.maxY - bbox.minY) * 0.56));

  if (hero === 'ninja') {
    const eyeRows: number[] = [];
    const eyeXs: number[] = [];
    for (let y = Math.max(2, upperLimitY); y <= lowerLimitY; y++) {
      let rowSkinCount = 0;
      let sumX = 0;
      for (let x = searchX0; x <= searchX1; x++) {
        const p = getPx(cell, x, y);
        if (isSkinPixel(p)) {
          const above = getPx(cell, x, Math.max(0, y - Math.max(2, Math.round(block * 0.7))));
          const below = getPx(cell, x, Math.min(cell.height - 1, y + Math.max(2, Math.round(block * 0.7))));
          if ((isDarkPixel(above) || above[0] < 75) && (isDarkPixel(below) || below[0] < 75)) {
            rowSkinCount++;
            sumX += x;
          }
        }
      }
      if (rowSkinCount >= Math.max(2, Math.round(block * 0.8))) {
        eyeRows.push(y);
        eyeXs.push(sumX / rowSkinCount);
      }
    }
    if (eyeRows.length > 0) {
      // Pick the TOPMOST coherent cluster (so lower chest skin fists never hijack the median)
      const topClusterEnd = eyeRows.findIndex((yr, i) => i > 0 && yr - eyeRows[i - 1] > block * 1.6);
      const count = topClusterEnd === -1 ? eyeRows.length : topClusterEnd;
      const midIdx = Math.floor(count * 0.5);
      const eyeY = eyeRows[midIdx];
      const headMid = eyeXs[midIdx];
      return {
        headCenterX: Math.round(headMid),
        headTopY: Math.max(0, Math.round(eyeY - block * 3.0)),
        neckY: Math.round(eyeY + block * 1.8),
      };
    }
  } else if (hero === 'santaclo') {
    const whiteRows: number[] = [];
    const whiteXs: number[] = [];
    for (let y = Math.max(1, upperLimitY); y <= lowerLimitY; y++) {
      let rowW = 0;
      let sumX = 0;
      for (let x = searchX0; x <= searchX1; x++) {
        if (isWhitePixel(getPx(cell, x, y))) {
          rowW++;
          sumX += x;
        }
      }
      if (rowW >= Math.max(3, Math.round(block * 2.2))) {
        whiteRows.push(y);
        whiteXs.push(sumX / rowW);
      }
    }
    if (whiteRows.length > 0) {
      const brimY = whiteRows[0];
      const headMid = whiteXs[0];
      return {
        headCenterX: Math.round(headMid),
        headTopY: Math.max(0, Math.round(brimY - block * 2.4)),
        neckY: Math.round(brimY + block * 2.7),
      };
    }
  } else if (hero === 'gymrat') {
    const glassRows: number[] = [];
    const glassXs: number[] = [];
    for (let y = Math.max(2, upperLimitY); y <= lowerLimitY; y++) {
      let darkRun = 0;
      let sumX = 0;
      for (let x = searchX0; x <= searchX1; x++) {
        const p = getPx(cell, x, y);
        if (isDarkPixel(p)) {
          const leftSkin = isSkinPixel(getPx(cell, x - Math.round(block * 1.2), y));
          const upSkin = isSkinPixel(getPx(cell, x, Math.max(0, y - Math.round(block * 1.0))));
          const downSkin = isSkinPixel(getPx(cell, x, Math.min(cell.height - 1, y + Math.round(block * 1.0))));
          if (upSkin || downSkin || leftSkin) {
            darkRun++;
            sumX += x;
          }
        }
      }
      if (darkRun >= Math.max(3, Math.round(block * 1.4))) {
        glassRows.push(y);
        glassXs.push(sumX / darkRun);
      }
    }
    if (glassRows.length > 0) {
      // Pick the lowest sunglasses row in the top cluster (avoids raised overhead arm outlines)
      const topClusterEnd = glassRows.findIndex((yr, i) => i > 0 && yr - glassRows[i - 1] > block * 2.0);
      const count = topClusterEnd === -1 ? glassRows.length : topClusterEnd;
      const midIdx = Math.floor(count * 0.5);
      const glassY = glassRows[midIdx];
      const headMid = glassXs[midIdx];
      return {
        headCenterX: Math.round(headMid),
        headTopY: Math.max(0, Math.round(glassY - block * 2.2)),
        neckY: Math.round(glassY + block * 2.1),
      };
    }
  }

  for (let y = upperLimitY; y <= lowerLimitY; y++) {
    let l = cell.width;
    let r = -1;
    let count = 0;
    for (let x = searchX0; x <= searchX1; x++) {
      if (getPx(cell, x, y)[3] > 80) {
        if (x < l) l = x;
        if (x > r) r = x;
        count++;
      }
    }
    if (count >= block * 3.8 && r - l >= block * 4.0) {
      const headSpan = medianSpanInWindow(cell, y, y + block * 4.5, searchX0, searchX1);
      return {
        headCenterX: Math.round(headSpan.midX),
        headTopY: y,
        neckY: Math.round(y + block * 4.9),
      };
    }
  }

  return {
    headCenterX: Math.round(legMidX),
    headTopY: bbox.minY,
    neckY: Math.round(bbox.minY + block * 5.0),
  };
}

function addOutlineAroundBand(cell: PNG, yStart: number, yEnd: number, thickness: number): void {
  const toOutline: Array<[number, number]> = [];
  const t = Math.max(1, Math.round(thickness));
  for (let y = Math.max(1, yStart - t); y <= Math.min(cell.height - 2, yEnd + t); y++) {
    for (let x = 1; x < cell.width - 1; x++) {
      if (getPx(cell, x, y)[3] > 0) continue;
      let nearOpaque = false;
      for (let dy = -t; dy <= t && !nearOpaque; dy++) {
        for (let dx = -t; dx <= t && !nearOpaque; dx++) {
          if (Math.abs(dx) + Math.abs(dy) > t + 1) continue;
          const p = getPx(cell, x + dx, y + dy);
          if (p[3] > 80 && !isDarkPixel(p)) {
            nearOpaque = true;
          }
        }
      }
      if (nearOpaque) {
        toOutline.push([x, y]);
      }
    }
  }
  for (const [x, y] of toOutline) {
    setPx(cell, x, y, BLACK);
  }
}

function pruneDisconnectedFragments(cell: PNG, bbox: BBox, neckY: number, waistY: number): void {
  const visited = new Uint8Array(cell.width * cell.height);
  const queue: number[] = [];
  const figH = Math.max(16, bbox.maxY - bbox.minY + 1);
  const seedRanges: Array<[number, number]> = [
    [neckY, waistY],
    [Math.max(0, bbox.maxY - Math.round(figH * 0.25)), bbox.maxY],
  ];
  for (const [sy0, sy1] of seedRanges) {
    for (let y = Math.max(0, sy0); y <= Math.min(cell.height - 1, sy1); y++) {
      for (let x = bbox.minX; x <= bbox.maxX; x++) {
        if (getPx(cell, x, y)[3] > 80) {
          const idx = y * cell.width + x;
          if (!visited[idx]) {
            visited[idx] = 1;
            queue.push(idx);
          }
        }
      }
    }
  }

  let qHead = 0;
  while (qHead < queue.length) {
    const cur = queue[qHead++];
    const cx = cur % cell.width;
    const cy = Math.floor(cur / cell.width);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= cell.width || ny >= cell.height) continue;
        const nIdx = ny * cell.width + nx;
        if (visited[nIdx]) continue;
        if (getPx(cell, nx, ny)[3] > 80) {
          visited[nIdx] = 1;
          queue.push(nIdx);
        }
      }
    }
  }

  for (let y = 0; y < cell.height; y++) {
    for (let x = 0; x < cell.width; x++) {
      const idx = y * cell.width + x;
      if (getPx(cell, x, y)[3] > 0 && !visited[idx]) {
        setPx(cell, x, y, TRANSPARENT);
      }
    }
  }
}

function stripArmsFromCell(cell: PNG, hero: HeroId, sheetKind: SheetKind, sheetBlock: number): void {
  const bbox = getOpaqueBBox(cell);
  if (!bbox) return;

  const legSpan = medianSpanInWindow(
    cell,
    Math.max(bbox.minY, bbox.maxY - Math.round(sheetBlock * 6.5)),
    Math.max(bbox.minY, bbox.maxY - Math.round(sheetBlock * 0.8)),
    bbox.minX,
    bbox.maxX
  );

  const { headCenterX, headTopY, neckY: rawNeckY } = findHeadLandmarks(cell, hero, bbox, sheetBlock, legSpan.midX);

  const rawBodyH = bbox.maxY - headTopY + 1;
  const block = rawBodyH < sheetBlock * 17 ? Math.max(2, Math.round(rawBodyH / 18)) : sheetBlock;

  const neckY = Math.max(headTopY + Math.round(block * 4.1), rawNeckY);
  const waistY = Math.min(bbox.maxY - Math.round(block * 5.0), neckY + Math.round(block * 8.1));
  const torsoH = Math.max(block * 4, waistY - neckY);

  // Anchor waist center tightly on upper thighs/hips (immune to outstretched fists)
  const waistSpan = medianSpanInWindow(
    cell,
    Math.min(bbox.maxY - block * 2, waistY + Math.round(block * 1.2)),
    Math.min(bbox.maxY - block, waistY + Math.round(block * 3.2)),
    legSpan.midX - block * 4.2,
    legSpan.midX + block * 4.2
  );

  const leanOffset = sheetKind === 'run' ? block * 0.45 : 0;

  const halfShoulder =
    hero === 'gymrat' ? block * 3.1 : hero === 'santaclo' ? block * 3.05 : block * 2.55;
  const halfWaist =
    hero === 'gymrat' ? block * 2.25 : hero === 'santaclo' ? block * 2.8 : block * 2.2;

  const getTorsoEnvelope = (y: number): { left: number; right: number; center: number } => {
    const t = Math.max(0, Math.min(1, (y - neckY) / torsoH));
    const center = headCenterX * (1 - t) + waistSpan.midX * t + leanOffset * (0.5 - t);
    const shoulderEase = t < 0.14 ? 0.85 + 0.15 * (t / 0.14) : 1;
    const halfW = (halfShoulder * (1 - t) + halfWaist * t) * shoulderEase;
    return {
      left: Math.round(center - halfW),
      right: Math.round(center + halfW),
      center: Math.round(center),
    };
  };

  // Clean above neckY outside head box (erases overhead arms, swords, flashes)
  const headHalf = hero === 'santaclo' ? block * 3.2 : block * 3.05;
  const hatTopAllowed =
    hero === 'santaclo'
      ? Math.max(0, headTopY - Math.round(block * 1.4))
      : Math.max(0, headTopY - (sheetKind === 'attack' ? 0 : Math.round(block * 0.35)));
  for (let y = 0; y < neckY; y++) {
    for (let x = 0; x < cell.width; x++) {
      if (getPx(cell, x, y)[3] === 0) continue;
      if (y < hatTopAllowed) {
        setPx(cell, x, y, TRANSPARENT);
        continue;
      }
      const allowNinjaBand =
        hero === 'ninja' &&
        sheetKind !== 'shoot' &&
        y >= headTopY + block * 1.8 &&
        y <= headTopY + block * 3.9 &&
        x >= headCenterX - headHalf - block * 2.0 &&
        x <= headCenterX - headHalf;
      if (allowNinjaBand) continue;

      if (x < headCenterX - headHalf || x > headCenterX + headHalf) {
        setPx(cell, x, y, TRANSPARENT);
      }
    }
  }

  // On shoot sheets, erase everything outside torso/legs down near ankles
  if (sheetKind === 'shoot') {
    for (let y = neckY; y <= Math.min(bbox.maxY - block * 2.0, waistY + Math.round(block * 4.5)); y++) {
      const env = getTorsoEnvelope(Math.min(waistY, y));
      const margin = y > waistY ? Math.round(block * 2.4) : 1;
      for (let x = 0; x < cell.width; x++) {
        if (x < env.left - margin || x > env.right + margin) {
          setPx(cell, x, y, TRANSPARENT);
        }
      }
    }
  }

  if (hero === 'ninja') {
    const suitBase: RGBA = [16, 16, 20, 255];
    const suitHi: RGBA = [36, 38, 44, 255];

    for (let y = neckY; y <= waistY; y++) {
      const env = getTorsoEnvelope(y);
      const t = (y - neckY) / torsoH;
      for (let x = 0; x < cell.width; x++) {
        if (x < env.left || x > env.right) {
          if (getPx(cell, x, y)[3] > 0) setPx(cell, x, y, TRANSPARENT);
        }
      }
      for (let x = env.left; x <= env.right; x++) {
        const p = getPx(cell, x, y);
        if (t > 0.88 && isDarkPixel(p)) continue;
        setPx(cell, x, y, x > env.center + block * 0.3 ? suitHi : suitBase);
      }
    }
  } else if (hero === 'gymrat') {
    const skinMid: RGBA = [235, 114, 52, 255];
    const skinHi: RGBA = [252, 134, 72, 255];
    const skinShade: RGBA = [196, 86, 36, 255];

    for (let y = neckY; y <= waistY; y++) {
      const env = getTorsoEnvelope(y);
      const t = (y - neckY) / torsoH;
      for (let x = 0; x < cell.width; x++) {
        if (x < env.left || x > env.right) {
          if (getPx(cell, x, y)[3] > 0) setPx(cell, x, y, TRANSPARENT);
        }
      }
      for (let x = env.left; x <= env.right; x++) {
        const p = getPx(cell, x, y);
        if (t > 0.87 && isDarkPixel(p)) continue;

        const isCenterAbs = Math.abs(x - env.center) < block * 0.4 && t > 0.45 && t < 0.85;
        const isPecLine = t >= 0.33 && t <= 0.42 && Math.abs(x - env.center) < (env.right - env.left) * 0.32;
        const isLeftShade = x < env.left + block * 1.6;

        if (isPecLine && Math.abs(x - env.center) > block * 0.4) {
          setPx(cell, x, y, skinShade);
        } else if (isCenterAbs || isLeftShade) {
          setPx(cell, x, y, skinShade);
        } else if (x > env.center + block * 0.45 && t < 0.5) {
          setPx(cell, x, y, skinHi);
        } else {
          setPx(cell, x, y, skinMid);
        }
      }
    }
  } else {
    // Santaclo (clean armless silhouette, no bent back elbow bump)
    const coatBase: RGBA = [168, 24, 12, 255];
    const coatHi: RGBA = [208, 42, 20, 255];
    const beltGold: RGBA = [234, 179, 8, 255];
    const beardWhite: RGBA = [236, 236, 240, 255];
    const beltDark: RGBA = [24, 24, 28, 255];

    for (let y = neckY; y <= waistY; y++) {
      const env = getTorsoEnvelope(y);
      const t = (y - neckY) / torsoH;
      for (let x = 0; x < cell.width; x++) {
        if (x < env.left || x > env.right) {
          if (getPx(cell, x, y)[3] > 0) setPx(cell, x, y, TRANSPARENT);
        }
      }

      for (let x = env.left; x <= env.right; x++) {
        const p = getPx(cell, x, y);
        const isBeardZone = t < 0.42 && x >= env.center - block * 0.65 && x <= env.center + block * 1.9;
        const isBeltRow = t >= 0.72 && t <= 0.88;
        const isBuckle = isBeltRow && Math.abs(x - (env.center + block * 0.5)) < block * 0.9;

        if (isBeardZone && isWhitePixel(p)) {
          setPx(cell, x, y, beardWhite);
        } else if (isBuckle) {
          setPx(cell, x, y, beltGold);
        } else if (isBeltRow) {
          setPx(cell, x, y, beltDark);
        } else if (t > 0.88 && isDarkPixel(p)) {
          // keep trouser seam
        } else {
          setPx(cell, x, y, x > env.center + block * 0.25 ? coatHi : coatBase);
        }
      }
    }
  }

  // Trim belt-level horizontal outline whiskers/fists sticking out past hips (all heroes)
  const hipEnv = getTorsoEnvelope(waistY);
  const hipMargin = Math.round(block * 1.5);
  for (let y = waistY + 1; y <= Math.min(bbox.maxY - block * 3, waistY + Math.round(block * 1.35)); y++) {
    for (let x = 0; x < cell.width; x++) {
      if (x < hipEnv.left - hipMargin || x > hipEnv.right + hipMargin) {
        setPx(cell, x, y, TRANSPARENT);
      }
    }
  }

  if (sheetKind === 'attack') {
    for (let y = neckY; y <= Math.min(bbox.maxY - block * 2.5, waistY + Math.round(block * 2.2)); y++) {
      const env = getTorsoEnvelope(Math.min(waistY, y));
      const margin = y > waistY ? Math.round(block * 2.2) : Math.round(block * 0.35);
      for (let x = 0; x < cell.width; x++) {
        if (x > env.right + margin) {
          setPx(cell, x, y, TRANSPARENT);
        }
      }
    }
  }

  addOutlineAroundBand(cell, neckY, waistY, Math.max(1, Math.round(block * 0.85)));

  if (sheetKind === 'shoot' || sheetKind === 'attack') {
    const postBBox = getOpaqueBBox(cell);
    if (postBBox) {
      pruneDisconnectedFragments(cell, postBBox, neckY, waistY);
    }
  }
}

function estimateSheetBlock(cells: PNG[]): number {
  const heights: number[] = [];
  for (const c of cells) {
    const b = getOpaqueBBox(c);
    if (b) heights.push(b.maxY - b.minY + 1);
  }
  if (heights.length === 0) return 3;
  heights.sort((a, b) => a - b);
  // Use median (biased slightly toward standing height rather than tall overhead jump/swing outlier)
  const refH = heights[Math.min(heights.length - 1, Math.floor(heights.length * 0.4))];
  return Math.max(2, Math.round(refH / 23));
}

function processCharacterFile(
  relPath: string,
  hero: HeroId,
  cols: number,
  rows: number,
  sheetKind: SheetKind,
  mirrorOutPath?: string
): void {
  const src = readOriginalPng(relPath);
  const out = new PNG({ width: src.width, height: src.height });
  out.data.fill(0);

  const cells: PNG[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells.push(extractCell(src, c, r, cols, rows));
    }
  }

  const sheetBlock = estimateSheetBlock(cells);

  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = cells[idx++];
      stripArmsFromCell(cell, hero, sheetKind, sheetBlock);
      blitCell(out, cell, c, r);
    }
  }

  writeOutPng(relPath, out);
  if (mirrorOutPath) {
    writeOutPng(mirrorOutPath, out);
  }
  console.log(`Armless built: ${relPath} (${out.width}x${out.height}, ${cols}x${rows}, block=${sheetBlock})`);
}

// ---------------------------------------------------------------------------
// 2. Modular Unarmed ("Fists") Sprite Sheets (512x128, 8 cols x 2 rows of 64x64)
// ---------------------------------------------------------------------------
interface HeroPalette {
  id: HeroId;
  upperBase: RGBA;
  upperHi: RGBA;
  foreBase: RGBA;
  foreHi: RGBA;
  cuff: RGBA;
  cuffShadow: RGBA;
  handBase: RGBA;
  handHi: RGBA;
  radius: number;
}

const PALETTES: HeroPalette[] = [
  {
    id: 'ninja',
    upperBase: hexToRgba('#181818'),
    upperHi: hexToRgba('#303030'),
    foreBase: hexToRgba('#28282c'),
    foreHi: hexToRgba('#404046'),
    cuff: hexToRgba('#3f3f46'),
    cuffShadow: hexToRgba('#18181b'),
    handBase: hexToRgba('#ff9c6c'),
    handHi: hexToRgba('#ffac84'),
    radius: 1.05,
  },
  {
    id: 'gymrat',
    upperBase: hexToRgba('#ff7c3e'),
    upperHi: hexToRgba('#ff9562'),
    foreBase: hexToRgba('#ff7c3e'),
    foreHi: hexToRgba('#ff9562'),
    cuff: hexToRgba('#e2e8f0'),
    cuffShadow: hexToRgba('#94a3b8'),
    handBase: hexToRgba('#ff7c3e'),
    handHi: hexToRgba('#ff9562'),
    radius: 1.32,
  },
  {
    id: 'santaclo',
    upperBase: hexToRgba('#b42000'),
    upperHi: hexToRgba('#e82800'),
    foreBase: hexToRgba('#b42000'),
    foreHi: hexToRgba('#e82800'),
    cuff: hexToRgba('#ffffff'),
    cuffShadow: hexToRgba('#d0d0d0'),
    handBase: hexToRgba('#282828'),
    handHi: hexToRgba('#484848'),
    radius: 1.32,
  },
];

interface ArmJointSpec {
  elbowDx: number;
  elbowDy: number;
  handDx: number;
  handDy: number;
}

interface UnarmedPosePair {
  name: string;
  back: ArmJointSpec;
  front: ArmJointSpec;
}

const UNARMED_POSES: UnarmedPosePair[] = [
  {
    name: 'idle_relaxed',
    back: { elbowDx: -0.5, elbowDy: 4.5, handDx: 1.5, handDy: 8.5 },
    front: { elbowDx: -1.5, elbowDy: 4.5, handDx: 0.5, handDy: 8.8 },
  },
  {
    name: 'guard_fists',
    back: { elbowDx: 3.5, elbowDy: 3.0, handDx: 7.8, handDy: -0.5 },
    front: { elbowDx: 2.0, elbowDy: 4.0, handDx: 6.0, handDy: 1.2 },
  },
  {
    name: 'walk_0',
    back: { elbowDx: 2.0, elbowDy: 4.2, handDx: 5.5, handDy: 6.5 },
    front: { elbowDx: -3.0, elbowDy: 4.2, handDx: -5.0, handDy: 7.0 },
  },
  {
    name: 'walk_1',
    back: { elbowDx: 0.0, elbowDy: 4.5, handDx: 2.0, handDy: 8.2 },
    front: { elbowDx: -1.0, elbowDy: 4.5, handDx: 0.8, handDy: 8.4 },
  },
  {
    name: 'walk_2',
    back: { elbowDx: -2.8, elbowDy: 4.2, handDx: -4.6, handDy: 7.2 },
    front: { elbowDx: 2.4, elbowDy: 4.0, handDx: 5.8, handDy: 6.2 },
  },
  {
    name: 'run_0',
    back: { elbowDx: 3.5, elbowDy: 2.5, handDx: 7.5, handDy: 0.5 },
    front: { elbowDx: -4.2, elbowDy: 3.2, handDx: -1.5, handDy: 5.5 },
  },
  {
    name: 'run_1',
    back: { elbowDx: -4.0, elbowDy: 3.2, handDx: -1.2, handDy: 5.5 },
    front: { elbowDx: 3.8, elbowDy: 2.5, handDx: 7.8, handDy: 0.5 },
  },
  {
    name: 'jump',
    back: { elbowDx: 3.2, elbowDy: 1.5, handDx: 7.0, handDy: -2.0 },
    front: { elbowDx: -3.2, elbowDy: 2.5, handDx: -5.8, handDy: 4.5 },
  },
];

function paintArmCell(palette: HeroPalette, spec: ArmJointSpec, darkenFactor: number): PNG {
  const cellSize = 64;
  const gridDim = 32;
  const pivX = 16;
  const pivY = 16;
  const ex = pivX + spec.elbowDx;
  const ey = pivY + spec.elbowDy;
  const hx = pivX + spec.handDx;
  const hy = pivY + spec.handDy;

  const grid = new Uint8Array(gridDim * gridDim);
  const paintCapsule = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    rad: number,
    baseTag: number,
    hiTag: number
  ) => {
    const steps = Math.max(8, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const cx = x0 + (x1 - x0) * t;
      const cy = y0 + (y1 - y0) * t;
      for (let gy = 1; gy < gridDim - 1; gy++) {
        for (let gx = 1; gx < gridDim - 1; gx++) {
          if (Math.hypot(gx - cx, gy - cy) <= rad) {
            const hi = gy < cy - 0.15 || gx < cx - 0.35;
            grid[gy * gridDim + gx] = hi ? hiTag : baseTag;
          }
        }
      }
    }
  };

  const dx = hx - ex;
  const dy = hy - ey;
  const len = Math.max(1, Math.hypot(dx, dy));
  const wx = ex + dx * Math.max(0.2, (len - 1.4) / len);
  const wy = ey + dy * Math.max(0.2, (len - 1.4) / len);
  const cx = ex + dx * Math.max(0.15, (len - 1.8) / len);
  const cy = ey + dy * Math.max(0.15, (len - 1.8) / len);

  paintCapsule(pivX, pivY, ex, ey, palette.radius, 1, 2);
  paintCapsule(ex, ey, wx, wy, palette.radius * 0.92, 3, 4);
  paintCapsule(cx, cy, wx, wy, palette.radius * 1.04, 6, 5);
  paintCapsule(hx, hy, hx, hy, 1.5, 7, 8);

  const cellGrid = new Uint8Array(gridDim * gridDim);
  for (let gy = 0; gy < gridDim; gy++) {
    for (let gx = 0; gx < gridDim; gx++) {
      const val = grid[gy * gridDim + gx];
      if (val > 0) {
        cellGrid[gy * gridDim + gx] = val;
      } else {
        const up = gy > 0 ? grid[(gy - 1) * gridDim + gx] : 0;
        const dn = gy < gridDim - 1 ? grid[(gy + 1) * gridDim + gx] : 0;
        const lf = gx > 0 ? grid[gy * gridDim + (gx - 1)] : 0;
        const rt = gx < gridDim - 1 ? grid[gy * gridDim + (gx + 1)] : 0;
        if (up > 0 || dn > 0 || lf > 0 || rt > 0) {
          cellGrid[gy * gridDim + gx] = 9;
        }
      }
    }
  }

  const shade = (c: RGBA): RGBA =>
    darkenFactor >= 0.99
      ? c
      : [
          Math.max(0, Math.round(c[0] * darkenFactor)),
          Math.max(0, Math.round(c[1] * darkenFactor)),
          Math.max(0, Math.round(c[2] * darkenFactor)),
          c[3],
        ];

  const colorTable: Record<number, RGBA> = {
    0: TRANSPARENT,
    1: shade(palette.upperBase),
    2: shade(palette.upperHi),
    3: shade(palette.foreBase),
    4: shade(palette.foreHi),
    5: shade(palette.cuff),
    6: shade(palette.cuffShadow),
    7: shade(palette.handBase),
    8: shade(palette.handHi),
    9: BLACK,
  };

  const cellPng = new PNG({ width: cellSize, height: cellSize });
  cellPng.data.fill(0);
  for (let gy = 0; gy < gridDim; gy++) {
    for (let gx = 0; gx < gridDim; gx++) {
      const tag = cellGrid[gy * gridDim + gx];
      if (tag === 0) continue;
      const c = colorTable[tag];
      for (let py = 0; py < 2; py++) {
        for (let px = 0; px < 2; px++) {
          setPx(cellPng, gx * 2 + px, gy * 2 + py, c);
        }
      }
    }
  }
  return cellPng;
}

function buildUnarmedArmsSheet(palette: HeroPalette): void {
  const cellSize = 64;
  const cols = UNARMED_POSES.length;
  const rows = 2;
  const png = new PNG({ width: cols * cellSize, height: rows * cellSize });
  png.data.fill(0);

  for (let c = 0; c < cols; c++) {
    const pose = UNARMED_POSES[c];
    const backCell = paintArmCell(palette, pose.back, 0.78);
    const frontCell = paintArmCell(palette, pose.front, 1.0);
    blitCell(png, backCell, c, 0);
    blitCell(png, frontCell, c, 1);
  }

  const outPath = `public/assets/sprites/player/${palette.id}_unarmed_arms.png`;
  writeOutPng(outPath, png);
  console.log(`Generated ${outPath} (${png.width}x${png.height})`);
}

const tasks: Array<{
  path: string;
  hero: HeroId;
  cols: number;
  rows: number;
  kind: SheetKind;
  mirror?: string;
}> = [
  // Ninja
  { path: 'public/assets/characters/ninja/idle.png', hero: 'ninja', cols: 1, rows: 1, kind: 'idle', mirror: 'public/assets/sprites/player/ninja.png' },
  { path: 'public/assets/sprites/player/ninja_walk.png', hero: 'ninja', cols: 6, rows: 1, kind: 'walk' },
  { path: 'public/assets/sprites/player/ninja_run.png', hero: 'ninja', cols: 6, rows: 1, kind: 'run' },
  { path: 'public/assets/sprites/player/ninja_jump.png', hero: 'ninja', cols: 3, rows: 2, kind: 'jump' },
  { path: 'public/assets/sprites/player/pistol_shoot.png', hero: 'ninja', cols: 4, rows: 1, kind: 'shoot' },
  { path: 'public/assets/sprites/player/rifle_shoot.png', hero: 'ninja', cols: 4, rows: 1, kind: 'shoot' },
  { path: 'public/assets/sprites/player/one_hand_attack.png', hero: 'ninja', cols: 5, rows: 1, kind: 'attack' },
  { path: 'public/assets/sprites/player/two_hand_attack.png', hero: 'ninja', cols: 6, rows: 1, kind: 'attack' },

  // Gymrat
  { path: 'public/assets/characters/gymrat/idle.png', hero: 'gymrat', cols: 1, rows: 1, kind: 'idle', mirror: 'public/assets/sprites/player/gymrat.png' },
  { path: 'public/assets/sprites/player/gymrat_walk.png', hero: 'gymrat', cols: 6, rows: 1, kind: 'walk' },
  { path: 'public/assets/sprites/player/gymrat_run.png', hero: 'gymrat', cols: 6, rows: 1, kind: 'run' },
  { path: 'public/assets/sprites/player/gymrat_jump.png', hero: 'gymrat', cols: 6, rows: 1, kind: 'jump' },
  { path: 'public/assets/sprites/player/gymrat_pistol_shoot.png', hero: 'gymrat', cols: 4, rows: 1, kind: 'shoot' },
  { path: 'public/assets/sprites/player/gymrat_rifle_shoot.png', hero: 'gymrat', cols: 4, rows: 1, kind: 'shoot' },
  { path: 'public/assets/sprites/player/gymrat_one_hand_attack.png', hero: 'gymrat', cols: 5, rows: 1, kind: 'attack' },
  { path: 'public/assets/sprites/player/gymrat_two_hand_attack.png', hero: 'gymrat', cols: 6, rows: 1, kind: 'attack' },

  // Santaclo
  { path: 'public/assets/characters/santaclo/idle.png', hero: 'santaclo', cols: 1, rows: 1, kind: 'idle', mirror: 'public/assets/sprites/player/santaclo.png' },
  { path: 'public/assets/sprites/player/santaclo_walk.png', hero: 'santaclo', cols: 6, rows: 1, kind: 'walk' },
  { path: 'public/assets/sprites/player/santaclo_run.png', hero: 'santaclo', cols: 6, rows: 1, kind: 'run' },
  { path: 'public/assets/sprites/player/santaclo_jump.png', hero: 'santaclo', cols: 6, rows: 1, kind: 'jump' },
  { path: 'public/assets/sprites/player/santaclo_pistol_shoot.png', hero: 'santaclo', cols: 4, rows: 1, kind: 'shoot' },
  { path: 'public/assets/sprites/player/santaclo_rifle_shoot.png', hero: 'santaclo', cols: 4, rows: 1, kind: 'shoot' },
  { path: 'public/assets/sprites/player/santaclo_one_hand_shoot.png', hero: 'santaclo', cols: 4, rows: 1, kind: 'shoot' },
  { path: 'public/assets/sprites/player/santaclo_two_hand_shoot.png', hero: 'santaclo', cols: 4, rows: 1, kind: 'shoot' },
  { path: 'public/assets/sprites/player/santaclo_one_hand_attack.png', hero: 'santaclo', cols: 5, rows: 1, kind: 'attack' },
  { path: 'public/assets/sprites/player/santaclo_two_hand_attack.png', hero: 'santaclo', cols: 5, rows: 1, kind: 'attack' },
];

for (const t of tasks) {
  processCharacterFile(t.path, t.hero, t.cols, t.rows, t.kind, t.mirror);
}

for (const pal of PALETTES) {
  buildUnarmedArmsSheet(pal);
}
