import { z } from "zod";
import { isValidCheckoutSessionId } from "./session-verifier";

/**
 * Strict shape for the browser-supplied `POST /api/download` body.
 *
 * The browser is trusted for exactly one value: the Stripe Checkout Session
 * ID it already has from the `/purchase/success` URL. No object key,
 * filename, format, album, or expiration is ever accepted here — see
 * `src/commerce/download-authorization.ts` for everything resolved
 * server-side from that Session ID.
 */
export const downloadRequestSchema = z
  .object({
    sessionId: z
      .string()
      .min(1)
      .max(200)
      .refine(isValidCheckoutSessionId, { message: "invalid session id shape" }),
  })
  .strict();

export type DownloadRequestBody = z.infer<typeof downloadRequestSchema>;

export type DownloadRequestValidationResult =
  | { ok: true; data: DownloadRequestBody }
  | { ok: false; reason: "invalidShape" };

/** Parses and strictly validates an already-decoded JSON value. Never throws. */
export function validateDownloadRequestBody(value: unknown): DownloadRequestValidationResult {
  const result = downloadRequestSchema.safeParse(value);
  if (!result.success) {
    return { ok: false, reason: "invalidShape" };
  }
  return { ok: true, data: result.data };
}
