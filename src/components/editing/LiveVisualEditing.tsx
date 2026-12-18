"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { VisualEditing } from "next-sanity/visual-editing/client-component";

type RefreshPayload = { source: "manual" | "mutation" };

/**
 * The click-to-edit overlay, with live refresh.
 *
 * By default next-sanity only re-renders the preview on edits when the site
 * fetches through `defineLive`/`<SanityLive />`. This site fetches through
 * `src/content/*` instead, so here every saved edit (a "mutation") and the
 * preview's own reload button ("manual") simply ask Next.js to re-render the
 * page on the server. Draft Mode makes that render read the latest drafts.
 * The returned promise tells Studio's preview to show its "refreshing" state
 * briefly.
 */
export function LiveVisualEditing() {
  const router = useRouter();

  const refresh = useCallback(
    (payload: RefreshPayload) => {
      if (payload.source === "manual" || payload.source === "mutation") {
        router.refresh();
        return new Promise<void>((resolve) => setTimeout(resolve, 1000));
      }
      return false as const;
    },
    [router],
  );

  return <VisualEditing refresh={refresh} />;
}
