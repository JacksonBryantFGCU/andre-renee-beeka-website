/**
 * Read-only contact-delivery configuration diagnostic.
 *
 * Reports whether `POST /api/contact` could deliver a message right now, and
 * if not, exactly which piece of configuration is missing or malformed. It
 * reports booleans only — never an API key, never a fragment of one, and
 * never a full email address (addresses are masked to `a…e@example.com`).
 *
 * By default this makes no network call of any kind and sends no email. The
 * `--send-test` flag is the sole exception: it sends one clearly-labelled
 * test message to the already-configured recipient. It cannot be aimed
 * anywhere else — there is no destination argument — and it never runs as
 * part of `pnpm test`, `pnpm build`, or the default diagnostic.
 *
 * Run with:
 *
 *   pnpm contact:diagnose                    (configuration only, no network)
 *   pnpm contact:diagnose -- --send-test     (sends ONE real test email)
 */
import { describeContactEnv, isContactDeliveryConfigured, readContactEmailEnv } from "../src/contact/env";
import { composeContactEmail } from "../src/contact/email-template";
import { getCanonicalOrigin } from "../src/server/origin";
import { maskEmail } from "../src/contact/validation";

const SEND_TEST = process.argv.includes("--send-test");

const TAG = "[contact:diagnose]";

function line(fields: Record<string, string | boolean | number>) {
  console.log(
    `${TAG} ${Object.entries(fields)
      .map(([key, value]) => `${key}=${value}`)
      .join(" ")}`,
  );
}

function runConfigReport(): { blocking: string[]; warnings: string[] } {
  const env = describeContactEnv();
  const canonicalOrigin = getCanonicalOrigin();
  const configured = isContactDeliveryConfigured();

  line({
    providerConfigured: env.apiKeyPresent,
    providerKeyShapeValid: env.apiKeyShapeValid,
  });
  line({
    recipientConfigured: env.toEmailPresent,
    recipientShapeValid: env.toEmailShapeValid,
  });
  line({
    senderConfigured: env.fromEmailPresent,
    senderShapeValid: env.fromEmailShapeValid,
    senderNameConfigured: env.fromNamePresent,
    senderNameShapeValid: env.fromNameShapeValid,
  });
  line({
    canonicalOrigin: canonicalOrigin ?? "(unresolved)",
    canonicalOriginValid: canonicalOrigin !== null,
  });
  line({ contactRouteReady: configured && canonicalOrigin !== null });

  const blocking: string[] = [];
  const warnings: string[] = [];

  if (!env.apiKeyPresent) blocking.push("RESEND_API_KEY is not set.");
  else if (!env.apiKeyShapeValid) blocking.push("RESEND_API_KEY does not look like a Resend key (expected re_...).");

  if (!env.toEmailPresent) blocking.push("CONTACT_TO_EMAIL is not set.");
  else if (!env.toEmailShapeValid) blocking.push("CONTACT_TO_EMAIL is not a valid single email address.");

  if (!env.fromEmailPresent) blocking.push("CONTACT_FROM_EMAIL is not set.");
  else if (!env.fromEmailShapeValid) blocking.push("CONTACT_FROM_EMAIL is not a valid single email address.");

  if (canonicalOrigin === null) {
    blocking.push("No canonical origin: set NEXT_PUBLIC_SITE_URL (required in production).");
  }

  if (env.fromNamePresent && !env.fromNameShapeValid) {
    warnings.push("CONTACT_FROM_NAME contains characters unsafe for an email header and will be ignored.");
  }
  if (process.env.NODE_ENV !== "production" && !process.env.NEXT_PUBLIC_SITE_URL) {
    warnings.push("NEXT_PUBLIC_SITE_URL is unset; falling back to http://localhost:3000 outside production.");
  }

  const resolved = readContactEmailEnv();
  if (resolved) {
    line({ recipient: maskEmail(resolved.toEmail), sender: maskEmail(resolved.fromEmail) });
    if (resolved.toEmail === resolved.fromEmail) {
      warnings.push("CONTACT_TO_EMAIL and CONTACT_FROM_EMAIL are the same address; some inboxes filter self-sent mail.");
    }
  }

  for (const reason of blocking) console.log(`${TAG} blocking: ${reason}`);
  for (const reason of warnings) console.log(`${TAG} warning: ${reason}`);
  if (blocking.length === 0) console.log(`${TAG} contact delivery is configured.`);

  return { blocking, warnings };
}

async function runSendTest() {
  console.log(`\n${TAG} --send-test passed: sending ONE test message to the configured recipient.`);

  const env = readContactEmailEnv();
  if (!env) {
    console.log(`${TAG} send-test skipped: delivery is not configured.`);
    return;
  }

  // Imported lazily so the default, read-only run never loads the provider SDK.
  const { sendContactEmail } = await import("../src/contact/resend-client");

  const email = composeContactEmail({
    name: "Contact diagnostic (test)",
    inquiryType: "general",
    email: env.toEmail,
    message:
      "This is an automated test message from `pnpm contact:diagnose -- --send-test`. " +
      "No visitor sent it and no reply is expected. If you received it, contact-form " +
      "delivery is working.",
    submittedAt: new Date(),
    requestId: "diagnostic-send-test",
  });

  // Reply-To is the configured recipient: a diagnostic has no visitor to reply to.
  const result = await sendContactEmail(email, env.toEmail);
  line({ sendTestOk: result.ok, ...(result.ok ? {} : { failure: result.failure }) });
}

async function main() {
  const { blocking } = runConfigReport();
  if (SEND_TEST) {
    if (blocking.length > 0) {
      console.log(`${TAG} send-test skipped: resolve the blocking reasons above first.`);
      return;
    }
    await runSendTest();
  }
}

main().catch((error) => {
  // Never print the error object itself — it may carry provider detail.
  console.error(`${TAG} diagnostic failed: ${(error as Error).name}`);
  process.exit(1);
});
