import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getTrustedCommerceFormatMock, createTestCheckoutSessionMock } = vi.hoisted(() => ({
  getTrustedCommerceFormatMock: vi.fn(),
  createTestCheckoutSessionMock: vi.fn(),
}));

vi.mock("@/commerce/lookup", () => ({ getTrustedCommerceFormat: getTrustedCommerceFormatMock }));
vi.mock("@/commerce/checkout-session", () => ({
  createTestCheckoutSession: createTestCheckoutSessionMock,
  buildCheckoutIdempotencyKey: (clientKey: string, albumSlug: string, formatId: string) =>
    `checkout:${clientKey}:${albumSlug}:${formatId}:test`,
}));

import { __resetRateLimitsForTests } from "@/commerce/rate-limit";
import { POST } from "../route";

const ALLOWED_ORIGIN = "http://localhost:3000";

function request(options: {
  body?: unknown;
  rawBody?: string;
  contentType?: string | null;
  origin?: string | null;
  contentLengthOverride?: string;
}) {
  const headers = new Headers();
  if (options.contentType !== null) {
    headers.set("content-type", options.contentType ?? "application/json");
  }
  if (options.origin !== null) {
    headers.set("origin", options.origin ?? ALLOWED_ORIGIN);
  }
  if (options.contentLengthOverride) {
    headers.set("content-length", options.contentLengthOverride);
  }

  return new NextRequest("http://localhost:3000/api/checkout", {
    method: "POST",
    headers,
    body: options.rawBody ?? JSON.stringify(options.body ?? {}),
  });
}

const validLookup = {
  ok: true as const,
  lookup: {
    formatId: "digital",
    formatType: "digital",
    kind: "digital" as const,
    commerceEnabled: true,
    price: { priceId: "price_123", productId: "prod_123", unitAmount: 999, currency: "usd" },
    fulfillment: {
      objectKey: "albums/the-long-room/the-long-room-test-download.zip",
      downloadFilename: "the-long-room.zip",
      contentType: "application/zip",
      downloadEnabled: true,
    },
    verificationStatus: "verified" as const,
    albumId: "album-1",
    albumSlug: "the-long-room",
  },
};

beforeEach(() => {
  getTrustedCommerceFormatMock.mockReset();
  createTestCheckoutSessionMock.mockReset();
  __resetRateLimitsForTests();
  vi.unstubAllEnvs();
  vi.stubEnv("NODE_ENV", "development");
});

describe("POST /api/checkout", () => {
  it("creates a Checkout Session for a valid request", async () => {
    getTrustedCommerceFormatMock.mockResolvedValue(validLookup);
    createTestCheckoutSessionMock.mockResolvedValue({ ok: true, url: "https://checkout.stripe.com/test" });

    const response = await POST(request({ body: { albumSlug: "the-long-room", formatId: "digital" } }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ url: "https://checkout.stripe.com/test" });
  });

  it("rejects invalid JSON", async () => {
    const response = await POST(request({ rawBody: "{not valid json" }));
    expect(response.status).toBe(400);
  });

  it("rejects the wrong content type", async () => {
    const response = await POST(
      request({ body: { albumSlug: "the-long-room", formatId: "digital" }, contentType: "text/plain" }),
    );
    expect(response.status).toBe(400);
  });

  it("rejects a missing albumSlug", async () => {
    const response = await POST(request({ body: { formatId: "digital" } }));
    expect(response.status).toBe(400);
  });

  it("rejects a missing formatId", async () => {
    const response = await POST(request({ body: { albumSlug: "the-long-room" } }));
    expect(response.status).toBe(400);
  });

  it("rejects extra browser-supplied commerce fields", async () => {
    const response = await POST(
      request({ body: { albumSlug: "the-long-room", formatId: "digital", priceId: "price_evil" } }),
    );
    expect(response.status).toBe(400);
    expect(getTrustedCommerceFormatMock).not.toHaveBeenCalled();
  });

  it("rejects an invalid origin", async () => {
    const response = await POST(
      request({ body: { albumSlug: "the-long-room", formatId: "digital" }, origin: "https://evil.example.com" }),
    );
    expect(response.status).toBe(403);
    expect(getTrustedCommerceFormatMock).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown album", async () => {
    getTrustedCommerceFormatMock.mockResolvedValue({ ok: false, reason: "albumNotFound" });
    const response = await POST(request({ body: { albumSlug: "does-not-exist", formatId: "digital" } }));
    expect(response.status).toBe(404);
  });

  it("returns 404 for an unknown format", async () => {
    getTrustedCommerceFormatMock.mockResolvedValue({ ok: false, reason: "formatNotFound" });
    const response = await POST(request({ body: { albumSlug: "the-long-room", formatId: "cassette" } }));
    expect(response.status).toBe(404);
  });

  it("returns 409 for a physical format", async () => {
    getTrustedCommerceFormatMock.mockResolvedValue({
      ok: false,
      reason: "notReady",
      readinessReason: "notDigital",
    });
    const response = await POST(request({ body: { albumSlug: "the-long-room", formatId: "vinyl" } }));
    expect(response.status).toBe(409);
    expect(createTestCheckoutSessionMock).not.toHaveBeenCalled();
  });

  it("returns 409 when commerce is disabled for the format", async () => {
    getTrustedCommerceFormatMock.mockResolvedValue({
      ok: false,
      reason: "notReady",
      readinessReason: "commerceDisabled",
    });
    const response = await POST(request({ body: { albumSlug: "the-long-room", formatId: "digital" } }));
    expect(response.status).toBe(409);
  });

  it("returns 503 when Stripe is unavailable", async () => {
    getTrustedCommerceFormatMock.mockResolvedValue(validLookup);
    createTestCheckoutSessionMock.mockResolvedValue({ ok: false, reason: "stripeUnavailable" });

    const response = await POST(request({ body: { albumSlug: "the-long-room", formatId: "digital" } }));
    expect(response.status).toBe(503);
  });

  it("returns 502 on a sanitized Stripe/price verification failure", async () => {
    getTrustedCommerceFormatMock.mockResolvedValue(validLookup);
    createTestCheckoutSessionMock.mockResolvedValue({
      ok: false,
      reason: "priceInvalid",
      detail: "amountMismatch",
    });

    const response = await POST(request({ body: { albumSlug: "the-long-room", formatId: "digital" } }));
    expect(response.status).toBe(502);
    const json = await response.json();
    expect(JSON.stringify(json)).not.toContain("price_");
  });

  it("never leaks the checkout URL, price id, or R2 key in an error response", async () => {
    getTrustedCommerceFormatMock.mockResolvedValue(validLookup);
    createTestCheckoutSessionMock.mockResolvedValue({ ok: false, reason: "stripeError" });

    const response = await POST(request({ body: { albumSlug: "the-long-room", formatId: "digital" } }));
    const text = JSON.stringify(await response.json());
    expect(text).not.toMatch(/price_|checkout\.stripe\.com|albums\//);
  });

  it("rejects a request whose Content-Length exceeds the body-size ceiling", async () => {
    const response = await POST(
      request({ body: { albumSlug: "the-long-room", formatId: "digital" }, contentLengthOverride: "999999" }),
    );
    expect(response.status).toBe(413);
    expect(getTrustedCommerceFormatMock).not.toHaveBeenCalled();
  });

  it("rejects a request with no Origin header", async () => {
    const response = await POST(request({ body: { albumSlug: "the-long-room", formatId: "digital" }, origin: null }));
    expect(response.status).toBe(403);
  });

  it("sets Cache-Control: no-store on a successful response", async () => {
    getTrustedCommerceFormatMock.mockResolvedValue(validLookup);
    createTestCheckoutSessionMock.mockResolvedValue({ ok: true, url: "https://checkout.stripe.com/test" });

    const response = await POST(request({ body: { albumSlug: "the-long-room", formatId: "digital" } }));
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("rate-limits repeated Checkout attempts from the same client with a Retry-After header", async () => {
    getTrustedCommerceFormatMock.mockResolvedValue(validLookup);
    createTestCheckoutSessionMock.mockResolvedValue({ ok: true, url: "https://checkout.stripe.com/test" });

    const body = { albumSlug: "the-long-room", formatId: "digital" };
    let lastResponse;
    for (let i = 0; i < 11; i++) {
      lastResponse = await POST(request({ body }));
    }

    expect(lastResponse!.status).toBe(429);
    expect(lastResponse!.headers.get("Retry-After")).toBeTruthy();
    expect(lastResponse!.headers.get("cache-control")).toBe("no-store");
  });
});
