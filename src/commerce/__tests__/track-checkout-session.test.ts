import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CommerceConfigError } from "../errors";

const { getStripeClientMock, getConfiguredStripeModeMock } = vi.hoisted(() => ({
  getStripeClientMock: vi.fn(),
  getConfiguredStripeModeMock: vi.fn(() => "test"),
}));

vi.mock("../stripe-client", () => ({
  getStripeClient: getStripeClientMock,
  getConfiguredStripeMode: getConfiguredStripeModeMock,
}));

import {
  buildTrackCheckoutIdempotencyKey,
  buildTrackSessionMetadata,
  createTrackCheckoutSession,
  verifySelectedTrackPrices,
} from "../track-checkout-session-core";
import type { TrustedTrackSelection } from "../track-types";

function track(trackId: string, trackNumber: number, unitAmount: number, overrides = {}) {
  return {
    trackId,
    trackNumber,
    title: `Track ${trackId}`,
    individualSaleEnabled: true,
    price: {
      priceId: `price_${trackId}`,
      productId: `prod_${trackId}`,
      unitAmount,
      currency: "usd",
    },
    audio: {
      objectKey: `albums/the-long-room/tracks/${trackId}.flac`,
      downloadFilename: `${trackId}.flac`,
      contentType: "audio/flac",
      downloadEnabled: true,
    },
    verificationStatus: "verified" as const,
    albumId: "album-1",
    albumSlug: "the-long-room",
    ...overrides,
  };
}

function selection(tracks = [track("t01", 1, 149), track("t02", 2, 199)]): TrustedTrackSelection {
  return {
    albumId: "album-1",
    albumSlug: "the-long-room",
    tracks,
    totalUnitAmount: tracks.reduce((sum, t) => sum + (t.price?.unitAmount ?? 0), 0),
    currency: "usd",
  } as TrustedTrackSelection;
}

/** A Stripe Price that matches its trusted counterpart in every checked way. */
function stripePrice(trackId: string, unitAmount: number, overrides = {}) {
  return {
    id: `price_${trackId}`,
    active: true,
    livemode: false,
    type: "one_time",
    recurring: null,
    currency: "usd",
    unit_amount: unitAmount,
    product: `prod_${trackId}`,
    ...overrides,
  };
}

function stripeClient(options: {
  prices?: Record<string, unknown>;
  retrieveError?: unknown;
  createResult?: unknown;
  createError?: unknown;
}) {
  const retrieve = vi.fn(async (id: string) => {
    if (options.retrieveError) throw options.retrieveError;
    const price = options.prices?.[id];
    if (!price) throw new Error(`unexpected price ${id}`);
    return price;
  });

  // Typed via the generic rather than named parameters, so `create.mock.calls`
  // is a proper tuple without leaving unused bindings in the mock body.
  const create = vi.fn<
    (
      params: Record<string, unknown>,
      options?: { idempotencyKey?: string },
    ) => Promise<unknown>
  >(async () => {
    if (options.createError) throw options.createError;
    return options.createResult ?? { url: "https://checkout.stripe.com/c/pay/cs_test_123" };
  });

  return { client: { prices: { retrieve }, checkout: { sessions: { create } } }, retrieve, create };
}

beforeEach(() => {
  getStripeClientMock.mockReset();
  getConfiguredStripeModeMock.mockReturnValue("test");
});

describe("verifySelectedTrackPrices", () => {
  it("accepts a selection whose Prices all match trusted content", async () => {
    const { client, retrieve } = stripeClient({
      prices: { price_t01: stripePrice("t01", 149), price_t02: stripePrice("t02", 199) },
    });
    getStripeClientMock.mockReturnValue(client);

    expect(await verifySelectedTrackPrices(selection())).toEqual({ ok: true });
    expect(retrieve).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["an inactive Price", { active: false }, "inactive"],
    ["a live-mode Price", { livemode: true }, "modeMismatch"],
    ["a recurring Price", { type: "recurring", recurring: { interval: "month" } }, "notOneTime"],
    ["a currency mismatch", { currency: "eur" }, "currencyMismatch"],
    ["an amount mismatch", { unit_amount: 1 }, "amountMismatch"],
    ["a product mismatch", { product: "prod_somethingelse" }, "productMismatch"],
  ])("rejects the whole selection for %s", async (_label, priceOverrides, detail) => {
    const { client } = stripeClient({
      prices: {
        price_t01: stripePrice("t01", 149),
        price_t02: stripePrice("t02", 199, priceOverrides),
      },
    });
    getStripeClientMock.mockReturnValue(client);

    expect(await verifySelectedTrackPrices(selection())).toEqual({
      ok: false,
      reason: "priceInvalid",
      trackId: "t02",
      detail,
    });
  });

  it("rejects two tracks referencing the same Stripe Price rather than merging them", async () => {
    const duplicate = track("t02", 2, 199, {
      price: { priceId: "price_t01", productId: "prod_t01", unitAmount: 199, currency: "usd" },
    });
    const { client } = stripeClient({ prices: { price_t01: stripePrice("t01", 149) } });
    getStripeClientMock.mockReturnValue(client);

    expect(await verifySelectedTrackPrices(selection([track("t01", 1, 149), duplicate]))).toEqual({
      ok: false,
      reason: "duplicatePriceReference",
      trackId: "t02",
    });
  });

  it("stops at the first bad track without querying the rest", async () => {
    const { client, retrieve } = stripeClient({
      prices: {
        price_t01: stripePrice("t01", 149, { active: false }),
        price_t02: stripePrice("t02", 199),
      },
    });
    getStripeClientMock.mockReturnValue(client);

    await verifySelectedTrackPrices(selection());
    expect(retrieve).toHaveBeenCalledTimes(1);
  });

  it("reports Stripe as unavailable when the client cannot be constructed", async () => {
    getStripeClientMock.mockImplementation(() => {
      throw new CommerceConfigError("Stripe is not configured");
    });

    expect(await verifySelectedTrackPrices(selection())).toEqual({
      ok: false,
      reason: "stripeUnavailable",
    });
  });
});

describe("createTrackCheckoutSession", () => {
  function readyClient() {
    return stripeClient({
      prices: { price_t01: stripePrice("t01", 149), price_t02: stripePrice("t02", 199) },
    });
  }

  it("creates one line item per track, in album order, quantity fixed at one", async () => {
    const { client, create } = readyClient();
    getStripeClientMock.mockReturnValue(client);

    const result = await createTrackCheckoutSession(selection(), "https://example.test");

    expect(result).toEqual({ ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_123" });

    const [params] = create.mock.calls[0] as [Record<string, unknown>];
    expect(params.mode).toBe("payment");
    expect(params.line_items).toEqual([
      { price: "price_t01", quantity: 1 },
      { price: "price_t02", quantity: 1 },
    ]);
  });

  it("builds fixed success and track-specific cancel URLs server-side", async () => {
    const { client, create } = readyClient();
    getStripeClientMock.mockReturnValue(client);

    await createTrackCheckoutSession(selection(), "https://example.test");
    const [params] = create.mock.calls[0] as [Record<string, string>];

    expect(params.success_url).toBe(
      "https://example.test/purchase/success?session_id={CHECKOUT_SESSION_ID}",
    );
    expect(params.cancel_url).toBe(
      "https://example.test/albums/the-long-room?checkout=tracks-cancelled",
    );
  });

  it("enables no adjustable quantity, shipping, tax, promotion codes, or subscription", async () => {
    const { client, create } = readyClient();
    getStripeClientMock.mockReturnValue(client);

    await createTrackCheckoutSession(selection(), "https://example.test");
    const [params] = create.mock.calls[0] as [Record<string, unknown>];

    for (const key of [
      "adjustable_quantity",
      "shipping_address_collection",
      "shipping_options",
      "automatic_tax",
      "allow_promotion_codes",
      "subscription_data",
      "invoice_creation",
    ]) {
      expect(params[key]).toBeUndefined();
    }
  });

  it("never adds a full-album Price to a track Session", async () => {
    const { client, create } = readyClient();
    getStripeClientMock.mockReturnValue(client);

    await createTrackCheckoutSession(selection(), "https://example.test");
    const [params] = create.mock.calls[0] as [{ line_items: Array<{ price: string }> }];

    expect(params.line_items.every((item) => item.price.startsWith("price_t"))).toBe(true);
    expect(params.line_items).toHaveLength(2);
  });

  it("refuses to create a Session when any Price fails verification", async () => {
    const { client, create } = stripeClient({
      prices: {
        price_t01: stripePrice("t01", 149),
        price_t02: stripePrice("t02", 199, { active: false }),
      },
    });
    getStripeClientMock.mockReturnValue(client);

    const result = await createTrackCheckoutSession(selection(), "https://example.test");

    expect(result).toMatchObject({ ok: false, reason: "priceInvalid", trackId: "t02" });
    expect(create).not.toHaveBeenCalled();
  });

  it("passes the idempotency key through to Stripe", async () => {
    const { client, create } = readyClient();
    getStripeClientMock.mockReturnValue(client);

    await createTrackCheckoutSession(selection(), "https://example.test", "key-123");
    expect(create.mock.calls[0][1]).toEqual({ idempotencyKey: "key-123" });
  });

  it("classifies a transient Stripe failure as unavailable, and any other as a Stripe error", async () => {
    const transient = new Stripe.errors.StripeAPIError({
      message: "stripe is having trouble",
      type: "api_error",
    });
    const { client } = stripeClient({
      prices: { price_t01: stripePrice("t01", 149), price_t02: stripePrice("t02", 199) },
      createError: transient,
    });
    getStripeClientMock.mockReturnValue(client);

    expect(await createTrackCheckoutSession(selection(), "https://example.test")).toEqual({
      ok: false,
      reason: "stripeUnavailable",
    });

    const { client: other } = stripeClient({
      prices: { price_t01: stripePrice("t01", 149), price_t02: stripePrice("t02", 199) },
      createError: new Error("something else"),
    });
    getStripeClientMock.mockReturnValue(other);

    expect(await createTrackCheckoutSession(selection(), "https://example.test")).toEqual({
      ok: false,
      reason: "stripeError",
    });
  });

  it("treats a Session with no URL as a Stripe error", async () => {
    const { client } = stripeClient({
      prices: { price_t01: stripePrice("t01", 149), price_t02: stripePrice("t02", 199) },
      createResult: { url: null },
    });
    getStripeClientMock.mockReturnValue(client);

    expect(await createTrackCheckoutSession(selection(), "https://example.test")).toEqual({
      ok: false,
      reason: "stripeError",
    });
  });
});

describe("buildTrackSessionMetadata", () => {
  it("carries only safe, structural values", () => {
    const metadata = buildTrackSessionMetadata(selection());

    expect(metadata).toEqual({
      purchaseKind: "tracks",
      albumSlug: "the-long-room",
      commerceSchemaVersion: "1",
      trackCount: "2",
      trackIdsComplete: "true",
      trackIds: "t01,t02",
    });
  });

  it("includes no private fulfillment detail, amount, or secret", () => {
    const serialized = JSON.stringify(buildTrackSessionMetadata(selection()));

    expect(serialized).not.toContain("albums/");
    expect(serialized).not.toContain(".flac");
    expect(serialized).not.toContain("audio/");
    expect(serialized).not.toContain("price_");
    expect(serialized).not.toContain("prod_");
    expect(serialized).not.toContain("149");
  });

  it("omits an oversized id list rather than exceeding Stripe's value limit", () => {
    const many = Array.from({ length: 25 }, (_u, i) =>
      track(`${"track-with-a-very-long-identifier".slice(0, 30)}-${i}`, i + 1, 100),
    );
    const metadata = buildTrackSessionMetadata(selection(many));

    expect(metadata.trackIdsComplete).toBe("false");
    expect(metadata.trackIds).toBeUndefined();
    for (const value of Object.values(metadata)) {
      expect(value.length).toBeLessThanOrEqual(500);
    }
  });
});

describe("buildTrackCheckoutIdempotencyKey", () => {
  it("is identical regardless of the order tracks were clicked in", () => {
    const a = buildTrackCheckoutIdempotencyKey("client", "the-long-room", ["t02", "t01"]);
    const b = buildTrackCheckoutIdempotencyKey("client", "the-long-room", ["t01", "t02"]);
    expect(a).toBe(b);
  });

  it("distinguishes purchase kind, client, album, and selection", () => {
    const base = buildTrackCheckoutIdempotencyKey("client", "the-long-room", ["t01"]);

    expect(base).toContain("checkout:tracks:");
    expect(base).not.toBe(buildTrackCheckoutIdempotencyKey("other", "the-long-room", ["t01"]));
    expect(base).not.toBe(buildTrackCheckoutIdempotencyKey("client", "other-album", ["t01"]));
    expect(base).not.toBe(buildTrackCheckoutIdempotencyKey("client", "the-long-room", ["t02"]));
  });

  it("does not collapse a different selection on the same album", () => {
    expect(buildTrackCheckoutIdempotencyKey("c", "a", ["t01"])).not.toBe(
      buildTrackCheckoutIdempotencyKey("c", "a", ["t01", "t02"]),
    );
  });
});
