import type { Metadata } from "next";
import { Section } from "@/components/layout/Section";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import { getCollaborations } from "@/content";
import { getPageContent } from "@/content/pages";
import { cn } from "@/lib/cn";
import { Reveal } from "@/motion/Reveal";
import { routeMetadata } from "@/seo/route-metadata";

export async function generateMetadata(): Promise<Metadata> {
  // Deliberately generic: no musician is named in metadata, because their
  // relationships may still be unconfirmed.
  const content = await getPageContent("artistsPage");
  return routeMetadata({ description: content.seo.description, path: "/artists" });
}

/**
 * /artists: the musicians Andre and Renee have worked with, each with a
 * photograph, a bio, and articles. Entries come from Studio → Artists.
 *
 * These are real public figures, so an unverified entry always carries the
 * "to be confirmed" label. Photos, bios, and articles that have not been
 * added yet are simply left out.
 */
export default async function ArtistsPage() {
  const [content, artists] = await Promise.all([
    getPageContent("artistsPage"),
    getCollaborations(),
  ]);
  const { list } = content;

  return (
    <>
      <Section innerClassName="pt-[64px] pb-[56px]" spacing="none" tone="black">
        <Reveal onMount variant="rise">
          <Eyebrow tone="dark">{content.hero.eyebrow}</Eyebrow>
          <Heading as="h1" className="mt-[14px]" size="page">
            {content.hero.title}
          </Heading>
        </Reveal>
        <Reveal delay={0.1} onMount>
          <Text className="mt-[20px] max-w-[58ch] text-smoke" size="intro">
            {content.hero.body}
          </Text>
        </Reveal>
      </Section>

      <Section spacing="md" tone="sleeve">
        <ul className="m-0 list-none p-0">
          {artists.map((artist) => {
            const { bio = [], article = [], articleLinks = [] } = artist;

            return (
              <li
                className={cn(
                  "grid grid-cols-1 gap-[24px] border-b border-sand py-[36px] first:pt-0",
                  artist.image && "md:grid-cols-[260px_1fr] md:gap-[40px] lg:grid-cols-[340px_1fr]",
                )}
                key={artist.id}
              >
                {artist.image ? (
                  <PlaceholderMedia
                    className="self-start"
                    media={artist.image}
                    sizes="(max-width: 760px) 100vw, 340px"
                  />
                ) : null}

                <div>
                  <Heading as="h2" size="sectionSm">
                    {artist.name}
                  </Heading>
                  <Meta className="mt-[10px] block text-graphite" size="base">
                    {artist.relationship}
                    {artist.verification === "verified" ? null : ` · ${list.pendingLabel}`}
                    {artist.era ? ` · ${artist.era}` : null}
                  </Meta>
                  {artist.description ? (
                    <Text className="mt-[16px] max-w-[62ch] text-ink-soft" size="base">
                      {artist.description}
                    </Text>
                  ) : null}

                  {bio.map((paragraph, index) => (
                    <Text className="mt-[16px] max-w-[66ch] text-ink-soft" key={index} size="base">
                      {paragraph}
                    </Text>
                  ))}

                  {article.length > 0 ? (
                    <details className="mt-[20px]">
                      <summary className="w-fit cursor-pointer font-semibold text-denim underline underline-offset-4">
                        {list.readLabel}
                        <span className="sr-only">: {artist.name}</span>
                      </summary>
                      {article.map((paragraph, index) => (
                        <Text className="mt-[16px] max-w-[66ch] text-ink-soft" key={index} size="base">
                          {paragraph}
                        </Text>
                      ))}
                    </details>
                  ) : null}

                  {articleLinks.length > 0 ? (
                    <ul className="mt-[20px] mb-0 flex list-none flex-col gap-[10px] p-0">
                      {articleLinks.map((link, index) => (
                        <li key={index}>
                          <a
                            className="font-semibold text-denim underline underline-offset-4"
                            href={link.url}
                            rel="noopener noreferrer"
                            target="_blank"
                          >
                            {link.title ?? list.externalLabel}
                            <span aria-hidden="true"> ↗</span>
                            <span className="sr-only">
                              {" "}
                              about {artist.name} (opens in a new tab)
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>

        {artists.some((artist) => artist.verification !== "verified") ? (
          <Text className="mt-[28px] mb-0 max-w-[66ch] text-graphite" size="sm">
            {list.note}
          </Text>
        ) : null}
      </Section>
    </>
  );
}
