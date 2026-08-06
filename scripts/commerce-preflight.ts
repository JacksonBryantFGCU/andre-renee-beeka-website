/**
 * Read-only production-readiness diagnostic for digital commerce.
 *
 * Never makes a charge, never creates or modifies a Stripe/R2/Sanity
 * resource, and never prints a secret, a full key, a full site URL, a
 * Price ID, an R2 object key, or a presigned URL — only booleans, modes,
 * counts, and short sanitized reasons. Safe to run against a live-mode
 * configuration (it only reads).
 *
 * Run with:
 *
 *   pnpm commerce:preflight -- --mode test
 *   pnpm commerce:preflight -- --mode live
 *
 * Exit code is 0 when nothing blocking was found, 1 otherwise — suitable
 * as a manual (not automated-deploy) launch gate; see the README launch
 * checklist, where `--mode live` is step 20.
 */
import { getCommerceConfigStatus, getSiteUrl, readR2Env, readStripeEnv } from "../src/commerce/env";
import { verifyTrustedStripePrice } from "../src/commerce/checkout-session-core";
import { resolveCommerceReadiness } from "../src/commerce/readiness";
import type { RawSanityCommerceFormat } from "../src/commerce/sanity-mapping";
import { mapSanityFormatToTrustedCommerceFormat } from "../src/commerce/sanity-mapping";
import { getObjectMetadata, probeR2BucketAccess } from "../src/commerce/r2-client";
import { getConfiguredStripeMode, getStripeClient, probeStripeAuthentication } from "../src/commerce/stripe-client";
import { isValidWebhookSecretShape, MAX_REASONABLE_DOWNLOAD_OBJECT_BYTES } from "../src/commerce/validation";
import { isSanityConfigured } from "../src/sanity/lib/env-check";
import { ALBUMS_QUERY } from "../src/sanity/lib/queries";

type Mode = "test" | "live";

function readMode(): Mode | null {
  const index = process.argv.indexOf("--mode");
  const value = index === -1 ? undefined : process.argv[index + 1];
  if (value === "test" || value === "live") return value;

  // The Sanity CLI in use rejects unknown flags (`--mode`) before the script
  // ever runs, but forwards bare arguments, so `pnpm commerce:preflight -- test`
  // is the form that actually works today. The flag form above is kept so
  // nothing breaks if flag passthrough returns.
  const positional = process.argv.slice(2).find((arg) => arg === "test" || arg === "live");
  return positional === "test" || positional === "live" ? positional : null;
}

interface Report {
  blocking: string[];
  warnings: string[];
}

function block(report: Report, message: string) {
  report.blocking.push(message);
}

function warn(report: Report, message: string) {
  report.warnings.push(message);
}

const SUSPICIOUS_NAME_PATTERN = /(test|dummy)/i;

async function checkFormat(
  report: Report,
  mode: Mode,
  albumSlug: string,
  format: RawSanityCommerceFormat,
) {
  const trusted = mapSanityFormatToTrustedCommerceFormat(format);
  const readiness = resolveCommerceReadiness(trusted);
  const label = `${albumSlug}/${trusted.formatId || "(unnamed)"}`;

  if (readiness.state !== "testReady") {
    if (mode === "live") {
      warn(report, `${label}: not fulfillable (${readiness.reason}) — skipped further checks`);
    }
    return;
  }

  console.log(`[commerce:preflight] checking ${label}`);

  // Only meaningful in live mode — the known test article is *expected* to
  // contain "test"/"dummy" in test mode, so warning about it there would
  // just be noise.
  if (mode === "live" && trusted.fulfillment && SUSPICIOUS_NAME_PATTERN.test(trusted.fulfillment.downloadFilename)) {
    warn(report, `${label}: download filename looks like a test/dummy value — confirm before launch`);
  }
  if (mode === "live" && trusted.fulfillment && SUSPICIOUS_NAME_PATTERN.test(trusted.fulfillment.objectKey)) {
    warn(report, `${label}: R2 object key looks like a test/dummy value — confirm before launch`);
  }

  let client;
  try {
    client = getStripeClient();
  } catch {
    block(report, `${label}: Stripe client unavailable — cannot verify Price`);
    return;
  }

  if (!trusted.price) {
    block(report, `${label}: no trusted Price configured`);
    return;
  }

  const priceResult = await verifyTrustedStripePrice(client, trusted.price);
  if (!priceResult.ok) {
    block(
      report,
      `${label}: Stripe Price verification failed (${priceResult.reason}${
        priceResult.reason === "priceInvalid" ? `/${priceResult.detail}` : ""
      })`,
    );
  } else {
    console.log(
      `[commerce:preflight] ${label}: Price active=true livemode=${priceResult.stripePrice.livemode} amount/currency match=true`,
    );
  }

  if (!trusted.fulfillment) {
    block(report, `${label}: no fulfillment configuration`);
    return;
  }

  const metadata = await getObjectMetadata(trusted.fulfillment.objectKey);
  if (!metadata.ok) {
    block(report, `${label}: R2 object not accessible (${metadata.category})`);
    return;
  }

  console.log(`[commerce:preflight] ${label}: R2 object exists=true`);

  if (metadata.contentLength !== undefined) {
    if (metadata.contentLength <= 0) {
      block(report, `${label}: R2 object is zero bytes`);
    } else if (metadata.contentLength > MAX_REASONABLE_DOWNLOAD_OBJECT_BYTES) {
      block(report, `${label}: R2 object exceeds the sanity size ceiling`);
    }
    if (
      trusted.fulfillment.approxFileSizeBytes !== undefined &&
      metadata.contentLength !== trusted.fulfillment.approxFileSizeBytes
    ) {
      block(report, `${label}: configured size does not match the actual R2 object size`);
    }
  }
  if (metadata.contentType && metadata.contentType.toLowerCase() !== trusted.fulfillment.contentType.toLowerCase()) {
    block(report, `${label}: configured content type does not match the actual R2 object`);
  }
}

async function main() {
  const mode = readMode();
  const report: Report = { blocking: [], warnings: [] };

  console.log(`[commerce:preflight] runtimeEnvironment=${process.env.NODE_ENV ?? "unset"}`);

  if (!mode) {
    console.log("[commerce:preflight] Usage: pnpm commerce:preflight -- test|live");
    process.exitCode = 1;
    return;
  }
  console.log(`[commerce:preflight] requestedMode=${mode}`);

  // --- Site URL -----------------------------------------------------------
  const siteUrl = getSiteUrl();
  const siteUrlValid = (() => {
    if (!siteUrl) return false;
    try {
      const parsed = new URL(siteUrl);
      return mode === "live" ? parsed.protocol === "https:" : true;
    } catch {
      return false;
    }
  })();
  console.log(`[commerce:preflight] siteUrlConfigured=${Boolean(siteUrl)} siteUrlValid=${siteUrlValid}`);
  if (mode === "live" && !siteUrlValid) {
    block(report, "NEXT_PUBLIC_SITE_URL is not configured as a valid production https:// URL");
  }
  if (mode === "live" && siteUrl && /localhost|127\.0\.0\.1/.test(siteUrl)) {
    block(report, "NEXT_PUBLIC_SITE_URL points at localhost — not valid for live mode");
  }

  // --- Stripe key mode ------------------------------------------------------
  const stripeEnv = readStripeEnv();
  const keyMode = stripeEnv?.mode ?? null;
  console.log(`[commerce:preflight] stripeKeyMode=${keyMode ?? "absent"}`);
  if (!keyMode) {
    block(report, "STRIPE_SECRET_KEY is missing or does not look like a Stripe secret key");
  } else if (keyMode !== mode) {
    block(report, `STRIPE_SECRET_KEY is in ${keyMode} mode, but --mode ${mode} was requested`);
  }

  // --- Webhook secret -------------------------------------------------------
  const webhookSecretValid = Boolean(stripeEnv?.webhookSecret && isValidWebhookSecretShape(stripeEnv.webhookSecret));
  console.log(
    `[commerce:preflight] webhookSecretConfigured=${Boolean(stripeEnv?.webhookSecret)} webhookSecretValidShape=${webhookSecretValid}`,
  );
  if (!webhookSecretValid) {
    if (mode === "live") {
      block(report, "STRIPE_WEBHOOK_SECRET is missing or not shaped like a Stripe webhook secret");
    } else {
      warn(report, "STRIPE_WEBHOOK_SECRET is not configured — the webhook route will return 503 until it is");
    }
  }

  // --- R2 configuration -------------------------------------------------------
  const r2Env = readR2Env();
  console.log(`[commerce:preflight] r2ConfigComplete=${Boolean(r2Env)}`);
  if (!r2Env) {
    block(report, "R2 configuration is incomplete (account/access key/secret/bucket/endpoint)");
  } else {
    try {
      await probeR2BucketAccess();
      console.log("[commerce:preflight] r2BucketAccessible=true");
    } catch {
      block(report, "R2 bucket is not accessible with the configured credentials");
    }
  }
  // This application has no concept of a public R2 URL/custom-domain
  // setting anywhere in its configuration surface — see `src/commerce/env.ts`
  // and `src/commerce/r2-client.ts`. There is nothing to misconfigure here,
  // so this is a structural guarantee, not a runtime probe.
  console.log("[commerce:preflight] publicR2UrlConfigurationDetected=false (no such setting exists in this codebase)");

  console.log(`[commerce:preflight] commerceConfigStatus=${getCommerceConfigStatus()}`);

  // --- Stripe authentication + livemode consistency --------------------------
  if (keyMode) {
    try {
      const auth = await probeStripeAuthentication();
      const configuredMode = getConfiguredStripeMode();
      console.log(`[commerce:preflight] stripeAuthenticated=true stripeLivemode=${auth.livemode}`);
      if ((configuredMode === "live") !== auth.livemode) {
        block(report, "Stripe account livemode does not match the configured secret key's mode");
      }
      if (mode === "live" && !auth.livemode) {
        block(report, "--mode live requested, but Stripe reports livemode=false");
      }
      if (mode === "test" && auth.livemode) {
        block(report, "--mode test requested, but Stripe reports livemode=true — refusing to treat this as test");
      }
    } catch {
      block(report, "Stripe authentication probe failed");
    }
  }

  // --- Per-format checks -------------------------------------------------------
  if (!isSanityConfigured()) {
    block(report, "Sanity is not configured — cannot verify album/format commerce readiness");
  } else if (keyMode) {
    const { client } = await import("../src/sanity/lib/client");
    const albums = await client.fetch<Array<{ slug: string | null; formats: Array<RawSanityCommerceFormat> | null }>>(
      ALBUMS_QUERY,
    );

    if (mode === "test") {
      const target = albums.find((a) => a.slug === "the-long-room");
      const format = target?.formats?.find((f) => f?.formatType === "digital");
      if (!target || !format) {
        block(report, "the-long-room/digital (the known test article) was not found in Sanity");
      } else {
        await checkFormat(report, mode, "the-long-room", format);
      }
    } else {
      let checkedAny = false;
      for (const album of albums) {
        if (!album.slug) continue;
        for (const format of album.formats ?? []) {
          if (!format || format.formatType !== "digital" || format.commerceEnabled === false) continue;
          checkedAny = true;
          await checkFormat(report, mode, album.slug, format);
        }
      }
      if (!checkedAny) {
        warn(report, "No commerce-enabled digital formats were found to verify for live mode");
      }
    }
  }

  // --- Summary -----------------------------------------------------------------
  console.log("");
  console.log(`[commerce:preflight] blockingIssues=${report.blocking.length}`);
  for (const reason of report.blocking) console.log(`[commerce:preflight]   BLOCKING: ${reason}`);
  console.log(`[commerce:preflight] warnings=${report.warnings.length}`);
  for (const reason of report.warnings) console.log(`[commerce:preflight]   WARNING: ${reason}`);

  const ready = report.blocking.length === 0;
  console.log(`[commerce:preflight] deploymentReadiness=${ready ? "READY" : "BLOCKED"}`);
  process.exitCode = ready ? 0 : 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
