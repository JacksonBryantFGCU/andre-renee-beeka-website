/**
 * Deployment-readiness evaluation, backing `pnpm launch:preflight`.
 *
 * Pure, like `content-readiness.ts`: the script gathers facts about the
 * environment and hands them here, so every rule is unit tested and the two
 * modes cannot drift apart.
 *
 * This checks *configuration and infrastructure* readiness — site URL, CMS,
 * commerce mode, contact delivery, indexing behaviour. Content readiness is a
 * separate concern with its own command, and the launch script aggregates
 * both rather than duplicating either.
 */
import { resolveIndexingPolicy } from "@/seo/indexing";
import { resolveSiteUrl } from "@/seo/site-url";
import {
  blocking,
  info,
  productionBlocking,
  productionBlockingWarnInDev,
  warning,
  type Finding,
  type PreflightMode,
} from "./findings";

export interface DeploymentEnvironment {
  /** `test` corresponds to the `development` content mode; kept distinct because this command gates a deploy. */
  mode: PreflightMode;
  nodeEnv: string | undefined;
  siteUrl: string | undefined;
  deploymentEnv: string | undefined;
  sanityConfigured: boolean;
  /** From `readStripeEnv()` — `"test"`, `"live"`, or `null` when absent/malformed. */
  stripeKeyMode: "test" | "live" | null;
  stripeWebhookSecretValid: boolean;
  r2Configured: boolean;
  /** From `src/contact/env.ts` — whether `POST /api/contact` can actually deliver. */
  contactDeliveryConfigured: boolean;
  /** Whether at least one album has a track with a playable preview. */
  hasPlayablePreview: boolean;
  /** Whether the content preflight for the same mode found anything blocking. */
  contentBlockingCount: number;
  contentWarningCount: number;
}

export function evaluateDeploymentReadiness(env: DeploymentEnvironment): Finding[] {
  const findings: Finding[] = [];
  const mode = env.mode;
  const production = mode === "production";

  // --- Site URL -----------------------------------------------------------
  const siteUrl = resolveSiteUrl(env.siteUrl, { production });
  if (siteUrl.issue) {
    findings.push(
      productionBlockingWarnInDev(mode, {
        scope: "siteUrl",
        code: "siteUrlUnusable",
        message: `NEXT_PUBLIC_SITE_URL is not publishable (${siteUrl.issue}).`,
      }),
    );
  } else {
    findings.push(
      info({
        scope: "siteUrl",
        code: "siteUrlOk",
        message: `Canonical origin resolves${siteUrl.developmentFallback ? " (development fallback)" : ""}.`,
      }),
    );
  }

  // --- Indexing -----------------------------------------------------------
  const indexing = resolveIndexingPolicy({
    nodeEnv: env.nodeEnv,
    siteUrl: env.siteUrl,
    deploymentEnv: env.deploymentEnv,
  });

  findings.push(
    info({
      scope: "robots",
      code: `indexing:${indexing.mode}`,
      message:
        indexing.mode === "production"
          ? "robots.txt will allow crawling and reference the sitemap."
          : `robots.txt will disallow all crawling (${indexing.reason}).`,
    }),
  );

  if (production && indexing.mode !== "production") {
    findings.push(
      blocking({
        scope: "robots",
        code: "indexingDiscouragedInProduction",
        message: `A production launch would ship robots.txt with "Disallow: /" (${indexing.reason}).`,
      }),
    );
  }

  findings.push(
    info({
      scope: "sitemap",
      code: indexing.mode === "production" ? "sitemapPublished" : "sitemapEmpty",
      message:
        indexing.mode === "production"
          ? "sitemap.xml will list the public routes and every published album."
          : "sitemap.xml will be empty — there is no publishable origin to build URLs from.",
    }),
  );

  // --- CMS ----------------------------------------------------------------
  if (!env.sanityConfigured) {
    findings.push(
      productionBlockingWarnInDev(mode, {
        scope: "sanity",
        code: "sanityUnconfigured",
        message: "Sanity is not configured — every page falls back to placeholder content.",
      }),
    );
  } else {
    findings.push(info({ scope: "sanity", code: "sanityConfigured", message: "Sanity connection is configured." }));
  }

  // --- Commerce -----------------------------------------------------------
  if (!env.stripeKeyMode) {
    findings.push(
      productionBlocking(mode, {
        scope: "commerce",
        code: "stripeKeyMissing",
        message: "No usable Stripe secret key — purchase controls stay in their unavailable state.",
      }),
    );
  } else {
    findings.push(
      info({ scope: "commerce", code: "stripeKeyMode", message: `Stripe key mode: ${env.stripeKeyMode}.` }),
    );
    if (production && env.stripeKeyMode === "test") {
      findings.push(
        blocking({
          scope: "commerce",
          code: "stripeTestModeInProduction",
          message: "Stripe is in test mode. Live activation is a deliberate, separate launch step and has not happened.",
        }),
      );
    }
    if (!production && env.stripeKeyMode === "live") {
      findings.push(
        blocking({
          scope: "commerce",
          code: "liveKeyOutsideProduction",
          message: "A live Stripe key is present outside production. Remove it before continuing.",
        }),
      );
    }
  }

  if (!env.stripeWebhookSecretValid) {
    findings.push(
      productionBlockingWarnInDev(mode, {
        scope: "commerce",
        code: "webhookSecretMissing",
        message: "STRIPE_WEBHOOK_SECRET is missing or malformed — POST /api/stripe/webhook answers 503.",
      }),
    );
  }

  if (!env.r2Configured) {
    findings.push(
      productionBlocking(mode, {
        scope: "commerce",
        code: "r2Unconfigured",
        message: "R2 is not fully configured — no download can be fulfilled.",
      }),
    );
  } else if (production) {
    // There is no way to tell a permanent production bucket from a
    // development one by configuration alone. Say so rather than imply a
    // check happened.
    findings.push(
      warning({
        scope: "commerce",
        code: "r2BucketProvenanceUnknown",
        message: "R2 is configured, but nothing here can prove it is the permanent production bucket. Confirm manually.",
      }),
    );
  }

  // --- Contact ------------------------------------------------------------
  if (!env.contactDeliveryConfigured) {
    findings.push(
      productionBlocking(mode, {
        scope: "contact",
        code: "contactDeliveryUnconfigured",
        message: "Contact delivery is not configured — POST /api/contact answers 503 and says nothing was sent.",
      }),
    );
  } else {
    findings.push(
      info({ scope: "contact", code: "contactDeliveryConfigured", message: "Contact delivery is configured." }),
    );
  }

  // --- Audio --------------------------------------------------------------
  if (!env.hasPlayablePreview) {
    findings.push(
      productionBlocking(mode, {
        scope: "audio",
        code: "noPlayablePreview",
        message: "No album has a playable public preview.",
      }),
    );
  } else {
    findings.push(
      info({ scope: "audio", code: "playablePreview", message: "At least one public audio preview is playable." }),
    );
  }

  // --- Content ------------------------------------------------------------
  if (env.contentBlockingCount > 0) {
    findings.push(
      blocking({
        scope: "content",
        code: "contentBlocked",
        message: `Content preflight (mode=${mode}) reported ${env.contentBlockingCount} blocking issue(s). Run \`pnpm content:preflight -- ${mode}\` for the detail.`,
      }),
    );
  } else {
    findings.push(
      info({ scope: "content", code: "contentReady", message: `Content preflight (mode=${mode}) found nothing blocking.` }),
    );
  }
  if (env.contentWarningCount > 0) {
    findings.push(
      warning({
        scope: "content",
        code: "contentWarnings",
        message: `Content preflight reported ${env.contentWarningCount} warning(s).`,
      }),
    );
  }

  return findings;
}
