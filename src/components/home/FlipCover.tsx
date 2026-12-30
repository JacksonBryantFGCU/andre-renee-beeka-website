"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { Contributor, MediaAsset } from "@/data/types";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";

const face = "absolute inset-0 [backface-visibility:hidden]";

const label =
  "inline-flex items-center gap-[8px] font-meta text-[17px] tracking-[0.1em] uppercase";

/**
 * Album cover that turns over to list everyone who contributed.
 *
 * The hidden side is `inert`, so keyboard and screen-reader users only ever
 * meet the side that is showing, and focus follows the card as it turns.
 * Under `prefers-reduced-motion` the sides swap without the turn.
 */
export function FlipCover({
  cover,
  title,
  contributors,
  sizes,
  labels,
}: {
  cover: MediaAsset;
  title: string;
  contributors: Contributor[];
  sizes?: string;
  labels: { flip: string; heading: string; pending: string; back: string };
}) {
  const [flipped, setFlipped] = useState(false);
  const frontRef = useRef<HTMLButtonElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);

  function flip(next: boolean) {
    setFlipped(next);
    // After React has moved `inert` to the other side; an inert button
    // cannot take focus.
    requestAnimationFrame(() =>
      (next ? backRef : frontRef).current?.focus({ preventScroll: true }),
    );
  }

  return (
    <div className="[perspective:1600px]">
      <div
        className={cn(
          "relative aspect-[4/5] transition-transform duration-[600ms] ease-out [transform-style:preserve-3d] motion-reduce:transition-none",
          flipped && "[transform:rotateY(180deg)]",
        )}
      >
        <div className={face} inert={flipped}>
          <button
            className="group block h-full w-full cursor-pointer border-0 bg-transparent p-0 text-left"
            onClick={() => flip(true)}
            ref={frontRef}
            type="button"
          >
            <PlaceholderMedia className="h-full w-full" media={cover} ratio="4/5" sizes={sizes} />
            <span
              className={cn(
                label,
                "absolute right-0 bottom-0 bg-amp-black px-[16px] py-[12px] text-cream transition-colors duration-200 group-hover:text-signal-teal",
              )}
            >
              {labels.flip}
              <span aria-hidden="true">↻</span>
            </span>
          </button>
        </div>

        <div
          className={cn(
            face,
            "flex [transform:rotateY(180deg)] flex-col bg-amp-black p-[28px] text-cream",
          )}
          inert={!flipped}
        >
          <p className="m-0 font-meta text-[17px] tracking-[0.12em] text-signal-teal uppercase">
            {title}
          </p>
          <h3 className="mt-[6px] mb-0 font-display text-[34px] leading-tight font-normal">
            {labels.heading}
          </h3>

          {/* Scrolls on its own, so a long list never outgrows the cover. */}
          <div className="mt-[18px] min-h-0 flex-1 overflow-y-auto border-t border-hairline pt-[6px]">
            {contributors.length > 0 ? (
              <ul className="m-0 list-none p-0">
                {contributors.map((person, index) => (
                  <li
                    className="flex flex-wrap items-baseline justify-between gap-x-[16px] border-b border-hairline py-[10px]"
                    key={index}
                  >
                    <span className="text-[18px]">{person.name}</span>
                    {person.role ? (
                      <span className="font-meta text-[16px] tracking-[0.06em] text-smoke uppercase">
                        {person.role}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-[12px] mb-0 text-[18px] text-smoke">{labels.pending}</p>
            )}
          </div>

          <button
            className={cn(
              label,
              "mt-[18px] cursor-pointer self-start border border-outline-dark bg-transparent px-[16px] py-[12px] text-cream transition-colors duration-200 hover:border-signal-teal hover:text-signal-teal",
            )}
            onClick={() => flip(false)}
            ref={backRef}
            type="button"
          >
            <span aria-hidden="true">↺</span>
            {labels.back}
          </button>
        </div>
      </div>
    </div>
  );
}
