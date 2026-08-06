import { describe, expect, it } from "vitest";
import type { SiteSettings } from "@/data/types";
import { buildRouteMetadata, createSeoContext, resolveSocialTitle } from "../metadata";

const settings: SiteSettings = {
  name: "Andre & Renee Beeka",
  tagline: "Blues · Rock · Soul",
  description: "A songwriting and performing partnership in blues, rock, and soul.",
  legalNotice: "Legal notice.",
  copyright: "© 2026",
};

const withOrigin = createSeoContext(settings, "https://example.com");
const withoutOrigin = createSeoContext(settings, null);

describe("createSeoContext", () => {
  it("builds a default title and a template from the site settings", () => {
    expect(withOrigin.defaultTitle).toBe("Andre & Renee Beeka — Blues · Rock · Soul");
    expect(withOrigin.titleTemplate).toBe("%s — Andre & Renee Beeka");
  });

  it("carries the placeholder description through unchanged when Sanity supplies nothing", () => {
    expect(withOrigin.description).toBe(settings.description);
  });
});

describe("title behaviour", () => {
  it("uses the plain route title so the template appends the site name once", () => {
    const metadata = buildRouteMetadata(withOrigin, { path: "/gallery" });

    expect(metadata.title).toBe("Gallery");
    expect(String(metadata.title)).not.toMatch(/beeka/i);
  });

  it("resolves the title from the route registry, not from the call site", () => {
    expect(buildRouteMetadata(withOrigin, { path: "/across-the-years" }).title).toBe(
      "Across the Years",
    );
    expect(buildRouteMetadata(withOrigin, { path: "/press" }).title).toBe("Press & Stories");
  });

  it("omits the title on the home page so the site default is used", () => {
    expect(buildRouteMetadata(withOrigin, { path: "/" }).title).toBeUndefined();
  });

  it("accepts an explicit title for routes outside the registry", () => {
    expect(buildRouteMetadata(withOrigin, { title: "Two Rivers", path: "/albums/two-rivers" }).title)
      .toBe("Two Rivers");
  });

  it("composes the social title itself, since Open Graph ignores the title template", () => {
    expect(resolveSocialTitle(withOrigin, "Gallery")).toBe("Gallery — Andre & Renee Beeka");
    expect(resolveSocialTitle(withOrigin)).toBe("Andre & Renee Beeka — Blues · Rock · Soul");
  });

  it("never repeats the site name in a social title", () => {
    const title = resolveSocialTitle(withOrigin, "Gallery");
    expect(title.match(/Andre & Renee Beeka/g)).toHaveLength(1);
  });
});

describe("description fallback", () => {
  it("falls back to the site description rather than emitting nothing", () => {
    expect(buildRouteMetadata(withOrigin, { path: "/gallery" }).description).toBe(
      settings.description,
    );
  });

  it("treats a blank description as absent", () => {
    expect(buildRouteMetadata(withOrigin, { path: "/gallery", description: "   " }).description)
      .toBe(settings.description);
  });

  it("is never undefined", () => {
    for (const path of ["/", "/albums", "/about", "/gallery", "/contact"]) {
      expect(buildRouteMetadata(withOrigin, { path }).description).toBeTruthy();
    }
  });
});

describe("canonical URLs", () => {
  it("publishes an absolute canonical when the origin is valid", () => {
    expect(buildRouteMetadata(withOrigin, { path: "/about" }).alternates).toEqual({
      canonical: "https://example.com/about",
    });
  });

  it("omits alternates entirely when there is no publishable origin", () => {
    const metadata = buildRouteMetadata(withoutOrigin, { path: "/about" });

    expect(metadata.alternates).toBeUndefined();
    expect(metadata.openGraph).not.toHaveProperty("url");
  });

  it("never emits a localhost canonical from an invalid configuration", () => {
    expect(JSON.stringify(buildRouteMetadata(withoutOrigin, { path: "/" }))).not.toContain(
      "localhost",
    );
  });

  it("normalizes the path, so no query string reaches a canonical URL", () => {
    expect(
      buildRouteMetadata(withOrigin, { path: "/albums/two-rivers?checkout=cancelled" }).alternates,
    ).toEqual({ canonical: "https://example.com/albums/two-rivers" });
  });
});

describe("social metadata", () => {
  it("omits the image key when no verified image exists", () => {
    const metadata = buildRouteMetadata(withOrigin, { path: "/gallery" });

    expect(metadata.openGraph).not.toHaveProperty("images");
    expect(metadata.twitter).not.toHaveProperty("images");
  });

  it("treats an explicit null image the same as an absent one", () => {
    const metadata = buildRouteMetadata(withOrigin, { path: "/gallery", image: null });

    expect(metadata.openGraph).not.toHaveProperty("images");
  });

  it("includes an image when one is supplied", () => {
    const metadata = buildRouteMetadata(withOrigin, {
      path: "/albums/two-rivers",
      title: "Two Rivers",
      image: { url: "https://cdn.sanity.io/images/p/d/cover.jpg", alt: "Two Rivers cover" },
    });

    expect(metadata.openGraph).toMatchObject({
      images: [{ url: "https://cdn.sanity.io/images/p/d/cover.jpg", alt: "Two Rivers cover" }],
    });
  });

  it("uses the music.album Open Graph type only where asked", () => {
    expect(buildRouteMetadata(withOrigin, { path: "/gallery" }).openGraph).toMatchObject({
      type: "website",
    });
    expect(
      buildRouteMetadata(withOrigin, {
        path: "/albums/two-rivers",
        title: "Two Rivers",
        openGraphType: "music.album",
      }).openGraph,
    ).toMatchObject({ type: "music.album" });
  });
});

describe("robots directives", () => {
  it("emits no robots key for ordinary public routes", () => {
    expect(buildRouteMetadata(withOrigin, { path: "/about" }).robots).toBeUndefined();
  });

  it("emits noindex/nofollow when asked", () => {
    expect(buildRouteMetadata(withOrigin, { path: "/about", noIndex: true }).robots).toEqual({
      index: false,
      follow: false,
    });
  });
});

describe("no undefined or empty values reach the output", () => {
  it("produces no undefined leaf anywhere in the metadata object", () => {
    const metadata = buildRouteMetadata(withOrigin, { path: "/contact" });

    const walk = (value: unknown, path: string) => {
      expect(value, `undefined at ${path}`).not.toBeUndefined();
      if (value && typeof value === "object") {
        for (const [key, child] of Object.entries(value)) walk(child, `${path}.${key}`);
      }
    };

    walk(metadata, "metadata");
  });
});
