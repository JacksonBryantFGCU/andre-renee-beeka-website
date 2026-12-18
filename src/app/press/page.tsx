import type { Metadata } from "next";
import { getPageContent } from "@/content/pages";
import { StoryCard } from "@/components/editorial/StoryCard";
import { Section } from "@/components/layout/Section";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import { getPressEntries } from "@/content";
import { Reveal } from "@/motion/Reveal";
import { Stagger, StaggerItem } from "@/motion/Stagger";
import { routeMetadata } from "@/seo/route-metadata";

export async function generateMetadata(): Promise<Metadata> {
  return routeMetadata({
    description:
      "Session notes and news written by Andre and Renee Beeka, alongside interviews, reviews, and listings published elsewhere.",
    path: "/press",
  });
}

/**
 * /press — every entry from Sanity's `pressEntry` documents (falls back to
 * the placeholder list wholesale when Sanity is unconfigured or empty).
 *
 * The approved design shows this content as a plain grid with no category
 * controls, so none are added here just because the data models categories.
 *
 * Link behaviour lives in StoryCard and is driven by the data: an entry
 * without a live, verified URL renders inert. There is no `/press/[slug]`
 * route in this phase and none is linked to; internally authored bodies are
 * never rendered as a fake article page.
 */
export default async function PressPage() {
  const content = await getPageContent("pressPage");
  const pressItems = await getPressEntries();

  return (
    <>
      <Section spacing="sm" tone="black">
        <Reveal onMount variant="rise">
          <Eyebrow tone="dark">{content.hero.eyebrow}</Eyebrow>
          <Heading as="h1" className="mt-[14px] max-w-[18ch]" size="pageSm">
            {content.hero.title}
          </Heading>
        </Reveal>
        <Reveal delay={0.1} onMount>
          <Text className="mt-[20px] max-w-[58ch] text-smoke" size="intro">
            {content.hero.body}
          </Text>
        </Reveal>
      </Section>

      <Section
        innerClassName="pt-[56px] pb-[96px]"
        spacing="none"
        tone="sleeve"
      >
        <div className="flex flex-wrap items-end justify-between gap-[20px] border-b-2 border-ink pb-[20px]">
          <h2 className="sr-only">All entries</h2>
          <Meta className="text-graphite" size="sm">
            {content.hero.note}
          </Meta>
        </div>

        <Stagger className="mt-[34px] grid grid-cols-1 gap-[24px] md:grid-cols-2 lg:grid-cols-3 lg:gap-y-[52px] lg:gap-x-[34px]">
          {pressItems.map((item) => (
            <StaggerItem className="h-full" key={item.id}>
              <StoryCard item={item} unavailableLabel={content.cards.unavailableLabel} />
            </StaggerItem>
          ))}
        </Stagger>
      </Section>
    </>
  );
}
