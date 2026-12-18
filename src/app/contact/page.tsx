import type { Metadata } from "next";
import { getPageContent } from "@/content/pages";
import type { SupportTile } from "@/data/contact";
import { ContactForm } from "@/components/contact/ContactForm";
import { Section } from "@/components/layout/Section";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { Text } from "@/components/ui/Text";
import { getAlbums, getSiteSettings } from "@/content";
import { stagger } from "@/motion/config";
import { Reveal } from "@/motion/Reveal";
import { Stagger, StaggerItem } from "@/motion/Stagger";
import { routeMetadata } from "@/seo/route-metadata";

export async function generateMetadata(): Promise<Metadata> {
  // No organization name appears here: every commitment is still unapproved.
  // No email address either — the published address, when one exists, lives
  // on the page itself and is never mirrored into metadata.
  const content = await getPageContent("contactPage");
  return routeMetadata({ description: content.seo.description, path: "/contact" });
}

const chip =
  "inline-block border border-sand px-[16px] py-[11px] font-meta text-[17px] " +
  "tracking-[0.08em] whitespace-nowrap uppercase";

/**
 * /contact — the approved v3 "Support & contact" page.
 *
 * Streaming destinations and the donation-commitment list are CMS-sourced
 * (site settings' streaming links; each album's own donation commitment).
 * A contact email only ever renders as a real `mailto:` link when the
 * settings singleton supplies one that looks valid — see
 * `normalizeContactEmail`. There is otherwise still no address printed and
 * no show dates claimed. The form submits to `POST /api/contact`, which
 * delivers to a fixed, server-configured recipient; that same CMS address,
 * when present, is passed down purely as a direct alternative to offer if
 * delivery fails. The page never learns anything about the mail
 * configuration itself.
 */
export default async function ContactPage() {
  const content = await getPageContent("contactPage");
  const [{ streamingLinks, contactEmail, contactLabel, shippingSummary }, albums] = await Promise.all([
    getSiteSettings(),
    getAlbums(),
  ]);

  const donationCommitments = albums
    .map((album) => album.donationCommitment)
    .filter((commitment): commitment is NonNullable<typeof commitment> => Boolean(commitment));

  // The three boxes keep their fixed layout; their wording comes from the
  // Contact page document. Site Settings → Shipping summary, when filled in,
  // still replaces the "Buy a record" paragraph, as before.
  const { support } = content;
  const supportTiles: SupportTile[] = [
    {
      id: "buy",
      title: support.buyTitle,
      body: shippingSummary || support.buyBody,
      action: support.buyButton,
    },
    { id: "listen", title: support.listenTitle, body: support.listenBody, links: streamingLinks.slice(0, 2) },
    { id: "shows", title: support.showsTitle, body: support.showsBody, status: support.showsStatus },
  ];

  return (
    <>
      <Section spacing="sm" tone="black">
        <Reveal onMount variant="rise">
          <Heading as="h1" size="pageSm">
            {content.hero.title}
          </Heading>
        </Reveal>
        <Text className="mt-[20px] max-w-[58ch] text-smoke" size="intro">
          {content.hero.body}
        </Text>
        {contactEmail ? (
          <Meta className="mt-[16px] block text-smoke" size="sm">
            {contactLabel ?? "General & press inquiries"}:{" "}
            <a className="text-cream underline underline-offset-[3px]" href={`mailto:${contactEmail}`}>
              {contactEmail}
            </a>
          </Meta>
        ) : null}
      </Section>

      <Section spacing="md" tone="sleeve">
        <h2 className="sr-only">Ways to support the music</h2>
        {/* Hairline grid: 1px Border Sand dividers showing through the gaps.
            No rounded corners and no shadows anywhere in this design. */}
        {/* The hairline grid draws its 1px dividers with the container's own
            background showing through the gaps, so the tiles must not move
            relative to one another — they fade only, with no travel. */}
        <Stagger
          className="grid grid-cols-1 gap-px border border-sand bg-sand md:grid-cols-2 lg:grid-cols-3"
          step={stagger.tight}
        >
          {supportTiles.map((tile) => (
            <StaggerItem className="bg-sleeve p-[32px]" key={tile.id} variant="fade">
              <Heading as="h3" className="mb-[12px]" size="tile">
                {tile.title}
              </Heading>
              <Text className="mb-[20px] text-ink-soft" size="sm">
                {tile.body}
              </Text>

              {tile.action ? (
                <Button href={tile.action.href} size="md" variant="primary">
                  {tile.action.label}
                </Button>
              ) : null}

              {tile.links ? (
                <ul className="flex list-none flex-wrap gap-[8px] p-0">
                  {tile.links.map((link) => (
                    <li key={link.label}>
                      {link.href ? (
                        <a
                          className={`${chip} text-ink transition-colors duration-200 hover:border-ink`}
                          href={link.href}
                          rel="noopener noreferrer"
                          target="_blank"
                        >
                          {link.label}
                          <span aria-hidden="true"> ↗</span>
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      ) : (
                        <span className={`${chip} text-graphite`}>
                          {link.label}
                          <span className="sr-only">
                            {" "}
                            — link not yet available
                          </span>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}

              {tile.status ? (
                <Meta className="block border border-sand p-[12px] text-graphite" size="sm" tracking="tight">
                  {tile.status}
                </Meta>
              ) : null}
            </StaggerItem>
          ))}
        </Stagger>
      </Section>

      <Section
        innerClassName="grid grid-cols-1 items-start gap-[40px] lg:grid-cols-2 lg:gap-[56px]"
        spacing="md"
        tone="blue"
      >
        <Reveal>
          <Eyebrow tone="dark">{content.musicWithPurpose.eyebrow}</Eyebrow>
          <Heading as="h2" className="mt-[14px]" size="sectionSm">
            {content.musicWithPurpose.title}
          </Heading>
          <Text className="mt-[20px] max-w-[48ch] text-cream-dim" size="base">
            {content.musicWithPurpose.body}
          </Text>
        </Reveal>

        <Stagger className="grid gap-[18px]">
          {donationCommitments.map((commitment) => (
            <StaggerItem
              className="border-t-2 border-signal-teal bg-amp-black p-[26px]"
              key={commitment.id}
            >
              <Heading as="h3" size="sub">
                {commitment.organization}
              </Heading>
              <Text className="mt-[12px] text-cream-dim" size="sm">
                {commitment.contribution} from{" "}
                <em>{commitment.releaseTitle}</em>, {commitment.period}.{" "}
                {commitment.basis} {commitment.taxStatement}
              </Text>
            </StaggerItem>
          ))}
          <StaggerItem>
            <Meta className="block text-smoke" size="sm">
              {content.musicWithPurpose.note}
            </Meta>
          </StaggerItem>
        </Stagger>
      </Section>

      <Section
        innerClassName="grid grid-cols-1 items-start gap-[40px] lg:grid-cols-[0.8fr_1.2fr] lg:gap-[56px]"
        spacing="md"
        tone="sleeve"
      >
        <Reveal>
          <Heading as="h2" size="sectionSm">
            {content.form.heading}
          </Heading>
          <Text className="mt-[18px] text-ink-soft" size="base">
            {content.form.body}
          </Text>
          <Meta className="mt-[18px] block text-graphite" size="sm">
            {content.form.privacyNote}
          </Meta>
        </Reveal>

        {/* The form reveals as a single block. Nothing inside it is animated:
            fields, the error summary, and the outcome region must be present
            and focusable the moment they exist. */}
        <Reveal delay={0.08}>
          <ContactForm content={content.form} fallbackEmail={contactEmail} />
        </Reveal>
      </Section>
    </>
  );
}
