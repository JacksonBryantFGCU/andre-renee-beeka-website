import { Section } from "@/components/layout/Section";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import { collaborationDisclaimer } from "@/data/collaborations";
import { yearsPreviewContent } from "@/data/home";
import type { Collaboration } from "@/data/types";
import { Reveal } from "@/motion/Reveal";
import { Stagger, StaggerItem } from "@/motion/Stagger";

/**
 * Up to six entries from the collaboration archive.
 *
 * Every entry is unverified and must keep its "to be confirmed" label
 * (never inferred from era/name/image) regardless of source. The status is
 * carried in text, never by colour alone, and the disclaimer below the grid
 * is not optional.
 */
export function AcrossTheYearsPreview({ entries }: { entries: Collaboration[] }) {
  return (
    <Section spacing="lg" tone="teal">
      <Reveal className="flex flex-wrap items-end justify-between gap-[24px] border-b border-signal-teal/45 pb-[22px]">
        <div>
          <Eyebrow tone="dark">{yearsPreviewContent.eyebrow}</Eyebrow>
          <Heading as="h2" className="mt-[12px] max-w-[22ch]" size="sectionLg">
            {yearsPreviewContent.title}
          </Heading>
        </div>
        <Button
          href={yearsPreviewContent.cta.href}
          size="md"
          variant="outlineOnDark"
        >
          {yearsPreviewContent.cta.label}
        </Button>
      </Reveal>

      <Stagger
        as="ul"
        className="mt-[8px] grid list-none grid-cols-1 gap-0 p-0 md:grid-cols-2 lg:grid-cols-3"
      >
        {entries.map((entry) => (
          <StaggerItem
            as="li"
            className="border-b border-cream/14 py-[26px] pr-[26px]"
            key={entry.id}
          >
            <Meta className="block text-signal-teal" size="base" tracking="wide">
              {entry.relationship}
            </Meta>
            <p className="mt-[8px] font-display text-[30px] leading-[1.06] md:text-[38px]">
              {entry.name}
            </p>
            {entry.verification === "verified" ? null : (
              <Meta className="mt-[8px] block text-smoke" size="sm">
                Relationship to be confirmed
              </Meta>
            )}
          </StaggerItem>
        ))}
      </Stagger>

      <Text className="mt-[24px] max-w-[80ch] text-smoke" size="xs">
        {collaborationDisclaimer}
      </Text>
    </Section>
  );
}
