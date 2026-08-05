import Link from "next/link";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import type { Album } from "@/data/types";

/** Compact cover-and-year card used for related releases. */
export function AlbumCardMini({ album }: { album: Album }) {
  return (
    <Link className="group block" href={`/albums/${album.slug}`}>
      <div className="overflow-hidden">
        <PlaceholderMedia
          className="transition-transform duration-[350ms] group-hover:scale-[1.02] motion-reduce:transform-none"
          media={album.cover}
          ratio="4/5"
        />
      </div>
      <p className="mt-[12px] font-display text-[24px] leading-[1.1] transition-colors duration-200 group-hover:text-denim">
        {album.title}
      </p>
      <p className="mt-[5px] font-meta text-[17px] tracking-[0.1em] text-graphite uppercase">
        {album.year}
      </p>
    </Link>
  );
}
