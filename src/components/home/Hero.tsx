import { Container } from "@/components/layout/Container";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import { heroContent } from "@/data/home";

/**
 * Split hero on Midnight Stage Blue: copy left, full-height media right.
 * Below 1000px the two halves stack, copy first.
 */
export function Hero() {
  return (
    <section className="overflow-hidden bg-stage-blue text-cream">
      <Container className="grid grid-cols-1 items-stretch gap-0 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="py-[64px] lg:py-0 lg:pt-[92px] lg:pr-[48px] lg:pb-[96px]">
          <Eyebrow tone="dark" withRule>
            {heroContent.eyebrow}
          </Eyebrow>

          <Heading as="h1" className="mt-[26px] max-w-[15ch]" size="hero">
            {heroContent.headline}
          </Heading>

          <Text className="mt-[28px] max-w-[50ch] text-cream-dim" size="lede">
            {heroContent.lede}
          </Text>

          <div className="mt-[38px] flex flex-wrap gap-[14px]">
            <Button
              href={heroContent.primaryCta.href}
              size="xl"
              variant="primaryOnDark"
            >
              {heroContent.primaryCta.label}
            </Button>
            <Button
              href={heroContent.secondaryCta.href}
              size="xl"
              variant="outlineOnDark"
            >
              {heroContent.secondaryCta.label}
            </Button>
          </div>

          <dl className="mt-[52px] flex flex-wrap gap-[32px] border-t border-signal-teal/40 pt-[24px]">
            {heroContent.stats.map((stat) => (
              <div key={stat.label}>
                <dt>
                  <Meta className="text-smoke" size="xs" tracking="wide">
                    {stat.label}
                  </Meta>
                </dt>
                <dd className="mt-[4px] ml-0 font-display text-[28px]">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <figure className="relative m-0 min-h-[640px] lg:h-full">
          <PlaceholderMedia
            captionPlacement="scrim"
            className="absolute inset-0 h-full w-full"
            media={heroContent.media}
            priority
            ratio="4/5"
            sizes="(max-width: 1000px) 100vw, 50vw"
          />
        </figure>
      </Container>
    </section>
  );
}
