import { Resend } from "resend";

import { readContactEmailEnv } from "./env";
import { formatAddress, isValidEmailAddress, isHeaderSafe } from "./validation";
import type { ComposedContactEmail } from "./email-template";

/**
 * Lazy, CLI-safe Resend client.
 *
 * Nothing here runs at module import time: importing this file never makes a
 * network call, never throws, and never requires configuration. The client is
 * constructed only when a message is actually being sent, which is why a
 * public page build succeeds with contact delivery entirely unconfigured.
 *
 * This module deliberately does NOT `import "server-only"` — it is imported
 * both by Next server code (via the guarded `./send.ts` wrapper) and by the
 * `pnpm contact:diagnose` CLI script, which cannot tolerate that package
 * (see the note in `src/commerce/env.ts`). Application code should import
 * `./send.ts`, never this file directly.
 *
 * Failures are sanitized at this boundary: callers receive a coarse category
 * only. The provider's own error object, message, and response body never
 * leave this module — they are not returned, not logged, and not surfaced to
 * the visitor.
 */

let cachedClient: Resend | null = null;
let cachedForKey: string | null = null;

/** Ceiling on a single send attempt, so a hanging provider can't hold a request open. */
const SEND_TIMEOUT_MS = 10_000;

export type ContactSendFailure =
  /** No usable configuration — nothing was attempted. */
  | "unconfigured"
  /** The provider was reached and refused the message. */
  | "providerRejected"
  /** The provider could not be reached, or did not answer in time. */
  | "providerUnavailable";

export type ContactSendResult = { ok: true } | { ok: false; failure: ContactSendFailure };

function getClient(apiKey: string): Resend {
  if (cachedClient && cachedForKey === apiKey) return cachedClient;
  cachedClient = new Resend(apiKey);
  cachedForKey = apiKey;
  return cachedClient;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | "timeout"> {
  return Promise.race([
    promise,
    new Promise<"timeout">((resolve) => {
      setTimeout(() => resolve("timeout"), ms).unref?.();
    }),
  ]);
}

/**
 * Sends one composed contact message to the server-configured recipient.
 *
 * The destination, the sender, and the credentials come from environment
 * configuration only — this function has no parameter through which a caller
 * could redirect the message. `replyToEmail` is the visitor's own address and
 * is re-validated here as a last line of defense before it becomes a header,
 * even though the request schema has already checked it.
 */
export async function sendContactEmail(
  email: ComposedContactEmail,
  replyToEmail: string,
): Promise<ContactSendResult> {
  const env = readContactEmailEnv();
  if (!env) return { ok: false, failure: "unconfigured" };

  if (!isValidEmailAddress(replyToEmail) || !isHeaderSafe(email.subject)) {
    return { ok: false, failure: "providerRejected" };
  }

  try {
    const outcome = await withTimeout(
      getClient(env.apiKey).emails.send({
        from: formatAddress(env.fromEmail, env.fromName),
        to: [env.toEmail],
        replyTo: replyToEmail,
        subject: email.subject,
        text: email.text,
        html: email.html,
      }),
      SEND_TIMEOUT_MS,
    );

    if (outcome === "timeout") return { ok: false, failure: "providerUnavailable" };
    // The SDK reports refusals in `error` rather than by throwing. The object
    // itself is discarded here — only the category crosses this boundary.
    if (outcome.error) return { ok: false, failure: "providerRejected" };

    return { ok: true };
  } catch {
    // Network/DNS/transport failures. The thrown value is intentionally not
    // inspected, logged, or propagated.
    return { ok: false, failure: "providerUnavailable" };
  }
}

/** Test-only: drops the memoized client so a stubbed key is picked up. */
export function __resetContactClientForTests(): void {
  cachedClient = null;
  cachedForKey = null;
}
