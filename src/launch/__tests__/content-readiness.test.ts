import { describe, expect, it } from "vitest";
import type { Album, Collaboration, GalleryCollection, MediaAsset, PressItem, SiteSettings } from "@/data/types";
import {
  checkExternalUrl,
  evaluateAlbumReadiness,
  evaluateCollaborationReadiness,
  evaluateGalleryReadiness,
  evaluatePressReadiness,
  evaluateSiteReadiness,
  looksLikePlaceholder,
} from "../content-readiness";
import { summarize, type Finding, type PreflightMode } from "../findings";

const placeholderCover: MediaAsset = {
  kind: "placeholder",
  label: "cover",
  treatment: "neutral",
  ratio: "4/5",
};

const realCover: MediaAsset = {
  kind: "image",
  src: "https://cdn.sanity.io/images/p/d/cover.jpg",
  alt: "Cover artwork",
  ratio: "4/5",
};

/** A fully launch-ready album, so each test can spoil exactly one thing. */
function readyAlbum(overrides: Partial<Album> = {}): Album {
  return {
    id: "two-rivers",
    slug: "two-rivers",
    title: "Two Rivers",
    year: 2025,
    releaseDate: "March 2025",
    description: "Ten songs recorded over a winter.",
    linerNotes: ["A note."],
    availability: "available",
    // Physical, because `testReady` is the highest state the commerce
    // readiness enum currently models — a digital format that is fully
    // configured is by definition still test mode, and is meant to block a
    // production launch. See evaluateAlbumReadiness.
    formats: [
      {
        id: "vinyl",
        label: "Vinyl",
        price: 28,
        commerceReadiness: "physical",
        verification: "verified",
      },
    ],
    formatSummary: "Vinyl",
    tracks: [
      {
        id: "t01",
        number: "01",
        title: "First",
        duration: "4:12",
        hasPreview: true,
        previewUrl: "https://cdn.sanity.io/files/p/d/first-verse.mp3",
        previewVerification: "verified",
      },
    ],
    credits: {
      writtenBy: "A",
      producedBy: "B",
      engineeredBy: "C",
      band: "D",
      verification: "verified",
    },
    cover: realCover,
    purchase: { kind: "placeholder", note: "note" },
    streaming: [{ label: "Spotify", href: "https://open.spotify.com/album/1" }],
    verification: "verified",
    ...overrides,
  };
}

function codes(findings: Finding[], severity?: Finding["severity"]): string[] {
  return findings.filter((f) => !severity || f.severity === severity).map((f) => f.code);
}

describe("looksLikePlaceholder", () => {
  it("recognizes the markers the placeholder content uses", () => {
    expect(looksLikePlaceholder("Organization to be confirmed")).toBe(true);
    expect(looksLikePlaceholder("A placeholder biography")).toBe(true);
    expect(looksLikePlaceholder("Release date TBA")).toBe(true);
    expect(looksLikePlaceholder("Pending confirmation by the artists")).toBe(true);
  });

  it("does not flag ordinary editorial copy", () => {
    expect(looksLikePlaceholder("Ten songs recorded over a winter.")).toBe(false);
    expect(looksLikePlaceholder("")).toBe(false);
    expect(looksLikePlaceholder(null)).toBe(false);
  });
});

describe("checkExternalUrl", () => {
  it("accepts a real https URL", () => {
    expect(checkExternalUrl("https://open.spotify.com/album/1")).toBe("ok");
  });

  it("rejects placeholder hosts and subdomains of them", () => {
    expect(checkExternalUrl("https://example.com/x")).toBe("placeholderHost");
    expect(checkExternalUrl("https://www.example.com/x")).toBe("placeholderHost");
    expect(checkExternalUrl("http://localhost:3000")).toBe("placeholderHost");
  });

  it("flags plain http as insecure", () => {
    expect(checkExternalUrl("http://records.test.invalid")).toBe("insecure");
  });

  it("rejects malformed values and non-http schemes", () => {
    for (const value of ["", "not a url", "javascript:alert(1)", "mailto:a@b.com"]) {
      expect(checkExternalUrl(value)).toBe("malformed");
    }
  });
});

describe("evaluateAlbumReadiness", () => {
  it("reports nothing for a fully ready album, in either mode", () => {
    for (const mode of ["development", "production"] as PreflightMode[]) {
      expect(evaluateAlbumReadiness(readyAlbum(), mode)).toEqual([]);
    }
  });

  it("blocks an unusable slug in every mode, because the page cannot resolve", () => {
    for (const mode of ["development", "production"] as PreflightMode[]) {
      const findings = evaluateAlbumReadiness(readyAlbum({ slug: "" }), mode);
      expect(codes(findings, "blocking")).toContain("invalidSlug");
    }
  });

  it("blocks placeholder artwork in production, and only notes it in development", () => {
    const album = readyAlbum({ cover: placeholderCover });

    expect(codes(evaluateAlbumReadiness(album, "production"), "blocking")).toContain("placeholderArtwork");
    expect(codes(evaluateAlbumReadiness(album, "development"), "blocking")).not.toContain(
      "placeholderArtwork",
    );
    expect(codes(evaluateAlbumReadiness(album, "development"), "info")).toContain("placeholderArtwork");
  });

  it("blocks Stripe test mode in production", () => {
    const album = readyAlbum({
      formats: [
        { id: "digital", label: "Digital", price: 12, commerceReadiness: "testReady", verification: "verified" },
      ],
    });

    expect(codes(evaluateAlbumReadiness(album, "production"), "blocking")).toContain("commerceInTestMode");
  });

  it("blocks a preview that is live to the public but not cleared", () => {
    const album = readyAlbum({
      tracks: [
        {
          id: "t01",
          number: "01",
          title: "First",
          duration: "4:12",
          hasPreview: true,
          previewUrl: "https://cdn.sanity.io/files/p/d/first.mp3",
          previewVerification: "unverified",
        },
      ],
    });

    expect(codes(evaluateAlbumReadiness(album, "production"), "blocking")).toContain(
      "unverifiedPreviewIsLive",
    );
  });

  it("blocks a preview whose filename reads as a test clip", () => {
    const album = readyAlbum({
      tracks: [
        {
          id: "t01",
          number: "01",
          title: "First",
          duration: "4:12",
          hasPreview: true,
          previewUrl: "https://cdn.sanity.io/files/p/d/test-clip.mp3",
          previewVerification: "verified",
        },
      ],
    });

    expect(codes(evaluateAlbumReadiness(album, "production"), "blocking")).toContain("testAudioAsset");
  });

  it("warns in both modes when a preview is enabled with no source", () => {
    const album = readyAlbum({
      tracks: [
        { id: "t01", number: "01", title: "First", duration: "4:12", hasPreview: true, previewUrl: null },
      ],
    });

    for (const mode of ["development", "production"] as PreflightMode[]) {
      expect(codes(evaluateAlbumReadiness(album, mode), "warning")).toContain("previewEnabledWithoutSource");
    }
  });

  it("blocks an unconfirmed donation organization in production", () => {
    const album = readyAlbum({
      donationCommitment: {
        id: "d1",
        organization: "Organization to be confirmed",
        releaseTitle: "Two Rivers",
        contribution: "20% of net proceeds",
        period: "2025",
        basis: "net proceeds",
        taxStatement: "This is a retail purchase, not a tax-deductible donation.",
        verification: "unverified",
      },
    });
    const blocked = codes(evaluateAlbumReadiness(album, "production"), "blocking");

    expect(blocked).toContain("unconfirmedDonationOrganization");
    expect(blocked).toContain("unverifiedDonationCommitment");
  });

  it("blocks placeholder description copy in production", () => {
    const album = readyAlbum({ description: "A placeholder description pending confirmation." });

    expect(codes(evaluateAlbumReadiness(album, "production"), "blocking")).toContain(
      "placeholderDescription",
    );
  });

  it("blocks an inert streaming link in production", () => {
    const album = readyAlbum({ streaming: [{ label: "Spotify", href: null }] });

    expect(codes(evaluateAlbumReadiness(album, "production"), "blocking")).toContain(
      "streamingLinkMissing",
    );
  });

  it("never leaks a preview URL, a price, or a Stripe identifier into a message", () => {
    const album = readyAlbum({
      formats: [
        { id: "digital", label: "Digital", price: 12, commerceReadiness: "testReady", verification: "unverified" },
      ],
      tracks: [
        {
          id: "t01",
          number: "01",
          title: "First",
          duration: "4:12",
          hasPreview: true,
          previewUrl: "https://cdn.sanity.io/files/p/d/secret-clip.mp3",
          previewVerification: "unverified",
        },
      ],
    });
    const text = evaluateAlbumReadiness(album, "production")
      .map((f) => `${f.scope} ${f.message}`)
      .join("\n");

    expect(text).not.toContain("cdn.sanity.io");
    expect(text).not.toContain("secret-clip");
    expect(text).not.toContain("price_");
    expect(text).not.toMatch(/\b12\b/);
  });
});

describe("evaluateSiteReadiness", () => {
  const settings: SiteSettings = {
    name: "Andre & Renee Beeka",
    tagline: "Blues · Rock · Soul",
    description: "A songwriting and performing partnership.",
    legalNotice: "Legal.",
    copyright: "© 2026 Andre & Renee Beeka",
  };

  const base = {
    settings,
    socialLinks: [{ label: "Spotify", href: "https://open.spotify.com/artist/1" }],
    contactEmail: "hello@beeka.example",
    sanityConfigured: true,
    publishedCounts: { albums: 6, artists: 2, galleryImages: 20, pressEntries: 5 },
    siteUrl: "https://beeka.example.com",
  };

  it("reports nothing blocking for a fully configured site in production", () => {
    expect(summarize(evaluateSiteReadiness(base, "production")).ready).toBe(true);
  });

  it("blocks in production when Sanity is unconfigured, and stops there", () => {
    const findings = evaluateSiteReadiness({ ...base, sanityConfigured: false }, "production");

    expect(codes(findings, "blocking")).toContain("sanityUnconfigured");
    expect(codes(findings)).not.toContain("noPublishedDocuments");
  });

  it("blocks in production when the site URL is unusable", () => {
    expect(
      codes(evaluateSiteReadiness({ ...base, siteUrl: "http://localhost:3000" }, "production"), "blocking"),
    ).toContain("siteUrlUnusable");
  });

  it("permits the localhost development fallback in development", () => {
    expect(summarize(evaluateSiteReadiness({ ...base, siteUrl: undefined }, "development")).ready).toBe(
      true,
    );
  });

  it("blocks placeholder identity copy in production", () => {
    const findings = evaluateSiteReadiness(
      {
        ...base,
        settings: {
          ...settings,
          copyright: "© 2026 — design concept with placeholder content and photography.",
        },
      },
      "production",
    );

    expect(codes(findings, "blocking")).toContain("placeholderCopyright");
  });

  it("blocks a missing contact email and inert social links in production", () => {
    const findings = evaluateSiteReadiness(
      { ...base, contactEmail: null, socialLinks: [{ label: "Spotify", href: null }] },
      "production",
    );

    expect(codes(findings, "blocking")).toContain("noPublishedContactEmail");
    expect(codes(findings, "blocking")).toContain("noSocialLinks");
  });

  it("masks the contact email it reports", () => {
    const message = evaluateSiteReadiness(base, "production").find((f) => f.code === "contactEmail")!
      .message;

    expect(message).not.toContain("hello@beeka.example");
    expect(message).toContain("h…@beeka.example");
  });

  it("blocks in production when a content type has no published documents", () => {
    const findings = evaluateSiteReadiness(
      { ...base, publishedCounts: { ...base.publishedCounts, albums: 0 } },
      "production",
    );

    expect(codes(findings, "blocking")).toContain("noPublishedDocuments");
  });
});

describe("evaluateCollaborationReadiness", () => {
  const entries: Collaboration[] = [
    { id: "c1", name: "A Real Person", era: "1990s", relationship: "Performed with", verification: "unverified" },
    { id: "c2", name: "Another Person", era: "2000s", relationship: "Recorded with", verification: "verified" },
  ];

  it("blocks unconfirmed relationships in production", () => {
    expect(codes(evaluateCollaborationReadiness(entries, "production"), "blocking")).toEqual([
      "unverifiedCollaborations",
    ]);
  });

  it("never names an individual in its message", () => {
    const message = evaluateCollaborationReadiness(entries, "production")[0].message;

    expect(message).not.toContain("A Real Person");
    expect(message).not.toContain("Another Person");
    expect(message).toContain("1 of 2");
  });

  it("reports nothing once every entry is confirmed", () => {
    expect(evaluateCollaborationReadiness([entries[1]], "production")).toEqual([]);
  });
});

describe("evaluateGalleryReadiness", () => {
  const collections: GalleryCollection[] = [
    {
      id: "performance",
      name: "Performance",
      images: [
        { id: "g1", wide: false, media: placeholderCover },
        {
          id: "g2",
          wide: false,
          media: { kind: "image", src: "https://cdn.sanity.io/i.jpg", alt: "", ratio: "4/5", credit: "A Photographer" },
        },
      ],
    },
  ];

  it("blocks placeholder frames, missing alt text, and missing credits in production", () => {
    const blocked = codes(evaluateGalleryReadiness(collections, "production"), "blocking");

    expect(blocked).toContain("placeholderGalleryImages");
    expect(blocked).toContain("missingAltText");
    expect(blocked).toContain("missingPhotographerCredit");
  });

  it("reports the same facts as informational in development", () => {
    expect(summarize(evaluateGalleryReadiness(collections, "development")).ready).toBe(true);
  });
});

describe("evaluatePressReadiness", () => {
  const entry: PressItem = {
    id: "p1",
    slug: "a-review",
    category: "Review",
    date: "Jun 2026",
    title: "A Review",
    excerpt: "An excerpt.",
    source: "Some Publication",
    external: true,
    image: placeholderCover,
    verification: "unverified",
  };

  it("blocks an external entry with no URL in production", () => {
    expect(codes(evaluatePressReadiness([entry], "production"), "blocking")).toContain("pressLinkMissing");
  });

  it("blocks a placeholder-host press link", () => {
    expect(
      codes(evaluatePressReadiness([{ ...entry, href: "https://example.com/review" }], "production"), "blocking"),
    ).toContain("pressLinkUnusable");
  });

  it("accepts a confirmed entry with a real link and a real image", () => {
    expect(
      summarize(
        evaluatePressReadiness(
          [
            {
              ...entry,
              verification: "verified",
              href: "https://somepublication.test.invalid/review",
              image: realCover,
            },
          ],
          "production",
        ),
      ).ready,
    ).toBe(true);
  });
});
