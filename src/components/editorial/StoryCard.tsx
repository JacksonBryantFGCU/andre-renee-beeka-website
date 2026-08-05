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
}: {
  item: PressItem;
  className?: string;
}) {
  return (
    <article className={cn("flex flex-col", className)}>
      <PlaceholderMedia media={item.image} ratio="3/2" />
      <Meta className="mt-[14px] block text-graphite" size="sm" tracking="wide">
        {item.category} · {item.date}
      </Meta>
      <Heading as="h3" className="mt-[10px]" size="sub">
        {item.href ? (
          <a
            className="underline-offset-[3px] transition-colors duration-200 hover:text-denim hover:underline"
            href={item.href}
            rel="noopener noreferrer"
            target="_blank"
          >
            {item.title}
            <span aria-hidden="true"> ↗</span>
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
          {pressUnavailableLabel}
        </Meta>
      )}
    </article>
  );
}
