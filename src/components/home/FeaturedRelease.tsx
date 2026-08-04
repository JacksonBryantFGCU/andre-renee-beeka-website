import { Section } from "@/components/layout/Section";
import { AlbumArt } from "@/components/media/AlbumArt";
import { Button } from "@/components/ui/Button";
import { DonationDisclosure } from "@/components/ui/DonationDisclosure";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import { featuredAlbum } from "@/data/albums";
import { getDonationCommitment } from "@/data/donations";
import { featuredContent } from "@/data/home";

export function FeaturedRelease() {
  const commitment = getDonationCommitment(featuredAlbum.donationCommitmentId);
  const purchaseEnabled = featuredAlbum.purchase.kind === "external";

  return (
    <Section spacing="xl" tone="sleeve">
      <div className="grid grid-cols-1 items-start gap-[32px] lg:grid-cols-[430px_1fr] lg:gap-[64px]">
        <AlbumArt
          caption={featuredContent.artworkCaption}
          cover={featuredAlbum.cover}
        />

        <div>
          <Eyebrow tone="light">{featuredContent.eyebrow}</Eyebrow>

          <Heading as="h2" className="mt-[14px]" size="sectionLg">
            {featuredAlbum.title}
          </Heading>

          <Meta className="mt-[12px] block text-graphite" size="base">
            {featuredContent.meta}
          </Meta>

          <Text className="mt-[24px] max-w-[54ch] text-ink-soft" size="intro">
            {featuredContent.description}
          </Text>

          <div className="mt-[32px] flex flex-wrap items-center gap-[14px]">
            {purchaseEnabled && featuredAlbum.purchase.href ? (
              <Button external href={featuredAlbum.purchase.href} size="lg">
                Buy Album
              </Button>
            ) : (
              <Button disabled size="lg">
                Buy Album
              </Button>
            )}
            <Button href={`/albums/${featuredAlbum.slug}`} size="lg" variant="outline">
              View Album
            </Button>
          </div>

          {purchaseEnabled ? null : (
            <Meta className="mt-[12px] block text-graphite" size="sm">
              {featuredAlbum.purchase.note}
            </Meta>
          )}

          {commitment ? (
            <DonationDisclosure className="mt-[32px]" commitment={commitment} />
          ) : null}
        </div>
      </div>
    </Section>
  );
}
