import { getCommerceConfigStatus } from "./env";
import type { CommerceReadiness, TrustedCommerceFormat } from "./types";
import {
  isValidContentType,
  isValidCurrency,
  isValidDownloadFilename,
  isValidObjectKey,
  isValidStripePriceId,
  isValidUnitAmount,
} from "./validation";

/**
 * Resolves a trusted, server-only album-format record into the public
 * `CommerceReadiness` the UI is allowed to see.
 *
 * This never performs a network call (no Stripe/R2 request) and never
 * throws — an incomplete or unconfigured setup simply resolves to a
 * non-`testReady` state with a safe reason. The browser never supplies any
 * of the fields checked here; they come from the trusted Sanity read on the
 * server.
 */
export function resolveCommerceReadiness(format: TrustedCommerceFormat): CommerceReadiness {
  if (format.kind !== "digital") {
    return { state: "physical", reason: "notDigital" };
  }

  if (!format.commerceEnabled) {
    return { state: "unavailable", reason: "commerceDisabled" };
  }

  if (getCommerceConfigStatus() !== "foundationConfigured") {
    return { state: "configuring", reason: "commerceNotConfigured" };
  }

  const price = format.price;
  if (!price || !isValidStripePriceId(price.priceId)) {
    return { state: "configuring", reason: "missingStripePrice" };
  }
  if (!isValidUnitAmount(price.unitAmount)) {
    return { state: "configuring", reason: "invalidUnitAmount" };
  }
  if (!isValidCurrency(price.currency)) {
    return { state: "configuring", reason: "missingCurrency" };
  }

  const fulfillment = format.fulfillment;
  if (!fulfillment || !fulfillment.downloadEnabled) {
    return { state: "configuring", reason: "downloadDisabled" };
  }
  if (!isValidObjectKey(fulfillment.objectKey)) {
    return { state: "configuring", reason: "invalidObjectKeyShape" };
  }
  if (!isValidDownloadFilename(fulfillment.downloadFilename)) {
    return { state: "configuring", reason: "invalidDownloadFilename" };
  }
  if (!isValidContentType(fulfillment.contentType)) {
    return { state: "configuring", reason: "invalidContentType" };
  }

  if (format.verificationStatus !== "verified") {
    return { state: "configuring", reason: "unverified" };
  }

  return { state: "testReady", reason: "none" };
}
