"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

/**
 * Desktop primary-navigation link.
 *
 * Client-side for one reason: the current route. That gives the link a real
 * `aria-current="page"`, which is what actually communicates the active
 * section — the underline is decoration on top of it, never the only signal.
 *
 * The underline is a CSS `scaleX` transition rather than a Motion animation.
 * It is a two-state transform with no orchestration and no exit behaviour, so
 * a JavaScript animation would add weight and buy nothing. Transforming a
 * pseudo-underline also avoids animating `border-color`, which the previous
 * implementation did and which cannot be composited.
 *
 * The global reduced-motion rule in `globals.css` collapses this transition
 * along with every other one on the site.
 */
export function NavLink({ href, children }: { href: string; children: string }) {
  const pathname = usePathname();
  // "/" must match exactly, or it would be the active section everywhere.
  const active =
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      aria-current={active ? "page" : undefined}
      className="group relative py-2 text-[16px] font-medium text-cream transition-colors duration-200 hover:text-signal-teal"
      href={href}
    >
      {children}
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-x-0 bottom-0 h-[2px] origin-left bg-denim transition-transform duration-200 ease-out",
          active
            ? "scale-x-100"
            : "scale-x-0 group-hover:scale-x-100 group-focus-visible:scale-x-100",
        )}
      />
    </Link>
  );
}
