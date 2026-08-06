"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Meta } from "@/components/ui/Meta";
import { cn } from "@/lib/cn";
import type { Track } from "@/data/types";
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

export function TrackSelector({
  tracks,
  selection,
  className,
}: {
  tracks: Track[];
  selection: TrackSelectionState;
  className?: string;
}) {
  const [notice, setNotice] = useState(false);
  const eligibleCount = tracks.filter(isSelectableTrack).length;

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
          disabled={selection.count === 0}
          onClick={() => setNotice(true)}
          size="lg"
        >
          Continue
        </Button>
        {selection.count > 0 ? (
          <button
            className="cursor-pointer border-0 bg-transparent p-0 font-meta text-[17px] tracking-[0.08em] text-graphite uppercase underline underline-offset-4 hover:text-ink"
            onClick={() => {
              selection.clear();
              setNotice(false);
            }}
            type="button"
          >
            Clear selection
          </button>
        ) : null}
      </div>

      {/* Honest about the boundary: this phase builds the selection, not the
          payment. Nothing here can create a Checkout Session. */}
      <Meta className="mt-[14px] block text-graphite" size="base" tracking="tight">
        {notice
          ? "Single-track checkout is not connected yet — nothing has been charged. The full album can be purchased today."
          : "Single-track checkout is being connected. Choosing tracks here does not start a payment."}
      </Meta>
    </div>
  );
}
