import { Section } from "@/components/layout/Section";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { PullQuote } from "@/components/ui/PullQuote";
import { Text } from "@/components/ui/Text";
import { quotes as placeholderQuotes } from "@/data/artists";
import type { PageContent } from "@/content/pages";
import { homePageDefaults } from "@/content/pages/defaults";
import type { Quote } from "@/data/types";
import { stagger } from "@/motion/config";
import { Reveal } from "@/motion/Reveal";
import { Stagger, StaggerItem } from "@/motion/Stagger";

/**
 * The two media frames and the marketing blurb (`partnershipContent`) have no
 * matching CMS field — the schema models artist biography paragraphs and a
 * portrait per profile, not a homepage teaser image pair — so they stay
 * placeholder content. Only the pull quote is CMS-sourced.
 */
export function Partnership({
  quote = placeholderQuotes[0],
  content = homePageDefaults.partnership,
}: {
  quote?: Quote;
  content?: PageContent<"homePage">["partnership"];
}) {
  // The design is a fixed pair; pad from the built-in frames if fewer are set.
  const [first, second] = [...content.media, ...homePageDefaults.partnership.media];

  return (
    <Section spacing="xl" tone="sleeve">
      <div className="grid grid-cols-1 items-center gap-[32px] lg:grid-cols-2 lg:gap-[64px]">
        <Stagger className="grid grid-cols-2 gap-[18px]" step={stagger.loose}>
          <StaggerItem variant="scaleIn">
            <PlaceholderMedia media={first} />
          </StaggerItem>
          {/* The offset on the second frame is the design's; it collapses with
              the columns only if the pair ever stacks. */}
          <StaggerItem className="mt-[36px]" variant="scaleIn">
            <PlaceholderMedia media={second} />
          </StaggerItem>
        </Stagger>

        <Reveal delay={0.08}>
          <Eyebrow tone="light">{content.eyebrow}</Eyebrow>
          <Heading as="h2" className="mt-[14px]" size="section">
            {content.title}
          </Heading>
          <Text className="mt-[24px] max-w-[50ch] text-ink-soft" size="lg">
            {content.body}
          </Text>
          <PullQuote
            attribution={quote.attribution}
            className="mt-[30px]"
            quote={quote.text}
          />
          <div className="mt-[30px]">
            <Button href={content.cta.href} size="lg" variant="outline">
              {content.cta.label}
            </Button>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}
