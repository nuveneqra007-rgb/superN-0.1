// =============================================================
// RenderSurface.ts — Superficie de render desacoplada (Fase 0 -> Fase 2)
// Gestiona dimensiones, reseteo de matriz y pixel-art nítido sin copias
// extra en modo directo 2D, preparada para conectar buffers offscreen
// y el Compositor Híbrido WebGL2 en Fase 2.
// =============================================================

export interface RenderSurfaceOptions {
  useOffscreen?: boolean;
  enableEmissiveBuffer?: boolean;
}

export interface SurfaceDimensions {
  sceneW: number;
  sceneH: number;
  emissiveW: number;
  emissiveH: number;
}

export interface RenderSurfaceFrame {
  ctx: CanvasRenderingContext2D;
  emissiveCtx: CanvasRenderingContext2D | null;
  viewW: number;
  viewH: number;
}

/**
 * Calcula las dimensiones enteras seguras de la escena principal y del buffer emisivo (half-res).
 */
export function computeSurfaceDimensions(viewW: number, viewH: number): SurfaceDimensions {
  const safeW = Number.isFinite(viewW) ? Math.floor(viewW) : 1;
  const safeH = Number.isFinite(viewH) ? Math.floor(viewH) : 1;
  const sceneW = Math.max(1, safeW);
  const sceneH = Math.max(1, safeH);
  const emissiveW = Math.max(1, Math.floor(sceneW / 2));
  const emissiveH = Math.max(1, Math.floor(sceneH / 2));
  return { sceneW, sceneH, emissiveW, emissiveH };
}

function configureCrispContext(ctx: CanvasRenderingContext2D): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const anyCtx = ctx as CanvasRenderingContext2D & {
    webkitImageSmoothingEnabled?: boolean;
    mozImageSmoothingEnabled?: boolean;
    msImageSmoothingEnabled?: boolean;
  };
  if ('webkitImageSmoothingEnabled' in anyCtx) anyCtx.webkitImageSmoothingEnabled = false;
  if ('mozImageSmoothingEnabled' in anyCtx) anyCtx.mozImageSmoothingEnabled = false;
  if ('msImageSmoothingEnabled' in anyCtx) anyCtx.msImageSmoothingEnabled = false;
}

export class RenderSurface {
  private readonly useOffscreen: boolean;
  private readonly enableEmissiveBuffer: boolean;
  private sceneCanvas: HTMLCanvasElement | null = null;
  private emissiveCanvas: HTMLCanvasElement | null = null;
  private lastDims: SurfaceDimensions = { sceneW: 0, sceneH: 0, emissiveW: 0, emissiveH: 0 };

  constructor(options?: RenderSurfaceOptions) {
    this.useOffscreen = Boolean(options?.useOffscreen ?? false);
    this.enableEmissiveBuffer = Boolean(options?.enableEmissiveBuffer ?? false);
  }

  public getDimensions(): SurfaceDimensions {
    return this.lastDims;
  }

  public getSceneCanvas(): HTMLCanvasElement | null {
    return this.sceneCanvas;
  }

  public getEmissiveCanvas(): HTMLCanvasElement | null {
    return this.emissiveCanvas;
  }

  /**
   * Inicia el frame ajustando dimensiones solo cuando cambian, restableciendo
   * la matriz identidad e `imageSmoothingEnabled = false`.
   */
  public beginFrame(
    displayCanvas: HTMLCanvasElement,
    viewW: number,
    viewH: number
  ): RenderSurfaceFrame | null {
    const dims = computeSurfaceDimensions(viewW, viewH);
    this.lastDims = dims;

    if (displayCanvas.width !== dims.sceneW || displayCanvas.height !== dims.sceneH) {
      displayCanvas.width = dims.sceneW;
      displayCanvas.height = dims.sceneH;
    }

    if (!this.useOffscreen) {
      const ctx = displayCanvas.getContext('2d');
      if (!ctx) return null;
      configureCrispContext(ctx);
      return {
        ctx,
        emissiveCtx: null,
        viewW: dims.sceneW,
        viewH: dims.sceneH,
      };
    }

    if (!this.sceneCanvas && typeof document !== 'undefined') {
      this.sceneCanvas = document.createElement('canvas');
    }
    if (!this.sceneCanvas) {
      const ctx = displayCanvas.getContext('2d');
      if (!ctx) return null;
      configureCrispContext(ctx);
      return { ctx, emissiveCtx: null, viewW: dims.sceneW, viewH: dims.sceneH };
    }

    if (this.sceneCanvas.width !== dims.sceneW || this.sceneCanvas.height !== dims.sceneH) {
      this.sceneCanvas.width = dims.sceneW;
      this.sceneCanvas.height = dims.sceneH;
    }
    const sceneCtx = this.sceneCanvas.getContext('2d');
    if (!sceneCtx) return null;
    configureCrispContext(sceneCtx);

    let emissiveCtx: CanvasRenderingContext2D | null = null;
    if (this.enableEmissiveBuffer && typeof document !== 'undefined') {
      if (!this.emissiveCanvas) {
        this.emissiveCanvas = document.createElement('canvas');
      }
      if (
        this.emissiveCanvas.width !== dims.emissiveW ||
        this.emissiveCanvas.height !== dims.emissiveH
      ) {
        this.emissiveCanvas.width = dims.emissiveW;
        this.emissiveCanvas.height = dims.emissiveH;
      }
      emissiveCtx = this.emissiveCanvas.getContext('2d');
      if (emissiveCtx) {
        configureCrispContext(emissiveCtx);
        emissiveCtx.clearRect(0, 0, dims.emissiveW, dims.emissiveH);
      }
    }

    return {
      ctx: sceneCtx,
      emissiveCtx,
      viewW: dims.sceneW,
      viewH: dims.sceneH,
    };
  }

  /**
   * Presenta el frame al canvas de salida.
   * En modo directo 2D (`useOffscreen === false`) es no-op (0 copias extra).
   */
  public presentFrame(displayCanvas: HTMLCanvasElement): void {
    if (!this.useOffscreen || !this.sceneCanvas) {
      return;
    }
    const displayCtx = displayCanvas.getContext('2d');
    if (!displayCtx) return;
    configureCrispContext(displayCtx);
    displayCtx.drawImage(this.sceneCanvas, 0, 0);
  }
}
