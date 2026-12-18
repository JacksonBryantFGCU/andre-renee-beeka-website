/**
 * Markup-level tests for the analytics components.
 *
 * Rendered with `react-dom/server`, matching the approach already used for the
 * track-selection UI: the project has no jsdom dependency, and what matters
 * here is the HTML that ships — which script is loaded, from where, with what
 * attached to it, and what is *not* in it.
 *
 * `AnalyticsProviders` itself is not rendered: it needs router context. Its
 * gating logic is covered by `analytics-boundary.test.ts` at source level and
 * by the config/consent/track tests behaviourally.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AnalyticsConsentBanner } from "../AnalyticsConsent";
import { AnalyticsPreferencesButton } from "../AnalyticsPreferencesButton";
import { CLOUDFLARE_BEACON_SRC, CloudflareAnalytics } from "../CloudflareAnalytics";
import { GoogleAnalytics } from "../GoogleAnalytics";
import { VercelSpeedInsights, VercelWebAnalytics } from "../VercelAnalytics";
import {
  VERCEL_SPEED_INSIGHTS_SRC,
  VERCEL_WEB_ANALYTICS_SRC,
} from "../vercel-beacon";

const TOKEN = "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6";
const MEASUREMENT_ID = "G-ABC1234567";

describe("Cloudflare beacon", () => {
  const markup = renderToStaticMarkup(createElement(CloudflareAnalytics, { token: TOKEN }));

  it("loads the official beacon, deferred", () => {
    expect(markup).toContain(CLOUDFLARE_BEACON_SRC);
    expect(CLOUDFLARE_BEACON_SRC).toBe("https://static.cloudflareinsights.com/beacon.min.js");
    expect(markup).toContain("defer");
  });

  it("passes the site token in the attribute Cloudflare reads, and nothing else", () => {
    expect(markup).toContain("data-cf-beacon=");
    expect(markup).toContain(`{&quot;token&quot;:&quot;${TOKEN}&quot;}`);
  });

  it("carries no visitor data and sets no storage", () => {
    for (const forbidden of ["userId", "user_id", "email", "session", "cookie", "localStorage"]) {
      expect(markup.toLowerCase()).not.toContain(forbidden.toLowerCase());
    }
  });

  it("renders one script and no inline code", () => {
    expect((markup.match(/<script/g) ?? []).length).toBe(1);
    expect(markup).not.toContain("</script>".replace("</", "</ ")); // no inline body
    expect(markup).toMatch(/<script[^>]*><\/script>/);
  });
});

describe("Vercel clients", () => {
  it("loads Web Analytics from this origin, so no third-party host is involved", () => {
    const markup = renderToStaticMarkup(createElement(VercelWebAnalytics));

    expect(markup).toContain(VERCEL_WEB_ANALYTICS_SRC);
    expect(VERCEL_WEB_ANALYTICS_SRC.startsWith("/")).toBe(true);
    expect(markup).not.toContain("https://");
    expect(markup).toContain("defer");
  });

  it("loads Speed Insights from a different, also same-origin path", () => {
    const markup = renderToStaticMarkup(createElement(VercelSpeedInsights));

    expect(markup).toContain(VERCEL_SPEED_INSIGHTS_SRC);
    expect(VERCEL_SPEED_INSIGHTS_SRC).not.toBe(VERCEL_WEB_ANALYTICS_SRC);
    expect(markup).not.toContain("https://");
  });

  it("keeps the two independent — neither renders the other", () => {
    expect(renderToStaticMarkup(createElement(VercelWebAnalytics))).not.toContain(
      VERCEL_SPEED_INSIGHTS_SRC,
    );
    expect(renderToStaticMarkup(createElement(VercelSpeedInsights))).not.toContain(
      VERCEL_WEB_ANALYTICS_SRC,
    );
  });
});

describe("GA4 tag", () => {
  const markup = renderToStaticMarkup(
    createElement(GoogleAnalytics, { measurementId: MEASUREMENT_ID, pathname: "/albums" }),
  );

  it("loads gtag.js for the configured measurement ID, asynchronously", () => {
    expect(markup).toContain(`https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`);
    expect(markup).toContain("async");
  });

  it("uses direct GA4 rather than a Tag Manager container", () => {
    expect(markup).not.toContain("gtm.js");
    expect(markup).not.toContain("GTM-");
  });

  it("loads nothing from an advertising host", () => {
    for (const host of ["doubleclick", "googleadservices", "googlesyndication", "google.com/ads"]) {
      expect(markup).not.toContain(host);
    }
  });

  it("renders only the tag — every command is issued from an effect", () => {
    expect((markup.match(/<script/g) ?? []).length).toBe(1);
    expect(markup).not.toContain("dataLayer");
    expect(markup).not.toContain("gtag(");
  });
});

describe("consent banner", () => {
  const markup = renderToStaticMarkup(createElement(AnalyticsConsentBanner, {}));

  it("is a region, not a modal dialog", () => {
    expect(markup).toContain('role="region"');
    expect(markup).not.toContain('role="dialog"');
    expect(markup).not.toContain("aria-modal");
  });

  it("has an accessible name", () => {
    expect(markup).toContain("aria-labelledby=");
  });

  it("explains what it is asking for", () => {
    expect(markup).toContain("optional analytics");
    expect(markup).toContain("improve it");
  });

  it("offers both choices as real, keyboard-operable buttons", () => {
    expect(markup).toContain(">Allow analytics<");
    expect(markup).toContain(">Essential only<");
    expect((markup.match(/<button/g) ?? []).length).toBe(2);
    expect(markup).toContain('type="button"');
  });

  it("gives the two choices identical prominence", () => {
    // Same component, same variant, same size — so the rendered classes for
    // both buttons must be byte-identical.
    const classes = [...markup.matchAll(/<button class="([^"]*)"/g)].map((match) => match[1]);

    expect(classes).toHaveLength(2);
    expect(classes[0]).toBe(classes[1]);
  });

  it("presents accepting first but does not preselect or disable either", () => {
    expect(markup.indexOf("Allow analytics")).toBeLessThan(markup.indexOf("Essential only"));
    // The `disabled=""` ATTRIBUTE specifically — the Button component's
    // Tailwind classes contain `disabled:` variants that a looser check hits.
    expect(markup).not.toMatch(/<button[^>]*\sdisabled=""/);
    expect(markup).not.toContain('checked=""');
  });

  it("adds no overlay that would block the page", () => {
    expect(markup).not.toContain("inset-0");
    expect(markup).toContain("bottom-0");
  });

  it("has no entrance animation, so reduced motion needs no special case", () => {
    // The banner itself neither animates in nor moves. The only motion in this
    // markup is the shared Button hover/press transition, which every button
    // on the site already has and which the global reduced-motion rule
    // collapses.
    const section = markup.slice(0, markup.indexOf("<button"));

    expect(section).not.toContain("transition-");
    expect(section).not.toContain("animate-");
    expect(section).not.toContain("data-reveal");
  });

  it("uses no Motion wrapper, keeping the Motion boundary as Phase 12 left it", () => {
    const source = readFileSync(
      path.join(__dirname, "..", "AnalyticsConsent.tsx"),
      "utf8",
    );

    expect(source).not.toContain("@/motion/");
    expect(source).not.toContain("motion/react");
  });

  it("offers a way to close when reopened from the footer", () => {
    const reopened = renderToStaticMarkup(
      createElement(AnalyticsConsentBanner, { reopened: true }),
    );

    expect(reopened).toContain(">Close<");
    expect((reopened.match(/<button/g) ?? []).length).toBe(3);
  });
});

describe("footer preferences control", () => {
  const markup = renderToStaticMarkup(createElement(AnalyticsPreferencesButton, {}));

  it("is a button, not a link to nowhere", () => {
    expect(markup).toContain("<button");
    expect(markup).toContain('type="button"');
    expect(markup).not.toContain("href");
  });

  it("says what it does", () => {
    expect(markup).toContain("Analytics preferences");
  });
});
