import type { Metadata } from "next";
import { Archivo, Barlow_Condensed, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { AnalyticsProviders } from "@/analytics/AnalyticsProviders";
import { isAnyAnalyticsEnabled, readAnalyticsConfig } from "@/analytics/config";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { getPageContent } from "@/content/pages";
import { SkipLink } from "@/components/layout/SkipLink";
import { DraftModeTools } from "@/components/editing/DraftModeTools";
import { getSiteSettings } from "@/content";
import { MotionProvider } from "@/motion/MotionProvider";
import { JsonLdScript } from "@/seo/JsonLdScript";
import { createSeoContext } from "@/seo/metadata";
import { getMetadataOrigin } from "@/seo/site-url";
import { buildMusicGroupJsonLd, buildWebSiteJsonLd } from "@/seo/structured-data";

/** Display only — headlines, album titles, pull quotes, prices. Weight 400. */
const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
});

/** Body, navigation, controls, forms, captions. */
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

/** Dates, formats, eyebrows, track numbers, badges, metadata. */
const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  // Falls back to the placeholder settings whenever Sanity is unconfigured,
  // empty, or unreachable — see getSiteSettings/normalizeSiteSettings.
  const { settings } = await getSiteSettings();
  const seo = createSeoContext(settings, getMetadataOrigin());

  return {
    title: {
      default: seo.defaultTitle,
      template: seo.titleTemplate,
    },
    description: seo.description,
    applicationName: seo.siteName,
    // Lets pages express canonical/Open Graph URLs relative to one origin.
    // Omitted entirely when no origin is publishable — Next.js then simply
    // emits no absolute URLs rather than resolving against a guessed host.
    ...(seo.origin ? { metadataBase: new URL(seo.origin) } : {}),
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Fetched once here (not separately in SiteHeader/SiteFooter) so both
  // consume the same settings object in a single request per render, and so
  // this stays the one narrowly-scoped place doing a CMS read above the page
  // level rather than forcing every route to opt into it individually.
  const [site, navigation] = await Promise.all([
    getSiteSettings(),
    getPageContent("siteNavigation"),
  ]);
  const seo = createSeoContext(site.settings, getMetadataOrigin());
  const analyticsConfig = readAnalyticsConfig();

  return (
    <html
      className={`${instrumentSerif.variable} ${archivo.variable} ${barlowCondensed.variable} h-full`}
      lang="en"
    >
      <body className="flex min-h-full flex-col">
        {/* Reveal wrappers start their content at opacity 0 and animate it in.
            With scripting off that animation never runs, so this forces every
            one of them to its final state. Content is never hidden behind an
            animation that cannot happen. */}
        <noscript>
          <style>{`[data-reveal]{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        <SkipLink />
        {/* One Motion boundary for the whole site. `children` is already
            rendered by Server Components before it reaches this provider, so
            nothing below is converted to a Client Component by being here. */}
        <MotionProvider>
          <SiteHeader
            links={navigation.header.links}
            settings={site.settings}
            shopLabel={navigation.header.shopLabel}
          />
          <main className="flex-1" id="main-content">
            {children}
          </main>
          <SiteFooter
            contactEmail={site.contactEmail}
            navigation={navigation.footer}
            settings={site.settings}
            showAnalyticsPreferences={isAnyAnalyticsEnabled(analyticsConfig)}
            socialLinks={site.socialLinks}
          />
        </MotionProvider>
        {/* Site-level structured data. Both builders return `null` when there
            is no publishable canonical origin, and `JsonLdScript` then renders
            nothing — see src/seo/structured-data.ts for what is deliberately
            left out of these nodes. */}
        <JsonLdScript data={buildWebSiteJsonLd(seo)} />
        <JsonLdScript data={buildMusicGroupJsonLd(seo)} />
        {/* The site's single analytics boundary — a sibling of MotionProvider,
            never inside it. Every provider is off unless a deployment
            explicitly enables it, so this renders nothing at all by default.
            The environment is read here, in a Server Component, and passed
            down as an already-resolved public object: no Client Component in
            this repository reads process.env. */}
        <AnalyticsProviders config={analyticsConfig} />
        {/* Click-to-edit overlay for Studio's Presentation tool. Renders
            nothing unless Draft Mode is on. */}
        <DraftModeTools />
      </body>
    </html>
  );
}
