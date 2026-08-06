import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyCheckoutSessionMock, getTrustedCommerceFormatMock, getObjectMetadataMock } = vi.hoisted(() => ({
  verifyCheckoutSessionMock: vi.fn(),
  getTrustedCommerceFormatMock: vi.fn(),
  getObjectMetadataMock: vi.fn(),
}));

vi.mock("../session-verifier", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../session-verifier")>();
  return { ...actual, verifyCheckoutSession: verifyCheckoutSessionMock };
});
vi.mock("../lookup", () => ({ getTrustedCommerceFormat: getTrustedCommerceFormatMock }));
vi.mock("../r2", () => ({ getObjectMetadata: getObjectMetadataMock }));

import { authorizeDigitalDownload } from "../download-authorization";

const trustedLookupOk = {
  ok: true as const,
  lookup: {
    formatId: "digital",
    formatType: "digital",
    kind: "digital" as const,
    commerceEnabled: true,
    price: { priceId: "price_123", productId: "prod_123", unitAmount: 2200, currency: "usd" },
    fulfillment: {
      objectKey: "albums/the-long-room/the-long-room-test-download.zip",
      downloadFilename: "the-long-room.zip",
      contentType: "application/zip",
      approxFileSizeBytes: 1207,
      downloadEnabled: true,
    },
    verificationStatus: "verified" as const,
    albumId: "album-1",
    albumSlug: "the-long-room",
  },
};

const validPaidOutcome = {
  outcome: "validPaid" as const,
  albumSlug: "the-long-room",
  formatId: "digital",
  amountTotal: 2200,
  currency: "usd",
};

beforeEach(() => {
  verifyCheckoutSessionMock.mockReset();
  getTrustedCommerceFormatMock.mockReset();
  getObjectMetadataMock.mockReset();
});

describe("authorizeDigitalDownload", () => {
  it("rejects a malformed session id without calling Stripe", async () => {
    const result = await authorizeDigitalDownload("not-a-session-id");
    expect(result).toEqual({ ok: false, reason: "invalidSessionId" });
    expect(verifyCheckoutSessionMock).not.toHaveBeenCalled();
  });

  it("rejects an unpaid session", async () => {
    verifyCheckoutSessionMock.mockResolvedValue({
      outcome: "validUnpaid",
      albumSlug: "the-long-room",
      formatId: "digital",
    });
    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "unpaid" });
  });

  it("rejects an expired unpaid session", async () => {
    verifyCheckoutSessionMock.mockResolvedValue({
      outcome: "expired",
      albumSlug: "the-long-room",
      formatId: "digital",
    });
    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "expiredUnpaid" });
  });

  it("reports a missing session", async () => {
    verifyCheckoutSessionMock.mockResolvedValue({ outcome: "notFound" });
    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "sessionNotFound" });
  });

  it("rejects a metadata mismatch", async () => {
    verifyCheckoutSessionMock.mockResolvedValue({ outcome: "metadataMismatch" });
    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "metadataMismatch" });
  });

  it("rejects a price mismatch", async () => {
    verifyCheckoutSessionMock.mockResolvedValue({ outcome: "priceMismatch" });
    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "priceMismatch" });
  });

  it("rejects an amount mismatch", async () => {
    verifyCheckoutSessionMock.mockResolvedValue({ outcome: "amountMismatch" });
    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "amountMismatch" });
  });

  it("rejects a currency mismatch", async () => {
    verifyCheckoutSessionMock.mockResolvedValue({ outcome: "currencyMismatch" });
    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "currencyMismatch" });
  });

  it("rejects a line-item mismatch", async () => {
    verifyCheckoutSessionMock.mockResolvedValue({ outcome: "lineItemMismatch" });
    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "lineItemMismatch" });
  });

  it("rejects a live-mode session", async () => {
    verifyCheckoutSessionMock.mockResolvedValue({ outcome: "liveModeRejected" });
    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "liveModeRejected" });
  });

  it("rejects a physical format re-resolved at fulfillment time", async () => {
    verifyCheckoutSessionMock.mockResolvedValue(validPaidOutcome);
    getTrustedCommerceFormatMock.mockResolvedValue({
      ok: false,
      reason: "notReady",
      readinessReason: "notDigital",
    });
    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "formatUnavailable" });
    expect(getObjectMetadataMock).not.toHaveBeenCalled();
  });

  it("rejects when commerce was disabled after Checkout", async () => {
    verifyCheckoutSessionMock.mockResolvedValue(validPaidOutcome);
    getTrustedCommerceFormatMock.mockResolvedValue({
      ok: false,
      reason: "notReady",
      readinessReason: "commerceDisabled",
    });
    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "commerceDisabled" });
  });

  it("rejects when download was disabled after Checkout", async () => {
    verifyCheckoutSessionMock.mockResolvedValue(validPaidOutcome);
    getTrustedCommerceFormatMock.mockResolvedValue({
      ok: false,
      reason: "notReady",
      readinessReason: "downloadDisabled",
    });
    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "downloadDisabled" });
  });

  it("reports a missing R2 object", async () => {
    verifyCheckoutSessionMock.mockResolvedValue(validPaidOutcome);
    getTrustedCommerceFormatMock.mockResolvedValue(trustedLookupOk);
    getObjectMetadataMock.mockResolvedValue({ ok: false, category: "notFound" });
    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "objectNotFound" });
  });

  it("reports a forbidden R2 object", async () => {
    verifyCheckoutSessionMock.mockResolvedValue(validPaidOutcome);
    getTrustedCommerceFormatMock.mockResolvedValue(trustedLookupOk);
    getObjectMetadataMock.mockResolvedValue({ ok: false, category: "forbidden" });
    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "objectForbidden" });
  });

  it("reports R2 as unavailable on a network failure", async () => {
    verifyCheckoutSessionMock.mockResolvedValue(validPaidOutcome);
    getTrustedCommerceFormatMock.mockResolvedValue(trustedLookupOk);
    getObjectMetadataMock.mockResolvedValue({ ok: false, category: "networkFailure" });
    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "r2Unavailable" });
  });

  it("rejects a content-type mismatch between Sanity config and the actual object", async () => {
    verifyCheckoutSessionMock.mockResolvedValue(validPaidOutcome);
    getTrustedCommerceFormatMock.mockResolvedValue(trustedLookupOk);
    getObjectMetadataMock.mockResolvedValue({ ok: true, contentType: "audio/mpeg", contentLength: 1207 });
    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "objectMetadataMismatch" });
  });

  it("rejects a file-size mismatch between Sanity config and the actual object", async () => {
    verifyCheckoutSessionMock.mockResolvedValue(validPaidOutcome);
    getTrustedCommerceFormatMock.mockResolvedValue(trustedLookupOk);
    getObjectMetadataMock.mockResolvedValue({ ok: true, contentType: "application/zip", contentLength: 999 });
    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "objectMetadataMismatch" });
  });

  it("authorizes a fully verified paid session", async () => {
    verifyCheckoutSessionMock.mockResolvedValue(validPaidOutcome);
    getTrustedCommerceFormatMock.mockResolvedValue(trustedLookupOk);
    getObjectMetadataMock.mockResolvedValue({ ok: true, contentType: "application/zip", contentLength: 1207 });

    const result = await authorizeDigitalDownload("cs_test_abc123");

    expect(result).toEqual({
      ok: true,
      albumSlug: "the-long-room",
      formatId: "digital",
      objectKey: "albums/the-long-room/the-long-room-test-download.zip",
      downloadFilename: "the-long-room.zip",
      contentType: "application/zip",
    });
  });

  it("rejects a zero-byte R2 object", async () => {
    verifyCheckoutSessionMock.mockResolvedValue(validPaidOutcome);
    getTrustedCommerceFormatMock.mockResolvedValue(trustedLookupOk);
    getObjectMetadataMock.mockResolvedValue({ ok: true, contentType: "application/zip", contentLength: 0 });

    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "objectMetadataMismatch" });
  });

  it("rejects an implausibly large R2 object", async () => {
    verifyCheckoutSessionMock.mockResolvedValue(validPaidOutcome);
    getTrustedCommerceFormatMock.mockResolvedValue({
      ok: true,
      lookup: {
        ...trustedLookupOk.lookup,
        fulfillment: { ...trustedLookupOk.lookup.fulfillment, approxFileSizeBytes: undefined },
      },
    });
    getObjectMetadataMock.mockResolvedValue({
      ok: true,
      contentType: "application/zip",
      contentLength: 3 * 1024 * 1024 * 1024, // 3 GiB, over the 2 GiB backstop
    });

    const result = await authorizeDigitalDownload("cs_test_abc123");
    expect(result).toEqual({ ok: false, reason: "objectMetadataMismatch" });
  });

  it("Policy B: authorizes a historical paid session even when its charged amount/currency differ from the current trusted price", async () => {
    // The Sanity price for this format changed after the Session was paid
    // (2200 -> 2500). Fulfillment must not care — see "Historical Price
    // policy" in the README.
    verifyCheckoutSessionMock.mockResolvedValue({
      outcome: "validPaid",
      albumSlug: "the-long-room",
      formatId: "digital",
      amountTotal: 2200,
      currency: "usd",
    });
    getTrustedCommerceFormatMock.mockResolvedValue({
      ok: true,
      lookup: {
        ...trustedLookupOk.lookup,
        price: { priceId: "price_new", productId: "prod_new", unitAmount: 2500, currency: "usd" },
      },
    });
    getObjectMetadataMock.mockResolvedValue({ ok: true, contentType: "application/zip", contentLength: 1207 });

    const result = await authorizeDigitalDownload("cs_test_abc123");

    expect(result).toEqual({
      ok: true,
      albumSlug: "the-long-room",
      formatId: "digital",
      objectKey: "albums/the-long-room/the-long-room-test-download.zip",
      downloadFilename: "the-long-room.zip",
      contentType: "application/zip",
    });
  });
});
