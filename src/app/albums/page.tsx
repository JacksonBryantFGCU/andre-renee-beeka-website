import type { Metadata } from "next";
import { AlbumCard } from "@/components/album/AlbumCard";
import { Section } from "@/components/layout/Section";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import { getAlbums, getSiteSettings } from "@/content";
import { catalogIntro } from "@/data/albums";

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getSiteSettings();

  return {
    title: "Music",
    description: `The complete catalogue of releases by ${settings.name}, sold directly by the artists.`,
  };
}

export default async function AlbumsPage() {
  const albums = await getAlbums();

  return (
    <>
      <Section spacing="sm" tone="black">
        <Eyebrow tone="dark">{catalogIntro.eyebrow}</Eyebrow>
        <Heading as="h1" className="mt-[14px]" size="pageSm">
          {catalogIntro.title}
        </Heading>
        <Text className="mt-[20px] max-w-[56ch] text-smoke" size="intro">
          {catalogIntro.body}
        </Text>
        {catalogIntro.verification === "unverified" ? (
          <Meta className="mt-[16px] block text-smoke" size="xs">
            Shipping and delivery terms are placeholder copy pending confirmation
          </Meta>
        ) : null}
      </Section>

      <Section
        innerClassName="pt-[56px] pb-[96px]"
        spacing="none"
        tone="sleeve"
      >
        <div className="grid grid-cols-1 gap-[34px] md:grid-cols-2 lg:grid-cols-3 lg:gap-y-[52px] lg:gap-x-[34px]">
          {albums.map((album) => (
            <AlbumCard album={album} key={album.id} />
          ))}
        </div>
      </Section>
    </>
  );
}
