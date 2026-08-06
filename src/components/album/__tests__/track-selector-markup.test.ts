/**
 * Markup-level tests for the track-selection UI.
 *
 * Rendered with `react-dom/server` rather than a DOM testing library: the
 * project has no jsdom dependency and these assertions are about the HTML
 * that ships — native controls, real labels, and above all the absence of any
 * private identifier in client output. Interactive behavior is covered by the
 * pure selection tests in `./track-selection.test.ts`.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PublicTrackCommerce } from "@/commerce/track-types";
import type { Album, Track } from "@/data/types";
import { PurchasePanel } from "../PurchasePanel";
import { TrackSelector } from "../TrackSelector";
import { summarizeSelection } from "../track-selection";
import type { TrackSelectionState } from "../useTrackSelection";

function track(id: string, number: string, commerce?: Partial<PublicTrackCommerce>): Track {
  return {
    id,
    number,
    title: `Track ${id}`,
    duration: "3:00",
    hasPreview: false,
    previewUrl: null,
    commerce: commerce
      ? {
          individuallyPurchasable: true,
          readiness: "testReady",
          displayUnitAmount: 149,
          displayCurrency: "usd",
          displayPrice: "$1.49",
          ...commerce,
        }
      : undefined,
  };
}

/** A selection state object driven by plain data, no React runtime needed. */
function selectionState(tracks: Track[], selectedIds: string[]): TrackSelectionState {
  return {
    ...summarizeSelection(tracks, selectedIds),
    selectedIds,
    isSelected: (id: string) => selectedIds.includes(id),
    toggle: () => {},
    clear: () => {},
  };
}

const sellable = track("a", "01", {});
const albumOnly = track("b", "02", { individuallyPurchasable: false, readiness: "unavailable" });
const notReady = track("c", "03", { readiness: "incomplete" });
const allTracks = [sellable, albumOnly, notReady];

function renderSelector(selectedIds: string[] = []) {
  return renderToStaticMarkup(
    createElement(TrackSelector, {
      tracks: allTracks,
      selection: selectionState(allTracks, selectedIds),
    }),
  );
}

function album(overrides: Partial<Album> = {}): Album {
  return {
    id: "the-long-room",
    slug: "the-long-room",
    title: "The Long Room",
    year: 2025,
    releaseDate: "March 2025",
    description: "A record.",
    linerNotes: [],
    availability: "available",
    formats: [
      {
        id: "digital",
        label: "Digital",
        price: 12,
        commerceReadiness: "testReady",
        verification: "verified",
      },
    ],
    formatSummary: "Digital",
    tracks: allTracks,
    credits: {
      writtenBy: "",
      producedBy: "",
      engineeredBy: "",
      band: "",
      verification: "unverified",
    },
    cover: { kind: "placeholder", label: "Cover", treatment: "neutral", ratio: "4/5" },
    purchase: { kind: "placeholder", note: "" },
    streaming: [],
    verification: "verified",
    ...overrides,
  };
}

describe("TrackSelector markup", () => {
  const markup = renderSelector();

  it("groups the controls with an accessible name", () => {
    expect(markup).toContain("<fieldset");
    expect(markup).toContain("<legend");
    expect(markup).toContain("Choose individual tracks to buy");
  });

  it("uses native checkboxes, one per eligible track", () => {
    const checkboxes = markup.match(/type="checkbox"/g) ?? [];
    expect(checkboxes).toHaveLength(1);
    expect(markup).toContain('id="track-select-a"');
  });

  it("labels each checkbox with its track", () => {
    expect(markup).toContain('for="track-select-a"');
  });

  it("keeps ineligible tracks visible but gives them no control", () => {
    expect(markup).toContain("Track b");
    expect(markup).toContain("Track c");
    expect(markup).not.toContain('id="track-select-b"');
    expect(markup).not.toContain('id="track-select-c"');
    expect(markup).toContain("Album only");
    expect(markup).toContain("Not yet available separately");
  });

  it("shows the configured price for an eligible track", () => {
    expect(markup).toContain("$1.49");
  });

  it("announces the selection in a live region", () => {
    expect(markup).toContain('aria-live="polite"');
    expect(markup).toContain("No tracks selected");
  });

  it("updates the count and running total when tracks are selected", () => {
    const withOne = renderSelector(["a"]);
    expect(withOne).toContain("1 track selected");
    expect(withOne).toContain("$1.49");
    expect(withOne).toContain('checked=""');
  });

  it("disables Continue with an empty selection and enables it with one", () => {
    // Matches the `disabled=""` ATTRIBUTE specifically — the button's Tailwind
    // classes contain `disabled:` variants that a looser pattern would hit.
    const disabledContinue = /<button[^>]*\sdisabled=""[^>]*>Continue<\/button>/;

    expect(renderSelector()).toMatch(disabledContinue);
    expect(renderSelector(["a"])).not.toMatch(disabledContinue);
  });

  it("says plainly that no payment happens yet", () => {
    expect(markup).toContain("does not start a payment");
  });

  it("renders no audio control, so preview playback is untouched", () => {
    expect(markup).not.toContain("<audio");
    expect(markup).toContain("Track a");
  });
});

describe("PurchasePanel markup", () => {
  it("offers both purchase modes when a track is individually purchasable", () => {
    const markup = renderToStaticMarkup(createElement(PurchasePanel, { album: album() }));

    expect(markup).toContain("Buy Full Album");
    expect(markup).toContain("Select Individual Tracks");
    expect(markup).toContain("Choose what to buy");
  });

  it("defaults to the unchanged full-album flow", () => {
    const markup = renderToStaticMarkup(createElement(PurchasePanel, { album: album() }));

    // Album mode is what renders first: the format selector and Buy Album
    // action, exactly as before this phase.
    expect(markup).toContain("Choose a format");
    expect(markup).toContain("Buy Album");
    expect(markup).toContain("$12.00");
    expect(markup).not.toContain('type="checkbox"');
  });

  it("offers no mode switch when no track is individually purchasable", () => {
    const markup = renderToStaticMarkup(
      createElement(PurchasePanel, {
        album: album({ tracks: [albumOnly, notReady] }),
      }),
    );

    expect(markup).not.toContain("Select Individual Tracks");
    expect(markup).toContain("Buy Album");
  });

  it("offers no mode switch for an album that is not available", () => {
    const markup = renderToStaticMarkup(
      createElement(PurchasePanel, { album: album({ availability: "soldOut" }) }),
    );

    expect(markup).not.toContain("Select Individual Tracks");
    expect(markup).toContain("Sold Out");
  });
});

describe("no private identifier reaches client output", () => {
  const markup =
    renderSelector(["a"]) + renderToStaticMarkup(createElement(PurchasePanel, { album: album() }));

  it.each([
    ["a Stripe Price ID", "price_"],
    ["a Stripe Product ID", "prod_"],
    ["an R2 object key", "albums/"],
    ["a private audio filename", ".flac"],
    ["a paid content type", "audio/"],
  ])("contains no %s", (_label, needle) => {
    expect(markup).not.toContain(needle);
  });
});
