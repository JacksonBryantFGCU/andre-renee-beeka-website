import { z } from "zod";

/**
 * Strict shape for the browser-supplied `POST /api/checkout` body.
 *
 * This is the ONLY input the browser is trusted to provide for a Checkout
 * attempt — an album slug and a format id. Any pricing, fulfillment, or
 * redirect-destination field must be resolved server-side from the trusted
 * commerce lookup, never accepted here. `.strict()` rejects any additional
 * property outright rather than silently ignoring it.
 */
const SAFE_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,118}[a-z0-9])?$/;
const SAFE_FORMAT_ID_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/;

export const checkoutRequestSchema = z
  .object({
    albumSlug: z.string().min(1).max(120).regex(SAFE_SLUG_PATTERN),
    formatId: z.string().min(1).max(32).regex(SAFE_FORMAT_ID_PATTERN),
  })
  .strict();

export type CheckoutRequestBody = z.infer<typeof checkoutRequestSchema>;

export type CheckoutRequestValidationResult =
  | { ok: true; data: CheckoutRequestBody }
  | { ok: false; reason: "invalidJson" | "invalidShape" };

/** Parses and strictly validates an already-decoded JSON value. Never throws. */
export function validateCheckoutRequestBody(value: unknown): CheckoutRequestValidationResult {
  const result = checkoutRequestSchema.safeParse(value);
  if (!result.success) {
    return { ok: false, reason: "invalidShape" };
  }
  return { ok: true, data: result.data };
}
