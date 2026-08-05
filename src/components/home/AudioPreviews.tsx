import { Section } from "@/components/layout/Section";
import { AudioPlayer } from "@/components/media/AudioPlayer";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Text } from "@/components/ui/Text";
import { listenContent } from "@/data/home";
import type { Album } from "@/data/types";

export function AudioPreviews({ album }: { album: Album }) {
  const previewTracks = album.tracks.filter((track) => track.hasPreview);

  return (
    <Section spacing="lg" tone="black">
      <div className="grid grid-cols-1 items-center gap-[32px] lg:grid-cols-[0.85fr_1.15fr] lg:gap-[64px]">
        <div>
          <Eyebrow tone="dark">{listenContent.eyebrow}</Eyebrow>
          <Heading as="h2" className="mt-[14px]" size="sectionMd">
            {listenContent.title}
          </Heading>
          <Text className="mt-[20px] max-w-[44ch] text-smoke" size="base">
            {listenContent.note}
          </Text>
        </div>

        <AudioPlayer albumTitle={album.title} tracks={previewTracks} />
      </div>
    </Section>
  );
}
