"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * Shown only when a draft preview is open in a normal browser tab. Inside
 * Studio (where the page is framed) it stays hidden — Studio has its own
 * controls there.
 */
export function ExitPreviewLink() {
  const standalone = useSyncExternalStore(
    noopSubscribe,
    () => window.self === window.top,
    () => false,
  );

  if (!standalone) return null;

  return (
    <a
      className="fixed right-4 bottom-4 z-50 rounded-full bg-ink px-4 py-2 text-sm text-cream shadow-lg"
      href="/api/draft-mode/disable"
    >
      Previewing drafts — exit preview
    </a>
  );
}
