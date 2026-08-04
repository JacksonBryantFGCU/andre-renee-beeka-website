import { Section } from "@/components/layout/Section";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { PullQuote } from "@/components/ui/PullQuote";
import { Text } from "@/components/ui/Text";
import { quotes } from "@/data/artists";
import { partnershipContent } from "@/data/home";

export function Partnership() {
  const [first, second] = partnershipContent.media;
  const quote = quotes[0];

  return (
    <Section spacing="xl" tone="sleeve">
      <div className="grid grid-cols-1 items-center gap-[32px] lg:grid-cols-2 lg:gap-[64px]">
        <div className="grid grid-cols-2 gap-[18px]">
          <PlaceholderMedia media={first} />
          {/* The offset on the second frame is the design's; it collapses with
              the columns only if the pair ever stacks. */}
          <PlaceholderMedia className="mt-[36px]" media={second} />
        </div>

        <div>
          <Eyebrow tone="light">{partnershipContent.eyebrow}</Eyebrow>
          <Heading as="h2" className="mt-[14px]" size="section">
            {partnershipContent.title}
          </Heading>
          <Text className="mt-[24px] max-w-[50ch] text-ink-soft" size="lg">
            {partnershipContent.body}
          </Text>
          <PullQuote
            attribution={quote.attribution}
            className="mt-[30px]"
            quote={quote.text}
          />
          <div className="mt-[30px]">
            <Button href={partnershipContent.cta.href} size="lg" variant="outline">
              {partnershipContent.cta.label}
            </Button>
          </div>
        </div>
      </div>
    </Section>
  );
}
