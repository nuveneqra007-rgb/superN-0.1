// =============================================================
// mapRenderer.ts — Renderizador pixel-art estilo Superfighters Deluxe
// Arquitectura 60 FPS para PC y móvil:
//  1. renderMapStaticToCache: pre-renderiza una sola vez al bgCache offscreen
//     (fondo, arquitectura temática, plataformas detalladas, sombras duras).
//  2. renderMapAmbientLayer: dibuja SOLO detalles vivos ligeros por frame
//     usando exclusivamente fillRect (0 shadowBlur, 0 filter, 0 gradientes,
//     0 allocaciones; mitad de partículas ambientales en móvil).
// =============================================================

import { PlatformRect, WorldConfig } from '../WorldData';

// ── Pixel-art 5x5 bitmap glyphs for authentic stencil "БОЙ!" ──
const CYRILLIC_STENCIL_GLYPHS: Record<string, string[]> = {
  'Б': ['11111', '10000', '11110', '10001', '11110'],
  'О': ['01110', '10001', '10001', '10001', '01110'],
  'Й': ['01010', '10001', '10011', '10101', '11001'],
  '!': ['01100', '01100', '01100', '00000', '01100'],
};

function drawPixelGlyphText(
  ctx: CanvasRenderingContext2D,
  text: string,
  startX: number,
  startY: number,
  pixelSize: number,
  color: string,
  shadowColor?: string
): void {
  const advance = 6 * pixelSize;
  for (let ci = 0; ci < text.length; ci++) {
    const ch = text[ci];
    const rows = CYRILLIC_STENCIL_GLYPHS[ch];
    if (!rows) continue;
    const gx = startX + ci * advance;
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) {
        if (row[c] !== '1') continue;
        const px = gx + c * pixelSize;
        const py = startY + r * pixelSize;
        if (shadowColor) {
          ctx.fillStyle = shadowColor;
          ctx.fillRect(px + pixelSize, py + pixelSize, pixelSize, pixelSize);
        }
        ctx.fillStyle = color;
        ctx.fillRect(px, py, pixelSize, pixelSize);
      }
    }
  }
}

// Helper: deterministic stepped pixel sky (zero CanvasGradient needed)
function drawSteppedBackdrop(
  ctx: CanvasRenderingContext2D,
  sky: string[],
  width: number,
  height: number
): void {
  const c0 = sky[0] || '#0d0f12';
  const c1 = sky[1] || c0;
  const c2 = sky[2] || c1;
  const band1 = Math.floor(height * 0.36);
  const band2 = Math.floor(height * 0.72);
  ctx.fillStyle = c0;
  ctx.fillRect(0, 0, width, band1);
  ctx.fillStyle = c1;
  ctx.fillRect(0, band1, width, band2 - band1);
  ctx.fillStyle = c2;
  ctx.fillRect(0, band2, width, height - band2);

  // Subtle pixel dither seam between sky bands
  ctx.fillStyle = c1;
  for (let x = 0; x < width; x += 8) {
    ctx.fillRect(x, band1 - 4, 4, 4);
  }
  ctx.fillStyle = c2;
  for (let x = 4; x < width; x += 8) {
    ctx.fillRect(x, band2 - 4, 4, 4);
  }
}

// Helper: diagonal yellow/black pixel hazard stripe bar using fillRect only
function drawStaticHazardStripe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  yellowColor = '#d97706',
  darkColor = '#111317',
  step = 16
): void {
  ctx.fillStyle = darkColor;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = yellowColor;
  const sliceH = 2;
  for (let row = 0; row < h; row += sliceH) {
    const shift = Math.floor(row * 0.75);
    const drawH = Math.min(sliceH, h - row);
    for (let sx = -step; sx < w + step; sx += step) {
      const segX = Math.max(0, sx - shift);
      const segEnd = Math.min(w, sx - shift + Math.floor(step / 2));
      if (segEnd > segX) {
        ctx.fillRect(x + segX, y + row, segEnd - segX, drawH);
      }
    }
  }
}

// Helper: riveted horizontal/vertical pipe using fillRect only
function drawPixelPipe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  vertical: boolean,
  base = '#2a313b',
  hi = '#525f70',
  dark = '#0d1015'
): void {
  ctx.fillStyle = dark;
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = base;
  ctx.fillRect(x, y, w, h);
  if (vertical) {
    ctx.fillStyle = hi;
    ctx.fillRect(x + 2, y, Math.max(2, Math.floor(w * 0.28)), h);
    ctx.fillStyle = dark;
    ctx.fillRect(x + w - 2, y, 2, h);
    for (let fy = y + 28; fy < y + h - 10; fy += 64) {
      ctx.fillStyle = dark;
      ctx.fillRect(x - 3, fy - 1, w + 6, 8);
      ctx.fillStyle = hi;
      ctx.fillRect(x - 2, fy, w + 4, 6);
      ctx.fillStyle = base;
      ctx.fillRect(x - 2, fy + 3, w + 4, 3);
    }
  } else {
    ctx.fillStyle = hi;
    ctx.fillRect(x, y + 2, w, Math.max(2, Math.floor(h * 0.28)));
    ctx.fillStyle = dark;
    ctx.fillRect(x, y + h - 2, w, 2);
    for (let fx = x + 36; fx < x + w - 12; fx += 88) {
      ctx.fillStyle = dark;
      ctx.fillRect(fx - 1, y - 3, 8, h + 6);
      ctx.fillStyle = hi;
      ctx.fillRect(fx, y - 2, 6, h + 4);
      ctx.fillStyle = base;
      ctx.fillRect(fx + 3, y - 2, 3, h + 4);
    }
  }
}

// Helper: industrial overhead hanging lamp with stepped pixel light cone (zero gradient)
function drawIndustrialLamp(
  ctx: CanvasRenderingContext2D,
  lx: number,
  topY: number,
  wireLen: number,
  coneColor: string,
  bulbColor = '#fde68a'
): void {
  const shadeY = topY + wireLen;
  // Cord
  ctx.fillStyle = '#1f242c';
  ctx.fillRect(lx - 1, topY, 2, wireLen);
  // Metal shade
  ctx.fillStyle = '#0d0f12';
  ctx.fillRect(lx - 13, shadeY + 6, 26, 6);
  ctx.fillStyle = '#333b47';
  ctx.fillRect(lx - 7, shadeY, 14, 6);
  ctx.fillRect(lx - 12, shadeY + 5, 24, 5);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(lx - 10, shadeY + 6, 20, 2);
  // Bulb
  ctx.fillStyle = bulbColor;
  ctx.fillRect(lx - 4, shadeY + 10, 8, 3);
  // Stepped pixel light beam
  ctx.fillStyle = coneColor;
  const steps = 7;
  for (let i = 0; i < steps; i++) {
    const halfW = 14 + i * 11;
    const by = shadeY + 13 + i * 24;
    ctx.fillRect(lx - halfW, by, halfW * 2, 24);
  }
}

// Helper: vertical industrial girder column in background
function drawBgGirderColumn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  body = '#171b22',
  edge = '#2a313c',
  shadow = '#0a0c10'
): void {
  ctx.fillStyle = shadow;
  ctx.fillRect(x - 1, y, w + 2, h);
  ctx.fillStyle = body;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = edge;
  ctx.fillRect(x, y, 3, h);
  ctx.fillRect(x + w - 3, y, 3, h);
  // Cross truss X-bracing pixels
  ctx.fillStyle = '#222831';
  for (let ry = y + 8; ry < y + h - 16; ry += 28) {
    ctx.fillRect(x + 3, ry, w - 6, 2);
    ctx.fillRect(x + 5, ry + 6, 4, 4);
    ctx.fillRect(x + w - 9, ry + 14, 4, 4);
  }
}

// ── Per-map static background architecture (rendered once to bgCache) ──
function renderMapArchitecture(
  ctx: CanvasRenderingContext2D,
  worldId: string,
  width: number,
  height: number
): void {
  if (worldId === 'classic') {
    // Structural warehouse columns
    drawBgGirderColumn(ctx, 110, 0, 22, 501);
    drawBgGirderColumn(ctx, 469, 0, 22, 501);
    drawBgGirderColumn(ctx, 828, 0, 22, 501);

    // Overhead pipes & valves
    drawPixelPipe(ctx, 20, 68, width - 40, 14, false);
    drawPixelPipe(ctx, 20, 126, width - 40, 10, false, '#222832', '#3f4a5a');

    // Red industrial valve wheels on top pipe
    const valves = [260, 680];
    for (let i = 0; i < valves.length; i++) {
      const vx = valves[i];
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(vx - 8, 67, 16, 16);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(vx - 7, 68, 14, 3);
      ctx.fillRect(vx - 7, 79, 14, 3);
      ctx.fillRect(vx - 7, 68, 3, 14);
      ctx.fillRect(vx + 4, 68, 3, 14);
      ctx.fillRect(vx - 2, 73, 4, 4);
    }

    // Industrial signage plaque on warehouse wall
    ctx.fillStyle = '#0d0f12';
    ctx.fillRect(428, 146, 104, 24);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(430, 148, 100, 4);
    ctx.fillStyle = '#1f242d';
    ctx.fillRect(430, 152, 100, 16);
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(442, 158, 76, 3);
    ctx.fillRect(454, 163, 52, 2);

    // 3 overhead warehouse lamps
    drawIndustrialLamp(ctx, 220, 0, 44, 'rgba(251, 191, 36, 0.045)');
    drawIndustrialLamp(ctx, 480, 0, 44, 'rgba(251, 191, 36, 0.05)');
    drawIndustrialLamp(ctx, 740, 0, 44, 'rgba(251, 191, 36, 0.045)');
    return;
  }

  if (worldId === 'puerto') {
    // Timber dock pilings descending into harbor water under central pier & right dock
    const pilings = [416, 454, 492, 522, 566];
    for (let i = 0; i < pilings.length; i++) {
      const px = pilings[i];
      ctx.fillStyle = '#140e0a';
      ctx.fillRect(px - 1, 420, 14, 120);
      ctx.fillStyle = '#3b2517';
      ctx.fillRect(px, 420, 12, 120);
      ctx.fillStyle = '#573824';
      ctx.fillRect(px + 2, 420, 3, 120);
      // Rope/iron band near waterline
      ctx.fillStyle = '#1f242c';
      ctx.fillRect(px - 1, 442, 14, 5);
    }

    // Background corrugated cargo container silhouette on right pier
    ctx.fillStyle = '#0c121d';
    ctx.fillRect(670, 324, 150, 86);
    ctx.fillStyle = '#1b2c44';
    ctx.fillRect(672, 326, 146, 82);
    ctx.fillStyle = '#132033';
    for (let cx = 678; cx < 812; cx += 10) {
      ctx.fillRect(cx, 330, 4, 74);
    }
    ctx.fillStyle = '#334e73';
    ctx.fillRect(672, 326, 146, 3);

    // Harbor bollard & beacon post at pier edge
    ctx.fillStyle = '#11141a';
    ctx.fillRect(508, 392, 14, 18);
    ctx.fillStyle = '#374151';
    ctx.fillRect(506, 390, 18, 5);
    // Beacon pole on ship stern
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(374, 344, 4, 56);
    ctx.fillStyle = '#475569';
    ctx.fillRect(371, 340, 10, 6);

    // Subtle deep harbor backdrop behind water gap
    ctx.fillStyle = '#050c17';
    ctx.fillRect(385, 456, 125, 84);
    return;
  }

  if (worldId === 'fundicion') {
    // Furnace backdrop arches & glowing iron vents
    const arches = [140, 410, 680];
    for (let i = 0; i < arches.length; i++) {
      const ax = arches[i];
      ctx.fillStyle = '#120808';
      ctx.fillRect(ax, 386, 140, 119);
      ctx.fillStyle = '#291212';
      ctx.fillRect(ax + 4, 390, 132, 115);
      // Furnace core glow bands (stepped pixel orange/red, zero gradient)
      ctx.fillStyle = '#450a0a';
      ctx.fillRect(ax + 14, 412, 112, 93);
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(ax + 24, 434, 92, 71);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(ax + 34, 456, 72, 49);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(ax + 44, 478, 52, 27);
      // Iron grate bars across furnace opening
      ctx.fillStyle = '#140c0c';
      for (let gx = ax + 22; gx < ax + 124; gx += 16) {
        ctx.fillRect(gx, 404, 4, 101);
      }
      ctx.fillRect(ax + 12, 444, 116, 4);
    }

    // Structural iron conveyor support pillars down to floor
    const supports = [110, 315, 480, 645, 840];
    for (let i = 0; i < supports.length; i++) {
      drawBgGirderColumn(ctx, supports[i] - 9, 383, 18, 122, '#231717', '#442c2c', '#0e0707');
    }

    // Overhead iron exhaust ducts
    drawPixelPipe(ctx, 20, 52, width - 40, 18, false, '#261a1a', '#4a3333', '#0d0606');
    drawBgGirderColumn(ctx, 210, 0, 18, 355, '#1d1313', '#382424', '#0c0505');
    drawBgGirderColumn(ctx, 732, 0, 18, 355, '#1d1313', '#382424', '#0c0505');
    return;
  }

  if (worldId === 'cyberpunk') {
    // Dark subway ceramic tile bands across station wall
    ctx.fillStyle = '#0c131a';
    ctx.fillRect(20, 340, width - 40, 165);
    ctx.fillStyle = '#14202b';
    for (let ty = 348; ty < 500; ty += 16) {
      for (let tx = 24; tx < width - 24; tx += 32) {
        ctx.fillRect(tx, ty, 30, 14);
      }
    }
    // Classic subway horizontal stripe band
    ctx.fillStyle = '#0f293a';
    ctx.fillRect(20, 364, width - 40, 14);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(20, 364, width - 40, 2);
    ctx.fillRect(20, 376, width - 40, 2);

    // Station platform signage board ("METRO 04" pixel plaque)
    ctx.fillStyle = '#050a0f';
    ctx.fillRect(408, 116, 144, 28);
    ctx.fillStyle = '#334155';
    ctx.fillRect(410, 118, 140, 24);
    ctx.fillStyle = '#0b141d';
    ctx.fillRect(414, 122, 132, 16);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(422, 127, 86, 4);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(518, 125, 20, 10);

    // Overhead high-voltage cable conduit + junction boxes (spark anchor points)
    drawPixelPipe(ctx, 20, 68, width - 40, 8, false, '#18222e', '#334659', '#05090e');
    const boxes = [265, 695];
    for (let i = 0; i < boxes.length; i++) {
      const bx = boxes[i];
      ctx.fillStyle = '#0a0f16';
      ctx.fillRect(bx - 10, 64, 20, 16);
      ctx.fillStyle = '#2c3d4f';
      ctx.fillRect(bx - 8, 66, 16, 12);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(bx - 4, 70, 8, 4);
    }

    // Steel subway pillars
    drawBgGirderColumn(ctx, 286, 0, 18, 505, '#101821', '#26384a', '#05080c');
    drawBgGirderColumn(ctx, 656, 0, 18, 505, '#101821', '#26384a', '#05080c');
    return;
  }

  if (worldId === 'toxico') {
    // Vertical containment pipes & ceiling vent ducts
    drawPixelPipe(ctx, 20, 48, width - 40, 14, false, '#1a2920', '#314f3c', '#070f0a');
    drawPixelPipe(ctx, 140, 62, 14, 443, true, '#1a2920', '#314f3c', '#070f0a');
    drawPixelPipe(ctx, 806, 62, 14, 443, true, '#1a2920', '#314f3c', '#070f0a');

    // Two backlit glass containment tanks (bubbles animate inside via ambient layer)
    const tanks = [126, 792];
    for (let i = 0; i < tanks.length; i++) {
      const tx = tanks[i];
      ctx.fillStyle = '#09120c';
      ctx.fillRect(tx - 4, 344, 48, 161);
      // Metal top & bottom caps
      ctx.fillStyle = '#2d3b32';
      ctx.fillRect(tx - 4, 344, 48, 14);
      ctx.fillRect(tx - 4, 491, 48, 14);
      ctx.fillStyle = '#526b5c';
      ctx.fillRect(tx - 2, 346, 44, 3);
      // Dark green liquid interior
      ctx.fillStyle = '#0d3318';
      ctx.fillRect(tx, 358, 40, 133);
      ctx.fillStyle = '#14532d';
      ctx.fillRect(tx + 4, 366, 32, 121);
      // Glass vertical reflection
      ctx.fillStyle = 'rgba(134, 239, 172, 0.16)';
      ctx.fillRect(tx + 5, 362, 4, 124);
      // Measurement ticks
      ctx.fillStyle = '#1f2937';
      for (let my = 374; my < 484; my += 18) {
        ctx.fillRect(tx + 32, my, 6, 2);
      }
    }

    // Wall vent grilles (steam puff sources)
    const vents = [320, 612];
    for (let i = 0; i < vents.length; i++) {
      const vx = vents[i];
      ctx.fillStyle = '#0b120e';
      ctx.fillRect(vx, 456, 36, 22);
      ctx.fillStyle = '#26382d';
      for (let vy = 459; vy < 476; vy += 4) {
        ctx.fillRect(vx + 3, vy, 30, 2);
      }
    }
    return;
  }

  if (worldId === 'foso') {
    // Subterranean dark concrete block seams
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    for (let by = 48; by < 505; by += 48) {
      ctx.fillRect(20, by, width - 40, 2);
    }
    for (let by = 0; by < 505; by += 48) {
      const offset = (Math.floor(by / 48) % 2) * 44;
      for (let bx = 20 + offset; bx < width - 20; bx += 88) {
        ctx.fillRect(bx, by, 2, 48);
      }
    }

    // Iron fight-pit cage bars on left and right background alcoves
    const cages = [34, 838];
    for (let i = 0; i < cages.length; i++) {
      const cx = cages[i];
      ctx.fillStyle = '#08090b';
      ctx.fillRect(cx, 290, 88, 215);
      ctx.fillStyle = '#272c34';
      ctx.fillRect(cx, 290, 88, 6);
      for (let bx = cx + 6; bx < cx + 86; bx += 12) {
        ctx.fillRect(bx, 290, 3, 215);
      }
      ctx.fillRect(cx, 360, 88, 4);
      ctx.fillRect(cx, 430, 88, 4);
    }

    // Iconic pixel-art wall stencil "БОЙ!" centered beneath the altar
    drawPixelGlyphText(ctx, 'БОЙ!', 406, 214, 6, '#b91c1c', '#09090b');

    // Cracks on back concrete wall
    ctx.fillStyle = '#07080a';
    ctx.fillRect(260, 120, 2, 22);
    ctx.fillRect(262, 140, 8, 2);
    ctx.fillRect(268, 142, 2, 16);
    ctx.fillRect(690, 140, 2, 18);
    ctx.fillRect(682, 156, 8, 2);
    ctx.fillRect(682, 158, 2, 20);

    // 3 industrial overhead pit floodlights
    drawIndustrialLamp(ctx, 230, 0, 36, 'rgba(229, 231, 235, 0.038)', '#f3f4f6');
    drawIndustrialLamp(ctx, 480, 0, 36, 'rgba(251, 191, 36, 0.045)', '#fef08a');
    drawIndustrialLamp(ctx, 730, 0, 36, 'rgba(229, 231, 235, 0.038)', '#f3f4f6');
    return;
  }

  if (worldId === 'azotea') {
    // Distant nocturnal city silhouette band
    ctx.fillStyle = '#120d11';
    ctx.fillRect(20, 390, 90, 120);
    ctx.fillRect(118, 350, 74, 160);
    ctx.fillRect(760, 358, 80, 152);
    ctx.fillRect(848, 396, 92, 114);

    // Tiny warm skyscraper windows
    ctx.fillStyle = 'rgba(251, 191, 36, 0.32)';
    for (let wy = 368; wy < 470; wy += 16) {
      ctx.fillRect(130, wy, 6, 4);
      ctx.fillRect(156, wy, 6, 4);
      ctx.fillRect(776, wy + 4, 6, 4);
      ctx.fillRect(808, wy + 4, 6, 4);
    }

    // Steel structural trusses supporting the central bridge
    drawBgGirderColumn(ctx, 250, 373, 18, 137, '#1d1a1f', '#3c3642', '#0b090d');
    drawBgGirderColumn(ctx, 692, 373, 18, 137, '#1d1a1f', '#3c3642', '#0b090d');

    // Two rooftop AC metal housings (fan blades spin in ambient layer)
    const acUnits = [148, 772];
    for (let i = 0; i < acUnits.length; i++) {
      const ax = acUnits[i];
      const ay = 472;
      ctx.fillStyle = '#0b0d10';
      ctx.fillRect(ax - 2, ay - 2, 48, 40);
      ctx.fillStyle = '#2d333d';
      ctx.fillRect(ax, ay, 44, 38);
      ctx.fillStyle = '#4b5563';
      ctx.fillRect(ax, ay, 44, 4);
      // Fan circular shroud (octagonal pixel cut)
      ctx.fillStyle = '#111419';
      ctx.fillRect(ax + 6, ay + 8, 22, 22);
      // Right louver slats
      ctx.fillStyle = '#1a1f26';
      for (let ly = ay + 10; ly < ay + 30; ly += 4) {
        ctx.fillRect(ax + 32, ly, 8, 2);
      }
    }

    // Rooftop radio mast / antenna on upper right (red LED blinks at x=858, y=86)
    ctx.fillStyle = '#181c22';
    ctx.fillRect(856, 90, 4, 180);
    ctx.fillStyle = '#374151';
    ctx.fillRect(844, 130, 28, 3);
    ctx.fillRect(848, 168, 20, 3);
    ctx.fillRect(842, 212, 32, 4);
    // Guy-wire base
    ctx.fillStyle = '#262b33';
    ctx.fillRect(846, 266, 24, 10);
    return;
  }

  if (worldId === 'training') {
    // Clean industrial gym wall paneling
    ctx.fillStyle = '#141922';
    ctx.fillRect(25, 22, width - 50, 479);
    // Upper light steel wainscoting band
    ctx.fillStyle = '#1b222e';
    ctx.fillRect(25, 22, width - 50, 260);
    // Horizontal gym divider trim
    ctx.fillStyle = '#2e3848';
    ctx.fillRect(25, 282, width - 50, 4);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(25, 286, width - 50, 2);

    // Distance calibration grid & range markers on wall for 360° aim practice
    ctx.fillStyle = '#232c3b';
    for (let gx = 120; gx <= 840; gx += 120) {
      ctx.fillRect(gx, 30, 2, 471);
      // Tick marks every 40px vertically
      for (let gy = 80; gy <= 460; gy += 40) {
        ctx.fillRect(gx - 4, gy, 10, 2);
      }
    }
    for (let gy = 120; gy <= 440; gy += 80) {
      ctx.fillRect(30, gy, width - 60, 1);
    }

    // Concentric aim target board mounted on upper center wall (practice 360° aiming)
    const tx = 480;
    const ty = 152;
    ctx.fillStyle = '#0d1016';
    ctx.fillRect(tx - 46, ty - 46, 92, 92);
    ctx.fillStyle = '#2a3342';
    ctx.fillRect(tx - 42, ty - 42, 84, 84);
    ctx.fillStyle = '#141922';
    ctx.fillRect(tx - 32, ty - 32, 64, 64);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(tx - 20, ty - 20, 40, 40);
    ctx.fillStyle = '#141922';
    ctx.fillRect(tx - 12, ty - 12, 24, 24);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(tx - 4, ty - 4, 8, 8);
    // Crosshair lines through target
    ctx.fillStyle = '#64748b';
    ctx.fillRect(tx - 54, ty - 1, 108, 2);
    ctx.fillRect(tx - 1, ty - 54, 2, 108);

    // Wall range ruler labels (pixel-crisp monospace)
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    const rangeMarks: Array<[number, string]> = [
      [240, '2M'],
      [360, '4M'],
      [480, '0°'],
      [600, '4M'],
      [720, '2M'],
    ];
    for (let i = 0; i < rangeMarks.length; i++) {
      ctx.fillText(rangeMarks[i][1], rangeMarks[i][0], 276);
    }

    // Blue padded sparring mats resting flush along the gym floor (purely visual)
    const mats: Array<[number, number]> = [
      [210, 190],
      [410, 140],
      [560, 190],
    ];
    for (let i = 0; i < mats.length; i++) {
      const [mx, mw] = mats[i];
      ctx.fillStyle = '#0b1220';
      ctx.fillRect(mx - 1, 493, mw + 2, 8);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(mx, 494, mw, 7);
      ctx.fillStyle = '#60a5fa';
      ctx.fillRect(mx, 494, mw, 2);
      // Mat seam stitches
      ctx.fillStyle = '#1e3a8a';
      for (let sx = mx + 32; sx < mx + mw - 12; sx += 32) {
        ctx.fillRect(sx, 495, 2, 6);
      }
    }

    // Clean ceiling lights
    drawIndustrialLamp(ctx, 240, 22, 26, 'rgba(226, 232, 240, 0.04)', '#f8fafc');
    drawIndustrialLamp(ctx, 480, 22, 26, 'rgba(226, 232, 240, 0.045)', '#f8fafc');
    drawIndustrialLamp(ctx, 720, 22, 26, 'rgba(226, 232, 240, 0.04)', '#f8fafc');
  }
}

// ── Per-theme pixel-art platform renderer (static, cached in bgCache) ──
function isAnimatedConveyorPlatform(plat: PlatformRect, worldCfg: WorldConfig): boolean {
  if (plat.label === 'CONVEYOR') return true;
  for (let i = 0; i < worldCfg.hazards.length; i++) {
    const h = worldCfg.hazards[i];
    if (
      h.type === 'conveyor_belt' &&
      Math.abs(h.x - plat.x) <= 4 &&
      Math.abs(h.y - plat.y) <= 4
    ) {
      return true;
    }
  }
  return false;
}

function drawDetailedPlatform(
  ctx: CanvasRenderingContext2D,
  plat: PlatformRect,
  worldId: string
): void {
  const { x, y, w, h, isOneWay } = plat;
  const isWall = h > 160 && w <= 32;

  // Hard pixel contact shadow & crisp 1px #09090b readability border around horizontal platforms
  if (!isWall) {
    if (y < 495) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
      ctx.fillRect(x + 2, y + h, w, isOneWay ? 5 : 7);
    }
    ctx.fillStyle = '#09090b';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  }

  // Side walls (uniform armored framing with bolted plates)
  if (isWall) {
    ctx.fillStyle = '#111419';
    ctx.fillRect(x, y, w, h);
    const innerX = x === 0 ? x + w - 4 : x;
    ctx.fillStyle = '#2d3540';
    ctx.fillRect(innerX, y, 4, h);
    ctx.fillStyle = '#475569';
    ctx.fillRect(x === 0 ? x + w - 2 : x, y, 2, h);
    ctx.fillStyle = '#07080b';
    for (let sy = y + 32; sy < y + h; sy += 32) {
      ctx.fillRect(x, sy, w, 2);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(x === 0 ? x + w - 7 : x + 5, sy + 6, 2, 2);
      ctx.fillStyle = '#07080b';
    }
    return;
  }

  // ── 1. PUERTO: Timber planks on pier/dock, riveted ship hull on cargo ship ──
  if (worldId === 'puerto') {
    const isShipHull = !isOneWay && x < 400;
    const isWoodPier = isOneWay && y >= 400;
    if (isShipHull) {
      ctx.fillStyle = '#182230';
      ctx.fillRect(x, y, w, h);
      // Deck planks on top surface
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(x, y, w, 8);
      ctx.fillStyle = '#925e32';
      ctx.fillRect(x, y, w, 2);
      // Hull steel plates & rivets
      ctx.fillStyle = '#0d131c';
      for (let hx = x + 36; hx < x + w; hx += 36) {
        ctx.fillRect(hx, y + 8, 2, h - 8);
      }
      ctx.fillStyle = '#334155';
      for (let hx = x + 8; hx < x + w - 6; hx += 18) {
        ctx.fillRect(hx, y + 14, 2, 2);
        ctx.fillRect(hx, y + 34, 2, 2);
      }
      // Red waterline hull stripe
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(x, y + 48, w, 10);
      ctx.fillStyle = '#0a0e14';
      ctx.fillRect(x, y + 8, w, 2);
      return;
    }
    if (isWoodPier || (!isOneWay && x >= 500)) {
      ctx.fillStyle = '#291c12';
      ctx.fillRect(x, y, w, h);
      // Wooden deck planks
      ctx.fillStyle = '#5c3c24';
      ctx.fillRect(x, y, w, Math.min(12, h));
      ctx.fillStyle = '#855835';
      ctx.fillRect(x, y, w, 3);
      ctx.fillStyle = '#1b120b';
      for (let px = x + 18; px < x + w; px += 18) {
        ctx.fillRect(px, y, 2, Math.min(12, h));
      }
      // Nail heads
      ctx.fillStyle = '#cbd5e1';
      for (let px = x + 6; px < x + w - 4; px += 18) {
        ctx.fillRect(px, y + 5, 2, 2);
      }
      if (!isOneWay && h > 20) {
        // Concrete dock foundation below wooden rim
        ctx.fillStyle = '#1d2229';
        ctx.fillRect(x, y + 12, w, h - 12);
        ctx.fillStyle = '#101318';
        for (let bx = x + 48; bx < x + w; bx += 48) {
          ctx.fillRect(bx, y + 12, 2, h - 12);
        }
      }
      return;
    }
  }

  // ── 2. TOXICO: Biohazard floor with static hazard stripe + steel mesh catwalks ──
  if (worldId === 'toxico') {
    if (!isOneWay) {
      ctx.fillStyle = '#131a16';
      ctx.fillRect(x, y, w, h);
      // Top safety yellow/black hazard trim (static in bgCache!)
      drawStaticHazardStripe(ctx, x, y, w, 8, '#eab308', '#0d120f', 16);
      // Green biohazard floor grate panels
      ctx.fillStyle = '#0a2914';
      for (let gx = x + 40; gx < x + w - 40; gx += 96) {
        ctx.fillRect(gx, y + 12, 56, 16);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(gx + 2, y + 14, 52, 2);
        ctx.fillStyle = '#16241b';
        for (let bar = gx + 8; bar < gx + 54; bar += 8) {
          ctx.fillRect(bar, y + 12, 3, 16);
        }
        ctx.fillStyle = '#0a2914';
      }
      ctx.fillStyle = '#86efac';
      ctx.fillRect(x, y, w, 1);
      return;
    }
    // Elevated metal grate catwalks
    ctx.fillStyle = '#111a15';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#2f4538';
    ctx.fillRect(x, y, w, 4);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(x, y, w, 2);
    // Grate perforations
    ctx.fillStyle = '#070d09';
    for (let gx = x + 6; gx < x + w - 6; gx += 10) {
      ctx.fillRect(gx, y + 7, 5, Math.max(4, h - 12));
    }
    // End caps
    ctx.fillStyle = '#4b5563';
    ctx.fillRect(x, y, 4, h);
    ctx.fillRect(x + w - 4, y, 4, h);
    return;
  }

  // ── 3. FOSO: Cracked brutalist concrete slabs & steel-rimmed altar ──
  if (worldId === 'foso') {
    ctx.fillStyle = '#1f2328';
    ctx.fillRect(x, y, w, h);
    // Top concrete bevel
    ctx.fillStyle = '#4b5563';
    ctx.fillRect(x, y, w, 4);
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(x, y, w, 2);
    // Concrete block joints & cracks
    ctx.fillStyle = '#0c0e11';
    ctx.fillRect(x, y + h - 2, w, 2);
    for (let bx = x + 28; bx < x + w - 8; bx += 32) {
      ctx.fillRect(bx, y + 4, 2, h - 6);
      if ((bx / 32) % 2 === 0 && h >= 18) {
        ctx.fillRect(bx + 6, y + 6, 8, 2);
        ctx.fillRect(bx + 12, y + 8, 2, 6);
      }
    }
    // Red fight-pit accent stripe on the top "БОЙ!" altar
    if (y <= 185 && w >= 180) {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x + 8, y + 5, w - 16, 3);
    }
    return;
  }

  // ── 4. CYBERPUNK: Dark metro concrete/steel ledges with crisp slate-cyan rim ──
  if (worldId === 'cyberpunk') {
    ctx.fillStyle = '#0f1720';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#253545';
    ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x, y, w, 2);
    ctx.fillStyle = '#05090e';
    ctx.fillRect(x, y + h - 2, w, 2);
    for (let sx = x + 16; sx < x + w - 6; sx += 20) {
      ctx.fillRect(sx, y + 6, 2, h - 8);
      ctx.fillStyle = '#475569';
      ctx.fillRect(sx + 5, y + 9, 3, 2);
      ctx.fillStyle = '#05090e';
    }
    return;
  }

  // ── 5. FUNDICION: Heavy scorched cast-iron floor plates ──
  if (worldId === 'fundicion') {
    ctx.fillStyle = '#1c1414';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#4a3535';
    ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = '#9a6b5e';
    ctx.fillRect(x, y, w, 2);
    ctx.fillStyle = '#0c0707';
    for (let px = x + 36; px < x + w; px += 36) {
      ctx.fillRect(px, y + 4, 2, h - 4);
      ctx.fillStyle = '#78524a';
      ctx.fillRect(px - 8, y + 10, 3, 3);
      ctx.fillRect(px + 5, y + 10, 3, 3);
      ctx.fillStyle = '#0c0707';
    }
    return;
  }

  // ── 6. AZOTEA: Riveted steel rooftop bridge & maintenance decks ──
  if (worldId === 'azotea') {
    ctx.fillStyle = '#1a1d24';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#475060';
    ctx.fillRect(x, y, w, 4);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x, y, w, 2);
    // Steel truss recess
    if (h >= 16) {
      ctx.fillStyle = '#101217';
      ctx.fillRect(x + 4, y + 6, w - 8, h - 10);
      ctx.fillStyle = '#2d3542';
      for (let rx = x + 10; rx < x + w - 10; rx += 18) {
        ctx.fillRect(rx, y + 6, 3, h - 10);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(rx, y + 8, 2, 2);
        ctx.fillStyle = '#2d3542';
      }
    }
    ctx.fillStyle = '#090a0d';
    ctx.fillRect(x, y + h - 2, w, 2);
    return;
  }

  // ── 7. TRAINING: Clean gym steel & rubber-tread platforms ──
  if (worldId === 'training') {
    ctx.fillStyle = '#1e2530';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#475569';
    ctx.fillRect(x, y, w, 4);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x, y, w, 2);
    if (isOneWay) {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(x + 4, y + h - 4, w - 8, 2);
    }
    ctx.fillStyle = '#0f141c';
    for (let sx = x + 28; sx < x + w; sx += 28) {
      ctx.fillRect(sx, y + 4, 2, h - 6);
    }
    return;
  }

  // ── 8. DEFAULT / CLASSIC: Iconic Superfighters riveted I-beam steel girders ──
  ctx.fillStyle = '#171c24';
  ctx.fillRect(x, y, w, h);
  // Top flange + crisp highlight
  ctx.fillStyle = '#475569';
  ctx.fillRect(x, y, w, 4);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(x, y, w, 2);
  // Recessed I-beam web
  if (h >= 12) {
    ctx.fillStyle = '#0f1319';
    ctx.fillRect(x + 2, y + 4, w - 4, Math.max(4, h - 7));
    // Vertical stiffener ribs & pixel rivets
    for (let bx = x + 16; bx < x + w - 10; bx += 24) {
      ctx.fillStyle = '#27303d';
      ctx.fillRect(bx, y + 4, 3, h - 7);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(bx - 6, y + Math.floor(h / 2) - 1, 2, 2);
    }
  }
  // Bottom flange
  ctx.fillStyle = '#334155';
  ctx.fillRect(x, y + h - 3, w, 2);
  ctx.fillStyle = '#07090d';
  ctx.fillRect(x, y + h - 1, w, 1);
}

/**
 * Calibración de veladura atmosférica (scrim) sobre los 8 fondos Pixel-Art HD (.webp)
 * para garantizar legibilidad instantánea de personajes, balas y granadas sin opacar el arte.
 */
export function getMapHdScrimColor(worldId: string): string {
  switch (worldId) {
    case 'classic':
      return 'rgba(8, 10, 14, 0.24)';
    case 'puerto':
      return 'rgba(6, 10, 18, 0.22)';
    case 'fundicion':
      return 'rgba(14, 5, 5, 0.24)';
    case 'cyberpunk':
      return 'rgba(5, 10, 16, 0.22)';
    case 'toxico':
      return 'rgba(6, 15, 10, 0.34)';
    case 'foso':
      return 'rgba(6, 7, 10, 0.22)';
    case 'azotea':
      return 'rgba(10, 6, 12, 0.26)';
    case 'training':
      return 'rgba(8, 12, 18, 0.24)';
    default:
      return 'rgba(10, 13, 18, 0.26)';
  }
}

/**
 * Acentos estructurales ligeros y no obstructivos dibujados sobre el fondo Pixel-Art HD
 * para anclar plataformas, luces y micro-detalles ambientales sin tapar el arte .webp.
 */
function renderMapHdAccents(
  ctx: CanvasRenderingContext2D,
  worldId: string,
  _width: number,
  _height: number
): void {
  if (worldId === 'classic') {
    drawIndustrialLamp(ctx, 220, 0, 40, 'rgba(251, 191, 36, 0.04)');
    drawIndustrialLamp(ctx, 480, 0, 40, 'rgba(251, 191, 36, 0.045)');
    drawIndustrialLamp(ctx, 740, 0, 40, 'rgba(251, 191, 36, 0.04)');
    return;
  }

  if (worldId === 'puerto') {
    // Pilotes del muelle central sobre la brecha de agua
    const pilings = [416, 454, 492];
    for (let i = 0; i < pilings.length; i++) {
      const px = pilings[i];
      ctx.fillStyle = '#09090b';
      ctx.fillRect(px - 1, 420, 14, 120);
      ctx.fillStyle = '#3b2517';
      ctx.fillRect(px, 420, 12, 120);
      ctx.fillStyle = '#573824';
      ctx.fillRect(px + 2, 420, 3, 120);
    }
    // Poste baliza en la popa del carguero
    ctx.fillStyle = '#09090b';
    ctx.fillRect(373, 343, 6, 57);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(374, 344, 4, 56);
    ctx.fillStyle = '#475569';
    ctx.fillRect(371, 340, 10, 6);
    return;
  }

  if (worldId === 'fundicion') {
    // Soportes metálicos esbeltos bajo la cinta transportadora central
    const supports = [110, 315, 480, 645, 840];
    for (let i = 0; i < supports.length; i++) {
      drawBgGirderColumn(ctx, supports[i] - 7, 383, 14, 122, '#231717', '#442c2c', '#09090b');
    }
    return;
  }

  if (worldId === 'cyberpunk') {
    // Cajas de empalme superiores para anclar las chispas eléctricas
    const boxes = [265, 695];
    for (let i = 0; i < boxes.length; i++) {
      const bx = boxes[i];
      ctx.fillStyle = '#09090b';
      ctx.fillRect(bx - 10, 64, 20, 16);
      ctx.fillStyle = '#2c3d4f';
      ctx.fillRect(bx - 8, 66, 16, 12);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(bx - 4, 70, 8, 4);
    }
    return;
  }

  if (worldId === 'toxico') {
    // Rejillas de ventilación inferiores discretas para anclar el vapor tóxico
    const vents = [320, 612];
    for (let i = 0; i < vents.length; i++) {
      const vx = vents[i];
      ctx.fillStyle = '#09090b';
      ctx.fillRect(vx - 1, 481, 38, 22);
      ctx.fillStyle = '#0b120e';
      ctx.fillRect(vx, 482, 36, 20);
      ctx.fillStyle = '#26382d';
      for (let vy = 485; vy < 500; vy += 4) {
        ctx.fillRect(vx + 3, vy, 30, 2);
      }
    }
    return;
  }

  if (worldId === 'foso') {
    // Esténcil icónico "БОЙ!" centrado bajo el altar + focos suaves de techo
    drawPixelGlyphText(ctx, 'БОЙ!', 406, 214, 6, '#b91c1c', '#09090b');
    drawIndustrialLamp(ctx, 230, 0, 34, 'rgba(229, 231, 235, 0.032)', '#f3f4f6');
    drawIndustrialLamp(ctx, 480, 0, 34, 'rgba(251, 191, 36, 0.038)', '#fef08a');
    drawIndustrialLamp(ctx, 730, 0, 34, 'rgba(229, 231, 235, 0.032)', '#f3f4f6');
    return;
  }

  if (worldId === 'azotea') {
    // Columnas esbeltas bajo el puente metálico + mástil discreto de antena aérea
    drawBgGirderColumn(ctx, 250, 373, 14, 137, '#1d1a1f', '#3c3642', '#09090b');
    drawBgGirderColumn(ctx, 692, 373, 14, 137, '#1d1a1f', '#3c3642', '#09090b');
    ctx.fillStyle = '#09090b';
    ctx.fillRect(855, 89, 6, 182);
    ctx.fillStyle = '#181c22';
    ctx.fillRect(856, 90, 4, 180);
    ctx.fillStyle = '#374151';
    ctx.fillRect(844, 130, 28, 3);
    ctx.fillRect(848, 168, 20, 3);
    return;
  }

  if (worldId === 'training') {
    // Colchonetas azules de combate al ras del suelo + retícula sutil de calibración de puntería
    const mats: Array<[number, number]> = [
      [210, 190],
      [410, 140],
      [560, 190],
    ];
    for (let i = 0; i < mats.length; i++) {
      const [mx, mw] = mats[i];
      ctx.fillStyle = '#09090b';
      ctx.fillRect(mx - 1, 493, mw + 2, 8);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(mx, 494, mw, 7);
      ctx.fillStyle = '#60a5fa';
      ctx.fillRect(mx, 494, mw, 2);
      ctx.fillStyle = '#1e3a8a';
      for (let sx = mx + 32; sx < mx + mw - 12; sx += 32) {
        ctx.fillRect(sx, 495, 2, 6);
      }
    }
    // Luces limpias de techo del gimnasio
    drawIndustrialLamp(ctx, 240, 22, 24, 'rgba(226, 232, 240, 0.035)', '#f8fafc');
    drawIndustrialLamp(ctx, 480, 22, 24, 'rgba(226, 232, 240, 0.04)', '#f8fafc');
    drawIndustrialLamp(ctx, 720, 22, 24, 'rgba(226, 232, 240, 0.035)', '#f8fafc');
  }
}

// ── 1. PUBLIC API: Static Cache Pre-Renderer ──────────────────
export function renderMapStaticToCache(
  ctx: CanvasRenderingContext2D,
  worldCfg: WorldConfig,
  width: number,
  height: number,
  bgImage?: HTMLImageElement | null
): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = false;

  // Base Pixel-Art HD background image (.webp) or procedural pixel fallback while loading
  const imgReady = Boolean(bgImage && bgImage.complete && bgImage.naturalWidth > 0);
  if (imgReady && bgImage) {
    ctx.drawImage(bgImage, 0, 0, width, height);
    // Calibrated dark atmospheric scrim so foreground sprites, projectiles & platforms pop cleanly
    ctx.fillStyle = getMapHdScrimColor(worldCfg.id);
    ctx.fillRect(0, 0, width, height);
    // Lightweight non-obstructive structural accents aligned with the HD artwork
    renderMapHdAccents(ctx, worldCfg.id, width, height);
  } else {
    drawSteppedBackdrop(ctx, worldCfg.sky, width, height);
    // Full procedural architectural scenery fallback when HD background is not yet ready
    renderMapArchitecture(ctx, worldCfg.id, width, height);
  }

  // Decorative non-colliding props from WorldConfig (backwards compatible)
  for (let pi = 0; pi < worldCfg.props.length; pi++) {
    const prop = worldCfg.props[pi];
    const s = prop.scale || 1;
    const px = Math.round(prop.x);
    const py = Math.round(prop.y);
    if (prop.type === 'lockers') {
      ctx.fillStyle = '#2d3540';
      ctx.fillRect(px - 18 * s, py - 42 * s, 36 * s, 42 * s);
      ctx.fillStyle = '#161b22';
      ctx.fillRect(px - 15 * s, py - 38 * s, 14 * s, 34 * s);
      ctx.fillRect(px + 1 * s, py - 38 * s, 14 * s, 34 * s);
    } else if (prop.type === 'warning_board') {
      drawStaticHazardStripe(ctx, px - 12 * s, py - 24 * s, 24 * s, 18 * s);
    } else if (prop.type === 'box_stack') {
      ctx.fillStyle = '#92400e';
      ctx.fillRect(px - 12 * s, py - 22 * s, 24 * s, 22 * s);
      ctx.fillRect(px - 6 * s, py - 38 * s, 16 * s, 16 * s);
    }
  }

  // Detailed static platforms (animated conveyors are drawn in renderMapAmbientLayer)
  for (let pli = 0; pli < worldCfg.platforms.length; pli++) {
    const plat = worldCfg.platforms[pli];
    if (isAnimatedConveyorPlatform(plat, worldCfg)) continue;
    drawDetailedPlatform(ctx, plat, worldCfg.id);
  }
}

// ── 2. PUBLIC API: Lightweight Per-Frame Ambient Layer ────────
// STRICT RULE: fillRect ONLY. Zero shadowBlur, zero filter, zero gradients,
// zero object/array allocations. Particle counts halved when isMobile = true.
export function renderMapAmbientLayer(
  ctx: CanvasRenderingContext2D,
  worldCfg: WorldConfig,
  tick: number,
  isMobile: boolean
): void {
  const id = worldCfg.id;

  // ── Animated conveyor belts (Fundición Roja or any map with conveyor_belt) ──
  for (let i = 0; i < worldCfg.hazards.length; i++) {
    const h = worldCfg.hazards[i];
    if (h.type !== 'conveyor_belt') continue;

    const dir = h.direction === 'left' ? -1 : 1;
    const speed = h.speed ?? 2.0;
    const scroll = Math.floor(((tick * speed * dir) % 24 + 24) % 24);

    // Outer steel casing
    ctx.fillStyle = '#0d0909';
    ctx.fillRect(h.x, h.y, h.w, h.h);
    ctx.fillStyle = '#261d1d';
    ctx.fillRect(h.x + 2, h.y + 2, h.w - 4, h.h - 4);

    // Moving dark/amber belt cleats along top half (pure fillRect)
    ctx.fillStyle = '#d97706';
    for (let cx = h.x + scroll; cx < h.x + h.w - 4; cx += 24) {
      const cleatW = Math.min(10, h.x + h.w - 2 - cx);
      if (cleatW > 0) {
        ctx.fillRect(cx, h.y + 3, cleatW, 8);
      }
    }
    // Crisp top running rail
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(h.x + 2, h.y + 1, h.w - 4, 2);

    // Animated rotating pixel rollers along lower channel
    const rollerPhase = Math.floor(tick / 4) % 2;
    for (let rx = h.x + 12; rx < h.x + h.w - 14; rx += 28) {
      ctx.fillStyle = '#141010';
      ctx.fillRect(rx - 1, h.y + 13, 12, 12);
      ctx.fillStyle = '#52525b';
      ctx.fillRect(rx, h.y + 14, 10, 10);
      ctx.fillStyle = '#a1a1aa';
      if (rollerPhase === 0) {
        ctx.fillRect(rx + 4, h.y + 15, 2, 8);
      } else {
        ctx.fillRect(rx + 1, h.y + 18, 8, 2);
      }
    }

    // End cap gear housings
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(h.x, h.y, 8, h.h);
    ctx.fillRect(h.x + h.w - 8, h.y, 8, h.h);
  }

  // ── Map-specific living ambient micro-details (fillRect only) ──
  if (id === 'classic') {
    const count = isMobile ? 7 : 14;
    ctx.fillStyle = 'rgba(253, 230, 138, 0.34)';
    for (let i = 0; i < count; i++) {
      const lampX = i % 3 === 0 ? 220 : i % 3 === 1 ? 480 : 740;
      const seed = (i * 53 + 17) % 100;
      const dx = ((seed - 50) * 1.1) + Math.floor(Math.sin(tick * 0.02 + i) * 8);
      const py = 65 + ((tick * 0.35 + i * 29) % 210);
      ctx.fillRect(Math.floor(lampX + dx), Math.floor(py), 2, 2);
    }
    return;
  }

  if (id === 'puerto') {
    // Animated dark harbor water shimmer in the gap between ship & dock (semi-transparent over HD harbor)
    const waveShift = Math.floor((tick * 0.6) % 24);
    ctx.fillStyle = 'rgba(10, 31, 54, 0.56)';
    ctx.fillRect(385, 458, 125, 82);
    ctx.fillStyle = 'rgba(18, 52, 86, 0.72)';
    ctx.fillRect(385, 458, 125, 6);

    // Pixel foam crests & shimmer ripples
    const ripples = isMobile ? 5 : 10;
    for (let i = 0; i < ripples; i++) {
      const ry = 460 + (i % 5) * 14;
      const rx = 387 + ((i * 37 + waveShift * (i % 2 === 0 ? 1 : -1) + 240) % 106);
      const rw = 10 + (i % 3) * 4;
      ctx.fillStyle = i < 3 ? '#7dd3fc' : '#1e4e79';
      ctx.fillRect(rx, ry, Math.min(rw, 508 - rx), 2);
    }

    // Ship stern blinking amber harbor beacon
    const beaconOn = Math.floor(tick / 32) % 2 === 0;
    ctx.fillStyle = beaconOn ? '#fbbf24' : '#451a03';
    ctx.fillRect(374, 341, 4, 4);
    if (beaconOn) {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.32)';
      ctx.fillRect(370, 337, 12, 12);
    }
    return;
  }

  if (id === 'fundicion') {
    // Rising furnace sparks / embers from the lower pit
    const sparks = isMobile ? 9 : 18;
    for (let i = 0; i < sparks; i++) {
      const progress = ((tick * (0.9 + (i % 3) * 0.25) + i * 47) % 260);
      const sy = 502 - Math.floor(progress);
      const baseX = 70 + ((i * 51) % 820);
      const sway = Math.floor(Math.sin(tick * 0.05 + i * 1.7) * 10);
      ctx.fillStyle = progress < 80 ? '#fef08a' : progress < 170 ? '#f97316' : '#dc2626';
      ctx.fillRect(baseX + sway, sy, 2, 2);
    }
    return;
  }

  if (id === 'cyberpunk') {
    // Periodic electric spark burst from ceiling junction boxes (x=265 and x=695)
    const cycle = tick % 120;
    if (cycle < 18) {
      const srcX = Math.floor(tick / 120) % 2 === 0 ? 265 : 695;
      const sparkCount = isMobile ? 4 : 8;
      for (let i = 0; i < sparkCount; i++) {
        const vx = ((i % 2 === 0 ? 1 : -1) * (1.2 + (i % 4) * 0.7));
        const sx = Math.floor(srcX + vx * cycle);
        const sy = Math.floor(80 + cycle * (1.5 + (i % 3) * 0.4) + cycle * cycle * 0.06);
        ctx.fillStyle = i % 2 === 0 ? '#e0f2fe' : '#38bdf8';
        ctx.fillRect(sx, sy, 2, 2);
      }
      // Brief junction flash pixel
      if (cycle < 5) {
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(srcX - 4, 76, 8, 4);
      }
    }
    // Subtle overhead subway tube light flicker
    const flickerOff = (tick % 197) > 190;
    ctx.fillStyle = flickerOff ? '#1e293b' : '#bae6fd';
    ctx.fillRect(434, 24, 92, 3);
    if (!flickerOff) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
      ctx.fillRect(422, 27, 116, 42);
    }
    return;
  }

  if (id === 'toxico') {
    // Rising green bubbles inside the two containment tanks (x=126..166 & x=792..832)
    const bubbles = isMobile ? 6 : 12;
    for (let i = 0; i < bubbles; i++) {
      const tankX = i % 2 === 0 ? 128 : 794;
      const bx = tankX + 4 + ((i * 11) % 28);
      const rise = (tick * (0.45 + (i % 3) * 0.15) + i * 23) % 118;
      const by = 486 - Math.floor(rise);
      const sz = i % 3 === 0 ? 4 : 2;
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(bx, by, sz, sz);
      if (sz === 4) {
        ctx.fillStyle = '#bbf7d0';
        ctx.fillRect(bx, by, 2, 1);
      }
    }

    // Subtle rising vapor puffs from wall vents (x=320 & x=612)
    const puffs = isMobile ? 4 : 8;
    ctx.fillStyle = 'rgba(134, 239, 172, 0.16)';
    for (let i = 0; i < puffs; i++) {
      const ventX = i % 2 === 0 ? 332 : 624;
      const p = (tick * 0.5 + i * 19) % 64;
      const px = ventX + Math.floor(Math.sin(p * 0.12 + i) * 6);
      const py = 456 - Math.floor(p);
      const w = 6 + Math.floor(p / 14) * 2;
      ctx.fillRect(px, py, w, 4);
    }
    return;
  }

  if (id === 'foso') {
    // Slow subterranean dust flecks under the 3 floodlights
    const motes = isMobile ? 7 : 14;
    ctx.fillStyle = 'rgba(229, 231, 235, 0.30)';
    for (let i = 0; i < motes; i++) {
      const coneX = i % 3 === 0 ? 230 : i % 3 === 1 ? 480 : 730;
      const dx = ((i * 23) % 70) - 35 + Math.floor(Math.sin(tick * 0.018 + i) * 6);
      const dy = 52 + ((tick * 0.3 + i * 31) % 200);
      ctx.fillRect(coneX + dx, Math.floor(dy), 2, 2);
    }
    // Red fight-cage indicator bulbs
    const blink = Math.floor(tick / 40) % 2 === 0;
    ctx.fillStyle = blink ? '#ef4444' : '#450a0a';
    ctx.fillRect(74, 291, 4, 4);
    ctx.fillRect(878, 291, 4, 4);
    return;
  }

  if (id === 'azotea') {
    // Blinking red aircraft-warning LED on right antenna mast (x=856, y=86)
    const ledOn = Math.floor(tick / 28) % 2 === 0;
    ctx.fillStyle = ledOn ? '#ef4444' : '#450a0a';
    ctx.fillRect(856, 86, 4, 4);
    if (ledOn) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.fillRect(852, 82, 12, 12);
    }

    // Distant skyscraper spire aircraft beacon (aligned with azotea.webp skyline tower)
    const spireOn = Math.floor((tick + 14) / 34) % 2 === 0;
    ctx.fillStyle = spireOn ? '#fbbf24' : '#451a03';
    ctx.fillRect(602, 48, 3, 3);

    // High-altitude twilight wind specks
    const windCount = isMobile ? 3 : 7;
    ctx.fillStyle = 'rgba(254, 215, 170, 0.24)';
    for (let i = 0; i < windCount; i++) {
      const wx = Math.floor(((tick * 2.4 + i * 163) % 940) + 10);
      const wy = 90 + ((i * 67) % 210);
      ctx.fillRect(wx, wy, 6, 1);
    }
    return;
  }

  if (id === 'training') {
    // Gently swaying pixel-art heavy punching bag in upper-right gym background
    const anchorX = 835;
    const anchorY = 22;
    const sway = Math.round(Math.sin(tick * 0.035) * 4);

    // Ceiling mount bracket
    ctx.fillStyle = '#475569';
    ctx.fillRect(anchorX - 6, anchorY, 12, 4);

    // Segmented pixel chain descending to bag top
    ctx.fillStyle = '#94a3b8';
    for (let seg = 0; seg < 6; seg++) {
      const sy = anchorY + 4 + seg * 12;
      const sx = anchorX + Math.round((sway * seg) / 6);
      ctx.fillRect(sx - 1, sy, 2, 8);
    }

    // Heavy leather punching bag body
    const bagX = anchorX + sway - 13;
    const bagY = anchorY + 76;
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(bagX - 2, bagY - 2, 30, 82);
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(bagX, bagY, 26, 78);
    // Specular highlight strip & shadow side
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(bagX + 3, bagY + 2, 6, 74);
    ctx.fillStyle = '#450a0a';
    ctx.fillRect(bagX + 20, bagY + 2, 6, 74);
    // White/amber center target band on bag
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(bagX, bagY + 26, 26, 12);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(bagX + 8, bagY + 29, 10, 6);
    // Top & bottom leather caps
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(bagX + 2, bagY, 22, 6);
    ctx.fillRect(bagX + 2, bagY + 72, 22, 6);
  }
}

// ── 3. Pixel-Art Dynamic Props (Crates & Explosive Barrels) ───
// Pure fillRect rendering (zero emoji font fallback, crisp Superfighters look)
export function renderPixelCrate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  health: number,
  maxHealth: number
): void {
  // Hard base shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(x + 2, y + h - 2, w, 4);

  // Outer dark outline
  ctx.fillStyle = '#1c120a';
  ctx.fillRect(x, y, w, h);

  // Inner wood fill
  ctx.fillStyle = '#92511e';
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

  // Top plank highlight
  ctx.fillStyle = '#c47b3b';
  ctx.fillRect(x + 2, y + 2, w - 4, 3);

  // Horizontal plank seams
  ctx.fillStyle = '#5c3111';
  ctx.fillRect(x + 2, y + Math.floor(h * 0.36), w - 4, 2);
  ctx.fillRect(x + 2, y + Math.floor(h * 0.66), w - 4, 2);

  // Stepped diagonal wooden brace (pixel-art X strut)
  ctx.fillStyle = '#b0672c';
  for (let i = 4; i < w - 8; i += 4) {
    ctx.fillRect(x + i, y + i, 4, 4);
    ctx.fillRect(x + w - 4 - i, y + i, 4, 4);
  }

  // Metal corner brackets & nails
  ctx.fillStyle = '#374151';
  ctx.fillRect(x + 2, y + 2, 5, 5);
  ctx.fillRect(x + w - 7, y + 2, 5, 5);
  ctx.fillRect(x + 2, y + h - 7, 5, 5);
  ctx.fillRect(x + w - 7, y + h - 7, 5, 5);

  if (health < maxHealth) {
    ctx.fillStyle = '#0d0f12';
    ctx.fillRect(x, y - 7, w, 5);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(x + 1, y - 6, Math.max(1, Math.floor((health / maxHealth) * (w - 2))), 3);
  }
}

export function renderPixelBarrel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  health: number,
  maxHealth: number
): void {
  // Base shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(x + 2, y + h - 2, w, 4);

  // Outer drum outline
  ctx.fillStyle = '#140808';
  ctx.fillRect(x, y, w, h);

  // Red steel drum body
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);

  // Specular highlight bar on left & dark shade on right
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(x + 4, y + 3, 4, h - 6);
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(x + w - 6, y + 3, 4, h - 6);

  // Steel reinforcing ribs
  ctx.fillStyle = '#27272a';
  ctx.fillRect(x + 1, y + 2, w - 2, 3);
  ctx.fillRect(x + 1, y + Math.floor(h / 2) - 5, w - 2, 2);
  ctx.fillRect(x + 1, y + Math.floor(h / 2) + 5, w - 2, 2);
  ctx.fillRect(x + 1, y + h - 5, w - 2, 3);

  // Pixel-art hazard diamond + flame icon in center (no emoji text)
  const cx = x + Math.floor(w / 2);
  const cy = y + Math.floor(h / 2);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(cx - 4, cy - 3, 8, 6);
  ctx.fillStyle = '#18181b';
  ctx.fillRect(cx - 2, cy - 2, 4, 4);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(cx - 1, cy - 2, 2, 3);

  if (health < maxHealth) {
    ctx.fillStyle = '#0d0f12';
    ctx.fillRect(x, y - 7, w, 5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(x + 1, y - 6, Math.max(1, Math.floor((health / maxHealth) * (w - 2))), 3);
  }
}
