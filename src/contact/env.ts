import { isSafeDisplayName, isValidEmailAddress, isValidResendApiKeyShape } from "./validation";

/**
 * Centralized contact-delivery environment handling — the one place that
 * reads `process.env` for the email provider and the fixed recipient.
 *
 * Like `src/commerce/env.ts`, this module deliberately does NOT
 * `import "server-only"`: the `server-only` package throws unconditionally
 * outside Next's webpack pipeline, and the `pnpm contact:diagnose` CLI
 * script imports these readers directly. The credential-bearing client
 * (`./send.ts`) carries that guard instead, so a stray Client Component
 * import still fails the build.
 *
 * None of these variables carries a `NEXT_PUBLIC_` prefix, and this module
 * is never imported by a `"use client"` file — the browser learns nothing
 * about the recipient, the sender, or the key.
 *
 * Every reader here is non-throwing and does no network I/O. Public pages
 * must build and render with contact delivery entirely unconfigured; a
 * submission attempt then fails honestly (503) rather than pretending.
 *
 * Never log the values read here.
 */

export interface ContactEmailEnv {
  apiKey: string;
  /** Fixed destination. Never supplied by, or exposed to, the browser. */
  toEmail: string;
  /** Verified sending address. Never supplied by the browser. */
  fromEmail: string;
  /** Optional display name for the From header. */
  fromName: string | null;
}

function readRaw(name: string): string | null {
  const value = process.env[name];
  return value && value.trim().length > 0 ? value.trim() : null;
}

/**
 * The full delivery configuration, or `null` if any required piece is
 * missing or malformed. Does not throw and does not distinguish *which*
 * piece is wrong — `describeContactEnv` does that, for diagnostics only.
 */
export function readContactEmailEnv(): ContactEmailEnv | null {
  const apiKey = readRaw("RESEND_API_KEY");
  const toEmail = readRaw("CONTACT_TO_EMAIL");
  const fromEmail = readRaw("CONTACT_FROM_EMAIL");
  const fromName = readRaw("CONTACT_FROM_NAME");

  if (!isValidResendApiKeyShape(apiKey)) return null;
  if (!isValidEmailAddress(toEmail)) return null;
  if (!isValidEmailAddress(fromEmail)) return null;

  return {
    apiKey,
    toEmail,
    fromEmail,
    fromName: fromName && isSafeDisplayName(fromName) ? fromName : null,
  };
}

/** Whether a contact submission could be delivered right now. Non-throwing, no I/O. */
export function isContactDeliveryConfigured(): boolean {
  return readContactEmailEnv() !== null;
}

/**
 * A per-variable presence/shape report for the diagnostic script. Reports
 * booleans only — never a value, never a fragment of the API key, never a
 * full address.
 */
export interface ContactEnvReport {
  apiKeyPresent: boolean;
  apiKeyShapeValid: boolean;
  toEmailPresent: boolean;
  toEmailShapeValid: boolean;
  fromEmailPresent: boolean;
  fromEmailShapeValid: boolean;
  fromNamePresent: boolean;
  fromNameShapeValid: boolean;
}

export function describeContactEnv(): ContactEnvReport {
  const apiKey = readRaw("RESEND_API_KEY");
  const toEmail = readRaw("CONTACT_TO_EMAIL");
  const fromEmail = readRaw("CONTACT_FROM_EMAIL");
  const fromName = readRaw("CONTACT_FROM_NAME");

  return {
    apiKeyPresent: apiKey !== null,
    apiKeyShapeValid: isValidResendApiKeyShape(apiKey),
    toEmailPresent: toEmail !== null,
    toEmailShapeValid: isValidEmailAddress(toEmail),
    fromEmailPresent: fromEmail !== null,
    fromEmailShapeValid: isValidEmailAddress(fromEmail),
    fromNamePresent: fromName !== null,
    fromNameShapeValid: fromName === null || isSafeDisplayName(fromName),
  };
}
