/**
 * Read-only digital-commerce configuration diagnostic.
 *
 * Reports, per album format, whether Stripe pricing and R2 fulfillment look
 * configured and what readiness state the same resolver the site uses
 * (`src/commerce/readiness.ts`) would produce for it. This is a
 * configuration report only — it does not touch the network — unless the
 * `--connect` flag is passed, in which case it additionally runs read-only
 * connectivity probes (Stripe authentication, R2 bucket access, and
 * existence of the known test object). Never run during application
 * startup, never prints a secret, and always masks object keys.
 *
 * Run with:
 *
 *   pnpm commerce:diagnose                 (configuration only)
 *   pnpm commerce:diagnose -- --connect    (adds live connectivity probes)
 */
import { getCommerceConfigStatus } from "../src/commerce/env";
import { resolveCommerceReadiness } from "../src/commerce/readiness";
import type { TrustedCommerceFormat } from "../src/commerce/types";
import { maskObjectKey } from "../src/commerce/validation";
import { isSanityConfigured } from "../src/sanity/lib/env-check";
import { ALBUMS_QUERY } from "../src/sanity/lib/queries";

const CONNECT = process.argv.includes("--connect");

function toTrusted(f: {
  id: string | null;
  formatType: string | null;
  commerceEnabled: boolean | null;
  stripePriceId: string | null;
  stripeProductId: string | null;
  unitAmount: number | null;
  currency: string | null;
  r2ObjectKey: string | null;
  downloadFilename: string | null;
  contentType: string | null;
  approxFileSizeBytes: number | null;
  downloadEnabled: boolean | null;
  commerceVerificationStatus: string | null;
}): TrustedCommerceFormat {
  const isDigital = f.formatType === "digital";
  return {
    formatId: f.id ?? "",
    formatType: f.formatType ?? "",
    kind: isDigital ? "digital" : "physical",
    commerceEnabled: Boolean(f.commerceEnabled),
    price: f.stripePriceId
      ? {
          priceId: f.stripePriceId,
          productId: f.stripeProductId ?? undefined,
          unitAmount: f.unitAmount ?? 0,
          currency: (f.currency ?? "").toLowerCase(),
        }
      : undefined,
    fulfillment:
      f.r2ObjectKey || f.downloadFilename || f.contentType
        ? {
            objectKey: f.r2ObjectKey ?? "",
            downloadFilename: f.downloadFilename ?? "",
            contentType: f.contentType ?? "",
            approxFileSizeBytes: f.approxFileSizeBytes ?? undefined,
            downloadEnabled: Boolean(f.downloadEnabled),
          }
        : undefined,
    verificationStatus: f.commerceVerificationStatus === "verified" ? "verified" : "unverified",
  };
}

async function runConfigReport() {
  console.log(`[commerce:diagnose] commerceConfigStatus=${getCommerceConfigStatus()}`);

  if (!isSanityConfigured()) {
    console.log("[commerce:diagnose] sanityConfigured=false — cannot enumerate album formats.");
    return;
  }

  const { client } = await import("../src/sanity/lib/client");
  const albums = await client.fetch<
    Array<{ slug: string | null; formats: Array<Parameters<typeof toTrusted>[0]> | null }>
  >(ALBUMS_QUERY);

  for (const album of albums) {
    if (!album.slug) continue;
    for (const f of album.formats ?? []) {
      const trusted = toTrusted(f);
      const readiness = resolveCommerceReadiness(trusted);
      const stripeConfigured = Boolean(trusted.price?.priceId);
      const r2Configured = Boolean(trusted.fulfillment?.objectKey);

      console.log(
        [
          `[commerce:diagnose] album=${album.slug}`,
          `format=${trusted.formatId || "(unnamed)"}`,
          `kind=${trusted.kind}`,
          `commerceEnabled=${trusted.commerceEnabled}`,
          `stripePriceConfigured=${stripeConfigured}`,
          `r2FulfillmentConfigured=${r2Configured}`,
          `readiness=${readiness.state}`,
          `reason=${readiness.reason}`,
        ].join(" "),
      );
    }
  }
}

async function runConnectivityProbes() {
  console.log("\n[commerce:diagnose] --connect passed: running read-only connectivity probes.");

  const { probeStripeAuthentication } = await import("../src/commerce/stripe");
  try {
    const result = await probeStripeAuthentication();
    console.log(`[commerce:diagnose] stripe: authenticated=${result.authenticated} livemode=${result.livemode}`);
  } catch (error) {
    console.log(`[commerce:diagnose] stripe: probe failed (${(error as Error).message})`);
  }

  const { probeR2BucketAccess, probeR2ObjectExists } = await import("../src/commerce/r2");
  try {
    await probeR2BucketAccess();
    console.log("[commerce:diagnose] r2: bucket accessible=true");
  } catch (error) {
    console.log(`[commerce:diagnose] r2: bucket probe failed (${(error as Error).message})`);
    return;
  }

  const testKey = "albums/the-long-room/the-long-room-test-download.zip";
  try {
    const result = await probeR2ObjectExists(testKey);
    console.log(
      `[commerce:diagnose] r2: testObject key=${maskObjectKey(testKey)} exists=${result.exists}` +
        (result.sizeBytes !== undefined ? ` sizeBytes=${result.sizeBytes}` : ""),
    );
  } catch (error) {
    console.log(`[commerce:diagnose] r2: testObject probe failed (${(error as Error).message})`);
  }
}

async function main() {
  await runConfigReport();
  if (CONNECT) await runConnectivityProbes();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
