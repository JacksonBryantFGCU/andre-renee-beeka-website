import { cn } from "@/lib/cn";
import type { PressItem } from "@/data/types";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import { pressUnavailableLabel } from "@/data/press";

/**
 * Press and story card. Used by the homepage preview, /about, and /press.
 *
 * Link behaviour is driven entirely by the data. An entry with a real `href`
 * gets an external link that announces where it goes; an entry without one
 * stays inert and says so. There is no `/press/[slug]` route, so a card never
 * fabricates an internal destination and never falls back to `href="#"`.
 */
export function StoryCard({
  item,
  className,
  unavailableLabel = pressUnavailableLabel,
}: {
  item: PressItem;
  className?: string;
  /** Editable in Studio → Pages → Press & Stories page. */
  unavailableLabel?: string;
}) {
  return (
    <article className={cn("group flex flex-col", className)}>
      {/* The clip lives on the wrapper, not the frame: scaling the frame
          itself would simply make the box bigger instead of pushing the
          image past a fixed edge. */}
      <div className="overflow-hidden">
        <PlaceholderMedia
          className="transition-transform duration-[350ms] ease-out group-hover:scale-[1.02] group-focus-within:scale-[1.02] motion-reduce:transform-none"
          media={item.image}
          ratio="3/2"
        />
      </div>
      <Meta className="mt-[14px] block text-graphite" size="sm" tracking="wide">
        {item.category} · {item.date}
      </Meta>
      <Heading as="h3" className="mt-[10px]" size="sub">
        {item.href ? (
          <a
            className="group/link underline-offset-[3px] transition-colors duration-200 hover:text-denim hover:underline"
            href={item.href}
            rel="noopener noreferrer"
            target="_blank"
          >
            {item.title}
            {/* The arrow leans towards its destination on hover and focus.
                Decoration on top of the visible "↗" and the screen-reader
                note below it — never the only cue that this leaves the site. */}
            <span
              aria-hidden="true"
              className="inline-block transition-transform duration-[180ms] ease-out group-hover/link:translate-x-[2px] group-hover/link:-translate-y-[2px] group-focus-visible/link:translate-x-[2px] group-focus-visible/link:-translate-y-[2px] motion-reduce:transform-none"
            >
              {" ↗"}
            </span>
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ) : (
          item.title
        )}
      </Heading>
      <Text className="mt-[10px] text-ink-soft" size="sm">
        {item.excerpt}
      </Text>
      <Meta className="mt-[10px] block text-denim" size="sm">
        {item.source}
        {item.external ? (
          <>
            <span aria-hidden="true"> ↗</span>
            <span className="sr-only"> (published externally)</span>
          </>
        ) : null}
      </Meta>
      {item.href ? null : (
        <Meta className="mt-[8px] block text-graphite" size="xs">
          {unavailableLabel}
        </Meta>
      )}
    </article>
  );
}
