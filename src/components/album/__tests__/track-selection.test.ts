import { describe, expect, it } from "vitest";
import type { PublicTrackCommerce } from "@/commerce/track-types";
import type { Track } from "@/data/types";
import {
  buildTrackCheckoutPayload,
  isSelectableTrack,
  summarizeSelection,
  toggleTrackSelection,
} from "../track-selection";

function track(id: string, commerce?: Partial<PublicTrackCommerce>): Track {
  return {
    id,
    number: "01",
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

const sellable = (id: string, amount = 149) =>
  track(id, { displayUnitAmount: amount, displayPrice: `$${(amount / 100).toFixed(2)}` });

describe("isSelectableTrack", () => {
  it("accepts only a test-ready track", () => {
    expect(isSelectableTrack(sellable("a"))).toBe(true);
  });

  it.each(["unavailable", "incomplete", "invalid", "liveReady"] as const)(
    "rejects a %s track",
    (readiness) => {
      expect(isSelectableTrack(track("a", { readiness }))).toBe(false);
    },
  );

  it("rejects a track with no commerce contract at all", () => {
    expect(isSelectableTrack(track("a"))).toBe(false);
  });
});

describe("toggleTrackSelection", () => {
  const selectable = new Set(["a", "b", "c"]);

  it("selects one track", () => {
    expect(toggleTrackSelection([], "a", selectable)).toEqual(["a"]);
  });

  it("selects several tracks, preserving click order in state", () => {
    let ids = toggleTrackSelection([], "b", selectable);
    ids = toggleTrackSelection(ids, "a", selectable);
    expect(ids).toEqual(["b", "a"]);
  });

  it("deselects a selected track", () => {
    expect(toggleTrackSelection(["a", "b"], "a", selectable)).toEqual(["b"]);
  });

  it("never records the same track twice", () => {
    const once = toggleTrackSelection([], "a", selectable);
    const twice = toggleTrackSelection(once, "a", selectable);
    expect(twice).toEqual([]);
  });

  it("refuses to let an ineligible track enter state", () => {
    expect(toggleTrackSelection(["a"], "z", selectable)).toEqual(["a"]);
  });

  it("does not mutate the input", () => {
    const original = ["a"];
    toggleTrackSelection(original, "b", selectable);
    expect(original).toEqual(["a"]);
  });

  it("keeps selection tied to identity, not position", () => {
    const ids = toggleTrackSelection([], "b", selectable);
    // The album is reordered in Sanity; the selection still names track "b".
    const reordered = [sellable("c"), sellable("b"), sellable("a")];
    expect(summarizeSelection(reordered, ids).count).toBe(1);
    expect(reordered.filter((t) => ids.includes(t.id)).map((t) => t.id)).toEqual(["b"]);
  });
});

describe("buildTrackCheckoutPayload", () => {
  it("sends one selected track", () => {
    expect(buildTrackCheckoutPayload("the-long-room", ["t01"])).toEqual({
      albumSlug: "the-long-room",
      selectedTrackIds: ["t01"],
    });
  });

  it("sends several selected tracks", () => {
    expect(buildTrackCheckoutPayload("the-long-room", ["t01", "t02"])).toEqual({
      albumSlug: "the-long-room",
      selectedTrackIds: ["t01", "t02"],
    });
  });

  it("sends the album slug and track ids and nothing else", () => {
    const payload = buildTrackCheckoutPayload("the-long-room", ["t01"]);
    expect(Object.keys(payload).sort()).toEqual(["albumSlug", "selectedTrackIds"]);
  });

  it("carries no price, total, currency, Stripe identifier, quantity, or redirect", () => {
    const serialized = JSON.stringify(buildTrackCheckoutPayload("the-long-room", ["t01", "t02"]));

    for (const forbidden of [
      "price",
      "prod_",
      "amount",
      "total",
      "currency",
      "quantity",
      "http",
      "albums/",
      ".flac",
    ]) {
      expect(serialized).not.toContain(forbidden);
    }
  });

  it("copies the ids so later selection changes cannot mutate a sent body", () => {
    const ids = ["t01"];
    const payload = buildTrackCheckoutPayload("the-long-room", ids);
    ids.push("t02");
    expect(payload.selectedTrackIds).toEqual(["t01"]);
  });
});

describe("summarizeSelection", () => {
  const tracks = [sellable("a", 149), sellable("b", 199), sellable("c", 129)];

  it("reports nothing selected", () => {
    const summary = summarizeSelection(tracks, []);
    expect(summary).toMatchObject({ count: 0, totalUnitAmount: null, totalDisplay: null });
  });

  it("totals one track", () => {
    expect(summarizeSelection(tracks, ["b"])).toMatchObject({
      count: 1,
      totalUnitAmount: 199,
      totalDisplay: "$1.99",
      currency: "usd",
    });
  });

  it("totals several tracks in integer minor units", () => {
    expect(summarizeSelection(tracks, ["a", "b", "c"])).toMatchObject({
      count: 3,
      totalUnitAmount: 477,
      totalDisplay: "$4.77",
    });
  });

  it("shows no total rather than a wrong one when a price is missing", () => {
    const withUnpriced = [...tracks, track("d", { displayUnitAmount: undefined })];
    const summary = summarizeSelection(withUnpriced, ["a", "d"]);

    expect(summary.totalUnitAmount).toBeNull();
    expect(summary.totalDisplay).toBeNull();
  });

  it("refuses to total a mixed-currency selection", () => {
    const mixed = [sellable("a"), track("b", { displayCurrency: "eur" })];
    const summary = summarizeSelection(mixed, ["a", "b"]);

    expect(summary.mixedCurrency).toBe(true);
    expect(summary.totalUnitAmount).toBeNull();
  });
});
