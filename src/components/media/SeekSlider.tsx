"use client";

import { useRef } from "react";
import { cn } from "@/lib/cn";
import { seekValueText } from "./preview-labels";

/**
 * Progress and seek control: a 4px Electric Denim fill on a Smoke Gray track,
 * matching the approved album design.
 *
 * The visual bar is custom, but the control itself is a real ARIA slider:
 * it is focusable, exposes min/max/now plus a spoken `aria-valuetext`, and
 * supports arrows (5s), PageUp/PageDown (10s) and Home/End from the keyboard.
 * Pointer events cover mouse, pen and touch alike — press to scrub, drag to
 * continue scrubbing — while `touch-action: pan-y` keeps vertical page
 * scrolling working when a finger starts on the bar.
 *
 * When there is nothing to seek (no source, or duration not yet known) the
 * control stays focusable and announces "Preview unavailable" rather than
 * disappearing, so focus order does not shift while a clip loads.
 */
export function SeekSlider({
  currentTime,
  duration,
  progress,
  canSeek,
  onSeek,
  onKeyDown,
  className,
}: {
  currentTime: number;
  duration: number;
  progress: number;
  canSeek: boolean;
  onSeek: (event: React.PointerEvent<HTMLElement>) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => void;
  className?: string;
}) {
  const draggingRef = useRef(false);

  return (
    <div
      aria-disabled={canSeek ? undefined : true}
      aria-label="Seek within preview"
      aria-valuemax={duration > 0 ? Math.round(duration) : 0}
      aria-valuemin={0}
      aria-valuenow={Math.round(currentTime)}
      aria-valuetext={seekValueText(currentTime, duration, canSeek)}
      className={cn(
        // Roomier hit area on touch-sized viewports; the approved 22px height
        // is kept from the medium breakpoint up.
        "flex h-[40px] touch-pan-y items-center md:h-[22px]",
        canSeek ? "cursor-pointer" : "cursor-not-allowed",
        className,
      )}
      onKeyDown={canSeek ? onKeyDown : undefined}
      onPointerDown={
        canSeek
          ? (event) => {
              draggingRef.current = true;
              // Capture so a drag that leaves the bar keeps scrubbing and
              // still releases cleanly.
              event.currentTarget.setPointerCapture?.(event.pointerId);
              onSeek(event);
            }
          : undefined
      }
      onPointerMove={
        canSeek
          ? (event) => {
              if (!draggingRef.current) return;
              onSeek(event);
            }
          : undefined
      }
      onPointerUp={
        canSeek
          ? (event) => {
              draggingRef.current = false;
              event.currentTarget.releasePointerCapture?.(event.pointerId);
            }
          : undefined
      }
      onPointerCancel={canSeek ? () => (draggingRef.current = false) : undefined}
      role="slider"
      tabIndex={0}
    >
      <div className="h-[4px] w-full bg-smoke">
        <div className="h-[4px] bg-denim" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
