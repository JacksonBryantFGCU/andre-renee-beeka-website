import { z } from "zod";

import { MAX_TRACK_SELECTION } from "./track-validation";

/**
 * Strict shape for the browser-supplied `POST /api/checkout/tracks` body.
 *
 * This is the ONLY input the browser is trusted to provide for an
 * individual-track Checkout attempt — an album slug and a list of stable
 * track IDs:
 *
 *     { "albumSlug": "the-long-room", "selectedTrackIds": ["t01", "t02"] }
 *
 * Everything else is resolved server-side from published content: the Stripe
 * Price and Product IDs, unit amounts, currency, the total, quantities, the
 * Checkout mode, and the success/cancel URLs. `.strict()` rejects any
 * additional property outright rather than ignoring it, so a request that
 * tries to smuggle `price`, `total`, `currency`, `quantity`, `successUrl`, or
 * an object key is refused with `invalidRequest` rather than silently
 * accepted-and-ignored — a caller attempting that should hear about it.
 *
 * Kept deliberately separate from `./checkout-request.ts` (the full-album
 * contract) rather than widening that schema into a union: the album flow's
 * guarantees are load-bearing and this phase must not weaken them.
 */
const SAFE_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,118}[a-z0-9])?$/;

/** Matches the stable track identity enforced by Sanity and `isValidTrackId`. */
const SAFE_TRACK_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;

export const trackCheckoutRequestSchema = z
  .object({
    albumSlug: z.string().min(1).max(120).regex(SAFE_SLUG_PATTERN),
    selectedTrackIds: z
      .array(z.string().min(1).max(64).regex(SAFE_TRACK_ID_PATTERN))
      .min(1)
      .max(MAX_TRACK_SELECTION),
  })
  .strict();

export type TrackCheckoutRequestBody = z.infer<typeof trackCheckoutRequestSchema>;

export type TrackCheckoutRequestValidationResult =
  | { ok: true; data: TrackCheckoutRequestBody }
  | { ok: false; reason: "invalidShape" | "emptySelection" | "tooManyTracks" | "duplicateSelection" };

/**
 * Parses and strictly validates an already-decoded JSON value. Never throws.
 *
 * Duplicate IDs are rejected here rather than silently de-duplicated: a
 * request asking to buy the same track twice is a client bug or an attempt to
 * confuse quantity handling, and answering it with a quietly different
 * purchase would be worse than refusing it. The empty and over-long cases are
 * separated from the generic shape failure so the route can log which bound
 * was hit without echoing the body back.
 */
export function validateTrackCheckoutRequestBody(
  value: unknown,
): TrackCheckoutRequestValidationResult {
  const result = trackCheckoutRequestSchema.safeParse(value);
  if (!result.success) {
    const tooMany = result.error.issues.some(
      (issue) => issue.path[0] === "selectedTrackIds" && issue.code === "too_big",
    );
    if (tooMany) return { ok: false, reason: "tooManyTracks" };

    const empty = result.error.issues.some(
      (issue) => issue.path[0] === "selectedTrackIds" && issue.code === "too_small",
    );
    if (empty) return { ok: false, reason: "emptySelection" };

    return { ok: false, reason: "invalidShape" };
  }

  const { selectedTrackIds } = result.data;
  if (new Set(selectedTrackIds).size !== selectedTrackIds.length) {
    return { ok: false, reason: "duplicateSelection" };
  }

  return { ok: true, data: result.data };
}
