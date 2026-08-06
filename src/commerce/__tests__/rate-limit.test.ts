import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __resetRateLimitsForTests, checkRateLimit, getClientIdentifier } from "../rate-limit";

beforeEach(() => {
  __resetRateLimitsForTests();
  vi.unstubAllEnvs();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("checkRateLimit", () => {
  it("allows requests up to the limit", () => {
    const config = { limit: 3, windowMs: 60_000 };
    expect(checkRateLimit("k1", config).allowed).toBe(true);
    expect(checkRateLimit("k1", config).allowed).toBe(true);
    expect(checkRateLimit("k1", config).allowed).toBe(true);
  });

  it("blocks once the limit is exceeded, with a positive Retry-After", () => {
    const config = { limit: 2, windowMs: 60_000 };
    checkRateLimit("k2", config);
    checkRateLimit("k2", config);
    const result = checkRateLimit("k2", config);
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
    expect(result.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("resets after the window elapses", () => {
    vi.useFakeTimers();
    const config = { limit: 1, windowMs: 1000 };
    expect(checkRateLimit("k3", config).allowed).toBe(true);
    expect(checkRateLimit("k3", config).allowed).toBe(false);

    vi.advanceTimersByTime(1001);

    expect(checkRateLimit("k3", config).allowed).toBe(true);
  });

  it("keeps different keys independent", () => {
    const config = { limit: 1, windowMs: 60_000 };
    expect(checkRateLimit("a", config).allowed).toBe(true);
    expect(checkRateLimit("b", config).allowed).toBe(true);
    expect(checkRateLimit("a", config).allowed).toBe(false);
  });

  it("bypasses only when NODE_ENV=test and the explicit flag is set", () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("COMMERCE_RATE_LIMIT_BYPASS", "1");
    const config = { limit: 1, windowMs: 60_000 };
    expect(checkRateLimit("k4", config).allowed).toBe(true);
    expect(checkRateLimit("k4", config).allowed).toBe(true);
    expect(checkRateLimit("k4", config).allowed).toBe(true);
  });

  it("does not bypass without the explicit flag, even in the test environment", () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("COMMERCE_RATE_LIMIT_BYPASS", "");
    const config = { limit: 1, windowMs: 60_000 };
    expect(checkRateLimit("k5", config).allowed).toBe(true);
    expect(checkRateLimit("k5", config).allowed).toBe(false);
  });
});

describe("getClientIdentifier", () => {
  it("never surfaces the raw IP address in the returned key", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.42" });
    const key = getClientIdentifier({ headers }, "checkout");
    expect(key).not.toContain("203.0.113.42");
  });

  it("scopes the same client differently per scope", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.42" });
    const checkoutKey = getClientIdentifier({ headers }, "checkout");
    const downloadKey = getClientIdentifier({ headers }, "download");
    expect(checkoutKey).not.toBe(downloadKey);
  });

  it("is deterministic for the same client and scope", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.42" });
    const key1 = getClientIdentifier({ headers }, "checkout");
    const key2 = getClientIdentifier({ headers }, "checkout");
    expect(key1).toBe(key2);
  });
});
