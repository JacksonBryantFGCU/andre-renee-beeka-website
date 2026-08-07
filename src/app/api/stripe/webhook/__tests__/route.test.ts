import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyWebhookSignatureMock, verifyCheckoutSessionMock, verifyTrackCheckoutSessionMock } =
  vi.hoisted(() => ({
    verifyWebhookSignatureMock: vi.fn(),
    verifyCheckoutSessionMock: vi.fn(),
    verifyTrackCheckoutSessionMock: vi.fn(),
  }));

vi.mock("@/commerce/webhook-verify", () => ({ verifyWebhookSignature: verifyWebhookSignatureMock }));
vi.mock("@/commerce/session-verifier", () => ({ verifyCheckoutSession: verifyCheckoutSessionMock }));
vi.mock("@/commerce/track-session-verifier", () => ({
  verifyTrackCheckoutSession: verifyTrackCheckoutSessionMock,
}));

import { POST } from "../route";

function request(body: string, signature: string | null = "t=1,v1=abc") {
  const headers = new Headers();
  if (signature !== null) headers.set("stripe-signature", signature);
  return new NextRequest("http://localhost:3000/api/stripe/webhook", {
    method: "POST",
    headers,
    body,
  });
}

function makeEvent(type: string, sessionId = "cs_test_abc123") {
  return { id: "evt_123", type, data: { object: { id: sessionId } } };
}

/** A completed event whose metadata marks it as an individual-track purchase. */
function makeTrackEvent(type: string, sessionId = "cs_test_tracks1") {
  return {
    id: "evt_tracks",
    type,
    data: { object: { id: sessionId, metadata: { purchaseKind: "tracks", albumSlug: "the-long-room" } } },
  };
}

beforeEach(() => {
  verifyWebhookSignatureMock.mockReset();
  verifyCheckoutSessionMock.mockReset();
  verifyTrackCheckoutSessionMock.mockReset();
});

describe("POST /api/stripe/webhook", () => {
  it("rejects a missing signature", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({ ok: false, reason: "missingSignature" });
    const response = await POST(request("{}", null));
    expect(response.status).toBe(400);
    expect(verifyCheckoutSessionMock).not.toHaveBeenCalled();
  });

  it("rejects an invalid signature", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({ ok: false, reason: "invalidSignature" });
    const response = await POST(request("{}"));
    expect(response.status).toBe(400);
  });

  it("returns 503 when the webhook secret is missing", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({ ok: false, reason: "missingSecret" });
    const response = await POST(request("{}"));
    expect(response.status).toBe(503);
  });

  it("returns 503 when Stripe is unavailable", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({ ok: false, reason: "stripeUnavailable" });
    const response = await POST(request("{}"));
    expect(response.status).toBe(503);
  });

  it("handles a valid checkout.session.completed paid event", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({ ok: true, event: makeEvent("checkout.session.completed") });
    verifyCheckoutSessionMock.mockResolvedValue({
      outcome: "validPaid",
      albumSlug: "the-long-room",
      formatId: "digital",
      amountTotal: 2200,
      currency: "usd",
    });

    const response = await POST(request("{}"));
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ received: true });
    expect(verifyCheckoutSessionMock).toHaveBeenCalledWith("cs_test_abc123");
  });

  it("handles a valid completed but unpaid event", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({ ok: true, event: makeEvent("checkout.session.completed") });
    verifyCheckoutSessionMock.mockResolvedValue({
      outcome: "validUnpaid",
      albumSlug: "the-long-room",
      formatId: "digital",
    });

    const response = await POST(request("{}"));
    expect(response.status).toBe(200);
  });

  it("handles checkout.session.async_payment_succeeded", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({
      ok: true,
      event: makeEvent("checkout.session.async_payment_succeeded"),
    });
    verifyCheckoutSessionMock.mockResolvedValue({
      outcome: "validPaid",
      albumSlug: "the-long-room",
      formatId: "digital",
      amountTotal: 2200,
      currency: "usd",
    });

    const response = await POST(request("{}"));
    expect(response.status).toBe(200);
    expect(verifyCheckoutSessionMock).toHaveBeenCalled();
  });

  it("handles checkout.session.async_payment_failed without authorizing anything", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({
      ok: true,
      event: makeEvent("checkout.session.async_payment_failed"),
    });

    const response = await POST(request("{}"));
    expect(response.status).toBe(200);
    expect(verifyCheckoutSessionMock).not.toHaveBeenCalled();
  });

  it("safely ignores an unsupported event type", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({ ok: true, event: makeEvent("payment_intent.created") });

    const response = await POST(request("{}"));
    expect(response.status).toBe(200);
    expect(verifyCheckoutSessionMock).not.toHaveBeenCalled();
  });

  it("remains harmless when the same event is delivered twice", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({ ok: true, event: makeEvent("checkout.session.completed") });
    verifyCheckoutSessionMock.mockResolvedValue({
      outcome: "validPaid",
      albumSlug: "the-long-room",
      formatId: "digital",
      amountTotal: 2200,
      currency: "usd",
    });

    const first = await POST(request("{}"));
    const second = await POST(request("{}"));
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(verifyCheckoutSessionMock).toHaveBeenCalledTimes(2);
  });

  it("still returns 200 on a session verification mismatch (ack-only, no fulfillment)", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({ ok: true, event: makeEvent("checkout.session.completed") });
    verifyCheckoutSessionMock.mockResolvedValue({ outcome: "metadataMismatch" });

    const response = await POST(request("{}"));
    expect(response.status).toBe(200);
  });

  it("still returns 200 on a live-mode rejection", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({ ok: true, event: makeEvent("checkout.session.completed") });
    verifyCheckoutSessionMock.mockResolvedValue({ outcome: "liveModeRejected" });

    const response = await POST(request("{}"));
    expect(response.status).toBe(200);
  });

  it("still returns 200 when the Session is genuinely not found (permanent, not retryable)", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({ ok: true, event: makeEvent("checkout.session.completed") });
    verifyCheckoutSessionMock.mockResolvedValue({ outcome: "notFound" });

    const response = await POST(request("{}"));
    expect(response.status).toBe(200);
  });

  it("returns a retryable 503 when re-verification fails for a transient reason", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({ ok: true, event: makeEvent("checkout.session.completed") });
    verifyCheckoutSessionMock.mockResolvedValue({ outcome: "stripeUnavailable" });

    const response = await POST(request("{}"));
    expect(response.status).toBe(503);
  });

  it("rejects a request whose Content-Length exceeds the body-size ceiling", async () => {
    const headers = new Headers({ "stripe-signature": "t=1,v1=abc", "content-length": "999999" });
    const oversized = new NextRequest("http://localhost:3000/api/stripe/webhook", {
      method: "POST",
      headers,
      body: "{}",
    });

    const response = await POST(oversized);
    expect(response.status).toBe(413);
    expect(verifyWebhookSignatureMock).not.toHaveBeenCalled();
  });

  it("sets Cache-Control: no-store on every response", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({ ok: true, event: makeEvent("payment_intent.created") });
    const response = await POST(request("{}"));
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("never logs the full Session ID, only a masked form", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    verifyWebhookSignatureMock.mockResolvedValue({ ok: true, event: makeEvent("checkout.session.completed") });
    verifyCheckoutSessionMock.mockResolvedValue({
      outcome: "validPaid",
      albumSlug: "the-long-room",
      formatId: "digital",
      amountTotal: 2200,
      currency: "usd",
    });

    await POST(request("{}"));

    const loggedText = logSpy.mock.calls.map((call) => call.join(" ")).join("\n");
    expect(loggedText).not.toContain("cs_test_abc123");
    logSpy.mockRestore();
  });
});

describe("POST /api/stripe/webhook — individual-track purchases", () => {
  it("routes a track-purchase event to the track verifier", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({
      ok: true,
      event: makeTrackEvent("checkout.session.completed"),
    });
    verifyTrackCheckoutSessionMock.mockResolvedValue({
      outcome: "validPaidTracks",
      albumSlug: "the-long-room",
      tracks: [{ trackId: "t01", title: "One", trackNumber: 1, amountSubtotal: 149, currency: "usd", historicalPrice: false }],
      amountTotal: 149,
      currency: "usd",
    });

    const response = await POST(request("{}"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ received: true });
    expect(verifyTrackCheckoutSessionMock).toHaveBeenCalledWith("cs_test_tracks1");
    expect(verifyCheckoutSessionMock).not.toHaveBeenCalled();
  });

  it("keeps routing an album event to the album verifier", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({
      ok: true,
      event: makeEvent("checkout.session.completed"),
    });
    verifyCheckoutSessionMock.mockResolvedValue({
      outcome: "validPaid",
      albumSlug: "the-long-room",
      formatId: "digital",
      amountTotal: 2200,
      currency: "usd",
    });

    await POST(request("{}"));

    expect(verifyCheckoutSessionMock).toHaveBeenCalledWith("cs_test_abc123");
    expect(verifyTrackCheckoutSessionMock).not.toHaveBeenCalled();
  });

  it("verifies a multi-track async payment success", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({
      ok: true,
      event: makeTrackEvent("checkout.session.async_payment_succeeded"),
    });
    verifyTrackCheckoutSessionMock.mockResolvedValue({
      outcome: "validPaidTracks",
      albumSlug: "the-long-room",
      tracks: [
        { trackId: "t01", title: "One", trackNumber: 1, amountSubtotal: 149, currency: "usd", historicalPrice: false },
        { trackId: "t02", title: "Two", trackNumber: 2, amountSubtotal: 199, currency: "usd", historicalPrice: false },
      ],
      amountTotal: 348,
      currency: "usd",
    });

    expect((await POST(request("{}"))).status).toBe(200);
    expect(verifyTrackCheckoutSessionMock).toHaveBeenCalledTimes(1);
  });

  it("never verifies a failed async track payment", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({
      ok: true,
      event: makeTrackEvent("checkout.session.async_payment_failed"),
    });

    expect((await POST(request("{}"))).status).toBe(200);
    expect(verifyTrackCheckoutSessionMock).not.toHaveBeenCalled();
  });

  it("asks Stripe to retry when track verification is transiently unavailable", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({
      ok: true,
      event: makeTrackEvent("checkout.session.completed"),
    });
    verifyTrackCheckoutSessionMock.mockResolvedValue({ outcome: "stripeUnavailable" });

    expect((await POST(request("{}"))).status).toBe(503);
  });

  it.each([
    "wrongPurchaseKind",
    "metadataMismatch",
    "unknownPrice",
    "duplicateLineItem",
    "invalidQuantity",
    "amountMismatch",
    "liveModeRejected",
  ])("acknowledges the permanent track mismatch %s without retrying", async (outcome) => {
    verifyWebhookSignatureMock.mockResolvedValue({
      ok: true,
      event: makeTrackEvent("checkout.session.completed"),
    });
    verifyTrackCheckoutSessionMock.mockResolvedValue({ outcome });

    expect((await POST(request("{}"))).status).toBe(200);
  });

  it("stays harmless when the same track event is delivered twice", async () => {
    verifyWebhookSignatureMock.mockResolvedValue({
      ok: true,
      event: makeTrackEvent("checkout.session.completed"),
    });
    verifyTrackCheckoutSessionMock.mockResolvedValue({
      outcome: "validPaidTracks",
      albumSlug: "the-long-room",
      tracks: [],
      amountTotal: 149,
      currency: "usd",
    });

    const first = await POST(request("{}"));
    const second = await POST(request("{}"));

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    // No presigning, no download, no local mutation — replay changes nothing.
    expect(verifyTrackCheckoutSessionMock).toHaveBeenCalledTimes(2);
  });

  it("never logs the full track Session ID", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    verifyWebhookSignatureMock.mockResolvedValue({
      ok: true,
      event: makeTrackEvent("checkout.session.completed"),
    });
    verifyTrackCheckoutSessionMock.mockResolvedValue({ outcome: "unknownPrice" });

    await POST(request("{}"));

    const loggedText = logSpy.mock.calls.map((call) => call.join(" ")).join("\n");
    expect(loggedText).not.toContain("cs_test_tracks1");
    logSpy.mockRestore();
  });
});
