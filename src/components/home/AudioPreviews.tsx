import { Section } from "@/components/layout/Section";
import { AudioPlayer } from "@/components/media/AudioPlayer";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Text } from "@/components/ui/Text";
import type { PageContent } from "@/content/pages";
import { homePageDefaults } from "@/content/pages/defaults";
import type { Album } from "@/data/types";
import { Reveal } from "@/motion/Reveal";

/**
 * Home-page album preview panel.
 *
 * Shows the tracks the artists intend to preview — including ones whose clip
 * has not been supplied yet, which render as unavailable rather than being
 * hidden. The player opens on the album's featured preview track when the
 * editor has chosen one (see `featuredPreviewTrackId` on the album schema).
 */
export function AudioPreviews({
  album,
  content = homePageDefaults.listen,
}: {
  album: Album;
  content?: PageContent<"homePage">["listen"];
}) {
  const previewTracks = album.tracks.filter((track) => track.hasPreview);

  return (
    <Section spacing="lg" tone="black">
      <div className="grid grid-cols-1 items-center gap-[32px] lg:grid-cols-[0.85fr_1.15fr] lg:gap-[64px]">
        <Reveal>
          <Eyebrow tone="dark">{content.eyebrow}</Eyebrow>
          <Heading as="h2" className="mt-[14px]" size="sectionMd">
            {content.title}
          </Heading>
          <Text className="mt-[20px] max-w-[44ch] text-smoke" size="base">
            {content.note}
          </Text>
        </Reveal>

        {/* The panel is revealed as one block. Its transport, seek bar, and
            track rows are never animated — playback feedback has to be
            instant and literal. */}
        <Reveal delay={0.1} variant="fade">
          <AudioPlayer
            albumSlug={album.slug}
            albumTitle={album.title}
            featuredTrackId={album.featuredPreviewTrackId}
            tracks={previewTracks}
          />
        </Reveal>
      </div>
    </Section>
  );
}
