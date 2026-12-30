import { Section } from "@/components/layout/Section";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import type { PageContent } from "@/content/pages";
import { homePageDefaults } from "@/content/pages/defaults";
import type { GalleryImage } from "@/data/types";
import { Reveal } from "@/motion/Reveal";
import { Stagger, StaggerItem } from "@/motion/Stagger";

/** How many photographs the strip shows. */
const FRAMES = 4;

/**
 * A single row of gallery photographs (two by two on small screens). With too
 * few photographs in the gallery, the page's own frames are used instead.
 */
export function ContactSheet({
  images,
  content = homePageDefaults.contactSheet,
}: {
  images: GalleryImage[];
  content?: PageContent<"homePage">["contactSheet"];
}) {
  const media =
    images.length >= FRAMES
      ? images.slice(0, FRAMES).map((image) => image.media)
      : [...content.media, ...homePageDefaults.contactSheet.media].slice(0, FRAMES);

  return (
    <Section spacing="lg" tone="black">
      <Reveal className="flex flex-wrap items-end justify-between gap-[24px]">
        <div>
          <Eyebrow tone="dark">{content.eyebrow}</Eyebrow>
          <Heading as="h2" className="mt-[12px]" size="sectionMd">
            {content.title}
          </Heading>
        </div>
        <Button
          href={content.cta.href}
          size="md"
          variant="outlineOnDark"
        >
          {content.cta.label}
        </Button>
      </Reveal>

      <Stagger className="mt-[34px] grid grid-cols-2 gap-[14px] lg:grid-cols-4">
        {media.map((item, index) => (
          <StaggerItem as="figure" className="m-0" key={index} variant="scaleIn">
            <PlaceholderMedia media={item} ratio="4/5" sizes="(max-width: 1000px) 50vw, 25vw" />
          </StaggerItem>
        ))}
      </Stagger>
    </Section>
  );
}
