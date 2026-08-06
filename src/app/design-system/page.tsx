import type { Metadata } from "next";
import { Section } from "@/components/layout/Section";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { AlbumArt } from "@/components/media/AlbumArt";
import { PlaceholderMedia } from "@/components/media/PlaceholderMedia";
import { AvailabilityBadge, CauseBadge } from "@/components/ui/Badge";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Button } from "@/components/ui/Button";
import { DonationDisclosure } from "@/components/ui/DonationDisclosure";
import { EditorialNote } from "@/components/ui/EditorialNote";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Heading } from "@/components/ui/Heading";
import { Meta } from "@/components/ui/Meta";
import { PullQuote } from "@/components/ui/PullQuote";
import { Text } from "@/components/ui/Text";
import { TextLink } from "@/components/ui/TextLink";
import { featuredAlbum } from "@/data/albums";
import { quotes } from "@/data/artists";
import { collaborationEditorialNote } from "@/data/collaborations";
import { donationCommitments } from "@/data/donations";
import type { MediaRatio, MediaTreatment } from "@/data/types";

/**
 * Internal reference page. Not public content: excluded from the sitemap and
 * `Disallow`ed in robots.txt via `NON_PUBLIC_PATH_PREFIXES`, plus this
 * page-level `noindex` for the case where a crawler reaches it by link
 * rather than by crawling. No canonical URL and no social metadata.
 */
export const metadata: Metadata = {
  title: "Design system",
  robots: { index: false, follow: false },
};

/* -------------------------------------------------------------------------- */

const approvedPalette = [
  { name: "Amplifier Black", hex: "#151515", use: "Header, footer, gallery, high-contrast editorial sections" },
  { name: "Warm Record Sleeve", hex: "#F1E6D2", use: "Main light background — catalog, articles, story sections" },
  { name: "Midnight Stage Blue", hex: "#183A5A", use: "Hero, featured album, player background, section transitions" },
  { name: "Electric Denim", hex: "#28658A", use: "Links, hover, selected tabs, audio progress, focus rings" },
  { name: "Archive Teal", hex: "#1B4B4E", use: "Fifth surface — Across the Years, pull quotes, cause badge" },
  { name: "Signal Teal", hex: "#7FBEBB", use: "Accents on dark — eyebrows, dates, fine rules, play control" },
  { name: "Stage Cream", hex: "#F5EDDE", use: "Text and headings on dark, light cards, dark-section buttons" },
  { name: "Charcoal Ink", hex: "#191817", use: "Body text and headings on light surfaces" },
  { name: "Smoke Gray", hex: "#9C9991", use: "Secondary text and captions on dark backgrounds" },
  { name: "Muted Graphite", hex: "#5F5B56", use: "Secondary text and captions on light backgrounds" },
  { name: "Border Sand", hex: "#D2C3AB", use: "Borders, dividers, input outlines, card separators" },
];

const supportingPalette = [
  { name: "Cream Dim", hex: "#E4DAC6", use: "Body copy on blue and teal fields" },
  { name: "Cream Mute", hex: "#D9C9AE", use: "De-emphasised inline note on blue" },
  { name: "Ink Soft", hex: "#2C2A27", use: "Body copy on sleeve cream" },
  { name: "Hairline", hex: "#2C2C2C", use: "Header and footer rules on black" },
  { name: "Outline Dark", hex: "#4A4A4A", use: "Chip and mobile-menu borders on black" },
  { name: "Denim Deep", hex: "#1D4C69", use: "Link hover on light surfaces" },
  { name: "Signal Teal Hover", hex: "#A5D3D0", use: "Play control hover" },
  { name: "Disabled", hex: "#C6D2DA", use: "Disabled button fill (text #6E7C85)" },
  { name: "Loading", hex: "#9FB4C4", use: "Submitting button fill" },
  { name: "Form Error", hex: "#F5D6C2", use: "Inline form error text on blue" },
  { name: "Frame", hex: "#1E1E1E", use: "Placeholder frame base" },
  { name: "Frame BW", hex: "#252525", use: "Black-and-white treatment slate" },
  { name: "Frame Stage", hex: "#20404F", use: "Cool stage-light treatment slate" },
  { name: "Frame Archive", hex: "#2A3A38", use: "Archival treatment slate" },
  { name: "Frame Key", hex: "#A9C5CE", use: "Caption key on the stage-light treatment" },
];

const treatmentExamples: { treatment: MediaTreatment; label: string; note: string }[] = [
  { treatment: "bw", label: "Full band mid-set", note: "High-contrast black and white" },
  { treatment: "blue", label: "Audience silhouettes", note: "Blue duotone" },
  { treatment: "stage", label: "Vocal mic under stage light", note: "Cool stage light" },
  { treatment: "archive", label: "Contact sheet, early sessions", note: "Archival, with scanlines" },
  { treatment: "neutral", label: "Album cover", note: "Neutral — album artwork" },
];

const ratioExamples: { ratio: MediaRatio; note: string }[] = [
  { ratio: "4/5", note: "Album artwork, portraits, gallery" },
  { ratio: "3/2", note: "Press and story cards" },
  { ratio: "4/3", note: "Archive hero" },
  { ratio: "16/9", note: "Wide gallery tiles" },
  { ratio: "1/1", note: "Road-case material" },
];

/* -------------------------------------------------------------------------- */

function Swatch({ name, hex, use }: { name: string; hex: string; use: string }) {
  return (
    <div className="border border-sand">
      <div className="h-[120px]" style={{ backgroundColor: hex }} />
      <div className="bg-cream p-[14px]">
        <p className="m-0 font-display text-[22px] leading-[1.1]">{name}</p>
        <p className="mt-[5px] font-meta text-[18px] tracking-[0.08em] text-graphite uppercase">
          {hex}
        </p>
        <p className="mt-[8px] text-[15px] leading-[1.55] text-ink-soft">{use}</p>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-sand pb-[24px] last:border-b-0">
      <Meta className="text-graphite" size="base" tracking="wide">
        {label}
      </Meta>
      <div className="mt-[12px]">{children}</div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export default function DesignSystemPage() {
  return (
    <>
      <Section spacing="sm" tone="black">
        <Eyebrow tone="dark">Internal reference · not indexed</Eyebrow>
        <Heading as="h1" className="mt-[20px]" size="brand">
          Electric Soul Archive
        </Heading>
        <Text className="mt-[26px] max-w-[64ch] text-smoke" size="lede">
          The approved design system for Andre &amp; Renee Beeka. Every value on
          this page is taken from{" "}
          <code className="font-meta text-[18px] tracking-[0.06em]">
            design-reference/Beeka Site v3.dc.html
          </code>
          . This route is a development aid: it is marked noindex and is not
          linked from site navigation.
        </Text>
      </Section>

      {/* Palette ------------------------------------------------------------ */}
      <Section spacing="lg" tone="sleeve">
        <Heading as="h2" size="section">
          Palette
        </Heading>
        <Text className="mt-[12px] max-w-[78ch] text-ink-soft" size="sm">
          Section rhythm runs black → blue → cream → black → teal → black → cream
          → blue. Midnight Stage Blue is the primary action colour on light
          surfaces, with Electric Denim on hover and for links. There are no warm
          accents in this identity.
        </Text>
        <div className="mt-[34px] grid grid-cols-1 gap-[20px] md:grid-cols-2 lg:grid-cols-4">
          {approvedPalette.map((color) => (
            <Swatch key={color.hex} {...color} />
          ))}
        </div>

        <Heading as="h3" className="mt-[56px]" size="sub">
          Supporting values
        </Heading>
        <Text className="mt-[10px] max-w-[78ch] text-ink-soft" size="sm">
          Used by the export but outside the named palette.
        </Text>
        <div className="mt-[20px] grid grid-cols-1 gap-[20px] md:grid-cols-2 lg:grid-cols-4">
          {supportingPalette.map((color) => (
            <Swatch key={color.hex} {...color} />
          ))}
        </div>
      </Section>

      {/* Typography --------------------------------------------------------- */}
      <Section spacing="lg" tone="blue">
        <Heading as="h2" size="section">
          Typography
        </Heading>
        <div className="mt-[34px] grid grid-cols-1 gap-[56px] lg:grid-cols-[1fr_340px]">
          <div className="flex flex-col gap-[24px]">
            {[
              { label: "Hero · Instrument Serif · 96 / 64 / 50", size: "hero" as const, sample: "Decades of rhythm" },
              { label: "Page heading · 80 / 64 / 50", size: "page" as const, sample: "Across the Years" },
              { label: "Section heading · 52 / 40 / 33", size: "section" as const, sample: "Press & stories" },
              { label: "Album title · 34 / 26", size: "card" as const, sample: "Field Notes, Volume One" },
              { label: "Sub heading · 30 / 26", size: "sub" as const, sample: "Contrast instead of calm" },
            ].map((item) => (
              <div
                className="border-b border-signal-teal/45 pb-[24px] last:border-b-0"
                key={item.label}
              >
                <Meta className="text-signal-teal" size="base" tracking="wide">
                  {item.label}
                </Meta>
                <Heading as="p" className="mt-[12px]" size={item.size}>
                  {item.sample}
                </Heading>
              </div>
            ))}

            <div className="border-b border-signal-teal/45 pb-[24px]">
              <Meta className="text-signal-teal" size="base" tracking="wide">
                Body · Archivo 400 · lede 21 / intro 20 / base 18 / small 17
              </Meta>
              <Text className="mt-[12px] max-w-[56ch] text-cream-dim" size="lede">
                Archivo carries every functional surface: descriptions, prices,
                forms, article text, and interface labels.
              </Text>
              <Text className="mt-[10px] max-w-[56ch] text-cream-dim" size="base">
                It stays neutral so the display face and the photography do the
                talking.
              </Text>
            </div>

            <div>
              <Meta className="text-signal-teal" size="base" tracking="wide">
                Metadata · Barlow Condensed · 16–22 · 0.08–0.14em uppercase
              </Meta>
              <div className="mt-[12px] flex flex-wrap gap-[26px]">
                <Meta size="lg">Released March 2025</Meta>
                <Meta className="text-signal-teal" size="lg">
                  Vinyl · CD · Digital
                </Meta>
                <Meta className="text-smoke" size="lg">
                  Toured with · to be confirmed
                </Meta>
              </div>
            </div>
          </div>

          <aside className="border-t-2 border-signal-teal bg-amp-black p-[28px]">
            <Eyebrow tone="dark">Roles</Eyebrow>
            <ul className="mt-[16px] flex list-none flex-col gap-[14px] p-0 text-[16px] leading-[1.6] text-cream-dim">
              <li>
                <strong className="block font-display text-[22px] font-normal">
                  Instrument Serif
                </strong>
                Display only — headlines, album titles, pull quotes, prices.
                Never body copy. Weight 400, roman and italic.
              </li>
              <li>
                <strong className="block text-[18px] font-semibold">Archivo</strong>
                Body, navigation, buttons, forms, product information, captions.
                400 / 500 / 600.
              </li>
              <li>
                <strong className="block font-meta text-[20px] font-semibold tracking-[0.06em] uppercase">
                  Barlow Condensed
                </strong>
                Dates, formats, track numbers, eyebrows, availability,
                collaborator labels. Never body copy. 400 / 500 / 600.
              </li>
            </ul>
          </aside>
        </div>
      </Section>

      {/* Buttons, links, eyebrows ------------------------------------------- */}
      <Section spacing="lg" tone="sleeve">
        <Heading as="h2" size="section">
          Buttons, links, and labels
        </Heading>
        <div className="mt-[34px] grid grid-cols-1 gap-[24px] lg:grid-cols-2">
          <div className="border border-sand bg-cream p-[28px]">
            <Meta className="text-graphite" size="base" tracking="wide">
              On light — primary &amp; secondary
            </Meta>
            <div className="mt-[18px] flex flex-wrap gap-[12px]">
              <Button size="lg">Buy Album</Button>
              <Button disabled size="lg">
                Disabled
              </Button>
            </div>
            <div className="mt-[14px] flex flex-wrap gap-[12px]">
              <Button size="lg" variant="outline">
                Preview a track
              </Button>
              <Button size="sm" variant="outline">
                View album
              </Button>
            </div>
            <div className="mt-[20px] flex flex-wrap gap-[24px] text-[17px]">
              <TextLink href="/design-system">Default link</TextLink>
              <TextLink external href="https://example.com">
                External link
              </TextLink>
            </div>
            <div className="mt-[20px] flex flex-wrap items-center gap-[24px]">
              <Eyebrow tone="light">Featured release</Eyebrow>
              <Meta className="text-graphite" size="base">
                2025 · 11 tracks · Vinyl · CD · Digital
              </Meta>
            </div>
          </div>

          <div className="bg-amp-black p-[28px]">
            <Meta className="text-signal-teal" size="base" tracking="wide">
              On dark — primary &amp; secondary
            </Meta>
            <div className="mt-[18px] flex flex-wrap gap-[12px]">
              <Button size="xl" variant="primaryOnDark">
                Explore the Music
              </Button>
              <Button size="xl" variant="outlineOnDark">
                Across the Years
              </Button>
            </div>
            <div className="mt-[20px] flex flex-wrap gap-[24px] text-[17px]">
              <TextLink href="/design-system" tone="dark">
                Default link
              </TextLink>
              <TextLink external href="https://example.com" tone="dark">
                External link
              </TextLink>
            </div>
            <div className="mt-[20px] flex flex-wrap items-center gap-[24px]">
              <Eyebrow tone="dark">Across the years</Eyebrow>
              <Meta className="text-smoke" size="base">
                Relationship to be confirmed
              </Meta>
            </div>
            <div className="mt-[24px]">
              <Breadcrumbs
                items={[
                  { label: "Home", href: "/" },
                  { label: "Music", href: "/albums" },
                  { label: featuredAlbum.title },
                ]}
              />
            </div>
          </div>
        </div>

        <div className="mt-[24px] border border-sand bg-cream p-[28px]">
          <Meta className="text-graphite" size="base" tracking="wide">
            Breadcrumbs on light
          </Meta>
          <div className="mt-[12px]">
            <Breadcrumbs
              items={[
                { label: "Home", href: "/" },
                { label: "Music", href: "/albums" },
                { label: featuredAlbum.title },
              ]}
              tone="light"
            />
          </div>
        </div>
      </Section>

      {/* Album states -------------------------------------------------------- */}
      <Section spacing="lg" tone="sleeve">
        <Heading as="h2" size="section">
          Album artwork and availability
        </Heading>
        <Text className="mt-[12px] max-w-[70ch] text-ink-soft" size="sm">
          Artwork is supplied at 8 × 10 and always presented at 4:5. Availability
          sits flush in the top-left corner; the cause flag sits opposite it.
        </Text>
        <div className="mt-[34px] grid grid-cols-1 gap-[26px] md:grid-cols-2 lg:grid-cols-4">
          <div>
            <AlbumArt
              cover={featuredAlbum.cover}
              overlay={
                <AvailabilityBadge
                  availability="available"
                  className="absolute top-0 left-0"
                />
              }
            />
            <Heading as="h3" className="mt-[14px]" size="item">
              Available
            </Heading>
          </div>
          <div>
            <AlbumArt
              cover={featuredAlbum.cover}
              overlay={
                <>
                  <AvailabilityBadge
                    availability="available"
                    className="absolute top-0 left-0"
                  />
                  <CauseBadge className="absolute top-0 right-0" />
                </>
              }
            />
            <Heading as="h3" className="mt-[14px]" size="item">
              Cause release
            </Heading>
          </div>
          <div>
            <AlbumArt
              cover={{ ...featuredAlbum.cover, kind: "placeholder", label: "Winter Kitchen album cover", treatment: "bw", ratio: "4/5" }}
              overlay={
                <AvailabilityBadge
                  availability="soldOut"
                  className="absolute top-0 left-0"
                />
              }
            />
            <Heading as="h3" className="mt-[14px]" size="item">
              Sold out
            </Heading>
          </div>
          <div>
            <AlbumArt
              cover={{ kind: "placeholder", label: "Salt & Cedar album cover", treatment: "neutral", ratio: "4/5" }}
              caption="Artwork placeholder · 8 × 10 (4:5)"
              overlay={
                <AvailabilityBadge
                  availability="comingSoon"
                  className="absolute top-0 left-0"
                />
              }
            />
            <Heading as="h3" className="mt-[14px]" size="item">
              Coming soon
            </Heading>
          </div>
        </div>
      </Section>

      {/* Photo treatments and ratios ----------------------------------------- */}
      <Section spacing="lg" tone="black">
        <Heading as="h2" size="section">
          Photographic treatments
        </Heading>
        <Text className="mt-[12px] max-w-[70ch] text-smoke" size="sm">
          Placeholder frames are drawn in CSS. No remote image services are used.
          Each frame carries the description of the photograph that belongs
          there, so the gap is visible rather than disguised.
        </Text>
        <div className="mt-[34px] grid grid-cols-1 gap-[16px] md:grid-cols-2 lg:grid-cols-5">
          {treatmentExamples.map((example) => (
            <figure className="m-0" key={example.treatment}>
              <PlaceholderMedia
                media={{
                  kind: "placeholder",
                  label: example.label,
                  treatment: example.treatment,
                  ratio: "4/5",
                }}
              />
              <figcaption className="mt-[9px] font-meta text-[17px] tracking-[0.08em] text-smoke uppercase">
                {example.note}
              </figcaption>
            </figure>
          ))}
        </div>

        <Heading as="h3" className="mt-[56px]" size="sub">
          Image ratios
        </Heading>
        <div className="mt-[20px] grid grid-cols-1 gap-[16px] md:grid-cols-2 lg:grid-cols-3">
          {ratioExamples.map((example) => (
            <figure className="m-0" key={example.ratio}>
              <PlaceholderMedia
                captionPlacement="solid"
                media={{
                  kind: "placeholder",
                  label: `Ratio ${example.ratio}`,
                  treatment: "archive",
                  ratio: example.ratio,
                  caption: `${example.ratio} · ${example.note}`,
                }}
              />
            </figure>
          ))}
        </div>
      </Section>

      {/* Editorial blocks ---------------------------------------------------- */}
      <Section spacing="lg" tone="sleeve">
        <Heading as="h2" size="section">
          Editorial and disclosure blocks
        </Heading>
        <div className="mt-[34px] flex flex-col gap-[34px]">
          <Row label="Donation disclosure — appears on featured release, album, and support">
            <DonationDisclosure commitment={donationCommitments[0]} />
          </Row>
          <Row label="Donation disclosure — compact">
            <DonationDisclosure commitment={donationCommitments[1]} compact />
          </Row>
          <Row label="Pull quote — inline">
            <PullQuote
              attribution={quotes[0].attribution}
              quote={quotes[0].text}
            />
          </Row>
          <Row label="Editorial note — collaboration history">
            <EditorialNote>{collaborationEditorialNote}</EditorialNote>
          </Row>
        </div>
      </Section>

      <Section spacing="md" tone="teal" width="quote">
        <Meta className="mb-[24px] block text-signal-teal" size="base" tracking="wide">
          Pull quote — feature
        </Meta>
        <PullQuote
          attribution={quotes[1].attribution}
          quote={quotes[1].text}
          variant="feature"
        />
      </Section>

      {/* Section tones ------------------------------------------------------- */}
      <Section spacing="lg" tone="sleeve">
        <Heading as="h2" size="section">
          Section tones
        </Heading>
        <Text className="mt-[12px] max-w-[70ch] text-ink-soft" size="sm">
          The site&rsquo;s rhythm comes from alternating these surfaces, not from
          spacing or decoration.
        </Text>
        <div className="mt-[34px] grid grid-cols-1 gap-[24px] md:grid-cols-2">
          {[
            { tone: "Amplifier Black", className: "bg-amp-black text-cream", body: "text-smoke" },
            { tone: "Midnight Stage Blue", className: "bg-stage-blue text-cream", body: "text-cream-dim" },
            { tone: "Archive Teal", className: "bg-archive-teal text-cream", body: "text-cream-dim" },
            { tone: "Warm Record Sleeve", className: "bg-sleeve text-ink border border-sand", body: "text-ink-soft" },
          ].map((example) => (
            <div className={`p-[30px] ${example.className}`} key={example.tone}>
              <Heading as="h3" size="sub">
                {example.tone}
              </Heading>
              <p className={`mt-[12px] text-[17px] leading-[1.7] ${example.body}`}>
                Body copy on this surface, with a heading above it, showing the
                approved text colours for the tone.
              </p>
            </div>
          ))}
        </div>
      </Section>

      {/* Chrome examples ----------------------------------------------------- */}
      <Section spacing="lg" tone="sleeve">
        <Heading as="h2" size="section">
          Header and footer
        </Heading>
        <Text className="mt-[12px] max-w-[70ch] text-ink-soft" size="sm">
          Shown here as non-sticky examples without landmark roles — the live
          header and footer surround this page. The header is 78px tall; the
          desktop navigation is replaced by the full-screen menu below 1000px.
        </Text>
        <div className="mt-[34px] flex flex-col gap-[34px]">
          <Row label="Header">
            <SiteHeader preview />
          </Row>
          <Row label="Footer">
            <SiteFooter preview />
          </Row>
        </div>
      </Section>
    </>
  );
}
