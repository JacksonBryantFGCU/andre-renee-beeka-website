import type { Metadata } from "next";
import { AcrossTheYearsPreview } from "@/components/home/AcrossTheYearsPreview";
import { AudioPreviews } from "@/components/home/AudioPreviews";
import { ContactSheet } from "@/components/home/ContactSheet";
import { FeaturedRelease } from "@/components/home/FeaturedRelease";
import { Hero } from "@/components/home/Hero";
import { Partnership } from "@/components/home/Partnership";
import { PressPreview } from "@/components/home/PressPreview";
import { StayConnected } from "@/components/home/StayConnected";
import { siteSettings } from "@/data/site";

export const metadata: Metadata = {
  title: siteSettings.tagline,
  description: siteSettings.description,
};

/**
 * Homepage. Section order and tonal rhythm follow the approved v3 export:
 * blue → cream → black → cream → teal → black → cream → blue.
 */
export default function HomePage() {
  return (
    <>
      <Hero />
      <FeaturedRelease />
      <AudioPreviews />
      <Partnership />
      <AcrossTheYearsPreview />
      <ContactSheet />
      <PressPreview />
      <StayConnected />
    </>
  );
}
