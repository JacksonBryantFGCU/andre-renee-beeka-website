"use client";

import { useCallback } from "react";
import type { GalleryVideoSource } from "@/data/types";

/**
 * A gallery video, as a still tile in the grid or a player in the viewer.
 *
 * Sanity does not record the shape of an uploaded video, so it is read from
 * the file once the browser has its header and reported through `onAspect`.
 */
export function GalleryVideo({
  video,
  label,
  poster,
  player = false,
  className,
  onAspect,
}: {
  video: GalleryVideoSource;
  label: string;
  poster?: string;
  /** Shows player controls. Otherwise it is a silent still frame. Never autoplays. */
  player?: boolean;
  className?: string;
  onAspect?: (aspect: number) => void;
}) {
  // A ref rather than only the event: on a server-rendered page the header can
  // arrive before React attaches its listeners, and the event would be missed.
  const measure = useCallback(
    (element: HTMLVideoElement | null) => {
      if (element && element.videoWidth > 0 && element.videoHeight > 0) {
        onAspect?.(element.videoWidth / element.videoHeight);
      }
    },
    [onAspect],
  );

  return (
    <video
      aria-hidden={player ? undefined : true}
      aria-label={player ? label : undefined}
      className={className}
      controls={player}
      muted={!player}
      onLoadedMetadata={(event) => measure(event.currentTarget)}
      playsInline
      poster={poster}
      preload="metadata"
      ref={measure}
      // The time fragment makes browsers, iOS Safari included, paint an early
      // frame for the still instead of leaving it blank.
      src={player ? video.src : `${video.src}#t=0.1`}
      tabIndex={player ? undefined : -1}
    />
  );
}
