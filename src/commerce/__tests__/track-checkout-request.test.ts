import { describe, expect, it } from "vitest";
import { validateTrackCheckoutRequestBody } from "../track-checkout-request";
import { MAX_TRACK_SELECTION } from "../track-validation";

const valid = { albumSlug: "the-long-room", selectedTrackIds: ["t01", "t02"] };

describe("validateTrackCheckoutRequestBody", () => {
  it("accepts one selected track", () => {
    const result = validateTrackCheckoutRequestBody({
      albumSlug: "the-long-room",
      selectedTrackIds: ["t01"],
    });

    expect(result).toEqual({
      ok: true,
      data: { albumSlug: "the-long-room", selectedTrackIds: ["t01"] },
    });
  });

  it("accepts several selected tracks", () => {
    expect(validateTrackCheckoutRequestBody(valid)).toEqual({ ok: true, data: valid });
  });

  it("accepts exactly the maximum selection", () => {
    const selectedTrackIds = Array.from({ length: MAX_TRACK_SELECTION }, (_u, i) => `t${i}`);
    expect(validateTrackCheckoutRequestBody({ albumSlug: "the-long-room", selectedTrackIds }).ok).toBe(
      true,
    );
  });

  it("rejects one more than the maximum", () => {
    const selectedTrackIds = Array.from({ length: MAX_TRACK_SELECTION + 1 }, (_u, i) => `t${i}`);
    expect(
      validateTrackCheckoutRequestBody({ albumSlug: "the-long-room", selectedTrackIds }),
    ).toEqual({ ok: false, reason: "tooManyTracks" });
  });

  it("rejects an empty selection", () => {
    expect(
      validateTrackCheckoutRequestBody({ albumSlug: "the-long-room", selectedTrackIds: [] }),
    ).toEqual({ ok: false, reason: "emptySelection" });
  });

  it("rejects duplicate track ids rather than de-duplicating them", () => {
    expect(
      validateTrackCheckoutRequestBody({
        albumSlug: "the-long-room",
        selectedTrackIds: ["t01", "t01"],
      }),
    ).toEqual({ ok: false, reason: "duplicateSelection" });
  });

  /* --- Browser-supplied commerce values are refused, not ignored --------- */

  it.each([
    ["a unit price", { unitAmount: 1 }],
    ["a total", { total: 0 }],
    ["a currency", { currency: "usd" }],
    ["a Stripe Price ID", { stripePriceId: "price_evil" }],
    ["a Stripe Product ID", { stripeProductId: "prod_evil" }],
    ["an R2 object key", { r2ObjectKey: "albums/x/y.flac" }],
    ["a download filename", { downloadFilename: "free.flac" }],
    ["a content type", { contentType: "audio/flac" }],
    ["a quantity", { quantity: 99 }],
    ["a success URL", { successUrl: "https://evil.example/steal" }],
    ["a cancel URL", { cancelUrl: "https://evil.example/steal" }],
    ["a checkout mode", { mode: "subscription" }],
  ])("rejects a body carrying %s", (_label, extra) => {
    expect(validateTrackCheckoutRequestBody({ ...valid, ...extra })).toEqual({
      ok: false,
      reason: "invalidShape",
    });
  });

  /* --- Shape ------------------------------------------------------------- */

  it.each([
    ["a missing album slug", { selectedTrackIds: ["t01"] }],
    ["a missing selection", { albumSlug: "the-long-room" }],
    ["an uppercase album slug", { albumSlug: "The-Long-Room", selectedTrackIds: ["t01"] }],
    ["a traversing album slug", { albumSlug: "../../etc", selectedTrackIds: ["t01"] }],
    ["a traversing track id", { albumSlug: "the-long-room", selectedTrackIds: ["../../etc"] }],
    ["an uppercase track id", { albumSlug: "the-long-room", selectedTrackIds: ["T01"] }],
    ["a non-string track id", { albumSlug: "the-long-room", selectedTrackIds: [1] }],
    ["a non-array selection", { albumSlug: "the-long-room", selectedTrackIds: "t01" }],
    ["a null body", null],
    ["a string body", "t01"],
    ["an array body", []],
  ])("rejects %s", (_label, body) => {
    expect(validateTrackCheckoutRequestBody(body)).toEqual({ ok: false, reason: "invalidShape" });
  });

  it("rejects an over-long track id", () => {
    expect(
      validateTrackCheckoutRequestBody({
        albumSlug: "the-long-room",
        selectedTrackIds: ["t".repeat(65)],
      }).ok,
    ).toBe(false);
  });
});
