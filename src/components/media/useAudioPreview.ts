"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { trackAnalyticsEvent } from "@/analytics/track";
import type { Track } from "@/data/types";
import { IDLE_SNAPSHOT, previewEngine, type PlayerStatus } from "./audio-engine";
import { formatTime, previewStatusMessage } from "./preview-labels";
import { keyboardSeekTarget, progressPercent, ratioToSeekTime } from "./seek";

export type { PlayerStatus };
export { formatTime };

/**
 * Binds a player component to the site's single audio engine.
 *
 * The hook holds no audio element of its own: it subscribes to
 * `previewEngine`, and only reflects playback state while this component is the
 * engine's current owner. Two players rendered on the same page therefore stay
 * consistent — starting a preview in one moves ownership, and the other
 * immediately renders as idle rather than showing a stale "playing" control.
 *
 * Nothing plays until a user gesture calls `toggle` or `selectTrack`. A track
 * whose `previewUrl` is `null` is genuinely unavailable: callers disable or omit
 * its control rather than simulating playback.
 */
export function useAudioPreview(
  tracks: Track[],
  options?: {
    initialTrackId?: string;
    /**
     * The album these previews belong to. Supplied only so a successful
     * playback start can be counted; playback itself does not use it, and
     * omitting it simply means no event is recorded.
     */
    albumSlug?: string;
  },
) {
  const ownerId = useId();
  const snapshot = useSyncExternalStore(
    previewEngine.subscribe,
    previewEngine.getSnapshot,
    previewEngine.getServerSnapshot,
  );

  const initialTrackId = options?.initialTrackId;

  /**
   * The track this component is pointed at, whether or not it is playing.
   * Seeded from the album's featured preview when one was chosen, otherwise
   * from the first playable track — never an arbitrary pick.
   */
  const [selectedId, setSelectedId] = useState(
    () =>
      tracks.find((track) => track.id === initialTrackId && track.previewUrl)?.id ??
      tracks.find((track) => track.previewUrl)?.id ??
      tracks[0]?.id ??
      "",
  );

  const isOwner = snapshot.ownerId === ownerId;

  const currentId = isOwner && snapshot.trackId ? snapshot.trackId : selectedId;
  const current = useMemo(
    () => tracks.find((track) => track.id === currentId) ?? tracks[0],
    [tracks, currentId],
  );
  const previewUrl = current?.previewUrl ?? null;

  // Another component owning the engine leaves this one fully idle.
  const status: PlayerStatus = isOwner ? snapshot.status : IDLE_SNAPSHOT.status;
  const currentTime = isOwner ? snapshot.currentTime : 0;
  const duration = isOwner ? snapshot.duration : 0;

  const isPlaying = status === "playing";
  const isLoading = status === "loading";
  const hasError = status === "error";
  const hasEnded = status === "ended";

  // Preload metadata for the selected track so the duration is known before
  // the first play. The engine declines this whenever another player is
  // actually playing, so it can never interrupt audio.
  useEffect(() => {
    if (!current) return;
    previewEngine.select(ownerId, current.id, current.previewUrl);
  }, [ownerId, current]);

  // Leaving the page (or unmounting the player) stops playback and hands the
  // element back, so audio never continues after navigation.
  useEffect(() => () => previewEngine.release(ownerId), [ownerId]);

  /**
   * Records a preview that actually started.
   *
   * Driven by the engine reaching `"playing"`, which it only does on the
   * element's own `play`/`playing` events — so a clip that fails to load, is
   * blocked, or is merely selected for metadata never counts. Nothing about
   * the playback architecture changes: this observes the same snapshot the UI
   * already renders from.
   *
   * The ref makes it one event per track per preview session. Pausing and
   * resuming the same clip does not count again, and neither does a `timeupdate`
   * — the effect depends on the status and the track, not on progress.
   * Choosing a different track, then returning, does count again.
   */
  const countedTrackId = useRef<string | null>(null);
  const albumSlug = options?.albumSlug;
  useEffect(() => {
    if (!albumSlug || !isOwner || status !== "playing" || !currentId) return;
    if (countedTrackId.current === currentId) return;
    countedTrackId.current = currentId;
    trackAnalyticsEvent("audio_preview_started", { albumSlug, trackId: currentId });
  }, [albumSlug, isOwner, status, currentId]);

  const toggle = useCallback(() => {
    if (!current?.previewUrl) return;
    if (isOwner && snapshot.status === "playing") {
      previewEngine.pause(ownerId);
      return;
    }
    previewEngine.play(ownerId, current.id, current.previewUrl);
  }, [current, isOwner, ownerId, snapshot.status]);

  const selectTrack = useCallback(
    (track: Track) => {
      if (!track.previewUrl) return;

      if (track.id === currentId) {
        toggle();
        return;
      }

      // A different track always starts from the beginning.
      setSelectedId(track.id);
      previewEngine.play(ownerId, track.id, track.previewUrl);
    },
    [currentId, ownerId, toggle],
  );

  const retry = useCallback(() => {
    if (!current?.previewUrl) return;
    previewEngine.retry(ownerId, current.id, current.previewUrl);
  }, [current, ownerId]);

  const seekTo = useCallback(
    (seconds: number) => {
      if (!isOwner) return;
      previewEngine.seek(ownerId, seconds);
    },
    [isOwner, ownerId],
  );

  const onSeekKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      const target = keyboardSeekTarget(event.key, currentTime, duration);
      if (target === null) return;

      event.preventDefault();
      seekTo(target);
    },
    [currentTime, duration, seekTo],
  );

  const onSeekPointer = useCallback(
    (event: React.PointerEvent<HTMLElement> | React.MouseEvent<HTMLElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();
      if (rect.width === 0) return;
      const target = ratioToSeekTime((event.clientX - rect.left) / rect.width, duration);
      if (target === null) return;
      seekTo(target);
    },
    [duration, seekTo],
  );

  const canSeek = Boolean(previewUrl) && isOwner && duration > 0;

  return {
    current,
    currentId,
    previewUrl,
    status,
    /** Single non-time message for the live region; `""` when silent. */
    statusMessage: previewStatusMessage(status, Boolean(previewUrl)),
    currentTime,
    duration,
    isPlaying,
    isLoading,
    hasError,
    hasEnded,
    canSeek,
    progress: progressPercent(currentTime, duration),
    toggle,
    selectTrack,
    retry,
    seekTo,
    onSeekKeyDown,
    onSeekPointer,
  };
}
