/** Keyboard-only shortcut past the header. Visible on focus. */
export function SkipLink() {
  return (
    <a
      className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[100] focus:border focus:border-cream focus:bg-amp-black focus:px-4 focus:py-3 focus:text-[16px] focus:font-semibold focus:text-cream"
      href="#main-content"
    >
      Skip to content
    </a>
  );
}
