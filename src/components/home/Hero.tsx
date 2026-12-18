import { Container } from "@/components/layout/Container";
import { MediaCaption, PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import type { PageContent } from "@/content/pages";
import { homePageDefaults } from "@/content/pages/defaults";
import { Parallax } from "@/motion/Parallax";
import { Reveal } from "@/motion/Reveal";

/**
 * Split hero on Midnight Stage Blue: copy left, full-height media right.
 * Below 1000px the two halves stack, copy first.
 *
 * Motion here is deliberately asymmetric, because the two halves have
 * different constraints:
 *
 *  - The eyebrow and the H1 use `rise`, which moves them without ever dropping
 *    their opacity. Either can be the Largest Contentful Paint on a narrow
 *    screen, and an element that fades in cannot be LCP until the fade ends.
 *  - The media has no entrance at all. It is the likeliest LCP element on
 *    desktop and carries `priority`, so nothing may stand between it and the
 *    first paint. Its only motion is a bounded scroll-linked drift, which is a
 *    transform and does not affect when it paints.
 *  - Everything below the headline fades up on a short cascade. The CTAs are
 *    in the document and clickable from the first frame regardless.
 *
 * The whole sequence is under a second, and under `prefers-reduced-motion`
 * none of it runs — the hero renders exactly as it did before this phase.
 */
export function Hero({ content = homePageDefaults.hero }: { content?: PageContent<"homePage">["hero"] }) {
  return (
    <section className="overflow-hidden bg-stage-blue text-cream">
      <Container className="grid grid-cols-1 items-stretch gap-0 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="py-[64px] lg:py-0 lg:pt-[92px] lg:pr-[48px] lg:pb-[96px]">
          <Reveal onMount variant="rise">
            <Eyebrow tone="dark" withRule>
              {content.eyebrow}
            </Eyebrow>
          </Reveal>

          <Reveal delay={0.06} onMount variant="rise">
            <Heading as="h1" className="mt-[26px] max-w-[15ch]" size="hero">
              {content.headline}
            </Heading>
          </Reveal>

          <Reveal delay={0.12} onMount>
            <Text className="mt-[28px] max-w-[50ch] text-cream-dim" size="lede">
              {content.lede}
            </Text>
          </Reveal>

          <Reveal className="mt-[38px] flex flex-wrap gap-[14px]" delay={0.18} onMount>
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

          <Reveal delay={0.26} onMount>
            <dl className="mt-[52px] flex flex-wrap gap-[32px] border-t border-signal-teal/40 pt-[24px]">
              {content.stats.map((stat) => (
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
          </Reveal>
        </div>

        <figure className="relative m-0 min-h-[640px] lg:h-full">
          <Parallax className="absolute inset-0">
            <PlaceholderMedia
              className="h-full w-full"
              media={content.media}
              priority
              ratio="4/5"
              sizes="(max-width: 1000px) 100vw, 50vw"
            />
          </Parallax>
          {/* Outside the moving layer on purpose: anchored to the bottom of
              the frame, it would drift out of the clip and be cut off. */}
          <MediaCaption media={content.media} placement="scrim" />
        </figure>
      </Container>
    </section>
  );
}
