import { describe, expect, it } from 'vitest';
import {
  clampEntranceDuration,
  computeAnimationProgress,
  DEFAULT_ENTRANCE_DURATION_MS,
  evaluateEntranceFrame,
} from '../uiAnimations';

describe('uiAnimations', () => {
  it('returns identity transform for none or completed progress', () => {
    expect(evaluateEntranceFrame('none', 0)).toEqual({
      opacityMultiplier: 1,
      offsetX: 0,
      offsetY: 0,
      scale: 1,
    });
    expect(evaluateEntranceFrame('slide-up', 1)).toEqual({
      opacityMultiplier: 1,
      offsetX: 0,
      offsetY: 0,
      scale: 1,
    });
    expect(evaluateEntranceFrame('pop', 1.5)).toEqual({
      opacityMultiplier: 1,
      offsetX: 0,
      offsetY: 0,
      scale: 1,
    });
  });

  it('evaluates fade, directional slides, and pop smoothly with cubic ease-out', () => {
    const startUp = evaluateEntranceFrame('slide-up', 0, 24);
    expect(startUp).toEqual({ opacityMultiplier: 0, offsetX: 0, offsetY: 24, scale: 1 });

    const midUp = evaluateEntranceFrame('slide-up', 0.5, 24);
    // cubic ease-out at t=0.5 => 1 - 0.125 = 0.875, remaining = 0.125 * 24 = 3
    expect(midUp.opacityMultiplier).toBeCloseTo(0.875, 4);
    expect(midUp.offsetY).toBe(3);

    expect(evaluateEntranceFrame('slide-down', 0, 24).offsetY).toBe(-24);
    expect(evaluateEntranceFrame('slide-left', 0, 24).offsetX).toBe(24);
    expect(evaluateEntranceFrame('slide-right', 0, 24).offsetX).toBe(-24);

    const startPop = evaluateEntranceFrame('pop', 0);
    expect(startPop.opacityMultiplier).toBe(0);
    expect(startPop.scale).toBeCloseTo(0.85, 4);

    const fadeMid = evaluateEntranceFrame('fade', 0.5);
    expect(fadeMid.opacityMultiplier).toBeCloseTo(0.875, 4);
    expect(fadeMid.offsetX).toBe(0);
    expect(fadeMid.offsetY).toBe(0);
  });

  it('clamps duration bounds and animation progress safely', () => {
    expect(clampEntranceDuration(undefined)).toBe(DEFAULT_ENTRANCE_DURATION_MS);
    expect(clampEntranceDuration(10)).toBe(50);
    expect(clampEntranceDuration(9999)).toBe(1500);
    expect(computeAnimationProgress(-50, 200)).toBe(0);
    expect(computeAnimationProgress(100, 200)).toBeCloseTo(0.5, 4);
    expect(computeAnimationProgress(500, 200)).toBe(1);
  });
});
