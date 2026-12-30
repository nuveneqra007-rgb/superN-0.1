// =============================================================
// Shaders.ts — Shaders GLSL ES 3.00 del Compositor Híbrido WebGL2
// Dirección artística: Pixel-Locked / Cel-Stepped (Dead Cells / Katana ZERO)
//  - Pass 1: Dual-Kawase Selective Bloom (1/4 y 1/8 res, solo Emissive)
//  - Pass 2: Master Pixel-Locked Composite:
//      * Luces direccionales cuantizadas en 3 bandas + hasta 8 luces de combate
//      * Material Masks 2D en los 18 peleadores (Metallic/Roughness/Emissive)
//      * Dynamic Combat Rim Light 1–2 px por detección de borde alfa de fighter
//      * Cortes de luz volumétrica 2D ocluidos por plataformas + smoke scatter
//      * Reflexiones planas selectivas pixel-locked (agua/charcos/metal)
//      * Color Grading reactivo al bioma + HitStop/KO/Explosión/HP crítico
// =============================================================

export const FULLSCREEN_VERT = `#version 300 es
precision highp float;

out vec2 v_uv;

void main() {
  // Triángulo fullscreen sin buffers de vértices (gl_VertexID: 0, 1, 2)
  vec2 pos = vec2(
    (gl_VertexID == 1) ? 3.0 : -1.0,
    (gl_VertexID == 2) ? 3.0 : -1.0
  );
  v_uv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

export const KAWASE_DOWN_FRAG = `#version 300 es
precision mediump float;

uniform sampler2D u_tex;
uniform vec2 u_texelSize;
uniform float u_offset;

in vec2 v_uv;
out vec4 outColor;

void main() {
  vec2 hp = u_texelSize * (0.5 + u_offset);
  vec4 sum = texture(u_tex, v_uv) * 4.0;
  sum += texture(u_tex, v_uv - hp);
  sum += texture(u_tex, v_uv + hp);
  sum += texture(u_tex, v_uv + vec2(hp.x, -hp.y));
  sum += texture(u_tex, v_uv + vec2(-hp.x, hp.y));
  outColor = sum * 0.125;
}
`;

export const KAWASE_UP_FRAG = `#version 300 es
precision mediump float;

uniform sampler2D u_tex;
uniform vec2 u_texelSize;
uniform float u_offset;

in vec2 v_uv;
out vec4 outColor;

void main() {
  vec2 hp = u_texelSize * (0.5 + u_offset);
  vec4 sum = vec4(0.0);
  sum += texture(u_tex, v_uv + vec2(-hp.x * 2.0, 0.0));
  sum += texture(u_tex, v_uv + vec2(-hp.x, hp.y)) * 2.0;
  sum += texture(u_tex, v_uv + vec2(0.0, hp.y * 2.0));
  sum += texture(u_tex, v_uv + vec2(hp.x, hp.y)) * 2.0;
  sum += texture(u_tex, v_uv + vec2(hp.x * 2.0, 0.0));
  sum += texture(u_tex, v_uv + vec2(hp.x, -hp.y)) * 2.0;
  sum += texture(u_tex, v_uv + vec2(0.0, -hp.y * 2.0));
  sum += texture(u_tex, v_uv + vec2(-hp.x, -hp.y)) * 2.0;
  outColor = sum / 12.0;
}
`;

export const MASTER_COMPOSITE_FRAG = `#version 300 es
precision highp float;

uniform sampler2D u_sceneTex;
uniform sampler2D u_fighterTex;
uniform sampler2D u_bloomTex;

uniform vec2 u_resolution;
uniform vec2 u_pixelGrid;
uniform float u_time;
uniform float u_bloomStrength;
uniform float u_aspect;

// Iluminación del bioma
uniform vec2 u_dirLightDir;
uniform vec3 u_dirLightColor;
uniform float u_dirLightStrength;
uniform vec3 u_ambientColor;
uniform vec3 u_fighterTint;
uniform vec3 u_rimColor;
uniform float u_rimStrength;
uniform vec3 u_uplightColor;
uniform float u_uplightStrength;

// Luces dinámicas de combate (máx. 8): posRad = (u, v, radiusUV, intensity), col = (r, g, b, 0)
uniform int u_lightCount;
uniform vec4 u_lightPosRad[8];
uniform vec4 u_lightColor[8];

// Cortes de luz volumétrica (máx. 4)
uniform int u_shaftCount;
uniform vec4 u_shaftGeom[4];   // (originU, originV, slopeX, topHalfU)
uniform vec4 u_shaftParams[4]; // (r, g, b, intensity)
uniform float u_shaftSpread[4];

// Oclusores de plataforma (máx. 8): (u0, vBot, u1, vTop)
uniform int u_occluderCount;
uniform vec4 u_occluders[8];

// Nubes de humo táctico (máx. 4): (u, v, radiusUV, alpha)
uniform int u_smokeCount;
uniform vec4 u_smoke[4];

// Reflexión plana selectiva: geom = (surfaceV, maxDepthV, strength, rippleAmpU), tint = (r, g, b, rippleSpeed)
uniform vec4 u_reflGeom;
uniform vec4 u_reflTint;

// Color grading de bioma + impacto reactivo
uniform vec3 u_shadowTint;
uniform vec3 u_highlightTint;
uniform vec3 u_gradeParams; // (contrast, saturation, vignette)
uniform vec4 u_impact;      // (dramaticPunch, chromaticAberration, warmPulse, lowHpTension)

in vec2 v_uv;
out vec4 outColor;

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

// Cuantización Pixel-Locked en 3 bandas cel-stepped (evita look plástico/borroso)
float celStep3(float x) {
  return floor(clamp(x, 0.0, 1.0) * 3.0 + 0.35) / 3.0;
}

// Hash rápido determinista para motas de polvo pixel-art dentro de los haces
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// Evaluar si un segmento vertical/inclinado desde (u, v) hacia (originU, originV) es bloqueado por una plataforma
float computeShaftOcclusion(vec2 p, vec2 origin) {
  float vis = 1.0;
  float totalDy = origin.y - p.y;
  if (totalDy <= 0.002) return 1.0;

  for (int i = 0; i < 8; i++) {
    if (i >= u_occluderCount) break;
    vec4 occ = u_occluders[i]; // (u0, vBot, u1, vTop)
    // Solo ocluye si la plataforma está ENTRE el píxel y la fuente de luz superior
    if (p.y < occ.y && origin.y > occ.w) {
      float t = (occ.y - p.y) / totalDy;
      float hitU = mix(p.x, origin.x, t);
      if (hitU >= occ.x && hitU <= occ.z) {
        // Sombra suave solo en el borde extremo (1.5 % de penumbra) para evitar aliasing feo
        float edgeDist = min(hitU - occ.x, occ.z - hitU);
        float block = smoothstep(0.0, 0.012, edgeDist);
        vis *= (1.0 - block * 0.88);
      }
    }
  }
  return vis;
}

void main() {
  vec2 texel = 1.0 / u_resolution;
  // Coordenada cuantizada a la rejilla pixel-art para iluminación/ondas/haces
  vec2 puv = (floor(v_uv * u_pixelGrid) + 0.5) / u_pixelGrid;

  // 1. Muestreo nítido de escena (mundo + VFX) y capa de los 18 peleadores
  vec4 sceneSample = texture(u_sceneTex, v_uv);
  vec4 fighterSample = texture(u_fighterTex, v_uv);
  float fAlpha = fighterSample.a;

  // 2. Normal 2D ligera vía Sobel sobre luminancia para relieve arquitectónico + volumen en personajes
  float lL = luma(texture(u_sceneTex, v_uv - vec2(texel.x, 0.0)).rgb);
  float lR = luma(texture(u_sceneTex, v_uv + vec2(texel.x, 0.0)).rgb);
  float lD = luma(texture(u_sceneTex, v_uv - vec2(0.0, texel.y)).rgb);
  float lU = luma(texture(u_sceneTex, v_uv + vec2(0.0, texel.y)).rgb);
  vec2 worldGrad = vec2(lL - lR, lD - lU) * 2.2;
  vec3 worldNormal = normalize(vec3(worldGrad, 0.65));

  float ndotlWorld = celStep3(dot(worldNormal.xy, u_dirLightDir) * 0.5 + 0.5);
  vec3 worldLit = sceneSample.rgb * (u_ambientColor + u_dirLightColor * (ndotlWorld * u_dirLightStrength));

  // Uplight ambiental de bioma (lava en Fundición, ácido en Tóxico, neón reflejado)
  float lowBand = smoothstep(0.45, 0.0, puv.y);
  worldLit += sceneSample.rgb * u_uplightColor * (lowBand * u_uplightStrength * 0.85);

  // 3. Iluminación dinámica de combate (hasta 8 luces puntuales pixel-locked: fogonazos, explosiones, fuego, láser)
  vec3 dynamicLightWorld = vec3(0.0);
  vec3 dynamicLightFighter = vec3(0.0);
  vec3 strongestRimColor = u_rimColor * u_rimStrength;
  vec2 strongestRimDir = u_dirLightDir;
  float strongestRimWeight = u_rimStrength;

  for (int i = 0; i < 8; i++) {
    if (i >= u_lightCount) break;
    vec4 lp = u_lightPosRad[i];
    vec3 lc = u_lightColor[i].rgb;
    vec2 delta = vec2((puv.x - lp.x) * u_aspect, puv.y - lp.y);
    float dist = length(delta);
    float att = clamp(1.0 - dist / max(0.001, lp.z), 0.0, 1.0);
    // Cuantización en 3 bandas pixel-locked para la atenuación de luz puntual
    float steppedAtt = celStep3(att * att);
    float weight = steppedAtt * lp.w;
    dynamicLightWorld += lc * weight * 0.58;
    dynamicLightFighter += lc * weight * 0.78;

    // Si una explosión o fogonazo está cerca del peleador, dirige el Rim Light dinámico hacia el evento
    if (fAlpha > 0.25 && weight > strongestRimWeight * 0.65 && dist > 0.002) {
      strongestRimWeight = weight;
      strongestRimDir = normalize(-delta);
      strongestRimColor = mix(u_rimColor, lc, 0.75) * min(1.35, 0.65 + weight);
    }
  }

  worldLit += sceneSample.rgb * dynamicLightWorld + dynamicLightWorld * 0.055;

  // 4. Reflexión plana selectiva pixel-locked (agua Puerto, charcos Tóxico, lluvia Azotea, suelo metálico)
  if (u_reflGeom.z > 0.005 && v_uv.y < u_reflGeom.x) {
    float depth = u_reflGeom.x - v_uv.y;
    if (depth < u_reflGeom.y) {
      float depthFrac = depth / max(0.001, u_reflGeom.y);
      // Onda horizontal pixel-locked cuantizada al paso de píxel
      float wavePhase = floor(depth * u_pixelGrid.y * 0.65) * 0.45 + u_time * u_reflTint.w;
      float rippleU = sin(wavePhase) * u_reflGeom.w * (0.35 + 0.65 * depthFrac);
      vec2 reflUv = vec2(clamp(v_uv.x + rippleU, 0.002, 0.998), clamp(u_reflGeom.x + depth * 0.92, 0.002, 0.998));

      vec3 reflWorld = texture(u_sceneTex, reflUv).rgb;
      vec4 reflFighter = texture(u_fighterTex, reflUv);
      vec3 reflBloom = texture(u_bloomTex, reflUv).rgb * u_bloomStrength;
      vec3 reflCol = mix(reflWorld, reflFighter.rgb, reflFighter.a) + reflBloom * 0.85;
      reflCol *= u_reflTint.rgb;

      // Atenuación tipo Fresnel por distancia a la línea de superficie
      float fresnel = (1.0 - depthFrac) * (1.0 - depthFrac * 0.35) * u_reflGeom.z;
      worldLit = mix(worldLit, reflCol, clamp(fresnel, 0.0, 0.62));
    }
  }

  // 5. Composición de los 18 personajes con Material Masks 2D + Rim Light 1–2 px + tinte de bioma
  vec3 compositeCol = worldLit;
  if (fAlpha > 0.01) {
    vec3 fRgb = fighterSample.rgb;
    float fLuma = luma(fRgb);
    float maxC = max(fRgb.r, max(fRgb.g, fRgb.b));
    float minC = min(fRgb.r, min(fRgb.g, fRgb.b));
    float sat = (maxC > 0.001) ? (maxC - minC) / maxC : 0.0;

    // Heurística limpia de Material Mask 2D:
    // - Acero/armadura/cañones: baja saturación + luminancia media-alta => metallic alto
    // - Visores/emisiones: alta saturación + alta luminancia => emissive
    // - Tela/ropa/piel: respuesta mate (roughness alto) para mantener lectura limpia
    float metallic = smoothstep(0.32, 0.08, sat) * smoothstep(0.28, 0.68, fLuma);
    float emissive = smoothstep(0.55, 0.92, sat) * smoothstep(0.58, 0.92, fLuma);

    // Normal 2D del peleador por gradiente interno
    float flL = luma(texture(u_fighterTex, v_uv - vec2(texel.x, 0.0)).rgb);
    float flR = luma(texture(u_fighterTex, v_uv + vec2(texel.x, 0.0)).rgb);
    float flD = luma(texture(u_fighterTex, v_uv - vec2(0.0, texel.y)).rgb);
    float flU = luma(texture(u_fighterTex, v_uv + vec2(0.0, texel.y)).rgb);
    vec2 fGrad = vec2(flL - flR, flD - flU) * 2.8;
    vec3 fNorm = normalize(vec3(fGrad, 0.6));

    float fNdotL = celStep3(dot(fNorm.xy, u_dirLightDir) * 0.55 + 0.55);
    vec3 fLit = fRgb * u_fighterTint * (0.86 + u_dirLightColor * (fNdotL * u_dirLightStrength * 0.85));

    // Uplight del bioma en la parte baja del personaje (ej. verde ácido en Tóxico o lava en Fundición)
    fLit += fRgb * u_uplightColor * (lowBand * u_uplightStrength * 0.65);

    // Brillo especular frío y cortante SOLO en píxeles metálicos (armas, casco del Boss Tank, katanas)
    float specBand = step(0.66, dot(fNorm.xy, strongestRimDir) * 0.5 + 0.5);
    fLit += (u_dirLightColor + dynamicLightFighter) * (metallic * specBand * 0.38);

    // Luz dinámica de combate (disparos, explosiones) + refuerzo de visores emisivos
    fLit += fRgb * dynamicLightFighter * 0.72 + fRgb * (emissive * 0.25);

    // Dynamic Combat Rim Light (1–2 px exactos en el borde de silueta hacia la luz dominante)
    vec2 rimStep = strongestRimDir * texel * 1.45;
    float alphaTowardLight = texture(u_fighterTex, v_uv + rimStep).a;
    float isRimEdge = step(0.35, fAlpha) * (1.0 - smoothstep(0.15, 0.65, alphaTowardLight));
    // Proteger contornos negros puros de 1 px manteniendo contraste nítido
    float edgeHighlight = isRimEdge * (0.55 + 0.45 * metallic);
    fLit += strongestRimColor * (edgeHighlight * 0.52);

    compositeCol = mix(worldLit, fLit, fAlpha);

    // Envolver sutilmente al luchador con humo táctico si está dentro de una granada de humo
    for (int sIdx = 0; sIdx < 4; sIdx++) {
      if (sIdx >= u_smokeCount) break;
      vec4 sm = u_smoke[sIdx];
      vec2 sDelta = vec2((v_uv.x - sm.x) * u_aspect, v_uv.y - sm.y);
      float inSmoke = clamp(1.0 - length(sDelta) / max(0.001, sm.z), 0.0, 1.0);
      compositeCol = mix(compositeCol, vec3(0.56, 0.59, 0.64), inSmoke * sm.w * 0.55 * fAlpha);
    }
  }

  // 6. Cortes de luz volumétrica 2D ocluidos por platforms[] + scatter en humo táctico + motas de polvo
  vec3 volumetricAdd = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    if (i >= u_shaftCount) break;
    vec4 g = u_shaftGeom[i];   // (originU, originV, slopeX, topHalfU)
    vec4 p = u_shaftParams[i]; // (r, g, b, intensity)
    float dy = g.y - puv.y;
    if (dy <= 0.0) continue;

    float centerU = g.x + g.z * dy;
    float halfW = g.w + u_shaftSpread[i] * dy;
    float distU = abs(puv.x - centerU);
    if (distU > halfW) continue;

    float radial = 1.0 - smoothstep(halfW * 0.28, halfW, distU);
    float verticalFade = smoothstep(0.0, 0.06, dy) * smoothstep(1.05, 0.12, dy);
    float occ = computeShaftOcclusion(puv, g.xy);

    // Interacción con humo táctico: al entrar humo en el haz aumenta la dispersión de luz
    float smokeBoost = 1.0;
    for (int sIdx = 0; sIdx < 4; sIdx++) {
      if (sIdx >= u_smokeCount) break;
      vec4 sm = u_smoke[sIdx];
      vec2 sDelta = vec2((puv.x - sm.x) * u_aspect, puv.y - sm.y);
      float sDist = length(sDelta);
      float inSmoke = clamp(1.0 - sDist / max(0.001, sm.z), 0.0, 1.0);
      smokeBoost += inSmoke * sm.w * 0.85;
    }

    // Motas de polvo pixel-art brillando suavemente solo dentro de los rayos no ocluidos
    vec2 dustCell = floor((puv + vec2(u_time * 0.008, -u_time * 0.014)) * vec2(150.0, 84.0));
    float dust = step(0.991, hash21(dustCell)) * 0.35;

    float beam = (radial * verticalFade * (0.65 + dust)) * occ * p.w * smokeBoost;
    // Atenuar ligeramente sobre la silueta del peleador para preservar lectura del combate
    beam *= mix(1.0, 0.45, fAlpha);
    volumetricAdd += p.rgb * beam;
  }
  compositeCol += volumetricAdd;

  // 7. Selective Dual-Kawase Emissive Bloom (solo fogonazos, láser, llamas, explosiones)
  if (u_bloomStrength > 0.005) {
    vec3 bloomCol = texture(u_bloomTex, v_uv).rgb;
    compositeCol += bloomCol * u_bloomStrength;
  }

  // 8. Color Grading Reactivo al Bioma + Envolvente de Impacto (HitStop / KO / Explosión / HP Crítico)
  // Aberración cromática radial breve (1–2 px) únicamente durante impactos fuertes o KO
  if (u_impact.y > 0.01) {
    vec2 fromCenter = v_uv - 0.5;
    vec2 chromaOffset = fromCenter * (u_impact.y * 0.0055);
    float rShift = texture(u_sceneTex, clamp(v_uv + chromaOffset, 0.0, 1.0)).r;
    float bShift = texture(u_sceneTex, clamp(v_uv - chromaOffset, 0.0, 1.0)).b;
    float chromaMix = clamp(u_impact.y * 0.38, 0.0, 0.35) * (1.0 - fAlpha * 0.5);
    compositeCol.r = mix(compositeCol.r, max(compositeCol.r, rShift), chromaMix);
    compositeCol.b = mix(compositeCol.b, max(compositeCol.b, bShift), chromaMix);
  }

  // Split-tone de bioma (sombras vs luces altas)
  float lum = luma(compositeCol);
  vec3 tintMix = mix(u_shadowTint, u_highlightTint, smoothstep(0.18, 0.82, lum));
  compositeCol *= tintMix;

  // Contraste y saturación (con golpe dramático estilo Katana ZERO en HitStop/KO)
  float effContrast = u_gradeParams.x + u_impact.x * 0.16;
  float effSat = u_gradeParams.y * (1.0 - u_impact.x * 0.34);
  compositeCol = (compositeCol - 0.5) * effContrast + 0.5;
  float finalLuma = luma(compositeCol);
  compositeCol = mix(vec3(finalLuma), compositeCol, effSat);

  // Pulso cálido por explosiones o fuego intenso
  if (u_impact.z > 0.01) {
    compositeCol += vec3(0.14, 0.06, 0.01) * u_impact.z * (0.4 + 0.6 * finalLuma);
  }

  // Viñeta perimetral de bioma + tensión respirando en HP crítico (< 25 %)
  vec2 vigDelta = (v_uv - 0.5) * vec2(1.18, 1.06);
  float vigDist = dot(vigDelta, vigDelta);
  float vigMask = smoothstep(0.24, 0.78, vigDist);
  compositeCol *= 1.0 - vigMask * u_gradeParams.z;

  if (u_impact.w > 0.01) {
    float pulse = 0.65 + 0.35 * sin(u_time * 6.0);
    vec3 lowHpColor = vec3(0.55, 0.06, 0.08);
    compositeCol = mix(compositeCol, compositeCol * 0.55 + lowHpColor * 0.45, vigMask * u_impact.w * 0.48 * pulse);
  }

  outColor = vec4(clamp(compositeCol, 0.0, 1.0), 1.0);
}
`;
