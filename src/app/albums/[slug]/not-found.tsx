import { Section } from "@/components/layout/Section";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Text } from "@/components/ui/Text";

export default function AlbumNotFound() {
  return (
    <Section spacing="xl" tone="black" width="tight">
      <Eyebrow tone="dark">Not found</Eyebrow>
      <Heading as="h1" className="mt-[14px]" size="album">
        This one&rsquo;s not in the catalog.
      </Heading>
      <Text className="mt-[18px] max-w-[46ch] text-smoke" size="lg">
        The link may be old, or the release may have moved. The rest of the
        catalogue is still here.
      </Text>
      <div className="mt-[30px] flex flex-wrap gap-[12px]">
        <Button href="/albums" size="lg" variant="primaryOnDark">
          Browse all albums
        </Button>
        <Button href="/" size="lg" variant="outlineOnDark">
          Back to home
        </Button>
      </div>
    </Section>
  );
}
