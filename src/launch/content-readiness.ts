/**
 * Content-readiness evaluation, backing `pnpm content:preflight`.
 *
 * Every function here is pure: it takes content already normalized into the
 * UI contracts in `src/data/types.ts` — the exact shapes a visitor's page
 * renders from — and returns findings. Nothing fetches, nothing prints,
 * nothing mutates. The script in `scripts/content-preflight.ts` supplies the
 * data and does the printing.
 *
 * Evaluating the *normalized* shapes rather than raw Sanity documents is
 * deliberate: it means this diagnostic cannot disagree with what the site
 * actually shows. If the content layer falls back to placeholder content
 * because Sanity is empty, the placeholders are what gets evaluated, and they
 * are correctly reported as not launch-ready.
 *
 * Nothing here ever emits a full email address, a Stripe identifier, an R2
 * object key, a preview URL, or a secret — see `findings.ts` for the masking
 * helper and the scope conventions.
 */
import type {
  Album,
  Artist,
  Collaboration,
  GalleryCollection,
  PressItem,
  SiteSettings,
  SocialLink,
} from "@/data/types";
import { isValidAlbumSlug } from "@/seo/routes";
import { resolveSiteUrl } from "@/seo/site-url";
import {
  blocking,
  info,
  maskEmail,
  productionBlocking,
  productionBlockingWarnInDev,
  warning,
  type Finding,
  type PreflightMode,
} from "./findings";

/**
 * Wording the placeholder content uses to mark itself as provisional. Any of
 * these surviving into a production launch means real copy never arrived.
 */
const PLACEHOLDER_MARKERS = [
  "placeholder",
  "to be confirmed",
  "tbc",
  "tba",
  "lorem ipsum",
  "pending confirmation",
];

export function looksLikePlaceholder(text: string | null | undefined): boolean {
  if (!text) return false;
  const lower = text.toLowerCase();
  return PLACEHOLDER_MARKERS.some((marker) => lower.includes(marker));
}

/** Hostnames that are never a real published destination. */
const PLACEHOLDER_HOSTS = ["example.com", "example.org", "example.net", "localhost", "127.0.0.1"];

export type UrlVerdict = "ok" | "malformed" | "placeholderHost" | "insecure";

/**
 * Shape-level check on an editor-supplied external URL.
 *
 * Deliberately does not probe reachability: a network probe in a launch gate
 * is flaky (rate limits, geo-blocking, bot filtering all produce false
 * failures), and a link that resolves today can rot tomorrow. Live link
 * checking stays a manual QA item — see the README QA matrix.
 */
export function checkExternalUrl(url: string): UrlVerdict {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return "malformed";
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "malformed";
  if (PLACEHOLDER_HOSTS.some((host) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`))) {
    return "placeholderHost";
  }
  if (parsed.protocol !== "https:") return "insecure";
  return "ok";
}

/* -------------------------------------------------------------------------- */
/* Site-level                                                                  */
/* -------------------------------------------------------------------------- */

export interface SiteReadinessInput {
  settings: SiteSettings;
  socialLinks: SocialLink[];
  contactEmail: string | null;
  sanityConfigured: boolean;
  /** How many published documents of each type the query found. */
  publishedCounts: { albums: number; artists: number; galleryImages: number; pressEntries: number };
  siteUrl: string | undefined;
}

export function evaluateSiteReadiness(input: SiteReadinessInput, mode: PreflightMode): Finding[] {
  const findings: Finding[] = [];
  const scope = "site";

  // --- Site URL -----------------------------------------------------------
  const resolution = resolveSiteUrl(input.siteUrl, { production: mode === "production" });
  if (resolution.issue) {
    findings.push(
      productionBlockingWarnInDev(mode, {
        scope,
        code: "siteUrlUnusable",
        message: `NEXT_PUBLIC_SITE_URL is not publishable (${resolution.issue}). Canonical URLs, the sitemap, and robots.txt all stay silent until it is a valid https origin.`,
      }),
    );
  } else {
    findings.push(
      info({
        scope,
        code: "siteUrlOk",
        message: `Canonical origin resolves${resolution.developmentFallback ? " (development fallback)" : ""}.`,
      }),
    );
  }

  // --- CMS connection -----------------------------------------------------
  if (!input.sanityConfigured) {
    findings.push(
      productionBlockingWarnInDev(mode, {
        scope,
        code: "sanityUnconfigured",
        message: "Sanity is not configured — the site is serving placeholder content only.",
      }),
    );
    return findings;
  }

  for (const [type, count] of Object.entries(input.publishedCounts)) {
    if (count === 0) {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "noPublishedDocuments",
          message: `No published ${type} exist in Sanity — this section falls back to placeholder content.`,
        }),
      );
    } else {
      findings.push(info({ scope, code: "publishedDocuments", message: `${count} published ${type}.` }));
    }
  }

  // --- Identity copy ------------------------------------------------------
  if (looksLikePlaceholder(input.settings.copyright)) {
    findings.push(
      productionBlocking(mode, {
        scope,
        code: "placeholderCopyright",
        message: "The footer copyright line still describes the site as a design concept with placeholder content.",
      }),
    );
  }
  if (looksLikePlaceholder(input.settings.description)) {
    findings.push(
      productionBlocking(mode, {
        scope,
        code: "placeholderSiteDescription",
        message: "The site description reads as placeholder copy and is used as the fallback meta description everywhere.",
      }),
    );
  }

  // --- Contact ------------------------------------------------------------
  if (!input.contactEmail) {
    findings.push(
      productionBlocking(mode, {
        scope,
        code: "noPublishedContactEmail",
        message: "No valid contact email is published in site settings — the contact page shows the form only, with no direct address to fall back on.",
      }),
    );
  } else {
    findings.push(
      info({ scope, code: "contactEmail", message: `Published contact address: ${maskEmail(input.contactEmail)}.` }),
    );
  }

  // --- Social links -------------------------------------------------------
  const live = input.socialLinks.filter((link) => link.href);
  if (live.length === 0) {
    findings.push(
      productionBlocking(mode, {
        scope,
        code: "noSocialLinks",
        message: `All ${input.socialLinks.length} social links render as inert labels — no destination has been supplied.`,
      }),
    );
  }
  for (const link of live) {
    const verdict = checkExternalUrl(link.href!);
    if (verdict !== "ok") {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "socialLinkUnusable",
          message: `Social link "${link.label}" is ${verdict === "placeholderHost" ? "pointing at a placeholder host" : verdict}.`,
        }),
      );
    }
  }

  return findings;
}

/* -------------------------------------------------------------------------- */
/* Albums                                                                      */
/* -------------------------------------------------------------------------- */

/** Preview or download filenames that read as development artefacts. */
const TEST_ASSET_PATTERN = /(^|[^a-z])(test|dummy|sample|placeholder|example)([^a-z]|$)/i;

export function evaluateAlbumReadiness(album: Album, mode: PreflightMode): Finding[] {
  const findings: Finding[] = [];
  const scope = `album:${album.slug || "(no slug)"}`;

  // --- Identity -----------------------------------------------------------
  if (!isValidAlbumSlug(album.slug)) {
    // Always blocking: an unusable slug means the detail page cannot resolve
    // and the album cannot appear in the sitemap, in any mode.
    findings.push(
      blocking({
        scope,
        code: "invalidSlug",
        message: "Slug is missing or not a usable URL segment — this album has no reachable detail page.",
      }),
    );
  }

  if (!album.title || album.title === "Untitled album") {
    findings.push(
      productionBlockingWarnInDev(mode, { scope, code: "missingTitle", message: "Album has no title." }),
    );
  }

  if (!album.description.trim()) {
    findings.push(
      productionBlocking(mode, {
        scope,
        code: "missingDescription",
        message: "No description — the page body and the meta description both fall back to site-level copy.",
      }),
    );
  } else if (looksLikePlaceholder(album.description)) {
    findings.push(
      productionBlocking(mode, {
        scope,
        code: "placeholderDescription",
        message: "Description reads as placeholder copy.",
      }),
    );
  }

  if (album.verification !== "verified") {
    findings.push(
      productionBlocking(mode, {
        scope,
        code: "albumUnverified",
        message: "Album is not marked verified — no MusicAlbum structured data is published for it.",
      }),
    );
  }

  // --- Artwork ------------------------------------------------------------
  if (album.cover.kind !== "image") {
    findings.push(
      productionBlocking(mode, {
        scope,
        code: "placeholderArtwork",
        message: "Cover is a placeholder frame, not real artwork — no Open Graph image is published for this album.",
      }),
    );
  } else if (!album.cover.alt.trim()) {
    findings.push(
      productionBlocking(mode, { scope, code: "missingAltText", message: "Cover artwork has no alt text." }),
    );
  }

  // --- Release date -------------------------------------------------------
  if (!album.year || album.year < 1900) {
    findings.push(
      productionBlocking(mode, {
        scope,
        code: "missingReleaseYear",
        message: "No release year — the page shows a fallback date and no datePublished is published.",
      }),
    );
  }

  // --- Tracks and previews ------------------------------------------------
  if (album.tracks.length === 0) {
    findings.push(
      productionBlocking(mode, { scope, code: "noTracks", message: "No track listing has been entered." }),
    );
  }

  const playable = album.tracks.filter((track) => track.previewUrl);
  const enabledWithoutSource = album.tracks.filter((track) => track.hasPreview && !track.previewUrl);

  if (enabledWithoutSource.length > 0) {
    findings.push(
      warning({
        scope,
        code: "previewEnabledWithoutSource",
        message: `${enabledWithoutSource.length} track(s) are marked as having a preview but have no usable source — each renders as unavailable.`,
      }),
    );
  }

  if (album.tracks.length > 0 && playable.length === 0) {
    findings.push(
      productionBlocking(mode, {
        scope,
        code: "noPlayablePreview",
        message: "No track has a playable preview.",
      }),
    );
  }

  for (const track of playable) {
    if (track.previewVerification !== "verified") {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "unverifiedPreviewIsLive",
          message: `Track ${track.number} has a preview that is live to the public but not confirmed as cleared for publication.`,
        }),
      );
    }
    // Host and path only — never the full URL.
    if (track.previewUrl && TEST_ASSET_PATTERN.test(new URL(track.previewUrl, "https://placeholder.invalid").pathname)) {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "testAudioAsset",
          message: `Track ${track.number}'s preview filename reads as a test or sample clip.`,
        }),
      );
    }
  }

  // --- Commerce -----------------------------------------------------------
  // The public contract carries only the readiness enum; no Stripe or R2
  // identifier is visible here, which is exactly why this check is safe to
  // run and print.
  //
  // `testReady` is the highest state `CommerceReadinessState` currently
  // models — the commerce layer has no live-mode concept yet — so a fully
  // configured digital format is, by definition, still test mode and blocks
  // a production launch. That is the intended reading, not an oversight:
  // live activation is a deliberate, separate step.
  for (const format of album.formats) {
    if (format.commerceReadiness === "testReady") {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "commerceInTestMode",
          message: `Format "${format.label}" is wired to Stripe test mode — it cannot take a real payment.`,
        }),
      );
    }
    if (format.verification !== "verified") {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "unverifiedPricing",
          message: `Pricing for "${format.label}" has not been confirmed by the artists.`,
        }),
      );
    }
  }

  // --- Donation commitment ------------------------------------------------
  const commitment = album.donationCommitment;
  if (commitment) {
    if (commitment.verification !== "verified") {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "unverifiedDonationCommitment",
          message: "A donation commitment is displayed on this album but has not been confirmed.",
        }),
      );
    }
    if (looksLikePlaceholder(commitment.organization)) {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "unconfirmedDonationOrganization",
          message: "The donation organization is still a placeholder — no organization name is published in metadata or structured data.",
        }),
      );
    }
    if (looksLikePlaceholder(commitment.taxStatement)) {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "unapprovedTaxStatement",
          message: "The donation tax statement is placeholder wording and needs legal approval.",
        }),
      );
    }
  }

  // --- Credits and streaming ----------------------------------------------
  if (album.credits.verification !== "verified") {
    findings.push(
      productionBlocking(mode, {
        scope,
        code: "unverifiedCredits",
        message: "Album credits are not confirmed — the page shows a pending-confirmation note.",
      }),
    );
  }

  const inertStreaming = album.streaming.filter((link) => !link.href);
  if (inertStreaming.length > 0) {
    findings.push(
      productionBlocking(mode, {
        scope,
        code: "streamingLinkMissing",
        message: `${inertStreaming.length} streaming destination(s) render as inert labels with no URL.`,
      }),
    );
  }
  for (const link of album.streaming) {
    if (!link.href) continue;
    const verdict = checkExternalUrl(link.href);
    if (verdict !== "ok") {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "streamingLinkUnusable",
          message: `Streaming link "${link.label}" is ${verdict === "placeholderHost" ? "pointing at a placeholder host" : verdict}.`,
        }),
      );
    }
  }

  return findings;
}

/* -------------------------------------------------------------------------- */
/* Artists, gallery, press, collaborations                                     */
/* -------------------------------------------------------------------------- */

export function evaluateArtistReadiness(artist: Artist, mode: PreflightMode): Finding[] {
  const findings: Finding[] = [];
  const scope = `artist:${artist.id}`;

  if (artist.verification !== "verified") {
    findings.push(
      productionBlocking(mode, {
        scope,
        code: "artistUnverified",
        message: `Biography and credit for "${artist.name}" are not confirmed.`,
      }),
    );
  }
  if (artist.portrait.kind !== "image") {
    findings.push(
      productionBlocking(mode, {
        scope,
        code: "placeholderPortrait",
        message: `No real portrait for "${artist.name}" — a placeholder frame is shown.`,
      }),
    );
  }
  if (artist.biography.length === 0 || artist.biography.every((paragraph) => !paragraph.trim())) {
    findings.push(
      productionBlocking(mode, {
        scope,
        code: "missingBiography",
        message: `No biography text for "${artist.name}".`,
      }),
    );
  }

  return findings;
}

export function evaluateGalleryReadiness(
  collections: readonly GalleryCollection[],
  mode: PreflightMode,
): Finding[] {
  const findings: Finding[] = [];

  for (const collection of collections) {
    const scope = `gallery:${collection.id}`;
    const placeholders = collection.images.filter(
      // A video needs no cover image, so only its missing file would count.
      (image) => image.media.kind === "placeholder" && !image.video,
    );
    const missingCredit = collection.images.filter((image) => !image.media.credit);

    if (placeholders.length > 0) {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "placeholderGalleryImages",
          message: `${placeholders.length} of ${collection.images.length} frames in "${collection.name}" are placeholders, not photographs.`,
        }),
      );
    }
    for (const image of collection.images) {
      if (image.media.kind === "image" && !image.media.alt.trim()) {
        findings.push(
          productionBlocking(mode, {
            scope,
            code: "missingAltText",
            message: `A photograph in "${collection.name}" has no alt text.`,
          }),
        );
      }
    }
    if (missingCredit.length > 0) {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "missingPhotographerCredit",
          message: `${missingCredit.length} image(s) in "${collection.name}" carry no photographer credit.`,
        }),
      );
    }
  }

  return findings;
}

export function evaluatePressReadiness(entries: readonly PressItem[], mode: PreflightMode): Finding[] {
  const findings: Finding[] = [];

  for (const entry of entries) {
    const scope = `press:${entry.slug || entry.id}`;

    if (entry.verification !== "verified") {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "pressEntryUnverified",
          message: `"${entry.title}" is not confirmed.`,
        }),
      );
    }
    if (entry.external && !entry.href) {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "pressLinkMissing",
          message: `"${entry.title}" is attributed to an outside publication but has no URL — the card renders inert.`,
        }),
      );
    }
    if (entry.href) {
      const verdict = checkExternalUrl(entry.href);
      if (verdict !== "ok") {
        findings.push(
          productionBlocking(mode, {
            scope,
            code: "pressLinkUnusable",
            message: `"${entry.title}" links to a ${verdict === "placeholderHost" ? "placeholder host" : verdict} URL.`,
          }),
        );
      }
    }
    if (entry.image.kind !== "image") {
      findings.push(
        productionBlocking(mode, {
          scope,
          code: "placeholderPressImage",
          message: `"${entry.title}" has a placeholder image rather than a real one.`,
        }),
      );
    }
  }

  return findings;
}

export function evaluateCollaborationReadiness(
  entries: readonly Collaboration[],
  mode: PreflightMode,
): Finding[] {
  const unverified = entries.filter((entry) => entry.verification !== "verified");
  if (unverified.length === 0) return [];

  // Deliberately does not name any individual: these entries name real public
  // figures and the relationships are unconfirmed. A count is all this
  // diagnostic needs, and a count is all it will print.
  return [
    productionBlocking(mode, {
      scope: "across-the-years",
      code: "unverifiedCollaborations",
      message: `${unverified.length} of ${entries.length} collaboration entries name a real person with an unconfirmed relationship. Each keeps its "to be confirmed" treatment until the artists approve it.`,
    }),
  ];
}
