// =============================================================
// RenderSurface.ts — Superficie de render híbrida (Canvas 2D <-> WebGL2)
// - En modo 'classic' (o fallback si WebGL2 no está disponible / contexto perdido):
//   dibuja directo al displayCanvas 2D (0 copias extra).
// - En modo 'tactical' / 'ultra' con WebGL2 activo:
//   gestiona sceneCanvas + fighterCanvas (siluetas puras para Rim/Material)
//   + emissiveCanvas (1/2 res para Dual-Kawase Bloom) y presenta mediante
//   WebGL2Compositor sobre el canvas WebGL2 hermano.
// =============================================================

import { GraphicsQuality } from '../GameSettings';
import { CompositorFramePayload } from './webgl/BiomeLighting';
import { WebGL2Compositor } from './webgl/WebGL2Compositor';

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
  fighterCtx: CanvasRenderingContext2D | null;
  emissiveCtx: CanvasRenderingContext2D | null;
  viewW: number;
  viewH: number;
  usingWebGL: boolean;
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

function ensureOffscreenCanvas(
  existing: HTMLCanvasElement | null,
  w: number,
  h: number
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = existing ?? document.createElement('canvas');
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  return c;
}

export class RenderSurface {
  private readonly useOffscreen: boolean;
  private readonly enableEmissiveBuffer: boolean;
  private sceneCanvas: HTMLCanvasElement | null = null;
  private fighterCanvas: HTMLCanvasElement | null = null;
  private emissiveCanvas: HTMLCanvasElement | null = null;
  private compositor: WebGL2Compositor | null = null;
  private compositorCanvas: HTMLCanvasElement | null = null;
  private webglInitFailed = false;
  private activeWebGLFrame = false;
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

  public getFighterCanvas(): HTMLCanvasElement | null {
    return this.fighterCanvas;
  }

  public getEmissiveCanvas(): HTMLCanvasElement | null {
    return this.emissiveCanvas;
  }

  public isWebGLActive(): boolean {
    return this.activeWebGLFrame;
  }

  private ensureCompositor(glCanvas: HTMLCanvasElement | null): WebGL2Compositor | null {
    if (!glCanvas || this.webglInitFailed) return null;
    if (this.compositor && this.compositorCanvas !== glCanvas) {
      this.compositor.dispose();
      this.compositor = null;
      this.compositorCanvas = null;
    }
    if (!this.compositor) {
      const comp = new WebGL2Compositor(glCanvas);
      if (!comp.isReady()) {
        comp.dispose();
        this.webglInitFailed = true;
        return null;
      }
      this.compositor = comp;
      this.compositorCanvas = glCanvas;
    }
    return this.compositor.isReady() ? this.compositor : null;
  }

  /**
   * Inicia el frame ajustando dimensiones solo cuando cambian, restableciendo
   * la matriz identidad e `imageSmoothingEnabled = false`.
   * Cuando `quality` es 'tactical' o 'ultra' y `glCanvas` soporta WebGL2,
   * prepara los buffers `sceneCanvas`, `fighterCanvas` y (en 'ultra') `emissiveCanvas`.
   */
  public beginFrame(
    displayCanvas: HTMLCanvasElement,
    viewW: number,
    viewH: number,
    quality: GraphicsQuality = 'classic',
    glCanvas: HTMLCanvasElement | null = null
  ): RenderSurfaceFrame | null {
    const dims = computeSurfaceDimensions(viewW, viewH);
    this.lastDims = dims;

    if (displayCanvas.width !== dims.sceneW || displayCanvas.height !== dims.sceneH) {
      displayCanvas.width = dims.sceneW;
      displayCanvas.height = dims.sceneH;
    }

    const wantsWebGL = quality !== 'classic' && glCanvas !== null;
    const comp = wantsWebGL ? this.ensureCompositor(glCanvas) : null;
    const useWebGL = Boolean(comp && comp.isReady());
    this.activeWebGLFrame = useWebGL;

    if (!useWebGL && glCanvas && glCanvas.style.display !== 'none') {
      glCanvas.style.display = 'none';
    }

    if (!useWebGL && !this.useOffscreen) {
      const ctx = displayCanvas.getContext('2d');
      if (!ctx) return null;
      configureCrispContext(ctx);
      return {
        ctx,
        fighterCtx: null,
        emissiveCtx: null,
        viewW: dims.sceneW,
        viewH: dims.sceneH,
        usingWebGL: false,
      };
    }

    this.sceneCanvas = ensureOffscreenCanvas(this.sceneCanvas, dims.sceneW, dims.sceneH);
    if (!this.sceneCanvas) {
      this.activeWebGLFrame = false;
      const ctx = displayCanvas.getContext('2d');
      if (!ctx) return null;
      configureCrispContext(ctx);
      return {
        ctx,
        fighterCtx: null,
        emissiveCtx: null,
        viewW: dims.sceneW,
        viewH: dims.sceneH,
        usingWebGL: false,
      };
    }

    const sceneCtx = this.sceneCanvas.getContext('2d');
    if (!sceneCtx) return null;
    configureCrispContext(sceneCtx);

    let fighterCtx: CanvasRenderingContext2D | null = null;
    if (useWebGL) {
      this.fighterCanvas = ensureOffscreenCanvas(this.fighterCanvas, dims.sceneW, dims.sceneH);
      if (this.fighterCanvas) {
        fighterCtx = this.fighterCanvas.getContext('2d');
        if (fighterCtx) {
          configureCrispContext(fighterCtx);
          fighterCtx.clearRect(0, 0, dims.sceneW, dims.sceneH);
        }
      }
    }

    let emissiveCtx: CanvasRenderingContext2D | null = null;
    const wantEmissive = (useWebGL && quality === 'ultra') || this.enableEmissiveBuffer;
    if (wantEmissive) {
      this.emissiveCanvas = ensureOffscreenCanvas(
        this.emissiveCanvas,
        dims.emissiveW,
        dims.emissiveH
      );
      if (this.emissiveCanvas) {
        emissiveCtx = this.emissiveCanvas.getContext('2d');
        if (emissiveCtx) {
          configureCrispContext(emissiveCtx);
          emissiveCtx.clearRect(0, 0, dims.emissiveW, dims.emissiveH);
        }
      }
    }

    return {
      ctx: sceneCtx,
      fighterCtx,
      emissiveCtx,
      viewW: dims.sceneW,
      viewH: dims.sceneH,
      usingWebGL: useWebGL,
    };
  }

  /**
   * Presenta el frame al canvas de salida.
   * - Si WebGL2 está activo y tiene payload, ejecuta el compositor híbrido en `glCanvas`.
   * - Si WebGL2 falla o perdió contexto, hace fallback automático y silencioso a `displayCanvas` 2D.
   * - En modo directo 2D (`useOffscreen === false` y sin WebGL2), es no-op (0 copias extra).
   */
  public presentFrame(
    displayCanvas: HTMLCanvasElement,
    payload?: CompositorFramePayload | null,
    glCanvas?: HTMLCanvasElement | null
  ): void {
    if (this.activeWebGLFrame && this.compositor && this.sceneCanvas && payload) {
      const ok = this.compositor.render(
        this.sceneCanvas,
        this.fighterCanvas,
        payload.quality === 'ultra' ? this.emissiveCanvas : null,
        payload
      );
      if (ok) {
        if (glCanvas && glCanvas.style.display !== 'block') {
          glCanvas.style.display = 'block';
        }
        return;
      }
      // Fallback automático silencioso a Canvas 2D si WebGL2 perdió contexto durante el frame
      this.activeWebGLFrame = false;
      if (glCanvas) {
        glCanvas.style.display = 'none';
      }
      const displayCtx = displayCanvas.getContext('2d');
      if (displayCtx) {
        configureCrispContext(displayCtx);
        displayCtx.drawImage(this.sceneCanvas, 0, 0);
        if (this.fighterCanvas) {
          displayCtx.drawImage(this.fighterCanvas, 0, 0);
        }
      }
      return;
    }

    if (!this.useOffscreen || !this.sceneCanvas) {
      return;
    }
    const displayCtx = displayCanvas.getContext('2d');
    if (!displayCtx) return;
    configureCrispContext(displayCtx);
    displayCtx.drawImage(this.sceneCanvas, 0, 0);
  }

  public dispose(): void {
    if (this.compositor) {
      this.compositor.dispose();
      this.compositor = null;
    }
    this.compositorCanvas = null;
    this.activeWebGLFrame = false;
  }
}
