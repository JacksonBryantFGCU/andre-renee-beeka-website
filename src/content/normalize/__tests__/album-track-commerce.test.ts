import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getCommerceConfigStatusMock } = vi.hoisted(() => ({
  getCommerceConfigStatusMock: vi.fn(() => "foundationConfigured"),
}));

vi.mock("@/commerce/env", () => ({ getCommerceConfigStatus: getCommerceConfigStatusMock }));

import { normalizeAlbumDetail } from "../album";

type SanityAlbumDetail = Parameters<typeof normalizeAlbumDetail>[0];
type SanityTrack = NonNullable<SanityAlbumDetail["tracks"]>[number];

function sanityTrack(overrides: Partial<SanityTrack> = {}): SanityTrack {
  return {
    id: "first-track",
    trackNumber: 1,
    title: "First Track",
    duration: "4:12",
    previewEnabled: false,
    previewFileUrl: null,
    previewExternalUrl: null,
    previewLabel: null,
    previewApproxSeconds: null,
    individualSaleEnabled: true,
    stripePriceId: "price_123ABC",
    stripeProductId: "prod_123ABC",
    unitAmount: 149,
    currency: "usd",
    r2ObjectKey: "albums/the-long-room/tracks/01-first-track.flac",
    downloadFilename: "01 - First Track.flac",
    contentType: "audio/flac",
    approxFileSizeBytes: 24_000_000,
    downloadEnabled: true,
    commerceVerificationStatus: "verified",
    verification: null,
    ...overrides,
  } as SanityTrack;
}

function sanityAlbum(tracks: SanityTrack[]): SanityAlbumDetail {
  return {
    _id: "album-1",
    title: "The Long Room",
    slug: "the-long-room",
    releaseYear: 2025,
    shortDescription: "A record.",
    fullDescription: "A record.",
    availability: "available",
    formats: [],
    tracks,
    credits: [],
    linerNotes: [],
    purchase: [],
    streamingLinks: [],
    donationCommitment: null,
    featuredPreviewTrackId: null,
    verification: null,
  } as unknown as SanityAlbumDetail;
}

beforeEach(() => {
  getCommerceConfigStatusMock.mockReturnValue("foundationConfigured");
});

describe("normalizeAlbumDetail — individual-track commerce", () => {
  it("attaches the public display contract to a sellable track", () => {
    const album = normalizeAlbumDetail(sanityAlbum([sanityTrack()]));

    expect(album.tracks[0].commerce).toEqual({
      individuallyPurchasable: true,
      readiness: "testReady",
      displayUnitAmount: 149,
      displayCurrency: "usd",
      displayPrice: "$1.49",
    });
  });

  it("lets no Stripe identifier, object key, or private filename reach the public contract", () => {
    const album = normalizeAlbumDetail(sanityAlbum([sanityTrack()]));
    const serialized = JSON.stringify(album);

    expect(serialized).not.toContain("price_123ABC");
    expect(serialized).not.toContain("prod_123ABC");
    expect(serialized).not.toContain("albums/the-long-room/tracks");
    expect(serialized).not.toContain(".flac");
    expect(serialized).not.toContain("24000000");
  });

  it("keeps individual selection unavailable when no commerce is configured", () => {
    const album = normalizeAlbumDetail(
      sanityAlbum([
        sanityTrack({
          individualSaleEnabled: null,
          stripePriceId: null,
          unitAmount: null,
          currency: null,
          r2ObjectKey: null,
          downloadFilename: null,
          contentType: null,
          approxFileSizeBytes: null,
          downloadEnabled: null,
          commerceVerificationStatus: null,
        }),
      ]),
    );

    expect(album.tracks[0].commerce).toEqual({
      individuallyPurchasable: false,
      readiness: "unavailable",
    });
  });

  it("fails closed on an unsafe object key", () => {
    const album = normalizeAlbumDetail(
      sanityAlbum([sanityTrack({ r2ObjectKey: "../../secrets/master.flac" })]),
    );

    expect(album.tracks[0].commerce?.readiness).toBe("invalid");
  });

  it("blocks every copy of a duplicated track id", () => {
    const album = normalizeAlbumDetail(
      sanityAlbum([sanityTrack(), sanityTrack({ trackNumber: 2, title: "Second" })]),
    );

    expect(album.tracks.map((track) => track.commerce?.readiness)).toEqual(["invalid", "invalid"]);
  });

  it("keeps track order stable and identity independent of position", () => {
    const album = normalizeAlbumDetail(
      sanityAlbum([
        sanityTrack({ id: "b", trackNumber: 2, title: "Second" }),
        sanityTrack({ id: "a", trackNumber: 1, title: "First" }),
      ]),
    );

    expect(album.tracks.map((track) => track.id)).toEqual(["a", "b"]);
    expect(album.tracks.every((track) => track.commerce?.readiness === "testReady")).toBe(true);
  });

  it("is not test-ready when the commerce environment is unconfigured", () => {
    getCommerceConfigStatusMock.mockReturnValue("unconfigured");
    const album = normalizeAlbumDetail(sanityAlbum([sanityTrack()]));

    expect(album.tracks[0].commerce?.readiness).toBe("incomplete");
  });

  /* --- Independence of previews and purchases ---------------------------- */

  it("a missing preview does not affect purchase readiness", () => {
    const album = normalizeAlbumDetail(
      sanityAlbum([sanityTrack({ previewEnabled: false, previewFileUrl: null })]),
    );

    expect(album.tracks[0].previewUrl).toBeNull();
    expect(album.tracks[0].commerce?.readiness).toBe("testReady");
  });

  it("a missing purchase configuration does not affect preview readiness", () => {
    const album = normalizeAlbumDetail(
      sanityAlbum([
        sanityTrack({
          previewEnabled: true,
          previewFileUrl: "https://cdn.sanity.io/files/x/y/clip.mp3",
          individualSaleEnabled: false,
          stripePriceId: null,
          r2ObjectKey: null,
        }),
      ]),
    );

    expect(album.tracks[0].previewUrl).toBe("https://cdn.sanity.io/files/x/y/clip.mp3");
    expect(album.tracks[0].hasPreview).toBe(true);
    expect(album.tracks[0].commerce?.readiness).toBe("unavailable");
  });

  it("keeps the public preview URL out of anything the paid contract carries", () => {
    const album = normalizeAlbumDetail(
      sanityAlbum([
        sanityTrack({ previewEnabled: true, previewFileUrl: "https://cdn.sanity.io/files/x/y/clip.mp3" }),
      ]),
    );

    expect(JSON.stringify(album.tracks[0].commerce)).not.toContain("cdn.sanity.io");
  });
});

describe("normalizeAlbumDetail — contributors", () => {
  it("keeps the order, and drops entries without a name", () => {
    const album = normalizeAlbumDetail({
      ...sanityAlbum([]),
      contributors: [
        { name: "First Person", role: "Drums" },
        { name: " ", role: "Bass" },
        { name: "Second Person", role: null },
      ],
    });

    expect(album.contributors).toEqual([
      { name: "First Person", role: "Drums" },
      { name: "Second Person", role: undefined },
    ]);
  });

  it("is empty when nobody has been added", () => {
    expect(normalizeAlbumDetail(sanityAlbum([])).contributors).toEqual([]);
  });
});

describe("normalizeAlbumDetail — retouched cover", () => {
  const cover = (ref: string) =>
    normalizeAlbumDetail({
      ...sanityAlbum([]),
      coverImage: { asset: { _ref: ref, _type: "reference" } },
      coverAlt: "Cover",
    } as SanityAlbumDetail).cover;

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SANITY_PROJECT_ID", "abc12345");
    vi.stubEnv("NEXT_PUBLIC_SANITY_DATASET", "production");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("replaces only the original Cafe Beeka cover, so a new upload wins", () => {
    expect(cover("image-f171716386f6b38ac4d329f0a0b3905152ad77a7-1030x1294-png")).toMatchObject({
      src: "/images/cafe-beeka-cover-2.jpg",
      alt: "Cover",
    });
    expect(cover("image-0123456789abcdef0123456789abcdef01234567-1030x1294-png")).toMatchObject({
      src: expect.stringContaining("cdn.sanity.io"),
    });
  });
});
