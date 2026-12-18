import type { Metadata } from "next";
import { getPageContent } from "@/content/pages";
import { catalogIntro } from "@/data/albums";
import { AlbumCard } from "@/components/album/AlbumCard";
import { Section } from "@/components/layout/Section";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import { getAlbums } from "@/content";
import { Reveal } from "@/motion/Reveal";
import { Stagger, StaggerItem } from "@/motion/Stagger";
import { buildRouteMetadata } from "@/seo/metadata";
import { getSeoContext } from "@/seo/route-metadata";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoContext();

  return buildRouteMetadata(seo, {
    description: `The complete catalogue of releases by ${seo.siteName}, sold directly by the artists.`,
    path: "/albums",
  });
}

export default async function AlbumsPage() {
  const content = await getPageContent("musicPage");
  // Shipping terms stay flagged as unconfirmed until that is changed in code.
  const catalogVerification = catalogIntro.verification;
  const albums = await getAlbums();

  return (
    <>
      <Section spacing="sm" tone="black">
        <Reveal onMount variant="rise">
          <Eyebrow tone="dark">{content.catalog.eyebrow}</Eyebrow>
          <Heading as="h1" className="mt-[14px]" size="pageSm">
            {content.catalog.title}
          </Heading>
        </Reveal>
        <Reveal delay={0.1} onMount>
          <Text className="mt-[20px] max-w-[56ch] text-smoke" size="intro">
            {content.catalog.body}
          </Text>
          {catalogVerification === "unverified" ? (
            <Meta className="mt-[16px] block text-smoke" size="xs">
              {content.catalog.shippingNote}
            </Meta>
          ) : null}
        </Reveal>
      </Section>

      <Section
        innerClassName="pt-[56px] pb-[96px]"
        spacing="none"
        tone="sleeve"
      >
        {/* `h-full` on each item keeps the card stretched to the row height,
            which is what the card's `mt-auto` price row aligns against. */}
        <Stagger className="grid grid-cols-1 gap-[34px] md:grid-cols-2 lg:grid-cols-3 lg:gap-y-[52px] lg:gap-x-[34px]">
          {albums.map((album) => (
            <StaggerItem className="h-full" key={album.id}>
              <AlbumCard album={album} viewLabel={content.catalog.viewLabel} />
            </StaggerItem>
          ))}
        </Stagger>
      </Section>
    </>
  );
}
