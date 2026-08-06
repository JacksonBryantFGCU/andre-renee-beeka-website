import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CommerceConfigError } from "../errors";

const { getStripeClientMock } = vi.hoisted(() => ({ getStripeClientMock: vi.fn() }));

vi.mock("../stripe", () => ({ getStripeClient: getStripeClientMock }));

import { verifyCheckoutSession } from "../session-verifier";

function baseSession(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    livemode: false,
    mode: "payment",
    status: "complete",
    payment_status: "paid",
    currency: "usd",
    amount_total: 999,
    metadata: { albumSlug: "the-long-room", formatId: "digital" },
    line_items: { data: [{ quantity: 1, price: { id: "price_123", currency: "usd", unit_amount: 999 } }] },
    ...overrides,
  };
}

function stripeInvalidRequestError(message: string) {
  return new Stripe.errors.StripeInvalidRequestError({ message, type: "invalid_request_error" });
}

beforeEach(() => {
  getStripeClientMock.mockReset();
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

  it("reports a genuinely nonexistent session as not found", async () => {
    getStripeClientMock.mockReturnValue({
      checkout: { sessions: { retrieve: vi.fn().mockRejectedValue(stripeInvalidRequestError("no such session")) } },
    });

    const result = await verifyCheckoutSession("cs_test_abc123");
    expect(result).toEqual({ outcome: "notFound" });
  });

  it("reports a transient Stripe retrieval failure as unavailable, not not-found", async () => {
    getStripeClientMock.mockReturnValue({
      checkout: { sessions: { retrieve: vi.fn().mockRejectedValue(new Error("ECONNRESET")) } },
    });

    const result = await verifyCheckoutSession("cs_test_abc123");
    expect(result).toEqual({ outcome: "stripeUnavailable" });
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
        line_items: {
          data: [
            { quantity: 1, price: { id: "price_123", currency: "usd", unit_amount: 999 } },
            { quantity: 1, price: { id: "price_123", currency: "usd", unit_amount: 999 } },
          ],
        },
      }),
    );
    getStripeClientMock.mockReturnValue({ checkout: { sessions: { retrieve } } });

    const result = await verifyCheckoutSession("cs_test_abc123");
    expect(result).toEqual({ outcome: "lineItemMismatch" });
  });

  it("rejects a session whose line-item currency disagrees with its own header currency", async () => {
    const retrieve = vi.fn().mockResolvedValue(
      baseSession({ line_items: { data: [{ quantity: 1, price: { id: "price_123", currency: "eur", unit_amount: 999 } }] } }),
    );
    getStripeClientMock.mockReturnValue({ checkout: { sessions: { retrieve } } });

    const result = await verifyCheckoutSession("cs_test_abc123");
    expect(result).toEqual({ outcome: "currencyMismatch" });
  });

  it("rejects a session whose line-item amount disagrees with its own header amount", async () => {
    const retrieve = vi.fn().mockResolvedValue(
      baseSession({ line_items: { data: [{ quantity: 1, price: { id: "price_123", currency: "usd", unit_amount: 1 } }] } }),
    );
    getStripeClientMock.mockReturnValue({ checkout: { sessions: { retrieve } } });

    const result = await verifyCheckoutSession("cs_test_abc123");
    expect(result).toEqual({ outcome: "amountMismatch" });
  });

  it("returns validUnpaid for an open, unpaid session", async () => {
    const retrieve = vi.fn().mockResolvedValue(baseSession({ status: "open", payment_status: "unpaid" }));
    getStripeClientMock.mockReturnValue({ checkout: { sessions: { retrieve } } });

    const result = await verifyCheckoutSession("cs_test_abc123");
    expect(result).toEqual({ outcome: "validUnpaid", albumSlug: "the-long-room", formatId: "digital" });
  });

  it("returns validPaid for a genuinely paid session", async () => {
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

  it("Policy B: still returns validPaid when the charged price no longer matches any current Sanity mapping", async () => {
    // The Session's own line item is internally consistent (its price
    // accounts for its own amount_total/currency) even though nothing here
    // is compared against Sanity at all anymore — see the Policy B note in
    // session-verifier.ts. A price change in Sanity after this Session was
    // paid must not retroactively invalidate it.
    const retrieve = vi.fn().mockResolvedValue(
      baseSession({
        currency: "usd",
        amount_total: 2500,
        line_items: { data: [{ quantity: 1, price: { id: "price_a_completely_different_price", currency: "usd", unit_amount: 2500 } }] },
      }),
    );
    getStripeClientMock.mockReturnValue({ checkout: { sessions: { retrieve } } });

    const result = await verifyCheckoutSession("cs_test_abc123");
    expect(result).toEqual({
      outcome: "validPaid",
      albumSlug: "the-long-room",
      formatId: "digital",
      amountTotal: 2500,
      currency: "usd",
    });
  });
});
