import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

type RGBA = [number, number, number, number];

function hexToRgba(hex: string): RGBA {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b, 255];
}

const TRANSPARENT: RGBA = [0, 0, 0, 0];
const BLACK: RGBA = [0, 0, 0, 255];

interface HeroArmPalette {
  id: 'ninja' | 'gymrat' | 'santaclo';
  upperBase: RGBA;
  upperHi: RGBA;
  upperShadow: RGBA;
  foreBase: RGBA;
  foreHi: RGBA;
  cuff: RGBA;
  cuffShadow: RGBA;
  handBase: RGBA;
  handHi: RGBA;
  armThicknessBlocks: number; // in 2px pixel-art blocks
  reachPx: number; // shoulder -> fist center in atlas pixels
}

const HERO_PALETTES: HeroArmPalette[] = [
  {
    id: 'ninja',
    upperBase: hexToRgba('#181818'),
    upperHi: hexToRgba('#303030'),
    upperShadow: hexToRgba('#0c0c0c'),
    foreBase: hexToRgba('#303030'),
    foreHi: hexToRgba('#404040'),
    cuff: hexToRgba('#404040'),
    cuffShadow: hexToRgba('#181818'),
    handBase: hexToRgba('#ff9c6c'),
    handHi: hexToRgba('#ffac84'),
    armThicknessBlocks: 2, // 4px core + 2px outline = 6px visual arm
    reachPx: 18,
  },
  {
    id: 'gymrat',
    upperBase: hexToRgba('#ff7c3e'),
    upperHi: hexToRgba('#ff9562'),
    upperShadow: hexToRgba('#c0765c'),
    foreBase: hexToRgba('#ff7c3e'),
    foreHi: hexToRgba('#ff9562'),
    cuff: hexToRgba('#e2e8f0'),
    cuffShadow: hexToRgba('#94a3b8'),
    handBase: hexToRgba('#ff7c3e'),
    handHi: hexToRgba('#ff9562'),
    armThicknessBlocks: 2.5, // muscular 5px core + crisp outline
    reachPx: 19,
  },
  {
    id: 'santaclo',
    upperBase: hexToRgba('#b42000'),
    upperHi: hexToRgba('#e82800'),
    upperShadow: hexToRgba('#881000'),
    foreBase: hexToRgba('#b42000'),
    foreHi: hexToRgba('#e82800'),
    cuff: hexToRgba('#ffffff'),
    cuffShadow: hexToRgba('#d0d0d0'),
    handBase: hexToRgba('#282828'),
    handHi: hexToRgba('#484848'),
    armThicknessBlocks: 2.5,
    reachPx: 18,
  },
];

// ---------------------------------------------------------------------------
// 1. Rebuild gymrat_walk.png so ALL 6 frames face RIGHT (+X) with aligned torso/shoulders
// ---------------------------------------------------------------------------
function rebuildGymratWalk() {
  const walkPngPath = path.resolve(process.cwd(), 'public/assets/sprites/player/gymrat_walk.png');
  const walkMetaPath = path.resolve(process.cwd(), 'public/assets/sprites/player/gymrat_walk.meta.json');
  const dataFrameMetaPath = path.resolve(process.cwd(), 'src/data/frameMeta.json');
  const gameFrameMetaPath = path.resolve(process.cwd(), 'src/game/frameMeta.json');

  const srcPng = PNG.sync.read(fs.readFileSync(walkPngPath));
  const cellW = 280;
  const cellH = 400;
  const totalFrames = 6;

  const outPng = new PNG({ width: cellW * totalFrames, height: cellH });
  outPng.data.fill(0);

  // Target alignment inside each 280x400 cell:
  // Keep groundY = 388, and align each frame's head/glasses horizontal center to 140
  // so shoulder line stays steady when walking right (+X).
  const targetHeadMidX = 140;
  const targetShoulderCellX = 135;
  const targetShoulderCellY = 158;

  const framesMeta: Array<Record<string, number>> = [];

  for (let c = 0; c < totalFrames; c++) {
    const srcCellX = c * cellW;
    const flipH = c >= 3; // Frames 3, 4, 5 originally faced left (-X)

    // First extract cell pixels (flipped horizontally if c >= 3)
    const cellBuf = Buffer.alloc(cellW * cellH * 4);
    for (let y = 0; y < cellH; y++) {
      for (let x = 0; x < cellW; x++) {
        const sx = srcCellX + (flipH ? cellW - 1 - x : x);
        const si = (y * srcPng.width + sx) * 4;
        const di = (y * cellW + x) * 4;
        const a = srcPng.data[si + 3];
        // Clean stray near-transparent noise from previous compression
        if (a < 40) {
          cellBuf[di] = 0;
          cellBuf[di + 1] = 0;
          cellBuf[di + 2] = 0;
          cellBuf[di + 3] = 0;
        } else {
          cellBuf[di] = srcPng.data[si];
          cellBuf[di + 1] = srcPng.data[si + 1];
          cellBuf[di + 2] = srcPng.data[si + 2];
          cellBuf[di + 3] = a >= 200 ? 255 : a;
        }
      }
    }

    // Measure sunglasses center (y = 82..112) to shift torso/shoulder consistently
    let gMin = 999;
    let gMax = -1;
    for (let y = 82; y <= 112; y++) {
      let rowDark = 0;
      let rMin = 999;
      let rMax = -1;
      for (let x = 40; x < cellW - 40; x++) {
        const i = (y * cellW + x) * 4;
        if (cellBuf[i + 3] > 200 && cellBuf[i] < 25 && cellBuf[i + 1] < 25 && cellBuf[i + 2] < 25) {
          rowDark++;
          if (x < rMin) rMin = x;
          if (x > rMax) rMax = x;
        }
      }
      if (rowDark > 30 && y > 85) {
        gMin = rMin;
        gMax = rMax;
        break;
      }
    }

    const rawMidX = gMax >= 0 ? Math.round((gMin + gMax) / 2) : targetHeadMidX;
    const shiftX = targetHeadMidX - rawMidX;

    // Copy shifted cell into outPng and compute tight bounding box
    const dstCellX = c * cellW;
    let minX = 9999;
    let minY = 9999;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < cellH; y++) {
      for (let x = 0; x < cellW; x++) {
        const srcX = x - shiftX;
        if (srcX < 0 || srcX >= cellW) continue;
        const si = (y * cellW + srcX) * 4;
        const a = cellBuf[si + 3];
        if (a === 0) continue;

        const outX = dstCellX + x;
        const di = (y * outPng.width + outX) * 4;
        outPng.data[di] = cellBuf[si];
        outPng.data[di + 1] = cellBuf[si + 1];
        outPng.data[di + 2] = cellBuf[si + 2];
        outPng.data[di + 3] = a;

        if (outX < minX) minX = outX;
        if (outX > maxX) maxX = outX;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }

    const w = maxX - minX + 1;
    const h = maxY - minY + 1;
    framesMeta.push({
      index: c,
      x: minX,
      y: minY,
      w,
      h,
      anchorX: Math.floor(w / 2),
      anchorY: maxY - minY,
      cellX: dstCellX,
      cellY: 0,
      cellW,
      cellH,
      groundY: maxY,
      centerX: minX + Math.floor(w / 2),
      shoulderX: targetShoulderCellX,
      shoulderY: targetShoulderCellY,
      durationTicks: 5,
    });
  }

  fs.writeFileSync(walkPngPath, PNG.sync.write(outPng));

  const walkMetaObj = {
    id: 'gymrat_walk',
    image: '/assets/sprites/player/gymrat_walk.png',
    cols: 6,
    rows: 1,
    totalFrames: 6,
    width: cellW * totalFrames,
    height: cellH,
    frames: framesMeta,
    frameDurations: [5, 5, 5, 5, 5, 5],
  };

  fs.writeFileSync(walkMetaPath, JSON.stringify(walkMetaObj, null, 2) + '\n');

  for (const fmPath of [dataFrameMetaPath, gameFrameMetaPath]) {
    const fm = JSON.parse(fs.readFileSync(fmPath, 'utf8'));
    fm.gymrat_walk = walkMetaObj;
    fs.writeFileSync(fmPath, JSON.stringify(fm, null, 2) + '\n');
  }

  console.log('Rebuilt gymrat_walk.png (1680x400, all 6 frames facing +X) and updated metadata.');
}

// ---------------------------------------------------------------------------
// 2. Crisp Pixel-Art 24-Angle Arm Atlases (384x256, 6x4 cells of 64x64)
// ---------------------------------------------------------------------------
function setGridPixel(
  buf: Uint8Array,
  width: number,
  height: number,
  gx: number,
  gy: number,
  color: RGBA
) {
  // 2x2 crisp pixel-art block
  const px = gx * 2;
  const py = gy * 2;
  for (let dy = 0; dy < 2; dy++) {
    for (let dx = 0; dx < 2; dx++) {
      const x = px + dx;
      const y = py + dy;
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const idx = (y * width + x) * 4;
      buf[idx] = color[0];
      buf[idx + 1] = color[1];
      buf[idx + 2] = color[2];
      buf[idx + 3] = color[3];
    }
  }
}

interface ArmCellMeta {
  angleDeg: number;
  col: number;
  row: number;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  shoulderPivotX: number;
  shoulderPivotY: number;
  gripOffsetX: number;
  gripOffsetY: number;
}

function generateArmAtlasForHero(palette: HeroArmPalette): {
  cells: ArmCellMeta[];
} {
  const cellSize = 64;
  const cols = 6;
  const rows = 4;
  const atlasW = cols * cellSize; // 384
  const atlasH = rows * cellSize; // 256
  const png = new PNG({ width: atlasW, height: atlasH });
  png.data.fill(0);

  // Logical grid inside 64x64 cell is 32x32 (2px per pixel-art block)
  const gridDim = 32;
  const pivotGridX = 16; // = 32px in 64x64 cell
  const pivotGridY = 16; // = 32px in 64x64 cell
  const cells: ArmCellMeta[] = [];

  for (let idx = 0; idx < 24; idx++) {
    const angleDeg = idx * 15;
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const sx = col * cellSize;
    const sy = row * cellSize;

    const rad = (angleDeg * Math.PI) / 180;
    const reachBlocks = palette.reachPx / 2; // ~9..9.5 blocks = 18..19 px

    // Slight natural elbow bend (downward/backward perpendicular) so arm has authentic silhouette
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    // Keep perpendicular elbow offset downward when pointing right, inward when pointing backward
    const perpX = -sinA;
    const perpY = cosA;
    const bendSign = cosA >= 0 ? 1 : -1;

    const handGridX = Math.round(pivotGridX + cosA * reachBlocks);
    const handGridY = Math.round(pivotGridY + sinA * reachBlocks);

    const elbowGridX = Math.round(pivotGridX + cosA * (reachBlocks * 0.48) + perpX * bendSign * 0.9);
    const elbowGridY = Math.round(pivotGridY + sinA * (reachBlocks * 0.48) + perpY * bendSign * 0.9);

    // Paint logical 32x32 grid with layer tags:
    // 0 = empty, 1 = upperBase, 2 = upperHi, 3 = foreBase, 4 = foreHi, 5 = cuff, 6 = cuffShadow, 7 = handBase, 8 = handHi
    const grid = new Uint8Array(gridDim * gridDim);

    const paintCapsule = (
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      radius: number,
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
            const d = Math.hypot(gx - cx, gy - cy);
            if (d <= radius) {
              // Top-left pixel lighting bias for crisp shading
              const isHighlight = gy < cy - 0.15 || gx < cx - 0.35;
              grid[gy * gridDim + gx] = isHighlight ? hiTag : baseTag;
            }
          }
        }
      }
    };

    const armCoreRadius = palette.armThicknessBlocks >= 2.5 ? 1.35 : 1.05;

    // 1. Upper arm (shoulder -> elbow)
    paintCapsule(pivotGridX, pivotGridY, elbowGridX, elbowGridY, armCoreRadius, 1, 2);

    // 2. Forearm (elbow -> wrist before fist)
    const wristGridX = pivotGridX + cosA * (reachBlocks - 1.5);
    const wristGridY = pivotGridY + sinA * (reachBlocks - 1.5);
    paintCapsule(elbowGridX, elbowGridY, wristGridX, wristGridY, armCoreRadius * 0.92, 3, 4);

    // 3. Wrist cuff / bandage / fur trim near hand
    const cuffX = pivotGridX + cosA * (reachBlocks - 1.7);
    const cuffY = pivotGridY + sinA * (reachBlocks - 1.7);
    paintCapsule(cuffX, cuffY, wristGridX, wristGridY, armCoreRadius * 1.05, 6, 5);

    // 4. Fist / glove centered at (handGridX, handGridY)
    paintCapsule(handGridX, handGridY, handGridX, handGridY, 1.55, 7, 8);

    // 5. Generate crisp 1-block (#000000) pixel outline around all filled blocks (4-connected + corners for chunky arcade feel)
    const cellGrid = new Uint8Array(gridDim * gridDim);
    for (let gy = 0; gy < gridDim; gy++) {
      for (let gx = 0; gx < gridDim; gx++) {
        const val = grid[gy * gridDim + gx];
        if (val > 0) {
          cellGrid[gy * gridDim + gx] = val;
        } else {
          // Check 4-neighbors
          const up = gy > 0 ? grid[(gy - 1) * gridDim + gx] : 0;
          const dn = gy < gridDim - 1 ? grid[(gy + 1) * gridDim + gx] : 0;
          const lf = gx > 0 ? grid[gy * gridDim + (gx - 1)] : 0;
          const rt = gx < gridDim - 1 ? grid[gy * gridDim + (gx + 1)] : 0;
          if (up > 0 || dn > 0 || lf > 0 || rt > 0) {
            cellGrid[gy * gridDim + gx] = 9; // black outline
          }
        }
      }
    }

    const colorTable: Record<number, RGBA> = {
      0: TRANSPARENT,
      1: palette.upperBase,
      2: palette.upperHi,
      3: palette.foreBase,
      4: palette.foreHi,
      5: palette.cuff,
      6: palette.cuffShadow,
      7: palette.handBase,
      8: palette.handHi,
      9: BLACK,
    };

    const cellPng = new Uint8Array(cellSize * cellSize * 4);
    for (let gy = 0; gy < gridDim; gy++) {
      for (let gx = 0; gx < gridDim; gx++) {
        const tag = cellGrid[gy * gridDim + gx];
        if (tag === 0) continue;
        setGridPixel(cellPng, cellSize, cellSize, gx, gy, colorTable[tag]);
      }
    }

    // Blit cell into atlas PNG
    for (let y = 0; y < cellSize; y++) {
      for (let x = 0; x < cellSize; x++) {
        const si = (y * cellSize + x) * 4;
        if (cellPng[si + 3] === 0) continue;
        const di = ((sy + y) * atlasW + (sx + x)) * 4;
        png.data[di] = cellPng[si];
        png.data[di + 1] = cellPng[si + 1];
        png.data[di + 2] = cellPng[si + 2];
        png.data[di + 3] = cellPng[si + 3];
      }
    }

    const shoulderPivotX = pivotGridX * 2; // 32
    const shoulderPivotY = pivotGridY * 2; // 32
    const gripOffsetX = handGridX * 2 - shoulderPivotX;
    const gripOffsetY = handGridY * 2 - shoulderPivotY;

    cells.push({
      angleDeg,
      col,
      row,
      sx,
      sy,
      sw: cellSize,
      sh: cellSize,
      shoulderPivotX,
      shoulderPivotY,
      gripOffsetX,
      gripOffsetY,
    });
  }

  const outPngPath = path.resolve(process.cwd(), `public/assets/sprites/player/${palette.id}_arms_atlas.png`);
  const outMetaPath = path.resolve(process.cwd(), `public/assets/sprites/player/${palette.id}_arms_atlas.meta.json`);
  fs.writeFileSync(outPngPath, PNG.sync.write(png));
  fs.writeFileSync(
    outMetaPath,
    JSON.stringify(
      {
        characterId: palette.id,
        image: `/assets/sprites/player/${palette.id}_arms_atlas.png`,
        cols,
        rows,
        cellSize,
        width: atlasW,
        height: atlasH,
        cells,
      },
      null,
      2
    ) + '\n'
  );

  return { cells };
}

function writeArmAtlasDataTs(
  allConfigs: Record<'ninja' | 'gymrat' | 'santaclo', { cells: ArmCellMeta[] }>
) {
  const targetPath = path.resolve(process.cwd(), 'src/game/ArmAtlasData.ts');
  const content = `// =============================================================
// ArmAtlasData.ts — Atlas modular de brazos pixel-art (24 ángulos x 15°)
// Generado con sockets (gripOffsetX, gripOffsetY) precalculados por ángulo
// para eliminar ctx.rotate sobre los sprites de brazo.
// =============================================================

import { CharacterId } from './CharacterData';

export interface ArmAngleCell {
  angleDeg: number;
  col: number;
  row: number;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  shoulderPivotX: number;
  shoulderPivotY: number;
  gripOffsetX: number;
  gripOffsetY: number;
}

export interface ArmAtlasConfig {
  characterId: CharacterId;
  imageUrl: string;
  cols: number;
  rows: number;
  cellSize: number;
  width: number;
  height: number;
  cells: ArmAngleCell[];
}

export const ARM_ATLAS_CONFIGS: Record<CharacterId, ArmAtlasConfig> = {
  ninja: {
    characterId: 'ninja',
    imageUrl: '/assets/sprites/player/ninja_arms_atlas.png',
    cols: 6,
    rows: 4,
    cellSize: 64,
    width: 384,
    height: 256,
    cells: ${JSON.stringify(allConfigs.ninja.cells, null, 6).replace(/\n/g, '\n    ')},
  },
  gymrat: {
    characterId: 'gymrat',
    imageUrl: '/assets/sprites/player/gymrat_arms_atlas.png',
    cols: 6,
    rows: 4,
    cellSize: 64,
    width: 384,
    height: 256,
    cells: ${JSON.stringify(allConfigs.gymrat.cells, null, 6).replace(/\n/g, '\n    ')},
  },
  santaclo: {
    characterId: 'santaclo',
    imageUrl: '/assets/sprites/player/santaclo_arms_atlas.png',
    cols: 6,
    rows: 4,
    cellSize: 64,
    width: 384,
    height: 256,
    cells: ${JSON.stringify(allConfigs.santaclo.cells, null, 6).replace(/\n/g, '\n    ')},
  },
};

/**
 * Redondea cualquier ángulo en radianes al múltiplo discreto de 15° más cercano (0°..345°).
 */
export function quantizeAngle15Deg(angleRad: number): number {
  if (!Number.isFinite(angleRad)) return 0;
  const rawDeg = (angleRad * 180) / Math.PI;
  const snapped = Math.round(rawDeg / 15) * 15;
  return ((snapped % 360) + 360) % 360;
}

export function snapAngleTo15Rad(angleRad: number): number {
  const deg = quantizeAngle15Deg(angleRad);
  const signedDeg = deg > 180 ? deg - 360 : deg;
  return (signedDeg * Math.PI) / 180;
}

export function getArmAtlasCell(characterId: CharacterId | string, angleRad: number): ArmAngleCell {
  const id: CharacterId =
    characterId === 'gymrat' || characterId === 'santaclo' ? characterId : 'ninja';
  const cfg = ARM_ATLAS_CONFIGS[id];
  const deg = quantizeAngle15Deg(angleRad);
  const idx = Math.floor(deg / 15) % 24;
  return cfg.cells[idx] || cfg.cells[0];
}
`;
  fs.writeFileSync(targetPath, content);
  console.log('Generated src/game/ArmAtlasData.ts with 24-angle sockets x 3 heroes.');
}

rebuildGymratWalk();

const generatedConfigs = {} as Record<'ninja' | 'gymrat' | 'santaclo', { cells: ArmCellMeta[] }>;
for (const pal of HERO_PALETTES) {
  generatedConfigs[pal.id] = generateArmAtlasForHero(pal);
  console.log(`Generated ${pal.id}_arms_atlas.png (384x256, 24 cells).`);
}
writeArmAtlasDataTs(generatedConfigs);
