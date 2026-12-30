import Image from "next/image";
import { cn } from "@/lib/cn";
import type { MediaAsset, MediaRatio, MediaTreatment } from "@/data/types";

/**
 * The site's media slot.
 *
 * With a `placeholder` asset it renders the approved CSS frame — a tinted slate
 * describing the photograph that belongs there, plus the diagonal weave and, for
 * archival material, a scanline overlay. No remote images are used.
 *
 * With an `image` asset it renders the real photograph through next/image at the
 * same ratio and with the same caption treatment, so replacing placeholders
 * later is a data change and nothing more.
 */
const ratios: Record<MediaRatio, string> = {
  "4/5": "aspect-[4/5]",
  "3/2": "aspect-[3/2]",
  "4/3": "aspect-[4/3]",
  "16/9": "aspect-[16/9]",
  "1/1": "aspect-square",
};

const treatments: Record<
  MediaTreatment,
  { slate: string; title: string; key: string; scan: boolean }
> = {
  neutral: { slate: "", title: "text-cream", key: "text-smoke", scan: false },
  bw: { slate: "bg-frame-bw", title: "text-cream", key: "text-smoke", scan: false },
  blue: { slate: "bg-stage-blue", title: "text-cream", key: "text-smoke", scan: false },
  stage: {
    slate: "bg-frame-stage",
    title: "text-cream",
    key: "text-frame-key",
    scan: false,
  },
  archive: {
    slate: "bg-frame-archive",
    title: "text-cream",
    key: "text-signal-teal",
    scan: true,
  },
};

export type CaptionPlacement = "none" | "scrim" | "solid";

/**
 * The caption bar drawn over a frame.
 *
 * Exported because a caption must not move with a parallaxing image: the bar
 * is anchored to the bottom of the frame, so a translating layer would carry
 * it out of the clip and cut it off. The hero renders this as a static sibling
 * of the moving media instead — see `components/home/Hero.tsx`.
 */
export function MediaCaption({
  media,
  placement,
}: {
  media: MediaAsset;
  placement: Exclude<CaptionPlacement, "none">;
}) {
  if (!media.caption) return null;

  return (
    <span
      className={cn(
        "absolute inset-x-0 bottom-0 px-[16px] py-[14px] font-meta text-[16px] tracking-[0.1em] text-cream uppercase",
        placement === "scrim"
          ? "bg-gradient-to-t from-[rgba(21,21,21,0.85)] to-transparent"
          : "bg-[rgba(21,21,21,0.82)]",
      )}
    >
      {media.caption}
      {media.credit ? ` · ${media.credit}` : null}
    </span>
  );
}

interface PlaceholderMediaProps {
  media: MediaAsset;
  /** Overrides the ratio carried by the asset. */
  ratio?: MediaRatio;
  /** Exact width ÷ height, for media shown at its own shape. Wins over `ratio`. */
  aspect?: number;
  /** How the caption is drawn over the frame. Captions below the frame are the caller's job. */
  captionPlacement?: CaptionPlacement;
  /** Marks real photography as above-the-fold for next/image. Ignored for placeholders. */
  priority?: boolean;
  /** Loads the photograph with the page instead of waiting for it to near the screen. */
  eager?: boolean;
  /**
   * `sizes` for the underlying next/image, so each layout context (hero,
   * album cover, gallery tile, press card, portrait, related-album thumb)
   * requests an appropriately sized asset instead of one generic guess.
   * Defaults to the original three-column assumption for call sites that
   * don't specify one.
   */
  sizes?: string;
  className?: string;
}

const DEFAULT_SIZES = "(max-width: 760px) 100vw, (max-width: 1000px) 50vw, 33vw";

export function PlaceholderMedia({
  media,
  ratio,
  aspect,
  captionPlacement = "none",
  priority = false,
  eager = false,
  sizes = DEFAULT_SIZES,
  className,
}: PlaceholderMediaProps) {
  const appliedRatio = ratio ?? media.ratio;
  const treatment =
    media.kind === "placeholder" ? treatments[media.treatment] : treatments.neutral;

  return (
    <div
      className={cn(
        "pm-frame pm-hatch",
        treatment.scan && "pm-scan",
        aspect === undefined && ratios[appliedRatio],
        className,
      )}
      style={aspect === undefined ? undefined : { aspectRatio: aspect }}
    >
      {media.kind === "image" ? (
        <Image
          alt={media.alt}
          className="object-cover"
          fill
          loading={eager && !priority ? "eager" : undefined}
          priority={priority}
          sizes={sizes}
          src={media.src}
        />
      ) : (
        <span
          className={cn(
            "absolute inset-0 flex flex-col items-center justify-center gap-[6px] p-[22px] text-center font-meta uppercase",
            treatment.slate,
          )}
        >
          <span
            className={cn(
              "relative text-[19px] leading-[1.16] tracking-[0.06em]",
              treatment.title,
            )}
          >
            {media.label}
          </span>
          <span
            className={cn("relative text-[15px] tracking-[0.14em]", treatment.key)}
          >
            Placeholder frame
          </span>
        </span>
      )}

      {captionPlacement === "none" ? null : (
        <MediaCaption media={media} placement={captionPlacement} />
      )}
    </div>
  );
}
