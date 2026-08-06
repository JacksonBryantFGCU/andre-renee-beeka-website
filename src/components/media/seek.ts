/**
 * Pure seek arithmetic, kept out of the React layer so every clamp and
 * keyboard step is unit-testable without a DOM.
 */

/** Arrow keys move 5 seconds. */
export const SEEK_STEP = 5;
/** PageUp/PageDown move 10 seconds. */
export const SEEK_STEP_LARGE = 10;

/**
 * Constrains a requested time to `[0, duration]`.
 *
 * Returns `null` when there is no meaningful position to seek to — an unknown,
 * zero, infinite (live/streamed) or `NaN` duration, or a non-finite request.
 * Callers treat `null` as "ignore this seek" rather than seeking to zero.
 */
export function clampSeekTime(seconds: number, duration: number): number | null {
  if (!Number.isFinite(duration) || duration <= 0) return null;
  if (!Number.isFinite(seconds)) return null;
  return Math.min(Math.max(seconds, 0), duration);
}

/** Converts a 0–1 position along the seek bar to a time, clamped both ways. */
export function ratioToSeekTime(ratio: number, duration: number): number | null {
  if (!Number.isFinite(ratio)) return null;
  return clampSeekTime(ratio * duration, duration);
}

/**
 * The target time for a seek key, or `null` when the key is not a seek key and
 * should keep its default behavior (Tab, Enter, and everything else).
 */
export function keyboardSeekTarget(key: string, currentTime: number, duration: number): number | null {
  switch (key) {
    case "ArrowRight":
    case "ArrowUp":
      return clampSeekTime(currentTime + SEEK_STEP, duration);
    case "ArrowLeft":
    case "ArrowDown":
      return clampSeekTime(currentTime - SEEK_STEP, duration);
    case "PageUp":
      return clampSeekTime(currentTime + SEEK_STEP_LARGE, duration);
    case "PageDown":
      return clampSeekTime(currentTime - SEEK_STEP_LARGE, duration);
    case "Home":
      return clampSeekTime(0, duration);
    case "End":
      return clampSeekTime(duration, duration);
    default:
      return null;
  }
}

/** Progress as a 0–100 percentage, safe before the duration is known. */
export function progressPercent(currentTime: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  if (!Number.isFinite(currentTime) || currentTime <= 0) return 0;
  return Math.min(100, (currentTime / duration) * 100);
}
