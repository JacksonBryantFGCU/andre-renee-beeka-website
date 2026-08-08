import { describe, expect, it } from "vitest";
import { DISABLED_ANALYTICS_CONFIG, resolveAnalyticsConfig } from "../config";
import {
  analyticsCspHosts,
  FORBIDDEN_ADVERTISING_HOSTS,
  GOOGLE_CONNECT_HOSTS,
} from "../csp";

const TOKEN = "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6";
const MEASUREMENT_ID = "G-ABC1234567";

function production(overrides: Record<string, string> = {}) {
  return resolveAnalyticsConfig({ NODE_ENV: "production", ...overrides });
}

describe("no analytics, no policy change", () => {
  it("adds nothing when every provider is disabled", () => {
    expect(analyticsCspHosts(DISABLED_ANALYTICS_CONFIG)).toEqual({
      scriptSrc: [],
      connectSrc: [],
      imgSrc: [],
    });
  });
});

describe("Cloudflare", () => {
  const hosts = analyticsCspHosts(
    production({
      NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN: TOKEN,
      NEXT_PUBLIC_ENABLE_CLOUDFLARE_ANALYTICS: "true",
    }),
  );

  it("allows the beacon script host and the RUM endpoint, and nothing else", () => {
    expect(hosts.scriptSrc).toEqual(["https://static.cloudflareinsights.com"]);
    expect(hosts.connectSrc).toEqual(["https://cloudflareinsights.com"]);
    expect(hosts.imgSrc).toEqual([]);
  });

  it("adds no Google host", () => {
    expect(JSON.stringify(hosts)).not.toContain("google");
  });
});

describe("Vercel needs no policy change at all", () => {
  it("adds nothing for Web Analytics or Speed Insights", () => {
    const hosts = analyticsCspHosts(
      production({
        NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS: "true",
        NEXT_PUBLIC_ENABLE_VERCEL_SPEED_INSIGHTS: "true",
      }),
    );

    // Both clients are served from, and report to, this origin — already
    // covered by 'self'.
    expect(hosts).toEqual({ scriptSrc: [], connectSrc: [], imgSrc: [] });
  });
});

describe("GA4", () => {
  const hosts = analyticsCspHosts(
    production({
      NEXT_PUBLIC_GA_MEASUREMENT_ID: MEASUREMENT_ID,
      NEXT_PUBLIC_ENABLE_GOOGLE_ANALYTICS: "true",
    }),
  );

  it("allows the tag host for scripts", () => {
    expect(hosts.scriptSrc).toEqual(["https://www.googletagmanager.com"]);
  });

  it("allows both collect endpoints and the tag's own configuration fetch", () => {
    expect(hosts.connectSrc).toEqual([
      "https://www.google-analytics.com",
      "https://region1.google-analytics.com",
      "https://www.googletagmanager.com",
    ]);
  });

  it("allows the pixel transport fallback", () => {
    expect(hosts.imgSrc).toEqual(["https://www.google-analytics.com"]);
  });

  it("adds no Cloudflare host", () => {
    expect(JSON.stringify(hosts)).not.toContain("cloudflare");
  });
});

describe("advertising hosts are never allowed", () => {
  const everythingOn = analyticsCspHosts(
    production({
      NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN: TOKEN,
      NEXT_PUBLIC_ENABLE_CLOUDFLARE_ANALYTICS: "true",
      NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS: "true",
      NEXT_PUBLIC_ENABLE_VERCEL_SPEED_INSIGHTS: "true",
      NEXT_PUBLIC_GA_MEASUREMENT_ID: MEASUREMENT_ID,
      NEXT_PUBLIC_ENABLE_GOOGLE_ANALYTICS: "true",
    }),
  );

  const allHosts = [
    ...everythingOn.scriptSrc,
    ...everythingOn.connectSrc,
    ...everythingOn.imgSrc,
  ].join(" ");

  it.each(FORBIDDEN_ADVERTISING_HOSTS)("does not allow %s", (host) => {
    expect(allHosts).not.toContain(host);
  });

  it("introduces no wildcard and no unsafe keyword", () => {
    for (const value of [...everythingOn.scriptSrc, ...everythingOn.connectSrc, ...everythingOn.imgSrc]) {
      expect(value.startsWith("https://")).toBe(true);
      expect(value).not.toContain("*");
      expect(value).not.toContain("unsafe");
    }
  });

  it("keeps every GA4 connect host inside Google's analytics endpoints", () => {
    for (const host of GOOGLE_CONNECT_HOSTS) {
      expect(host).toMatch(/^https:\/\/(www\.google-analytics\.com|region1\.google-analytics\.com|www\.googletagmanager\.com)$/);
    }
  });
});

describe("providers contribute independently", () => {
  it("enabling GA4 does not add Cloudflare's hosts, and vice versa", () => {
    const googleOnly = analyticsCspHosts(
      production({
        NEXT_PUBLIC_GA_MEASUREMENT_ID: MEASUREMENT_ID,
        NEXT_PUBLIC_ENABLE_GOOGLE_ANALYTICS: "true",
      }),
    );
    const cloudflareOnly = analyticsCspHosts(
      production({
        NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN: TOKEN,
        NEXT_PUBLIC_ENABLE_CLOUDFLARE_ANALYTICS: "true",
      }),
    );

    expect(googleOnly.scriptSrc).not.toContain("https://static.cloudflareinsights.com");
    expect(cloudflareOnly.scriptSrc).not.toContain("https://www.googletagmanager.com");
  });

  it("adds nothing for a provider whose identifier is malformed", () => {
    const hosts = analyticsCspHosts(
      production({
        NEXT_PUBLIC_GA_MEASUREMENT_ID: "UA-123456-1",
        NEXT_PUBLIC_ENABLE_GOOGLE_ANALYTICS: "true",
      }),
    );

    expect(hosts).toEqual({ scriptSrc: [], connectSrc: [], imgSrc: [] });
  });
});
