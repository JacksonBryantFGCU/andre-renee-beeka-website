/**
 * Read-only content-readiness diagnostic.
 *
 *   pnpm content:preflight -- development
 *   pnpm content:preflight -- production
 *
 * Audits every piece of content the public site renders — including the
 * placeholder fallbacks it uses when Sanity is unconfigured or empty — and
 * reports what still stands between the current state and a real launch.
 *
 * How it works: it reads through `@/content`, the same layer the pages use,
 * so what it evaluates is exactly what a visitor would see. The evaluation
 * rules are pure functions in `src/launch/content-readiness.ts` and are unit
 * tested; this file only prints and sets an exit code.
 *
 * Modes:
 *
 * - `development` — reports everything, but only genuinely broken things
 *   (an unusable album slug, a preview marked enabled with no source) count
 *   as blocking. Placeholder content is expected here and is reported as
 *   informational.
 * - `production` — placeholder content, unverified claims, Stripe test mode,
 *   and missing artwork all become blocking. This mode is expected to fail
 *   today, and failing is the correct result: real content and permanent
 *   accounts do not exist yet.
 *
 * Safety properties:
 *
 * - Read-only. No Sanity document is created, patched, or published; no
 *   Stripe or R2 call is made at all.
 * - Never prints a full email address (masked), a preview or download URL, an
 *   R2 object key, a Stripe identifier, or any secret.
 * - Never names an individual collaborator, because those relationships are
 *   unconfirmed — only a count is reported.
 * - Makes no outbound request to a third-party link. External URLs are
 *   checked for shape and for placeholder hosts only; live reachability is a
 *   manual QA item (see the README QA matrix).
 */
import { collectContentFindings } from "../src/launch/collect-content";
import { summarize, parseMode, type Finding } from "../src/launch/findings";
import { isSanityConfigured } from "../src/sanity/lib/env-check";

const TAG = "[content:preflight]";

function printGroup(label: string, findings: readonly Finding[]) {
  if (findings.length === 0) return;
  console.log("");
  console.log(`${TAG} ${label}`);
  for (const finding of findings) {
    console.log(`${TAG}   ${finding.severity.toUpperCase()} ${finding.scope} [${finding.code}] ${finding.message}`);
  }
}

async function main() {
  const mode = parseMode(process.argv.slice(2));

  if (!mode) {
    console.log(`${TAG} Usage: pnpm content:preflight -- development|production`);
    process.exitCode = 1;
    return;
  }

  console.log(`${TAG} mode=${mode}`);
  console.log(`${TAG} sanityConfigured=${isSanityConfigured()}`);

  const collected = await collectContentFindings(mode);
  const { counts } = collected;

  console.log(
    `${TAG} evaluating albums=${counts.albums} artists=${counts.artists} collaborations=${counts.collaborations} galleryCollections=${counts.galleryCollections} pressEntries=${counts.pressEntries}`,
  );
  console.log(`${TAG} playablePublicPreview=${collected.hasPlayablePreview}`);
  console.log(`${TAG} tracksOfferedIndividually=${collected.tracksOfferedIndividually}`);

  const summary = summarize(collected.findings);

  printGroup(`blocking (${summary.blocking.length})`, summary.blocking);
  printGroup(`warnings (${summary.warnings.length})`, summary.warnings);
  printGroup(`info (${summary.info.length})`, summary.info);

  console.log("");
  console.log(
    `${TAG} blocking=${summary.blocking.length} warnings=${summary.warnings.length} info=${summary.info.length}`,
  );
  console.log(`${TAG} contentReadiness=${summary.ready ? "READY" : "BLOCKED"} (mode=${mode})`);

  process.exitCode = summary.ready ? 0 : 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
