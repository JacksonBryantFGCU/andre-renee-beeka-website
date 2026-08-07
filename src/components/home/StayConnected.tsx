import { Section } from "@/components/layout/Section";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Text } from "@/components/ui/Text";
import { stayConnectedContent } from "@/data/home";
import { Reveal } from "@/motion/Reveal";

/**
 * Closing section. Keeps the approved Midnight Stage Blue ending, but sends
 * people to real destinations instead of collecting an email address.
 */
export function StayConnected() {
  return (
    <Section
      innerClassName="text-center"
      spacing="lg"
      tone="blue"
      width="narrow"
    >
      <Reveal>
        <Eyebrow tone="dark">{stayConnectedContent.eyebrow}</Eyebrow>

        <Heading as="h2" className="mt-[14px]" size="section">
          {stayConnectedContent.title}
        </Heading>

        <Text className="mx-auto mt-[20px] max-w-[54ch] text-cream-dim" size="intro">
          {stayConnectedContent.body}
        </Text>
      </Reveal>

      <Reveal
        className="mt-[38px] flex flex-col flex-wrap items-center justify-center gap-[14px] md:flex-row"
        delay={0.1}
      >
        <Button
          href={stayConnectedContent.primaryCta.href}
          size="xl"
          variant="primaryOnDark"
        >
          {stayConnectedContent.primaryCta.label}
        </Button>
        <Button
          href={stayConnectedContent.secondaryCta.href}
          size="xl"
          variant="outlineOnDark"
        >
          {stayConnectedContent.secondaryCta.label}
        </Button>
      </Reveal>
    </Section>
  );
}
