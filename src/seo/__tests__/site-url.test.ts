import { describe, expect, it } from "vitest";
import { absoluteUrl, DEVELOPMENT_ORIGIN, normalizePath, resolveSiteUrl } from "../site-url";

describe("resolveSiteUrl", () => {
  describe("outside production", () => {
    const dev = { production: false };

    it("falls back to localhost when nothing is configured", () => {
      expect(resolveSiteUrl(undefined, dev)).toEqual({
        origin: DEVELOPMENT_ORIGIN,
        issue: null,
        developmentFallback: true,
      });
    });

    it("treats an empty or whitespace-only value as unconfigured", () => {
      expect(resolveSiteUrl("", dev).developmentFallback).toBe(true);
      expect(resolveSiteUrl("   ", dev).developmentFallback).toBe(true);
    });

    it("permits plain http, including localhost", () => {
      expect(resolveSiteUrl("http://localhost:3000", dev).origin).toBe("http://localhost:3000");
      expect(resolveSiteUrl("http://127.0.0.1:3000", dev).origin).toBe("http://127.0.0.1:3000");
    });

    it("still rejects a malformed value rather than falling back", () => {
      expect(resolveSiteUrl("not a url", dev)).toEqual({
        origin: null,
        issue: "malformed",
        developmentFallback: false,
      });
    });
  });

  describe("in production", () => {
    const prod = { production: true };

    it("refuses to invent an origin when nothing is configured", () => {
      expect(resolveSiteUrl(undefined, prod)).toEqual({
        origin: null,
        issue: "notConfigured",
        developmentFallback: false,
      });
    });

    it("accepts a valid https origin", () => {
      expect(resolveSiteUrl("https://example.com", prod).origin).toBe("https://example.com");
    });

    it("rejects plain http", () => {
      expect(resolveSiteUrl("http://example.com", prod)).toEqual({
        origin: null,
        issue: "insecureScheme",
        developmentFallback: false,
      });
    });

    it("rejects loopback hosts even over https", () => {
      for (const value of ["https://localhost:3000", "https://127.0.0.1", "https://[::1]"]) {
        expect(resolveSiteUrl(value, prod).issue).toBe("localhostInProduction");
      }
    });

    it("rejects non-http(s) schemes", () => {
      for (const value of ["ftp://example.com", "javascript:alert(1)", "data:text/html,x"]) {
        expect(resolveSiteUrl(value, prod)).toEqual({
          origin: null,
          issue: "malformed",
          developmentFallback: false,
        });
      }
    });

    it("rejects unparseable values", () => {
      expect(resolveSiteUrl("https://", prod).issue).toBe("malformed");
      expect(resolveSiteUrl("://example.com", prod).issue).toBe("malformed");
    });
  });

  it("normalizes away paths, trailing slashes, and credentials", () => {
    const prod = { production: true };
    expect(resolveSiteUrl("https://example.com/", prod).origin).toBe("https://example.com");
    expect(resolveSiteUrl("https://example.com/some/path", prod).origin).toBe("https://example.com");
    expect(resolveSiteUrl("https://example.com/?a=b#c", prod).origin).toBe("https://example.com");
    expect(resolveSiteUrl("https://user:pass@example.com", prod).origin).toBe("https://example.com");
  });

  it("keeps a non-default port, which a preview or staging host may use", () => {
    expect(resolveSiteUrl("https://example.com:8443", { production: true }).origin).toBe(
      "https://example.com:8443",
    );
  });
});

describe("normalizePath", () => {
  it("leaves the root alone", () => {
    expect(normalizePath("/")).toBe("/");
    expect(normalizePath("")).toBe("/");
  });

  it("strips trailing slashes", () => {
    expect(normalizePath("/about/")).toBe("/about");
    expect(normalizePath("/albums/two-rivers//")).toBe("/albums/two-rivers");
  });

  it("adds a leading slash", () => {
    expect(normalizePath("about")).toBe("/about");
  });

  it("drops query strings and fragments", () => {
    expect(normalizePath("/purchase/success?session_id=cs_test_123")).toBe("/purchase/success");
    expect(normalizePath("/albums#tracks")).toBe("/albums");
  });

  it("collapses repeated slashes", () => {
    expect(normalizePath("//albums///two-rivers")).toBe("/albums/two-rivers");
  });
});

describe("absoluteUrl", () => {
  it("returns null with no origin, so callers omit the field", () => {
    expect(absoluteUrl("/about", null)).toBeNull();
  });

  it("joins without a double slash and without a trailing slash on the root", () => {
    expect(absoluteUrl("/", "https://example.com")).toBe("https://example.com");
    expect(absoluteUrl("/about", "https://example.com")).toBe("https://example.com/about");
    expect(absoluteUrl("about/", "https://example.com")).toBe("https://example.com/about");
  });

  it("never carries a session identifier into a published URL", () => {
    expect(absoluteUrl("/purchase/success?session_id=cs_test_123", "https://example.com")).toBe(
      "https://example.com/purchase/success",
    );
  });
});
