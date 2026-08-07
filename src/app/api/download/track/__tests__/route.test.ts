import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { authorizePurchasedTrackDownloadMock, createPresignedDownloadUrlMock } = vi.hoisted(() => ({
  authorizePurchasedTrackDownloadMock: vi.fn(),
  createPresignedDownloadUrlMock: vi.fn(),
}));

vi.mock("@/commerce/track-download-authorization", () => ({
  authorizePurchasedTrackDownload: authorizePurchasedTrackDownloadMock,
}));
vi.mock("@/commerce/r2", () => ({ createPresignedDownloadUrl: createPresignedDownloadUrlMock }));

import { __resetRateLimitsForTests } from "@/commerce/rate-limit";
import { POST } from "../route";

const ALLOWED_ORIGIN = "http://localhost:3000";
const SESSION_ID = "cs_test_abc123";
const PRESIGNED_URL = "https://r2.example.com/albums/x/tracks/t01.mp3?X-Amz-Signature=secret";

function request(
  options: {
    body?: unknown;
    rawBody?: string;
    contentType?: string | null;
    origin?: string | null;
    contentLengthOverride?: string;
  } = {},
) {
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

  return new NextRequest("http://localhost:3000/api/download/track", {
    method: "POST",
    headers,
    body: options.rawBody ?? JSON.stringify(options.body ?? { sessionId: SESSION_ID, trackId: "t01" }),
  });
}

const authorized = {
  ok: true as const,
  albumSlug: "the-long-room",
  trackId: "t01",
  objectKey: "albums/the-long-room/tracks/t01.mp3",
  downloadFilename: "01 - First Track.mp3",
  contentType: "audio/mpeg",
};

const presigned = {
  ok: true as const,
  url: PRESIGNED_URL,
  expiresAt: new Date(Date.now() + 300_000),
  expiresInSeconds: 300,
  contentDisposition: 'attachment; filename="01 - First Track.mp3"',
};

beforeEach(() => {
  __resetRateLimitsForTests();
  authorizePurchasedTrackDownloadMock.mockReset();
  createPresignedDownloadUrlMock.mockReset();
  authorizePurchasedTrackDownloadMock.mockResolvedValue(authorized);
  createPresignedDownloadUrlMock.mockResolvedValue(presigned);
});

describe("POST /api/download/track", () => {
  it("returns a temporary URL and safe filename for a purchased track", async () => {
    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      url: PRESIGNED_URL,
      filename: "01 - First Track.mp3",
      expiresInSeconds: 300,
    });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("presigns using the trusted object key and filename, never a request value", async () => {
    await POST(request({ body: { sessionId: SESSION_ID, trackId: "t01" } }));

    expect(createPresignedDownloadUrlMock).toHaveBeenCalledWith({
      objectKey: "albums/the-long-room/tracks/t01.mp3",
      filename: "01 - First Track.mp3",
      contentType: "audio/mpeg",
    });
    // No expiration is passed from the route — the helper's fixed policy applies.
    expect(createPresignedDownloadUrlMock.mock.calls[0][0]).not.toHaveProperty("expiresInSeconds");
  });

  it("returns only the URL, filename, and expiry — no key, Stripe ID, or session detail", async () => {
    const payload = (await (await POST(request())).json()) as Record<string, unknown>;

    // A presigned URL necessarily addresses the object it signs, so the path
    // appears inside `url` — that is the credential the customer needs, not a
    // leak. What must NOT appear is a separately exposed object key, any
    // Stripe identifier, or anything about the Session.
    expect(Object.keys(payload).sort()).toEqual(["expiresInSeconds", "filename", "ok", "url"]);
    expect(payload).not.toHaveProperty("objectKey");
    expect(payload).not.toHaveProperty("contentType");

    const withoutUrl = JSON.stringify({ ...payload, url: undefined });
    expect(withoutUrl).not.toContain("albums/");
    expect(withoutUrl).not.toContain("price_");
    expect(withoutUrl).not.toContain("prod_");
    expect(withoutUrl).not.toContain(SESSION_ID);
  });

  it("never logs the presigned URL, the object key, or the full session id", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    await POST(request());

    const logged = logSpy.mock.calls.map((call) => call.join(" ")).join("\n");
    expect(logged).not.toContain(PRESIGNED_URL);
    expect(logged).not.toContain("X-Amz-Signature");
    expect(logged).not.toContain("albums/the-long-room/tracks");
    expect(logged).not.toContain(SESSION_ID);
    logSpy.mockRestore();
  });

  /* --- Request validation ------------------------------------------------ */

  it.each([
    ["a missing track id", { sessionId: SESSION_ID }],
    ["a malformed session id", { sessionId: "nope", trackId: "t01" }],
    ["an array of track ids", { sessionId: SESSION_ID, trackId: ["t01", "t02"] }],
    ["a browser-supplied object key", { sessionId: SESSION_ID, trackId: "t01", objectKey: "x" }],
    ["a browser-supplied filename", { sessionId: SESSION_ID, trackId: "t01", filename: "free.mp3" }],
    ["a browser-supplied expiration", { sessionId: SESSION_ID, trackId: "t01", expiresInSeconds: 604800 }],
  ])("rejects %s with 400 and never authorizes", async (_label, body) => {
    const response = await POST(request({ body }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalidRequest" });
    expect(authorizePurchasedTrackDownloadMock).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON", async () => {
    const response = await POST(request({ rawBody: "{oops" }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalidJson" });
  });

  it("requires a JSON content type", async () => {
    const response = await POST(request({ contentType: "text/plain" }));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalidContentType" });
  });

  it("rejects an oversized body before parsing", async () => {
    const response = await POST(request({ contentLengthOverride: String(5 * 1024) }));
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "bodyTooLarge" });
  });

  it.each([
    ["a foreign origin", "https://evil.example"],
    ["a missing origin", null],
  ])("rejects %s with 403", async (_label, origin) => {
    const response = await POST(request({ origin }));

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "invalidOrigin" });
    expect(authorizePurchasedTrackDownloadMock).not.toHaveBeenCalled();
  });

  /* --- Rate limiting ------------------------------------------------------ */

  it("allows a realistic multi-track download burst, then limits with Retry-After", async () => {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      expect((await POST(request())).status).toBe(200);
    }

    const limited = await POST(request());
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ error: "rateLimited" });
    expect(limited.headers.get("retry-after")).toBeTruthy();
  });

  /* --- Authorization failures --------------------------------------------- */

  it.each([
    ["invalidSessionId", 400],
    ["invalidTrackId", 400],
    ["sessionNotFound", 404],
    ["trackNotPurchased", 404],
    ["unpaid", 409],
    ["expiredUnpaid", 409],
    ["wrongPurchaseKind", 409],
    ["sessionUnverifiable", 409],
    ["downloadDisabled", 409],
    ["unverifiedCommerce", 409],
    ["trackUnavailable", 409],
    ["fulfillmentMisconfigured", 409],
    ["stripeUnavailable", 502],
    ["r2Unavailable", 502],
    ["objectNotFound", 503],
    ["objectForbidden", 503],
    ["objectMetadataMismatch", 503],
    ["albumUnavailable", 503],
  ])("maps %s to %i with a sanitized body", async (reason, status) => {
    authorizePurchasedTrackDownloadMock.mockResolvedValue({ ok: false, reason });

    const response = await POST(request());

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error: "notAuthorized" });
    expect(createPresignedDownloadUrlMock).not.toHaveBeenCalled();
  });

  it("gives an unpurchased track the same answer as an unknown session", async () => {
    authorizePurchasedTrackDownloadMock.mockResolvedValue({ ok: false, reason: "trackNotPurchased" });
    const unpurchased = await POST(request());

    authorizePurchasedTrackDownloadMock.mockResolvedValue({ ok: false, reason: "sessionNotFound" });
    const unknown = await POST(request());

    // Probing track IDs must not reveal which ones exist.
    expect(unpurchased.status).toBe(unknown.status);
    expect(await unpurchased.json()).toEqual(await unknown.json());
  });

  it("returns 503 when presigning itself fails", async () => {
    createPresignedDownloadUrlMock.mockResolvedValue({ ok: false, reason: "notConfigured" });

    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "unavailable" });
  });

  /* --- Cross-kind isolation ------------------------------------------------ */

  it("refuses a full-album Session at the track endpoint", async () => {
    authorizePurchasedTrackDownloadMock.mockResolvedValue({ ok: false, reason: "wrongPurchaseKind" });

    const response = await POST(request());
    expect(response.status).toBe(409);
    expect(createPresignedDownloadUrlMock).not.toHaveBeenCalled();
  });

  it("passes the requested track id through to authorization unchanged", async () => {
    await POST(request({ body: { sessionId: SESSION_ID, trackId: "t02" } }));
    expect(authorizePurchasedTrackDownloadMock).toHaveBeenCalledWith(SESSION_ID, "t02");
  });
});
