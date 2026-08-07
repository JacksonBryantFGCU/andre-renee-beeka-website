import { describe, expect, it } from "vitest";
import { validateTrackDownloadRequestBody } from "../track-download-request";

const valid = { sessionId: "cs_test_abc123", trackId: "t01" };

describe("validateTrackDownloadRequestBody", () => {
  it("accepts a well-formed request", () => {
    expect(validateTrackDownloadRequestBody(valid)).toEqual({ ok: true, data: valid });
  });

  it("accepts a live-shaped session id (rejection happens at verification, not parsing)", () => {
    expect(validateTrackDownloadRequestBody({ ...valid, sessionId: "cs_live_abc123" }).ok).toBe(true);
  });

  it.each([
    ["a missing session id", { trackId: "t01" }],
    ["a missing track id", { sessionId: "cs_test_abc123" }],
    ["an empty track id", { sessionId: "cs_test_abc123", trackId: "" }],
    ["a malformed session id", { sessionId: "not-a-session", trackId: "t01" }],
    ["a session id with a path", { sessionId: "cs_test_../../x", trackId: "t01" }],
    ["an uppercase track id", { sessionId: "cs_test_abc123", trackId: "T01" }],
    ["a traversing track id", { sessionId: "cs_test_abc123", trackId: "../../etc" }],
    ["an over-long track id", { sessionId: "cs_test_abc123", trackId: "t".repeat(65) }],
    ["a null body", null],
    ["a string body", "cs_test_abc123"],
    ["an array body", []],
  ])("rejects %s", (_label, body) => {
    expect(validateTrackDownloadRequestBody(body)).toEqual({ ok: false, reason: "invalidShape" });
  });

  it("rejects an array of track ids — one request authorizes one track", () => {
    expect(
      validateTrackDownloadRequestBody({ sessionId: "cs_test_abc123", trackId: ["t01", "t02"] }),
    ).toEqual({ ok: false, reason: "invalidShape" });
  });

  it.each([
    ["a Stripe Price ID", { stripePriceId: "price_evil" }],
    ["a Stripe Product ID", { stripeProductId: "prod_evil" }],
    ["an R2 object key", { objectKey: "albums/x/tracks/y.flac" }],
    ["a filename", { filename: "free.flac" }],
    ["a content type", { contentType: "audio/flac" }],
    ["a file size", { approxFileSizeBytes: 1 }],
    ["an expiration", { expiresInSeconds: 604800 }],
    ["a download URL", { url: "https://evil.example/x" }],
    ["an album slug", { albumSlug: "another-album" }],
    ["an amount", { amountTotal: 0 }],
    ["a currency", { currency: "usd" }],
    ["a purchase kind", { purchaseKind: "album" }],
  ])("rejects a body carrying %s", (_label, extra) => {
    expect(validateTrackDownloadRequestBody({ ...valid, ...extra })).toEqual({
      ok: false,
      reason: "invalidShape",
    });
  });
});
