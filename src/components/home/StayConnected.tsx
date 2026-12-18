import { Section } from "@/components/layout/Section";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Text } from "@/components/ui/Text";
import type { PageContent } from "@/content/pages";
import { homePageDefaults } from "@/content/pages/defaults";
import { Reveal } from "@/motion/Reveal";

/**
 * Closing section. Keeps the approved Midnight Stage Blue ending, but sends
 * people to real destinations instead of collecting an email address.
 */
export function StayConnected({
  content = homePageDefaults.stayConnected,
}: {
  content?: PageContent<"homePage">["stayConnected"];
}) {
  return (
    <Section
      innerClassName="text-center"
      spacing="lg"
      tone="blue"
      width="narrow"
    >
      <Reveal>
        <Eyebrow tone="dark">{content.eyebrow}</Eyebrow>

        <Heading as="h2" className="mt-[14px]" size="section">
          {content.title}
        </Heading>

        <Text className="mx-auto mt-[20px] max-w-[54ch] text-cream-dim" size="intro">
          {content.body}
        </Text>
      </Reveal>

      <Reveal
        className="mt-[38px] flex flex-col flex-wrap items-center justify-center gap-[14px] md:flex-row"
        delay={0.1}
      >
        <Button
          href={content.primaryCta.href}
          size="xl"
          variant="primaryOnDark"
        >
          {content.primaryCta.label}
        </Button>
        <Button
          href={content.secondaryCta.href}
          size="xl"
          variant="outlineOnDark"
        >
          {content.secondaryCta.label}
        </Button>
      </Reveal>
    </Section>
  );
}
