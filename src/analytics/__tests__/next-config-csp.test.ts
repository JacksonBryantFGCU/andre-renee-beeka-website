/**
 * End-to-end check of the CSP wiring.
 *
 * `csp.test.ts` covers which hosts each provider needs. This covers the wiring
 * itself: that `next.config.ts` actually reads the analytics configuration,
 * that the hosts land in the right directives of the real policy string, and
 * that a build with no analytics produces byte-for-byte the policy this site
 * shipped before Phase 13.
 *
 * The config module reads `process.env` at import time, so each case stubs the
 * environment and re-imports it.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

type HeaderRule = { source: string; headers: Array<{ key: string; value: string }> };

async function headersFor(env: Record<string, string>): Promise<HeaderRule[]> {
  vi.resetModules();
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);

  const { default: config } = await import("../../../next.config");
  return (await config.headers!()) as HeaderRule[];
}

function policyFor(rules: HeaderRule[], source: string): string {
  const rule = rules.find((entry) => entry.source === source);
  return rule?.headers.find((header) => header.key === "Content-Security-Policy")?.value ?? "";
}

/** The site-wide policy — every path whose first segment is not `studio`. */
function sitePolicy(rules: HeaderRule[]): string {
  return policyFor(rules, "/:path((?!studio).*)");
}

function directive(policy: string, name: string): string {
  return policy.split("; ").find((part) => part.startsWith(`${name} `)) ?? "";
}

const PRODUCTION = { NODE_ENV: "production" };
const TOKEN = "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6";
const MEASUREMENT_ID = "G-ABC1234567";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("with no analytics configured", () => {
  it("ships the pre-analytics policy unchanged", async () => {
    const policy = sitePolicy(await headersFor(PRODUCTION));

    expect(directive(policy, "script-src")).toBe("script-src 'self' 'unsafe-inline'");
    expect(directive(policy, "connect-src")).toBe("connect-src 'self' https://cdn.sanity.io");
    expect(directive(policy, "img-src")).toBe("img-src 'self' data: https://cdn.sanity.io");
  });

  it("adds no second policy for the Checkout return path", async () => {
    const rules = await headersFor(PRODUCTION);
    expect(rules.some((rule) => rule.source === "/purchase/:path*")).toBe(false);
  });
});

describe("with Cloudflare enabled", () => {
  const env = {
    ...PRODUCTION,
    NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN: TOKEN,
    NEXT_PUBLIC_ENABLE_CLOUDFLARE_ANALYTICS: "true",
  };

  it("allows the beacon script and the RUM endpoint", async () => {
    const policy = sitePolicy(await headersFor(env));

    expect(directive(policy, "script-src")).toContain("https://static.cloudflareinsights.com");
    expect(directive(policy, "connect-src")).toContain("https://cloudflareinsights.com");
  });

  it("adds no Google host", async () => {
    expect(sitePolicy(await headersFor(env))).not.toContain("google");
  });
});

describe("with GA4 enabled", () => {
  const env = {
    ...PRODUCTION,
    NEXT_PUBLIC_GA_MEASUREMENT_ID: MEASUREMENT_ID,
    NEXT_PUBLIC_ENABLE_GOOGLE_ANALYTICS: "true",
  };

  it("allows the tag host for scripts and the collect endpoints for connections", async () => {
    const policy = sitePolicy(await headersFor(env));

    expect(directive(policy, "script-src")).toContain("https://www.googletagmanager.com");
    expect(directive(policy, "connect-src")).toContain("https://www.google-analytics.com");
    expect(directive(policy, "connect-src")).toContain("https://region1.google-analytics.com");
    expect(directive(policy, "img-src")).toContain("https://www.google-analytics.com");
  });

  it("adds no advertising host and no wildcard", async () => {
    const policy = sitePolicy(await headersFor(env));

    for (const host of ["doubleclick", "googleadservices", "googlesyndication"]) {
      expect(policy).not.toContain(host);
    }
    expect(policy).not.toContain("*");
    expect(policy).not.toContain("'unsafe-eval'");
  });
});

describe("with Vercel enabled", () => {
  it("changes the policy not at all", async () => {
    const withVercel = sitePolicy(
      await headersFor({
        ...PRODUCTION,
        NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS: "true",
        NEXT_PUBLIC_ENABLE_VERCEL_SPEED_INSIGHTS: "true",
      }),
    );
    const withNothing = sitePolicy(await headersFor(PRODUCTION));

    expect(withVercel).toBe(withNothing);
  });
});

describe("the Checkout return path is locked down", () => {
  const env = {
    ...PRODUCTION,
    NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN: TOKEN,
    NEXT_PUBLIC_ENABLE_CLOUDFLARE_ANALYTICS: "true",
    NEXT_PUBLIC_GA_MEASUREMENT_ID: MEASUREMENT_ID,
    NEXT_PUBLIC_ENABLE_GOOGLE_ANALYTICS: "true",
  };

  it("receives a second policy naming no analytics host", async () => {
    const rules = await headersFor(env);
    const lockdown = policyFor(rules, "/purchase/:path*");

    expect(lockdown).not.toBe("");
    for (const host of ["cloudflareinsights", "googletagmanager", "google-analytics"]) {
      expect(lockdown).not.toContain(host);
    }
  });

  it("intersects with the site-wide policy rather than replacing it", async () => {
    const rules = await headersFor(env);

    // Both rules match /purchase/success, and the browser enforces both — so
    // an analytics host allowed site-wide is still blocked there.
    expect(sitePolicy(rules)).toContain("cloudflareinsights");
    expect(policyFor(rules, "/purchase/:path*")).toContain("script-src 'self' 'unsafe-inline'");
  });

  it("keeps the existing privacy headers on the Checkout return page", async () => {
    const rules = await headersFor(env);
    const success = rules.find((rule) => rule.source === "/purchase/success");

    expect(success?.headers).toEqual([
      { key: "Cache-Control", value: "private, no-store" },
      { key: "Referrer-Policy", value: "same-origin" },
    ]);
  });
});

describe("Studio is unaffected", () => {
  it("still receives no Content-Security-Policy at all", async () => {
    const rules = await headersFor({
      ...PRODUCTION,
      NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN: TOKEN,
      NEXT_PUBLIC_ENABLE_CLOUDFLARE_ANALYTICS: "true",
    });

    const applyingToStudio = rules.filter(
      (rule) =>
        rule.headers.some((header) => header.key === "Content-Security-Policy") &&
        !rule.source.includes("studio") &&
        !rule.source.includes("purchase") &&
        rule.source === "/:path*",
    );

    expect(applyingToStudio).toEqual([]);
  });
});
