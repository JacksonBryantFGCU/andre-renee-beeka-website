import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RawSanityTrackCommerce } from "../track-sanity-mapping";

const { fetchMock, isSanityConfiguredMock, getCommerceConfigStatusMock } = vi.hoisted(() => ({
  fetchMock: vi.fn(),
  isSanityConfiguredMock: vi.fn(() => true),
  getCommerceConfigStatusMock: vi.fn(() => "foundationConfigured"),
}));

vi.mock("../../sanity/lib/env-check", () => ({ isSanityConfigured: isSanityConfiguredMock }));
vi.mock("../../sanity/lib/client", () => ({ client: { fetch: fetchMock } }));
vi.mock("../env", () => ({ getCommerceConfigStatus: getCommerceConfigStatusMock }));

import { getTrustedTrackCommerce, resolveTrustedTrackSelection } from "../track-lookup-core";

function track(overrides: Partial<RawSanityTrackCommerce> = {}): RawSanityTrackCommerce {
  return {
    id: "first-track",
    trackNumber: 1,
    title: "First Track",
    individualSaleEnabled: true,
    stripePriceId: "price_123ABC",
    stripeProductId: "prod_123ABC",
    unitAmount: 149,
    currency: "usd",
    r2ObjectKey: "albums/the-long-room/tracks/01-first-track.flac",
    downloadFilename: "01 - First Track.flac",
    contentType: "audio/flac",
    approxFileSizeBytes: 24_000_000,
    downloadEnabled: true,
    commerceVerificationStatus: "verified",
    ...overrides,
  };
}

/** Three sellable tracks, in album order. */
function album(tracks: RawSanityTrackCommerce[] = []) {
  return { _id: "album-1", slug: "the-long-room", tracks };
}

const threeTracks = [
  track({ id: "a", trackNumber: 1, unitAmount: 149 }),
  track({ id: "b", trackNumber: 2, unitAmount: 199 }),
  track({ id: "c", trackNumber: 3, unitAmount: 129 }),
];

beforeEach(() => {
  fetchMock.mockReset();
  isSanityConfiguredMock.mockReturnValue(true);
  getCommerceConfigStatusMock.mockReturnValue("foundationConfigured");
});

describe("getTrustedTrackCommerce", () => {
  it("returns the trusted configuration for a ready track", async () => {
    fetchMock.mockResolvedValue(album([track()]));

    const result = await getTrustedTrackCommerce("the-long-room", "first-track");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.lookup.albumSlug).toBe("the-long-room");
    expect(result.lookup.trackId).toBe("first-track");
    expect(result.lookup.price?.priceId).toBe("price_123ABC");
    expect(result.lookup.audio?.objectKey).toBe(
      "albums/the-long-room/tracks/01-first-track.flac",
    );
  });

  it.each([
    ["a malformed album slug", "Not A Slug", "first-track", "invalidAlbumSlug"],
    ["a malformed track id", "the-long-room", "../../etc/passwd", "invalidTrackId"],
  ])("rejects %s without querying Sanity", async (_label, slug, id, reason) => {
    const result = await getTrustedTrackCommerce(slug, id);
    expect(result).toEqual({ ok: false, reason });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails closed when Sanity is unconfigured", async () => {
    isSanityConfiguredMock.mockReturnValue(false);
    const result = await getTrustedTrackCommerce("the-long-room", "first-track");
    expect(result).toEqual({ ok: false, reason: "sanityUnconfigured" });
  });

  it("reports an unknown album and an unknown track distinctly", async () => {
    fetchMock.mockResolvedValueOnce(null);
    expect(await getTrustedTrackCommerce("the-long-room", "first-track")).toEqual({
      ok: false,
      reason: "albumNotFound",
    });

    fetchMock.mockResolvedValueOnce(album([track()]));
    expect(await getTrustedTrackCommerce("the-long-room", "other-track")).toEqual({
      ok: false,
      reason: "trackNotFound",
    });
  });

  it("refuses a duplicated track id", async () => {
    fetchMock.mockResolvedValue(album([track(), track({ trackNumber: 2 })]));
    expect(await getTrustedTrackCommerce("the-long-room", "first-track")).toEqual({
      ok: false,
      reason: "duplicateTrackId",
    });
  });

  it("refuses a track that is not test-ready, and says which category failed", async () => {
    fetchMock.mockResolvedValue(album([track({ downloadEnabled: false })]));
    expect(await getTrustedTrackCommerce("the-long-room", "first-track")).toEqual({
      ok: false,
      reason: "notReady",
      readinessReason: "downloadDisabled",
    });
  });

  it("refuses a track that is not offered individually", async () => {
    fetchMock.mockResolvedValue(album([track({ individualSaleEnabled: false })]));
    const result = await getTrustedTrackCommerce("the-long-room", "first-track");
    expect(result).toMatchObject({ ok: false, readinessReason: "individualSaleDisabled" });
  });

  it("makes no Stripe or R2 call", async () => {
    fetchMock.mockResolvedValue(album([track()]));
    await getTrustedTrackCommerce("the-long-room", "first-track");
    // Only the single published-content read.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("resolveTrustedTrackSelection", () => {
  it("resolves a single selected track", async () => {
    fetchMock.mockResolvedValue(album(threeTracks));

    const result = await resolveTrustedTrackSelection("the-long-room", ["b"]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.selection.tracks.map((t) => t.trackId)).toEqual(["b"]);
    expect(result.selection.totalUnitAmount).toBe(199);
    expect(result.selection.currency).toBe("usd");
  });

  it("totals several tracks in integer minor units", async () => {
    fetchMock.mockResolvedValue(album(threeTracks));

    const result = await resolveTrustedTrackSelection("the-long-room", ["a", "b", "c"]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.selection.totalUnitAmount).toBe(477);
    expect(Number.isSafeInteger(result.selection.totalUnitAmount)).toBe(true);
  });

  it("returns tracks in album order, not request order", async () => {
    fetchMock.mockResolvedValue(album(threeTracks));

    const result = await resolveTrustedTrackSelection("the-long-room", ["c", "a", "b"]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.selection.tracks.map((t) => t.trackId)).toEqual(["a", "b", "c"]);
  });

  it.each([
    ["an empty selection", [] as string[], "emptySelection"],
    ["duplicate requested ids", ["a", "a"], "duplicateSelection"],
    ["a malformed track id", ["a", "NOT VALID"], "invalidTrackId"],
  ])("refuses %s", async (_label, ids, reason) => {
    fetchMock.mockResolvedValue(album(threeTracks));
    expect(await resolveTrustedTrackSelection("the-long-room", ids)).toEqual({ ok: false, reason });
  });

  it("refuses more than the maximum selectable tracks without querying Sanity", async () => {
    const ids = Array.from({ length: 26 }, (_unused, index) => `t${index}`);
    expect(await resolveTrustedTrackSelection("the-long-room", ids)).toEqual({
      ok: false,
      reason: "tooManyTracks",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("accepts exactly the maximum", async () => {
    const many = Array.from({ length: 25 }, (_unused, index) =>
      track({ id: `t${index}`, trackNumber: index + 1, unitAmount: 100 }),
    );
    fetchMock.mockResolvedValue(album(many));

    const result = await resolveTrustedTrackSelection(
      "the-long-room",
      many.map((t) => t.id!),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.selection.totalUnitAmount).toBe(2500);
  });

  it("refuses an unknown track rather than silently dropping it", async () => {
    fetchMock.mockResolvedValue(album(threeTracks));
    expect(await resolveTrustedTrackSelection("the-long-room", ["a", "nope"])).toEqual({
      ok: false,
      reason: "trackNotFound",
    });
  });

  it("refuses the whole selection when one track is unavailable", async () => {
    fetchMock.mockResolvedValue(
      album([threeTracks[0], track({ id: "b", trackNumber: 2, individualSaleEnabled: false })]),
    );

    expect(await resolveTrustedTrackSelection("the-long-room", ["a", "b"])).toEqual({
      ok: false,
      reason: "trackNotReady",
      readinessReason: "individualSaleDisabled",
    });
  });

  // While USD is the only supported currency, a foreign-priced track is
  // stopped one step earlier — by per-track currency validation — so the
  // selection-level `mixedCurrency` guard is a second line of defense that
  // becomes reachable the day a second currency is supported. This asserts
  // the behavior that actually happens today rather than pretending
  // otherwise.
  it("refuses a selection containing a foreign-currency track", async () => {
    fetchMock.mockResolvedValue(
      album([threeTracks[0], track({ id: "b", trackNumber: 2, currency: "eur" })]),
    );

    expect(await resolveTrustedTrackSelection("the-long-room", ["a", "b"])).toEqual({
      ok: false,
      reason: "trackNotReady",
      readinessReason: "invalidCurrency",
    });
  });

  it("refuses an unsafe total", async () => {
    fetchMock.mockResolvedValue(
      album([
        track({ id: "a", trackNumber: 1, unitAmount: Number.MAX_SAFE_INTEGER }),
        track({ id: "b", trackNumber: 2, unitAmount: Number.MAX_SAFE_INTEGER }),
      ]),
    );

    expect(await resolveTrustedTrackSelection("the-long-room", ["a", "b"])).toEqual({
      ok: false,
      reason: "unsafeTotal",
    });
  });

  it("fails closed on an unknown album and on unconfigured Sanity", async () => {
    fetchMock.mockResolvedValueOnce(null);
    expect(await resolveTrustedTrackSelection("the-long-room", ["a"])).toEqual({
      ok: false,
      reason: "albumNotFound",
    });

    isSanityConfiguredMock.mockReturnValue(false);
    expect(await resolveTrustedTrackSelection("the-long-room", ["a"])).toEqual({
      ok: false,
      reason: "sanityUnconfigured",
    });
  });

  it("accepts no caller-supplied price and echoes none back", async () => {
    fetchMock.mockResolvedValue(album(threeTracks));

    // A caller trying to smuggle a price alongside the ids gets nowhere: the
    // signature takes ids only, and the total is recomputed from content.
    const result = await resolveTrustedTrackSelection("the-long-room", ["a"]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.selection.totalUnitAmount).toBe(149);
  });

  it("is not ready when the commerce environment is unconfigured", async () => {
    getCommerceConfigStatusMock.mockReturnValue("unconfigured");
    fetchMock.mockResolvedValue(album(threeTracks));

    expect(await resolveTrustedTrackSelection("the-long-room", ["a"])).toEqual({
      ok: false,
      reason: "trackNotReady",
      readinessReason: "commerceNotConfigured",
    });
  });
});
