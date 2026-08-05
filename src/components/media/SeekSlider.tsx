"use client";

import { cn } from "@/lib/cn";
import { formatTime } from "./useAudioPreview";

/**
 * Progress and seek control: a 4px Electric Denim fill on a Smoke Gray track,
 * inside a 22px hit area. Click to scrub; arrows move 5s, PageUp/Down 10s,
 * Home and End jump to the ends.
 */
export function SeekSlider({
  currentTime,
  duration,
  progress,
  canSeek,
  onClick,
  onKeyDown,
  className,
}: {
  currentTime: number;
  duration: number;
  progress: number;
  canSeek: boolean;
  onClick: (event: React.MouseEvent<HTMLElement>) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => void;
  className?: string;
}) {
  return (
    <div
      aria-disabled={canSeek ? undefined : true}
      aria-label="Seek within preview"
      aria-valuemax={duration > 0 ? Math.round(duration) : 0}
      aria-valuemin={0}
      aria-valuenow={Math.round(currentTime)}
      aria-valuetext={
        canSeek
          ? `${formatTime(currentTime)} of ${formatTime(duration)}`
          : "Preview unavailable"
      }
      className={cn(
        "flex h-[22px] items-center",
        canSeek ? "cursor-pointer" : "cursor-not-allowed",
        className,
      )}
      onClick={canSeek ? onClick : undefined}
      onKeyDown={canSeek ? onKeyDown : undefined}
      role="slider"
      tabIndex={0}
    >
      <div className="h-[4px] w-full bg-smoke">
        <div className="h-[4px] bg-denim" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
