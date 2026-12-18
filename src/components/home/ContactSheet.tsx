import { Section } from "@/components/layout/Section";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import type { PageContent } from "@/content/pages";
import { homePageDefaults } from "@/content/pages/defaults";
import type { GalleryImage } from "@/data/types";
import { Reveal } from "@/motion/Reveal";
import { Stagger, StaggerItem } from "@/motion/Stagger";

/**
 * Five-frame mosaic. On desktop the first frame is wider and spans both rows;
 * at tablet it spans the full width above a 2×2 grid; on mobile everything
 * stacks. The hierarchy survives at every width — this is not an even grid.
 *
 * The layout needs exactly five frames, so a `getFeaturedGalleryImages`
 * result with fewer than five falls back to the placeholder mosaic wholesale
 * rather than rendering a partially-empty grid.
 */
export function ContactSheet({
  images,
  content = homePageDefaults.contactSheet,
}: {
  images: GalleryImage[];
  content?: PageContent<"homePage">["contactSheet"];
}) {
  // Featured gallery photos win when there are enough of them; otherwise the
  // page's own five frames are used, padded from the built-in frames.
  const media =
    images.length >= 5
      ? images.slice(0, 5).map((image) => image.media)
      : [...content.media, ...homePageDefaults.contactSheet.media].slice(0, 5);
  const [lead, ...rest] = media;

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

      <Stagger className="mt-[34px] grid grid-cols-1 gap-[14px] md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
        <StaggerItem
          as="figure"
          className="m-0 md:col-span-2 lg:col-span-1 lg:row-span-2"
          variant="scaleIn"
        >
          <PlaceholderMedia className="h-full" media={lead} />
        </StaggerItem>
        {rest.map((media, index) => (
          <StaggerItem as="figure" className="m-0" key={index} variant="scaleIn">
            <PlaceholderMedia media={media} />
          </StaggerItem>
        ))}
      </Stagger>

      <Meta className="mt-[14px] block text-smoke" size="xs">
        {content.caption}
      </Meta>
    </Section>
  );
}
