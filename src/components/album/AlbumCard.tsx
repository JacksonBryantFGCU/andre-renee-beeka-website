import Link from "next/link";
import { AlbumArt } from "@/components/media/AlbumArt";
import { AvailabilityBadge, CauseBadge } from "@/components/ui/Badge";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import { priceLabel } from "@/data/albums";
import type { Album } from "@/data/types";

/**
 * Catalogue card.
 *
 * `mt-auto` on the footer keeps the price and action rows aligned across a row
 * of cards whose descriptions differ in length. Hover is restrained: the card
 * lifts 3px, the artwork scales to 1.02, and the title takes Electric Denim —
 * no shadow, no rounding.
 *
 * Every hover treatment is duplicated on `focus-within`, so a keyboard user
 * tabbing through the catalogue gets the same signal a pointer user does. None
 * of it is the only indicator of anything: the card's link text and price are
 * always present, and `motion-reduce` drops the transforms.
 */
export function AlbumCard({
  album,
  viewLabel = "View Album",
}: {
  album: Album;
  /** Editable in Studio → Pages → Music pages. */
  viewLabel?: string;
}) {
  const href = `/albums/${album.slug}`;
  const hasCause = Boolean(album.donationCommitmentId);

  return (
    <article className="group flex h-full flex-col transition-transform duration-[220ms] ease-out hover:-translate-y-[3px] focus-within:-translate-y-[3px] motion-reduce:transform-none">
      {/* Duplicate of the "View album" link below, kept clickable for pointer
          users but out of the tab order and the accessibility tree. */}
      <Link aria-hidden="true" href={href} tabIndex={-1}>
        <AlbumArt
          className="overflow-hidden"
          cover={album.cover}
          imageClassName="transition-transform duration-[350ms] ease-out group-hover:scale-[1.02] group-focus-within:scale-[1.02] motion-reduce:transform-none"
          overlay={
            <>
              <AvailabilityBadge
                availability={album.availability}
                className="absolute top-0 left-0"
              />
              {hasCause ? <CauseBadge className="absolute top-0 right-0" /> : null}
            </>
          }
        />
      </Link>

      <Heading as="h2" className="mt-[18px]" size="card">
        <Link
          className="transition-colors duration-200 group-hover:text-denim group-focus-within:text-denim"
          href={href}
        >
          {album.title}
        </Link>
      </Heading>

      <Meta className="mt-[8px] block text-graphite" size="base">
        {album.year} · {album.formatSummary}
      </Meta>

      <Text className="mt-[12px] text-ink-soft" size="sm">
        {album.description}
      </Text>

      <div className="mt-auto flex items-center gap-[14px] border-t border-sand pt-[18px]">
        <Meta className="tracking-[0.06em]" size="lg">
          {priceLabel(album)}
        </Meta>
        <Link
          className="ml-auto inline-flex cursor-pointer items-center justify-center border border-ink px-[18px] py-[11px] text-[15px] font-semibold whitespace-nowrap text-ink transition-[background-color,color,transform] duration-200 hover:bg-ink hover:text-cream active:translate-y-px"
          href={href}
        >
          {viewLabel}
          <span className="sr-only"> — {album.title}</span>
        </Link>
      </div>
    </article>
  );
}
