import { describe, expect, it } from "vitest";
import { resolveIndexingPolicy } from "../indexing";
import { buildRobots } from "../robots-policy";

const productionEnv = {
  nodeEnv: "production",
  siteUrl: "https://beeka.example.com",
  deploymentEnv: undefined,
};

describe("resolveIndexingPolicy", () => {
  it("allows indexing for a production build with a valid https origin", () => {
    expect(resolveIndexingPolicy(productionEnv)).toEqual({
      mode: "production",
      origin: "https://beeka.example.com",
      reason: "productionOrigin",
    });
  });

  it("discourages indexing outside a production build", () => {
    expect(
      resolveIndexingPolicy({ ...productionEnv, nodeEnv: "development" }).reason,
    ).toBe("notProductionBuild");
    expect(resolveIndexingPolicy({ ...productionEnv, nodeEnv: "test" }).mode).toBe("discouraged");
    expect(resolveIndexingPolicy({ ...productionEnv, nodeEnv: undefined }).mode).toBe("discouraged");
  });

  it("discourages indexing on a preview deployment even with a valid https URL", () => {
    expect(resolveIndexingPolicy({ ...productionEnv, deploymentEnv: "preview" })).toEqual({
      mode: "discouraged",
      origin: null,
      reason: "previewDeployment",
    });
  });

  it("discourages indexing when the site URL is unusable", () => {
    for (const siteUrl of [undefined, "", "not a url", "http://beeka.example.com", "https://localhost:3000"]) {
      expect(resolveIndexingPolicy({ ...productionEnv, siteUrl }).reason).toBe("siteUrlUnusable");
    }
  });
});

describe("buildRobots", () => {
  it("allows crawling and points at the sitemap in production", () => {
    const robots = buildRobots(resolveIndexingPolicy(productionEnv));

    expect(robots.rules).toEqual({
      userAgent: "*",
      allow: "/",
      disallow: ["/studio", "/design-system", "/purchase", "/api"],
    });
    expect(robots.sitemap).toBe("https://beeka.example.com/sitemap.xml");
  });

  it("never disallows the whole site in production", () => {
    const robots = buildRobots(resolveIndexingPolicy(productionEnv));
    const rules = robots.rules as { allow?: string; disallow?: string[] };

    expect(rules.allow).toBe("/");
    expect(rules.disallow).not.toContain("/");
  });

  it("keeps every public route crawlable in production", () => {
    const rules = buildRobots(resolveIndexingPolicy(productionEnv)).rules as { disallow: string[] };

    for (const path of ["/", "/albums", "/about", "/across-the-years", "/gallery", "/press", "/contact"]) {
      expect(rules.disallow.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))).toBe(
        false,
      );
    }
  });

  it("blocks everything in development, with no sitemap reference", () => {
    const robots = buildRobots(
      resolveIndexingPolicy({ ...productionEnv, nodeEnv: "development", siteUrl: undefined }),
    );

    expect(robots.rules).toEqual({ userAgent: "*", disallow: "/" });
    expect(robots.sitemap).toBeUndefined();
  });

  it("blocks everything on a preview deployment", () => {
    expect(
      buildRobots(resolveIndexingPolicy({ ...productionEnv, deploymentEnv: "preview" })).rules,
    ).toEqual({ userAgent: "*", disallow: "/" });
  });

  it("blocks everything when the production site URL is missing, rather than guessing one", () => {
    const robots = buildRobots(resolveIndexingPolicy({ ...productionEnv, siteUrl: undefined }));

    expect(robots.rules).toEqual({ userAgent: "*", disallow: "/" });
    expect(JSON.stringify(robots)).not.toContain("localhost");
  });
});
