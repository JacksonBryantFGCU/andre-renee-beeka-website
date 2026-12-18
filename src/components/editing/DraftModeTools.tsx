import { draftMode } from "next/headers";
import { ExitPreviewLink } from "./ExitPreviewLink";
import { LiveVisualEditing } from "./LiveVisualEditing";

/**
 * Renders nothing for normal visitors. While Draft Mode is on it mounts the
 * click-to-edit overlay that Studio's Presentation tool talks to, plus an
 * "Exit preview" link for anyone who ends up in draft mode outside Studio.
 */
export async function DraftModeTools() {
  const { isEnabled } = await draftMode();
  if (!isEnabled) return null;

  return (
    <>
      <LiveVisualEditing />
      <ExitPreviewLink />
    </>
  );
}
