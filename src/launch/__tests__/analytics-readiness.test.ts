import { describe, expect, it } from "vitest";
import { DISABLED_ANALYTICS_CONFIG, resolveAnalyticsConfig } from "@/analytics/config";
import {
  evaluateAnalyticsReadiness,
  evaluatePrivacyGuards,
  summarizeAnalyticsReadiness,
  type AnalyticsEnvironmentFacts,
} from "../analytics-readiness";
import { summarize } from "../findings";

const TOKEN = "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6";
const MEASUREMENT_ID = "G-ABC1234567";

const EVERYTHING_ON = resolveAnalyticsConfig({
  NODE_ENV: "production",
  NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN: TOKEN,
  NEXT_PUBLIC_ENABLE_CLOUDFLARE_ANALYTICS: "true",
  NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS: "true",
  NEXT_PUBLIC_ENABLE_VERCEL_SPEED_INSIGHTS: "true",
  NEXT_PUBLIC_GA_MEASUREMENT_ID: MEASUREMENT_ID,
  NEXT_PUBLIC_ENABLE_GOOGLE_ANALYTICS: "true",
});

function facts(overrides: Partial<AnalyticsEnvironmentFacts> = {}): AnalyticsEnvironmentFacts {
  return {
    mode: "production",
    config: DISABLED_ANALYTICS_CONFIG,
    nodeEnv: "production",
    developmentOverride: false,
    siteUrlUsable: true,
    cloudflareTokenMalformed: false,
    measurementIdMalformed: false,
    tokenReusesR2Credential: false,
    ...overrides,
  };
}

function codes(findings: ReturnType<typeof evaluateAnalyticsReadiness>) {
  return findings.map((finding) => finding.code);
}

describe("the privacy guarantees are re-proved, not asserted", () => {
  const guards = evaluatePrivacyGuards();

  it("finds nothing blocking against the shipped code", () => {
    expect(summarize(guards).blocking).toEqual([]);
  });

  it("confirms the event layer rejects sensitive values", () => {
    expect(codes(guards)).toContain("eventLayerRejectsSensitiveValues");
  });

  it("confirms the sensitive routes are excluded", () => {
    expect(codes(guards)).toContain("sensitiveRoutesExcluded");
  });

  it("confirms query strings are stripped", () => {
    expect(codes(guards)).toContain("queryStringsSanitized");
  });

  it("reports no closed-contract violation", () => {
    expect(codes(guards)).not.toContain("eventContractNotClosed");
    expect(codes(guards)).not.toContain("eventLayerAcceptsSensitiveValue");
  });
});

describe("analytics configuration never blocks a launch", () => {
  it("produces no blocking finding with everything disabled in production", () => {
    const findings = evaluateAnalyticsReadiness(facts());
    expect(summarize(findings).blocking).toEqual([]);
  });

  it("warns rather than blocks when Cloudflare is unconfigured in production", () => {
    const findings = evaluateAnalyticsReadiness(facts());
    const cloudflare = findings.find((finding) => finding.code === "cloudflareUnconfigured");

    expect(cloudflare?.severity).toBe("warning");
  });

  it("produces no blocking finding with everything enabled", () => {
    const findings = evaluateAnalyticsReadiness(facts({ config: EVERYTHING_ON }));
    expect(summarize(findings).blocking).toEqual([]);
  });
});

describe("Vercel capability reporting", () => {
  it("says unavailable is a valid production state, not a failure", () => {
    const findings = evaluateAnalyticsReadiness(facts());
    const analytics = findings.find(
      (finding) => finding.code === "vercelWebAnalyticsUnavailable",
    );

    expect(analytics?.severity).toBe("warning");
    expect(analytics?.message).toContain("valid production state");
    expect(analytics?.message).toContain("works fully without it");
  });

  it("never claims the plan was verified", () => {
    const findings = evaluateAnalyticsReadiness(facts({ config: EVERYTHING_ON }));
    const analytics = findings.find((finding) => finding.code === "vercelWebAnalyticsEnabled");

    expect(analytics?.message).toContain("nothing here can");
    expect(analytics?.message).not.toContain("free");
  });

  it("reports Web Analytics and Speed Insights separately", () => {
    const webOnly = resolveAnalyticsConfig({
      NODE_ENV: "production",
      NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS: "true",
    });
    const found = codes(evaluateAnalyticsReadiness(facts({ config: webOnly })));

    expect(found).toContain("vercelWebAnalyticsEnabled");
    expect(found).toContain("vercelSpeedInsightsUnavailable");
  });
});

describe("malformed configuration is called out", () => {
  it("warns about a malformed Cloudflare token", () => {
    const findings = evaluateAnalyticsReadiness(facts({ cloudflareTokenMalformed: true }));
    const finding = findings.find((f) => f.code === "cloudflareTokenMalformed");

    expect(finding?.severity).toBe("warning");
    expect(finding?.message).toContain("will not load");
  });

  it("warns about a malformed measurement ID", () => {
    const findings = evaluateAnalyticsReadiness(facts({ measurementIdMalformed: true }));
    expect(findings.find((f) => f.code === "measurementIdMalformed")?.severity).toBe("warning");
  });

  it("warns when the production origin is missing", () => {
    const findings = evaluateAnalyticsReadiness(facts({ siteUrlUsable: false }));
    expect(findings.find((f) => f.code === "siteUrlMissingForAnalytics")?.severity).toBe("warning");
  });

  it("warns when analytics is switched on outside production", () => {
    const findings = evaluateAnalyticsReadiness(
      facts({ mode: "development", nodeEnv: "development", developmentOverride: true }),
    );
    const finding = findings.find((f) => f.code === "analyticsEnabledOutsideProduction");

    expect(finding?.severity).toBe("warning");
    expect(finding?.message).toContain("Unset it");
  });
});

describe("publishing a server credential to the browser blocks", () => {
  it("blocks when the Web Analytics token is an R2 credential", () => {
    const findings = evaluateAnalyticsReadiness(facts({ tokenReusesR2Credential: true }));
    const finding = findings.find((f) => f.code === "cloudflareTokenIsR2Credential");

    expect(finding?.severity).toBe("blocking");
    expect(finding?.message).toContain("rotate");
  });
});

describe("GA4 consent is always reported as required", () => {
  it("says so when GA4 is enabled", () => {
    const findings = evaluateAnalyticsReadiness(facts({ config: EVERYTHING_ON }));
    const finding = findings.find((f) => f.code === "googleReady");

    expect(finding?.message).toContain("only after the visitor allows analytics");
  });

  it("says no cookie is possible when GA4 is disabled", () => {
    const findings = evaluateAnalyticsReadiness(facts());
    expect(findings.find((f) => f.code === "googleDisabled")?.message).toContain(
      "no analytics cookie",
    );
  });
});

describe("readiness summary", () => {
  it("is `disabled` when nothing is switched on", () => {
    expect(summarizeAnalyticsReadiness(DISABLED_ANALYTICS_CONFIG, [])).toBe("disabled");
  });

  it("is `ready` when the baseline provider is live", () => {
    expect(summarizeAnalyticsReadiness(EVERYTHING_ON, [])).toBe("ready");
  });

  it("is `partial` when something other than the baseline is live", () => {
    const googleOnly = resolveAnalyticsConfig({
      NODE_ENV: "production",
      NEXT_PUBLIC_GA_MEASUREMENT_ID: MEASUREMENT_ID,
      NEXT_PUBLIC_ENABLE_GOOGLE_ANALYTICS: "true",
    });

    expect(summarizeAnalyticsReadiness(googleOnly, [])).toBe("partial");
  });

  it("is `blocked` whenever anything blocking was found, whatever is enabled", () => {
    const blockingFindings = evaluateAnalyticsReadiness(
      facts({ config: EVERYTHING_ON, tokenReusesR2Credential: true }),
    );

    expect(summarizeAnalyticsReadiness(EVERYTHING_ON, blockingFindings)).toBe("blocked");
  });
});
