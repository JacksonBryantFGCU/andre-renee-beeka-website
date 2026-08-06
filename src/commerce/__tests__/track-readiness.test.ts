import { describe, expect, it } from "vitest";
import { findDuplicateTrackIds, resolveTrackCommerceReadiness } from "../track-readiness";
import {
  mapSanityTrackToTrustedCommerce,
  toPublicTrackCommerce,
  type RawSanityTrackCommerce,
} from "../track-sanity-mapping";
import type { TrustedTrackCommerce } from "../track-types";

/** A fully configured, verified FLAC single — the only shape that sells. */
function validTrack(overrides: Partial<TrustedTrackCommerce> = {}): TrustedTrackCommerce {
  return {
    trackId: "first-track",
    trackNumber: 1,
    title: "First Track",
    individualSaleEnabled: true,
    price: { priceId: "price_123ABC", productId: "prod_123ABC", unitAmount: 149, currency: "usd" },
    audio: {
      objectKey: "albums/the-long-room/tracks/01-first-track.flac",
      downloadFilename: "01 - First Track.flac",
      contentType: "audio/flac",
      approxFileSizeBytes: 24_000_000,
      downloadEnabled: true,
    },
    verificationStatus: "verified",
    ...overrides,
  };
}

function withAudio(overrides: Partial<NonNullable<TrustedTrackCommerce["audio"]>>) {
  const base = validTrack();
  return validTrack({ audio: { ...base.audio!, ...overrides } });
}

function withPrice(overrides: Partial<NonNullable<TrustedTrackCommerce["price"]>>) {
  const base = validTrack();
  return validTrack({ price: { ...base.price!, ...overrides } });
}

describe("resolveTrackCommerceReadiness", () => {
  it("accepts a fully configured FLAC track", () => {
    expect(resolveTrackCommerceReadiness(validTrack())).toEqual({
      state: "testReady",
      reason: "none",
    });
  });

  it("accepts a fully configured MP3 track", () => {
    const track = withAudio({
      objectKey: "albums/the-long-room/tracks/01-first-track.mp3",
      downloadFilename: "01 - First Track.mp3",
      contentType: "audio/mpeg",
    });
    expect(resolveTrackCommerceReadiness(track).state).toBe("testReady");
  });

  it("never reaches liveReady — live activation does not exist", () => {
    expect(resolveTrackCommerceReadiness(validTrack()).state).not.toBe("liveReady");
  });

  /* --- Identity ---------------------------------------------------------- */

  it("refuses a track with no stable ID", () => {
    expect(resolveTrackCommerceReadiness(validTrack({ trackId: "" }))).toEqual({
      state: "invalid",
      reason: "missingTrackId",
    });
  });

  it("refuses an ID that is not slug-shaped", () => {
    expect(resolveTrackCommerceReadiness(validTrack({ trackId: "First Track!" })).reason).toBe(
      "missingTrackId",
    );
  });

  it("refuses a duplicated ID even when everything else is valid", () => {
    expect(resolveTrackCommerceReadiness(validTrack(), { duplicateTrackId: true })).toEqual({
      state: "invalid",
      reason: "duplicateTrackId",
    });
  });

  it("checks identity before intent, so a broken ID is reported even when sales are off", () => {
    const track = validTrack({ trackId: "", individualSaleEnabled: false });
    expect(resolveTrackCommerceReadiness(track).reason).toBe("missingTrackId");
  });

  /* --- Intent and environment -------------------------------------------- */

  it("reports a track that is simply not sold individually", () => {
    expect(resolveTrackCommerceReadiness(validTrack({ individualSaleEnabled: false }))).toEqual({
      state: "unavailable",
      reason: "individualSaleDisabled",
    });
  });

  it("is not testReady when the Stripe/R2 environment is unconfigured", () => {
    expect(
      resolveTrackCommerceReadiness(validTrack(), { commerceEnvConfigured: false }),
    ).toEqual({ state: "incomplete", reason: "commerceNotConfigured" });
  });

  /* --- Price -------------------------------------------------------------- */

  it("treats a missing price as incomplete, not invalid", () => {
    expect(resolveTrackCommerceReadiness(validTrack({ price: undefined }))).toEqual({
      state: "incomplete",
      reason: "missingPrice",
    });
  });

  it("rejects a malformed Stripe Price ID", () => {
    expect(resolveTrackCommerceReadiness(withPrice({ priceId: "prod_123" }))).toEqual({
      state: "invalid",
      reason: "invalidPrice",
    });
  });

  it("distinguishes a missing amount from an invalid one", () => {
    expect(resolveTrackCommerceReadiness(withPrice({ unitAmount: 0 })).reason).toBe("missingAmount");
    expect(resolveTrackCommerceReadiness(withPrice({ unitAmount: 1.5 })).reason).toBe("invalidAmount");
    expect(resolveTrackCommerceReadiness(withPrice({ unitAmount: -149 })).reason).toBe("invalidAmount");
  });

  it("distinguishes a missing currency from an unsupported one", () => {
    expect(resolveTrackCommerceReadiness(withPrice({ currency: "" })).reason).toBe("missingCurrency");
    expect(resolveTrackCommerceReadiness(withPrice({ currency: "eur" }))).toEqual({
      state: "invalid",
      reason: "invalidCurrency",
    });
  });

  /* --- Private audio object ---------------------------------------------- */

  it("treats a missing audio configuration as incomplete", () => {
    expect(resolveTrackCommerceReadiness(validTrack({ audio: undefined })).reason).toBe(
      "missingObjectKey",
    );
  });

  it.each([
    ["a leading slash", "/albums/the-long-room/tracks/01.flac"],
    ["a backslash", "albums\\the-long-room\\tracks\\01.flac"],
    ["path traversal", "albums/../../etc/passwd"],
    ["an absolute URL", "https://cdn.example.com/01.flac"],
  ])("rejects an object key with %s", (_label, objectKey) => {
    expect(resolveTrackCommerceReadiness(withAudio({ objectKey }))).toEqual({
      state: "invalid",
      reason: "invalidObjectKey",
    });
  });

  it("distinguishes a missing filename from an unsafe one", () => {
    expect(resolveTrackCommerceReadiness(withAudio({ downloadFilename: "" })).reason).toBe(
      "missingFilename",
    );
    expect(
      resolveTrackCommerceReadiness(withAudio({ downloadFilename: 'evil"; rm -rf .flac' })),
    ).toEqual({ state: "invalid", reason: "invalidFilename" });
  });

  it("rejects an unsupported paid audio type", () => {
    const track = withAudio({
      downloadFilename: "01 - First Track.zip",
      contentType: "application/zip",
    });
    expect(resolveTrackCommerceReadiness(track)).toEqual({
      state: "invalid",
      reason: "unsupportedAudioType",
    });
  });

  it("rejects a filename whose extension disagrees with the audio type", () => {
    expect(
      resolveTrackCommerceReadiness(withAudio({ downloadFilename: "01 - First Track.mp3" })),
    ).toEqual({ state: "invalid", reason: "extensionTypeMismatch" });
  });

  it("accepts an omitted file size but rejects an implausible one", () => {
    expect(
      resolveTrackCommerceReadiness(withAudio({ approxFileSizeBytes: undefined })).state,
    ).toBe("testReady");
    expect(resolveTrackCommerceReadiness(withAudio({ approxFileSizeBytes: 0 })).reason).toBe(
      "invalidFileSize",
    );
    expect(resolveTrackCommerceReadiness(withAudio({ approxFileSizeBytes: -5 })).reason).toBe(
      "invalidFileSize",
    );
    expect(
      resolveTrackCommerceReadiness(withAudio({ approxFileSizeBytes: 50 * 1024 * 1024 * 1024 }))
        .reason,
    ).toBe("invalidFileSize");
  });

  it("refuses to sell a track whose download is switched off", () => {
    expect(resolveTrackCommerceReadiness(withAudio({ downloadEnabled: false }))).toEqual({
      state: "incomplete",
      reason: "downloadDisabled",
    });
  });

  it("refuses to sell an unverified configuration", () => {
    expect(
      resolveTrackCommerceReadiness(validTrack({ verificationStatus: "unverified" })),
    ).toEqual({ state: "incomplete", reason: "unverified" });
  });

  it("never leaks a private value through its reason", () => {
    const track = withAudio({ objectKey: "albums/secret/tracks/unreleased-master.flac" });
    const readiness = resolveTrackCommerceReadiness(
      validTrack({ ...track, price: { ...track.price!, priceId: "nope" } }),
    );
    expect(JSON.stringify(readiness)).not.toContain("unreleased-master");
    expect(JSON.stringify(readiness)).not.toContain("nope");
  });
});

describe("findDuplicateTrackIds", () => {
  it("finds nothing in a unique list", () => {
    expect(findDuplicateTrackIds(["t01", "t02", "t03"]).size).toBe(0);
  });

  it("reports each repeated id once, ignoring empties", () => {
    expect([...findDuplicateTrackIds(["t01", "t02", "t01", "", "", "t02", "t02"])]).toEqual([
      "t01",
      "t02",
    ]);
  });
});

describe("stable identity across editorial changes", () => {
  const raw = (overrides: Partial<RawSanityTrackCommerce> = {}): RawSanityTrackCommerce => ({
    id: "first-track",
    trackNumber: 1,
    title: "First Track",
    individualSaleEnabled: true,
    stripePriceId: "price_123ABC",
    stripeProductId: null,
    unitAmount: 149,
    currency: "USD",
    r2ObjectKey: "albums/the-long-room/tracks/01-first-track.flac",
    downloadFilename: "01 - First Track.flac",
    contentType: "audio/flac",
    approxFileSizeBytes: 24_000_000,
    downloadEnabled: true,
    commerceVerificationStatus: "verified",
    ...overrides,
  });

  it("keeps the same identity when the track is retitled, renumbered, and its preview replaced", () => {
    const before = mapSanityTrackToTrustedCommerce(raw());
    const after = mapSanityTrackToTrustedCommerce(
      raw({ title: "A Completely New Title", trackNumber: 9 }),
    );

    expect(after.trackId).toBe(before.trackId);
    expect(resolveTrackCommerceReadiness(after).state).toBe("testReady");
  });

  it("keeps purchase mapping intact when tracks are reordered", () => {
    const ordered = [raw({ id: "a", trackNumber: 1 }), raw({ id: "b", trackNumber: 2 })];
    const reordered = [raw({ id: "b", trackNumber: 1 }), raw({ id: "a", trackNumber: 2 })];

    const find = (list: RawSanityTrackCommerce[], id: string) =>
      mapSanityTrackToTrustedCommerce(list.find((t) => t.id === id)!);

    expect(find(reordered, "a").trackId).toBe(find(ordered, "a").trackId);
    expect(find(reordered, "b").trackId).toBe(find(ordered, "b").trackId);
  });

  it("normalizes currency case on the way in", () => {
    expect(mapSanityTrackToTrustedCommerce(raw()).price?.currency).toBe("usd");
  });
});

describe("public/private contract separation", () => {
  const trusted = validTrack();
  const publicView = toPublicTrackCommerce(trusted, resolveTrackCommerceReadiness(trusted));

  it("exposes only display fields", () => {
    expect(Object.keys(publicView).sort()).toEqual([
      "displayCurrency",
      "displayPrice",
      "displayUnitAmount",
      "individuallyPurchasable",
      "readiness",
    ]);
  });

  it("carries no Stripe identifier, object key, filename, content type, or size", () => {
    const serialized = JSON.stringify(publicView);
    expect(serialized).not.toContain("price_");
    expect(serialized).not.toContain("prod_");
    expect(serialized).not.toContain("albums/");
    expect(serialized).not.toContain(".flac");
    expect(serialized).not.toContain("audio/");
    expect(serialized).not.toContain("24000000");
  });

  it("formats the display price from minor units", () => {
    expect(publicView.displayUnitAmount).toBe(149);
    expect(publicView.displayPrice).toBe("$1.49");
  });

  it("omits the price entirely rather than showing zero when it is unconfigured", () => {
    const unpriced = validTrack({ price: undefined });
    const view = toPublicTrackCommerce(unpriced, resolveTrackCommerceReadiness(unpriced));

    expect(view.displayUnitAmount).toBeUndefined();
    expect(view.displayPrice).toBeUndefined();
    expect(view.displayCurrency).toBeUndefined();
  });

  it("omits the price when the currency is unsupported", () => {
    const track = withPrice({ currency: "eur" });
    const view = toPublicTrackCommerce(track, resolveTrackCommerceReadiness(track));
    expect(view.displayPrice).toBeUndefined();
  });
});
