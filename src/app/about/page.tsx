import type { Metadata } from "next";
import { getPageContent } from "@/content/pages";
import { partnershipBiography as builtInBiography } from "@/data/artists";
import { StoryCard } from "@/components/editorial/StoryCard";
import { Section } from "@/components/layout/Section";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { PullQuote } from "@/components/ui/PullQuote";
import { Text } from "@/components/ui/Text";
import { TextLink } from "@/components/ui/TextLink";
import {
  getArtists,
  getFeaturedPressEntries,
  getPartnershipBiography,
  getQuotes,
} from "@/content";
import { stagger } from "@/motion/config";
import { Reveal } from "@/motion/Reveal";
import { Stagger, StaggerItem } from "@/motion/Stagger";
import { routeMetadata } from "@/seo/route-metadata";

export async function generateMetadata(): Promise<Metadata> {
  const content = await getPageContent("aboutPage");
  return routeMetadata({ description: content.seo.description, path: "/about" });
}

/**
 * /about — the approved v3 Story page.
 *
 * Section order and tone follow the export: midnight blue hero → sleeve cream
 * biography → archive teal feature quote → sleeve cream press preview.
 *
 * Biographical content is CMS-sourced when available and falls back to
 * placeholder copy otherwise; the unverified markers carried in the data are
 * rendered, not filtered out, whichever source supplied them.
 */
export default async function AboutPage() {
  const content = await getPageContent("aboutPage");
  const [artists, partnershipBiography, quotes, pressItems] = await Promise.all([
    getArtists(),
    getPartnershipBiography(),
    getQuotes(),
    getFeaturedPressEntries(),
  ]);
  const featureQuote = quotes[1] ?? quotes[0];
  // A duo artist profile in Studio wins; otherwise the paragraphs come from
  // Pages → Our Story page (which itself falls back to the built-in copy).
  const biographyParagraphs =
    partnershipBiography === builtInBiography ? content.biography.paragraphs : partnershipBiography;

  return (
    <>
      <Section
        innerClassName="pt-[64px] pb-[76px] grid grid-cols-1 items-end gap-[32px] lg:grid-cols-[1.1fr_0.9fr] lg:gap-[56px]"
        spacing="none"
        tone="blue"
      >
        <div>
          {/* Transform-only, like the home hero: this H1 is an LCP candidate
              and must paint at full opacity immediately. */}
          <Reveal onMount variant="rise">
            <Eyebrow tone="dark">{content.hero.eyebrow}</Eyebrow>
            <Heading as="h1" className="mt-[16px] max-w-[15ch]" size="page">
              {content.hero.headline}
            </Heading>
          </Reveal>
          <Reveal delay={0.12} onMount>
            <Text className="mt-[24px] max-w-[52ch] text-cream-dim" size="intro">
              {content.hero.lede}
            </Text>
          </Reveal>
        </div>
        {/* Transform-only for the same reason as the headline: this portrait
            carries `priority` and is the other LCP candidate on the page, so
            it must never start below full opacity. */}
        <Reveal as="figure" className="m-0" delay={0.06} onMount variant="rise">
          <PlaceholderMedia
            captionPlacement="scrim"
            media={content.hero.media}
            priority
          />
        </Reveal>
      </Section>

      <Section
        innerClassName="grid grid-cols-1 gap-[40px] lg:grid-cols-2 lg:gap-[56px]"
        spacing="lg"
        tone="sleeve"
      >
        {/* The biography reveals as one block. Animating it paragraph by
            paragraph would make a long read arrive in instalments. */}
        <Reveal>
          <h2 className="sr-only">{content.biography.heading}</h2>
          {biographyParagraphs.map((paragraph) => (
            <Text
              className="mb-[20px] max-w-[62ch] text-ink-soft last:mb-0"
              key={paragraph.slice(0, 32)}
              size="lg"
            >
              {paragraph}
            </Text>
          ))}
          <Meta className="mt-[24px] block text-graphite" size="sm">
            {content.biography.note}
          </Meta>
        </Reveal>

        {/* Paired 4:5 portraits. The second frame is offset from 1000px up,
            matching the export; the offset is dropped when they stack. */}
        <Stagger className="grid grid-cols-1 gap-[20px] md:grid-cols-2" step={stagger.loose}>
          {artists.map((artist, index) => (
            <StaggerItem as="figure" className="m-0" key={artist.id} variant="scaleIn">
              <PlaceholderMedia
                captionPlacement="solid"
                className={index === 1 ? "lg:mt-[34px]" : undefined}
                media={artist.portrait}
              />
              {/* The frame's caption bar already names each artist and their
                  credit, so the heading is for structure only. */}
              <h3 className="sr-only">
                {artist.name} — {artist.role}
              </h3>
              {artist.verification === "unverified" ? (
                <Meta className="mt-[10px] block text-graphite" size="xs">
                  {content.biography.roleNote}
                </Meta>
              ) : null}
            </StaggerItem>
          ))}
        </Stagger>
      </Section>

      <Section spacing="md" tone="teal" width="quote">
        <Reveal>
          <PullQuote
            attribution={featureQuote.attribution}
            quote={featureQuote.text}
            variant="feature"
          />
        </Reveal>
      </Section>

      <Section spacing="lg" tone="sleeve">
        <Reveal className="flex flex-wrap items-end justify-between gap-[20px] border-b-2 border-ink pb-[20px]">
          <Heading as="h2" size="sectionMd">
            {content.press.title}
          </Heading>
          <TextLink
            className="border-b border-denim pb-[6px] text-[16px] font-semibold"
            href={content.press.cta.href}
          >
            {content.press.cta.label}
          </TextLink>
        </Reveal>
        <Meta className="mt-[14px] block text-graphite" size="sm">
          {content.press.note}
        </Meta>

        <Stagger className="mt-[34px] grid grid-cols-1 gap-[24px] md:grid-cols-2 lg:grid-cols-3 lg:gap-[34px]">
          {pressItems.map((item) => (
            <StaggerItem className="h-full" key={item.id}>
              <StoryCard item={item} unavailableLabel={content.press.unavailableLabel} />
            </StaggerItem>
          ))}
        </Stagger>
      </Section>
    </>
  );
}
