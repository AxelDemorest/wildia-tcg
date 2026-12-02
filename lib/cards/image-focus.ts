export const DEFAULT_IMAGE_FOCUS = 50;

export type ImageFocus = { x: number; y: number };

export function clampFocus(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_IMAGE_FOCUS;
  return Math.round(Math.min(100, Math.max(0, value)) * 100) / 100;
}

/** CSS `object-position` that keeps the chosen point of the photo in view. */
export function objectPositionFromFocus(x: number, y: number): string {
  return `${clampFocus(x)}% ${clampFocus(y)}%`;
}
