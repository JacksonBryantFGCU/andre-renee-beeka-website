"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { Track } from "@/data/types";

const SEEK_STEP = 5;
const SEEK_STEP_LARGE = 10;

type PlayerStatus = "idle" | "loading" | "playing" | "paused" | "error";

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  const remainder = whole % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

/**
 * Preview player, built on a single native HTMLAudioElement.
 *
 * One element means one preview can play at a time by construction. Nothing
 * plays until the listener presses play — there is no autoplay path.
 *
 * A track whose `previewUrl` is null is genuinely unavailable: its controls are
 * disabled and labelled rather than simulated. When audio files are supplied,
 * elapsed time, duration, seeking, buffering, and errors all come from the
 * media element itself.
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
  const audioRef = useRef<HTMLAudioElement>(null);
  /** Set when a track change should begin playback once the source swaps. */
  const pendingPlayRef = useRef(false);

  const [currentId, setCurrentId] = useState(tracks[0]?.id ?? "");
  const [status, setStatus] = useState<PlayerStatus>("idle");
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const current = tracks.find((track) => track.id === currentId) ?? tracks[0];
  const previewUrl = current?.previewUrl ?? null;
  const isPlaying = status === "playing";
  const isLoading = status === "loading";
  const hasError = status === "error";

  // Swap the source when the selected track changes, and start playback if the
  // change came from a play action. Touching the media element is the effect's
  // whole job; component state is set by the element's own events.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.currentTime = 0;

    if (!pendingPlayRef.current) return;
    pendingPlayRef.current = false;
    if (!previewUrl) return;

    audio.play().catch(() => setStatus("error"));
  }, [currentId, previewUrl]);

  // Stop playback if the player leaves the page mid-preview.
  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      audio?.pause();
    };
  }, []);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !previewUrl) return;

    if (audio.paused) {
      setStatus("loading");
      audio.play().catch(() => setStatus("error"));
    } else {
      audio.pause();
    }
  }, [previewUrl]);

  const selectTrack = useCallback(
    (track: Track) => {
      if (!track.previewUrl) return;

      if (track.id === currentId) {
        toggle();
        return;
      }

      // A different track always starts from the beginning.
      pendingPlayRef.current = true;
      setCurrentId(track.id);
      setCurrentTime(0);
      setDuration(0);
      setStatus("loading");
    },
    [currentId, toggle],
  );

  const seekTo = useCallback(
    (seconds: number) => {
      const audio = audioRef.current;
      if (!audio || !previewUrl || !Number.isFinite(duration) || duration <= 0) {
        return;
      }
      const next = Math.min(Math.max(seconds, 0), duration);
      audio.currentTime = next;
      setCurrentTime(next);
    },
    [duration, previewUrl],
  );

  const onSeekKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const handled: Record<string, number | undefined> = {
        ArrowRight: currentTime + SEEK_STEP,
        ArrowUp: currentTime + SEEK_STEP,
        ArrowLeft: currentTime - SEEK_STEP,
        ArrowDown: currentTime - SEEK_STEP,
        PageUp: currentTime + SEEK_STEP_LARGE,
        PageDown: currentTime - SEEK_STEP_LARGE,
        Home: 0,
        End: duration,
      };

      const target = handled[event.key];
      if (target === undefined) return;

      event.preventDefault();
      seekTo(target);
    },
    [currentTime, duration, seekTo],
  );

  const onSeekClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width === 0) return;
      const ratio = (event.clientX - rect.left) / rect.width;
      seekTo(ratio * duration);
    },
    [duration, seekTo],
  );

  if (!current) return null;

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const canSeek = Boolean(previewUrl) && duration > 0;

  /** Single non-time message, announced politely. Time itself is never live. */
  let statusMessage = "";
  if (!previewUrl) statusMessage = "Preview not yet available for this track";
  else if (hasError) statusMessage = "This preview could not be loaded";
  else if (isLoading) statusMessage = "Loading preview…";

  return (
    <div
      className={cn("border border-denim bg-stage-blue p-[28px]", className)}
    >
      <audio
        onCanPlay={() => setStatus((s) => (s === "loading" ? "paused" : s))}
        onDurationChange={(event) => setDuration(event.currentTarget.duration)}
        onEnded={() => {
          setStatus("paused");
          setCurrentTime(0);
        }}
        onError={() => setStatus("error")}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onPause={() => setStatus((s) => (s === "error" ? s : "paused"))}
        onPlay={() => setStatus("playing")}
        onPlaying={() => setStatus("playing")}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onWaiting={() => setStatus("loading")}
        preload="metadata"
        ref={audioRef}
        src={previewUrl ?? undefined}
      />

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
          onClick={toggle}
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
              {previewUrl ? formatTime(currentTime) : "--:--"} /{" "}
              {previewUrl && duration > 0 ? formatTime(duration) : "--:--"}
            </span>
          </p>
        </div>
      </div>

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
          "mt-[22px] flex h-[22px] items-center",
          canSeek ? "cursor-pointer" : "cursor-not-allowed",
        )}
        onClick={canSeek ? onSeekClick : undefined}
        onKeyDown={canSeek ? onSeekKeyDown : undefined}
        role="slider"
        tabIndex={0}
      >
        <div className="h-[4px] w-full bg-smoke">
          <div
            className="h-[4px] bg-denim"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {statusMessage ? (
        <p
          aria-live="polite"
          className="mt-[10px] font-meta text-[16px] tracking-[0.1em] text-signal-teal uppercase"
          role="status"
        >
          {statusMessage}
        </p>
      ) : null}

      <ul className="mt-[18px] list-none border-t border-signal-teal/35 p-0 pt-[16px]">
        {tracks.map((track) => {
          const isCurrent = track.id === currentId;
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
                onClick={() => selectTrack(track)}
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
