// =============================================================
// layeredSpec.ts — Contrato de datos y matemática de pivotes
// para personajes por capas (cuerpo + brazos/arma rotables)
// =============================================================

export type LayeredMarkerName = 'shoulder' | 'grip' | 'muzzle' | 'eject' | 'foot';

export interface LayeredPoint {
  x: number;
  y: number;
}

export interface LayeredFrameAnchors {
  frame: number;
  shoulder?: LayeredPoint;
  grip?: LayeredPoint;
  muzzle?: LayeredPoint;
  eject?: LayeredPoint;
  foot?: LayeredPoint;
}

export interface LayeredSheetMeta {
  id: string;
  image: string;
  cols: number;
  rows: number;
  totalFrames: number;
  cellWidth: number;
  cellHeight: number;
  width: number;
  height: number;
  groundY: number;
  anchorX: number;
  frameDurations: number[];
  anchors: LayeredFrameAnchors[];
}

export const MARKER_PALETTE: Record<LayeredMarkerName, readonly [number, number, number]> = {
  shoulder: [255, 0, 255], // #FF00FF Magenta
  grip: [0, 255, 255],     // #00FFFF Cian
  muzzle: [255, 255, 0],   // #FFFF00 Amarillo
  eject: [0, 255, 0],      // #00FF00 Verde
  foot: [255, 0, 0],       // #FF0000 Rojo
};

const MARKER_TOLERANCE = 8;

export function matchMarkerColor(
  r: number,
  g: number,
  b: number,
  a: number
): LayeredMarkerName | null {
  if (a < 200) return null;
  for (const name of Object.keys(MARKER_PALETTE) as LayeredMarkerName[]) {
    const [tr, tg, tb] = MARKER_PALETTE[name];
    if (
      Math.abs(r - tr) <= MARKER_TOLERANCE &&
      Math.abs(g - tg) <= MARKER_TOLERANCE &&
      Math.abs(b - tb) <= MARKER_TOLERANCE
    ) {
      return name;
    }
  }
  return null;
}

export interface ExtractMarkersResult {
  anchors: LayeredFrameAnchors;
  strippedPixelCount: number;
}

/**
 * Escanea una celda RGBA (cellW × cellH) dentro de un buffer RGBA (sheetW × sheetH),
 * calcula el centroide de cada marcador de color encontrado y opcionalmente los borra (alpha = 0).
 */
export function extractMarkersFromCell(
  rgba: Uint8Array,
  sheetW: number,
  cellX0: number,
  cellY0: number,
  cellW: number,
  cellH: number,
  frameIndex: number,
  stripMarkers: boolean = true
): ExtractMarkersResult {
  const sums: Partial<Record<LayeredMarkerName, { sx: number; sy: number; count: number }>> = {};
  let strippedPixelCount = 0;

  for (let ly = 0; ly < cellH; ly++) {
    const y = cellY0 + ly;
    for (let lx = 0; lx < cellW; lx++) {
      const x = cellX0 + lx;
      const idx = (y * sheetW + x) * 4;
      const matched = matchMarkerColor(rgba[idx], rgba[idx + 1], rgba[idx + 2], rgba[idx + 3]);
      if (matched) {
        const entry = sums[matched] ?? { sx: 0, sy: 0, count: 0 };
        entry.sx += lx;
        entry.sy += ly;
        entry.count += 1;
        sums[matched] = entry;
        if (stripMarkers) {
          rgba[idx] = 0;
          rgba[idx + 1] = 0;
          rgba[idx + 2] = 0;
          rgba[idx + 3] = 0;
          strippedPixelCount += 1;
        }
      }
    }
  }

  const anchors: LayeredFrameAnchors = { frame: frameIndex };
  for (const name of Object.keys(sums) as LayeredMarkerName[]) {
    const entry = sums[name]!;
    anchors[name] = {
      x: Math.round((entry.sx / entry.count) * 100) / 100,
      y: Math.round((entry.sy / entry.count) * 100) / 100,
    };
  }

  return { anchors, strippedPixelCount };
}

export interface ShoulderTransformParams {
  shoulderWorld: LayeredPoint;
  shoulderLocal: LayeredPoint;
  pointLocal: LayeredPoint;
  aimAngleRad: number;
  facingRight: boolean;
  scaleX: number;
  scaleY: number;
}

/**
 * Transforma cualquier punto local de la hoja de brazos (muzzle, eject, grip)
 * a coordenadas de mundo, aplicando exactamente la misma rotación alrededor
 * del hombro y espejo horizontal que usa el renderer de capas.
 */
export function computeWorldPointFromShoulder(params: ShoulderTransformParams): LayeredPoint {
  const {
    shoulderWorld,
    shoulderLocal,
    pointLocal,
    aimAngleRad,
    facingRight,
    scaleX,
    scaleY,
  } = params;

  const dx = (pointLocal.x - shoulderLocal.x) * scaleX;
  const dy = (pointLocal.y - shoulderLocal.y) * scaleY;

  const cos = Math.cos(aimAngleRad);
  const sin = Math.sin(aimAngleRad);

  const rx = dx * cos - dy * sin;
  const ry = dx * sin + dy * cos;
  const dir = facingRight ? 1 : -1;

  return {
    x: shoulderWorld.x + dir * rx,
    y: shoulderWorld.y + ry,
  };
}
