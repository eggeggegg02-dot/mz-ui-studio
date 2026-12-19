import type { ImageFitMode } from '../types/schema';

export interface ParsedMzImagePath {
  /** RPG Maker MZ ImageManager folder with trailing slash, e.g. 'img/pictures/' */
  folder: string;
  /** Filename without extension, e.g. 'Hero_Portrait' */
  name: string;
  /** Canonical relative path with .png extension, e.g. 'img/pictures/Hero_Portrait.png' */
  canonical: string;
}

export interface BlitRegion {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

/**
 * Normalizes user-entered or scanned RPG Maker MZ image paths.
 * Examples:
 * - 'img/pictures/hero.png' -> { folder: 'img/pictures/', name: 'hero', canonical: 'img/pictures/hero.png' }
 * - 'pictures/hero'         -> { folder: 'img/pictures/', name: 'hero', canonical: 'img/pictures/hero.png' }
 * - 'system/Window.png'     -> { folder: 'img/system/', name: 'Window', canonical: 'img/system/Window.png' }
 * - 'hero.png'              -> { folder: 'img/pictures/', name: 'hero', canonical: 'img/pictures/hero.png' }
 */
export function normalizeMzImagePath(rawPath: string | undefined | null): ParsedMzImagePath | null {
  if (!rawPath || typeof rawPath !== 'string') return null;
  const cleaned = rawPath.trim().replace(/\\/g, '/').replace(/^\/+/, '');
  if (!cleaned || cleaned.includes('..')) return null;

  const withoutExt = cleaned.replace(/\.(png|webp|jpg|jpeg)$/i, '');
  if (!withoutExt) return null;

  const segments = withoutExt.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  let folder: string;
  let name: string;

  if (segments.length === 1) {
    folder = 'img/pictures/';
    name = segments[0];
  } else if (segments[0].toLowerCase() === 'img') {
    if (segments.length < 3) {
      folder = 'img/pictures/';
      name = segments[segments.length - 1];
    } else {
      name = segments[segments.length - 1];
      folder = `${segments.slice(0, -1).join('/')}/`;
    }
  } else {
    name = segments[segments.length - 1];
    folder = `img/${segments.slice(0, -1).join('/')}/`;
  }

  return {
    folder,
    name,
    canonical: `${folder}${name}.png`,
  };
}

/**
 * Looks up a browser-previewable URL (data: or blob:) for a given MZ image path.
 */
export function resolveImageAssetUrl(
  rawPath: string | undefined | null,
  imageAssets: Record<string, string> | undefined,
  windowSkinDataUrl?: string | null
): string | null {
  if (!rawPath) return null;
  const parsed = normalizeMzImagePath(rawPath);
  if (!parsed) return null;

  if (imageAssets) {
    if (imageAssets[parsed.canonical]) return imageAssets[parsed.canonical];
    const targetLower = parsed.canonical.toLowerCase();
    for (const [k, url] of Object.entries(imageAssets)) {
      if (k.toLowerCase() === targetLower) return url;
    }
  }

  if (windowSkinDataUrl && parsed.canonical.toLowerCase() === 'img/system/window.png') {
    return windowSkinDataUrl;
  }
  return null;
}

/**
 * Computes up to 9 non-empty blit regions for crisp 9-slice border & fill scaling.
 * Corners keep 1:1 source pixels; edges stretch along 1 axis; center stretches along both axes.
 */
export function computeNineSliceRegions(
  srcW: number,
  srcH: number,
  dstX: number,
  dstY: number,
  dstW: number,
  dstH: number,
  sliceInput: number
): BlitRegion[] {
  if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) return [];

  const maxSlice = Math.floor(Math.min(srcW / 2, srcH / 2, dstW / 2, dstH / 2));
  const s = Math.max(0, Math.min(Math.round(sliceInput || 0), maxSlice));

  const srcMidW = srcW - s * 2;
  const srcMidH = srcH - s * 2;
  const dstMidW = dstW - s * 2;
  const dstMidH = dstH - s * 2;

  const xs = [
    { s: 0, sw: s, d: dstX, dw: s },
    { s, sw: srcMidW, d: dstX + s, dw: dstMidW },
    { s: srcW - s, sw: s, d: dstX + dstW - s, dw: s },
  ];
  const ys = [
    { s: 0, sh: s, d: dstY, dh: s },
    { s, sh: srcMidH, d: dstY + s, dh: dstMidH },
    { s: srcH - s, sh: s, d: dstY + dstH - s, dh: s },
  ];

  const regions: BlitRegion[] = [];
  for (const ry of ys) {
    if (ry.sh <= 0 || ry.dh <= 0) continue;
    for (const rx of xs) {
      if (rx.sw <= 0 || rx.dw <= 0) continue;
      regions.push({
        sx: rx.s,
        sy: ry.s,
        sw: rx.sw,
        sh: ry.sh,
        dx: rx.d,
        dy: ry.d,
        dw: rx.dw,
        dh: ry.dh,
      });
    }
  }
  return regions;
}

/**
 * Computes source crop and destination rect for drawing an image node with contain/cover/fill fit.
 */
export function computeImageFitRect(
  srcW: number,
  srcH: number,
  dstX: number,
  dstY: number,
  dstW: number,
  dstH: number,
  fit: ImageFitMode = 'contain'
): BlitRegion | null {
  if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) return null;

  if (fit === 'fill') {
    return { sx: 0, sy: 0, sw: srcW, sh: srcH, dx: dstX, dy: dstY, dw: dstW, dh: dstH };
  }

  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;

  if (fit === 'cover') {
    if (srcRatio > dstRatio) {
      const cropW = Math.round(srcH * dstRatio);
      const sx = Math.round((srcW - cropW) / 2);
      return { sx, sy: 0, sw: cropW, sh: srcH, dx: dstX, dy: dstY, dw: dstW, dh: dstH };
    }
    const cropH = Math.round(srcW / dstRatio);
    const sy = Math.round((srcH - cropH) / 2);
    return { sx: 0, sy, sw: srcW, sh: cropH, dx: dstX, dy: dstY, dw: dstW, dh: dstH };
  }

  // contain (default): preserve aspect ratio without cropping
  let dw = dstW;
  let dh = dstH;
  if (srcRatio > dstRatio) {
    dh = Math.max(1, Math.round(dstW / srcRatio));
  } else {
    dw = Math.max(1, Math.round(dstH * srcRatio));
  }
  const dx = dstX + Math.round((dstW - dw) / 2);
  const dy = dstY + Math.round((dstH - dh) / 2);
  return { sx: 0, sy: 0, sw: srcW, sh: srcH, dx, dy, dw, dh };
}
