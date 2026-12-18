import { Fragment } from "react";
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
import { getPageContent, HOME_SECTIONS, type HomeSection } from "@/content/pages";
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
 * Homepage. The default section order and tonal rhythm follow the approved v3
 * export: blue → cream → black → cream → teal → black → cream → blue.
 *
 * All wording and photos come from the "Home page" document in Studio
 * (Pages folder), laid over the built-in copy in src/content/pages/defaults.ts.
 * Editors can also reorder sections or hide them; an unknown or duplicate
 * section name is ignored, and an empty list means the original order.
 */
export default async function HomePage() {
  const [content, album, quotes, collaborations, galleryImages, pressItems] = await Promise.all([
    getPageContent("homePage"),
    getFeaturedAlbum(),
    getQuotes(),
    getFeaturedCollaborations(),
    getFeaturedGalleryImages(),
    getFeaturedPressEntries(),
  ]);

  const sections: Record<HomeSection, React.ReactNode> = {
    hero: <Hero content={content.hero} />,
    featuredRelease: <FeaturedRelease album={album} content={content.featuredRelease} />,
    listen: <AudioPreviews album={album} content={content.listen} />,
    partnership: <Partnership content={content.partnership} quote={quotes[0]} />,
    acrossTheYears: <AcrossTheYearsPreview content={content.acrossTheYears} entries={collaborations.slice(0, 6)} />,
    contactSheet: <ContactSheet content={content.contactSheet} images={galleryImages} />,
    press: <PressPreview content={content.press} items={pressItems} />,
    stayConnected: <StayConnected content={content.stayConnected} />,
  };

  const order = [...new Set(content.sections)].filter((name): name is HomeSection =>
    (HOME_SECTIONS as readonly string[]).includes(name),
  );

  return (
    <>
      {(order.length > 0 ? order : HOME_SECTIONS).map((name) => (
        <Fragment key={name}>{sections[name]}</Fragment>
      ))}
    </>
  );
}
