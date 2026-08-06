"use client";

import { useCallback, useMemo, useState } from "react";
import type { Track } from "@/data/types";
import {
  isSelectableTrack,
  summarizeSelection,
  toggleTrackSelection,
  type SelectionSummary,
} from "./track-selection";

/**
 * Selection state for an individual-track purchase.
 *
 * The rules live in `./track-selection.ts` as pure functions; this hook is
 * the React state around them. Its own guarantees:
 *
 * - **Track IDs only.** The browser holds the same identifiers it will
 *   eventually submit — never a price, a Stripe ID, or a file reference. The
 *   server re-resolves everything from published content.
 * - **Not persisted.** No localStorage, no cookie, no cart. Closing the page
 *   discards the selection, which is the honest behavior for a V1 with no
 *   accounts and no saved purchases.
 * - **Album-scoped.** The selection resets when the album changes, so a
 *   cross-album selection cannot be assembled by navigating.
 * - **Independent of playback.** Nothing here touches the audio engine:
 *   selecting a track never starts or stops a preview, and playing a preview
 *   never changes the selection.
 * - **Identity-based, not index-based.** Selection is keyed on the stable
 *   track ID, so reordering an album in Sanity cannot silently move a
 *   selection onto a different song.
 */

const NO_SELECTION: string[] = [];

export type { SelectionSummary };
export { isSelectableTrack };

export interface TrackSelectionState extends SelectionSummary {
  selectedIds: string[];
  isSelected: (trackId: string) => boolean;
  toggle: (trackId: string) => void;
  clear: () => void;
}

export function useTrackSelection(albumSlug: string, tracks: readonly Track[]): TrackSelectionState {
  // A different album is a different product entirely — never carry a
  // selection across. The album is tracked alongside the selection and reset
  // during render (React's "adjusting state when a prop changes" pattern)
  // rather than in an effect, so a stale selection is never briefly shown.
  const [state, setState] = useState<{ albumSlug: string; ids: string[] }>({
    albumSlug,
    ids: [],
  });

  if (state.albumSlug !== albumSlug) {
    setState({ albumSlug, ids: [] });
  }

  // A shared constant, not a fresh `[]`, so downstream memos keep a stable
  // dependency during the one render where the album has just changed.
  const selectedIds = state.albumSlug === albumSlug ? state.ids : NO_SELECTION;

  const selectableIds = useMemo(
    () => new Set(tracks.filter(isSelectableTrack).map((track) => track.id)),
    [tracks],
  );

  const toggle = useCallback(
    (trackId: string) => {
      setState((current) => ({
        albumSlug,
        ids: toggleTrackSelection(current.ids, trackId, selectableIds),
      }));
    },
    [albumSlug, selectableIds],
  );

  const clear = useCallback(() => setState({ albumSlug, ids: [] }), [albumSlug]);

  const summary = useMemo(() => summarizeSelection(tracks, selectedIds), [tracks, selectedIds]);

  return {
    ...summary,
    selectedIds,
    isSelected: (trackId: string) => selectedIds.includes(trackId),
    toggle,
    clear,
  };
}
