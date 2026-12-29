"use client";

import { Play } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useCallback, useMemo, useRef, useState, type CSSProperties } from "react";
import { cn } from "@/lib/cn";
import type { GalleryCollection } from "@/data/types";
import { Container } from "@/components/layout/Container";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import { galleryIntro } from "@/data/gallery";
import { stagger } from "@/motion/config";
import { Stagger, StaggerItem } from "@/motion/Stagger";
import { GalleryLightbox } from "./GalleryLightbox";
import { GalleryVideo } from "./GalleryVideo";
import {
  DESKTOP_ROWS,
  itemAspect,
  justifiedWidths,
  TABLET_ROWS,
  tileAspect,
} from "./justified-layout";

const tab =
  "cursor-pointer border-0 border-b-[3px] bg-transparent px-[16px] py-[18px] " +
  "font-meta text-[19px] tracking-[0.1em] whitespace-nowrap uppercase " +
  "transition-colors duration-200";

const tileMotion =
  "transition-transform duration-[350ms] ease-out group-hover:scale-[1.03] " +
  "group-focus-visible:scale-[1.03] motion-reduce:transform-none";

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

  /** Shapes of videos the browser has measured, by item id. */
  const [measured, setMeasured] = useState<Record<string, number>>({});
  const reportAspect = useCallback((id: string, aspect: number) => {
    setMeasured((current) =>
      current[id] === aspect ? current : { ...current, [id]: aspect },
    );
  }, []);

  const images = useMemo(
    () =>
      collection.images.map((image) =>
        measured[image.id] ? { ...image, aspect: measured[image.id] } : image,
      ),
    [collection.images, measured],
  );
  const tiles = useMemo(() => {
    const aspects = images.map((image) => tileAspect(itemAspect(image)));
    const tablet = justifiedWidths(aspects, TABLET_ROWS);
    const desktop = justifiedWidths(aspects, DESKTOP_ROWS);

    return aspects.map((aspect, index) => ({
      aspect,
      sizes:
        `(max-width: 760px) 100vw, (max-width: 1000px) ${Math.ceil(tablet[index].share * 100)}vw, ` +
        `${Math.ceil(desktop[index].share * 100)}vw`,
      style: {
        "--tile-md": tablet[index].width,
        "--tile-lg": desktop[index].width,
      } as CSSProperties,
    }));
  }, [images]);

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
        {/* Justified rows: every frame keeps its own shape and each row fills
            the page, so no photograph can leave a hole. One column on mobile.
            See justified-layout.ts.

            Keyed by collection so switching category replays the stagger —
            the grid is a different set of photographs, not a reordering, and
            it should read that way. */}
        <Stagger
          className="flex flex-wrap items-start justify-center gap-[16px]"
          key={collection.id}
          step={stagger.tight}
        >
          {images.map((image, index) => (
            <StaggerItem
              as="figure"
              className="m-0 w-full md:w-(--tile-md) lg:w-(--tile-lg)"
              key={image.id}
              style={tiles[index].style}
              variant="scaleIn"
            >
              {/* The clip is on the button so the frame can scale past a fixed
                  edge without the tile itself changing size — no layout shift
                  as the grid is scanned. */}
              <button
                className="group relative block w-full cursor-zoom-in overflow-hidden border-0 bg-transparent p-0"
                onClick={(event) => {
                  originRef.current = event.currentTarget;
                  setOpenIndex(index);
                }}
                type="button"
              >
                {image.video && image.media.kind === "placeholder" ? (
                  <div
                    className={cn("pm-frame", tileMotion)}
                    style={{ aspectRatio: tiles[index].aspect }}
                  >
                    <GalleryVideo
                      className="absolute inset-0 h-full w-full object-cover"
                      label={image.media.label}
                      onAspect={(aspect) => reportAspect(image.id, aspect)}
                      video={image.video}
                    />
                  </div>
                ) : (
                  <PlaceholderMedia
                    aspect={tiles[index].aspect}
                    className={tileMotion}
                    media={image.media}
                    sizes={tiles[index].sizes}
                  />
                )}
                {image.video ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 m-auto flex h-[64px] w-[64px] items-center justify-center border border-cream bg-[rgba(21,21,21,0.72)] text-cream transition-colors duration-200 group-hover:border-signal-teal group-hover:text-signal-teal"
                  >
                    <Play fill="currentColor" size={24} strokeWidth={0} />
                  </span>
                ) : null}
                <span className="sr-only">
                  {image.video ? "Open video:" : "View"}{" "}
                  {image.media.kind === "placeholder"
                    ? image.media.label
                    : image.media.alt}
                  {image.video ? null : " larger"}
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
