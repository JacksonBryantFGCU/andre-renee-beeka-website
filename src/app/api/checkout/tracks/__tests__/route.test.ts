import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { resolveTrustedTrackSelectionMock, createTrackCheckoutSessionMock, idempotencyKeyMock } =
  vi.hoisted(() => ({
    resolveTrustedTrackSelectionMock: vi.fn(),
    createTrackCheckoutSessionMock: vi.fn(),
    idempotencyKeyMock: vi.fn(
      (clientKey: string, albumSlug: string, ids: readonly string[]) =>
        `checkout:tracks:${clientKey}:${albumSlug}:${[...ids].sort().join(",")}:test`,
    ),
  }));

vi.mock("@/commerce/track-lookup", () => ({
  resolveTrustedTrackSelection: resolveTrustedTrackSelectionMock,
}));
vi.mock("@/commerce/track-checkout-session", () => ({
  createTrackCheckoutSession: createTrackCheckoutSessionMock,
  buildTrackCheckoutIdempotencyKey: idempotencyKeyMock,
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
} = {}) {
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

  return new NextRequest("http://localhost:3000/api/checkout/tracks", {
    method: "POST",
    headers,
    body: options.rawBody ?? JSON.stringify(options.body ?? {}),
  });
}

function trustedTrack(trackId: string, trackNumber: number, unitAmount: number) {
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
  };
}

const validSelection = {
  ok: true as const,
  selection: {
    albumId: "album-1",
    albumSlug: "the-long-room",
    tracks: [trustedTrack("t01", 1, 149), trustedTrack("t02", 2, 199)],
    totalUnitAmount: 348,
    currency: "usd",
  },
};

beforeEach(() => {
  __resetRateLimitsForTests();
  resolveTrustedTrackSelectionMock.mockReset();
  createTrackCheckoutSessionMock.mockReset();
  idempotencyKeyMock.mockClear();
});

describe("POST /api/checkout/tracks", () => {
  it("creates a Session for one selected track", async () => {
    resolveTrustedTrackSelectionMock.mockResolvedValue({
      ok: true,
      selection: { ...validSelection.selection, tracks: [trustedTrack("t01", 1, 149)], totalUnitAmount: 149 },
    });
    createTrackCheckoutSessionMock.mockResolvedValue({
      ok: true,
      url: "https://checkout.stripe.com/c/pay/cs_test_single",
    });

    const response = await POST(request({ body: { albumSlug: "the-long-room", selectedTrackIds: ["t01"] } }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: "https://checkout.stripe.com/c/pay/cs_test_single" });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("creates a Session for several selected tracks", async () => {
    resolveTrustedTrackSelectionMock.mockResolvedValue(validSelection);
    createTrackCheckoutSessionMock.mockResolvedValue({
      ok: true,
      url: "https://checkout.stripe.com/c/pay/cs_test_multi",
    });

    const response = await POST(
      request({ body: { albumSlug: "the-long-room", selectedTrackIds: ["t01", "t02"] } }),
    );

    expect(response.status).toBe(200);
    // The TRUSTED selection is what reaches Session creation, not the request.
    expect(createTrackCheckoutSessionMock).toHaveBeenCalledWith(
      validSelection.selection,
      expect.any(String),
      expect.any(String),
    );
  });

  it("passes the request's ids to the resolver and uses only its result", async () => {
    resolveTrustedTrackSelectionMock.mockResolvedValue(validSelection);
    createTrackCheckoutSessionMock.mockResolvedValue({ ok: true, url: "https://checkout.stripe.com/x" });

    // Requested in reverse; the resolver returns album order and that is what
    // the Session is built from.
    await POST(request({ body: { albumSlug: "the-long-room", selectedTrackIds: ["t02", "t01"] } }));

    expect(resolveTrustedTrackSelectionMock).toHaveBeenCalledWith("the-long-room", ["t02", "t01"]);
    const [selectionArg] = createTrackCheckoutSessionMock.mock.calls[0];
    expect(selectionArg.tracks.map((t: { trackId: string }) => t.trackId)).toEqual(["t01", "t02"]);
  });

  it("builds a canonical idempotency key that ignores click order", async () => {
    resolveTrustedTrackSelectionMock.mockResolvedValue(validSelection);
    createTrackCheckoutSessionMock.mockResolvedValue({ ok: true, url: "https://checkout.stripe.com/x" });

    await POST(request({ body: { albumSlug: "the-long-room", selectedTrackIds: ["t02", "t01"] } }));
    const keyA = idempotencyKeyMock.mock.results[0].value;

    __resetRateLimitsForTests();
    idempotencyKeyMock.mockClear();

    await POST(request({ body: { albumSlug: "the-long-room", selectedTrackIds: ["t01", "t02"] } }));
    const keyB = idempotencyKeyMock.mock.results[0].value;

    expect(keyA).toBe(keyB);
  });

  /* --- Request validation ------------------------------------------------ */

  it.each([
    ["an empty selection", { albumSlug: "the-long-room", selectedTrackIds: [] }],
    ["duplicate ids", { albumSlug: "the-long-room", selectedTrackIds: ["t01", "t01"] }],
    ["too many tracks", { albumSlug: "the-long-room", selectedTrackIds: Array.from({ length: 26 }, (_u, i) => `t${i}`) }],
    ["an unknown field", { albumSlug: "the-long-room", selectedTrackIds: ["t01"], unitAmount: 1 }],
    ["a browser-supplied price", { albumSlug: "the-long-room", selectedTrackIds: ["t01"], stripePriceId: "price_evil" }],
    ["a browser-supplied success url", { albumSlug: "the-long-room", selectedTrackIds: ["t01"], successUrl: "https://evil.example" }],
    ["a malformed slug", { albumSlug: "../../etc", selectedTrackIds: ["t01"] }],
  ])("rejects %s with 400 and never reaches Stripe", async (_label, body) => {
    const response = await POST(request({ body }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalidRequest" });
    expect(resolveTrustedTrackSelectionMock).not.toHaveBeenCalled();
    expect(createTrackCheckoutSessionMock).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON", async () => {
    const response = await POST(request({ rawBody: "{not json" }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalidJson" });
  });

  it("requires a JSON content type", async () => {
    const response = await POST(request({ contentType: "text/plain" }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalidContentType" });
  });

  it("rejects an oversized body before parsing it", async () => {
    const response = await POST(request({ contentLengthOverride: String(5 * 1024) }));
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "bodyTooLarge" });
  });

  /* --- Origin and rate limiting ------------------------------------------ */

  it.each([
    ["a foreign origin", "https://evil.example"],
    ["a missing origin", null],
  ])("rejects %s with 403", async (_label, origin) => {
    const response = await POST(
      request({ body: { albumSlug: "the-long-room", selectedTrackIds: ["t01"] }, origin }),
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "invalidOrigin" });
    expect(resolveTrustedTrackSelectionMock).not.toHaveBeenCalled();
  });

  it("rate limits repeated attempts and sends Retry-After", async () => {
    resolveTrustedTrackSelectionMock.mockResolvedValue(validSelection);
    createTrackCheckoutSessionMock.mockResolvedValue({ ok: true, url: "https://checkout.stripe.com/x" });

    const send = () =>
      POST(request({ body: { albumSlug: "the-long-room", selectedTrackIds: ["t01"] } }));

    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect((await send()).status).toBe(200);
    }

    const limited = await send();
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ error: "rateLimited" });
    expect(limited.headers.get("retry-after")).toBeTruthy();
  });

  /* --- Trusted selection failures ---------------------------------------- */

  it.each([
    ["albumNotFound", 404, { error: "notFound" }],
    ["trackNotFound", 404, { error: "notFound" }],
    ["trackNotReady", 409, { error: "notReady" }],
    ["mixedCurrency", 409, { error: "notReady" }],
    ["unsafeTotal", 409, { error: "notReady" }],
    ["sanityUnconfigured", 503, { error: "unavailable" }],
  ])("maps a %s selection failure to %i", async (reason, status, body) => {
    resolveTrustedTrackSelectionMock.mockResolvedValue({ ok: false, reason });

    const response = await POST(
      request({ body: { albumSlug: "the-long-room", selectedTrackIds: ["t01"] } }),
    );

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual(body);
    expect(createTrackCheckoutSessionMock).not.toHaveBeenCalled();
  });

  /* --- Stripe failures ---------------------------------------------------- */

  it.each([
    [{ ok: false, reason: "priceInvalid", trackId: "t01", detail: "amountMismatch" }, 502, "stripeFailure"],
    [{ ok: false, reason: "duplicatePriceReference", trackId: "t02" }, 502, "stripeFailure"],
    [{ ok: false, reason: "stripeError" }, 502, "stripeFailure"],
    [{ ok: false, reason: "stripeUnavailable" }, 503, "stripeUnavailable"],
  ])("maps a Stripe failure to the right status", async (sessionResult, status, error) => {
    resolveTrustedTrackSelectionMock.mockResolvedValue(validSelection);
    createTrackCheckoutSessionMock.mockResolvedValue(sessionResult);

    const response = await POST(
      request({ body: { albumSlug: "the-long-room", selectedTrackIds: ["t01", "t02"] } }),
    );

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error });
  });

  it("never leaks a private identifier in an error response", async () => {
    resolveTrustedTrackSelectionMock.mockResolvedValue(validSelection);
    createTrackCheckoutSessionMock.mockResolvedValue({
      ok: false,
      reason: "priceInvalid",
      trackId: "t01",
      detail: "amountMismatch",
    });

    const response = await POST(
      request({ body: { albumSlug: "the-long-room", selectedTrackIds: ["t01"] } }),
    );
    const text = JSON.stringify(await response.json());

    expect(text).not.toContain("price_");
    expect(text).not.toContain("prod_");
    expect(text).not.toContain("albums/");
    expect(text).not.toContain(".flac");
  });
});
