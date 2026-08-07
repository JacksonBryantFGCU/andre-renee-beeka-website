/**
 * Individual-track commerce rules for `pnpm content:preflight` and
 * `pnpm launch:preflight`.
 *
 * Pure, like the rest of `content-readiness.ts`: it takes the sanitized
 * `TrackCommerceAudit` records the commerce layer produces and returns
 * findings. It never sees — and so can never print — a Stripe identifier, an
 * R2 object key, a private download filename, or an internal note. Every
 * message names a track by its album slug and stable ID only.
 *
 * The stance on modes:
 *
 * - **Development** — individual-track sales being off, or half configured,
 *   is the expected state and must not block anything. A track that is
 *   switched ON with a broken configuration still warns, because that is a
 *   mistake someone made rather than a step they have not taken.
 * - **Production** — anything that would take real money for a file that is
 *   wrong, missing, or still a test artefact blocks.
 */
import type { TrackCommerceAudit } from "@/commerce/track-lookup-core";
import { blocking, info, productionBlocking, warning, type Finding, type PreflightMode } from "./findings";

export function evaluateTrackCommerceReadiness(
  audits: readonly TrackCommerceAudit[],
  mode: PreflightMode,
): Finding[] {
  const findings: Finding[] = [];

  // --- Identity, which applies to every track whether it is sold or not ----
  // A broken or duplicated ID is a content bug in any mode: it also breaks
  // the featured-preview link, and it makes a future purchase unmappable.
  for (const audit of audits) {
    const scope = `album:${audit.albumSlug}`;

    if (!audit.hasValidTrackId) {
      findings.push(
        warning({
          scope,
          code: "trackMissingStableId",
          message: `Track ${audit.trackNumber || "(unnumbered)"} has no usable stable ID — it can never be sold individually.`,
        }),
      );
    } else if (audit.hasDuplicateTrackId) {
      findings.push(
        blocking({
          scope,
          code: "duplicateTrackId",
          message: `Track ID "${audit.trackId}" is used more than once — individual sales are blocked for every copy until the IDs are unique.`,
        }),
      );
    }
  }

  const offered = audits.filter((audit) => audit.individualSaleEnabled);

  if (offered.length === 0) {
    // Not a problem in any mode: the album sells as a whole, which is the
    // shipped behavior. Reported so an empty section is never mistaken for a
    // check that failed to run.
    findings.push(
      info({
        scope: "track-commerce",
        code: "noIndividualTrackSales",
        message: "No track is offered for individual purchase — albums sell as a whole.",
      }),
    );
    return findings;
  }

  for (const audit of offered) {
    const scope = `album:${audit.albumSlug}`;
    const track = `Track "${audit.trackId}"`;

    // --- Configured but not finished --------------------------------------
    if (audit.readiness === "incomplete") {
      findings.push(
        warning({
          scope,
          code: "trackCommerceIncomplete",
          message: `${track} is offered individually but its setup is unfinished (${audit.readinessReason}) — it stays unselectable.`,
        }),
      );
    }

    // --- Configured and wrong ---------------------------------------------
    if (audit.readiness === "invalid") {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "trackCommerceInvalid",
          message: `${track} is offered individually but its configuration is unsafe or contradictory (${audit.readinessReason}).`,
        }),
      );
    }

    if (audit.downloadEnabledWithoutObject) {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "trackDownloadWithoutObject",
          message: `${track} has download enabled with no private audio object configured.`,
        }),
      );
    }

    if (!audit.audioTypeSupported && audit.readiness !== "unavailable") {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "trackAudioTypeUnsupported",
          message: `${track} has no supported paid audio type — only FLAC and MP3 can be delivered.`,
        }),
      );
    }

    if (!audit.amountConfigured || !audit.currency) {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "trackPriceIncomplete",
          message: `${track} has no confirmed amount and currency — no price can be shown or charged.`,
        }),
      );
    }

    if (!audit.verified) {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "trackCommerceUnverified",
          message: `${track}'s Stripe Price and private audio file have not been confirmed correct by a maintainer.`,
        }),
      );
    }

    // --- Development artefacts that must never take real money ------------
    if (audit.looksLikeTestAsset) {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "trackTestAudioConfigured",
          message: `${track} still points at a file whose name reads as test or dummy audio.`,
        }),
      );
    }

    // Always blocking: selling a customer the free public excerpt is wrong in
    // every mode, and no amount of "it's only development" makes it correct.
    if (audit.reusesPublicPreview) {
      findings.push(
        blocking({
          scope,
          code: "trackPaidFileIsPublicPreview",
          message: `${track}'s paid file appears to be its public preview clip. The paid download must be the private full-quality file.`,
        }),
      );
    }

    // --- Fulfillment readiness (Phase 11C) ---------------------------------
    // A track offered for sale whose paid file cannot actually be delivered
    // is the worst failure mode available: the customer pays and gets
    // nothing. In production that must block; in development it warns,
    // because a half-configured track is a normal step along the way.
    if (audit.hasPrivateAudioObject && !audit.objectKeyInTrackPrefix) {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "trackObjectOutsideTrackPrefix",
          message: `${track}'s private audio object is not stored under this album's tracks/ folder, so download authorization will refuse it.`,
        }),
      );
    }

    if (audit.readiness === "testReady" && !audit.fulfillmentConfigComplete) {
      findings.push(
        mode === "production"
          ? blocking({
              scope,
              code: "trackFulfillmentIncomplete",
              message: `${track} can be bought but its download configuration is incomplete — a customer would pay and receive nothing.`,
            })
          : warning({
              scope,
              code: "trackFulfillmentIncomplete",
              message: `${track} is sellable but its download configuration is incomplete — a purchase would not deliver a file.`,
            }),
      );
    }

    if (audit.fulfillmentConfigComplete && !audit.fileSizeRecorded) {
      findings.push(
        warning({
          scope,
          code: "trackFileSizeNotRecorded",
          message: `${track} has no recorded byte size, so the download check cannot confirm the stored object is the intended file.`,
        }),
      );
    }

    // --- Test mode ---------------------------------------------------------
    // Same reading as the album-format check: `testReady` is the highest
    // state the resolver models, so a fully configured track is by definition
    // still Stripe test mode and cannot take a real payment.
    if (audit.readiness === "testReady") {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "trackCommerceInTestMode",
          message: `${track} is wired to Stripe test mode — it cannot take a real payment.`,
        }),
      );
    }
  }

  // --- Cross-track consistency ---------------------------------------------
  // A future multi-track Checkout Session refuses a mixed-currency selection,
  // so an album that would produce one is worth naming before a customer hits
  // it. Only tracks that are actually sellable can contribute.
  for (const albumSlug of new Set(offered.map((audit) => audit.albumSlug))) {
    const currencies = new Set(
      offered
        .filter((audit) => audit.albumSlug === albumSlug && audit.currency)
        .map((audit) => audit.currency),
    );
    if (currencies.size > 1) {
      findings.push(
        productionBlocking(mode, {
          scope: `album:${albumSlug}`,
          code: "trackMixedCurrency",
          message: "Tracks on this album are priced in more than one currency — a multi-track purchase would be refused.",
        }),
      );
    }
  }

  return findings;
}
