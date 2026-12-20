import { EntranceAnimationType } from '../types/schema';

export interface EntranceFrame {
  opacityMultiplier: number;
  offsetX: number;
  offsetY: number;
  scale: number;
}

export const DEFAULT_ENTRANCE_DURATION_MS = 220;
export const MIN_ENTRANCE_DURATION_MS = 50;
export const MAX_ENTRANCE_DURATION_MS = 1500;

export function clampEntranceDuration(durationMs?: number): number {
  if (durationMs === undefined || !Number.isFinite(durationMs)) {
    return DEFAULT_ENTRANCE_DURATION_MS;
  }
  return Math.max(MIN_ENTRANCE_DURATION_MS, Math.min(MAX_ENTRANCE_DURATION_MS, Math.round(durationMs)));
}

export function computeAnimationProgress(elapsedMs: number, durationMs?: number): number {
  const dur = clampEntranceDuration(durationMs);
  if (elapsedMs <= 0) return 0;
  if (elapsedMs >= dur) return 1;
  return elapsedMs / dur;
}

/**
 * Evaluate cubic ease-out entrance frame for a UI node.
 * Returns identity transform when type === 'none' or progress >= 1.
 */
export function evaluateEntranceFrame(
  type: EntranceAnimationType | undefined,
  progress: number,
  slideDistance = 24
): EntranceFrame {
  const t = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 1));
  if (!type || type === 'none' || t >= 1) {
    return { opacityMultiplier: 1, offsetX: 0, offsetY: 0, scale: 1 };
  }

  const inv = 1 - t;
  const eased = 1 - inv * inv * inv; // cubic ease-out
  const rem = 1 - eased;

  switch (type) {
    case 'fade':
      return { opacityMultiplier: eased, offsetX: 0, offsetY: 0, scale: 1 };
    case 'slide-up':
      return { opacityMultiplier: eased, offsetX: 0, offsetY: Math.round(slideDistance * rem), scale: 1 };
    case 'slide-down':
      return { opacityMultiplier: eased, offsetX: 0, offsetY: -Math.round(slideDistance * rem), scale: 1 };
    case 'slide-left':
      return { opacityMultiplier: eased, offsetX: Math.round(slideDistance * rem), offsetY: 0, scale: 1 };
    case 'slide-right':
      return { opacityMultiplier: eased, offsetX: -Math.round(slideDistance * rem), offsetY: 0, scale: 1 };
    case 'pop':
      return {
        opacityMultiplier: eased,
        offsetX: 0,
        offsetY: 0,
        scale: Number((0.85 + 0.15 * eased).toFixed(4)),
      };
    default:
      return { opacityMultiplier: 1, offsetX: 0, offsetY: 0, scale: 1 };
  }
}
