import { describe, expect, it } from "vitest";
import { evaluateDeploymentReadiness, type DeploymentEnvironment } from "../deployment-readiness";
import { summarize, type Finding } from "../findings";

/** The current test-mode reality of this project. */
const testEnvironment: DeploymentEnvironment = {
  mode: "development",
  nodeEnv: "development",
  siteUrl: undefined,
  deploymentEnv: undefined,
  sanityConfigured: true,
  stripeKeyMode: "test",
  stripeWebhookSecretValid: true,
  r2Configured: true,
  contactDeliveryConfigured: true,
  hasPlayablePreview: true,
  contentBlockingCount: 0,
  contentWarningCount: 0,
};

/** A hypothetical fully-launched configuration, so the gate is provably passable. */
const launchedEnvironment: DeploymentEnvironment = {
  ...testEnvironment,
  mode: "production",
  nodeEnv: "production",
  siteUrl: "https://beeka.example.com",
  deploymentEnv: "production",
  stripeKeyMode: "live",
};

function codes(findings: Finding[], severity?: Finding["severity"]): string[] {
  return findings.filter((f) => !severity || f.severity === severity).map((f) => f.code);
}

describe("test mode", () => {
  it("passes for the current development configuration", () => {
    expect(summarize(evaluateDeploymentReadiness(testEnvironment)).ready).toBe(true);
  });

  it("still reports honestly that indexing is disabled and the sitemap is empty", () => {
    const findings = evaluateDeploymentReadiness(testEnvironment);

    expect(codes(findings)).toContain("indexing:discouraged");
    expect(codes(findings)).toContain("sitemapEmpty");
  });

  it("does not pretend the test configuration is launch-ready", () => {
    const findings = evaluateDeploymentReadiness(testEnvironment);
    const text = findings.map((f) => f.message).join("\n");

    expect(text).toContain("Stripe key mode: test.");
    expect(text).toContain('robots.txt will disallow all crawling');
  });

  it("blocks a live Stripe key outside production, in any mode", () => {
    expect(
      codes(evaluateDeploymentReadiness({ ...testEnvironment, stripeKeyMode: "live" }), "blocking"),
    ).toContain("liveKeyOutsideProduction");
  });

  it("blocks when the content preflight found blocking issues", () => {
    expect(
      codes(evaluateDeploymentReadiness({ ...testEnvironment, contentBlockingCount: 3 }), "blocking"),
    ).toContain("contentBlocked");
  });

  it("surfaces a missing webhook secret as a warning, not a blocker", () => {
    const findings = evaluateDeploymentReadiness({ ...testEnvironment, stripeWebhookSecretValid: false });

    expect(codes(findings, "warning")).toContain("webhookSecretMissing");
    expect(summarize(findings).ready).toBe(true);
  });
});

describe("production mode", () => {
  it("is BLOCKED for the current configuration", () => {
    const findings = evaluateDeploymentReadiness({ ...testEnvironment, mode: "production" });

    expect(summarize(findings).ready).toBe(false);
  });

  it("blocks specifically on Stripe test mode, an unusable site URL, and disabled indexing", () => {
    const blocked = codes(evaluateDeploymentReadiness({ ...testEnvironment, mode: "production" }), "blocking");

    expect(blocked).toContain("stripeTestModeInProduction");
    expect(blocked).toContain("siteUrlUnusable");
    expect(blocked).toContain("indexingDiscouragedInProduction");
  });

  it("blocks when robots.txt would ship Disallow: / — a preview deployment cannot pass", () => {
    expect(
      codes(evaluateDeploymentReadiness({ ...launchedEnvironment, deploymentEnv: "preview" }), "blocking"),
    ).toContain("indexingDiscouragedInProduction");
  });

  it("blocks a missing R2 configuration and unconfigured contact delivery", () => {
    const blocked = codes(
      evaluateDeploymentReadiness({
        ...launchedEnvironment,
        r2Configured: false,
        contactDeliveryConfigured: false,
      }),
      "blocking",
    );

    expect(blocked).toContain("r2Unconfigured");
    expect(blocked).toContain("contactDeliveryUnconfigured");
  });

  it("blocks when no public audio preview is playable", () => {
    expect(
      codes(evaluateDeploymentReadiness({ ...launchedEnvironment, hasPlayablePreview: false }), "blocking"),
    ).toContain("noPlayablePreview");
  });

  it("passes only once every gate is genuinely satisfied", () => {
    expect(summarize(evaluateDeploymentReadiness(launchedEnvironment)).ready).toBe(true);
  });

  it("still warns that R2 bucket provenance cannot be proven from configuration", () => {
    expect(codes(evaluateDeploymentReadiness(launchedEnvironment), "warning")).toContain(
      "r2BucketProvenanceUnknown",
    );
  });
});

describe("findings never leak configuration values", () => {
  it("prints no URL, key, bucket name, or address", () => {
    const text = evaluateDeploymentReadiness(launchedEnvironment)
      .map((f) => f.message)
      .join("\n");

    expect(text).not.toContain("beeka.example.com");
    expect(text).not.toContain("sk_");
    expect(text).not.toContain("whsec_");
    expect(text).not.toContain("@");
  });
});
