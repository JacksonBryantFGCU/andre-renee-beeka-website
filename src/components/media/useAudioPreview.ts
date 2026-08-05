"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Track } from "@/data/types";

const SEEK_STEP = 5;
const SEEK_STEP_LARGE = 10;

export type PlayerStatus = "idle" | "loading" | "playing" | "paused" | "error";

export function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  const remainder = whole % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

/**
 * The single preview-playback engine used across the site.
 *
 * The hook owns one HTMLAudioElement created imperatively — there is no <audio>
 * tag to render, so a component built on this can only ever play one preview at
 * a time, and two components can never contend for the same element.
 *
 * Nothing plays until the listener presses play. A track whose `previewUrl` is
 * null is genuinely unavailable: callers disable its controls rather than
 * simulating playback.
 */
export function useAudioPreview(tracks: Track[]) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  /** Set when a track change should begin playback once the source swaps. */
  const pendingPlayRef = useRef(false);

  const [currentId, setCurrentId] = useState(
    () => tracks.find((track) => track.previewUrl)?.id ?? tracks[0]?.id ?? "",
  );
  const [status, setStatus] = useState<PlayerStatus>("idle");
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const current = tracks.find((track) => track.id === currentId) ?? tracks[0];
  const previewUrl = current?.previewUrl ?? null;
  const isPlaying = status === "playing";
  const isLoading = status === "loading";
  const hasError = status === "error";

  // Create the element once and subscribe to it. Every listener is removed and
  // playback is stopped when the component unmounts.
  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;

    const onDuration = () => setDuration(audio.duration);
    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onEnded = () => {
      setStatus("paused");
      setCurrentTime(0);
    };
    const onError = () => setStatus("error");
    const onPlay = () => setStatus("playing");
    const onPause = () =>
      setStatus((previous) => (previous === "error" ? previous : "paused"));
    const onWaiting = () => setStatus("loading");
    // Only settle to "paused" if playback was not already requested.
    const onCanPlay = () =>
      setStatus((previous) =>
        previous === "loading" && audio.paused ? "paused" : previous,
      );

    audio.addEventListener("loadedmetadata", onDuration);
    audio.addEventListener("durationchange", onDuration);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("playing", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("canplay", onCanPlay);

    return () => {
      audio.pause();
      audio.removeEventListener("loadedmetadata", onDuration);
      audio.removeEventListener("durationchange", onDuration);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("playing", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("canplay", onCanPlay);
      audio.removeAttribute("src");
      audioRef.current = null;
    };
  }, []);

  // Point the element at the selected track, and start playback when the change
  // came from a play action.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (previewUrl) {
      audio.src = previewUrl;
    } else {
      audio.removeAttribute("src");
    }
    audio.load();

    if (!pendingPlayRef.current) return;
    pendingPlayRef.current = false;
    if (!previewUrl) return;

    audio.play().catch(() => setStatus("error"));
  }, [currentId, previewUrl]);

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
    (event: React.KeyboardEvent<HTMLElement>) => {
      const targets: Record<string, number | undefined> = {
        ArrowRight: currentTime + SEEK_STEP,
        ArrowUp: currentTime + SEEK_STEP,
        ArrowLeft: currentTime - SEEK_STEP,
        ArrowDown: currentTime - SEEK_STEP,
        PageUp: currentTime + SEEK_STEP_LARGE,
        PageDown: currentTime - SEEK_STEP_LARGE,
        Home: 0,
        End: duration,
      };

      const target = targets[event.key];
      if (target === undefined) return;

      event.preventDefault();
      seekTo(target);
    },
    [currentTime, duration, seekTo],
  );

  const onSeekClick = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width === 0) return;
      const ratio = (event.clientX - rect.left) / rect.width;
      seekTo(ratio * duration);
    },
    [duration, seekTo],
  );

  const canSeek = Boolean(previewUrl) && duration > 0;
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  /** Single non-time message. Elapsed time is never announced live. */
  let statusMessage = "";
  if (!previewUrl) statusMessage = "Preview not yet available for this track";
  else if (hasError) statusMessage = "This preview could not be loaded";
  else if (isLoading) statusMessage = "Loading preview…";

  return {
    current,
    currentId,
    previewUrl,
    status,
    statusMessage,
    currentTime,
    duration,
    isPlaying,
    isLoading,
    hasError,
    canSeek,
    progress,
    toggle,
    selectTrack,
    seekTo,
    onSeekKeyDown,
    onSeekClick,
  };
}
