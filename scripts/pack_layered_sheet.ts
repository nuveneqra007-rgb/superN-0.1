// =============================================================
// pack_layered_sheet.ts — Empaquetador unificado SPRITE_SPEC_V2
// Uso:
//   npx tsx scripts/pack_layered_sheet.ts <in.png> <cols> <out.png> <out.meta.json>
// =============================================================

import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';
import { extractMarkersFromCell, LayeredFrameAnchors, LayeredSheetMeta } from '../src/game/fighter/layeredSpec';

function main(): void {
  const [, , inArg, colsArg, outPngArg, outMetaArg] = process.argv;
  if (!inArg || !colsArg || !outPngArg || !outMetaArg) {
    console.error('Uso: npx tsx scripts/pack_layered_sheet.ts <in.png> <cols> <out.png> <out.meta.json>');
    process.exit(1);
  }

  const cols = Number.parseInt(colsArg, 10);
  if (!Number.isFinite(cols) || cols < 1) {
    console.error(`cols inválido: ${colsArg}`);
    process.exit(1);
  }

  const inPath = path.resolve(inArg);
  const outPngPath = path.resolve(outPngArg);
  const outMetaPath = path.resolve(outMetaArg);

  const rawBuf = fs.readFileSync(inPath);
  const png = PNG.sync.read(rawBuf);

  if (png.width % cols !== 0) {
    console.error(`El ancho (${png.width}) no es divisible exactamente entre cols (${cols}).`);
    process.exit(1);
  }

  const cellWidth = png.width / cols;
  const cellHeight = png.height;
  const anchors: LayeredFrameAnchors[] = [];
  let totalStripped = 0;

  for (let i = 0; i < cols; i++) {
    const res = extractMarkersFromCell(
      png.data,
      png.width,
      i * cellWidth,
      0,
      cellWidth,
      cellHeight,
      i,
      true
    );
    anchors.push(res.anchors);
    totalStripped += res.strippedPixelCount;
  }

  const footY = anchors[0]?.foot?.y ?? Math.round(cellHeight * (274 / 290));
  const id = path.basename(outPngPath, '.png');
  const publicIdx = outPngPath.indexOf(`${path.sep}public${path.sep}`);
  const imageUrl =
    publicIdx >= 0
      ? outPngPath.slice(publicIdx + `${path.sep}public`.length).replace(/\\/g, '/')
      : `/assets/sprites/player/${path.basename(outPngPath)}`;

  const defaultDurations =
    cols === 4 ? [2, 1, 2, 3] : Array.from({ length: cols }, () => 3);

  const meta: LayeredSheetMeta = {
    id,
    image: imageUrl,
    cols,
    rows: 1,
    totalFrames: cols,
    cellWidth,
    cellHeight,
    width: png.width,
    height: png.height,
    groundY: Math.round(footY),
    anchorX: Math.round(cellWidth / 2),
    frameDurations: defaultDurations,
    anchors,
  };

  fs.mkdirSync(path.dirname(outPngPath), { recursive: true });
  fs.mkdirSync(path.dirname(outMetaPath), { recursive: true });
  fs.writeFileSync(outPngPath, PNG.sync.write(png));
  fs.writeFileSync(outMetaPath, JSON.stringify(meta, null, 2));

  console.log(
    `[pack_layered_sheet] OK: ${id} (${cols}×1, celda ${cellWidth}×${cellHeight}), ${totalStripped} píxeles marcador limpiados.`
  );
  for (const a of anchors) {
    console.log(`  f${a.frame}:`, JSON.stringify(a));
  }
}

main();
