import { z } from "zod";

import { isValidCheckoutSessionId } from "./session-verifier";

/**
 * Strict shape for the browser-supplied `POST /api/download/track` body.
 *
 * The browser is trusted for exactly two values, both of which it already
 * legitimately has: the Checkout Session ID from the `/purchase/success` URL,
 * and the stable ID of one purchased track it can see on that page.
 *
 *     { "sessionId": "cs_test_…", "trackId": "t01" }
 *
 * Neither is trusted as *authorization* — the Session is re-verified against
 * Stripe and the track must appear in that Session's finalized line items
 * (see `./track-download-authorization.ts`). Everything that determines the
 * response — the object key, filename, content type, and expiration — is
 * resolved server-side and can never be influenced from here.
 *
 * One request authorizes exactly one track. An array of track IDs is
 * deliberately not accepted: bulk authorization would invite a client to
 * trigger several presigns at once, and the UI has no need for it.
 */
const SAFE_TRACK_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;

export const trackDownloadRequestSchema = z
  .object({
    sessionId: z
      .string()
      .min(1)
      .max(200)
      .refine(isValidCheckoutSessionId, { message: "invalid session id shape" }),
    trackId: z.string().min(1).max(64).regex(SAFE_TRACK_ID_PATTERN),
  })
  .strict();

export type TrackDownloadRequestBody = z.infer<typeof trackDownloadRequestSchema>;

export type TrackDownloadRequestValidationResult =
  | { ok: true; data: TrackDownloadRequestBody }
  | { ok: false; reason: "invalidShape" };

/** Parses and strictly validates an already-decoded JSON value. Never throws. */
export function validateTrackDownloadRequestBody(
  value: unknown,
): TrackDownloadRequestValidationResult {
  const result = trackDownloadRequestSchema.safeParse(value);
  if (!result.success) {
    return { ok: false, reason: "invalidShape" };
  }
  return { ok: true, data: result.data };
}
