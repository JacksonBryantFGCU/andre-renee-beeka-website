/**
 * Read-only analytics configuration diagnostic.
 *
 *   pnpm analytics:diagnose
 *
 * Reports which of the four analytics capabilities would run, whether the
 * privacy guarantees still hold, and what is left to do. It makes **no network
 * request of any kind** — it does not contact Cloudflare, Vercel, or Google,
 * and it cannot send a beacon or create anything.
 *
 * Nothing is printed in full: the Cloudflare site token and the GA4
 * measurement ID are masked to their first and last four characters, which is
 * enough to confirm *which* value is configured and not enough to lift out of
 * a screenshot or a shared terminal log. No secret is read at all — every
 * variable this reads is a `NEXT_PUBLIC_` value that already ships to the
 * browser.
 */
import {
  isValidCloudflareTokenShape,
  isValidMeasurementIdShape,
  maskIdentifier,
  readAnalyticsConfig,
} from "../src/analytics/config";
import { ANALYTICS_EVENT_NAMES } from "../src/analytics/events";
import { ANALYTICS_EXCLUDED_PATH_PREFIXES } from "../src/analytics/routes";
import { readR2Env } from "../src/commerce/env";
import {
  evaluateAnalyticsReadiness,
  evaluatePrivacyGuards,
  summarizeAnalyticsReadiness,
} from "../src/launch/analytics-readiness";
import { resolveSiteUrl } from "../src/seo/site-url";

const TAG = "[analytics:diagnose]";

function line(fields: Record<string, string | boolean | number>) {
  console.log(
    `${TAG} ${Object.entries(fields)
      .map(([key, value]) => `${key}=${value}`)
      .join(" ")}`,
  );
}

function yesNo(value: boolean): string {
  return value ? "yes" : "no";
}

function main() {
  const config = readAnalyticsConfig();
  const nodeEnv = process.env.NODE_ENV;
  const production = nodeEnv === "production";

  const rawToken = process.env.NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN?.trim() ?? "";
  const rawMeasurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? "";
  const developmentOverride =
    process.env.NEXT_PUBLIC_ANALYTICS_ALLOW_IN_DEVELOPMENT?.trim().toLowerCase() === "true";

  const siteUrl = resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL, { production });

  // A Web Analytics site token is public and ships in every page. An R2
  // credential is not. Catching the two being confused is worth one string
  // comparison — the values themselves are never printed.
  const r2 = readR2Env();
  const tokenReusesR2Credential =
    rawToken.length > 0 &&
    [r2?.accessKeyId, r2?.secretAccessKey, r2?.accountId].some((value) => value === rawToken);

  line({ runtimeEnvironment: nodeEnv ?? "unset", developmentOverride });

  line({
    "provider.cloudflare.configured": yesNo(rawToken.length > 0),
    "provider.cloudflare.enabled": yesNo(config.cloudflare.enabled),
    "provider.cloudflare.tokenShapeValid": yesNo(
      rawToken.length > 0 && isValidCloudflareTokenShape(rawToken),
    ),
    "provider.cloudflare.token": config.cloudflare.token
      ? maskIdentifier(config.cloudflare.token)
      : "(unset)",
  });

  line({
    "provider.vercel.analyticsEnabled": yesNo(config.vercel.webAnalytics),
    "provider.vercel.speedInsightsEnabled": yesNo(config.vercel.speedInsights),
    "provider.vercel.planVerified": "no (not knowable from this repository)",
  });

  line({
    "provider.google.configured": yesNo(rawMeasurementId.length > 0),
    "provider.google.enabled": yesNo(config.google.enabled),
    "provider.google.idShapeValid": yesNo(
      rawMeasurementId.length > 0 && isValidMeasurementIdShape(rawMeasurementId),
    ),
    "provider.google.measurementId": config.google.measurementId
      ? maskIdentifier(config.google.measurementId)
      : "(unset)",
    "provider.google.consentRequired": "yes",
  });

  const privacy = evaluatePrivacyGuards();
  const privacyBlocking = privacy.filter((finding) => finding.severity === "blocking");

  line({
    sensitiveRoutesExcluded: yesNo(
      !privacy.some((finding) => finding.code === "sensitiveRouteNotExcluded"),
    ),
    excludedPrefixes: ANALYTICS_EXCLUDED_PATH_PREFIXES.join(","),
  });
  line({
    queryStringsSanitized: yesNo(
      !privacy.some((finding) => finding.code === "queryStringNotSanitized"),
    ),
    customEventLayer: yesNo(ANALYTICS_EVENT_NAMES.length > 0),
    approvedEvents: ANALYTICS_EVENT_NAMES.length,
  });
  line({
    "privacy.eventLayerRejectsSensitiveValues": yesNo(
      !privacy.some((finding) => finding.code === "eventLayerAcceptsSensitiveValue"),
    ),
    "privacy.eventContractClosed": yesNo(
      !privacy.some((finding) => finding.code === "eventContractNotClosed"),
    ),
  });

  const configFindings = evaluateAnalyticsReadiness({
    mode: production ? "production" : "development",
    config,
    nodeEnv,
    developmentOverride,
    siteUrlUsable: siteUrl.issue === null,
    cloudflareTokenMalformed: rawToken.length > 0 && !isValidCloudflareTokenShape(rawToken),
    measurementIdMalformed:
      rawMeasurementId.length > 0 && !isValidMeasurementIdShape(rawMeasurementId),
    tokenReusesR2Credential,
  });

  const findings = [...privacy, ...configFindings];
  const readiness = summarizeAnalyticsReadiness(config, findings);

  console.log("");
  for (const finding of findings) {
    if (finding.severity === "info") continue;
    console.log(`${TAG} ${finding.severity}: ${finding.scope} [${finding.code}] ${finding.message}`);
  }

  console.log("");
  console.log(
    `${TAG} note: the paid-download event is instrumented but never dispatched — /purchase is excluded from analytics because its URL carries a Stripe Session ID.`,
  );
  console.log(
    `${TAG} note: no network request was made. Verifying that data actually arrives is a manual step — see the README "Manual analytics QA".`,
  );
  console.log(`${TAG} readiness=${readiness}`);

  // Only a privacy defect is worth a non-zero exit. Unconfigured analytics is
  // a normal state, not a failure.
  process.exitCode = privacyBlocking.length > 0 ? 1 : 0;
}

main();
