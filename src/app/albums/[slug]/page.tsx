import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PurchasePanel } from "@/components/album/PurchasePanel";
import { AlbumCardMini } from "@/components/album/AlbumCardMini";
import { TrackList } from "@/components/album/TrackList";
import { Container } from "@/components/layout/Container";
import { Section } from "@/components/layout/Section";
import { AlbumArt } from "@/components/media/AlbumArt";
import { AvailabilityBadge, CauseBadge } from "@/components/ui/Badge";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { DonationDisclosure } from "@/components/ui/DonationDisclosure";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import { albumCoverNote, totalRuntimeMinutes } from "@/data/albums";
import {
  getAlbumBySlug,
  getAlbumSlugs,
  getRelatedAlbums,
} from "@/content";
import { Reveal } from "@/motion/Reveal";
import { Stagger, StaggerItem } from "@/motion/Stagger";
import { JsonLdScript } from "@/seo/JsonLdScript";
import { buildRouteMetadata } from "@/seo/metadata";
import { getSeoContext } from "@/seo/route-metadata";
import { getMetadataOrigin } from "@/seo/site-url";
import {
  buildBreadcrumbJsonLd,
  buildMusicAlbumJsonLd,
  verifiedImageUrl,
} from "@/seo/structured-data";

/**
 * Static params come from Sanity when configured and populated, and from the
 * placeholder slugs otherwise — `getAlbumSlugs` already implements that
 * fallback. Slugs are deduped so a slug present in both sources (e.g. during
 * a partial migration) never produces a duplicate static path.
 */
export async function generateStaticParams() {
  const slugs = await getAlbumSlugs();
  return Array.from(new Set(slugs)).map((slug) => ({ slug }));
}

/**
 * Album metadata is built only from content that is safe to publish: the
 * title, the album's own description, and its cover artwork when a real
 * image (not a placeholder frame) has been supplied.
 *
 * Never included: pricing or format configuration, Stripe Price/Product IDs,
 * R2 object keys, the donation organization (unconfirmed), credits
 * (unconfirmed), or any collaborator relationship. The release year is not
 * put in the description either — `releaseDate` falls back to "Release date
 * TBA" for unseeded albums, and a metadata description is the wrong place to
 * carry a "to be confirmed" caveat.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [album, seo] = await Promise.all([getAlbumBySlug(slug), getSeoContext()]);

  // An unknown slug renders the 404 below; returning bare metadata here keeps
  // the site defaults rather than describing a page that does not exist.
  if (!album) return {};

  const coverUrl = verifiedImageUrl(album.cover);

  return buildRouteMetadata(seo, {
    title: album.title,
    description: album.description,
    path: `/albums/${album.slug}`,
    openGraphType: "music.album",
    image:
      coverUrl && album.cover.kind === "image"
        ? { url: coverUrl, alt: album.cover.alt }
        : null,
  });
}

export default async function AlbumPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ checkout?: string }>;
}) {
  const { slug } = await params;
  const { checkout } = await searchParams;
  const album = await getAlbumBySlug(slug);

  if (!album) notFound();

  const commitment = album.donationCommitment;
  const related = await getRelatedAlbums(album.slug);
  const origin = getMetadataOrigin();
  const runtime = totalRuntimeMinutes(album);
  const plannedPreviews = album.tracks.filter((track) => track.hasPreview).length;
  const availablePreviews = album.tracks.filter((track) => track.previewUrl).length;

  return (
    <>
      {/* Mirrors the visible breadcrumb trail below — navigation structure
          only, no factual claims. The MusicAlbum node is emitted only for a
          verified album; today none is, so it renders nothing. */}
      <JsonLdScript
        data={buildBreadcrumbJsonLd(
          [
            { name: "Home", path: "/" },
            { name: "Albums", path: "/albums" },
            { name: album.title },
          ],
          origin,
        )}
      />
      <JsonLdScript
        data={buildMusicAlbumJsonLd(album, {
          origin,
          imageUrl: verifiedImageUrl(album.cover),
        })}
      />

      <div className="bg-amp-black text-cream">
        <Container className="py-[18px]">
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Albums", href: "/albums" },
              { label: album.title },
            ]}
          />
        </Container>
      </div>

      {/* Purchase --------------------------------------------------------- */}
      <Section
        innerClassName="pt-[48px] pb-[80px]"
        spacing="none"
        tone="sleeve"
      >
        <div className="grid grid-cols-1 items-start gap-[32px] lg:grid-cols-2 lg:gap-[64px]">
          {/* The reveal goes INSIDE the sticky element, never around it: a
              transformed ancestor breaks `position: sticky` outright. */}
          <div className="lg:sticky lg:top-[calc(var(--header-height)+22px)]">
            <Reveal onMount variant="rise">
              <AlbumArt
                caption={albumCoverNote}
                cover={album.cover}
                overlay={
                  <>
                    <AvailabilityBadge
                      availability={album.availability}
                      className="absolute top-0 left-0"
                    />
                    {commitment ? (
                      <CauseBadge className="absolute top-0 right-0" />
                    ) : null}
                  </>
                }
                priority
                sizes="(max-width: 1000px) 100vw, 50vw"
              />
            </Reveal>
          </div>

          <div>
            <Reveal onMount variant="rise">
              <Eyebrow tone="light">Album · {album.releaseDate}</Eyebrow>

              <Heading as="h1" className="mt-[14px]" size="album">
                {album.title}
              </Heading>
            </Reveal>

            <Reveal delay={0.1} onMount>
              <Text className="mt-[20px] max-w-[52ch] text-ink-soft" size="intro">
                {album.description}
              </Text>
            </Reveal>

            {/* The purchase panel reveals as one block and nothing inside it
                is gated on the animation — the price, the format controls, and
                the buy action are all in the document from the first frame. */}
            <Reveal className="mt-[30px]" delay={0.16} onMount>
              <PurchasePanel
                album={album}
                cancelled={checkout === "cancelled"}
                tracksCancelled={checkout === "tracks-cancelled"}
              />
            </Reveal>

            {commitment ? (
              <DonationDisclosure className="mt-[22px]" commitment={commitment} />
            ) : null}

            <Reveal className="mt-[24px]">
              <h2 className="font-meta text-[17px] tracking-[0.12em] text-graphite uppercase">
                Listen elsewhere
              </h2>
              <ul className="mt-[10px] flex list-none flex-wrap gap-[10px] p-0">
                {album.streaming.map((link) => (
                  <li key={link.label}>
                    {link.href ? (
                      <a
                        className="inline-block border border-sand px-[17px] py-[11px] font-meta text-[18px] tracking-[0.08em] whitespace-nowrap text-ink uppercase transition-colors duration-200 hover:border-ink"
                        href={link.href}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        {link.label}
                        <span aria-hidden="true"> ↗</span>
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    ) : (
                      <span className="inline-block border border-sand px-[17px] py-[11px] font-meta text-[18px] tracking-[0.08em] whitespace-nowrap text-graphite uppercase">
                        {link.label}
                        <span className="sr-only"> — link not yet available</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </Section>

      {/* Tracks and liner notes -------------------------------------------- */}
      <Section innerClassName="py-[76px]" spacing="none" tone="black">
        <div className="grid grid-cols-1 items-start gap-[32px] lg:grid-cols-2 lg:gap-[64px]">
          <Reveal>
            <Heading as="h2" className="mb-[6px]" size="panel">
              Tracks
            </Heading>
            {album.tracks.length > 0 ? (
              <>
                <Meta className="mb-[22px] block text-smoke" size="base">
                  {album.tracks.length} tracks · {runtime} minutes ·{" "}
                  {availablePreviews > 0
                    ? `${availablePreviews} previews`
                    : `${plannedPreviews} previews planned`}
                </Meta>
                <TrackList
                  featuredTrackId={album.featuredPreviewTrackId}
                  tracks={album.tracks}
                />
              </>
            ) : (
              <Meta className="block text-smoke" size="base">
                Track listing to be supplied by the artists
              </Meta>
            )}
          </Reveal>

          <Reveal delay={0.08}>
            <Heading as="h2" className="mb-[20px]" size="panel">
              Liner notes
            </Heading>
            {album.linerNotes.length > 0 ? (
              album.linerNotes.map((note) => (
                <Text
                  className="mb-[18px] text-cream-dim"
                  key={note.slice(0, 40)}
                  size="base"
                >
                  {note}
                </Text>
              ))
            ) : (
              <Meta className="mb-[18px] block text-smoke" size="base">
                Liner notes to be supplied by the artists
              </Meta>
            )}

            <dl className="mt-[26px] grid grid-cols-[auto_1fr] gap-x-[24px] gap-y-[10px] border-t border-signal-teal/40 pt-[20px] text-[17px]">
              <dt className="font-meta text-[17px] tracking-[0.1em] text-smoke uppercase">
                Written by
              </dt>
              <dd className="m-0">{album.credits.writtenBy}</dd>
              <dt className="font-meta text-[17px] tracking-[0.1em] text-smoke uppercase">
                Produced by
              </dt>
              <dd className="m-0">{album.credits.producedBy}</dd>
              <dt className="font-meta text-[17px] tracking-[0.1em] text-smoke uppercase">
                Engineered by
              </dt>
              <dd className="m-0">{album.credits.engineeredBy}</dd>
              <dt className="font-meta text-[17px] tracking-[0.1em] text-smoke uppercase">
                Band
              </dt>
              <dd className="m-0">{album.credits.band}</dd>
            </dl>

            {album.credits.verification === "unverified" ? (
              <Meta className="mt-[16px] block text-smoke" size="xs">
                Credits pending confirmation by the artists
              </Meta>
            ) : null}
          </Reveal>
        </div>
      </Section>

      {/* Related ----------------------------------------------------------- */}
      {related.length > 0 ? (
        <Section innerClassName="py-[72px]" spacing="none" tone="sleeve">
          <Reveal>
            <Heading as="h2" className="mb-[26px]" size="sectionSm">
              Related releases
            </Heading>
          </Reveal>
          <Stagger className="grid grid-cols-2 gap-[26px] lg:grid-cols-4">
            {related.map((item) => (
              <StaggerItem className="h-full" key={item.id}>
                <AlbumCardMini album={item} />
              </StaggerItem>
            ))}
          </Stagger>
        </Section>
      ) : null}
    </>
  );
}
