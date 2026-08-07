"use client";

import { AnimatePresence, m, useIsPresent, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { NavItem } from "@/data/types";
import { duration, ease, stagger } from "@/motion/config";
import { Stagger, StaggerItem } from "@/motion/Stagger";

const FOCUSABLE =
  'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * The panel, split out from `MobileMenu` so it can call `useIsPresent`.
 *
 * That hook is what keeps the exit animation honest. While the panel is
 * animating out it is still in the DOM, but focus has already returned to the
 * trigger and the key handler has been torn down — so for those ~180ms it
 * would be an un-trapped, still-tabbable dialog. `inert` removes it from the
 * focus order and the accessibility tree for exactly that window, and the
 * panel drops `aria-modal` at the same time so no screen reader is told a
 * modal is open while it is disappearing.
 */
function MenuPanel({
  items,
  siteName,
  shopHref,
  onClose,
  panelRef,
}: {
  items: NavItem[];
  siteName: string;
  shopHref: string;
  onClose: () => void;
  panelRef: RefObject<HTMLDivElement | null>;
}) {
  const isPresent = useIsPresent();
  const reduced = useReducedMotion();

  return (
    <m.div
      animate={{ opacity: 1, y: 0 }}
      aria-label="Site menu"
      aria-modal={isPresent ? "true" : undefined}
      className="fixed inset-0 z-[90] flex flex-col bg-amp-black px-[24px] pt-[22px] pb-[36px] text-cream"
      exit={{ opacity: 0, y: reduced ? 0 : -8 }}
      id="mobile-menu"
      inert={!isPresent}
      initial={{ opacity: 0, y: reduced ? 0 : -8 }}
      ref={panelRef}
      role="dialog"
      transition={{
        duration: isPresent ? duration.ui : duration.micro,
        ease: isPresent ? ease.standard : ease.exit,
      }}
    >
      <div className="flex items-center justify-between gap-4">
        <span className="font-display text-[24px]">{siteName}</span>
        <button
          className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center border border-outline-dark bg-transparent text-cream transition-colors duration-200 hover:border-signal-teal"
          onClick={onClose}
          type="button"
        >
          <span aria-hidden="true" className="text-[18px] leading-none">
            ✕
          </span>
          <span className="sr-only">Close menu</span>
        </button>
      </div>

      <Stagger
        aria-label="Mobile"
        as="nav"
        className="mt-[26px] flex flex-col"
        delayChildren={0.04}
        onMount
        step={stagger.tight}
      >
        {items.map((item) => (
          <StaggerItem key={item.href}>
            <Link
              className="block border-b border-hairline py-[18px] font-display text-[36px] text-cream transition-colors duration-200 hover:text-signal-teal"
              href={item.href}
              onClick={onClose}
            >
              {item.label}
            </Link>
          </StaggerItem>
        ))}
      </Stagger>

      <Stagger
        className="mt-[28px]"
        delayChildren={0.04 + items.length * stagger.tight}
        onMount
      >
        <StaggerItem>
          <Link
            className="flex items-center justify-center border border-cream bg-cream p-[18px] text-[16px] font-semibold text-amp-black transition-[background-color,transform] duration-200 hover:bg-sleeve active:translate-y-px"
            href={shopHref}
            onClick={onClose}
          >
            Shop Albums
          </Link>
        </StaggerItem>
      </Stagger>
    </m.div>
  );
}

/**
 * Full-screen navigation for viewports below 1000px.
 *
 * Owns its trigger so the button and the panel stay in sync. Focus moves into
 * the panel on open, is trapped while it is open, and returns to the trigger on
 * close. Escape closes it, as does navigating to another route.
 *
 * Adding motion changed none of that. Every accessibility behaviour below is
 * still driven by `open` and runs the instant it flips, independently of how
 * long the panel takes to animate — see `MenuPanel` for how the exit window is
 * kept safe.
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

      <AnimatePresence>
        {open ? (
          <MenuPanel
            items={items}
            onClose={close}
            panelRef={panelRef}
            shopHref={shopHref}
            siteName={siteName}
          />
        ) : null}
      </AnimatePresence>
    </>
  );
}
