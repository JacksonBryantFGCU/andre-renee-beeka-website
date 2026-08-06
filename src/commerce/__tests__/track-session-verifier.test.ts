import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CommerceConfigError } from "../errors";

const { getStripeClientMock, getTrustedAlbumTrackCommerceMock } = vi.hoisted(() => ({
  getStripeClientMock: vi.fn(),
  getTrustedAlbumTrackCommerceMock: vi.fn(),
}));

vi.mock("../stripe", () => ({ getStripeClient: getStripeClientMock }));
vi.mock("../track-lookup", () => ({
  getTrustedAlbumTrackCommerce: getTrustedAlbumTrackCommerceMock,
}));

import { verifyTrackCheckoutSession } from "../track-session-verifier";

const SESSION_ID = "cs_test_abc123";

function albumTrack(trackId: string, trackNumber: number, priceId: string) {
  return {
    trackId,
    trackNumber,
    title: `Track ${trackId}`,
    individualSaleEnabled: true,
    price: { priceId, productId: `prod_${trackId}`, unitAmount: 149, currency: "usd" },
    audio: {
      objectKey: `albums/the-long-room/tracks/${trackId}.flac`,
      downloadFilename: `${trackId}.flac`,
      contentType: "audio/flac",
      downloadEnabled: true,
    },
    verificationStatus: "verified" as const,
    albumId: "album-1",
    albumSlug: "the-long-room",
  };
}

const albumTracks = {
  ok: true as const,
  albumId: "album-1",
  albumSlug: "the-long-room",
  tracks: [albumTrack("t01", 1, "price_t01"), albumTrack("t02", 2, "price_t02")],
};

function lineItem(priceId: string, amount: number, overrides = {}) {
  return {
    quantity: 1,
    amount_subtotal: amount,
    price: { id: priceId, currency: "usd", unit_amount: amount, recurring: null },
    ...overrides,
  };
}

function session(overrides: Record<string, unknown> = {}) {
  const items = (overrides.line_items as { data: Array<{ amount_subtotal: number }> } | undefined)
    ?.data ?? [lineItem("price_t01", 149), lineItem("price_t02", 199)];
  const total = items.reduce((sum, item) => sum + item.amount_subtotal, 0);

  return {
    livemode: false,
    mode: "payment",
    status: "complete",
    payment_status: "paid",
    currency: "usd",
    amount_subtotal: total,
    amount_total: total,
    metadata: {
      purchaseKind: "tracks",
      albumSlug: "the-long-room",
      commerceSchemaVersion: "1",
      trackCount: String(items.length),
      trackIdsComplete: "true",
      trackIds: "t01,t02",
    },
    line_items: { data: items },
    ...overrides,
  };
}

function mockSession(value: unknown) {
  getStripeClientMock.mockReturnValue({
    checkout: { sessions: { retrieve: vi.fn().mockResolvedValue(value) } },
  });
}

beforeEach(() => {
  getStripeClientMock.mockReset();
  getTrustedAlbumTrackCommerceMock.mockReset();
  getTrustedAlbumTrackCommerceMock.mockResolvedValue(albumTracks);
});

describe("verifyTrackCheckoutSession", () => {
  it("verifies a paid multi-track session and itemizes it in album order", async () => {
    mockSession(session());

    const result = await verifyTrackCheckoutSession(SESSION_ID);

    expect(result).toEqual({
      outcome: "validPaidTracks",
      albumSlug: "the-long-room",
      amountTotal: 348,
      currency: "usd",
      tracks: [
        {
          trackId: "t01",
          title: "Track t01",
          trackNumber: 1,
          amountSubtotal: 149,
          currency: "usd",
          historicalPrice: false,
        },
        {
          trackId: "t02",
          title: "Track t02",
          trackNumber: 2,
          amountSubtotal: 199,
          currency: "usd",
          historicalPrice: false,
        },
      ],
    });
  });

  it("verifies a paid single-track session", async () => {
    mockSession(
      session({
        line_items: { data: [lineItem("price_t01", 149)] },
        metadata: {
          purchaseKind: "tracks",
          albumSlug: "the-long-room",
          trackCount: "1",
          trackIdsComplete: "true",
          trackIds: "t01",
        },
      }),
    );

    const result = await verifyTrackCheckoutSession(SESSION_ID);

    expect(result).toMatchObject({ outcome: "validPaidTracks", amountTotal: 149 });
    if (result.outcome !== "validPaidTracks") return;
    expect(result.tracks).toHaveLength(1);
  });

  it("returns an unpaid outcome without itemizing", async () => {
    mockSession(session({ payment_status: "unpaid" }));

    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({
      outcome: "validUnpaidTracks",
      albumSlug: "the-long-room",
      trackCount: 2,
    });
    expect(getTrustedAlbumTrackCommerceMock).not.toHaveBeenCalled();
  });

  it("reports an expired session", async () => {
    mockSession(session({ status: "expired" }));
    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({
      outcome: "expired",
      albumSlug: "the-long-room",
    });
  });

  /* --- Rejections -------------------------------------------------------- */

  it("rejects a malformed session id without calling Stripe", async () => {
    expect(await verifyTrackCheckoutSession("nope")).toEqual({ outcome: "invalidSessionId" });
    expect(getStripeClientMock).not.toHaveBeenCalled();
  });

  it("rejects a live-mode session", async () => {
    mockSession(session({ livemode: true }));
    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "liveModeRejected" });
  });

  it("rejects a non-payment mode session", async () => {
    mockSession(session({ mode: "subscription" }));
    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "wrongMode" });
  });

  it("rejects a full-album session as the wrong purchase kind", async () => {
    mockSession(session({ metadata: { albumSlug: "the-long-room", formatId: "digital" } }));
    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "wrongPurchaseKind" });
  });

  it("rejects a session whose declared track count disagrees with its line items", async () => {
    mockSession(session({ metadata: { ...session().metadata, trackCount: "5" } }));
    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "metadataMismatch" });
  });

  it("rejects a missing album slug", async () => {
    mockSession(session({ metadata: { purchaseKind: "tracks", trackCount: "2" } }));
    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "metadataMismatch" });
  });

  it("rejects a quantity other than one", async () => {
    mockSession(
      session({ line_items: { data: [lineItem("price_t01", 149, { quantity: 2 })] } }),
    );
    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "invalidQuantity" });
  });

  it("rejects a duplicated line item", async () => {
    mockSession(
      session({ line_items: { data: [lineItem("price_t01", 149), lineItem("price_t01", 149)] } }),
    );
    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "duplicateLineItem" });
  });

  it("rejects a recurring price", async () => {
    mockSession(
      session({
        line_items: {
          data: [
            lineItem("price_t01", 149, {
              price: { id: "price_t01", currency: "usd", unit_amount: 149, recurring: { interval: "month" } },
            }),
          ],
        },
      }),
    );
    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "lineItemMismatch" });
  });

  it("rejects an empty and an over-long line-item list", async () => {
    mockSession(session({ line_items: { data: [] } }));
    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "lineItemMismatch" });

    const tooMany = Array.from({ length: 26 }, (_u, i) => lineItem(`price_x${i}`, 100));
    mockSession(session({ line_items: { data: tooMany } }));
    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "lineItemMismatch" });
  });

  it("rejects mixed currencies", async () => {
    mockSession(
      session({
        line_items: {
          data: [
            lineItem("price_t01", 149),
            lineItem("price_t02", 199, {
              price: { id: "price_t02", currency: "eur", unit_amount: 199, recurring: null },
            }),
          ],
        },
      }),
    );
    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "mixedCurrency" });
  });

  it("rejects a total that does not account for its line items", async () => {
    mockSession(session({ amount_total: 9999, amount_subtotal: 9999 }));
    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "amountMismatch" });
  });

  it("rejects a subtotal and total that disagree", async () => {
    mockSession(session({ amount_total: 500 }));
    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "amountMismatch" });
  });

  it("distinguishes a nonexistent session from a transient Stripe failure", async () => {
    getStripeClientMock.mockReturnValue({
      checkout: {
        sessions: {
          retrieve: vi.fn().mockRejectedValue(
            new Stripe.errors.StripeInvalidRequestError({
              message: "no such session",
              type: "invalid_request_error",
            }),
          ),
        },
      },
    });
    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "notFound" });

    getStripeClientMock.mockReturnValue({
      checkout: { sessions: { retrieve: vi.fn().mockRejectedValue(new Error("boom")) } },
    });
    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "stripeUnavailable" });
  });

  it("reports Stripe as unavailable when the client cannot be constructed", async () => {
    getStripeClientMock.mockImplementation(() => {
      throw new CommerceConfigError("not configured");
    });
    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "stripeUnavailable" });
  });

  /* --- Historical Price policy -------------------------------------------- */

  it("still itemizes a purchase whose track has since been given a new Price", async () => {
    // The Session was paid against price_t01; the track now carries price_new.
    getTrustedAlbumTrackCommerceMock.mockResolvedValue({
      ...albumTracks,
      tracks: [albumTrack("t01", 1, "price_new"), albumTrack("t02", 2, "price_t02")],
    });
    mockSession(session());

    const result = await verifyTrackCheckoutSession(SESSION_ID);

    expect(result.outcome).toBe("validPaidTracks");
    if (result.outcome !== "validPaidTracks") return;
    expect(result.tracks.map((t) => t.trackId)).toEqual(["t01", "t02"]);
    // The changed one is marked as recovered through the historical fallback.
    expect(result.tracks[0].historicalPrice).toBe(true);
    expect(result.tracks[1].historicalPrice).toBe(false);
    // The amount shown is what Stripe actually charged, not the new price.
    expect(result.tracks[0].amountSubtotal).toBe(149);
  });

  it("refuses to guess when an unknown Price has no trustworthy metadata fallback", async () => {
    getTrustedAlbumTrackCommerceMock.mockResolvedValue({
      ...albumTracks,
      tracks: [albumTrack("t01", 1, "price_new"), albumTrack("t02", 2, "price_t02")],
    });
    mockSession(
      session({
        metadata: {
          purchaseKind: "tracks",
          albumSlug: "the-long-room",
          trackCount: "2",
          trackIdsComplete: "false",
        },
      }),
    );

    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "unknownPrice" });
  });

  it("refuses when the metadata id list does not line up with the line items", async () => {
    getTrustedAlbumTrackCommerceMock.mockResolvedValue({
      ...albumTracks,
      tracks: [albumTrack("t01", 1, "price_new"), albumTrack("t02", 2, "price_t02")],
    });
    mockSession(session({ metadata: { ...session().metadata, trackIds: "t01" } }));

    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "unknownPrice" });
  });

  it("refuses when the metadata names a track that is not on the album", async () => {
    getTrustedAlbumTrackCommerceMock.mockResolvedValue({
      ...albumTracks,
      tracks: [albumTrack("t01", 1, "price_new"), albumTrack("t02", 2, "price_t02")],
    });
    mockSession(session({ metadata: { ...session().metadata, trackIds: "ghost,t02" } }));

    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "unknownPrice" });
  });

  it("itemizes a track whose individual sale has since been switched off", async () => {
    // A past purchase must stay readable on a receipt even once the track is
    // no longer for sale.
    getTrustedAlbumTrackCommerceMock.mockResolvedValue({
      ...albumTracks,
      tracks: [
        { ...albumTrack("t01", 1, "price_t01"), individualSaleEnabled: false },
        albumTrack("t02", 2, "price_t02"),
      ],
    });
    mockSession(session());

    expect((await verifyTrackCheckoutSession(SESSION_ID)).outcome).toBe("validPaidTracks");
  });

  it("reports an album that can no longer be found rather than inventing titles", async () => {
    getTrustedAlbumTrackCommerceMock.mockResolvedValue({ ok: false, reason: "albumNotFound" });
    mockSession(session());

    expect(await verifyTrackCheckoutSession(SESSION_ID)).toEqual({ outcome: "metadataMismatch" });
  });

  /* --- Leak safety --------------------------------------------------------- */

  it("returns no Stripe Price ID or private R2 detail in any outcome", async () => {
    mockSession(session());
    const serialized = JSON.stringify(await verifyTrackCheckoutSession(SESSION_ID));

    expect(serialized).not.toContain("price_");
    expect(serialized).not.toContain("prod_");
    expect(serialized).not.toContain("albums/");
    expect(serialized).not.toContain(".flac");
    expect(serialized).not.toContain("audio/");
    expect(serialized).not.toContain(SESSION_ID);
  });
});
