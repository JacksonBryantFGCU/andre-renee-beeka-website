import type { Album, AlbumCredits, AlbumFormat, MediaAsset, Track } from "./types";
import { streamingLinks } from "./site";

const PRICE_PENDING = "Pricing, formats, inventory, and shipping rules are placeholders.";

const CREDITS_PENDING: AlbumCredits = {
  writtenBy: "Andre Beeka & Renee Beeka",
  producedBy: "Andre Beeka",
  engineeredBy: "Placeholder name",
  band: "Placeholder credits — bass, drums, cello, horns",
  verification: "unverified",
  verificationNote: "Full credits must be supplied by the artists.",
};

/** Purchase is deliberately non-functional in this build. No checkout exists. */
const PURCHASE_PLACEHOLDER = {
  kind: "placeholder" as const,
  note: "Prototype only — purchasing is not enabled and no payment is taken.",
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

const longRoomTracks: Track[] = [
  { number: "01", title: "The Long Room", duration: "4:12", hasPreview: true, previewSeconds: 92 },
  { number: "02", title: "Ash & Almond", duration: "3:48", hasPreview: true, previewSeconds: 88 },
  { number: "03", title: "Carry the Light Downstairs", duration: "5:02", hasPreview: false },
  { number: "04", title: "Nine Winters", duration: "3:31", hasPreview: true, previewSeconds: 90 },
  { number: "05", title: "A Borrowed Hall", duration: "4:44", hasPreview: false },
  { number: "06", title: "Radiator Song", duration: "2:58", hasPreview: false },
  { number: "07", title: "What the House Knows", duration: "4:20", hasPreview: false },
  { number: "08", title: "Salt Air", duration: "3:39", hasPreview: false },
  { number: "09", title: "Second Shift", duration: "4:06", hasPreview: false },
  { number: "10", title: "Evening Practice", duration: "3:12", hasPreview: false },
  { number: "11", title: "Stay Until the Lights Go Down", duration: "5:28", hasPreview: false },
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
    formatSummary: "CD · Digital",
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
