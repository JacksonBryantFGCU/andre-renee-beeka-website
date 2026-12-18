import { defineEnableDraftMode } from "next-sanity/draft-mode";
import { client } from "@/sanity/lib/client";

/**
 * Studio's Presentation tool calls this when it opens the site in its preview
 * pane. `defineEnableDraftMode` checks a one-time secret that Studio writes to
 * the dataset before switching Draft Mode on, so a visitor cannot turn on
 * draft previews by guessing this URL. Needs `SANITY_API_READ_TOKEN`
 * (a Viewer token is enough).
 */
export const { GET } = defineEnableDraftMode({
  client: client.withConfig({ token: process.env.SANITY_API_READ_TOKEN }),
});
