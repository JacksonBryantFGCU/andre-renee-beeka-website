import { Section } from "@/components/layout/Section";
import { Button } from "@/components/ui/Button";
import { DonationDisclosure } from "@/components/ui/DonationDisclosure";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import type { PageContent } from "@/content/pages";
import { homePageDefaults } from "@/content/pages/defaults";
import type { Album } from "@/data/types";
import { Reveal } from "@/motion/Reveal";
import { FlipCover } from "./FlipCover";

/**
 * The featured album, with a cover that flips to show its contributors.
 *
 * The buy button is disabled, with a note, until the album can be bought.
 */
export function FeaturedRelease({
  album,
  content = homePageDefaults.featuredRelease,
}: {
  album: Album;
  content?: PageContent<"homePage">["featuredRelease"];
}) {
  const commitment = album.donationCommitment;
  const purchaseEnabled = album.purchase.kind === "external";

  return (
    <Section spacing="xl" tone="sleeve">
      <div className="grid grid-cols-1 items-start gap-[32px] lg:grid-cols-[430px_1fr] lg:gap-[64px]">
        <Reveal variant="scaleIn">
          <FlipCover
            contributors={album.contributors ?? []}
            cover={album.cover}
            labels={{
              flip: content.flipLabel,
              heading: content.contributorsHeading,
              pending: content.contributorsPending,
              back: content.flipBackLabel,
            }}
            sizes="(max-width: 1000px) 100vw, 430px"
            title={album.title}
          />
        </Reveal>

        <Reveal delay={0.08}>
          <Eyebrow tone="light">{content.eyebrow}</Eyebrow>

          <Heading as="h2" className="mt-[14px]" size="sectionLg">
            {album.title}
          </Heading>

          <Meta className="mt-[12px] block text-graphite" size="base">
            {album.year} · {album.tracks.length > 0 ? `${album.tracks.length} tracks · ` : ""}
            {album.formatSummary}
          </Meta>

          <Text className="mt-[24px] max-w-[54ch] text-ink-soft" size="intro">
            {album.description || content.description}
          </Text>

          <div className="mt-[32px] flex flex-wrap items-center gap-[14px]">
            {purchaseEnabled && album.purchase.href ? (
              <Button external href={album.purchase.href} size="lg">
                {content.buyLabel}
              </Button>
            ) : (
              <Button disabled size="lg">
                {content.buyLabel}
              </Button>
            )}
            <Button href={`/albums/${album.slug}`} size="lg" variant="outline">
              {content.viewLabel}
            </Button>
          </div>

          {purchaseEnabled ? null : (
            <Meta className="mt-[12px] block text-graphite" size="sm">
              {album.purchase.note}
            </Meta>
          )}

          {commitment ? (
            <DonationDisclosure className="mt-[32px]" commitment={commitment} />
          ) : null}
        </Reveal>
      </div>
    </Section>
  );
}
