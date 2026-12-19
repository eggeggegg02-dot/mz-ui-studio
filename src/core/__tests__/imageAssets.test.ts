import { describe, expect, it } from 'vitest';
import {
  computeImageFitRect,
  computeNineSliceRegions,
  normalizeMzImagePath,
  resolveImageAssetUrl,
} from '../imageAssets';

describe('imageAssets — path normalization, 9-slice & image fit math', () => {
  it('normalizes full, shorthand, bare, and backslash MZ image paths', () => {
    expect(normalizeMzImagePath('img/pictures/Hero.png')).toEqual({
      folder: 'img/pictures/',
      name: 'Hero',
      canonical: 'img/pictures/Hero.png',
    });
    expect(normalizeMzImagePath('pictures/Hero')).toEqual({
      folder: 'img/pictures/',
      name: 'Hero',
      canonical: 'img/pictures/Hero.png',
    });
    expect(normalizeMzImagePath('Hero.png')).toEqual({
      folder: 'img/pictures/',
      name: 'Hero',
      canonical: 'img/pictures/Hero.png',
    });
    expect(normalizeMzImagePath('img\\system\\Window.png')).toEqual({
      folder: 'img/system/',
      name: 'Window',
      canonical: 'img/system/Window.png',
    });
  });

  it('rejects empty paths and directory traversal attempts', () => {
    expect(normalizeMzImagePath('')).toBeNull();
    expect(normalizeMzImagePath('   ')).toBeNull();
    expect(normalizeMzImagePath('../secrets.png')).toBeNull();
    expect(normalizeMzImagePath('img/pictures/../../evil.png')).toBeNull();
  });

  it('resolves asset URLs case-insensitively and falls back to windowSkinDataUrl', () => {
    const assets = { 'img/pictures/Portrait_A.png': 'blob:portrait-a' };
    expect(resolveImageAssetUrl('pictures/portrait_a', assets)).toBe('blob:portrait-a');
    expect(resolveImageAssetUrl('img/system/Window.png', assets, 'data:image/png;base64,WIN')).toBe(
      'data:image/png;base64,WIN'
    );
    expect(resolveImageAssetUrl('img/pictures/missing.png', assets)).toBeNull();
  });

  it('computes 9 crisp cells for standard 9-slice frames and clamps safely on tiny boxes', () => {
    const regions = computeNineSliceRegions(64, 64, 10, 20, 200, 100, 16);
    expect(regions).toHaveLength(9);
    // Top-left corner stays 16x16 at (10, 20)
    expect(regions[0]).toEqual({ sx: 0, sy: 0, sw: 16, sh: 16, dx: 10, dy: 20, dw: 16, dh: 16 });
    // Center stretches from 32x32 to 168x68
    expect(regions[4]).toEqual({ sx: 16, sy: 16, sw: 32, sh: 32, dx: 26, dy: 36, dw: 168, dh: 68 });
    // Bottom-right corner stays 16x16 at (194, 104)
    expect(regions[8]).toEqual({ sx: 48, sy: 48, sw: 16, sh: 16, dx: 194, dy: 104, dw: 16, dh: 16 });

    // Oversized slice (e.g. 60px on a 40x24 button) must clamp cleanly without negative widths
    const clamped = computeNineSliceRegions(64, 64, 0, 0, 40, 24, 60);
    expect(clamped.length).toBeGreaterThan(0);
    for (const r of clamped) {
      expect(r.sw).toBeGreaterThan(0);
      expect(r.sh).toBeGreaterThan(0);
      expect(r.dw).toBeGreaterThan(0);
      expect(r.dh).toBeGreaterThan(0);
    }
  });

  it('computes contain, cover, and fill blit rectangles accurately', () => {
    // 200x100 landscape image inside 100x100 square box
    expect(computeImageFitRect(200, 100, 10, 20, 100, 100, 'contain')).toEqual({
      sx: 0,
      sy: 0,
      sw: 200,
      sh: 100,
      dx: 10,
      dy: 45,
      dw: 100,
      dh: 50,
    });
    expect(computeImageFitRect(200, 100, 10, 20, 100, 100, 'cover')).toEqual({
      sx: 50,
      sy: 0,
      sw: 100,
      sh: 100,
      dx: 10,
      dy: 20,
      dw: 100,
      dh: 100,
    });
    expect(computeImageFitRect(200, 100, 10, 20, 100, 100, 'fill')).toEqual({
      sx: 0,
      sy: 0,
      sw: 200,
      sh: 100,
      dx: 10,
      dy: 20,
      dw: 100,
      dh: 100,
    });
  });
});
