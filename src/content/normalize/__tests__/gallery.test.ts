import { beforeAll, describe, expect, it, vi } from "vitest";
import type { GALLERY_IMAGES_BY_CATEGORY_QUERY_RESULT } from "@/sanity/types";
import { sanityImageAspect } from "@/sanity/lib/image";
import { normalizeGalleryImage } from "../gallery";

type Item = GALLERY_IMAGES_BY_CATEGORY_QUERY_RESULT[number];

const image = {
  asset: { _type: "reference", _ref: "image-abc123-3000x2000-jpg" },
  hotspot: null,
  crop: null,
} as Item["image"];

const item = (fields: Partial<Item>) =>
  ({ _id: "id", title: "Title", altText: "Alt", ...fields }) as Item;

beforeAll(() => {
  vi.stubEnv("NEXT_PUBLIC_SANITY_PROJECT_ID", "abc12345");
  vi.stubEnv("NEXT_PUBLIC_SANITY_DATASET", "test");
});

describe("sanityImageAspect", () => {
  it("reads the shape from the asset ID and applies the crop", () => {
    expect(sanityImageAspect(image)).toBe(1.5);
    expect(
      sanityImageAspect({ asset: image!.asset, crop: { left: 0.25, right: 0.25, top: 0, bottom: 0 } }),
    ).toBe(0.75);
  });

  it("is undefined when the size is unknown", () => {
    expect(sanityImageAspect(null)).toBeUndefined();
    expect(sanityImageAspect({ asset: { _ref: "nonsense" } })).toBeUndefined();
  });
});

describe("normalizeGalleryImage", () => {
  it("uses the file's real shape over the saved aspect ratio", () => {
    const result = normalizeGalleryImage(item({ image, aspectRatio: "4:5" }));
    expect(result.media.kind).toBe("image");
    expect(result.aspect).toBe(1.5);
    expect(result.video).toBeUndefined();
  });

  it("maps a video without a cover image", () => {
    const result = normalizeGalleryImage(
      item({ mediaType: "video", videoUrl: "https://cdn.sanity.io/files/p/d/x.mp4", image: null }),
    );
    expect(result.video).toEqual({ src: "https://cdn.sanity.io/files/p/d/x.mp4" });
    expect(result.media).toMatchObject({ kind: "placeholder", label: "Alt" });
  });

  it("ignores a leftover video file once an item is switched back to a photo", () => {
    const result = normalizeGalleryImage(
      item({ mediaType: "photo", videoUrl: "https://cdn.sanity.io/files/p/d/x.mp4", image }),
    );
    expect(result.video).toBeUndefined();
  });
});
