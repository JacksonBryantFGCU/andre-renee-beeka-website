import { describe, expect, it } from "vitest";
import { validateCheckoutRequestBody } from "../checkout-request";

describe("validateCheckoutRequestBody", () => {
  it("accepts a valid request", () => {
    const result = validateCheckoutRequestBody({ albumSlug: "the-long-room", formatId: "digital" });
    expect(result).toEqual({ ok: true, data: { albumSlug: "the-long-room", formatId: "digital" } });
  });

  it("rejects a missing albumSlug", () => {
    const result = validateCheckoutRequestBody({ formatId: "digital" });
    expect(result.ok).toBe(false);
  });

  it("rejects a missing formatId", () => {
    const result = validateCheckoutRequestBody({ albumSlug: "the-long-room" });
    expect(result.ok).toBe(false);
  });

  it("rejects unexpected extra properties", () => {
    const result = validateCheckoutRequestBody({
      albumSlug: "the-long-room",
      formatId: "digital",
      priceId: "price_shouldNotBeAccepted",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects an unsafe slug shape", () => {
    const result = validateCheckoutRequestBody({ albumSlug: "../etc/passwd", formatId: "digital" });
    expect(result.ok).toBe(false);
  });

  it("rejects a non-string formatId", () => {
    const result = validateCheckoutRequestBody({ albumSlug: "the-long-room", formatId: 1 });
    expect(result.ok).toBe(false);
  });

  it("rejects an overly long slug", () => {
    const result = validateCheckoutRequestBody({ albumSlug: "a".repeat(200), formatId: "digital" });
    expect(result.ok).toBe(false);
  });
});
