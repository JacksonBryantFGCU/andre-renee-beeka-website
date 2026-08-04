import { cn } from "@/lib/cn";
import type { PressItem } from "@/data/types";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";

/**
 * Press and story card. Used by the homepage preview, and by /press and /about
 * when those routes arrive.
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
      <Meta className="mt-[14px] text-graphite" size="sm" tracking="wide">
        {item.category} · {item.date}
      </Meta>
      <Heading as="h3" className="mt-[10px]" size="sub">
        {item.title}
      </Heading>
      <Text className="mt-[10px] text-ink-soft" size="sm">
        {item.excerpt}
      </Text>
      <Meta className="mt-[10px] text-denim" size="sm">
        {item.source}
        {item.external ? (
          <>
            <span aria-hidden="true"> ↗</span>
            <span className="sr-only"> (published externally)</span>
          </>
        ) : null}
      </Meta>
    </article>
  );
}
