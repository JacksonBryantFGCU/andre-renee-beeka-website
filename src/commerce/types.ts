/**
 * Domain types for the digital-commerce foundation (Phase 7A).
 *
 * These are the shapes shared between the Sanity data layer, the readiness
 * resolver, and diagnostics. Raw Stripe SDK types, R2/S3 SDK types, and raw
 * Sanity query-result types must never appear here or leak past this module
 * into UI components — see `PublicCommerceState` vs `PrivateFulfillmentConfig`.
 */

/** Whether a format is a shippable physical good or a digital download. */
export type CommerceFormatKind = "physical" | "digital";

/**
 * Public, UI-safe summary of a digital format's purchase readiness.
 *
 * This is the ONLY commerce information that may enter a normalized `Album`/
 * `AlbumFormat` object passed to a Client Component. It carries no
 * identifiers, amounts, or file information — just enough for the UI to pick
 * a safe copy/disabled state.
 */
export type CommerceReadinessState =
  /** Not a digital format — commerce readiness does not apply. */
  | "physical"
  /** Digital, but commerce is not enabled for this format at all. */
  | "unavailable"
  /** Digital and enabled, but the fulfillment/pricing setup is incomplete or unverified. */
  | "configuring"
  /** Digital, fully configured, and verified — safe to build a future test-mode checkout on. */
  | "testReady";

/** Why a format is not `testReady`. Safe to log server-side; never rendered to the public. */
export type ReadinessFailureReason =
  | "notDigital"
  | "commerceDisabled"
  | "missingStripePrice"
  | "invalidStripePriceShape"
  | "missingUnitAmount"
  | "invalidUnitAmount"
  | "missingCurrency"
  | "downloadDisabled"
  | "missingDownloadConfig"
  | "invalidObjectKeyShape"
  | "invalidDownloadFilename"
  | "invalidContentType"
  | "unverified"
  | "commerceNotConfigured"
  | "none";

/** Result of the readiness resolver for a single album format. */
export interface CommerceReadiness {
  state: CommerceReadinessState;
  reason: ReadinessFailureReason;
}

/** Stripe key mode, detected from the secret key's prefix. Never derived from a live network call. */
export type StripeKeyMode = "test" | "live";

/** Overall commerce environment configuration status, computed without any network call. */
export type CommerceConfigStatus =
  | "unconfigured"
  | "stripeOnly"
  | "r2Only"
  | "foundationConfigured";

/**
 * A trusted (server-only) reference to a Stripe Price, as stored in Sanity.
 * Shape-validated only — existence against the live Stripe account is not
 * confirmed by the readiness resolver (that would require a network call).
 */
export interface StripePriceRef {
  priceId: string;
  productId?: string;
  /** Minor currency units, e.g. cents. */
  unitAmount: number;
  /** ISO 4217 currency code, lowercase, e.g. "usd". */
  currency: string;
}

/**
 * Server-only fulfillment configuration for a digital format. Must never be
 * passed into a Client Component's props or otherwise serialized to the
 * browser.
 */
export interface PrivateFulfillmentConfig {
  /** Private R2 object key. Never a public URL. */
  objectKey: string;
  downloadFilename: string;
  contentType: string;
  approxFileSizeBytes?: number;
  downloadEnabled: boolean;
}

/** The two providers this foundation is aware of. No abstraction layer beyond this. */
export type CheckoutProvider = "stripe";

/**
 * A fully trusted, server-only view of one album format's commerce
 * configuration, as read from Sanity. Input to the readiness resolver.
 */
export interface TrustedCommerceFormat {
  formatId: string;
  formatType: string;
  kind: CommerceFormatKind;
  commerceEnabled: boolean;
  price?: StripePriceRef;
  fulfillment?: PrivateFulfillmentConfig;
  verificationStatus: "verified" | "unverified";
}

/* -------------------------------------------------------------------------- */
/* Phase 7B: trusted commerce lookup and R2 delivery                          */
/* -------------------------------------------------------------------------- */

/** A `TrustedCommerceFormat` with its owning album's identity attached. Server-only. */
export interface TrustedCommerceLookup extends TrustedCommerceFormat {
  albumId: string;
  albumSlug: string;
}

/** Why `getTrustedCommerceFormat` could not return a usable, fully-verified fulfillment configuration. */
export type CommerceLookupFailureReason =
  | "sanityUnconfigured"
  | "albumNotFound"
  | "formatNotFound"
  | "notReady";

export type CommerceLookupResult =
  | { ok: true; lookup: TrustedCommerceLookup }
  | { ok: false; reason: CommerceLookupFailureReason; readinessReason?: ReadinessFailureReason };

/** Sanitized, non-network-error-leaking failure categories for an R2 metadata lookup. */
export type R2MetadataFailureCategory =
  | "notConfigured"
  | "invalidKey"
  | "notFound"
  | "forbidden"
  | "networkFailure"
  | "unknown";

export type R2ObjectMetadataResult =
  | {
      ok: true;
      contentLength?: number;
      contentType?: string;
      lastModified?: Date;
      etag?: string;
    }
  | { ok: false; category: R2MetadataFailureCategory };

/** Why a presigned download URL could not be generated. Never describes a secret value. */
export type R2PresignFailureReason =
  | "notConfigured"
  | "invalidObjectKey"
  | "invalidFilename"
  | "invalidContentType"
  | "unexpectedExtensionForContentType";

export type R2PresignResult =
  | { ok: true; url: string; expiresAt: Date; expiresInSeconds: number; contentDisposition: string }
  | { ok: false; reason: R2PresignFailureReason };
