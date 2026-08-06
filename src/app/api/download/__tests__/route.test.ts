import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { authorizeDigitalDownloadMock, createPresignedDownloadUrlMock } = vi.hoisted(() => ({
  authorizeDigitalDownloadMock: vi.fn(),
  createPresignedDownloadUrlMock: vi.fn(),
}));

vi.mock("@/commerce/download-authorization", () => ({ authorizeDigitalDownload: authorizeDigitalDownloadMock }));
vi.mock("@/commerce/r2", () => ({ createPresignedDownloadUrl: createPresignedDownloadUrlMock }));

import { __resetRateLimitsForTests } from "@/commerce/rate-limit";
import { POST } from "../route";

const ALLOWED_ORIGIN = "http://localhost:3000";
const VALID_SESSION_ID = "cs_test_abc123";

function request(options: {
  body?: unknown;
  rawBody?: string;
  contentType?: string | null;
  origin?: string | null;
  contentLengthOverride?: string;
}) {
  const headers = new Headers();
  if (options.contentType !== null) headers.set("content-type", options.contentType ?? "application/json");
  if (options.origin !== null) headers.set("origin", options.origin ?? ALLOWED_ORIGIN);
  if (options.contentLengthOverride) headers.set("content-length", options.contentLengthOverride);

  return new NextRequest("http://localhost:3000/api/download", {
    method: "POST",
    headers,
    body: options.rawBody ?? JSON.stringify(options.body ?? {}),
  });
}

const authorized = {
  ok: true as const,
  albumSlug: "the-long-room",
  formatId: "digital",
  objectKey: "albums/the-long-room/the-long-room-test-download.zip",
  downloadFilename: "the-long-room.zip",
  contentType: "application/zip",
};

const presignedUrl = "https://r2.example.com/albums/the-long-room-test-download.zip?X-Amz-Signature=super-secret";

beforeEach(() => {
  authorizeDigitalDownloadMock.mockReset();
  createPresignedDownloadUrlMock.mockReset();
  __resetRateLimitsForTests();
  vi.unstubAllEnvs();
  vi.stubEnv("NODE_ENV", "development");
});

describe("POST /api/download", () => {
  it("generates a presigned URL for a fully authorized session", async () => {
    authorizeDigitalDownloadMock.mockResolvedValue(authorized);
    createPresignedDownloadUrlMock.mockResolvedValue({
      ok: true,
      url: presignedUrl,
      expiresAt: new Date("2026-01-01T00:05:00.000Z"),
      expiresInSeconds: 300,
      contentDisposition: 'attachment; filename="the-long-room.zip"',
    });

    const response = await POST(request({ body: { sessionId: VALID_SESSION_ID } }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      downloadUrl: presignedUrl,
      expiresAt: "2026-01-01T00:05:00.000Z",
      filename: "the-long-room.zip",
    });
    expect(createPresignedDownloadUrlMock).toHaveBeenCalledWith({
      objectKey: authorized.objectKey,
      filename: authorized.downloadFilename,
      contentType: authorized.contentType,
    });
  });

  it("sets Cache-Control: no-store on a successful response", async () => {
    authorizeDigitalDownloadMock.mockResolvedValue(authorized);
    createPresignedDownloadUrlMock.mockResolvedValue({
      ok: true,
      url: presignedUrl,
      expiresAt: new Date(),
      expiresInSeconds: 300,
      contentDisposition: "attachment",
    });

    const response = await POST(request({ body: { sessionId: VALID_SESSION_ID } }));
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("sets Cache-Control: no-store on an authorization-denied response", async () => {
    authorizeDigitalDownloadMock.mockResolvedValue({ ok: false, reason: "unpaid" });
    const response = await POST(request({ body: { sessionId: VALID_SESSION_ID } }));
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("returns 503 when presigning fails", async () => {
    authorizeDigitalDownloadMock.mockResolvedValue(authorized);
    createPresignedDownloadUrlMock.mockResolvedValue({ ok: false, reason: "notConfigured" });

    const response = await POST(request({ body: { sessionId: VALID_SESSION_ID } }));
    expect(response.status).toBe(503);
  });

  it("rejects an unpaid session with 409 and never presigns", async () => {
    authorizeDigitalDownloadMock.mockResolvedValue({ ok: false, reason: "unpaid" });
    const response = await POST(request({ body: { sessionId: VALID_SESSION_ID } }));
    expect(response.status).toBe(409);
    expect(createPresignedDownloadUrlMock).not.toHaveBeenCalled();
  });

  it("returns 404 for a session Stripe cannot find", async () => {
    authorizeDigitalDownloadMock.mockResolvedValue({ ok: false, reason: "sessionNotFound" });
    const response = await POST(request({ body: { sessionId: VALID_SESSION_ID } }));
    expect(response.status).toBe(404);
  });

  it("returns 400 for an invalid session id shape", async () => {
    authorizeDigitalDownloadMock.mockResolvedValue({ ok: false, reason: "invalidSessionId" });
    // The request schema itself already rejects a malformed id before this
    // is reached in practice; this exercises the status-mapping path.
    const response = await POST(request({ body: { sessionId: "cs_test_abc123" } }));
    expect(response.status).toBe(400);
  });

  it("returns 503 when the R2 object is missing (a fulfillment-storage problem, not the customer's)", async () => {
    authorizeDigitalDownloadMock.mockResolvedValue({ ok: false, reason: "objectNotFound" });
    const response = await POST(request({ body: { sessionId: VALID_SESSION_ID } }));
    expect(response.status).toBe(503);
  });

  it("rejects a foreign origin before authorizing anything", async () => {
    const response = await POST(
      request({ body: { sessionId: VALID_SESSION_ID }, origin: "https://evil.example.com" }),
    );
    expect(response.status).toBe(403);
    expect(authorizeDigitalDownloadMock).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON", async () => {
    const response = await POST(request({ rawBody: "{not valid json" }));
    expect(response.status).toBe(400);
    expect(authorizeDigitalDownloadMock).not.toHaveBeenCalled();
  });

  it("rejects unknown request fields", async () => {
    const response = await POST(request({ body: { sessionId: VALID_SESSION_ID, extra: "field" } }));
    expect(response.status).toBe(400);
    expect(authorizeDigitalDownloadMock).not.toHaveBeenCalled();
  });

  it("rejects a browser-supplied object key", async () => {
    const response = await POST(
      request({ body: { sessionId: VALID_SESSION_ID, objectKey: "albums/evil.zip" } }),
    );
    expect(response.status).toBe(400);
    expect(authorizeDigitalDownloadMock).not.toHaveBeenCalled();
  });

  it("rejects a browser-supplied expiration", async () => {
    const response = await POST(
      request({ body: { sessionId: VALID_SESSION_ID, expiresInSeconds: 999999 } }),
    );
    expect(response.status).toBe(400);
    expect(authorizeDigitalDownloadMock).not.toHaveBeenCalled();
  });

  it("rejects a malformed session id shape without calling the authorizer", async () => {
    const response = await POST(request({ body: { sessionId: "not-a-real-session" } }));
    expect(response.status).toBe(400);
    expect(authorizeDigitalDownloadMock).not.toHaveBeenCalled();
  });

  it("never logs the signed URL", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    authorizeDigitalDownloadMock.mockResolvedValue(authorized);
    createPresignedDownloadUrlMock.mockResolvedValue({
      ok: true,
      url: presignedUrl,
      expiresAt: new Date(),
      expiresInSeconds: 300,
      contentDisposition: "attachment",
    });

    await POST(request({ body: { sessionId: VALID_SESSION_ID } }));

    const loggedText = logSpy.mock.calls.map((call) => call.join(" ")).join("\n");
    expect(loggedText).not.toContain(presignedUrl);
    expect(loggedText).not.toContain("X-Amz-Signature");
    expect(loggedText).not.toContain(VALID_SESSION_ID);
    logSpy.mockRestore();
  });

  it("rejects a request whose Content-Length exceeds the body-size ceiling", async () => {
    const response = await POST(
      request({ body: { sessionId: VALID_SESSION_ID }, contentLengthOverride: "999999" }),
    );
    expect(response.status).toBe(413);
    expect(authorizeDigitalDownloadMock).not.toHaveBeenCalled();
  });

  it("rejects a request with no Origin header", async () => {
    const response = await POST(request({ body: { sessionId: VALID_SESSION_ID }, origin: null }));
    expect(response.status).toBe(403);
  });

  it("rate-limits repeated download attempts from the same client with a Retry-After header", async () => {
    authorizeDigitalDownloadMock.mockResolvedValue(authorized);
    createPresignedDownloadUrlMock.mockResolvedValue({
      ok: true,
      url: presignedUrl,
      expiresAt: new Date(),
      expiresInSeconds: 300,
      contentDisposition: "attachment",
    });

    let lastResponse;
    for (let i = 0; i < 21; i++) {
      lastResponse = await POST(request({ body: { sessionId: VALID_SESSION_ID } }));
    }

    expect(lastResponse!.status).toBe(429);
    expect(lastResponse!.headers.get("Retry-After")).toBeTruthy();
  });
});
