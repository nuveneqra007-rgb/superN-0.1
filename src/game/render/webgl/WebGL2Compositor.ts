// =============================================================
// WebGL2Compositor.ts — Compositor Híbrido WebGL2 sin dependencias
// Toma los buffers 2D (SceneColor + FighterLayer + EmissiveHalfRes),
// ejecuta Dual-Kawase Selective Bloom (solo en modo Ultra) y el
// Master Pixel-Locked Composite Shader a 60 FPS con fallback seguro.
// =============================================================

import {
  CompositorFramePayload,
  MAX_DYNAMIC_LIGHTS,
  MAX_LIGHT_SHAFTS,
  MAX_OCCLUDERS,
  MAX_SMOKE_CLOUDS,
} from './BiomeLighting';
import {
  FULLSCREEN_VERT,
  KAWASE_DOWN_FRAG,
  KAWASE_UP_FRAG,
  MASTER_COMPOSITE_FRAG,
} from './Shaders';

interface BloomTarget {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  width: number;
  height: number;
}

interface UniformCache {
  // Master program
  u_sceneTex: WebGLUniformLocation | null;
  u_fighterTex: WebGLUniformLocation | null;
  u_bloomTex: WebGLUniformLocation | null;
  u_resolution: WebGLUniformLocation | null;
  u_pixelGrid: WebGLUniformLocation | null;
  u_time: WebGLUniformLocation | null;
  u_bloomStrength: WebGLUniformLocation | null;
  u_aspect: WebGLUniformLocation | null;
  u_dirLightDir: WebGLUniformLocation | null;
  u_dirLightColor: WebGLUniformLocation | null;
  u_dirLightStrength: WebGLUniformLocation | null;
  u_ambientColor: WebGLUniformLocation | null;
  u_fighterTint: WebGLUniformLocation | null;
  u_rimColor: WebGLUniformLocation | null;
  u_rimStrength: WebGLUniformLocation | null;
  u_uplightColor: WebGLUniformLocation | null;
  u_uplightStrength: WebGLUniformLocation | null;
  u_lightCount: WebGLUniformLocation | null;
  u_lightPosRad: WebGLUniformLocation | null;
  u_lightColor: WebGLUniformLocation | null;
  u_shaftCount: WebGLUniformLocation | null;
  u_shaftGeom: WebGLUniformLocation | null;
  u_shaftParams: WebGLUniformLocation | null;
  u_shaftSpread: WebGLUniformLocation | null;
  u_occluderCount: WebGLUniformLocation | null;
  u_occluders: WebGLUniformLocation | null;
  u_smokeCount: WebGLUniformLocation | null;
  u_smoke: WebGLUniformLocation | null;
  u_reflGeom: WebGLUniformLocation | null;
  u_reflTint: WebGLUniformLocation | null;
  u_shadowTint: WebGLUniformLocation | null;
  u_highlightTint: WebGLUniformLocation | null;
  u_gradeParams: WebGLUniformLocation | null;
  u_impact: WebGLUniformLocation | null;
  // Kawase down
  down_tex: WebGLUniformLocation | null;
  down_texelSize: WebGLUniformLocation | null;
  down_offset: WebGLUniformLocation | null;
  // Kawase up
  up_tex: WebGLUniformLocation | null;
  up_texelSize: WebGLUniformLocation | null;
  up_offset: WebGLUniformLocation | null;
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    console.warn('[SuperN WebGL2] Shader compile error:', log);
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function linkProgram(
  gl: WebGL2RenderingContext,
  vertSrc: string,
  fragSrc: string
): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  if (!vs) return null;
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  if (!fs) {
    gl.deleteShader(vs);
    return null;
  }
  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog);
    console.warn('[SuperN WebGL2] Program link error:', log);
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

function createTexture2D(
  gl: WebGL2RenderingContext,
  filter: number
): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  // Inicializar con 1x1 negro transparente para evitar warnings de textura incompleta
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([0, 0, 0, 0])
  );
  return tex;
}

function createBloomTarget(
  gl: WebGL2RenderingContext,
  width: number,
  height: number
): BloomTarget | null {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const tex = createTexture2D(gl, gl.LINEAR);
  const fbo = gl.createFramebuffer();
  if (!tex || !fbo) {
    if (tex) gl.deleteTexture(tex);
    if (fbo) gl.deleteFramebuffer(fbo);
    return null;
  }
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteTexture(tex);
    gl.deleteFramebuffer(fbo);
    return null;
  }
  return { fbo, tex, width: w, height: h };
}

export class WebGL2Compositor {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private masterProg: WebGLProgram | null = null;
  private kawaseDownProg: WebGLProgram | null = null;
  private kawaseUpProg: WebGLProgram | null = null;
  private uniforms: UniformCache | null = null;

  private sceneTex: WebGLTexture | null = null;
  private fighterTex: WebGLTexture | null = null;
  private emissiveTex: WebGLTexture | null = null;
  private blankTex: WebGLTexture | null = null;

  private bloomQtrA: BloomTarget | null = null;
  private bloomEighth: BloomTarget | null = null;
  private bloomQtrB: BloomTarget | null = null;

  private sceneAllocW = 0;
  private sceneAllocH = 0;
  private emissiveAllocW = 0;
  private emissiveAllocH = 0;
  private contextLost = false;
  private ready = false;

  // Buffers pre-alocados para 0 GC por frame
  private readonly lightPosRadBuf = new Float32Array(MAX_DYNAMIC_LIGHTS * 4);
  private readonly lightColorBuf = new Float32Array(MAX_DYNAMIC_LIGHTS * 4);
  private readonly shaftGeomBuf = new Float32Array(MAX_LIGHT_SHAFTS * 4);
  private readonly shaftParamsBuf = new Float32Array(MAX_LIGHT_SHAFTS * 4);
  private readonly shaftSpreadBuf = new Float32Array(MAX_LIGHT_SHAFTS);
  private readonly occluderBuf = new Float32Array(MAX_OCCLUDERS * 4);
  private readonly smokeBuf = new Float32Array(MAX_SMOKE_CLOUDS * 4);

  private readonly onContextLost: (e: Event) => void;
  private readonly onContextRestored: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.onContextLost = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
      this.ready = false;
    };
    this.onContextRestored = () => {
      this.contextLost = false;
      this.initGL();
    };
    this.canvas.addEventListener('webglcontextlost', this.onContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this.onContextRestored, false);
    this.initGL();
  }

  public isReady(): boolean {
    return this.ready && !this.contextLost && this.gl !== null;
  }

  public isContextLost(): boolean {
    return this.contextLost;
  }

  private initGL(): boolean {
    const gl = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      this.ready = false;
      return false;
    }

    const masterProg = linkProgram(gl, FULLSCREEN_VERT, MASTER_COMPOSITE_FRAG);
    const kawaseDownProg = linkProgram(gl, FULLSCREEN_VERT, KAWASE_DOWN_FRAG);
    const kawaseUpProg = linkProgram(gl, FULLSCREEN_VERT, KAWASE_UP_FRAG);
    if (!masterProg || !kawaseDownProg || !kawaseUpProg) {
      if (masterProg) gl.deleteProgram(masterProg);
      if (kawaseDownProg) gl.deleteProgram(kawaseDownProg);
      if (kawaseUpProg) gl.deleteProgram(kawaseUpProg);
      this.ready = false;
      return false;
    }

    const vao = gl.createVertexArray();
    const sceneTex = createTexture2D(gl, gl.NEAREST);
    const fighterTex = createTexture2D(gl, gl.NEAREST);
    const emissiveTex = createTexture2D(gl, gl.LINEAR);
    const blankTex = createTexture2D(gl, gl.NEAREST);
    if (!vao || !sceneTex || !fighterTex || !emissiveTex || !blankTex) {
      this.ready = false;
      return false;
    }

    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);

    this.gl = gl;
    this.vao = vao;
    this.masterProg = masterProg;
    this.kawaseDownProg = kawaseDownProg;
    this.kawaseUpProg = kawaseUpProg;
    this.sceneTex = sceneTex;
    this.fighterTex = fighterTex;
    this.emissiveTex = emissiveTex;
    this.blankTex = blankTex;
    this.sceneAllocW = 0;
    this.sceneAllocH = 0;
    this.emissiveAllocW = 0;
    this.emissiveAllocH = 0;

    this.uniforms = {
      u_sceneTex: gl.getUniformLocation(masterProg, 'u_sceneTex'),
      u_fighterTex: gl.getUniformLocation(masterProg, 'u_fighterTex'),
      u_bloomTex: gl.getUniformLocation(masterProg, 'u_bloomTex'),
      u_resolution: gl.getUniformLocation(masterProg, 'u_resolution'),
      u_pixelGrid: gl.getUniformLocation(masterProg, 'u_pixelGrid'),
      u_time: gl.getUniformLocation(masterProg, 'u_time'),
      u_bloomStrength: gl.getUniformLocation(masterProg, 'u_bloomStrength'),
      u_aspect: gl.getUniformLocation(masterProg, 'u_aspect'),
      u_dirLightDir: gl.getUniformLocation(masterProg, 'u_dirLightDir'),
      u_dirLightColor: gl.getUniformLocation(masterProg, 'u_dirLightColor'),
      u_dirLightStrength: gl.getUniformLocation(masterProg, 'u_dirLightStrength'),
      u_ambientColor: gl.getUniformLocation(masterProg, 'u_ambientColor'),
      u_fighterTint: gl.getUniformLocation(masterProg, 'u_fighterTint'),
      u_rimColor: gl.getUniformLocation(masterProg, 'u_rimColor'),
      u_rimStrength: gl.getUniformLocation(masterProg, 'u_rimStrength'),
      u_uplightColor: gl.getUniformLocation(masterProg, 'u_uplightColor'),
      u_uplightStrength: gl.getUniformLocation(masterProg, 'u_uplightStrength'),
      u_lightCount: gl.getUniformLocation(masterProg, 'u_lightCount'),
      u_lightPosRad: gl.getUniformLocation(masterProg, 'u_lightPosRad'),
      u_lightColor: gl.getUniformLocation(masterProg, 'u_lightColor'),
      u_shaftCount: gl.getUniformLocation(masterProg, 'u_shaftCount'),
      u_shaftGeom: gl.getUniformLocation(masterProg, 'u_shaftGeom'),
      u_shaftParams: gl.getUniformLocation(masterProg, 'u_shaftParams'),
      u_shaftSpread: gl.getUniformLocation(masterProg, 'u_shaftSpread'),
      u_occluderCount: gl.getUniformLocation(masterProg, 'u_occluderCount'),
      u_occluders: gl.getUniformLocation(masterProg, 'u_occluders'),
      u_smokeCount: gl.getUniformLocation(masterProg, 'u_smokeCount'),
      u_smoke: gl.getUniformLocation(masterProg, 'u_smoke'),
      u_reflGeom: gl.getUniformLocation(masterProg, 'u_reflGeom'),
      u_reflTint: gl.getUniformLocation(masterProg, 'u_reflTint'),
      u_shadowTint: gl.getUniformLocation(masterProg, 'u_shadowTint'),
      u_highlightTint: gl.getUniformLocation(masterProg, 'u_highlightTint'),
      u_gradeParams: gl.getUniformLocation(masterProg, 'u_gradeParams'),
      u_impact: gl.getUniformLocation(masterProg, 'u_impact'),
      down_tex: gl.getUniformLocation(kawaseDownProg, 'u_tex'),
      down_texelSize: gl.getUniformLocation(kawaseDownProg, 'u_texelSize'),
      down_offset: gl.getUniformLocation(kawaseDownProg, 'u_offset'),
      up_tex: gl.getUniformLocation(kawaseUpProg, 'u_tex'),
      up_texelSize: gl.getUniformLocation(kawaseUpProg, 'u_texelSize'),
      up_offset: gl.getUniformLocation(kawaseUpProg, 'u_offset'),
    };

    this.ready = true;
    return true;
  }

  private destroyBloomTargets(gl: WebGL2RenderingContext): void {
    const targets = [this.bloomQtrA, this.bloomEighth, this.bloomQtrB];
    for (const t of targets) {
      if (!t) continue;
      gl.deleteFramebuffer(t.fbo);
      gl.deleteTexture(t.tex);
    }
    this.bloomQtrA = null;
    this.bloomEighth = null;
    this.bloomQtrB = null;
  }

  private ensureBloomTargets(gl: WebGL2RenderingContext, viewW: number, viewH: number): void {
    const qtrW = Math.max(1, Math.floor(viewW / 4));
    const qtrH = Math.max(1, Math.floor(viewH / 4));
    if (this.bloomQtrA && this.bloomQtrA.width === qtrW && this.bloomQtrA.height === qtrH) {
      return;
    }
    this.destroyBloomTargets(gl);
    const eigW = Math.max(1, Math.floor(qtrW / 2));
    const eigH = Math.max(1, Math.floor(qtrH / 2));
    this.bloomQtrA = createBloomTarget(gl, qtrW, qtrH);
    this.bloomEighth = createBloomTarget(gl, eigW, eigH);
    this.bloomQtrB = createBloomTarget(gl, qtrW, qtrH);
  }

  private uploadCanvasTexture(
    gl: WebGL2RenderingContext,
    tex: WebGLTexture,
    source: HTMLCanvasElement,
    isSceneSize: boolean
  ): void {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    const w = source.width;
    const h = source.height;
    const allocW = isSceneSize ? this.sceneAllocW : this.emissiveAllocW;
    const allocH = isSceneSize ? this.sceneAllocH : this.emissiveAllocH;
    if (w !== allocW || h !== allocH) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
    }
  }

  public render(
    sceneCanvas: HTMLCanvasElement,
    fighterCanvas: HTMLCanvasElement | null,
    emissiveCanvas: HTMLCanvasElement | null,
    payload: CompositorFramePayload
  ): boolean {
    if (!this.isReady() || !this.gl || !this.uniforms || !this.vao || !this.masterProg) {
      return false;
    }
    const gl = this.gl;
    const u = this.uniforms;
    const w = Math.max(1, payload.viewW);
    const h = Math.max(1, payload.viewH);

    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }

    gl.bindVertexArray(this.vao);

    // 1. Subir texturas 2D (NEAREST para pixel-art nítido; LINEAR para bloom emisivo)
    if (this.sceneTex) {
      this.uploadCanvasTexture(gl, this.sceneTex, sceneCanvas, true);
    }
    if (fighterCanvas && this.fighterTex) {
      this.uploadCanvasTexture(gl, this.fighterTex, fighterCanvas, true);
    }
    this.sceneAllocW = sceneCanvas.width;
    this.sceneAllocH = sceneCanvas.height;

    const useBloom = payload.quality === 'ultra' && Boolean(emissiveCanvas) && Boolean(this.emissiveTex);
    let finalBloomTex: WebGLTexture | null = this.blankTex;

    if (useBloom && emissiveCanvas && this.emissiveTex && this.kawaseDownProg && this.kawaseUpProg) {
      this.uploadCanvasTexture(gl, this.emissiveTex, emissiveCanvas, false);
      this.emissiveAllocW = emissiveCanvas.width;
      this.emissiveAllocH = emissiveCanvas.height;
      this.ensureBloomTargets(gl, w, h);

      if (this.bloomQtrA && this.bloomEighth && this.bloomQtrB) {
        // Pass 1A: Downsample emissive -> 1/4 res
        gl.useProgram(this.kawaseDownProg);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomQtrA.fbo);
        gl.viewport(0, 0, this.bloomQtrA.width, this.bloomQtrA.height);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.emissiveTex);
        gl.uniform1i(u.down_tex, 0);
        gl.uniform2f(u.down_texelSize, 1 / Math.max(1, emissiveCanvas.width), 1 / Math.max(1, emissiveCanvas.height));
        gl.uniform1f(u.down_offset, 0.5);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // Pass 1B: Downsample 1/4 -> 1/8 res
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomEighth.fbo);
        gl.viewport(0, 0, this.bloomEighth.width, this.bloomEighth.height);
        gl.bindTexture(gl.TEXTURE_2D, this.bloomQtrA.tex);
        gl.uniform2f(u.down_texelSize, 1 / this.bloomQtrA.width, 1 / this.bloomQtrA.height);
        gl.uniform1f(u.down_offset, 1.0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // Pass 1C: Upsample 1/8 -> 1/4 res (Dual-Kawase suave y veloz)
        gl.useProgram(this.kawaseUpProg);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomQtrB.fbo);
        gl.viewport(0, 0, this.bloomQtrB.width, this.bloomQtrB.height);
        gl.bindTexture(gl.TEXTURE_2D, this.bloomEighth.tex);
        gl.uniform1i(u.up_tex, 0);
        gl.uniform2f(u.up_texelSize, 1 / this.bloomEighth.width, 1 / this.bloomEighth.height);
        gl.uniform1f(u.up_offset, 1.25);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        finalBloomTex = this.bloomQtrB.tex;
      }
    }

    // 2. Pass 2: Master Pixel-Locked Composite al canvas WebGL2 principal
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(this.masterProg);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    gl.uniform1i(u.u_sceneTex, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, fighterCanvas ? this.fighterTex : this.blankTex);
    gl.uniform1i(u.u_fighterTex, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, finalBloomTex);
    gl.uniform1i(u.u_bloomTex, 2);

    const prof = payload.profile;
    gl.uniform2f(u.u_resolution, w, h);
    gl.uniform2f(u.u_pixelGrid, payload.pixelGridX, payload.pixelGridY);
    gl.uniform1f(u.u_time, payload.timeSec);
    gl.uniform1f(u.u_bloomStrength, useBloom ? prof.bloomStrength : 0.0);
    gl.uniform1f(u.u_aspect, w / h);

    gl.uniform2f(u.u_dirLightDir, prof.dirLightDir[0], prof.dirLightDir[1]);
    gl.uniform3f(u.u_dirLightColor, prof.dirLightColor[0], prof.dirLightColor[1], prof.dirLightColor[2]);
    gl.uniform1f(u.u_dirLightStrength, prof.dirLightStrength);
    gl.uniform3f(u.u_ambientColor, prof.ambientColor[0], prof.ambientColor[1], prof.ambientColor[2]);
    gl.uniform3f(u.u_fighterTint, prof.fighterTint[0], prof.fighterTint[1], prof.fighterTint[2]);
    gl.uniform3f(u.u_rimColor, prof.rimColor[0], prof.rimColor[1], prof.rimColor[2]);
    gl.uniform1f(u.u_rimStrength, prof.rimStrength);
    gl.uniform3f(u.u_uplightColor, prof.uplightColor[0], prof.uplightColor[1], prof.uplightColor[2]);
    gl.uniform1f(u.u_uplightStrength, prof.uplightStrength);

    // Luces dinámicas
    const lCount = Math.min(MAX_DYNAMIC_LIGHTS, payload.lights.length);
    for (let i = 0; i < lCount; i++) {
      const l = payload.lights[i];
      const o = i * 4;
      this.lightPosRadBuf[o] = l.u;
      this.lightPosRadBuf[o + 1] = l.v;
      this.lightPosRadBuf[o + 2] = l.radiusUV;
      this.lightPosRadBuf[o + 3] = l.intensity;
      this.lightColorBuf[o] = l.color[0];
      this.lightColorBuf[o + 1] = l.color[1];
      this.lightColorBuf[o + 2] = l.color[2];
      this.lightColorBuf[o + 3] = 1.0;
    }
    gl.uniform1i(u.u_lightCount, lCount);
    if (lCount > 0) {
      gl.uniform4fv(u.u_lightPosRad, this.lightPosRadBuf);
      gl.uniform4fv(u.u_lightColor, this.lightColorBuf);
    }

    // Cortes volumétricos
    const sCount = Math.min(MAX_LIGHT_SHAFTS, payload.shafts.length);
    for (let i = 0; i < sCount; i++) {
      const sh = payload.shafts[i];
      const o = i * 4;
      this.shaftGeomBuf[o] = sh.originU;
      this.shaftGeomBuf[o + 1] = sh.originV;
      this.shaftGeomBuf[o + 2] = sh.slopeX;
      this.shaftGeomBuf[o + 3] = sh.topHalfU;
      this.shaftParamsBuf[o] = sh.color[0];
      this.shaftParamsBuf[o + 1] = sh.color[1];
      this.shaftParamsBuf[o + 2] = sh.color[2];
      this.shaftParamsBuf[o + 3] = sh.intensity;
      this.shaftSpreadBuf[i] = sh.spreadU;
    }
    gl.uniform1i(u.u_shaftCount, sCount);
    if (sCount > 0) {
      gl.uniform4fv(u.u_shaftGeom, this.shaftGeomBuf);
      gl.uniform4fv(u.u_shaftParams, this.shaftParamsBuf);
      gl.uniform1fv(u.u_shaftSpread, this.shaftSpreadBuf);
    }

    // Oclusores de plataforma
    const oCount = Math.min(MAX_OCCLUDERS, payload.occluders.length);
    for (let i = 0; i < oCount; i++) {
      const oc = payload.occluders[i];
      const o = i * 4;
      this.occluderBuf[o] = oc.u0;
      this.occluderBuf[o + 1] = oc.vBot;
      this.occluderBuf[o + 2] = oc.u1;
      this.occluderBuf[o + 3] = oc.vTop;
    }
    gl.uniform1i(u.u_occluderCount, oCount);
    if (oCount > 0) {
      gl.uniform4fv(u.u_occluders, this.occluderBuf);
    }

    // Humo táctico
    const smCount = Math.min(MAX_SMOKE_CLOUDS, payload.smokeClouds.length);
    for (let i = 0; i < smCount; i++) {
      const sm = payload.smokeClouds[i];
      const o = i * 4;
      this.smokeBuf[o] = sm.u;
      this.smokeBuf[o + 1] = sm.v;
      this.smokeBuf[o + 2] = sm.radiusUV;
      this.smokeBuf[o + 3] = sm.alpha;
    }
    gl.uniform1i(u.u_smokeCount, smCount);
    if (smCount > 0) {
      gl.uniform4fv(u.u_smoke, this.smokeBuf);
    }

    // Reflexión plana selectiva
    const refl = prof.reflection;
    gl.uniform4f(
      u.u_reflGeom,
      payload.reflectionSurfaceV,
      payload.reflectionDepthV,
      refl.enabled ? refl.strength : 0.0,
      payload.reflectionRippleAmpU
    );
    gl.uniform4f(u.u_reflTint, refl.tint[0], refl.tint[1], refl.tint[2], refl.rippleSpeed);

    // Color grading + impacto reactivo
    const gr = prof.grading;
    gl.uniform3f(u.u_shadowTint, gr.shadowTint[0], gr.shadowTint[1], gr.shadowTint[2]);
    gl.uniform3f(u.u_highlightTint, gr.highlightTint[0], gr.highlightTint[1], gr.highlightTint[2]);
    gl.uniform3f(u.u_gradeParams, gr.contrast, gr.saturation, gr.vignette);
    gl.uniform4f(
      u.u_impact,
      payload.impact.dramaticPunch,
      payload.impact.chromaticAberration,
      payload.impact.warmPulse,
      payload.impact.lowHpTension
    );

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }

  public dispose(): void {
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost, false);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored, false);
    if (this.gl) {
      const gl = this.gl;
      this.destroyBloomTargets(gl);
      if (this.sceneTex) gl.deleteTexture(this.sceneTex);
      if (this.fighterTex) gl.deleteTexture(this.fighterTex);
      if (this.emissiveTex) gl.deleteTexture(this.emissiveTex);
      if (this.blankTex) gl.deleteTexture(this.blankTex);
      if (this.masterProg) gl.deleteProgram(this.masterProg);
      if (this.kawaseDownProg) gl.deleteProgram(this.kawaseDownProg);
      if (this.kawaseUpProg) gl.deleteProgram(this.kawaseUpProg);
      if (this.vao) gl.deleteVertexArray(this.vao);
    }
    this.gl = null;
    this.ready = false;
  }
}
