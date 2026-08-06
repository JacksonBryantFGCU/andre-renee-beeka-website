import { beforeEach, describe, expect, it, vi } from "vitest";
import { CommerceConfigError } from "../errors";
import type { TrustedCommerceLookup } from "../types";

const { getStripeClientMock, getTrustedCommerceFormatMock } = vi.hoisted(() => ({
  getStripeClientMock: vi.fn(),
  getTrustedCommerceFormatMock: vi.fn(),
}));

vi.mock("../stripe", () => ({ getStripeClient: getStripeClientMock }));
vi.mock("../lookup", () => ({ getTrustedCommerceFormat: getTrustedCommerceFormatMock }));

import { verifyCheckoutSession } from "../session-verifier";

const trustedLookup: TrustedCommerceLookup = {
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

function baseSession(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    livemode: false,
    mode: "payment",
    status: "complete",
    payment_status: "paid",
    currency: "usd",
    amount_total: 999,
    metadata: { albumSlug: "the-long-room", formatId: "digital" },
    line_items: { data: [{ quantity: 1, price: { id: "price_123" } }] },
    ...overrides,
  };
}

beforeEach(() => {
  getStripeClientMock.mockReset();
  getTrustedCommerceFormatMock.mockReset();
  getTrustedCommerceFormatMock.mockResolvedValue({ ok: true, lookup: trustedLookup });
});

describe("verifyCheckoutSession", () => {
  it("rejects a malformed session id without calling Stripe", async () => {
    const result = await verifyCheckoutSession("not-a-session-id");
    expect(result).toEqual({ outcome: "invalidSessionId" });
    expect(getStripeClientMock).not.toHaveBeenCalled();
  });

  it("reports Stripe as unavailable when the client cannot be constructed", async () => {
    getStripeClientMock.mockImplementation(() => {
      throw new CommerceConfigError("Stripe is not configured");
    });

    const result = await verifyCheckoutSession("cs_test_abc123");
    expect(result).toEqual({ outcome: "stripeUnavailable" });
  });

  it("reports a session that cannot be retrieved as not found", async () => {
    getStripeClientMock.mockReturnValue({
      checkout: { sessions: { retrieve: vi.fn().mockRejectedValue(new Error("no such session")) } },
    });

    const result = await verifyCheckoutSession("cs_test_abc123");
    expect(result).toEqual({ outcome: "notFound" });
  });

  it("rejects a live-mode session", async () => {
    const retrieve = vi.fn().mockResolvedValue(baseSession({ livemode: true }));
    getStripeClientMock.mockReturnValue({ checkout: { sessions: { retrieve } } });

    const result = await verifyCheckoutSession("cs_live_abc123");
    expect(result).toEqual({ outcome: "liveModeRejected" });
  });

  it("rejects a session with mismatched metadata", async () => {
    const retrieve = vi.fn().mockResolvedValue(baseSession({ metadata: {} }));
    getStripeClientMock.mockReturnValue({ checkout: { sessions: { retrieve } } });

    const result = await verifyCheckoutSession("cs_test_abc123");
    expect(result).toEqual({ outcome: "metadataMismatch" });
  });

  it("rejects a session with more than one line item", async () => {
    const retrieve = vi.fn().mockResolvedValue(
      baseSession({
        line_items: { data: [{ quantity: 1, price: { id: "price_123" } }, { quantity: 1, price: { id: "price_123" } }] },
      }),
    );
    getStripeClientMock.mockReturnValue({ checkout: { sessions: { retrieve } } });

    const result = await verifyCheckoutSession("cs_test_abc123");
    expect(result).toEqual({ outcome: "lineItemMismatch" });
  });

  it("returns validUnpaid for an open, unpaid session", async () => {
    const retrieve = vi.fn().mockResolvedValue(baseSession({ status: "open", payment_status: "unpaid" }));
    getStripeClientMock.mockReturnValue({ checkout: { sessions: { retrieve } } });

    const result = await verifyCheckoutSession("cs_test_abc123");
    expect(result).toEqual({ outcome: "validUnpaid", albumSlug: "the-long-room", formatId: "digital" });
  });

  it("returns validPaid for a paid session matching the trusted price", async () => {
    const retrieve = vi.fn().mockResolvedValue(baseSession());
    getStripeClientMock.mockReturnValue({ checkout: { sessions: { retrieve } } });

    const result = await verifyCheckoutSession("cs_test_abc123");
    expect(result).toEqual({
      outcome: "validPaid",
      albumSlug: "the-long-room",
      formatId: "digital",
      amountTotal: 999,
      currency: "usd",
    });
  });
});
