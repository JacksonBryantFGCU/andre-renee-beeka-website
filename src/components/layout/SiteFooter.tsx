import Link from "next/link";
import { AnalyticsPreferencesButton } from "@/analytics/AnalyticsPreferencesButton";
import { cn } from "@/lib/cn";
import {
  footerDetailNav,
  footerNav,
  siteSettings as placeholderSiteSettings,
  socialLinks as placeholderSocialLinks,
} from "@/data/site";
import type { SiteSettings, SocialLink } from "@/data/types";
import { Reveal } from "@/motion/Reveal";
import { Container } from "./Container";

const columnHeading =
  "m-0 mb-[14px] font-meta text-[17px] tracking-[0.14em] text-signal-teal uppercase";

const listLink =
  "text-[17px] text-cream underline-offset-[3px] transition-colors duration-200 hover:text-signal-teal hover:underline";

const chip =
  "inline-block border border-outline-dark px-[15px] py-[10px] font-meta text-[17px] tracking-[0.08em] whitespace-nowrap uppercase transition-colors duration-200";

export function SiteFooter({
  preview = false,
  settings = placeholderSiteSettings,
  contactEmail = null,
  socialLinks = placeholderSocialLinks,
  navigation,
  showAnalyticsPreferences = true,
}: {
  /**
   * Whether to show the "Analytics preferences" link. The root layout passes
   * false while every analytics provider is switched off, so a site with no
   * analytics shows nothing about analytics.
   */
  showAnalyticsPreferences?: boolean;
  /** Column headings and links — editable in Studio → Pages → Menus & 404 page. */
  navigation?: {
    exploreHeading: string;
    exploreLinks: typeof footerNav;
    detailsHeading: string;
    detailLinks: typeof footerDetailNav;
  };
  preview?: boolean;
  /** Falls back to placeholder settings so the design-system preview keeps working without a fetch. */
  settings?: SiteSettings;
  /** From Studio → Site Settings. Shown as the way to get in touch. */
  contactEmail?: string | null;
  socialLinks?: SocialLink[];
}) {
  const Tag = preview ? "div" : "footer";
  const nav = navigation ?? {
    exploreHeading: "Explore",
    exploreLinks: footerNav,
    detailsHeading: "Details",
    detailLinks: footerDetailNav,
  };

  // Links without a destination yet are left out rather than shown inert.
  const liveSocialLinks = socialLinks.flatMap(({ label, href }) => (href ? [{ label, href }] : []));
  const detailLinks = nav.detailLinks.flatMap(({ label, href }) => (href ? [{ label, href }] : []));

  return (
    <Tag className={cn("bg-amp-black text-cream", preview && "border border-hairline")}>
      {/* One reveal for the whole footer, and nothing continuous: a footer
          that animates on every visit to the bottom of a page becomes noise.
          The legal line below is deliberately left out of it. */}
      <Container className="pt-[64px] pb-[36px]">
        <Reveal
          className="grid grid-cols-1 gap-[44px] md:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr]"
          variant="fadeUpSm"
        >
          <div>
            <p className="m-0 font-display text-[30px]">{settings.name}</p>
            <p className="mt-[12px] max-w-[38ch] text-[17px] leading-[1.7] text-smoke">
              {settings.description}
            </p>
            {contactEmail ? (
              <p className="mt-[14px] mb-0">
                <a className={listLink} href={`mailto:${contactEmail}`}>
                  {contactEmail}
                </a>
              </p>
            ) : null}
            {liveSocialLinks.length > 0 ? (
            <ul className="mt-[20px] flex list-none flex-wrap gap-[10px] p-0">
              {liveSocialLinks.map((link) => (
                <li key={link.label}>
                  <a
                    className={cn(chip, "text-cream hover:border-signal-teal")}
                    href={link.href}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {link.label}
                    <span aria-hidden="true"> ↗</span>
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
            ) : null}
          </div>

          <nav aria-label={preview ? "Footer navigation example" : "Footer"}>
            <h2 className={columnHeading}>{nav.exploreHeading}</h2>
            <ul className="flex list-none flex-col gap-[11px] p-0">
              {nav.exploreLinks.map((item) => (
                <li key={item.href}>
                  <Link className={listLink} href={item.href}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {detailLinks.length > 0 ? (
          <div>
            <h2 className={columnHeading}>{nav.detailsHeading}</h2>
            <ul className="flex list-none flex-col gap-[11px] p-0">
              {detailLinks.map((item) => (
                <li key={item.label}>
                  <Link className={listLink} href={item.href}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          ) : null}
        </Reveal>
      </Container>

      <Container className="pb-[40px]">
        {/* The legal line, plus the one control that reopens the analytics
            preference. Styled as part of the same sentence-level text rather
            than as an action, so the footer's layout is unchanged. */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-[20px] gap-y-[8px] border-t border-hairline pt-[20px]">
          <p className="m-0 text-[16px] leading-[1.7] text-smoke">
            {settings.legalNotice} {settings.copyright}
          </p>
          {showAnalyticsPreferences ? (
            <AnalyticsPreferencesButton className="cursor-pointer border-0 bg-transparent p-0 text-[16px] text-smoke underline underline-offset-[3px] hover:text-signal-teal" />
          ) : null}
        </div>
      </Container>
    </Tag>
  );
}
