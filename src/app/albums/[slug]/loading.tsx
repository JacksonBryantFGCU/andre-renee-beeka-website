import { Section } from "@/components/layout/Section";

/**
 * Album detail renders on demand (it reads `searchParams` for the
 * `?checkout=cancelled` notice), so there is a real server round trip to
 * Sanity before anything paints. This gives that wait a visible, announced
 * state instead of a blank frame.
 *
 * No skeleton blocks and no animation: the approved design has neither, a
 * shimmering placeholder would be a design change, and a static message is
 * also the correct behaviour under `prefers-reduced-motion`.
 */
export default function AlbumLoading() {
  return (
    <Section spacing="xl" tone="sleeve" width="tight">
      <p
        aria-live="polite"
        className="m-0 font-meta text-[18px] tracking-[0.1em] text-graphite uppercase"
        role="status"
      >
        Loading album…
      </p>
    </Section>
  );
}
