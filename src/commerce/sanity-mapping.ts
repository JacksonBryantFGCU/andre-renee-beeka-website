import type { TrustedCommerceFormat } from "./types";

/**
 * Structural shape of one raw `albumFormat` item from the Sanity `formats[]`
 * GROQ projection (see `src/sanity/lib/queries.ts`). Matches the generated
 * TypeGen field names exactly, but is declared independently so this module
 * has no dependency on `sanity.types.ts` and can be shared by every caller
 * that reads a raw Sanity format record: `src/content/normalize/album.ts`,
 * `src/commerce/lookup-core.ts`, and `scripts/commerce-diagnose.ts`.
 *
 * Pure, no I/O, no secrets — safe to import from anywhere, including CLI
 * scripts and Client Components (though nothing here should ever need to be
 * imported by the latter).
 */
export interface RawSanityCommerceFormat {
  id: string | null;
  formatType: string | null;
  commerceEnabled: boolean | null;
  stripePriceId: string | null;
  stripeProductId: string | null;
  unitAmount: number | null;
  currency: string | null;
  r2ObjectKey: string | null;
  downloadFilename: string | null;
  contentType: string | null;
  approxFileSizeBytes: number | null;
  downloadEnabled: boolean | null;
  commerceVerificationStatus: string | null;
}

/**
 * The single place raw Stripe/R2 identifiers are read off a Sanity format
 * record and mapped into the server-only `TrustedCommerceFormat` shape.
 * Callers are responsible for never returning/serializing the result to a
 * Client Component.
 */
export function mapSanityFormatToTrustedCommerceFormat(f: RawSanityCommerceFormat): TrustedCommerceFormat {
  const isDigital = f.formatType === "digital";
  const hasPrice = Boolean(f.stripePriceId);
  const hasFulfillment = Boolean(f.r2ObjectKey || f.downloadFilename || f.contentType);

  return {
    formatId: f.id ?? "",
    formatType: f.formatType ?? "",
    kind: isDigital ? "digital" : "physical",
    commerceEnabled: Boolean(f.commerceEnabled),
    price: hasPrice
      ? {
          priceId: f.stripePriceId ?? "",
          productId: f.stripeProductId ?? undefined,
          unitAmount: f.unitAmount ?? 0,
          currency: (f.currency ?? "").toLowerCase(),
        }
      : undefined,
    fulfillment: hasFulfillment
      ? {
          objectKey: f.r2ObjectKey ?? "",
          downloadFilename: f.downloadFilename ?? "",
          contentType: f.contentType ?? "",
          approxFileSizeBytes: f.approxFileSizeBytes ?? undefined,
          downloadEnabled: Boolean(f.downloadEnabled),
        }
      : undefined,
    verificationStatus: f.commerceVerificationStatus === "verified" ? "verified" : "unverified",
  };
}
