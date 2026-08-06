import { describe, expect, it } from "vitest";
import type { Album, MediaAsset, SiteSettings } from "@/data/types";
import { serializeJsonLd } from "../jsonld";
import {
  buildBreadcrumbJsonLd,
  buildMusicAlbumJsonLd,
  buildMusicGroupJsonLd,
  buildWebSiteJsonLd,
  verifiedImageUrl,
} from "../structured-data";

const settings: SiteSettings = {
  name: "Andre & Renee Beeka",
  tagline: "Blues · Rock · Soul",
  description: "A songwriting and performing partnership.",
  legalNotice: "Legal notice.",
  copyright: "© 2026",
};

const ORIGIN = "https://example.com";

const placeholderCover: MediaAsset = {
  kind: "placeholder",
  label: "Two Rivers album cover",
  treatment: "neutral",
  ratio: "4/5",
};

const realCover: MediaAsset = {
  kind: "image",
  src: "https://cdn.sanity.io/images/p/d/cover.jpg",
  alt: "Two Rivers cover",
  ratio: "4/5",
};

function album(overrides: Partial<Album> = {}): Album {
  return {
    id: "two-rivers",
    slug: "two-rivers",
    title: "Two Rivers",
    year: 2025,
    releaseDate: "March 2025",
    description: "An album description.",
    linerNotes: [],
    availability: "available",
    formats: [
      {
        id: "digital",
        label: "Digital",
        price: 12,
        commerceReadiness: "testReady",
        verification: "verified",
      },
    ],
    formatSummary: "Digital",
    tracks: [],
    credits: {
      writtenBy: "Someone",
      producedBy: "Someone",
      engineeredBy: "Someone",
      band: "Someone",
      verification: "unverified",
    },
    cover: placeholderCover,
    purchase: { kind: "placeholder", note: "Coming soon." },
    streaming: [],
    verification: "unverified",
    ...overrides,
  };
}

describe("buildWebSiteJsonLd", () => {
  it("emits a WebSite node when an origin is publishable", () => {
    expect(buildWebSiteJsonLd({ settings, origin: ORIGIN })).toEqual({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: settings.name,
      url: ORIGIN,
      description: settings.description,
      inLanguage: "en",
    });
  });

  it("emits nothing without a publishable origin", () => {
    expect(buildWebSiteJsonLd({ settings, origin: null })).toBeNull();
  });
});

describe("buildMusicGroupJsonLd", () => {
  it("emits only the name, URL, and a site-local identifier", () => {
    expect(buildMusicGroupJsonLd({ settings, origin: ORIGIN })).toEqual({
      "@context": "https://schema.org",
      "@type": "MusicGroup",
      "@id": `${ORIGIN}#artist`,
      name: settings.name,
      url: ORIGIN,
    });
  });

  it("claims no unverified relationships, dates, labels, or profiles", () => {
    const node = buildMusicGroupJsonLd({ settings, origin: ORIGIN })!;

    for (const key of ["sameAs", "foundingDate", "recordLabel", "member", "genre", "award"]) {
      expect(node).not.toHaveProperty(key);
    }
  });

  it("emits nothing without a publishable origin", () => {
    expect(buildMusicGroupJsonLd({ settings, origin: null })).toBeNull();
  });
});

describe("buildMusicAlbumJsonLd", () => {
  it("emits nothing for an unverified album, which is every album today", () => {
    expect(buildMusicAlbumJsonLd(album({ verification: "unverified" }), { origin: ORIGIN })).toBeNull();
  });

  it("emits nothing without a publishable origin, even when verified", () => {
    expect(buildMusicAlbumJsonLd(album({ verification: "verified" }), { origin: null })).toBeNull();
  });

  it("emits a node once the album is verified", () => {
    const node = buildMusicAlbumJsonLd(album({ verification: "verified" }), { origin: ORIGIN })!;

    expect(node).toMatchObject({
      "@type": "MusicAlbum",
      name: "Two Rivers",
      url: `${ORIGIN}/albums/two-rivers`,
      byArtist: { "@type": "MusicGroup", "@id": `${ORIGIN}#artist` },
      datePublished: "2025",
    });
  });

  it("never publishes prices, offers, or fulfillment data", () => {
    const node = buildMusicAlbumJsonLd(album({ verification: "verified" }), { origin: ORIGIN })!;
    const serialized = serializeJsonLd(node);

    for (const key of ["offers", "price", "priceCurrency", "aggregateRating", "review"]) {
      expect(node).not.toHaveProperty(key);
    }
    expect(serialized).not.toContain("testReady");
    expect(serialized).not.toContain("12");
  });

  it("omits the image for a placeholder cover", () => {
    const node = buildMusicAlbumJsonLd(album({ verification: "verified" }), {
      origin: ORIGIN,
      imageUrl: verifiedImageUrl(placeholderCover),
    })!;

    expect(node).not.toHaveProperty("image");
  });

  it("includes the image for a real cover", () => {
    const node = buildMusicAlbumJsonLd(album({ verification: "verified", cover: realCover }), {
      origin: ORIGIN,
      imageUrl: verifiedImageUrl(realCover),
    })!;

    expect(node.image).toBe(realCover.src);
  });

  it("omits an unknown release year rather than publishing 0", () => {
    const node = buildMusicAlbumJsonLd(album({ verification: "verified", year: 0 }), {
      origin: ORIGIN,
    })!;

    expect(node).not.toHaveProperty("datePublished");
  });

  it("omits an empty description rather than emitting a blank field", () => {
    const node = buildMusicAlbumJsonLd(album({ verification: "verified", description: "" }), {
      origin: ORIGIN,
    })!;

    expect(node).not.toHaveProperty("description");
  });

  it("lists track names only — no durations and no preview audio URLs", () => {
    const node = buildMusicAlbumJsonLd(
      album({
        verification: "verified",
        tracks: [
          {
            id: "t01",
            number: "01",
            title: "First Track",
            duration: "4:12",
            hasPreview: true,
            previewUrl: "https://cdn.sanity.io/files/p/d/clip.mp3",
          },
        ],
      }),
      { origin: ORIGIN },
    )!;

    expect(node.numTracks).toBe(1);
    expect(node.track).toEqual([{ "@type": "MusicRecording", name: "First Track" }]);
    expect(serializeJsonLd(node)).not.toContain("clip.mp3");
    expect(serializeJsonLd(node)).not.toContain("4:12");
  });

  it("omits the track list entirely when there are no tracks", () => {
    const node = buildMusicAlbumJsonLd(album({ verification: "verified" }), { origin: ORIGIN })!;

    expect(node).not.toHaveProperty("track");
    expect(node).not.toHaveProperty("numTracks");
  });
});

describe("buildBreadcrumbJsonLd", () => {
  it("numbers positions from one and links every entry that has a path", () => {
    expect(
      buildBreadcrumbJsonLd(
        [{ name: "Home", path: "/" }, { name: "Albums", path: "/albums" }, { name: "Two Rivers" }],
        ORIGIN,
      ),
    ).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: ORIGIN },
        { "@type": "ListItem", position: 2, name: "Albums", item: `${ORIGIN}/albums` },
        { "@type": "ListItem", position: 3, name: "Two Rivers" },
      ],
    });
  });

  it("emits nothing without an origin or without entries", () => {
    expect(buildBreadcrumbJsonLd([{ name: "Home", path: "/" }], null)).toBeNull();
    expect(buildBreadcrumbJsonLd([], ORIGIN)).toBeNull();
  });
});

describe("verifiedImageUrl", () => {
  it("returns null for a placeholder frame, so no broken image is ever published", () => {
    expect(verifiedImageUrl(placeholderCover)).toBeNull();
  });

  it("returns the source for a real image", () => {
    expect(verifiedImageUrl(realCover)).toBe(realCover.src);
  });
});
