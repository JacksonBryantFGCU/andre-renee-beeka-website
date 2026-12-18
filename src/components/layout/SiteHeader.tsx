import Link from "next/link";
import { cn } from "@/lib/cn";
import { primaryNav, siteSettings as placeholderSiteSettings } from "@/data/site";
import type { SiteSettings } from "@/data/types";
import { Container } from "./Container";
import { MobileMenu } from "./MobileMenu";
import { NavLink } from "./NavLink";

const SHOP_HREF = "/albums";

function Wordmark({ preview, settings }: { preview: boolean; settings: SiteSettings }) {
  const content = (
    <>
      <span className="font-display text-[24px] leading-none text-cream md:text-[26px]">
        {settings.name}
      </span>
      <span className="font-meta text-[15px] tracking-[0.13em] text-smoke uppercase">
        {settings.tagline}
      </span>
    </>
  );

  const className = "flex flex-col gap-px text-left";

  if (preview) {
    return <span className={className}>{content}</span>;
  }

  return (
    <Link className={className} href="/">
      {content}
    </Link>
  );
}

/**
 * Sticky site header.
 *
 * `preview` renders the same bar without landmark roles or sticky positioning,
 * so it can be shown as an example on the design-system page without creating a
 * second banner landmark.
 */
export function SiteHeader({
  preview = false,
  settings = placeholderSiteSettings,
  links = primaryNav,
  shopLabel = "Shop Albums",
}: {
  preview?: boolean;
  /** Menu links and button text — editable in Studio → Pages → Menus & 404 page. */
  links?: typeof primaryNav;
  shopLabel?: string;
  /** Falls back to placeholder settings so the design-system preview keeps working without a fetch. */
  settings?: SiteSettings;
}) {
  const Tag = preview ? "div" : "header";

  return (
    <Tag
      className={cn(
        "border-b border-hairline bg-amp-black",
        !preview && "sticky top-0 z-[60]",
      )}
    >
      <Container className="flex h-[var(--header-height)] items-center gap-[24px] md:gap-[36px]">
        <Wordmark preview={preview} settings={settings} />

        <nav
          aria-label={preview ? "Primary navigation example" : "Primary"}
          className="ml-auto hidden items-center gap-[30px] lg:flex"
        >
          {links.map((item) => (
            <NavLink href={item.href} key={item.href}>
              {item.label}
            </NavLink>
          ))}
          <Link
            className="border border-cream bg-cream px-[20px] py-[12px] text-[15px] font-semibold text-amp-black transition-[background-color,transform] duration-200 hover:bg-sleeve active:translate-y-px"
            href={SHOP_HREF}
          >
            {shopLabel}
          </Link>
        </nav>

        {preview ? (
          <span
            aria-hidden="true"
            className="ml-auto flex h-12 w-12 items-center justify-center border border-outline-dark text-[20px] text-cream lg:hidden"
          >
            ≡
          </span>
        ) : (
          <MobileMenu
            items={links}
            shopHref={SHOP_HREF}
            siteName={settings.name}
          />
        )}
      </Container>
    </Tag>
  );
}
