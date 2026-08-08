/**
 * The bounded service enum for `outbound_streaming_clicked`.
 *
 * The public `StreamingLink` type carries only a display label and a URL —
 * `src/content/normalize/album.ts` drops the CMS `platform` field when it
 * builds it. Rather than widen that public type or send the outbound URL
 * (which the event contract forbids outright), the service is *classified*
 * here into the same fixed list the Sanity `streamingLink` schema offers, from
 * the link's host with the label as a fallback.
 *
 * Anything unrecognised becomes `"other"`. That is the whole point: the event
 * can only ever carry one of seven values, so no arbitrary destination — and
 * no tracking parameter someone pasted into a URL — can reach a provider.
 *
 * Only *published streaming links* are instrumented. There is no global
 * outbound-link tracker on this site, and the footer's social links are not
 * instrumented either.
 */

export const STREAMING_SERVICES = [
  "spotify",
  "appleMusic",
  "bandcamp",
  "youtubeMusic",
  "amazonMusic",
  "soundcloud",
  "other",
] as const;

export type StreamingService = (typeof STREAMING_SERVICES)[number];

/** Host suffix → service. Ordered; the first match wins. */
const HOST_RULES: ReadonlyArray<readonly [string, StreamingService]> = [
  ["open.spotify.com", "spotify"],
  ["spotify.com", "spotify"],
  ["music.apple.com", "appleMusic"],
  ["itunes.apple.com", "appleMusic"],
  ["bandcamp.com", "bandcamp"],
  ["music.youtube.com", "youtubeMusic"],
  ["youtube.com", "youtubeMusic"],
  ["youtu.be", "youtubeMusic"],
  ["music.amazon.com", "amazonMusic"],
  ["amazon.com", "amazonMusic"],
  ["soundcloud.com", "soundcloud"],
];

/** Label substring → service, for links whose host is a shortener or aggregator. */
const LABEL_RULES: ReadonlyArray<readonly [string, StreamingService]> = [
  ["spotify", "spotify"],
  ["apple", "appleMusic"],
  ["bandcamp", "bandcamp"],
  ["youtube", "youtubeMusic"],
  ["amazon", "amazonMusic"],
  ["soundcloud", "soundcloud"],
];

function hostOf(href: string): string | null {
  const match = /^https?:\/\/([^/?#]+)/i.exec(href.trim());
  if (!match) return null;
  return match[1].toLowerCase().replace(/^www\./, "");
}

/**
 * Classifies a published streaming link. Never returns anything outside
 * `STREAMING_SERVICES`, and never returns any part of the URL.
 */
export function classifyStreamingService(link: {
  label?: string | null;
  href?: string | null;
}): StreamingService {
  const host = link.href ? hostOf(link.href) : null;
  if (host) {
    for (const [suffix, service] of HOST_RULES) {
      if (host === suffix || host.endsWith(`.${suffix}`)) return service;
    }
  }

  const label = link.label?.toLowerCase() ?? "";
  for (const [needle, service] of LABEL_RULES) {
    if (label.includes(needle)) return service;
  }

  return "other";
}
