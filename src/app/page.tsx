import type { Metadata } from "next";
import { AcrossTheYearsPreview } from "@/components/home/AcrossTheYearsPreview";
import { AudioPreviews } from "@/components/home/AudioPreviews";
import { ContactSheet } from "@/components/home/ContactSheet";
import { FeaturedRelease } from "@/components/home/FeaturedRelease";
import { Hero } from "@/components/home/Hero";
import { Partnership } from "@/components/home/Partnership";
import { PressPreview } from "@/components/home/PressPreview";
import { StayConnected } from "@/components/home/StayConnected";
import {
  getFeaturedAlbum,
  getFeaturedCollaborations,
  getFeaturedGalleryImages,
  getFeaturedPressEntries,
  getQuotes,
} from "@/content";
import { routeMetadata } from "@/seo/route-metadata";

/**
 * The home page deliberately supplies no route title: it uses the site's own
 * default title, so the tab reads "Andre & Renee Beeka — Blues · Rock · Soul"
 * rather than repeating the name twice.
 */
export async function generateMetadata(): Promise<Metadata> {
  return routeMetadata({ path: "/" });
}

/**
 * Homepage. Section order and tonal rhythm follow the approved v3 export:
 * blue → cream → black → cream → teal → black → cream → blue.
 *
 * The hero's headline/lede/stats and the partnership section's short blurb
 * are editorial marketing copy with no matching CMS field (the schema models
 * artist biography paragraphs, not a homepage tagline) — they stay as
 * placeholder content. Everything else below fetches through `@/content`,
 * which falls back to the same placeholder data whenever Sanity is
 * unconfigured, empty, or a section doesn't have enough usable content.
 */
export default async function HomePage() {
  const [album, quotes, collaborations, galleryImages, pressItems] = await Promise.all([
    getFeaturedAlbum(),
    getQuotes(),
    getFeaturedCollaborations(),
    getFeaturedGalleryImages(),
    getFeaturedPressEntries(),
  ]);

  return (
    <>
      <Hero />
      <FeaturedRelease album={album} />
      <AudioPreviews album={album} />
      <Partnership quote={quotes[0]} />
      <AcrossTheYearsPreview entries={collaborations.slice(0, 6)} />
      <ContactSheet images={galleryImages} />
      <PressPreview items={pressItems} />
      <StayConnected />
    </>
  );
}
