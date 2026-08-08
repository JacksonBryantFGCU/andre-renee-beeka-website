import { describe, expect, it } from "vitest";
import {
  isAnalyticsRuntimeAllowed,
  isAnyAnalyticsEnabled,
  isValidCloudflareTokenShape,
  isValidMeasurementIdShape,
  maskIdentifier,
  resolveAnalyticsConfig,
  type AnalyticsEnv,
} from "../config";

const TOKEN = "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6";
const MEASUREMENT_ID = "G-ABC1234567";

/** Production, with everything switched on. Individual tests narrow from here. */
function fullyEnabled(overrides: AnalyticsEnv = {}): AnalyticsEnv {
  return {
    NODE_ENV: "production",
    NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN: TOKEN,
    NEXT_PUBLIC_ENABLE_CLOUDFLARE_ANALYTICS: "true",
    NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS: "true",
    NEXT_PUBLIC_ENABLE_VERCEL_SPEED_INSIGHTS: "true",
    NEXT_PUBLIC_GA_MEASUREMENT_ID: MEASUREMENT_ID,
    NEXT_PUBLIC_ENABLE_GOOGLE_ANALYTICS: "true",
    ...overrides,
  };
}

describe("everything is off by default", () => {
  it("disables every provider with an empty environment", () => {
    const config = resolveAnalyticsConfig({});

    expect(config.cloudflare.enabled).toBe(false);
    expect(config.vercel.webAnalytics).toBe(false);
    expect(config.vercel.speedInsights).toBe(false);
    expect(config.google.enabled).toBe(false);
    expect(isAnyAnalyticsEnabled(config)).toBe(false);
  });

  it("disables every provider in production when no flag is set", () => {
    const config = resolveAnalyticsConfig({
      NODE_ENV: "production",
      NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN: TOKEN,
      NEXT_PUBLIC_GA_MEASUREMENT_ID: MEASUREMENT_ID,
    });

    expect(isAnyAnalyticsEnabled(config)).toBe(false);
  });
});

describe("runtime gating", () => {
  it("allows analytics in production", () => {
    expect(isAnalyticsRuntimeAllowed({ NODE_ENV: "production" })).toBe(true);
  });

  it("refuses development unless explicitly overridden", () => {
    expect(isAnalyticsRuntimeAllowed({ NODE_ENV: "development" })).toBe(false);
    expect(
      isAnalyticsRuntimeAllowed({
        NODE_ENV: "development",
        NEXT_PUBLIC_ANALYTICS_ALLOW_IN_DEVELOPMENT: "true",
      }),
    ).toBe(true);
  });

  it("refuses the test runtime even with the override set", () => {
    // A test run must never be able to emit a beacon, whatever is in .env.
    expect(
      isAnalyticsRuntimeAllowed({
        NODE_ENV: "test",
        NEXT_PUBLIC_ANALYTICS_ALLOW_IN_DEVELOPMENT: "true",
      }),
    ).toBe(false);

    expect(isAnyAnalyticsEnabled(resolveAnalyticsConfig(fullyEnabled({ NODE_ENV: "test" })))).toBe(
      false,
    );
  });

  it("keeps every provider off in development even when fully configured", () => {
    const config = resolveAnalyticsConfig(fullyEnabled({ NODE_ENV: "development" }));
    expect(isAnyAnalyticsEnabled(config)).toBe(false);
  });
});

describe("flags are exact", () => {
  it.each([["1"], ["yes"], ["on"], ["false"], [""], [" "]])(
    "does not treat %j as an enable flag",
    (value) => {
      const config = resolveAnalyticsConfig(
        fullyEnabled({ NEXT_PUBLIC_ENABLE_CLOUDFLARE_ANALYTICS: value }),
      );
      expect(config.cloudflare.enabled).toBe(false);
    },
  );

  it("accepts `true` regardless of surrounding whitespace or case", () => {
    for (const value of ["true", " true ", "True", "TRUE"]) {
      expect(
        resolveAnalyticsConfig(fullyEnabled({ NEXT_PUBLIC_ENABLE_CLOUDFLARE_ANALYTICS: value }))
          .cloudflare.enabled,
      ).toBe(true);
    }
  });
});

describe("providers are independent", () => {
  it("runs Cloudflare alone", () => {
    const config = resolveAnalyticsConfig({
      NODE_ENV: "production",
      NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN: TOKEN,
      NEXT_PUBLIC_ENABLE_CLOUDFLARE_ANALYTICS: "true",
    });

    expect(config.cloudflare.enabled).toBe(true);
    expect(config.vercel.webAnalytics).toBe(false);
    expect(config.vercel.speedInsights).toBe(false);
    expect(config.google.enabled).toBe(false);
  });

  it("runs Vercel Web Analytics without Speed Insights, and the reverse", () => {
    const analyticsOnly = resolveAnalyticsConfig({
      NODE_ENV: "production",
      NEXT_PUBLIC_ENABLE_VERCEL_ANALYTICS: "true",
    });
    expect(analyticsOnly.vercel.webAnalytics).toBe(true);
    expect(analyticsOnly.vercel.speedInsights).toBe(false);

    const speedOnly = resolveAnalyticsConfig({
      NODE_ENV: "production",
      NEXT_PUBLIC_ENABLE_VERCEL_SPEED_INSIGHTS: "true",
    });
    expect(speedOnly.vercel.webAnalytics).toBe(false);
    expect(speedOnly.vercel.speedInsights).toBe(true);
  });

  it("runs GA4 alone", () => {
    const config = resolveAnalyticsConfig({
      NODE_ENV: "production",
      NEXT_PUBLIC_GA_MEASUREMENT_ID: MEASUREMENT_ID,
      NEXT_PUBLIC_ENABLE_GOOGLE_ANALYTICS: "true",
    });

    expect(config.google.enabled).toBe(true);
    expect(config.cloudflare.enabled).toBe(false);
  });

  it("runs all four together", () => {
    const config = resolveAnalyticsConfig(fullyEnabled());

    expect(config.cloudflare.enabled).toBe(true);
    expect(config.vercel.webAnalytics).toBe(true);
    expect(config.vercel.speedInsights).toBe(true);
    expect(config.google.enabled).toBe(true);
  });

  it("does not disable any provider when another is misconfigured", () => {
    const config = resolveAnalyticsConfig(
      fullyEnabled({ NEXT_PUBLIC_GA_MEASUREMENT_ID: "not-a-measurement-id" }),
    );

    expect(config.google.enabled).toBe(false);
    expect(config.cloudflare.enabled).toBe(true);
    expect(config.vercel.webAnalytics).toBe(true);
    expect(config.vercel.speedInsights).toBe(true);
  });
});

describe("identifier validation", () => {
  it("accepts a 32-character Cloudflare site token", () => {
    expect(isValidCloudflareTokenShape(TOKEN)).toBe(true);
  });

  it.each([
    ["an R2 endpoint URL", "https://abc123.r2.cloudflarestorage.com"],
    ["an R2 access key", "f1e2d3c4-b5a6-7890-1234-567890abcdef"],
    ["a Stripe key", "sk_test_51Abcdefghijklmnop"],
    ["too short", "a1b2c3"],
    ["non-hex characters", "z1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6"],
  ])("rejects %s as a Cloudflare token", (_label, value) => {
    expect(isValidCloudflareTokenShape(value)).toBe(false);
    expect(
      resolveAnalyticsConfig(fullyEnabled({ NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN: value }))
        .cloudflare.enabled,
    ).toBe(false);
  });

  it("accepts a G- measurement ID and normalizes its case", () => {
    expect(isValidMeasurementIdShape(MEASUREMENT_ID)).toBe(true);
    expect(
      resolveAnalyticsConfig(fullyEnabled({ NEXT_PUBLIC_GA_MEASUREMENT_ID: "g-abc1234567" })).google
        .measurementId,
    ).toBe("G-ABC1234567");
  });

  it.each([
    ["Universal Analytics", "UA-12345-1"],
    ["a Google Ads conversion ID", "AW-123456789"],
    ["a Tag Manager container", "GTM-ABCD123"],
    ["a Google Tag", "GT-ABCD123"],
    ["an empty value", ""],
  ])("rejects %s as a GA4 measurement ID", (_label, value) => {
    expect(isValidMeasurementIdShape(value)).toBe(false);
    expect(
      resolveAnalyticsConfig(fullyEnabled({ NEXT_PUBLIC_GA_MEASUREMENT_ID: value })).google.enabled,
    ).toBe(false);
  });
});

describe("identifier masking", () => {
  it("shows enough to identify a value and not enough to reuse it", () => {
    const masked = maskIdentifier(TOKEN);

    expect(masked).toBe("a1b2…c5d6");
    expect(masked).not.toContain(TOKEN);
    expect(masked.length).toBeLessThan(TOKEN.length);
  });
});
