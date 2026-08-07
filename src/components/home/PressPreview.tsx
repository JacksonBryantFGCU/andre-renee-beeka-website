import { Section } from "@/components/layout/Section";
import { StoryCard } from "@/components/editorial/StoryCard";
import { Heading } from "@/components/ui/Heading";
import { TextLink } from "@/components/ui/TextLink";
import { pressPreviewContent } from "@/data/home";
import type { PressItem } from "@/data/types";
import { Reveal } from "@/motion/Reveal";
import { Stagger, StaggerItem } from "@/motion/Stagger";

export function PressPreview({ items }: { items: PressItem[] }) {
  return (
    <Section spacing="lg" tone="sleeve">
      <Reveal className="flex flex-wrap items-end justify-between gap-[20px] border-b-2 border-ink pb-[20px]">
        <Heading as="h2" size="sectionMd">
          {pressPreviewContent.title}
        </Heading>
        <TextLink
          className="border-b border-denim pb-[6px] text-[16px] font-semibold"
          href={pressPreviewContent.cta.href}
        >
          {pressPreviewContent.cta.label}
        </TextLink>
      </Reveal>

      <Stagger className="mt-[34px] grid grid-cols-1 gap-[24px] md:grid-cols-2 lg:grid-cols-3 lg:gap-[34px]">
        {items.map((item) => (
          <StaggerItem className="h-full" key={item.id}>
            <StoryCard item={item} />
          </StaggerItem>
        ))}
      </Stagger>
    </Section>
  );
}
