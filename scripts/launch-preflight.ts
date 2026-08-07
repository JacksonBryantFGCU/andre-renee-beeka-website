/**
 * Master read-only launch gate.
 *
 *   pnpm launch:preflight -- test
 *   pnpm launch:preflight -- production
 *
 * Aggregates configuration readiness (site URL, indexing, CMS, commerce mode,
 * contact delivery, audio previews) with the content readiness that
 * `pnpm content:preflight` evaluates in detail, and reports one verdict.
 *
 * `test` is accepted as an alias for the content layer's `development` mode,
 * so this command reads the way a deploy gate should while still driving the
 * same evaluation.
 *
 * Expected result today: `test` passes and `production` is BLOCKED. That is
 * not a bug to work around — live Stripe activation, a permanent R2 bucket, a
 * production domain, and real artist content are all deliberately outstanding.
 *
 * Safety properties:
 *
 * - Read-only, and makes no network request at all: no Stripe call, no R2
 *   call, no third-party link probe. The only I/O is reading published Sanity
 *   documents through the site's own content layer.
 * - Creates nothing. No Stripe Product or Price, no webhook endpoint, no R2
 *   object, no DNS record, no Sanity document.
 * - Prints no secret, no full email address, no object key, no Stripe
 *   identifier, and no signed URL.
 * - TypeScript and the test suite are NOT run from here; this prints the
 *   commands instead. Shelling out to a build tool from inside `sanity exec`
 *   is fragile, and a gate that silently half-ran a check is worse than one
 *   that tells you what to run.
 */
import { readR2Env, readStripeEnv } from "../src/commerce/env";
import { isValidWebhookSecretShape } from "../src/commerce/validation";
import { isContactDeliveryConfigured } from "../src/contact/env";
import { collectContentFindings } from "../src/launch/collect-content";
import { evaluateDeploymentReadiness } from "../src/launch/deployment-readiness";
import { summarize, type Finding, type PreflightMode } from "../src/launch/findings";
import { isSanityConfigured } from "../src/sanity/lib/env-check";

const TAG = "[launch:preflight]";

/** `test` is this command's spelling of the content layer's `development` mode. */
function parseLaunchMode(argv: readonly string[]): PreflightMode | null {
  const flagIndex = argv.indexOf("--mode");
  const flagged = flagIndex === -1 ? undefined : argv[flagIndex + 1];
  const candidate =
    flagged ?? argv.find((arg) => arg === "test" || arg === "development" || arg === "production");

  if (candidate === "production") return "production";
  if (candidate === "test" || candidate === "development") return "development";
  return null;
}

const MANUAL_GATES = [
  "pnpm exec tsc --noEmit    (TypeScript)",
  "pnpm lint                 (ESLint)",
  "pnpm test                 (Vitest)",
  "pnpm build                (production build)",
  "pnpm commerce:preflight -- test|live",
  "pnpm commerce:diagnose-tracks",
  "pnpm contact:diagnose",
  "pnpm audio:diagnose",
];

function printGroup(label: string, findings: readonly Finding[]) {
  if (findings.length === 0) return;
  console.log("");
  console.log(`${TAG} ${label}`);
  for (const finding of findings) {
    console.log(`${TAG}   ${finding.severity.toUpperCase()} ${finding.scope} [${finding.code}] ${finding.message}`);
  }
}

async function main() {
  const mode = parseLaunchMode(process.argv.slice(2));

  if (!mode) {
    console.log(`${TAG} Usage: pnpm launch:preflight -- test|production`);
    process.exitCode = 1;
    return;
  }

  const label = mode === "production" ? "production" : "test";
  console.log(`${TAG} mode=${label} runtimeEnvironment=${process.env.NODE_ENV ?? "unset"}`);

  // Same collector `content:preflight` uses, so the two commands can never
  // report different content findings for the same mode. Only the totals are
  // folded in here; the detail belongs to that command.
  const content = await collectContentFindings(mode);
  const contentSummary = summarize(content.findings);

  const stripeEnv = readStripeEnv();

  const deployment = evaluateDeploymentReadiness({
    mode,
    nodeEnv: process.env.NODE_ENV,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    deploymentEnv: process.env.VERCEL_ENV,
    sanityConfigured: isSanityConfigured(),
    stripeKeyMode: stripeEnv?.mode ?? null,
    stripeWebhookSecretValid: Boolean(
      stripeEnv?.webhookSecret && isValidWebhookSecretShape(stripeEnv.webhookSecret),
    ),
    r2Configured: Boolean(readR2Env()),
    contactDeliveryConfigured: isContactDeliveryConfigured(),
    hasPlayablePreview: content.hasPlayablePreview,
    contentBlockingCount: contentSummary.blocking.length,
    contentWarningCount: contentSummary.warnings.length,
  });

  const summary = summarize(deployment);

  printGroup(`blocking (${summary.blocking.length})`, summary.blocking);
  printGroup(`warnings (${summary.warnings.length})`, summary.warnings);
  printGroup(`status (${summary.info.length})`, summary.info);

  console.log("");
  console.log(
    `${TAG} tracksOfferedIndividually=${content.tracksOfferedIndividually} (test-mode track Checkout and per-track download fulfillment are both connected; entitlement is the paid Stripe Session — no order database)`,
  );

  console.log("");
  console.log(`${TAG} run these separately — they are not executed from here:`);
  for (const command of MANUAL_GATES) console.log(`${TAG}   ${command}`);

  console.log("");
  console.log(
    `${TAG} deploymentBlocking=${summary.blocking.length} deploymentWarnings=${summary.warnings.length} contentBlocking=${contentSummary.blocking.length} contentWarnings=${contentSummary.warnings.length}`,
  );
  console.log(`${TAG} launchReadiness=${summary.ready ? "READY" : "BLOCKED"} (mode=${label})`);

  if (mode === "production" && !summary.ready) {
    console.log(
      `${TAG} This is the expected result. Live Stripe activation, a permanent R2 bucket, a production domain, and real artist content are all outstanding by design — see the README launch checklist.`,
    );
  }

  process.exitCode = summary.ready ? 0 : 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
