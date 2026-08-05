import type { Album, AlbumCredits, AlbumFormat, MediaAsset, Track } from "./types";
import { streamingLinks } from "./site";
import { getDonationCommitment } from "./donations";

const PRICE_PENDING = "Pricing, formats, inventory, and shipping rules are placeholders.";

const CREDITS_PENDING: AlbumCredits = {
  writtenBy: "Andre Beeka & Renee Beeka",
  producedBy: "Andre Beeka",
  engineeredBy: "Placeholder name",
  band: "Placeholder credits — bass, drums, cello, horns",
  verification: "unverified",
  verificationNote: "Full credits must be supplied by the artists.",
};

/**
 * Purchase is deliberately non-functional in this build. No checkout exists and
 * no payment provider is connected. When Stripe Payment Links (or retailer URLs)
 * are supplied, set `kind: "external"` and add `href` — the UI enables itself.
 */
const PURCHASE_PLACEHOLDER = {
  kind: "placeholder" as const,
  note: "Online purchasing will be available at launch.",
};

function format(
  id: AlbumFormat["id"],
  label: string,
  price: number,
): AlbumFormat {
  return {
    id,
    label,
    price,
    // Placeholder data has no Stripe/R2 configuration behind it — digital
    // formats are always "unavailable" here, never "testReady". Only
    // Sanity-sourced formats (src/content/normalize/album.ts) can resolve
    // to "configuring" or "testReady".
    commerceReadiness: id === "digital" ? "unavailable" : "physical",
    verification: "unverified",
    verificationNote: PRICE_PENDING,
  };
}

function cover(title: string): MediaAsset {
  return {
    kind: "placeholder",
    label: `${title} album cover`,
    treatment: "neutral",
    ratio: "4/5",
    caption: "Artwork placeholder · 8 × 10 (4:5)",
  };
}

/**
 * No preview audio has been supplied yet, so every `previewUrl` is null. Drop a
 * file into `public/audio/previews/` and set the path here to enable playback —
 * no component changes are required.
 */
const longRoomTracks: Track[] = [
  { id: "t01", number: "01", title: "The Long Room", duration: "4:12", hasPreview: true, previewUrl: null },
  { id: "t02", number: "02", title: "Ash & Almond", duration: "3:48", hasPreview: true, previewUrl: null },
  { id: "t03", number: "03", title: "Carry the Light Downstairs", duration: "5:02", hasPreview: false, previewUrl: null },
  { id: "t04", number: "04", title: "Nine Winters", duration: "3:31", hasPreview: true, previewUrl: null },
  { id: "t05", number: "05", title: "A Borrowed Hall", duration: "4:44", hasPreview: false, previewUrl: null },
  { id: "t06", number: "06", title: "Radiator Song", duration: "2:58", hasPreview: false, previewUrl: null },
  { id: "t07", number: "07", title: "What the House Knows", duration: "4:20", hasPreview: false, previewUrl: null },
  { id: "t08", number: "08", title: "Salt Air", duration: "3:39", hasPreview: false, previewUrl: null },
  { id: "t09", number: "09", title: "Second Shift", duration: "4:06", hasPreview: false, previewUrl: null },
  { id: "t10", number: "10", title: "Evening Practice", duration: "3:12", hasPreview: false, previewUrl: null },
  { id: "t11", number: "11", title: "Stay Until the Lights Go Down", duration: "5:28", hasPreview: false, previewUrl: null },
];

export const albums: Album[] = [
  {
    id: "long-room",
    slug: "the-long-room",
    title: "The Long Room",
    year: 2025,
    releaseDate: "March 2025",
    description:
      "Eleven songs cut live over nine days in a rented hall — full band, two ribbon microphones, almost no overdubs.",
    linerNotes: [
      "The hall belonged to a community centre letting rooms by the day. Untuned upright, a ceiling high enough that a voice took two seconds to come back, and a rhythm section that had played these songs on stage for a year before anyone pressed record.",
      "Two ribbon microphones, one condenser on the piano, minimal overdubs, mixed to half-inch tape.",
    ],
    availability: "available",
    formats: [format("vinyl", "Vinyl", 38), format("cd", "CD", 22), format("digital", "Digital", 12)],
    formatSummary: "Vinyl · CD · Digital",
    tracks: longRoomTracks,
    credits: CREDITS_PENDING,
    cover: cover("The Long Room"),
    donationCommitmentId: "harborlight",
    donationCommitment: getDonationCommitment("harborlight"),
    purchase: PURCHASE_PLACEHOLDER,
    streaming: streamingLinks,
    verification: "unverified",
    verificationNote: PRICE_PENDING,
  },
  {
    id: "paper-lanterns",
    slug: "paper-lanterns",
    title: "Paper Lanterns",
    year: 2023,
    releaseDate: "September 2023",
    description: "A late-night soul record made in a single week between runs of shows.",
    linerNotes: [],
    availability: "available",
    formats: [format("digital", "Digital", 10)],
    formatSummary: "Digital",
    tracks: [],
    credits: CREDITS_PENDING,
    cover: cover("Paper Lanterns"),
    purchase: PURCHASE_PLACEHOLDER,
    streaming: streamingLinks,
    verification: "unverified",
    verificationNote: PRICE_PENDING,
  },
  {
    id: "winter-kitchen",
    slug: "winter-kitchen",
    title: "Winter Kitchen",
    year: 2022,
    releaseDate: "November 2022",
    description: "Close-recorded blues and gospel-leaning songs, organ and brushes throughout.",
    linerNotes: [],
    availability: "soldOut",
    formats: [format("digital", "Digital", 12)],
    formatSummary: "Digital",
    tracks: [],
    credits: CREDITS_PENDING,
    cover: cover("Winter Kitchen"),
    purchase: PURCHASE_PLACEHOLDER,
    streaming: streamingLinks,
    verification: "unverified",
    verificationNote: PRICE_PENDING,
  },
  {
    id: "field-notes",
    slug: "field-notes-volume-one",
    title: "Field Notes, Volume One",
    year: 2021,
    releaseDate: "May 2021",
    description: "Fourteen rehearsal-room takes, released exactly as they were captured.",
    linerNotes: [],
    availability: "available",
    formats: [format("digital", "Digital", 10)],
    formatSummary: "Digital",
    tracks: [],
    credits: CREDITS_PENDING,
    cover: cover("Field Notes, Volume One"),
    purchase: PURCHASE_PLACEHOLDER,
    streaming: streamingLinks,
    verification: "unverified",
    verificationNote: PRICE_PENDING,
  },
  {
    id: "two-rivers",
    slug: "two-rivers",
    title: "Two Rivers",
    year: 2019,
    releaseDate: "August 2019",
    description: "The first album with the full band and horn section, cut to tape in three days.",
    linerNotes: [],
    availability: "available",
    formats: [format("vinyl", "Vinyl", 20)],
    formatSummary: "Vinyl",
    tracks: [],
    credits: CREDITS_PENDING,
    cover: cover("Two Rivers"),
    donationCommitmentId: "ivy-street",
    donationCommitment: getDonationCommitment("ivy-street"),
    purchase: PURCHASE_PLACEHOLDER,
    streaming: streamingLinks,
    verification: "unverified",
    verificationNote: PRICE_PENDING,
  },
  {
    id: "salt-cedar",
    slug: "salt-and-cedar",
    title: "Salt & Cedar",
    year: 2026,
    releaseDate: "Autumn 2026",
    description: "The next record, tracked this spring. Details to follow.",
    linerNotes: [],
    availability: "comingSoon",
    formats: [],
    formatSummary: "Vinyl · Digital",
    tracks: [],
    credits: CREDITS_PENDING,
    cover: cover("Salt & Cedar"),
    purchase: PURCHASE_PLACEHOLDER,
    streaming: streamingLinks,
    verification: "unverified",
    verificationNote: PRICE_PENDING,
  },
];

export const featuredAlbum = albums[0];

export function getAlbumBySlug(slug: string) {
  return albums.find((album) => album.slug === slug);
}

/** The three tracks offered as previews on the home page. */
export const previewTracks = longRoomTracks.filter((track) => track.hasPreview);

/** Price line shown on a catalogue card. */
export function priceLabel(album: Album): string {
  if (album.availability === "comingSoon") return "Price TBA";
  const prices = album.formats.map((f) => f.price);
  if (prices.length === 0) return "Price TBA";
  const lowest = Math.min(...prices);
  if (album.availability === "soldOut") return `Digital only — $${lowest}`;
  return `From $${lowest}`;
}

/** Catalogue page introduction. Shipping terms are not confirmed policy. */
export const catalogIntro = {
  eyebrow: "Catalog",
  title: "Music",
  body: "Six releases, sold directly by the artists. Physical editions ship worldwide; digital editions arrive immediately.",
  verification: "unverified" as const,
  verificationNote:
    "Shipping, delivery, and availability terms are placeholder copy and are not confirmed business policy.",
};

/** Note printed under the artwork on an album page. */
export const albumCoverNote =
  "Cover at the supplied 8 × 10 (4:5) ratio · separate square crop used for streaming and social";

export const albumSlugs = albums.map((album) => album.slug);

/** Up to four other releases, in catalogue order. */
export function relatedAlbums(slug: string) {
  return albums.filter((album) => album.slug !== slug).slice(0, 4);
}

/** Total runtime in whole minutes, derived from the track durations. */
export function totalRuntimeMinutes(album: Album): number {
  const seconds = album.tracks.reduce((sum, track) => {
    const [minutes, secs] = track.duration.split(":").map(Number);
    if (Number.isNaN(minutes) || Number.isNaN(secs)) return sum;
    return sum + minutes * 60 + secs;
  }, 0);
  return Math.round(seconds / 60);
}

/** Quantity only applies to physical goods. */
export function isPhysicalFormat(id: AlbumFormat["id"]) {
  return id !== "digital";
}

/** Short label for the availability state, used where a badge is not enough. */
export function availabilityLabel(album: Album): string {
  if (album.availability === "soldOut") return "Sold out";
  if (album.availability === "comingSoon") return "Coming soon";
  return "Available";
}
