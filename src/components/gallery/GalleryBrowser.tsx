"use client";

import { AnimatePresence } from "motion/react";
import { useCallback, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { GalleryCollection } from "@/data/types";
import { Container } from "@/components/layout/Container";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import { galleryIntro } from "@/data/gallery";
import { stagger } from "@/motion/config";
import { Stagger, StaggerItem } from "@/motion/Stagger";
import { GalleryLightbox } from "./GalleryLightbox";

const tab =
  "cursor-pointer border-0 border-b-[3px] bg-transparent px-[16px] py-[18px] " +
  "font-meta text-[19px] tracking-[0.1em] whitespace-nowrap uppercase " +
  "transition-colors duration-200";

/**
 * Category navigation, editorial grid, and photograph viewer.
 *
 * Client-side because all three are real interactions. Category state is held
 * locally rather than in the URL: the collections are a view filter, not
 * separate pages, and a query parameter would add a history entry per tab.
 */
export function GalleryBrowser({
  collections,
  navLabel = galleryIntro.navLabel,
  lightboxHint = galleryIntro.lightboxHint,
}: {
  collections: GalleryCollection[];
  /** Editable in Studio → Pages → Gallery page. */
  navLabel?: string;
  lightboxHint?: string;
}) {
  const [collectionId, setCollectionId] = useState(collections[0].id);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  /** The gallery item that opened the viewer, so focus can return to it. */
  const originRef = useRef<HTMLButtonElement | null>(null);

  const collection =
    collections.find((item) => item.id === collectionId) ?? collections[0];
  const images = collection.images;

  function selectCollection(id: string) {
    // Changing category replaces the whole image list, so any open viewer would
    // be showing a photograph that is no longer on the page.
    setOpenIndex(null);
    originRef.current = null;
    setCollectionId(id);
  }

  const close = useCallback(() => {
    setOpenIndex(null);
    originRef.current?.focus();
    originRef.current = null;
  }, []);

  const previous = useCallback(() => {
    setOpenIndex((current) =>
      current === null ? null : (current - 1 + images.length) % images.length,
    );
  }, [images.length]);

  const next = useCallback(() => {
    setOpenIndex((current) =>
      current === null ? null : (current + 1) % images.length,
    );
  }, [images.length]);

  return (
    <>
      {/* Sits directly beneath the sticky site header. The offset comes from
          --header-height so the two can never drift apart. */}
      <div className="sticky top-[var(--header-height)] z-[40] border-y border-hairline bg-amp-black">
        <Container>
          <nav
            aria-label={navLabel}
            className="flex gap-[6px] overflow-x-auto"
          >
            {collections.map((item) => {
              const selected = item.id === collection.id;

              return (
                <button
                  aria-pressed={selected}
                  className={cn(
                    tab,
                    selected
                      ? "border-denim text-cream"
                      : "border-transparent text-smoke hover:text-cream",
                  )}
                  key={item.id}
                  onClick={() => selectCollection(item.id)}
                  type="button"
                >
                  {item.name}
                </button>
              );
            })}
          </nav>
        </Container>
      </div>

      <Container className="pt-[44px] pb-[96px]">
        <h2 className="sr-only">{collection.name}</h2>
        {/* Editorial grid: three columns, mixed 4:5 and 16:9 frames, with the
            wide frames spanning two columns. Not an even card grid.

            Keyed by collection so switching category replays the stagger —
            the grid is a different set of photographs, not a reordering, and
            it should read that way. */}
        <Stagger
          className="grid grid-cols-1 gap-[16px] md:grid-cols-2 lg:grid-cols-3"
          key={collection.id}
          step={stagger.tight}
        >
          {images.map((image, index) => (
            <StaggerItem
              as="figure"
              className={cn("m-0", image.wide && "md:col-span-2")}
              key={image.id}
              variant="scaleIn"
            >
              {/* The clip is on the button so the frame can scale past a fixed
                  edge without the tile itself changing size — no layout shift
                  as the grid is scanned. */}
              <button
                className="group block w-full cursor-zoom-in overflow-hidden border-0 bg-transparent p-0"
                onClick={(event) => {
                  originRef.current = event.currentTarget;
                  setOpenIndex(index);
                }}
                type="button"
              >
                <PlaceholderMedia
                  className="transition-transform duration-[350ms] ease-out group-hover:scale-[1.03] group-focus-visible:scale-[1.03] motion-reduce:transform-none"
                  media={image.media}
                />
                <span className="sr-only">
                  View{" "}
                  {image.media.kind === "placeholder"
                    ? image.media.label
                    : image.media.alt}{" "}
                  larger
                </span>
              </button>
              <figcaption className="mt-[9px] font-meta text-[17px] tracking-[0.08em] text-smoke uppercase">
                {image.media.caption}
                {image.media.credit ? ` · ${image.media.credit}` : null}
              </figcaption>
            </StaggerItem>
          ))}
        </Stagger>
      </Container>

      {/* The viewer's enter and exit animate; every one of its accessibility
          behaviours still keys off `openIndex` and runs the instant it
          changes. See GalleryLightbox for how the exit window is made safe. */}
      <AnimatePresence>
        {openIndex === null ? null : (
          <GalleryLightbox
            hint={lightboxHint}
            images={images}
            index={openIndex}
            onClose={close}
            onNext={next}
            onPrevious={previous}
          />
        )}
      </AnimatePresence>
    </>
  );
}
