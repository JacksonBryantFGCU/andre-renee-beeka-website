"use client";

import { cn } from "@/lib/cn";
import { SeekSlider } from "@/components/media/SeekSlider";
import { formatTime, previewButtonLabel } from "@/components/media/preview-labels";
import { useAudioPreview } from "@/components/media/useAudioPreview";
import type { Track } from "@/data/types";
import { FadeIn } from "@/motion/FadeIn";

/**
 * Album track listing on Amplifier Black.
 *
 * Uses the same `useAudioPreview` binding as the card player, so the whole site
 * shares one audio element and two previews can never overlap. Tracks with no
 * usable preview source keep their alignment, say so in words, and render no
 * play control at all rather than an inert button.
 *
 * The seek bar appears under the active row only while a preview is loaded —
 * the v3 album page has no transport of its own.
 */
export function TrackList({
  tracks,
  albumSlug,
  featuredTrackId,
  className,
}: {
  tracks: Track[];
  /** Passed through for preview analytics only; playback ignores it. */
  albumSlug?: string;
  featuredTrackId?: string;
  className?: string;
}) {
  const player = useAudioPreview(tracks, { albumSlug, initialTrackId: featuredTrackId });
  const anyPlayable = tracks.some((track) => track.previewUrl);

  return (
    <div className={className}>
      <ol className="m-0 list-none p-0">
        {tracks.map((track) => {
          const playable = Boolean(track.previewUrl);
          const isCurrent = track.id === player.currentId;
          const rowPlaying = isCurrent && player.isPlaying;
          const showSeek = isCurrent && playable && player.duration > 0;

          return (
            <li
              className={cn(
                // The active row is tinted rather than outlined or indented,
                // so the indicator costs no layout and cannot shift the list
                // while a preview is being chosen. It is never the only cue:
                // the play control's accessible name already says which track
                // is playing.
                "border-b border-cream/14 px-[6px] py-[13px] transition-colors duration-200",
                rowPlaying ? "bg-signal-teal/[0.07]" : "bg-transparent",
              )}
              key={track.id}
            >
              <div className="flex items-center gap-[16px]">
                <span className="w-[30px] shrink-0 font-meta text-[24px] text-signal-teal">
                  {track.number}
                </span>

                {playable ? (
                  <button
                    aria-label={
                      isCurrent && player.hasError
                        ? `Retry preview of ${track.title}`
                        : previewButtonLabel(track.title, { playable, playing: rowPlaying })
                    }
                    className="flex h-[38px] w-[38px] flex-none cursor-pointer items-center justify-center border border-smoke bg-transparent text-[12px] text-cream transition-colors duration-200 hover:border-signal-teal hover:bg-signal-teal/16"
                    onClick={() =>
                      isCurrent && player.hasError ? player.retry() : player.selectTrack(track)
                    }
                    type="button"
                  >
                    <span aria-hidden="true">{rowPlaying ? "❚❚" : "▶"}</span>
                  </button>
                ) : (
                  // Keeps every title on the same left edge as playable rows.
                  <span aria-hidden="true" className="h-[38px] w-[38px] flex-none" />
                )}

                <div className="flex min-w-0 flex-1 flex-col gap-[2px] md:flex-row md:items-center md:gap-[16px]">
                  <span
                    className={cn(
                      "min-w-0 flex-1 text-[18px] transition-colors duration-200",
                      rowPlaying ? "text-cream" : "text-cream/90",
                    )}
                  >
                    {track.title}
                  </span>
                  <span className="flex shrink-0 items-center gap-[12px]">
                    {playable ? null : (
                      <span className="font-meta text-[16px] tracking-[0.08em] text-smoke uppercase">
                        Preview unavailable
                      </span>
                    )}
                    <span className="font-meta text-[19px] text-smoke">
                      {track.duration}
                    </span>
                  </span>
                </div>
              </div>

              {showSeek ? (
                <div className="mt-[6px] flex items-center gap-[14px] pl-[46px]">
                  <SeekSlider
                    canSeek={player.canSeek}
                    className="flex-1"
                    currentTime={player.currentTime}
                    duration={player.duration}
                    onKeyDown={player.onSeekKeyDown}
                    onSeek={player.onSeekPointer}
                    progress={player.progress}
                  />
                  <span className="shrink-0 font-meta text-[17px] text-cream-dim">
                    {formatTime(player.currentTime)} /{" "}
                    {formatTime(player.duration)}
                  </span>
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>

      {anyPlayable && player.statusMessage ? (
        <FadeIn>
          <p
            aria-live="polite"
            className="mt-[14px] font-meta text-[16px] tracking-[0.1em] text-signal-teal uppercase"
            role="status"
          >
            {player.statusMessage}
          </p>
        </FadeIn>
      ) : null}
    </div>
  );
}
