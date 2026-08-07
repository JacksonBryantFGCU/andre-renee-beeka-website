import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyTrackCheckoutSessionMock, getTrustedAlbumTrackCommerceMock, getObjectMetadataMock } =
  vi.hoisted(() => ({
    verifyTrackCheckoutSessionMock: vi.fn(),
    getTrustedAlbumTrackCommerceMock: vi.fn(),
    getObjectMetadataMock: vi.fn(),
  }));

vi.mock("../track-session-verifier", () => ({
  verifyTrackCheckoutSession: verifyTrackCheckoutSessionMock,
}));
vi.mock("../track-lookup", () => ({
  getTrustedAlbumTrackCommerce: getTrustedAlbumTrackCommerceMock,
}));
vi.mock("../r2", () => ({ getObjectMetadata: getObjectMetadataMock }));

import { authorizePurchasedTrackDownload } from "../track-download-authorization";

const SESSION_ID = "cs_test_abc123";

function purchasedTrack(trackId: string, trackNumber: number, historicalPrice = false) {
  return {
    trackId,
    title: `Track ${trackId}`,
    trackNumber,
    amountSubtotal: 149,
    currency: "usd",
    historicalPrice,
  };
}

function paidSession(trackIds = ["t01", "t02"]) {
  return {
    outcome: "validPaidTracks" as const,
    albumSlug: "the-long-room",
    tracks: trackIds.map((id, index) => purchasedTrack(id, index + 1)),
    amountTotal: 149 * trackIds.length,
    currency: "usd",
  };
}

/**
 * `audio` is pulled out of `overrides` and merged separately, so a partial
 * audio override (e.g. `{ downloadEnabled: false }`) patches the default
 * config rather than replacing it wholesale.
 */
function currentTrack(trackId: string, overrides: Record<string, unknown> = {}) {
  const { audio: audioOverrides, ...rest } = overrides;

  return {
    trackId,
    trackNumber: 1,
    title: `Track ${trackId}`,
    individualSaleEnabled: true,
    price: { priceId: `price_${trackId}`, unitAmount: 149, currency: "usd" },
    verificationStatus: "verified" as const,
    albumId: "album-1",
    albumSlug: "the-long-room",
    ...rest,
    audio: {
      objectKey: `albums/the-long-room/tracks/${trackId}.mp3`,
      downloadFilename: `${trackId}.mp3`,
      contentType: "audio/mpeg",
      approxFileSizeBytes: 481_532,
      downloadEnabled: true,
      ...((audioOverrides as Record<string, unknown>) ?? {}),
    },
  };
}

function albumTracks(tracks = [currentTrack("t01"), currentTrack("t02")]) {
  return { ok: true as const, albumId: "album-1", albumSlug: "the-long-room", tracks };
}

const goodMetadata = { ok: true as const, contentLength: 481_532, contentType: "audio/mpeg" };

beforeEach(() => {
  verifyTrackCheckoutSessionMock.mockReset();
  getTrustedAlbumTrackCommerceMock.mockReset();
  getObjectMetadataMock.mockReset();

  verifyTrackCheckoutSessionMock.mockResolvedValue(paidSession());
  getTrustedAlbumTrackCommerceMock.mockResolvedValue(albumTracks());
  getObjectMetadataMock.mockResolvedValue(goodMetadata);
});

describe("authorizePurchasedTrackDownload — success", () => {
  it("authorizes a purchased track from a paid single-track session", async () => {
    verifyTrackCheckoutSessionMock.mockResolvedValue(paidSession(["t01"]));

    expect(await authorizePurchasedTrackDownload(SESSION_ID, "t01")).toEqual({
      ok: true,
      albumSlug: "the-long-room",
      trackId: "t01",
      objectKey: "albums/the-long-room/tracks/t01.mp3",
      downloadFilename: "t01.mp3",
      contentType: "audio/mpeg",
    });
  });

  it("authorizes each track of a paid multi-track session independently", async () => {
    const first = await authorizePurchasedTrackDownload(SESSION_ID, "t01");
    const second = await authorizePurchasedTrackDownload(SESSION_ID, "t02");

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(first.trackId).toBe("t01");
    expect(second.trackId).toBe("t02");
    expect(first.objectKey).not.toBe(second.objectKey);
  });

  it("re-verifies from scratch on every call — no caching of a prior authorization", async () => {
    await authorizePurchasedTrackDownload(SESSION_ID, "t01");
    await authorizePurchasedTrackDownload(SESSION_ID, "t01");

    expect(verifyTrackCheckoutSessionMock).toHaveBeenCalledTimes(2);
    expect(getObjectMetadataMock).toHaveBeenCalledTimes(2);
  });
});

describe("authorizePurchasedTrackDownload — entitlement", () => {
  it("refuses a track that was not purchased in this session", async () => {
    verifyTrackCheckoutSessionMock.mockResolvedValue(paidSession(["t01"]));

    expect(await authorizePurchasedTrackDownload(SESSION_ID, "t02")).toEqual({
      ok: false,
      reason: "trackNotPurchased",
    });
    // Fails before any content or R2 work.
    expect(getObjectMetadataMock).not.toHaveBeenCalled();
  });

  it("refuses a track from a different album", async () => {
    verifyTrackCheckoutSessionMock.mockResolvedValue(paidSession(["t01"]));
    expect(await authorizePurchasedTrackDownload(SESSION_ID, "other-album-track")).toMatchObject({
      ok: false,
      reason: "trackNotPurchased",
    });
  });

  it.each([
    ["a full-album session", "wrongPurchaseKind", "wrongPurchaseKind"],
    ["a non-payment session", "wrongMode", "wrongPurchaseKind"],
    ["an unpaid session", "validUnpaidTracks", "unpaid"],
    ["an expired session", "expired", "expiredUnpaid"],
    ["a nonexistent session", "notFound", "sessionNotFound"],
    ["a live-mode session", "liveModeRejected", "sessionUnverifiable"],
    ["an unknown price", "unknownPrice", "sessionUnverifiable"],
    ["a duplicate line item", "duplicateLineItem", "sessionUnverifiable"],
    ["a bad quantity", "invalidQuantity", "sessionUnverifiable"],
    ["an amount mismatch", "amountMismatch", "sessionUnverifiable"],
    ["a transient Stripe failure", "stripeUnavailable", "stripeUnavailable"],
  ])("refuses %s", async (_label, outcome, reason) => {
    verifyTrackCheckoutSessionMock.mockResolvedValue({ outcome, albumSlug: "the-long-room" });

    expect(await authorizePurchasedTrackDownload(SESSION_ID, "t01")).toEqual({ ok: false, reason });
    expect(getObjectMetadataMock).not.toHaveBeenCalled();
  });

  it.each([
    ["a malformed session id", "nope", "t01", "invalidSessionId"],
    ["a malformed track id", SESSION_ID, "../../etc", "invalidTrackId"],
  ])("rejects %s without calling Stripe", async (_label, session, track, reason) => {
    expect(await authorizePurchasedTrackDownload(session, track)).toEqual({ ok: false, reason });
    expect(verifyTrackCheckoutSessionMock).not.toHaveBeenCalled();
  });
});

describe("authorizePurchasedTrackDownload — current fulfillment policy", () => {
  it("still delivers after the track's display Price changed", async () => {
    verifyTrackCheckoutSessionMock.mockResolvedValue({
      ...paidSession(["t01"]),
      tracks: [purchasedTrack("t01", 1, /* historicalPrice */ true)],
    });
    getTrustedAlbumTrackCommerceMock.mockResolvedValue(
      albumTracks([currentTrack("t01", { price: { priceId: "price_new", unitAmount: 999, currency: "usd" } })]),
    );

    expect((await authorizePurchasedTrackDownload(SESSION_ID, "t01")).ok).toBe(true);
  });

  it("still delivers after the track was retitled", async () => {
    getTrustedAlbumTrackCommerceMock.mockResolvedValue(
      albumTracks([currentTrack("t01", { title: "A Totally New Title" }), currentTrack("t02")]),
    );
    expect((await authorizePurchasedTrackDownload(SESSION_ID, "t01")).ok).toBe(true);
  });

  it("still delivers after the album was reordered", async () => {
    getTrustedAlbumTrackCommerceMock.mockResolvedValue(
      albumTracks([currentTrack("t02"), currentTrack("t01")]),
    );
    expect((await authorizePurchasedTrackDownload(SESSION_ID, "t01")).ok).toBe(true);
  });

  it("still delivers after individual sale was switched off — a past purchase is not confiscated", async () => {
    getTrustedAlbumTrackCommerceMock.mockResolvedValue(
      albumTracks([currentTrack("t01", { individualSaleEnabled: false })]),
    );
    expect((await authorizePurchasedTrackDownload(SESSION_ID, "t01")).ok).toBe(true);
  });

  it("blocks when download is disabled", async () => {
    getTrustedAlbumTrackCommerceMock.mockResolvedValue(
      albumTracks([currentTrack("t01", { audio: { downloadEnabled: false } })]),
    );
    expect(await authorizePurchasedTrackDownload(SESSION_ID, "t01")).toEqual({
      ok: false,
      reason: "downloadDisabled",
    });
  });

  it("blocks when commerce verification has been withdrawn", async () => {
    getTrustedAlbumTrackCommerceMock.mockResolvedValue(
      albumTracks([currentTrack("t01", { verificationStatus: "unverified" })]),
    );
    expect(await authorizePurchasedTrackDownload(SESSION_ID, "t01")).toEqual({
      ok: false,
      reason: "unverifiedCommerce",
    });
  });

  it("blocks when the track's stable ID changed or it was removed", async () => {
    getTrustedAlbumTrackCommerceMock.mockResolvedValue(albumTracks([currentTrack("t99")]));
    expect(await authorizePurchasedTrackDownload(SESSION_ID, "t01")).toEqual({
      ok: false,
      reason: "trackUnavailable",
    });
  });

  it("blocks when the album is gone or the CMS is unreachable", async () => {
    getTrustedAlbumTrackCommerceMock.mockResolvedValue({ ok: false, reason: "albumNotFound" });
    expect(await authorizePurchasedTrackDownload(SESSION_ID, "t01")).toEqual({
      ok: false,
      reason: "albumUnavailable",
    });
  });

  it("blocks when the private audio configuration is missing", async () => {
    const withoutAudio = { ...currentTrack("t01") } as Partial<ReturnType<typeof currentTrack>>;
    delete withoutAudio.audio;
    getTrustedAlbumTrackCommerceMock.mockResolvedValue(
      albumTracks([withoutAudio as ReturnType<typeof currentTrack>]),
    );
    expect(await authorizePurchasedTrackDownload(SESSION_ID, "t01")).toEqual({
      ok: false,
      reason: "fulfillmentMisconfigured",
    });
  });

  it.each([
    ["an unsafe object key", { objectKey: "albums/the-long-room/tracks/../../secret.mp3" }],
    ["an unsafe filename", { downloadFilename: 'evil"; rm -rf .mp3' }],
    ["an unsupported audio type", { contentType: "application/zip", downloadFilename: "t01.zip" }],
    ["an extension that disagrees with the type", { downloadFilename: "t01.flac" }],
  ])("blocks %s", async (_label, audioOverrides) => {
    getTrustedAlbumTrackCommerceMock.mockResolvedValue(
      albumTracks([currentTrack("t01", { audio: audioOverrides })]),
    );
    expect(await authorizePurchasedTrackDownload(SESSION_ID, "t01")).toEqual({
      ok: false,
      reason: "fulfillmentMisconfigured",
    });
  });

  it.each([
    ["outside the album's track prefix", "albums/other-album/tracks/t01.mp3"],
    ["at the album root, beside the ZIP", "albums/the-long-room/t01.mp3"],
    ["in a wholly unrelated location", "private/t01.mp3"],
  ])("blocks an object key %s", async (_label, objectKey) => {
    getTrustedAlbumTrackCommerceMock.mockResolvedValue(
      albumTracks([currentTrack("t01", { audio: { objectKey } })]),
    );
    expect(await authorizePurchasedTrackDownload(SESSION_ID, "t01")).toEqual({
      ok: false,
      reason: "fulfillmentMisconfigured",
    });
    expect(getObjectMetadataMock).not.toHaveBeenCalled();
  });

  it("can never reach the full-album ZIP", async () => {
    getTrustedAlbumTrackCommerceMock.mockResolvedValue(
      albumTracks([
        currentTrack("t01", {
          audio: {
            objectKey: "albums/the-long-room/the-long-room-full-album.zip",
            downloadFilename: "the-long-room.zip",
            contentType: "application/zip",
          },
        }),
      ]),
    );
    expect((await authorizePurchasedTrackDownload(SESSION_ID, "t01")).ok).toBe(false);
  });
});

describe("authorizePurchasedTrackDownload — R2 verification", () => {
  it.each([
    ["a missing object", { ok: false, category: "notFound" }, "objectNotFound"],
    ["a forbidden object", { ok: false, category: "forbidden" }, "objectForbidden"],
    ["a network failure", { ok: false, category: "networkFailure" }, "r2Unavailable"],
    ["an unconfigured bucket", { ok: false, category: "notConfigured" }, "r2Unavailable"],
  ])("blocks on %s", async (_label, metadata, reason) => {
    getObjectMetadataMock.mockResolvedValue(metadata);
    expect(await authorizePurchasedTrackDownload(SESSION_ID, "t01")).toEqual({ ok: false, reason });
  });

  it.each([
    ["a zero-byte object", { ok: true, contentLength: 0, contentType: "audio/mpeg" }],
    ["an oversized object", { ok: true, contentLength: 2 * 1024 * 1024 * 1024, contentType: "audio/mpeg" }],
    ["a content-type mismatch", { ok: true, contentLength: 481_532, contentType: "audio/flac" }],
    ["a size mismatch against the recorded size", { ok: true, contentLength: 999, contentType: "audio/mpeg" }],
  ])("blocks on %s", async (_label, metadata) => {
    getObjectMetadataMock.mockResolvedValue(metadata);
    expect(await authorizePurchasedTrackDownload(SESSION_ID, "t01")).toEqual({
      ok: false,
      reason: "objectMetadataMismatch",
    });
  });

  it("accepts a replaced object when it still matches the current configuration", async () => {
    getTrustedAlbumTrackCommerceMock.mockResolvedValue(
      albumTracks([currentTrack("t01", { audio: { approxFileSizeBytes: 500_000 } })]),
    );
    getObjectMetadataMock.mockResolvedValue({
      ok: true,
      contentLength: 500_000,
      contentType: "audio/mpeg",
    });

    expect((await authorizePurchasedTrackDownload(SESSION_ID, "t01")).ok).toBe(true);
  });

  it("accepts an object whose size is not recorded in content", async () => {
    getTrustedAlbumTrackCommerceMock.mockResolvedValue(
      albumTracks([currentTrack("t01", { audio: { approxFileSizeBytes: undefined } })]),
    );
    expect((await authorizePurchasedTrackDownload(SESSION_ID, "t01")).ok).toBe(true);
  });

  it("never fetches the object body — HEAD metadata only", async () => {
    await authorizePurchasedTrackDownload(SESSION_ID, "t01");
    expect(getObjectMetadataMock).toHaveBeenCalledWith("albums/the-long-room/tracks/t01.mp3");
  });
});

describe("authorizePurchasedTrackDownload — leak safety", () => {
  it("returns no Stripe identifier or presigned URL in a failure", async () => {
    getObjectMetadataMock.mockResolvedValue({ ok: false, category: "notFound" });
    const serialized = JSON.stringify(await authorizePurchasedTrackDownload(SESSION_ID, "t01"));

    expect(serialized).not.toContain("price_");
    expect(serialized).not.toContain("prod_");
    expect(serialized).not.toContain("albums/");
    expect(serialized).not.toContain("http");
  });

  it("returns no Stripe identifier on success either", async () => {
    const result = await authorizePurchasedTrackDownload(SESSION_ID, "t01");
    const serialized = JSON.stringify(result);

    expect(serialized).not.toContain("price_");
    expect(serialized).not.toContain("prod_");
    expect(serialized).not.toContain(SESSION_ID);
  });
});
