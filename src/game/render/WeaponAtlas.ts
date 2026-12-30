// =============================================================
// WeaponAtlas.ts — Singleton de Atlas de Texturas de Armas (1 px bleed)
// Consolida los 51 PNGs de public/assets/weapons/ en 1 sola imagen
// y mantiene fallback limpio para SVGs (Flashbang.svg, Smoke.svg).
// =============================================================

import weaponsAtlasRaw from '../../data/weaponsAtlas.json';
import { WeaponDatabase, WeaponType } from '../WeaponData';

export interface WeaponAtlasFrame {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WeaponsAtlasMeta {
  atlasPath: string;
  width: number;
  height: number;
  bleed: number;
  frames: Record<string, WeaponAtlasFrame>;
}

export const WEAPONS_ATLAS_META: WeaponsAtlasMeta =
  weaponsAtlasRaw as unknown as WeaponsAtlasMeta;

let atlasImage: HTMLImageElement | null = null;
let atlasLoadFailed = false;
const lazyFallbackCache = new Map<string, HTMLImageElement>();

function isImageReady(img: HTMLImageElement | null | undefined): img is HTMLImageElement {
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

/**
 * Normaliza un WeaponType o una ruta/nombre de icono (`/assets/weapons/Katana.png`)
 * al nombre de archivo usado como clave en `weaponsAtlas.json` (ej. `"Katana.png"`).
 */
export function resolveWeaponAtlasKey(
  weaponTypeOrIconUrl: WeaponType | string | null | undefined
): string | null {
  if (!weaponTypeOrIconUrl) return null;

  let raw = String(weaponTypeOrIconUrl);

  // Si corresponde a una entrada del WeaponDatabase, usar su iconUrl oficial
  if (Object.prototype.hasOwnProperty.call(WeaponDatabase, raw)) {
    const entry = WeaponDatabase[raw as WeaponType];
    if (entry?.iconUrl) {
      raw = entry.iconUrl;
    }
  }

  // Limpiar query/hash si existiera y quedarse con el nombre de archivo base
  const cleanPath = raw.split(/[?#]/)[0];
  const lastSlash = cleanPath.lastIndexOf('/');
  const fileName = lastSlash >= 0 ? cleanPath.slice(lastSlash + 1) : cleanPath;

  if (!fileName) return null;
  if (Object.prototype.hasOwnProperty.call(WEAPONS_ATLAS_META.frames, fileName)) {
    return fileName;
  }
  return null;
}

/**
 * Retorna el rectángulo interior (sin bleed) dentro de weapons_atlas.png, o null si no está empacado (ej. SVG).
 */
export function getWeaponAtlasFrame(
  weaponTypeOrIconUrl: WeaponType | string | null | undefined
): WeaponAtlasFrame | null {
  const key = resolveWeaponAtlasKey(weaponTypeOrIconUrl);
  if (!key) return null;
  return WEAPONS_ATLAS_META.frames[key] ?? null;
}

/**
 * Indica si el arma o icono está empacado en el atlas PNG (true para los 51 PNGs, false para SVGs).
 */
export function hasWeaponAtlasFrame(
  weaponTypeOrIconUrl: WeaponType | string | null | undefined
): boolean {
  return getWeaponAtlasFrame(weaponTypeOrIconUrl) !== null;
}

/**
 * Inicia la carga singleton de `/assets/atlases/weapons_atlas.png`.
 */
export function preloadWeaponsAtlas(): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (!atlasImage) {
    const img = new Image();
    img.decoding = 'async';
    img.onerror = () => {
      atlasLoadFailed = true;
    };
    img.src = WEAPONS_ATLAS_META.atlasPath;
    atlasImage = img;
  }
  return atlasImage;
}

export function isWeaponsAtlasReady(): boolean {
  return isImageReady(atlasImage);
}

export function hasWeaponsAtlasFailed(): boolean {
  return atlasLoadFailed;
}

function resolveFallbackIconUrl(
  weaponTypeOrIconUrl: WeaponType | string | null | undefined
): string | null {
  if (!weaponTypeOrIconUrl) return null;
  const raw = String(weaponTypeOrIconUrl);
  if (Object.prototype.hasOwnProperty.call(WeaponDatabase, raw)) {
    return WeaponDatabase[raw as WeaponType]?.iconUrl ?? null;
  }
  if (raw.startsWith('/') || raw.startsWith('http')) {
    return raw;
  }
  return `/assets/weapons/${raw}`;
}

function getLazyFallbackImage(
  weaponTypeOrIconUrl: WeaponType | string | null | undefined
): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  const url = resolveFallbackIconUrl(weaponTypeOrIconUrl);
  if (!url) return null;
  let cached = lazyFallbackCache.get(url);
  if (!cached) {
    cached = new Image();
    cached.decoding = 'async';
    cached.src = url;
    lazyFallbackCache.set(url, cached);
  }
  return cached;
}

/**
 * Determina si un arma o granada ya está lista para dibujarse (desde el atlas o desde su imagen fallback).
 */
export function isWeaponSpriteDrawable(
  weaponTypeOrIconUrl: WeaponType | string | null | undefined,
  fallbackImg?: HTMLImageElement | null
): boolean {
  const frame = getWeaponAtlasFrame(weaponTypeOrIconUrl);
  if (frame) {
    if (!atlasImage && !atlasLoadFailed) {
      preloadWeaponsAtlas();
    }
    if (isImageReady(atlasImage)) {
      return true;
    }
    if (isImageReady(fallbackImg)) {
      return true;
    }
    if (atlasLoadFailed) {
      return isImageReady(getLazyFallbackImage(weaponTypeOrIconUrl));
    }
    return false;
  }
  return isImageReady(fallbackImg);
}

/**
 * Dibuja un sprite de arma o granada usando el atlas único (`weapons_atlas.png`) si está listo y contiene el frame.
 * Para SVGs no empacados (`Flashbang.svg`, `Smoke.svg`) o mientras carga el atlas, recurre limpiamente a `fallbackImg`.
 */
export function drawWeaponSprite(
  ctx: CanvasRenderingContext2D,
  weaponTypeOrIconUrl: WeaponType | string | null | undefined,
  fallbackImg: HTMLImageElement | null | undefined,
  dx: number,
  dy: number,
  dw: number,
  dh: number
): boolean {
  const frame = getWeaponAtlasFrame(weaponTypeOrIconUrl);
  if (frame) {
    if (!atlasImage && !atlasLoadFailed) {
      preloadWeaponsAtlas();
    }
    if (isImageReady(atlasImage)) {
      ctx.drawImage(atlasImage, frame.x, frame.y, frame.w, frame.h, dx, dy, dw, dh);
      return true;
    }
  }

  if (isImageReady(fallbackImg)) {
    ctx.drawImage(fallbackImg, dx, dy, dw, dh);
    return true;
  }

  if (frame && atlasLoadFailed) {
    const lazyImg = getLazyFallbackImage(weaponTypeOrIconUrl);
    if (isImageReady(lazyImg)) {
      ctx.drawImage(lazyImg, dx, dy, dw, dh);
      return true;
    }
  }

  return false;
}
