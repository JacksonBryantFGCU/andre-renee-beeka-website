import { beforeEach, describe, expect, it, vi } from "vitest";
import { CommerceConfigError } from "../errors";
import type { TrustedCommerceLookup } from "../types";

const { getStripeClientMock, getConfiguredStripeModeMock } = vi.hoisted(() => ({
  getStripeClientMock: vi.fn(),
  getConfiguredStripeModeMock: vi.fn(),
}));

vi.mock("../stripe-client", () => ({
  getStripeClient: getStripeClientMock,
  getConfiguredStripeMode: getConfiguredStripeModeMock,
}));

import { buildCheckoutIdempotencyKey, createTestCheckoutSession } from "../checkout-session";

const lookup: TrustedCommerceLookup = {
  formatId: "digital",
  formatType: "digital",
  kind: "digital",
  commerceEnabled: true,
  price: { priceId: "price_123", productId: "prod_123", unitAmount: 999, currency: "usd" },
  fulfillment: {
    objectKey: "albums/the-long-room/the-long-room-test-download.zip",
    downloadFilename: "the-long-room.zip",
    contentType: "application/zip",
    downloadEnabled: true,
  },
  verificationStatus: "verified",
  albumId: "album-1",
  albumSlug: "the-long-room",
};

function basePrice(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "price_123",
    active: true,
    livemode: false,
    type: "one_time",
    recurring: null,
    currency: "usd",
    unit_amount: 999,
    product: { id: "prod_123" },
    ...overrides,
  };
}

function makeClient(priceOverrides: Partial<Record<string, unknown>> = {}, sessionUrl: string | null = "https://checkout.stripe.com/test-session") {
  const createSession = vi.fn().mockResolvedValue({ url: sessionUrl });
  return {
    prices: { retrieve: vi.fn().mockResolvedValue(basePrice(priceOverrides)) },
    checkout: { sessions: { create: createSession } },
  };
}

beforeEach(() => {
  getStripeClientMock.mockReset();
  getConfiguredStripeModeMock.mockReset();
  getConfiguredStripeModeMock.mockReturnValue("test");
});

describe("buildCheckoutIdempotencyKey", () => {
  it("is identical for the same client/album/format within the same time window", () => {
    const a = buildCheckoutIdempotencyKey("clientA", "the-long-room", "digital");
    const b = buildCheckoutIdempotencyKey("clientA", "the-long-room", "digital");
    expect(a).toBe(b);
  });

  it("differs for two different clients requesting the same album/format", () => {
    const a = buildCheckoutIdempotencyKey("clientA", "the-long-room", "digital");
    const b = buildCheckoutIdempotencyKey("clientB", "the-long-room", "digital");
    // Different clients must never collapse into the same Stripe idempotency
    // key — Stripe would otherwise hand client B client A's cached Session.
    expect(a).not.toBe(b);
  });

  it("differs across time windows", () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const a = buildCheckoutIdempotencyKey("clientA", "the-long-room", "digital");
    vi.setSystemTime(11_000);
    const b = buildCheckoutIdempotencyKey("clientA", "the-long-room", "digital");
    vi.useRealTimers();
    expect(a).not.toBe(b);
  });
});

describe("createTestCheckoutSession", () => {
  it("creates a Session for a verified test-mode one-time Price", async () => {
    const client = makeClient();
    getStripeClientMock.mockReturnValue(client);

    const result = await createTestCheckoutSession(lookup, "https://example.com");

    expect(result).toEqual({ ok: true, url: "https://checkout.stripe.com/test-session" });
    expect(client.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "payment",
        line_items: [{ price: "price_123", quantity: 1 }],
        success_url: "https://example.com/purchase/success?session_id={CHECKOUT_SESSION_ID}",
        cancel_url: "https://example.com/albums/the-long-room?checkout=cancelled",
      }),
      undefined,
    );
  });

  it("passes a supplied idempotency key through to Stripe", async () => {
    const client = makeClient();
    getStripeClientMock.mockReturnValue(client);

    await createTestCheckoutSession(lookup, "https://example.com", "checkout:abc:the-long-room:digital:123");

    expect(client.checkout.sessions.create).toHaveBeenCalledWith(expect.anything(), {
      idempotencyKey: "checkout:abc:the-long-room:digital:123",
    });
  });

  it("keeps the literal {CHECKOUT_SESSION_ID} placeholder unsubstituted", async () => {
    const client = makeClient();
    getStripeClientMock.mockReturnValue(client);

    await createTestCheckoutSession(lookup, "https://example.com");

    const call = client.checkout.sessions.create.mock.calls[0][0];
    expect(call.success_url).toContain("{CHECKOUT_SESSION_ID}");
  });

  it("never derives the cancel URL from anything but the trusted slug and canonical origin", async () => {
    const client = makeClient();
    getStripeClientMock.mockReturnValue(client);

    await createTestCheckoutSession(lookup, "https://example.com");

    const call = client.checkout.sessions.create.mock.calls[0][0];
    expect(call.cancel_url).toBe("https://example.com/albums/the-long-room?checkout=cancelled");
  });

  it("fails closed when the Price is inactive", async () => {
    const client = makeClient({ active: false });
    getStripeClientMock.mockReturnValue(client);

    const result = await createTestCheckoutSession(lookup, "https://example.com");

    expect(result).toEqual({ ok: false, reason: "priceInvalid", detail: "inactive" });
    expect(client.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("fails closed on a recurring Price", async () => {
    const client = makeClient({ type: "recurring", recurring: { interval: "month" } });
    getStripeClientMock.mockReturnValue(client);

    const result = await createTestCheckoutSession(lookup, "https://example.com");

    expect(result).toEqual({ ok: false, reason: "priceInvalid", detail: "notOneTime" });
  });

  it("fails closed on a currency mismatch", async () => {
    const client = makeClient({ currency: "eur" });
    getStripeClientMock.mockReturnValue(client);

    const result = await createTestCheckoutSession(lookup, "https://example.com");

    expect(result).toEqual({ ok: false, reason: "priceInvalid", detail: "currencyMismatch" });
  });

  it("fails closed on an amount mismatch", async () => {
    const client = makeClient({ unit_amount: 500 });
    getStripeClientMock.mockReturnValue(client);

    const result = await createTestCheckoutSession(lookup, "https://example.com");

    expect(result).toEqual({ ok: false, reason: "priceInvalid", detail: "amountMismatch" });
  });

  it("fails closed on a product mismatch", async () => {
    const client = makeClient({ product: { id: "prod_other" } });
    getStripeClientMock.mockReturnValue(client);

    const result = await createTestCheckoutSession(lookup, "https://example.com");

    expect(result).toEqual({ ok: false, reason: "priceInvalid", detail: "productMismatch" });
  });

  it("fails closed when the Price's livemode disagrees with the configured Stripe key's mode", async () => {
    const client = makeClient({ livemode: true });
    getStripeClientMock.mockReturnValue(client);
    getConfiguredStripeModeMock.mockReturnValue("test");

    const result = await createTestCheckoutSession(lookup, "https://example.com");

    expect(result).toEqual({ ok: false, reason: "priceInvalid", detail: "modeMismatch" });
  });

  it("accepts a live-mode Price when a live Stripe key is configured", async () => {
    const client = makeClient({ livemode: true });
    getStripeClientMock.mockReturnValue(client);
    getConfiguredStripeModeMock.mockReturnValue("live");

    const result = await createTestCheckoutSession(lookup, "https://example.com");

    expect(result).toEqual({ ok: true, url: "https://checkout.stripe.com/test-session" });
  });

  it("fails closed when the configured Stripe mode cannot be determined", async () => {
    const client = makeClient();
    getStripeClientMock.mockReturnValue(client);
    getConfiguredStripeModeMock.mockReturnValue(null);

    const result = await createTestCheckoutSession(lookup, "https://example.com");

    expect(result).toEqual({ ok: false, reason: "priceInvalid", detail: "modeMismatch" });
  });

  it("reports a missing Checkout URL as a Stripe failure", async () => {
    const client = makeClient({}, null);
    getStripeClientMock.mockReturnValue(client);

    const result = await createTestCheckoutSession(lookup, "https://example.com");

    expect(result).toEqual({ ok: false, reason: "stripeError" });
  });

  it("reports Stripe being unavailable when the client cannot be constructed", async () => {
    getStripeClientMock.mockImplementation(() => {
      throw new CommerceConfigError("Stripe is not configured");
    });

    const result = await createTestCheckoutSession(lookup, "https://example.com");

    expect(result).toEqual({ ok: false, reason: "stripeUnavailable" });
  });

  it("reports Stripe being unreachable during price retrieval", async () => {
    const client = makeClient();
    client.prices.retrieve = vi.fn().mockRejectedValue(new Error("network error"));
    getStripeClientMock.mockReturnValue(client);

    const result = await createTestCheckoutSession(lookup, "https://example.com");

    expect(result).toEqual({ ok: false, reason: "priceInvalid", detail: "notFound" });
  });
});
