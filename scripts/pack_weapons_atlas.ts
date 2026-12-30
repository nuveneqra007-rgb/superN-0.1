import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

interface LoadedSprite {
  fileName: string;
  png: PNG;
  w: number;
  h: number;
}

interface PlacedFrame {
  fileName: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface AtlasMeta {
  atlasPath: string;
  width: number;
  height: number;
  bleed: number;
  frames: Record<string, { x: number; y: number; w: number; h: number }>;
}

const BLEED = 1;
const WEAPONS_DIR = path.resolve(process.cwd(), 'public/assets/weapons');
const ATLAS_OUT_PNG = path.resolve(process.cwd(), 'public/assets/atlases/weapons_atlas.png');
const ATLAS_OUT_JSON = path.resolve(process.cwd(), 'src/data/weaponsAtlas.json');
const ATLAS_PUBLIC_PATH = '/assets/atlases/weapons_atlas.png';

function nextPow2(v: number): number {
  let p = 1;
  while (p < v) p <<= 1;
  return p;
}

function packShelf(
  sprites: LoadedSprite[],
  maxWidth: number,
  bleed: number
): { width: number; height: number; placements: PlacedFrame[] } | null {
  const placements: PlacedFrame[] = [];
  let cursorX = 0;
  let cursorY = 0;
  let shelfH = 0;
  let usedW = 0;

  for (const sp of sprites) {
    const cellW = sp.w + bleed * 2;
    const cellH = sp.h + bleed * 2;
    if (cellW > maxWidth) {
      return null;
    }
    if (cursorX + cellW > maxWidth) {
      cursorX = 0;
      cursorY += shelfH;
      shelfH = 0;
    }
    placements.push({
      fileName: sp.fileName,
      x: cursorX + bleed,
      y: cursorY + bleed,
      w: sp.w,
      h: sp.h,
    });
    cursorX += cellW;
    if (cursorX > usedW) usedW = cursorX;
    if (cellH > shelfH) shelfH = cellH;
  }

  const usedH = cursorY + shelfH;
  return {
    width: usedW,
    height: usedH,
    placements,
  };
}

function copyPixel(
  src: PNG,
  sx: number,
  sy: number,
  dst: PNG,
  dx: number,
  dy: number
): void {
  const si = (sy * src.width + sx) * 4;
  const di = (dy * dst.width + dx) * 4;
  dst.data[di] = src.data[si];
  dst.data[di + 1] = src.data[si + 1];
  dst.data[di + 2] = src.data[si + 2];
  dst.data[di + 3] = src.data[si + 3];
}

function blitWithBleed(src: PNG, dst: PNG, x: number, y: number, bleed: number): void {
  const w = src.width;
  const h = src.height;

  // Inner pixels
  for (let sy = 0; sy < h; sy++) {
    for (let sx = 0; sx < w; sx++) {
      copyPixel(src, sx, sy, dst, x + sx, y + sy);
    }
  }

  // Top & bottom edge extrusion
  for (let b = 1; b <= bleed; b++) {
    for (let sx = 0; sx < w; sx++) {
      copyPixel(src, sx, 0, dst, x + sx, y - b);
      copyPixel(src, sx, h - 1, dst, x + sx, y + h - 1 + b);
    }
  }

  // Left & right edge extrusion
  for (let b = 1; b <= bleed; b++) {
    for (let sy = 0; sy < h; sy++) {
      copyPixel(src, 0, sy, dst, x - b, y + sy);
      copyPixel(src, w - 1, sy, dst, x + w - 1 + b, y + sy);
    }
  }

  // Four corner extrusions
  for (let by = 1; by <= bleed; by++) {
    for (let bx = 1; bx <= bleed; bx++) {
      copyPixel(src, 0, 0, dst, x - bx, y - by);
      copyPixel(src, w - 1, 0, dst, x + w - 1 + bx, y - by);
      copyPixel(src, 0, h - 1, dst, x - bx, y + h - 1 + by);
      copyPixel(src, w - 1, h - 1, dst, x + w - 1 + bx, y + h - 1 + by);
    }
  }
}

function main(): void {
  if (!fs.existsSync(WEAPONS_DIR)) {
    throw new Error(`No existe el directorio de armas: ${WEAPONS_DIR}`);
  }

  const pngFiles = fs
    .readdirSync(WEAPONS_DIR)
    .filter((f) => f.toLowerCase().endsWith('.png'))
    .sort((a, b) => a.localeCompare(b, 'en'));

  if (pngFiles.length === 0) {
    throw new Error(`No se encontraron archivos PNG en ${WEAPONS_DIR}`);
  }

  const sprites: LoadedSprite[] = pngFiles.map((fileName) => {
    const buf = fs.readFileSync(path.join(WEAPONS_DIR, fileName));
    const png = PNG.sync.read(buf);
    return { fileName, png, w: png.width, h: png.height };
  });

  // Orden determinista por altura descendente, luego ancho descendente, luego nombre ascendente
  const sortedForPacking = [...sprites].sort((a, b) => {
    if (b.h !== a.h) return b.h - a.h;
    if (b.w !== a.w) return b.w - a.w;
    return a.fileName.localeCompare(b.fileName, 'en');
  });

  const candidateWidths = [256, 512, 1024];
  let best: {
    atlasW: number;
    atlasH: number;
    placements: PlacedFrame[];
  } | null = null;

  for (const w of candidateWidths) {
    const res = packShelf(sortedForPacking, w, BLEED);
    if (!res) continue;
    const powW = nextPow2(res.width);
    const powH = nextPow2(res.height);
    if (powW <= 1024 && powH <= 1024) {
      if (!best || powW * powH < best.atlasW * best.atlasH) {
        best = { atlasW: powW, atlasH: powH, placements: res.placements };
      }
    } else if (res.width <= 1024 && res.height <= 1024) {
      if (!best || res.width * res.height < best.atlasW * best.atlasH) {
        best = { atlasW: res.width, atlasH: res.height, placements: res.placements };
      }
    }
  }

  // Fallback si los PNGs superan 1024 en total (buscar ancho mínimo compacto)
  if (!best) {
    const res = packShelf(sortedForPacking, 1024, BLEED);
    if (!res) {
      throw new Error('Los sprites de armas exceden el ancho máximo de 1024 px');
    }
    best = {
      atlasW: Math.min(1024, nextPow2(res.width)),
      atlasH: nextPow2(res.height),
      placements: res.placements,
    };
  }

  const atlasPng = new PNG({ width: best.atlasW, height: best.atlasH });
  atlasPng.data.fill(0);

  const spriteByName = new Map(sprites.map((s) => [s.fileName, s.png]));
  const placementByName = new Map<string, PlacedFrame>();

  for (const pl of best.placements) {
    const src = spriteByName.get(pl.fileName)!;
    blitWithBleed(src, atlasPng, pl.x, pl.y, BLEED);
    placementByName.set(pl.fileName, pl);
  }

  const frames: Record<string, { x: number; y: number; w: number; h: number }> = {};
  for (const fileName of pngFiles) {
    const pl = placementByName.get(fileName)!;
    frames[fileName] = { x: pl.x, y: pl.y, w: pl.w, h: pl.h };
  }

  const meta: AtlasMeta = {
    atlasPath: ATLAS_PUBLIC_PATH,
    width: best.atlasW,
    height: best.atlasH,
    bleed: BLEED,
    frames,
  };

  fs.mkdirSync(path.dirname(ATLAS_OUT_PNG), { recursive: true });
  fs.writeFileSync(ATLAS_OUT_PNG, PNG.sync.write(atlasPng));

  fs.mkdirSync(path.dirname(ATLAS_OUT_JSON), { recursive: true });
  fs.writeFileSync(ATLAS_OUT_JSON, JSON.stringify(meta, null, 2) + '\n', 'utf8');

  console.log(
    `[pack:weapons] Packed ${pngFiles.length} PNGs -> ${best.atlasW}x${best.atlasH} (bleed=${BLEED}px)`
  );
  console.log(`  PNG:  ${path.relative(process.cwd(), ATLAS_OUT_PNG)}`);
  console.log(`  JSON: ${path.relative(process.cwd(), ATLAS_OUT_JSON)}`);
}

main();
