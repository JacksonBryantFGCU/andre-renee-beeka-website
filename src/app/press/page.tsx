import type { Metadata } from "next";
import { StoryCard } from "@/components/editorial/StoryCard";
import { Section } from "@/components/layout/Section";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import { pressIntro, pressItems } from "@/data/press";
import { siteSettings } from "@/data/site";

export const metadata: Metadata = {
  // Absolute so the root layout's "— {site name}" template is not appended on
  // top of the name already in this title.
  title: { absolute: `Press & Stories | ${siteSettings.name}` },
  description:
    "Session notes and news written by Andre and Renee Beeka, alongside interviews, reviews, and listings published elsewhere.",
};

/**
 * /press — every entry from the centralized press data.
 *
 * The approved design shows this content as a plain grid with no category
 * controls, so none are added here just because the data models categories.
 *
 * Link behaviour lives in StoryCard and is driven by the data: no entry has a
 * live URL yet, so every card renders inert. There is no `/press/[slug]` route
 * in this phase and none is linked to.
 */
export default function PressPage() {
  return (
    <>
      <Section spacing="sm" tone="black">
        <Eyebrow tone="dark">{pressIntro.eyebrow}</Eyebrow>
        <Heading as="h1" className="mt-[14px] max-w-[18ch]" size="pageSm">
          {pressIntro.title}
        </Heading>
        <Text className="mt-[20px] max-w-[58ch] text-smoke" size="intro">
          {pressIntro.body}
        </Text>
      </Section>

      <Section
        innerClassName="pt-[56px] pb-[96px]"
        spacing="none"
        tone="sleeve"
      >
        <div className="flex flex-wrap items-end justify-between gap-[20px] border-b-2 border-ink pb-[20px]">
          <h2 className="sr-only">All entries</h2>
          <Meta className="text-graphite" size="sm">
            {pressIntro.note}
          </Meta>
        </div>

        <div className="mt-[34px] grid grid-cols-1 gap-[24px] md:grid-cols-2 lg:grid-cols-3 lg:gap-y-[52px] lg:gap-x-[34px]">
          {pressItems.map((item) => (
            <StoryCard item={item} key={item.id} />
          ))}
        </div>
      </Section>
    </>
  );
}
