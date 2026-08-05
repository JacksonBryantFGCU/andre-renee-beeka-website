/**
 * Read-only diagnostic for a single album's Sanity → public-page source
 * selection. Reuses the exact GROQ query and Sanity client the app itself
 * uses for `getAlbumBySlug` (src/content/albums.ts) — this is not a second
 * query, it's the same one run standalone so its result can be inspected
 * outside of a page request.
 *
 * Run with:
 *
 *   pnpm sanity:diagnose-album -- the-long-room
 *
 * Only published documents are read (no draft/preview perspective, no
 * write token). Prints presence/identity information only — never the full
 * document body.
 */
import { isSanityConfigured } from "../src/sanity/lib/env-check";
import { ALBUM_BY_SLUG_QUERY } from "../src/sanity/lib/queries";

interface AlbumDiagnosticResult {
  _id: string;
  _updatedAt: string;
  title: string | null;
  slug: string | null;
  shortDescription: string | null;
}

async function main() {
  // argv[0] is the node executable, argv[1] this script's path — only
  // arguments passed after `--` (e.g. `pnpm sanity:diagnose-album -- the-long-room`)
  // follow.
  const slug = process.argv.slice(2).find((arg) => !arg.startsWith("-"));

  if (!slug) {
    console.log("Usage: pnpm sanity:diagnose-album -- <slug>");
    process.exitCode = 1;
    return;
  }

  console.log(`[diagnose:album] slug=${slug}`);

  if (!isSanityConfigured()) {
    console.log("[diagnose:album] configured=false source=fallback reason=sanity-unconfigured");
    return;
  }
  // projectId/dataset/apiVersion are explicitly documented as public/safe to
  // expose (see .env.example) — they're compiled into the client-side JS
  // bundle regardless, so printing them here is safe and lets a mismatch
  // between this process and the Studio session you're comparing against be
  // spotted directly, without needing to read any .env file.
  const { projectId, dataset, apiVersion } = await import("../src/sanity/env");
  console.log(`[diagnose:album] projectId=${projectId} dataset=${dataset} apiVersion=${apiVersion}`);

  let sanity: AlbumDiagnosticResult | null;
  let totalAlbumCount: number | null = null;
  try {
    // Imported dynamically, and only once configuration is confirmed —
    // constructing the client eagerly (a top-level import) throws when
    // Sanity is unconfigured, per src/sanity/env.ts's assertValue.
    const { client } = await import("../src/sanity/lib/client");
    sanity = await client.fetch<AlbumDiagnosticResult | null>(ALBUM_BY_SLUG_QUERY, { slug });
    totalAlbumCount = await client.fetch<number>(`count(*[_type == "album"])`);
  } catch (error) {
    console.log(`[diagnose:album] source=fallback reason=query-failed (${(error as Error).message})`);
    return;
  }

  if (!sanity) {
    console.log(`[diagnose:album] totalAlbumDocumentsInDataset=${totalAlbumCount}`);
    console.log("[diagnose:album] found=false source=fallback reason=no-published-document-for-slug");
    return;
  }

  const hasIdentity = Boolean(sanity.title && sanity.slug);
  const hasShortDescription = Boolean(sanity.shortDescription);

  console.log(`[diagnose:album] found=true id=${sanity._id} updatedAt=${sanity._updatedAt}`);
  console.log(`[diagnose:album] shortDescription=${hasShortDescription ? "present" : "absent"}`);
  console.log(`[diagnose:album] normalized=${hasIdentity}`);
  console.log(`[diagnose:album] source=sanity`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
