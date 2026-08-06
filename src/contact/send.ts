import "server-only";

/**
 * Server-guarded entry point for contact-email delivery.
 *
 * Application code (the Route Handler) imports this module, never
 * `./resend-client.ts` directly: the `server-only` guard here makes the
 * build fail if a Client Component ever pulls this in, which is what keeps
 * `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, and `CONTACT_FROM_EMAIL` out of the
 * browser bundle. The unguarded implementation exists solely so the
 * `pnpm contact:diagnose` CLI script can import it outside Next's webpack
 * pipeline.
 */
export { sendContactEmail, type ContactSendFailure, type ContactSendResult } from "./resend-client";
