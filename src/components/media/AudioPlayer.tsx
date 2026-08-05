"use client";

import { cn } from "@/lib/cn";
import type { Track } from "@/data/types";
import { SeekSlider } from "./SeekSlider";
import { formatTime, useAudioPreview } from "./useAudioPreview";

/**
 * Card presentation of the preview player: transport, now-playing line, seek
 * bar, and the track rows beneath. Playback comes entirely from
 * `useAudioPreview`, so one card owns one audio element.
 */
export function AudioPlayer({
  tracks,
  albumTitle,
  className,
}: {
  tracks: Track[];
  albumTitle: string;
  className?: string;
}) {
  const player = useAudioPreview(tracks);
  const { current, previewUrl, isPlaying } = player;

  if (!current) return null;

  return (
    <div className={cn("border border-denim bg-stage-blue p-[28px]", className)}>
      <div className="flex items-center gap-[20px]">
        <button
          aria-label={
            previewUrl
              ? `${isPlaying ? "Pause" : "Play"} preview of ${current.title}`
              : `Preview of ${current.title} is not yet available`
          }
          className={cn(
            "flex h-[64px] w-[64px] flex-none items-center justify-center rounded-[3px] border-0 text-[18px] transition-colors duration-200",
            previewUrl
              ? "cursor-pointer bg-signal-teal text-amp-black hover:bg-signal-teal-hover"
              : "cursor-not-allowed bg-disabled-bg text-disabled-fg",
          )}
          disabled={!previewUrl}
          onClick={player.toggle}
          type="button"
        >
          <span aria-hidden="true">{isPlaying ? "❚❚" : "▶"}</span>
        </button>

        <div className="min-w-0 flex-1">
          <p className="m-0 font-display text-[26px] leading-[1.05] md:text-[32px]">
            {current.title}
          </p>
          <p className="mt-[5px] font-meta text-[17px] tracking-[0.1em] text-smoke uppercase">
            {albumTitle} · Preview ·{" "}
            <span className="text-cream-dim">
              {previewUrl ? formatTime(player.currentTime) : "--:--"} /{" "}
              {previewUrl && player.duration > 0
                ? formatTime(player.duration)
                : "--:--"}
            </span>
          </p>
        </div>
      </div>

      <SeekSlider
        canSeek={player.canSeek}
        className="mt-[22px]"
        currentTime={player.currentTime}
        duration={player.duration}
        onClick={player.onSeekClick}
        onKeyDown={player.onSeekKeyDown}
        progress={player.progress}
      />

      {player.statusMessage ? (
        <p
          aria-live="polite"
          className="mt-[10px] font-meta text-[16px] tracking-[0.1em] text-signal-teal uppercase"
          role="status"
        >
          {player.statusMessage}
        </p>
      ) : null}

      <ul className="mt-[18px] list-none border-t border-signal-teal/35 p-0 pt-[16px]">
        {tracks.map((track) => {
          const isCurrent = track.id === player.currentId;
          const playable = Boolean(track.previewUrl);
          const rowPlaying = isCurrent && isPlaying;

          return (
            <li
              className="flex items-center gap-[16px] border-b border-cream/12 py-[12px]"
              key={track.id}
            >
              <span className="w-[26px] shrink-0 font-meta text-[22px] text-signal-teal">
                {track.number}
              </span>
              <button
                aria-label={
                  playable
                    ? `${rowPlaying ? "Pause" : "Play"} preview of ${track.title}`
                    : `Preview of ${track.title} is not yet available`
                }
                className={cn(
                  "flex h-[38px] w-[38px] flex-none items-center justify-center border text-[12px] transition-colors duration-200",
                  playable
                    ? "cursor-pointer border-smoke bg-transparent text-cream hover:border-signal-teal hover:bg-signal-teal/16"
                    : "cursor-not-allowed border-outline-dark bg-transparent text-disabled-fg",
                )}
                disabled={!playable}
                onClick={() => player.selectTrack(track)}
                type="button"
              >
                <span aria-hidden="true">{rowPlaying ? "❚❚" : "▶"}</span>
              </button>
              {/* Below 760px the title takes its own line so the metadata
                  never squeezes it to nothing on a narrow phone. */}
              <div className="flex min-w-0 flex-1 flex-col gap-[2px] md:flex-row md:items-center md:gap-[16px]">
                <span
                  className={cn(
                    "min-w-0 flex-1 text-[17px]",
                    isCurrent && playable ? "text-cream" : "text-cream/90",
                  )}
                >
                  {track.title}
                </span>
                <span className="flex shrink-0 items-center gap-[12px]">
                  {playable ? null : (
                    <span className="font-meta text-[16px] tracking-[0.08em] text-smoke uppercase">
                      No preview
                    </span>
                  )}
                  <span className="font-meta text-[18px] text-smoke">
                    {track.duration}
                  </span>
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
