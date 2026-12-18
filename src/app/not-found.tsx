import type { Metadata } from "next";
import { Section } from "@/components/layout/Section";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Text } from "@/components/ui/Text";
import { getPageContent } from "@/content/pages";

/**
 * A 404 is served at whatever URL the visitor mistyped, so it must not be
 * indexed and must not claim a canonical URL — either would let a mistyped
 * link become a real search result. Next.js already sends a 404 status, which
 * is the primary signal; this is the belt-and-braces one.
 */
export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

/**
 * Global 404, matching the approved v3 error page: Amplifier Black, a narrow
 * 880px column, and generous vertical space. No imagery and no animation.
 *
 * The root layout supplies the <main> landmark, header, and footer.
 */
export default async function NotFound() {
  const notFoundContent = (await getPageContent("siteNavigation")).notFound;
  return (
    <Section
      innerClassName="pt-[96px] pb-[120px] lg:pt-[120px] lg:pb-[150px]"
      spacing="none"
      tone="black"
      width="tight"
    >
      <Eyebrow tone="dark">{notFoundContent.eyebrow}</Eyebrow>
      <Heading as="h1" className="mt-[14px]" size="album">
        {notFoundContent.title}
      </Heading>
      <Text className="mt-[18px] max-w-[46ch] text-smoke" size="lg">
        {notFoundContent.body}
      </Text>
      <div className="mt-[30px] flex flex-wrap gap-[12px]">
        <Button
          href={notFoundContent.primaryCta.href}
          size="lg"
          variant="primaryOnDark"
        >
          {notFoundContent.primaryCta.label}
        </Button>
        <Button
          href={notFoundContent.secondaryCta.href}
          size="lg"
          variant="outlineOnDark"
        >
          {notFoundContent.secondaryCta.label}
        </Button>
      </div>
    </Section>
  );
}
