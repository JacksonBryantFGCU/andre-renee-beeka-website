import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CommerceConfigError } from "../errors";

const { getStripeClientMock } = vi.hoisted(() => ({ getStripeClientMock: vi.fn() }));

vi.mock("../stripe", () => ({ getStripeClient: getStripeClientMock }));

import { verifyWebhookSignature } from "../webhook-verify";

beforeEach(() => {
  getStripeClientMock.mockReset();
  vi.unstubAllEnvs();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("verifyWebhookSignature", () => {
  it("fails safely when STRIPE_WEBHOOK_SECRET is missing", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_abc");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "");

    const result = await verifyWebhookSignature("{}", "t=1,v1=abc");
    expect(result).toEqual({ ok: false, reason: "missingSecret" });
    expect(getStripeClientMock).not.toHaveBeenCalled();
  });

  it("fails safely when STRIPE_WEBHOOK_SECRET has an invalid shape", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_abc");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "not-a-webhook-secret");

    const result = await verifyWebhookSignature("{}", "t=1,v1=abc");
    expect(result).toEqual({ ok: false, reason: "missingSecret" });
  });

  it("rejects a missing signature header", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_abc");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_abc123");

    const result = await verifyWebhookSignature("{}", null);
    expect(result).toEqual({ ok: false, reason: "missingSignature" });
    expect(getStripeClientMock).not.toHaveBeenCalled();
  });

  it("reports Stripe as unavailable when the client cannot be constructed", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_abc");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_abc123");
    getStripeClientMock.mockImplementation(() => {
      throw new CommerceConfigError("Stripe is not configured");
    });

    const result = await verifyWebhookSignature("{}", "t=1,v1=abc");
    expect(result).toEqual({ ok: false, reason: "stripeUnavailable" });
  });

  it("rejects an invalid signature", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_abc");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_abc123");
    getStripeClientMock.mockReturnValue({
      webhooks: {
        constructEventAsync: vi.fn().mockRejectedValue(new Error("signature mismatch")),
      },
    });

    const result = await verifyWebhookSignature("{}", "t=1,v1=bad");
    expect(result).toEqual({ ok: false, reason: "invalidSignature" });
  });

  it("returns the constructed event on a valid signature", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_abc");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_abc123");
    const fakeEvent = { id: "evt_123", type: "checkout.session.completed" };
    const constructEventAsync = vi.fn().mockResolvedValue(fakeEvent);
    getStripeClientMock.mockReturnValue({ webhooks: { constructEventAsync } });

    const result = await verifyWebhookSignature('{"id":"evt_123"}', "t=1,v1=good");
    expect(result).toEqual({ ok: true, event: fakeEvent });
    expect(constructEventAsync).toHaveBeenCalledWith('{"id":"evt_123"}', "t=1,v1=good", "whsec_abc123");
  });
});
