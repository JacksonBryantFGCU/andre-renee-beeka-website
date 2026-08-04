import { Section } from "@/components/layout/Section";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Text } from "@/components/ui/Text";
import { siteSettings } from "@/data/site";

/**
 * Placeholder home page.
 *
 * The full home page arrives in a later phase. This holding page exists so the
 * shell, tokens, and primitives can be seen in place without shipping the
 * Next.js starter content.
 */
export default function HomePage() {
  return (
    <Section spacing="xl" tone="blue">
      <Eyebrow tone="dark" withRule>
        Design system in progress
      </Eyebrow>
      <Heading as="h1" className="mt-[26px] max-w-[15ch]" size="hero">
        Decades of rhythm. One continuing story.
      </Heading>
      <Text className="mt-[28px] max-w-[50ch] text-cream-dim" size="lede">
        {siteSettings.description}
      </Text>
      <div className="mt-[38px] flex flex-wrap gap-[14px]">
        <Button href="/design-system" size="xl" variant="primaryOnDark">
          View the design system
        </Button>
      </div>
    </Section>
  );
}
