import type { PlayerStatus } from "./audio-engine";

/**
 * Accessible names and status copy for the preview player.
 *
 * Kept as pure functions so the exact wording a screen reader announces is
 * asserted in tests rather than inferred from JSX.
 */

/** `m:ss`, or `--:--` when the time is not yet known. */
export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  const remainder = whole % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

/**
 * Accessible name for a track's play control. Always contains the track title
 * so the control is distinguishable in a list of controls.
 *
 * A track with no source gets "not yet available" wording — and callers must
 * also disable (or omit) the control, so the name never describes an action
 * that cannot happen.
 */
export function previewButtonLabel(
  title: string,
  { playable, playing }: { playable: boolean; playing: boolean },
): string {
  if (!playable) return `Preview of ${title} is not yet available`;
  return `${playing ? "Pause" : "Play"} preview of ${title}`;
}

/**
 * The single live-region message, or `""` when there is nothing to announce.
 *
 * Elapsed time is deliberately never announced — a per-second live region would
 * make the page unusable with a screen reader. Error copy is generic on
 * purpose: it never contains a URL, a media error code, or a browser message.
 */
export function previewStatusMessage(status: PlayerStatus, hasSource: boolean): string {
  if (!hasSource) return "Preview not yet available for this track";

  switch (status) {
    case "loading":
      return "Loading preview…";
    case "error":
      return "This preview could not be loaded. Select play to try again.";
    case "ended":
      return "Preview ended";
    default:
      return "";
  }
}

/** Accessible description of the seek control's current position. */
export function seekValueText(currentTime: number, duration: number, canSeek: boolean): string {
  if (!canSeek) return "Preview unavailable";
  return `${formatTime(currentTime)} of ${formatTime(duration)}`;
}
