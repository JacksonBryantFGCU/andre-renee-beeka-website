/**
 * Content types for the Andre & Renee Beeka site.
 *
 * These shapes are the contract between the UI and its data source. Today they
 * are satisfied by the typed placeholder content in this folder; later they will
 * be satisfied by Sanity documents. Components must depend on these types only,
 * never on the placeholder modules directly, so the swap requires no UI changes.
 */
import type { CommerceReadinessState } from "@/commerce/types";
import type { PublicTrackCommerce } from "@/commerce/track-types";

/* -------------------------------------------------------------------------- */
/* Verification                                                                */
/* -------------------------------------------------------------------------- */

/**
 * Publication status of a factual claim.
 *
 * `unverified` content originates from the design prototype and has NOT been
 * confirmed by the artists. It must keep its visible "to be confirmed" treatment
 * and must never be presented to the public as fact.
 */
export type VerificationStatus = "verified" | "unverified";

export interface Verifiable {
  verification: VerificationStatus;
  /** Why this is unverified and who needs to confirm it. */
  verificationNote?: string;
}

/* -------------------------------------------------------------------------- */
/* Media                                                                       */
/* -------------------------------------------------------------------------- */

/** Photographic treatments defined by the approved design. */
export type MediaTreatment =
  | "neutral"
  /** High-contrast black and white. */
  | "bw"
  /** Blue duotone. */
  | "blue"
  /** Cool stage-light treatment (named `.amber` in the export; the value is teal-blue). */
  | "stage"
  /** Archival: adds the scanline overlay. */
  | "archive";

export type MediaRatio = "4/5" | "3/2" | "4/3" | "16/9" | "1/1";

/**
 * A media slot. `placeholder` renders the CSS frame system; `image` renders a
 * real asset through next/image. Swapping one for the other is a data change.
 */
export type MediaAsset =
  | {
      kind: "placeholder";
      /** Describes the photograph that belongs here. Also used as the alt text. */
      label: string;
      treatment: MediaTreatment;
      ratio: MediaRatio;
      caption?: string;
      credit?: string;
    }
  | {
      kind: "image";
      src: string;
      alt: string;
      ratio: MediaRatio;
      caption?: string;
      credit?: string;
    };

/* -------------------------------------------------------------------------- */
/* Site                                                                        */
/* -------------------------------------------------------------------------- */

export interface NavItem {
  label: string;
  href: string;
}

/**
 * A destination that may not exist yet. `href: null` means the target has not
 * been supplied — the UI renders an inert label rather than a dead `#` link.
 */
export interface PlaceholderNavItem {
  label: string;
  href: string | null;
}

export type SocialLink = PlaceholderNavItem;

export type StreamingLink = PlaceholderNavItem;

export interface SiteSettings {
  name: string;
  tagline: string;
  description: string;
  /** Site-wide legal line shown in the footer. */
  legalNotice: string;
  copyright: string;
}

/* -------------------------------------------------------------------------- */
/* Artists                                                                     */
/* -------------------------------------------------------------------------- */

export interface Artist extends Verifiable {
  id: string;
  name: string;
  /** Short credit line, e.g. "keys, production". */
  role: string;
  biography: string[];
  portrait: MediaAsset;
}

export interface Quote extends Verifiable {
  id: string;
  text: string;
  attribution: string;
}

/* -------------------------------------------------------------------------- */
/* Music                                                                       */
/* -------------------------------------------------------------------------- */

export type AlbumAvailability = "available" | "soldOut" | "comingSoon";

export interface AlbumFormat extends Verifiable {
  id: "vinyl" | "cd" | "digital";
  label: string;
  /** Price in USD. Unverified until the artists confirm pricing. */
  price: number;
  /**
   * Public-safe summary of digital-purchase readiness for this format,
   * computed server-side by `src/commerce/readiness.ts`. Always `"physical"`
   * for non-digital formats. Carries no Stripe/R2 identifiers, amounts, or
   * file information — those stay server-only, see `src/commerce/types.ts`.
   */
  commerceReadiness: CommerceReadinessState;
}

/**
 * Where a track's playable preview comes from. Kept in sync with
 * `PreviewSourceType` in `src/content/normalize/preview.ts`.
 */
export type TrackPreviewSource = "sanityFile" | "external" | "none";

export interface Track {
  id: string;
  number: string;
  title: string;
  /** Display duration of the full track, e.g. "4:12". */
  duration: string;
  /**
   * Editorial intent: this track is meant to carry a short promotional
   * preview. Intent alone is never playable — see `previewUrl`.
   */
  hasPreview: boolean;
  /**
   * The public URL of the preview clip, normally a Sanity asset-CDN URL.
   *
   * `null` means there is nothing to play: either no preview is planned, or one
   * is planned but no usable source has been supplied. The player disables the
   * control rather than pretending to play it. This is never a paid-download
   * URL — the full album is delivered only through the private R2 flow.
   */
  previewUrl: string | null;
  /** Which kind of source `previewUrl` came from. `"none"` when unplayable. */
  previewSource?: TrackPreviewSource;
  /** Optional editor note about the excerpt, e.g. "Opening verse". */
  previewLabel?: string;
  /**
   * Editorial estimate of the clip length in seconds. Display copy only —
   * seeking always uses the real duration the browser reports.
   */
  previewApproxSeconds?: number;
  /** Whether the artists have confirmed the clip is cleared for publication. */
  previewVerification?: VerificationStatus;
  /**
   * Public-safe summary of this track's individual-purchase readiness,
   * computed server-side by `src/commerce/track-readiness.ts`.
   *
   * Independent of everything above it: a track can be playable and
   * unsellable, or sellable and unplayable. The preview clip is a public
   * marketing excerpt; the paid track is a private full-quality file that
   * never appears in this contract. Carries no Stripe/R2 identifiers, no
   * filename, and no file information — see `src/commerce/track-types.ts`.
   *
   * Absent on albums normalized from a catalogue summary, which carries no
   * track payload at all.
   */
  commerce?: PublicTrackCommerce;
}

export interface AlbumCredits extends Verifiable {
  writtenBy: string;
  producedBy: string;
  engineeredBy: string;
  band: string;
}

/** Someone who worked on an album, shown on the back of its cover on the home page. */
export interface Contributor {
  name: string;
  role?: string;
}

export interface Album extends Verifiable {
  id: string;
  slug: string;
  title: string;
  year: number;
  /** Human release date, e.g. "March 2025". */
  releaseDate: string;
  description: string;
  linerNotes: string[];
  availability: AlbumAvailability;
  formats: AlbumFormat[];
  /** Summary formats line, e.g. "Vinyl · CD · Digital". */
  formatSummary: string;
  tracks: Track[];
  /**
   * Id of the track whose preview loads first in the album-level player.
   * Resolved server-side from the album's editorial choice, falling back to the
   * lowest-numbered playable track — never an arbitrary or unstable pick.
   */
  featuredPreviewTrackId?: string;
  credits: AlbumCredits;
  contributors?: Contributor[];
  cover: MediaAsset;
  /** Id of a donation commitment attached to this release, if any. */
  donationCommitmentId?: string;
  /** The full commitment record, when one is attached — avoids a separate by-id lookup against a fixed placeholder list. */
  donationCommitment?: DonationCommitment;
  /**
   * Phase 1: purchase is a marked placeholder. No checkout exists yet.
   * `href` is an external retailer link when one is available.
   */
  purchase: {
    kind: "placeholder" | "external";
    href?: string;
    note: string;
  };
  streaming: StreamingLink[];
}

/* -------------------------------------------------------------------------- */
/* Donations                                                                   */
/* -------------------------------------------------------------------------- */

export interface DonationCommitment extends Verifiable {
  id: string;
  organization: string;
  /** Which release the commitment applies to. */
  releaseTitle: string;
  /** The contribution, e.g. "20% of net proceeds" or "$2.00 per copy". */
  contribution: string;
  /** Active period, e.g. "1 March 2025 – 28 February 2026". */
  period: string;
  /** How the amount is calculated. */
  basis: string;
  /**
   * Legally required clarification. This wording is a placeholder and must be
   * approved before publication.
   */
  taxStatement: string;
}

/* -------------------------------------------------------------------------- */
/* Collaboration history                                                       */
/* -------------------------------------------------------------------------- */

export type CollaborationRelationship =
  | "Performed with"
  | "Recorded with"
  | "Toured with"
  | "Shared the bill with"
  | "Collaborated with";

/**
 * A musician on the Artists page.
 *
 * Every entry names a real public figure and is UNVERIFIED. The artists must
 * confirm the exact relationship, dates, and any restrictions before publication.
 * Nothing here implies endorsement.
 */
export interface Collaboration extends Verifiable {
  id: string;
  name: string;
  /** Period label, e.g. "Placeholder era". */
  era: string;
  relationship: CollaborationRelationship;
  /** One or two sentences about the connection. */
  description?: string;
  /** The biography, one item per paragraph. */
  bio?: string[];
  /** Left out until a photograph has been uploaded. */
  image?: MediaAsset;
  /** The article, one item per paragraph. */
  article?: string[];
  /** Articles on other websites. A link without a title gets the page's own label. */
  articleLinks?: { title?: string; url: string }[];
}

/* -------------------------------------------------------------------------- */
/* Gallery                                                                     */
/* -------------------------------------------------------------------------- */

export interface GalleryVideoSource {
  /** Public URL of the uploaded file. */
  src: string;
}

/** One gallery item: a photograph, or a video when `video` is set. */
export interface GalleryImage {
  id: string;
  /** The photograph. For a video, its cover image, or a placeholder if it has none. */
  media: MediaAsset;
  /** True width ÷ height, when known. Otherwise `media.ratio` applies. */
  aspect?: number;
  video?: GalleryVideoSource;
}

export interface GalleryCollection {
  id: string;
  name: string;
  images: GalleryImage[];
}

/* -------------------------------------------------------------------------- */
/* Press and stories                                                           */
/* -------------------------------------------------------------------------- */

export type PressCategory =
  /** Written by the artists themselves. */
  | "Story"
  | "Interview"
  | "Review"
  | "News"
  | "Press";

export interface PressItem extends Verifiable {
  id: string;
  slug: string;
  category: PressCategory;
  /** Display date, e.g. "Jun 2026". */
  date: string;
  title: string;
  excerpt: string;
  /** Byline or publication. */
  source: string;
  /** True when the source is an outside publication. */
  external: boolean;
  /**
   * Live URL of the article.
   *
   * Omitted while the destination is unknown. The UI then renders an inert
   * card with a "not yet available" label — never a dead `#` link and never a
   * fabricated internal article route.
   */
  href?: string;
  image: MediaAsset;
}
