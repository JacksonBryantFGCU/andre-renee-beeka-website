/**
 * Read-only diagnostic for the public audio-preview system.
 *
 * Reports, per album and track, whether a preview is enabled, whether a usable
 * source exists, where that source comes from, and whether the clip has been
 * verified — using the exact same resolver the site itself uses
 * (`src/content/normalize/preview.ts`), so this can never disagree with what a
 * visitor would get.
 *
 * Run with:
 *
 *   pnpm audio:diagnose                      # content check only, no network
 *   pnpm audio:diagnose -- check             # additionally HEAD each preview URL
 *   pnpm audio:diagnose -- the-long-room     # one album
 *   pnpm audio:diagnose -- the-long-room check
 *
 * Arguments are bare words rather than flags: the Sanity CLI that runs this
 * script rejects unknown `--flags` before the script starts, but forwards plain
 * arguments. `--check` / `--slug <slug>` are still accepted for the day that
 * changes.
 *
 * Safety properties:
 *
 * - Read-only. No document is created, patched, or published.
 * - Never prints a full preview URL — only its host and file extension. A URL
 *   in a shared terminal log is a needless leak even when the asset is public.
 * - Never touches the commerce side: no Stripe call, no R2 call, no object key
 *   and no download filename is read or printed.
 * - `--check` issues bounded HEAD requests only. It never downloads a body,
 *   and it is off by default.
 */
import { isSanityConfigured } from "../src/sanity/lib/env-check";
import { PREVIEW_ISSUE_MESSAGES, resolvePreview } from "../src/content/normalize/preview";

/** How long a single `--check` HEAD request may take. */
const HEAD_TIMEOUT_MS = 5000;
/** Upper bound on `--check` requests per run, so a large catalogue cannot fan out. */
const MAX_HEAD_REQUESTS = 40;

interface DiagnosticTrack {
  id: string | null;
  trackNumber: number | null;
  title: string | null;
  previewEnabled: boolean | null;
  previewFileUrl: string | null;
  previewExternalUrl: string | null;
  previewLabel: string | null;
  previewApproxSeconds: number | null;
  verification: { status: string | null } | null;
}

interface DiagnosticAlbum {
  _id: string;
  title: string | null;
  slug: string | null;
  featuredPreviewTrackId: string | null;
  tracks: DiagnosticTrack[] | null;
}

/**
 * The preview query, kept separate from the app's `ALBUM_BY_SLUG_QUERY` on
 * purpose: this asks for preview fields only, so the diagnostic cannot
 * accidentally pull commerce fields into a console log.
 */
const AUDIO_DIAGNOSTIC_QUERY = /* groq */ `
  *[_type == "album" && defined(slug.current) && (!defined($slug) || slug.current == $slug)]
    | order(releaseDate desc){
      _id,
      title,
      "slug": slug.current,
      featuredPreviewTrackId,
      tracks[]{
        id, trackNumber, title, previewEnabled,
        "previewFileUrl": previewFile.asset->url,
        previewExternalUrl,
        previewLabel,
        previewApproxSeconds,
        verification{ status }
      }
    }
`;

/** "cdn.sanity.io (.mp3)" — enough to diagnose, not enough to hand around. */
function describeUrl(url: string): string {
  const extension = url.split(/[?#]/, 1)[0]?.split(".").pop()?.toLowerCase();
  const suffix = extension && extension.length <= 5 ? ` (.${extension})` : "";

  if (url.startsWith("/")) return `same-origin path${suffix}`;
  try {
    return `${new URL(url).host}${suffix}`;
  } catch {
    return `unparseable${suffix}`;
  }
}

async function headCheck(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HEAD_TIMEOUT_MS);
  try {
    const response = await fetch(url, { method: "HEAD", signal: controller.signal, redirect: "follow" });
    const type = response.headers.get("content-type") ?? "unknown";
    return `${response.status} ${response.ok ? "ok" : "not-ok"} type=${type}`;
  } catch (error) {
    return `unreachable (${(error as Error).name})`;
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const slugIndex = args.indexOf("--slug");
  const check = args.includes("--check") || args.includes("check");
  const slug =
    (slugIndex >= 0 ? args[slugIndex + 1] : undefined) ??
    args.find((arg) => !arg.startsWith("-") && arg !== "check");

  console.log(`[audio:diagnose] mode=${check ? "content+connectivity" : "content-only"}${slug ? ` slug=${slug}` : ""}`);

  if (!isSanityConfigured()) {
    console.log("[audio:diagnose] configured=false — no Sanity project connected; the site is serving placeholder content, which has no preview audio.");
    return;
  }

  let albums: DiagnosticAlbum[];
  try {
    const { client } = await import("../src/sanity/lib/client");
    albums = await client.fetch<DiagnosticAlbum[]>(AUDIO_DIAGNOSTIC_QUERY, { slug: slug ?? null });
  } catch (error) {
    console.log(`[audio:diagnose] query-failed (${(error as Error).message})`);
    process.exitCode = 1;
    return;
  }

  if (albums.length === 0) {
    console.log("[audio:diagnose] no published albums matched.");
    return;
  }

  let playable = 0;
  let enabledWithoutSource = 0;
  let unverified = 0;
  let headRequests = 0;

  for (const album of albums) {
    const tracks = (album.tracks ?? []).filter(Boolean);
    console.log("");
    console.log(`album slug=${album.slug ?? "(none)"} title="${album.title ?? "(untitled)"}" tracks=${tracks.length}`);

    const resolved = tracks.map((track) => ({
      track,
      preview: resolvePreview({
        previewEnabled: track.previewEnabled,
        previewFileUrl: track.previewFileUrl,
        previewExternalUrl: track.previewExternalUrl,
        previewLabel: track.previewLabel,
        previewApproxSeconds: track.previewApproxSeconds,
        verificationStatus: track.verification?.status,
      }),
    }));

    // Mirrors resolveFeaturedPreviewTrackId: the editor's choice when it is
    // playable, otherwise the lowest-numbered playable track.
    const requested = album.featuredPreviewTrackId;
    const requestedEntry = requested ? resolved.find((r) => r.track.id === requested && r.preview.url) : undefined;
    const fallback = [...resolved]
      .sort((a, b) => (a.track.trackNumber ?? 0) - (b.track.trackNumber ?? 0))
      .find((r) => r.preview.url);
    const featured = requestedEntry ?? fallback;

    console.log(
      `  featuredPreview requested=${requested ?? "(none)"} resolved=${featured?.track.id ?? "(none playable)"}` +
        (requested && !requestedEntry ? " note=requested-track-is-not-playable" : ""),
    );

    for (const { track, preview } of resolved) {
      const label = `${String(track.trackNumber ?? 0).padStart(2, "0")} ${track.title ?? "(untitled)"} [${track.id ?? "no-id"}]`;
      const ready = preview.url !== null;
      if (ready) playable += 1;
      if (preview.issues.includes("enabled-without-source")) enabledWithoutSource += 1;
      if (ready && preview.verification !== "verified") unverified += 1;

      const parts = [
        `enabled=${preview.enabled}`,
        `source=${preview.sourceType}`,
        `url=${preview.url ? describeUrl(preview.url) : "none"}`,
        `verified=${preview.verification === "verified"}`,
        `publicReady=${ready}`,
      ];
      if (preview.approxSeconds) parts.push(`approxSeconds=${preview.approxSeconds}`);

      console.log(`  ${label}\n    ${parts.join(" ")}`);

      for (const issue of preview.issues) {
        console.log(`    issue: ${PREVIEW_ISSUE_MESSAGES[issue]}`);
      }

      if (check && preview.url && preview.url.startsWith("http")) {
        if (headRequests >= MAX_HEAD_REQUESTS) {
          console.log(`    connectivity: skipped (reached the ${MAX_HEAD_REQUESTS}-request cap for one run)`);
          continue;
        }
        headRequests += 1;
        console.log(`    connectivity: ${await headCheck(preview.url)}`);
      }
    }
  }

  console.log("");
  console.log(
    `[audio:diagnose] summary albums=${albums.length} playablePreviews=${playable} enabledWithoutSource=${enabledWithoutSource} playableButUnverified=${unverified}`,
  );
  if (unverified > 0) {
    console.log("[audio:diagnose] note: playable clips whose verification is still 'unverified' are live to the public. Confirm each excerpt is approved before launch.");
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
