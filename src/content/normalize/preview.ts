import type { Track, VerificationStatus } from "@/data/types";

/**
 * Public preview-source resolution.
 *
 * This module decides — from raw Sanity track fields — whether a track has a
 * *usable* public preview, and produces the only preview information the
 * browser is ever given. It is deliberately free of Sanity, React, and Next
 * imports so the content layer (`normalize/album.ts`) and the read-only
 * diagnostic (`scripts/audio-diagnose.ts`) share one implementation.
 *
 * Two rules matter more than the rest:
 *
 * 1. `previewEnabled` alone never makes a track playable. It records editorial
 *    *intent*; a usable source must also exist. The UI renders "preview
 *    unavailable" for intent without a source, which is a normal state, not an
 *    error.
 * 2. Nothing from the paid-download side of the site can reach this module.
 *    Preview sources are Sanity file assets or author-entered public URLs
 *    only — never the private R2 object key, never a presigned download URL.
 *    See README "Public previews vs. paid downloads".
 */

/** Where a playable preview comes from. `"none"` means there is nothing to play. */
export type PreviewSourceType = "sanityFile" | "external" | "none";

/**
 * Authoring problems worth surfacing to an editor. These are diagnostics, not
 * public copy — they are never rendered on the site.
 */
export type PreviewIssue =
  /** `previewEnabled` is on but neither a file nor a URL was supplied. */
  | "enabled-without-source"
  /** A source exists but `previewEnabled` is off, so it is intentionally ignored. */
  | "source-without-enable"
  /** Both a file and an external URL were supplied; the file wins. */
  | "duplicate-sources"
  /** The external URL is unparseable or uses a scheme we refuse to load. */
  | "unsafe-external-url"
  /** The source's extension is not one we recommend for public delivery. */
  | "unexpected-format";

/** Extensions browsers can be expected to play from a plain `<audio>` source. */
const PLAYABLE_EXTENSIONS = new Set(["mp3", "m4a", "aac", "mp4", "ogg", "oga", "wav", "webm"]);

/** What we ask editors to upload. Anything else only warns — it never blocks. */
export const RECOMMENDED_EXTENSIONS = ["mp3", "m4a"] as const;

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);

/**
 * Returns `raw` if it is a URL we are willing to hand to an audio element, and
 * `null` otherwise.
 *
 * Accepts absolute `http(s)` URLs and root-relative paths (`/audio/x.mp3`).
 * Everything else is refused, including `javascript:`, `data:`, `blob:`,
 * `file:` and protocol-relative `//host/x.mp3` — an author-supplied string
 * must never be able to choose the scheme the browser executes.
 */
export function safePublicAudioUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;

  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Root-relative, but not protocol-relative.
  if (trimmed.startsWith("/")) {
    return trimmed.startsWith("//") ? null : trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) return null;
  return parsed.toString();
}

/** Lowercased file extension of a URL or path, without the dot. */
export function audioExtensionOf(url: string): string | null {
  const withoutQuery = url.split(/[?#]/, 1)[0] ?? "";
  const lastSegment = withoutQuery.split("/").pop() ?? "";
  const dot = lastSegment.lastIndexOf(".");
  if (dot < 0 || dot === lastSegment.length - 1) return null;
  return lastSegment.slice(dot + 1).toLowerCase();
}

/** Raw preview fields as projected by `albumDetailFields` in the GROQ layer. */
export interface RawPreviewFields {
  previewEnabled?: boolean | null;
  previewFileUrl?: string | null;
  previewExternalUrl?: string | null;
  previewLabel?: string | null;
  previewApproxSeconds?: number | null;
  verificationStatus?: string | null;
}

/**
 * The public preview contract. Everything here is safe to serialize into the
 * page sent to the browser.
 */
export interface ResolvedPreview {
  /** Editorial intent: this track is meant to carry a preview clip. */
  enabled: boolean;
  /** The only URL the player will ever load. `null` means genuinely unplayable. */
  url: string | null;
  sourceType: PreviewSourceType;
  /** Editor-supplied clip label, e.g. "Chorus excerpt". */
  label?: string;
  /** Approximate clip length in seconds, for copy only — never used for seeking. */
  approxSeconds?: number;
  /** Whether the artists have confirmed this clip is cleared for publication. */
  verification: VerificationStatus;
  /** Authoring problems, for diagnostics only. Never shown publicly. */
  issues: PreviewIssue[];
}

/**
 * Resolves the raw fields into the public contract.
 *
 * When both a file and an external URL are set the **file wins** — it is the
 * source Studio can replace — and `duplicate-sources` is recorded so the
 * diagnostic can tell the editor to remove one.
 */
export function resolvePreview(raw: RawPreviewFields): ResolvedPreview {
  const issues: PreviewIssue[] = [];
  const enabled = raw.previewEnabled === true;

  const fileUrl = safePublicAudioUrl(raw.previewFileUrl);
  const externalRaw = typeof raw.previewExternalUrl === "string" ? raw.previewExternalUrl.trim() : "";
  const externalUrl = safePublicAudioUrl(externalRaw);

  if (externalRaw && !externalUrl) issues.push("unsafe-external-url");
  if (fileUrl && externalRaw) issues.push("duplicate-sources");

  const chosen: { url: string; sourceType: PreviewSourceType } | null = fileUrl
    ? { url: fileUrl, sourceType: "sanityFile" }
    : externalUrl
      ? { url: externalUrl, sourceType: "external" }
      : null;

  if (enabled && !chosen) issues.push("enabled-without-source");
  if (!enabled && (fileUrl || externalRaw)) issues.push("source-without-enable");

  if (chosen) {
    const extension = audioExtensionOf(chosen.url);
    // A Sanity CDN file URL always carries its extension; an external URL may
    // legitimately be extensionless (a streaming endpoint), so only a known
    // *wrong* extension warns.
    if (extension && !PLAYABLE_EXTENSIONS.has(extension)) issues.push("unexpected-format");
  }

  // Intent gates playability: a source attached to a disabled preview stays
  // unpublished rather than quietly going live.
  const playable = enabled && chosen ? chosen : null;

  const approxSeconds =
    typeof raw.previewApproxSeconds === "number" && Number.isFinite(raw.previewApproxSeconds) && raw.previewApproxSeconds > 0
      ? raw.previewApproxSeconds
      : undefined;

  return {
    enabled,
    url: playable?.url ?? null,
    sourceType: playable?.sourceType ?? "none",
    label: raw.previewLabel?.trim() || undefined,
    approxSeconds,
    verification: raw.verificationStatus === "verified" ? "verified" : "unverified",
    issues,
  };
}

/**
 * Picks the track the album-level player opens on.
 *
 * The editor's explicit `featuredPreviewTrackId` wins whenever it names a track
 * that is actually playable. Otherwise the rule is the first playable track in
 * track-number order — the normalizer sorts by track number before calling
 * this, so the result is stable across builds rather than dependent on document
 * order or on which clip happened to be uploaded first.
 *
 * Returns `undefined` when nothing on the album is playable, which the player
 * treats as "nothing to feature" rather than as an error.
 */
export function resolveFeaturedPreviewTrackId(
  tracks: Track[],
  requestedId: string | null | undefined,
): string | undefined {
  const requested = requestedId ? tracks.find((t) => t.id === requestedId && t.previewUrl) : undefined;
  if (requested) return requested.id;

  if (process.env.NODE_ENV !== "production" && requestedId && !requested) {
    console.warn(
      `[content/album] featuredPreviewTrackId "${requestedId}" is not a playable track — falling back to the first playable preview.`,
    );
  }

  return tracks.find((t) => t.previewUrl)?.id;
}

/** Human-readable explanation of an issue, for the diagnostic output. */
export const PREVIEW_ISSUE_MESSAGES: Record<PreviewIssue, string> = {
  "enabled-without-source": "Preview is enabled but no file or external URL is set — the track renders as unavailable.",
  "source-without-enable": "A preview source is set but 'Preview enabled' is off — the source is ignored.",
  "duplicate-sources": "Both a preview file and an external URL are set — the uploaded file is used; remove the other.",
  "unsafe-external-url": "The external preview URL is not a usable http(s) address and was refused.",
  "unexpected-format": "The preview file extension is not one browsers reliably play — prefer MP3.",
};
