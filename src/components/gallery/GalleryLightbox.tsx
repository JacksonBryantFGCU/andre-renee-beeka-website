"use client";

import { m, useIsPresent, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { GalleryImage } from "@/data/types";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import { Meta } from "@/components/ui/Meta";
import { galleryIntro } from "@/data/gallery";
import { duration, ease } from "@/motion/config";
import { GalleryVideo } from "./GalleryVideo";
import { itemAspect } from "./justified-layout";

const FOCUSABLE =
  'a[href], button:not([disabled]), input, select, textarea, video[controls], [tabindex]:not([tabindex="-1"])';

const control =
  "flex shrink-0 cursor-pointer items-center justify-center border border-smoke " +
  "bg-transparent text-cream transition-colors duration-200 " +
  "hover:border-signal-teal hover:text-signal-teal";

/**
 * Width of the viewed frame, as the larger size that still fits both axes.
 *
 * Clamping an aspect-ratio box on one axis does not re-derive the other, so
 * `max-height` alone squashes upright frames on short screens. Sizing the width
 * against the container's own box instead keeps every shape exact at any
 * viewport.
 */
function frameWidth(aspect: number): string {
  return `min(100cqw, calc(100cqh * ${aspect.toFixed(5)}))`;
}

const arrowControl = cn(control, "h-[54px] w-[54px]");
const closeControl = cn(control, "h-[50px] w-[50px]");

function describe(image: GalleryImage) {
  return image.media.kind === "placeholder"
    ? image.media.label
    : image.media.alt;
}

/**
 * Minimal photograph viewer, present because the approved design includes one.
 *
 * Focus is moved in and trapped, Escape closes, the arrow keys move between
 * photographs and wrap at both ends, and focus returns to the gallery item
 * that opened the viewer. None of that depends on the animation: every one of
 * those behaviours is driven by mount and by props, not by an animation
 * callback, and adding motion changed none of them.
 *
 * `useIsPresent` covers the one window motion does introduce. While the viewer
 * animates out it is still in the DOM, but focus has already gone back to the
 * gallery — so for ~180ms it would be an un-trapped dialog that still answers
 * the arrow keys. During that window it is `inert`, drops `aria-modal`, and
 * detaches its key handler.
 *
 * Under `prefers-reduced-motion` the viewer opens and closes with a plain
 * opacity change and the photographs do not slide between one another.
 */
export function GalleryLightbox({
  hint = galleryIntro.lightboxHint,
  images,
  index,
  onClose,
  onPrevious,
  onNext,
}: {
  hint?: string;
  images: GalleryImage[];
  index: number;
  onClose: () => void;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const isPresent = useIsPresent();
  const reduced = useReducedMotion();
  const image = images[index];

  /** Shape of the video being viewed, once its file has reported it. */
  const [videoShape, setVideoShape] = useState<{ index: number; aspect: number } | null>(null);
  const reportAspect = useCallback(
    (aspect: number) =>
      setVideoShape((current) =>
        current?.index === index && current.aspect === aspect ? current : { index, aspect },
      ),
    [index],
  );

  useEffect(() => {
    const panel = panelRef.current;
    const { body } = document;
    const previousOverflow = body.style.overflow;
    body.style.overflow = "hidden";

    panel?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    return () => {
      body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    // Detached the moment the viewer starts closing, so a stray arrow key
    // during the exit cannot reach a dialog that is already on its way out.
    if (!isPresent) return;

    function onKeyDown(event: KeyboardEvent) {
      const panel = panelRef.current;

      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      // On a focused video the arrow keys belong to the player, for seeking.
      if (event.target instanceof HTMLVideoElement && event.key !== "Tab") return;

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        onPrevious();
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        onNext();
        return;
      }

      if (event.key !== "Tab" || !panel) return;

      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE),
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || !panel.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isPresent, onClose, onNext, onPrevious]);

  if (!image) return null;

  const position = `${index + 1} of ${images.length}`;
  const aspect =
    image.video && videoShape?.index === index ? videoShape.aspect : itemAspect(image);
  const caption = image.media.caption ?? describe(image);

  return (
    <m.div
      animate={{ opacity: 1 }}
      aria-label="Photograph viewer"
      aria-modal={isPresent ? "true" : undefined}
      className="fixed inset-0 z-[100] flex flex-col bg-[rgba(10,10,10,0.97)] p-[22px] text-cream"
      exit={{ opacity: 0 }}
      initial={{ opacity: 0 }}
      inert={!isPresent}
      ref={panelRef}
      role="dialog"
      transition={{
        duration: isPresent ? duration.ui : duration.micro,
        ease: isPresent ? ease.standard : ease.exit,
      }}
    >
      <div className="flex items-center justify-between gap-[16px]">
        {/* The counter is the viewer's only position cue, so it is announced
            when it changes rather than only being visible. */}
        <div aria-live="polite">
          <Meta className="text-signal-teal" size="base" tracking="wide">
            {position}
          </Meta>
        </div>
        <button className={closeControl} onClick={onClose} type="button">
          <span aria-hidden="true" className="text-[17px] leading-none">
            ✕
          </span>
          <span className="sr-only">Close viewer</span>
        </button>
      </div>

      <div className="flex min-h-0 flex-1 items-center gap-[20px] py-[18px]">
        <button
          className={cn(arrowControl, "hidden md:flex")}
          onClick={onPrevious}
          type="button"
        >
          <span aria-hidden="true" className="text-[18px] leading-none">
            ←
          </span>
          <span className="sr-only">Previous photograph</span>
        </button>

        {/* Keyed by index, so moving to the next photograph remounts this and
            the new frame and its caption fade in together. There is no exit
            animation between photographs on purpose — waiting for the old one
            to leave before showing the new one would make the arrows feel
            slow. */}
        <m.figure
          animate={{ opacity: 1, scale: 1 }}
          className="m-0 flex h-full min-h-0 min-w-0 flex-1 flex-col items-center"
          initial={{ opacity: 0, scale: reduced ? 1 : 0.99 }}
          key={index}
          transition={{ duration: duration.ui, ease: ease.standard }}
        >
          <div className="flex w-full min-h-0 flex-1 items-center justify-center [container-type:size]">
            {/* The viewed frame fills the viewport, so it must not inherit
                PlaceholderMedia's grid-tile default of 33vw — that would
                upscale a third-width source across the whole screen. */}
            <div style={{ width: frameWidth(aspect) }}>
              {image.video ? (
                <div className="pm-frame" style={{ aspectRatio: aspect }}>
                  <GalleryVideo
                    className="absolute inset-0 h-full w-full object-contain"
                    label={describe(image)}
                    onAspect={reportAspect}
                    player
                    poster={image.media.kind === "image" ? image.media.src : undefined}
                    video={image.video}
                  />
                </div>
              ) : (
                <PlaceholderMedia aspect={aspect} media={image.media} sizes="100vw" />
              )}
            </div>
          </div>
          <figcaption className="mt-[14px] text-center font-meta text-[18px] tracking-[0.08em] text-smoke uppercase">
            {caption}
            {image.media.credit ? ` · ${image.media.credit}` : null}
          </figcaption>
        </m.figure>

        <button
          className={cn(arrowControl, "hidden md:flex")}
          onClick={onNext}
          type="button"
        >
          <span aria-hidden="true" className="text-[18px] leading-none">
            →
          </span>
          <span className="sr-only">Next photograph</span>
        </button>
      </div>

      {/* Below 760px the side controls would sit on top of the photograph and
          its caption, so they move to their own row underneath. */}
      <div className="flex items-center justify-center gap-[16px] pb-[12px] md:hidden">
        <button className={arrowControl} onClick={onPrevious} type="button">
          <span aria-hidden="true" className="text-[18px] leading-none">
            ←
          </span>
          <span className="sr-only">Previous photograph</span>
        </button>
        <button className={arrowControl} onClick={onNext} type="button">
          <span aria-hidden="true" className="text-[18px] leading-none">
            →
          </span>
          <span className="sr-only">Next photograph</span>
        </button>
      </div>

      <p className="m-0 text-center font-meta text-[17px] tracking-[0.08em] text-smoke uppercase">
        {hint}
      </p>
    </m.div>
  );
}
