import { describe, expect, it } from "vitest";
import type { TrackCommerceAudit } from "@/commerce/track-lookup-core";
import { evaluateTrackCommerceReadiness } from "../track-commerce-readiness";
import type { Finding, PreflightMode } from "../findings";

function audit(overrides: Partial<TrackCommerceAudit> = {}): TrackCommerceAudit {
  return {
    albumSlug: "the-long-room",
    trackId: "first-track",
    trackNumber: 1,
    individualSaleEnabled: true,
    readiness: "testReady",
    readinessReason: "none",
    hasValidTrackId: true,
    hasDuplicateTrackId: false,
    looksLikeTestAsset: false,
    reusesPublicPreview: false,
    audioTypeSupported: true,
    amountConfigured: true,
    currency: "usd",
    downloadEnabledWithoutObject: false,
    verified: true,
    hasPrivateAudioObject: true,
    downloadEnabled: true,
    objectKeyInTrackPrefix: true,
    fileSizeRecorded: true,
    fulfillmentConfigComplete: true,
    ...overrides,
  };
}

const codes = (findings: readonly Finding[]) => findings.map((f) => f.code);
const severityOf = (findings: readonly Finding[], code: string) =>
  findings.find((f) => f.code === code)?.severity;

function run(audits: TrackCommerceAudit[], mode: PreflightMode) {
  return evaluateTrackCommerceReadiness(audits, mode);
}

describe("evaluateTrackCommerceReadiness", () => {
  it("reports nothing blocking when no track is sold individually", () => {
    const findings = run([audit({ individualSaleEnabled: false })], "production");

    expect(codes(findings)).toContain("noIndividualTrackSales");
    expect(findings.every((f) => f.severity !== "blocking")).toBe(true);
  });

  it("does not block development for a fully configured track", () => {
    const findings = run([audit()], "development");
    expect(findings.every((f) => f.severity !== "blocking")).toBe(true);
  });

  it("blocks production for a track wired to Stripe test mode", () => {
    const findings = run([audit()], "production");
    expect(severityOf(findings, "trackCommerceInTestMode")).toBe("blocking");
  });

  it("warns in development when an offered track is unfinished", () => {
    const findings = run(
      [audit({ readiness: "incomplete", readinessReason: "downloadDisabled" })],
      "development",
    );

    expect(severityOf(findings, "trackCommerceIncomplete")).toBe("warning");
  });

  it("flags an invalid configuration and blocks it in production", () => {
    const invalid = audit({ readiness: "invalid", readinessReason: "invalidObjectKey" });

    expect(severityOf(run([invalid], "development"), "trackCommerceInvalid")).toBe("info");
    expect(severityOf(run([invalid], "production"), "trackCommerceInvalid")).toBe("blocking");
  });

  it.each([
    ["test audio still configured", { looksLikeTestAsset: true }, "trackTestAudioConfigured"],
    ["an unsupported audio type", { audioTypeSupported: false }, "trackAudioTypeUnsupported"],
    ["a missing amount", { amountConfigured: false }, "trackPriceIncomplete"],
    ["a missing currency", { currency: null }, "trackPriceIncomplete"],
    ["unverified commerce", { verified: false }, "trackCommerceUnverified"],
    [
      "download enabled with no object",
      { downloadEnabledWithoutObject: true },
      "trackDownloadWithoutObject",
    ],
  ])("blocks production on %s", (_label, overrides, code) => {
    const findings = run([audit(overrides as Partial<TrackCommerceAudit>)], "production");
    expect(severityOf(findings, code)).toBe("blocking");
  });

  it("blocks the public preview being sold as the paid file in EVERY mode", () => {
    const reusing = audit({ reusesPublicPreview: true });

    expect(severityOf(run([reusing], "development"), "trackPaidFileIsPublicPreview")).toBe("blocking");
    expect(severityOf(run([reusing], "production"), "trackPaidFileIsPublicPreview")).toBe("blocking");
  });

  it("blocks a duplicate track id in every mode, and warns on a missing one", () => {
    expect(
      severityOf(run([audit({ hasDuplicateTrackId: true })], "development"), "duplicateTrackId"),
    ).toBe("blocking");
    expect(
      severityOf(
        run([audit({ hasValidTrackId: false, individualSaleEnabled: false })], "development"),
        "trackMissingStableId",
      ),
    ).toBe("warning");
  });

  it("flags an album whose sellable tracks disagree on currency", () => {
    const findings = run(
      [audit({ trackId: "a" }), audit({ trackId: "b", currency: "eur" })],
      "production",
    );

    expect(severityOf(findings, "trackMixedCurrency")).toBe("blocking");
  });

  /* --- Fulfillment readiness (Phase 11C) --------------------------------- */

  it("blocks production when a sellable track cannot actually be delivered", () => {
    const undeliverable = audit({ fulfillmentConfigComplete: false });

    expect(severityOf(run([undeliverable], "production"), "trackFulfillmentIncomplete")).toBe(
      "blocking",
    );
    expect(severityOf(run([undeliverable], "development"), "trackFulfillmentIncomplete")).toBe(
      "warning",
    );
  });

  it("flags an object stored outside the album's tracks folder", () => {
    const misplaced = audit({ objectKeyInTrackPrefix: false, fulfillmentConfigComplete: false });

    expect(severityOf(run([misplaced], "production"), "trackObjectOutsideTrackPrefix")).toBe(
      "blocking",
    );
  });

  it("warns when no byte size is recorded for a deliverable track", () => {
    expect(
      severityOf(run([audit({ fileSizeRecorded: false })], "development"), "trackFileSizeNotRecorded"),
    ).toBe("warning");
  });

  it("stays quiet about fulfillment for a track that is not offered for sale", () => {
    const findings = run(
      [audit({ individualSaleEnabled: false, fulfillmentConfigComplete: false })],
      "production",
    );

    expect(codes(findings)).not.toContain("trackFulfillmentIncomplete");
    expect(codes(findings)).toContain("noIndividualTrackSales");
  });

  it("reports a fully deliverable track with no fulfillment complaint", () => {
    const findings = run([audit()], "development");

    expect(codes(findings)).not.toContain("trackFulfillmentIncomplete");
    expect(codes(findings)).not.toContain("trackObjectOutsideTrackPrefix");
    expect(codes(findings)).not.toContain("trackFileSizeNotRecorded");
  });

  it("never prints a private value", () => {
    const findings = run(
      [audit({ looksLikeTestAsset: true, readiness: "invalid", readinessReason: "invalidObjectKey" })],
      "production",
    );
    const text = JSON.stringify(findings);

    expect(text).not.toContain("price_");
    expect(text).not.toContain("prod_");
    expect(text).not.toContain("albums/");
    expect(text).not.toContain(".flac");
    expect(text).not.toContain("@");
  });
});
