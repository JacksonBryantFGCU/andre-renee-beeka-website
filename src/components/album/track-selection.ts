/**
 * Pure selection logic for individual-track purchasing.
 *
 * Split out of `useTrackSelection` so the rules that actually matter —
 * which tracks may be selected, what a toggle does, what the running total
 * is — are plain functions with no React runtime, and are unit tested
 * directly. The hook is then only the state plumbing around them.
 *
 * Everything here works in integer minor units and on stable track IDs.
 */
import { formatMinorAmount, sumMinorAmounts } from "@/commerce/money";
import type { Track } from "@/data/types";

/**
 * A track the UI may offer for individual purchase.
 *
 * `testReady` is the only acceptable state: the server has confirmed a valid
 * Stripe Price, a private full-quality audio object, and a verified setup.
 * Every other state — including `incomplete` and `invalid` — is unselectable,
 * which is what makes the UI fail closed alongside the server.
 */
export function isSelectableTrack(track: Track): boolean {
  return track.commerce?.readiness === "testReady";
}

/**
 * Adds or removes a track ID. An ineligible ID can never enter the result,
 * and a duplicate can never be added twice.
 */
export function toggleTrackSelection(
  selectedIds: readonly string[],
  trackId: string,
  selectableIds: ReadonlySet<string>,
): string[] {
  if (!selectableIds.has(trackId)) return [...selectedIds];
  return selectedIds.includes(trackId)
    ? selectedIds.filter((id) => id !== trackId)
    : [...selectedIds, trackId];
}

export interface SelectionSummary {
  count: number;
  /** Integer minor units, or `null` when no trustworthy total can be shown. */
  totalUnitAmount: number | null;
  /** Formatted running total, or `null`. Never "$0.00" for a missing price. */
  totalDisplay: string | null;
  currency: string | null;
  /** Selected tracks disagree on currency — a future Checkout would refuse this. */
  mixedCurrency: boolean;
}

/**
 * Summarizes a selection for display.
 *
 * Informational only: the server re-resolves every price and recomputes the
 * total from published content when a purchase is actually made. A selection
 * containing a track with no usable amount yields `null` rather than
 * silently undercounting.
 */
export function summarizeSelection(
  tracks: readonly Track[],
  selectedIds: readonly string[],
): SelectionSummary {
  const selected = tracks.filter((track) => selectedIds.includes(track.id));

  const currencies = new Set(
    selected
      .map((track) => track.commerce?.displayCurrency)
      .filter((code): code is string => Boolean(code)),
  );
  const mixedCurrency = currencies.size > 1;
  const currency = currencies.size === 1 ? [...currencies][0] : null;

  const totalUnitAmount =
    selected.length === 0 || mixedCurrency
      ? null
      : sumMinorAmounts(selected.map((track) => track.commerce?.displayUnitAmount ?? 0));

  return {
    count: selectedIds.length,
    totalUnitAmount,
    totalDisplay: formatMinorAmount(totalUnitAmount, currency),
    currency,
    mixedCurrency,
  };
}
