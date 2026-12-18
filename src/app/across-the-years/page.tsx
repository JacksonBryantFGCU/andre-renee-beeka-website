import type { Metadata } from "next";
import { getPageContent } from "@/content/pages";
import { Section } from "@/components/layout/Section";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import { EditorialNote } from "@/components/ui/EditorialNote";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import { getCollaborations } from "@/content";
import { yearsArchiveSection } from "@/data/collaborations";
import { stagger } from "@/motion/config";
import { Reveal } from "@/motion/Reveal";
import { Stagger, StaggerItem } from "@/motion/Stagger";
import { TimelineRail } from "@/motion/TimelineRail";
import { routeMetadata } from "@/seo/route-metadata";

export async function generateMetadata(): Promise<Metadata> {
  // Deliberately generic: no collaborator name appears in metadata, because
  // none of the relationships has been confirmed. No structured data either,
  // and no social image — see src/seo/structured-data.ts.
  const content = await getPageContent("yearsPage");
  return routeMetadata({ description: content.seo.description, path: "/across-the-years" });
}

/**
 * /across-the-years — the approved v3 archive page.
 *
 * This page carries the site's highest factual risk. A relationship only
 * ever reads as settled fact when the source entry is both verified and has
 * a confirmed (non-"unconfirmed") relationship type; every other entry keeps
 * the "to be confirmed" wording rather than presenting the relationship verb
 * as a standalone claim. The editorial note is not optional furniture.
 *
 * Road-case imagery stays placeholder-only: the schema has no distinct
 * "archival ephemera" media type separate from the general gallery, and the
 * approved layout expects exactly four square frames.
 */
export default async function AcrossTheYearsPage() {
  const content = await getPageContent("yearsPage");
  const collaborations = await getCollaborations();

  return (
    <>
      <Section
        innerClassName="pt-[64px] pb-[72px] grid grid-cols-1 items-end gap-[32px] lg:grid-cols-[1.1fr_0.9fr] lg:gap-[56px]"
        spacing="none"
        tone="black"
      >
        <div>
          <Reveal onMount variant="rise">
            <Eyebrow tone="dark">{content.hero.eyebrow}</Eyebrow>
            <Heading as="h1" className="mt-[16px] max-w-[14ch]" size="archive">
              {content.hero.title}
            </Heading>
          </Reveal>
          <Reveal delay={0.12} onMount>
            <Text className="mt-[24px] max-w-[52ch] text-smoke" size="intro">
              {content.hero.body}
            </Text>
          </Reveal>
        </div>
        {/* Transform-only: this image carries `priority` and must not start
            below full opacity. Same rule as every other hero on the site. */}
        <Reveal as="figure" className="m-0" delay={0.06} onMount variant="rise">
          <PlaceholderMedia
            captionPlacement="scrim"
            media={content.hero.media}
            priority
          />
        </Reveal>
      </Section>

      <Section spacing="md" tone="teal">
        <Reveal className="flex flex-wrap items-baseline gap-[20px] border-b border-signal-teal/50 pb-[18px]">
          <Heading as="h2" size="sectionSm">
            {content.archive.title}
          </Heading>
          <Meta className="text-signal-teal" size="base" tracking="wide">
            {content.archive.status}
          </Meta>
        </Reveal>

        {/* Three columns from 1000px up. Below that each row reflows into a
            stacked block rather than squeezing long names into a narrow column.

            The rail and the stagger are the shape this page will keep once the
            clients' Drive arrives and the archive is grouped by decade: each
            decade becomes a `Reveal`ed heading with its own `Stagger` of rows
            inside the same `TimelineRail`, and nothing here has to change to
            accommodate it. No decade content is invented in the meantime. */}
        <TimelineRail>
          <Stagger as="ol" className="m-0 list-none p-0" step={stagger.tight}>
            {collaborations.map((entry) => (
              <StaggerItem
                as="li"
                className="grid grid-cols-1 items-baseline gap-[8px] border-b border-cream/16 py-[26px] lg:grid-cols-[120px_1fr_260px] lg:gap-[28px]"
                key={entry.id}
              >
                <Meta
                  className="block text-signal-teal"
                  size="xl"
                  tracking="tight"
                >
                  <span className="sr-only">
                    {yearsArchiveSection.columns.era}:{" "}
                  </span>
                  {entry.era}
                </Meta>
                <p className="m-0 font-display text-[30px] leading-[1.02] break-words md:text-[38px] lg:text-[44px]">
                  {entry.name}
                </p>
                <Meta className="block text-smoke" size="lg">
                  <span className="sr-only">
                    {yearsArchiveSection.columns.relationship}:{" "}
                  </span>
                  {entry.relationship}
                  {entry.verification === "verified" ? null : (
                    <> · {content.archive.pendingLabel}</>
                  )}
                </Meta>
              </StaggerItem>
            ))}
          </Stagger>
        </TimelineRail>

        <EditorialNote className="mt-[34px]">
          {content.archive.editorialNote}
        </EditorialNote>
      </Section>

      <Section spacing="md" tone="sleeve">
        <Reveal>
          <Heading as="h2" className="mb-[8px]" size="sectionSm">
            {content.roadCase.title}
          </Heading>
          <Meta className="mb-[30px] block text-graphite" size="base">
            {content.roadCase.subtitle}
          </Meta>
        </Reveal>

        <Stagger className="grid grid-cols-1 gap-[20px] md:grid-cols-2 lg:grid-cols-4">
          {content.roadCase.images.map((media, index) => (
            <StaggerItem as="figure" className="m-0" key={index} variant="scaleIn">
              <PlaceholderMedia captionPlacement="solid" media={media} />
            </StaggerItem>
          ))}
        </Stagger>
      </Section>
    </>
  );
}
