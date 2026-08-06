import { afterEach, describe, expect, it, vi } from "vitest";
import { buildCancelUrl, buildSuccessUrl, getCanonicalOrigin, isAllowedOrigin } from "../origin";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getCanonicalOrigin", () => {
  it("falls back to localhost:3000 outside production when unset", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(getCanonicalOrigin()).toBe("http://localhost:3000");
  });

  it("returns null in production with no configured site URL", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(getCanonicalOrigin()).toBeNull();
  });

  it("derives the origin from a configured site URL", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.com/some/path");
    expect(getCanonicalOrigin()).toBe("https://example.com");
  });
});

describe("isAllowedOrigin", () => {
  it("allows localhost:3000 outside production", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(isAllowedOrigin("http://localhost:3000")).toBe(true);
  });

  it("rejects a foreign origin", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(isAllowedOrigin("https://evil.example.com")).toBe(false);
  });

  it("rejects a missing origin header", () => {
    expect(isAllowedOrigin(null)).toBe(false);
  });
});

describe("URL builders", () => {
  it("keeps the literal {CHECKOUT_SESSION_ID} placeholder for Stripe to substitute", () => {
    const url = buildSuccessUrl("https://example.com");
    expect(url).toBe("https://example.com/purchase/success?session_id={CHECKOUT_SESSION_ID}");
  });

  it("builds a cancel URL only from the canonical origin and trusted slug", () => {
    const url = buildCancelUrl("https://example.com", "the-long-room");
    expect(url).toBe("https://example.com/albums/the-long-room?checkout=cancelled");
  });
});
