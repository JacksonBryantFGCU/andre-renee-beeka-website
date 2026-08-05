import { Section } from "@/components/layout/Section";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { contactSheetContent } from "@/data/home";
import type { GalleryImage } from "@/data/types";

/**
 * Five-frame mosaic. On desktop the first frame is wider and spans both rows;
 * at tablet it spans the full width above a 2×2 grid; on mobile everything
 * stacks. The hierarchy survives at every width — this is not an even grid.
 *
 * The layout needs exactly five frames, so a `getFeaturedGalleryImages`
 * result with fewer than five falls back to the placeholder mosaic wholesale
 * rather than rendering a partially-empty grid.
 */
export function ContactSheet({ images }: { images: GalleryImage[] }) {
  const media = images.length >= 5 ? images.slice(0, 5).map((image) => image.media) : contactSheetContent.media;
  const [lead, ...rest] = media;

  return (
    <Section spacing="lg" tone="black">
      <div className="flex flex-wrap items-end justify-between gap-[24px]">
        <div>
          <Eyebrow tone="dark">{contactSheetContent.eyebrow}</Eyebrow>
          <Heading as="h2" className="mt-[12px]" size="sectionMd">
            {contactSheetContent.title}
          </Heading>
        </div>
        <Button
          href={contactSheetContent.cta.href}
          size="md"
          variant="outlineOnDark"
        >
          {contactSheetContent.cta.label}
        </Button>
      </div>

      <div className="mt-[34px] grid grid-cols-1 gap-[14px] md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
        <figure className="m-0 md:col-span-2 lg:col-span-1 lg:row-span-2">
          <PlaceholderMedia className="h-full" media={lead} />
        </figure>
        {rest.map((media, index) => (
          <figure className="m-0" key={index}>
            <PlaceholderMedia media={media} />
          </figure>
        ))}
      </div>

      <Meta className="mt-[14px] block text-smoke" size="xs">
        {contactSheetContent.caption}
      </Meta>
    </Section>
  );
}
