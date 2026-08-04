import type { Metadata } from "next";
import { Archivo, Barlow_Condensed, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SkipLink } from "@/components/layout/SkipLink";
import { siteSettings } from "@/data/site";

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

export const metadata: Metadata = {
  title: {
    default: `${siteSettings.name} — ${siteSettings.tagline}`,
    template: `%s — ${siteSettings.name}`,
  },
  description: siteSettings.description,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      className={`${instrumentSerif.variable} ${archivo.variable} ${barlowCondensed.variable} h-full`}
      lang="en"
    >
      <body className="flex min-h-full flex-col">
        <SkipLink />
        <SiteHeader />
        <main className="flex-1" id="main-content">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
