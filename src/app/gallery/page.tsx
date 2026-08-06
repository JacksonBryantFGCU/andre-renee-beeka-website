import type { Metadata } from "next";
import { GalleryBrowser } from "@/components/gallery/GalleryBrowser";
import { Container } from "@/components/layout/Container";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Text } from "@/components/ui/Text";
import { getGalleryCollections } from "@/content";
import { galleryIntro, galleryMeta } from "@/data/gallery";
import { routeMetadata } from "@/seo/route-metadata";

export async function generateMetadata(): Promise<Metadata> {
  // No social image: every frame on this page is still a placeholder, so
  // there is no photograph that could honestly represent it.
  return routeMetadata({ description: galleryMeta.description, path: "/gallery" });
}

/**
 * /gallery — the approved v3 gallery page.
 *
 * The whole page sits on Amplifier Black. Only the category selector, the grid,
 * and the viewer are interactive, so they are the only client code here.
 *
 * `getGalleryCollections` already groups by category in the fixed display
 * order (Performance, Studio, Archive, Portraits, Behind the Scenes,
 * Community, Album Artwork), omits categories with no usable items, and
 * falls back to the placeholder collections wholesale when Sanity is
 * unconfigured or empty — see `src/content/normalize/gallery.ts`.
 */
export default async function GalleryPage() {
  const collections = await getGalleryCollections();

  return (
    <div className="bg-amp-black text-cream">
      <Container className="pt-[64px] pb-[40px]">
        <Eyebrow tone="dark">{galleryIntro.eyebrow}</Eyebrow>
        <Heading as="h1" className="mt-[14px]" size="page">
          {galleryIntro.title}
        </Heading>
        <Text className="mt-[20px] max-w-[58ch] text-smoke" size="intro">
          {galleryIntro.body}
        </Text>
      </Container>

      <GalleryBrowser collections={collections} />
    </div>
  );
}
