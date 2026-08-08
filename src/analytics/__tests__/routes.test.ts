import { describe, expect, it } from "vitest";
import { NON_PUBLIC_PATH_PREFIXES } from "@/seo/routes";
import {
  ANALYTICS_EXCLUDED_PATH_PREFIXES,
  analyticsPageLocation,
  analyticsPathname,
  isAnalyticsExcludedPath,
  toPathname,
} from "../routes";

describe("sensitive routes are excluded", () => {
  it.each([
    ["the Checkout return page", "/purchase/success"],
    ["the Checkout return page with a session", "/purchase/success?session_id=cs_test_a1b2c3"],
    ["the purchase root", "/purchase"],
    ["Sanity Studio", "/studio"],
    ["a Studio tool", "/studio/structure/album"],
    ["the design-system page", "/design-system"],
    ["an API route", "/api/checkout"],
    ["the track checkout API", "/api/checkout/tracks"],
  ])("excludes %s", (_label, path) => {
    expect(isAnalyticsExcludedPath(path)).toBe(true);
    expect(analyticsPathname(path)).toBeNull();
  });

  it.each([
    ["the home page", "/"],
    ["the catalogue", "/albums"],
    ["an album", "/albums/the-long-room"],
    ["a cancelled album checkout", "/albums/the-long-room?checkout=cancelled"],
    ["a cancelled track checkout", "/albums/the-long-room?checkout=tracks-cancelled"],
    ["the contact page", "/contact"],
    ["the gallery", "/gallery"],
  ])("does not exclude %s", (_label, path) => {
    expect(isAnalyticsExcludedPath(path)).toBe(false);
    expect(analyticsPathname(path)).not.toBeNull();
  });

  it("does not exclude a public path that merely starts with the same letters", () => {
    expect(isAnalyticsExcludedPath("/purchases-guide")).toBe(false);
    expect(isAnalyticsExcludedPath("/design-systems-we-love")).toBe(false);
  });

  it("covers every path prefix the SEO layer treats as non-public", () => {
    // Adding a non-public route in src/seo/routes.ts must not silently leave
    // it tracked here.
    for (const prefix of NON_PUBLIC_PATH_PREFIXES) {
      expect(
        (ANALYTICS_EXCLUDED_PATH_PREFIXES as readonly string[]).includes(prefix),
        `${prefix} is non-public for SEO but not excluded from analytics`,
      ).toBe(true);
    }
  });
});

describe("a session ID can never survive URL sanitization", () => {
  const SESSION_URLS = [
    "/purchase/success?session_id=cs_test_a1b2c3d4",
    "https://beeka.example.com/purchase/success?session_id=cs_test_a1b2c3d4",
    "/albums/the-long-room?session_id=cs_test_a1b2c3d4",
    "/contact?session_id=cs_test_a1b2c3d4#form",
  ];

  it.each(SESSION_URLS)("strips or refuses %s", (url) => {
    const path = analyticsPathname(url);
    expect(path === null || !path.includes("cs_test")).toBe(true);
    expect(path === null || !path.includes("session_id")).toBe(true);
    expect(path === null || !path.includes("?")).toBe(true);
  });

  it("strips a session ID even from an absolute page location", () => {
    const location = analyticsPageLocation(
      "https://beeka.example.com",
      "/albums/the-long-room?session_id=cs_test_a1",
    );

    expect(location).toBe("https://beeka.example.com/albums/the-long-room");
    expect(location).not.toContain("session_id");
  });

  it("returns no page location at all for an excluded path", () => {
    expect(
      analyticsPageLocation("https://beeka.example.com", "/purchase/success?session_id=cs_test_a1"),
    ).toBeNull();
  });
});

describe("URL reduction", () => {
  it("keeps only the path from a full URL", () => {
    expect(toPathname("https://beeka.example.com/albums/the-long-room")).toBe(
      "/albums/the-long-room",
    );
    expect(toPathname("http://localhost:3000/gallery")).toBe("/gallery");
    expect(toPathname("//beeka.example.com/press")).toBe("/press");
  });

  it("discards the query string and the fragment", () => {
    expect(toPathname("/albums?checkout=cancelled")).toBe("/albums");
    expect(toPathname("/albums#tracks")).toBe("/albums");
    expect(toPathname("/albums#tracks?session_id=cs_test_1")).toBe("/albums");
  });

  it("normalizes a trailing slash but preserves the root", () => {
    expect(toPathname("/albums/")).toBe("/albums");
    expect(toPathname("/")).toBe("/");
    expect(toPathname("")).toBe("/");
    expect(toPathname("   ")).toBe("/");
  });

  it("reduces a bare origin to the root", () => {
    expect(toPathname("https://beeka.example.com")).toBe("/");
  });

  it("always returns something starting with a slash", () => {
    for (const input of ["albums", "?x=1", "#y", "https://example.com?a=b"]) {
      expect(toPathname(input).startsWith("/")).toBe(true);
    }
  });
});
