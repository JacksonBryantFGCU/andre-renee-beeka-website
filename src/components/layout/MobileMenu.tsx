"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { NavItem } from "@/data/types";

const FOCUSABLE =
  'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Full-screen navigation for viewports below 1000px.
 *
 * Owns its trigger so the button and the panel stay in sync. Focus moves into
 * the panel on open, is trapped while it is open, and returns to the trigger on
 * close. Escape closes it, as does navigating to another route.
 */
export function MobileMenu({
  items,
  siteName,
  shopHref,
}: {
  items: NavItem[];
  siteName: string;
  shopHref: string;
}) {
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  const close = useCallback(() => setOpen(false), []);

  // Close on navigation, including browser back and forward. Adjusting state
  // during render avoids an extra commit with the stale panel still visible.
  if (open && openedAt !== null && openedAt !== pathname) {
    setOpen(false);
    setOpenedAt(null);
  }

  useEffect(() => {
    if (!open) return;

    const panel = panelRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const { body } = document;
    const previousOverflow = body.style.overflow;
    body.style.overflow = "hidden";

    panel?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }

      if (event.key !== "Tab" || !panel) return;

      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE),
      ).filter((element) => element.offsetParent !== null);
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || !panel.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        aria-controls="mobile-menu"
        aria-expanded={open}
        className="ml-auto flex h-12 w-12 cursor-pointer items-center justify-center border border-outline-dark bg-transparent text-cream transition-colors duration-200 hover:border-signal-teal lg:hidden"
        onClick={() => {
          setOpenedAt(pathname);
          setOpen(true);
        }}
        ref={triggerRef}
        type="button"
      >
        <span aria-hidden="true" className="text-[20px] leading-none">
          ≡
        </span>
        <span className="sr-only">Open menu</span>
      </button>

      {open ? (
        <div
          aria-label="Site menu"
          aria-modal="true"
          className="fixed inset-0 z-[90] flex flex-col bg-amp-black px-[24px] pt-[22px] pb-[36px] text-cream"
          id="mobile-menu"
          ref={panelRef}
          role="dialog"
        >
          <div className="flex items-center justify-between gap-4">
            <span className="font-display text-[24px]">{siteName}</span>
            <button
              className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center border border-outline-dark bg-transparent text-cream transition-colors duration-200 hover:border-signal-teal"
              onClick={close}
              type="button"
            >
              <span aria-hidden="true" className="text-[18px] leading-none">
                ✕
              </span>
              <span className="sr-only">Close menu</span>
            </button>
          </div>

          <nav aria-label="Mobile" className="mt-[26px] flex flex-col">
            {items.map((item) => (
              <Link
                className="border-b border-hairline py-[18px] font-display text-[36px] text-cream transition-colors duration-200 hover:text-signal-teal"
                href={item.href}
                key={item.href}
                onClick={close}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <Link
            className="mt-[28px] flex items-center justify-center border border-cream bg-cream p-[18px] text-[16px] font-semibold text-amp-black transition-colors duration-200 hover:bg-sleeve"
            href={shopHref}
            onClick={close}
          >
            Shop Albums
          </Link>
        </div>
      ) : null}
    </>
  );
}
