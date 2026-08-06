import type { Metadata } from "next";
import { Section } from "@/components/layout/Section";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import { EditorialNote } from "@/components/ui/EditorialNote";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import { getCollaborations } from "@/content";
import {
  collaborationEditorialNote,
  collaborationPendingLabel,
  yearsArchiveSection,
  yearsIntro,
  yearsMeta,
  yearsRoadCaseSection,
} from "@/data/collaborations";
import { roadCaseImages } from "@/data/gallery";
import { routeMetadata } from "@/seo/route-metadata";

export async function generateMetadata(): Promise<Metadata> {
  // Deliberately generic: no collaborator name appears in metadata, because
  // none of the relationships has been confirmed. No structured data either,
  // and no social image — see src/seo/structured-data.ts.
  return routeMetadata({ description: yearsMeta.description, path: "/across-the-years" });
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
  const collaborations = await getCollaborations();

  return (
    <>
      <Section
        innerClassName="pt-[64px] pb-[72px] grid grid-cols-1 items-end gap-[32px] lg:grid-cols-[1.1fr_0.9fr] lg:gap-[56px]"
        spacing="none"
        tone="black"
      >
        <div>
          <Eyebrow tone="dark">{yearsIntro.eyebrow}</Eyebrow>
          <Heading as="h1" className="mt-[16px] max-w-[14ch]" size="archive">
            {yearsIntro.title}
          </Heading>
          <Text className="mt-[24px] max-w-[52ch] text-smoke" size="intro">
            {yearsIntro.body}
          </Text>
        </div>
        <figure className="m-0">
          <PlaceholderMedia
            captionPlacement="scrim"
            media={yearsIntro.media}
            priority
          />
        </figure>
      </Section>

      <Section spacing="md" tone="teal">
        <div className="flex flex-wrap items-baseline gap-[20px] border-b border-signal-teal/50 pb-[18px]">
          <Heading as="h2" size="sectionSm">
            {yearsArchiveSection.title}
          </Heading>
          <Meta className="text-signal-teal" size="base" tracking="wide">
            {yearsArchiveSection.status}
          </Meta>
        </div>

        {/* Three columns from 1000px up. Below that each row reflows into a
            stacked block rather than squeezing long names into a narrow column. */}
        <ol className="m-0 list-none p-0">
          {collaborations.map((entry) => (
            <li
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
                  <> · {collaborationPendingLabel}</>
                )}
              </Meta>
            </li>
          ))}
        </ol>

        <EditorialNote className="mt-[34px]">
          {collaborationEditorialNote}
        </EditorialNote>
      </Section>

      <Section spacing="md" tone="sleeve">
        <Heading as="h2" className="mb-[8px]" size="sectionSm">
          {yearsRoadCaseSection.title}
        </Heading>
        <Meta className="mb-[30px] block text-graphite" size="base">
          {yearsRoadCaseSection.subtitle}
        </Meta>

        <div className="grid grid-cols-1 gap-[20px] md:grid-cols-2 lg:grid-cols-4">
          {roadCaseImages.map((item) => (
            <figure className="m-0" key={item.id}>
              <PlaceholderMedia captionPlacement="solid" media={item.media} />
            </figure>
          ))}
        </div>
      </Section>
    </>
  );
}
