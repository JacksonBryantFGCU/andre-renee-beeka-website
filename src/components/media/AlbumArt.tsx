import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { MediaAsset } from "@/data/types";
import { PlaceholderMedia } from "./PlaceholderMedia";

/**
 * Album artwork wrapper. Artwork is supplied at 8 × 10 and is always shown at
 * 4:5 — the ratio is fixed here so no caller can crop it to a square.
 *
 * `overlay` receives the availability and cause badges, which sit flush in the
 * top corners of the artwork.
 */
export function AlbumArt({
  cover,
  caption,
  priority = false,
  overlay,
  className,
  imageClassName,
  sizes,
}: {
  cover: MediaAsset;
  /** Note printed beneath the artwork, e.g. the ratio reminder. */
  caption?: string;
  priority?: boolean;
  overlay?: ReactNode;
  className?: string;
  /** Applied to the artwork frame itself, e.g. a hover transform. */
  imageClassName?: string;
  /** next/image `sizes` — defaults to PlaceholderMedia's generic guess when omitted. */
  sizes?: string;
}) {
  return (
    <figure className={cn("m-0", className)}>
      <div className="relative overflow-hidden">
        <PlaceholderMedia
          className={imageClassName}
          media={cover}
          priority={priority}
          ratio="4/5"
          sizes={sizes}
        />
        {overlay}
      </div>
      {caption ? (
        <figcaption className="mt-[12px] font-meta text-[16px] tracking-[0.1em] text-graphite uppercase">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}
