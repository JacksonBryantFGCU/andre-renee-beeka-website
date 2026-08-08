"use client";

import { useState } from "react";
import { trackAnalyticsEvent } from "@/analytics/track";
import { Button } from "@/components/ui/Button";
import { Meta } from "@/components/ui/Meta";
import { cn } from "@/lib/cn";
import type { Track } from "@/data/types";
import { FadeIn } from "@/motion/FadeIn";
import { buildTrackCheckoutPayload } from "./track-selection";
import { isSelectableTrack, type TrackSelectionState } from "./useTrackSelection";

/**
 * Individual-track selection list.
 *
 * Native checkboxes in a fieldset: the group has a legend, each control has a
 * real label, and the running total is announced through a polite live
 * region. No custom widget, no roving tabindex, no ARIA that a checkbox does
 * not already provide.
 *
 * Tracks that are not individually purchasable stay visible — hiding them
 * would misrepresent the album — but carry no control and say why in words.
 *
 * This component renders no play control and touches no audio state: preview
 * playback lives in `TrackList` further down the page and the two are
 * independent by construction.
 */

/** Public, non-specific copy for a track that cannot be bought on its own. */
function ineligibilityNote(track: Track): string {
  switch (track.commerce?.readiness) {
    case "unavailable":
    case undefined:
      return "Album only";
    // Everything else is a configuration state the public has no business
    // reading detail about — one honest, non-committal line covers it.
    default:
      return "Not yet available separately";
  }
}

const CHECKOUT_ERROR_MESSAGE =
  "Something went wrong starting checkout. Your selection has been kept — please try again.";

export function TrackSelector({
  albumSlug,
  tracks,
  selection,
  className,
}: {
  albumSlug: string;
  tracks: Track[];
  selection: TrackSelectionState;
  className?: string;
}) {
  const [checkoutStatus, setCheckoutStatus] = useState<"idle" | "pending" | "error">("idle");
  const eligibleCount = tracks.filter(isSelectableTrack).length;

  /**
   * Submits the selection to `POST /api/checkout/tracks`.
   *
   * The body carries the album slug and the selected track IDs and nothing
   * else — no price, no total, no currency, no Stripe identifier. The server
   * re-resolves all of that from published content and refuses any extra
   * property outright.
   *
   * On a recoverable failure the selection is deliberately kept, so a
   * customer who hit a transient error can retry without rebuilding it.
   */
  async function handleBuyTracks() {
    if (checkoutStatus === "pending" || selection.count === 0) return;
    setCheckoutStatus("pending");

    // How many tracks, and from which album. Never which tracks: the selected
    // IDs, their prices, the running total, and every Stripe identifier stay
    // out of analytics entirely. Recorded on the intent, before the request,
    // so a failed or abandoned Checkout still counts as an attempt.
    trackAnalyticsEvent("track_checkout_started", {
      albumSlug,
      selectedTrackCount: selection.count,
    });

    try {
      const response = await fetch("/api/checkout/tracks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildTrackCheckoutPayload(albumSlug, selection.selectedIds)),
      });
      const data: unknown = await response.json().catch(() => null);
      const url =
        response.ok && data && typeof data === "object" && "url" in data && typeof data.url === "string"
          ? data.url
          : null;

      if (!url) {
        setCheckoutStatus("error");
        return;
      }

      window.location.assign(url);
    } catch {
      setCheckoutStatus("error");
    }
  }

  return (
    <div className={className}>
      <fieldset className="m-0 border-0 p-0">
        <legend className="sr-only">Choose individual tracks to buy</legend>

        <ul className="m-0 list-none p-0">
          {tracks.map((track) => {
            const selectable = isSelectableTrack(track);
            const checked = selection.isSelected(track.id);
            const inputId = `track-select-${track.id}`;

            return (
              <li
                className="border-b border-sand py-[11px] last:border-b-0"
                key={track.id}
              >
                <div className="flex items-center gap-[14px]">
                  {selectable ? (
                    <input
                      checked={checked}
                      className="h-[20px] w-[20px] flex-none cursor-pointer accent-stage-blue"
                      id={inputId}
                      onChange={() => selection.toggle(track.id)}
                      type="checkbox"
                    />
                  ) : (
                    // Keeps every title on the same left edge as selectable rows.
                    <span aria-hidden="true" className="h-[20px] w-[20px] flex-none" />
                  )}

                  <label
                    className={cn(
                      "flex min-w-0 flex-1 items-baseline gap-[12px]",
                      selectable ? "cursor-pointer" : "cursor-default",
                    )}
                    htmlFor={selectable ? inputId : undefined}
                  >
                    <span className="font-meta text-[17px] text-graphite">{track.number}</span>
                    <span
                      className={cn(
                        "min-w-0 flex-1 text-[17px]",
                        selectable ? "text-ink" : "text-graphite",
                      )}
                    >
                      {track.title}
                    </span>
                    <span className="shrink-0 font-meta text-[17px] text-graphite">
                      {selectable
                        ? (track.commerce?.displayPrice ?? "Price TBA")
                        : ineligibilityNote(track)}
                    </span>
                  </label>
                </div>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <div aria-live="polite" className="mt-[18px]" role="status">
        <Meta className="block text-ink" size="base">
          {selection.count === 0
            ? `No tracks selected · ${eligibleCount} available individually`
            : `${selection.count} track${selection.count === 1 ? "" : "s"} selected · ${
                selection.totalDisplay ?? "total unavailable"
              }`}
        </Meta>
      </div>

      {selection.mixedCurrency ? (
        <Meta className="mt-[8px] block text-graphite" size="base">
          These tracks are priced in different currencies and cannot be bought together.
        </Meta>
      ) : null}

      <div className="mt-[16px] flex flex-wrap items-center gap-[12px]">
        <Button
          aria-busy={checkoutStatus === "pending"}
          disabled={selection.count === 0 || checkoutStatus === "pending"}
          onClick={handleBuyTracks}
          size="lg"
        >
          {checkoutStatus === "pending"
            ? "Starting checkout…"
            : selection.count > 1
              ? `Buy ${selection.count} tracks`
              : "Buy track"}
        </Button>
        {selection.count > 0 && checkoutStatus !== "pending" ? (
          <button
            className="cursor-pointer border-0 bg-transparent p-0 font-meta text-[17px] tracking-[0.08em] text-graphite uppercase underline underline-offset-4 hover:text-ink"
            onClick={() => {
              selection.clear();
              setCheckoutStatus("idle");
            }}
            type="button"
          >
            Clear selection
          </button>
        ) : null}
      </div>

      {checkoutStatus === "error" ? (
        <FadeIn>
          <p aria-live="polite" className="mt-[14px] text-[16px] text-graphite" role="alert">
            {CHECKOUT_ERROR_MESSAGE}
          </p>
        </FadeIn>
      ) : null}

      {/* Honest about the boundary: payment works, delivery does not yet. */}
      <Meta className="mt-[14px] block text-graphite" size="base" tracking="tight">
        You&rsquo;ll complete this test purchase on Stripe&rsquo;s secure checkout. Track downloads
        are being connected — this purchase confirms payment only.
      </Meta>
    </div>
  );
}
