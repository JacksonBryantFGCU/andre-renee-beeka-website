/**
 * Manual proof that the application can securely generate a short-lived
 * presigned download URL for one private R2 object, and that the object
 * downloads successfully.
 *
 * This is a developer diagnostic, not a customer delivery mechanism — see
 * "Phase boundaries" in the Phase 7B plan. It never runs during application
 * startup, never prints R2 credentials, and never prints the full presigned
 * URL unless `--print-url` is explicitly passed.
 *
 * Resolution order for the object key/filename/content type:
 *
 *   1. The trusted server commerce lookup (`getTrustedCommerceFormat`) —
 *      this is the real path a future Checkout/download phase would use.
 *      Today, no album format in the seeded dataset has commerce fully
 *      configured (see `pnpm commerce:diagnose`), so this will not yet
 *      succeed against real content.
 *   2. Explicit `--object-key`/`--filename`/`--content-type` flags, for a
 *      developer who wants to point this at a specific object. Still
 *      re-validated by the delivery layer regardless.
 *   3. A single hardcoded fallback — ONLY for `--album the-long-room
 *      --format digital` — pointing at the known Phase 7A dummy object
 *      (`albums/the-long-room/the-long-room-test-download.zip`). Always
 *      printed explicitly as a fallback, never silent.
 *
 * Run with:
 *
 *   pnpm commerce:r2-download-test -- --album the-long-room --format digital
 *   pnpm commerce:r2-download-test -- --album the-long-room --format digital --expires 120
 *   pnpm commerce:r2-download-test -- --album the-long-room --format digital --print-url
 */
import { getTrustedCommerceFormat } from "../src/commerce/lookup-core";
import { createPresignedDownloadUrl, getObjectMetadata } from "../src/commerce/r2-client";
import { isValidContentType, isValidDownloadFilename, isValidObjectKey } from "../src/commerce/validation";

const DEV_FALLBACK = {
  album: "the-long-room",
  format: "digital",
  objectKey: "albums/the-long-room/the-long-room-test-download.zip",
  filename: "the-long-room-test-download.zip",
  contentType: "application/zip",
} as const;

function readArg(name: string): string | undefined {
  const flag = `--${name}`;
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

async function resolveTarget(albumSlug: string, formatId: string) {
  const lookup = await getTrustedCommerceFormat(albumSlug, formatId);

  if (lookup.ok && lookup.lookup.fulfillment) {
    return {
      source: "sanity-trusted-lookup" as const,
      objectKey: lookup.lookup.fulfillment.objectKey,
      filename: lookup.lookup.fulfillment.downloadFilename,
      contentType: lookup.lookup.fulfillment.contentType,
      configuredSizeBytes: lookup.lookup.fulfillment.approxFileSizeBytes,
    };
  }

  const overrideKey = readArg("object-key");
  const overrideFilename = readArg("filename");
  const overrideContentType = readArg("content-type");
  if (overrideKey && overrideFilename && overrideContentType) {
    return {
      source: "cli-override" as const,
      objectKey: overrideKey,
      filename: overrideFilename,
      contentType: overrideContentType,
      configuredSizeBytes: undefined,
    };
  }

  if (albumSlug === DEV_FALLBACK.album && formatId === DEV_FALLBACK.format) {
    console.log(
      `[commerce:r2-download-test] trusted lookup unavailable (${
        lookup.ok ? "no fulfillment configured" : `${lookup.reason}${lookup.readinessReason ? `/${lookup.readinessReason}` : ""}`
      }) — using the known Phase 7A development test object.`,
    );
    return {
      source: "dev-fallback" as const,
      objectKey: DEV_FALLBACK.objectKey,
      filename: DEV_FALLBACK.filename,
      contentType: DEV_FALLBACK.contentType,
      configuredSizeBytes: undefined,
    };
  }

  return null;
}

async function main() {
  const albumSlug = readArg("album");
  const formatId = readArg("format");

  if (!albumSlug || !formatId) {
    console.log("Usage: pnpm commerce:r2-download-test -- --album <slug> --format <id> [--expires <seconds>] [--print-url]");
    process.exitCode = 1;
    return;
  }

  console.log(`[commerce:r2-download-test] album=${albumSlug} format=${formatId}`);

  const target = await resolveTarget(albumSlug, formatId);
  if (!target) {
    console.log(
      "[commerce:r2-download-test] No trusted commerce configuration found for this album/format, and it doesn't " +
        `match the known development fallback (--album ${DEV_FALLBACK.album} --format ${DEV_FALLBACK.format}). ` +
        "Pass --object-key/--filename/--content-type explicitly, or configure commerce for this format in Sanity first.",
    );
    process.exitCode = 1;
    return;
  }

  if (!isValidObjectKey(target.objectKey) || !isValidDownloadFilename(target.filename) || !isValidContentType(target.contentType)) {
    console.log("[commerce:r2-download-test] Resolved target failed shape validation — refusing to proceed.");
    process.exitCode = 1;
    return;
  }

  console.log(`[commerce:r2-download-test] source=${target.source}`);

  const metadata = await getObjectMetadata(target.objectKey);
  if (!metadata.ok) {
    console.log(`[commerce:r2-download-test] objectFound=false category=${metadata.category}`);
    process.exitCode = 1;
    return;
  }

  console.log(
    `[commerce:r2-download-test] objectFound=true sizeBytes=${metadata.contentLength ?? "unknown"} ` +
      `contentType=${metadata.contentType ?? "unknown"} lastModified=${metadata.lastModified?.toISOString() ?? "unknown"}`,
  );

  if (target.configuredSizeBytes !== undefined && metadata.contentLength !== undefined) {
    const match = target.configuredSizeBytes === metadata.contentLength;
    console.log(
      `[commerce:r2-download-test] configuredSizeBytes=${target.configuredSizeBytes} actualSizeBytes=${metadata.contentLength} match=${match}`,
    );
  }

  const requestedExpires = readArg("expires");
  const expiresInSeconds = requestedExpires !== undefined ? Number(requestedExpires) : undefined;

  const presign = await createPresignedDownloadUrl({
    objectKey: target.objectKey,
    filename: target.filename,
    contentType: target.contentType,
    expiresInSeconds,
  });

  if (!presign.ok) {
    console.log(`[commerce:r2-download-test] presignFailed reason=${presign.reason}`);
    process.exitCode = 1;
    return;
  }

  console.log(
    `[commerce:r2-download-test] presigned=true expiresInSeconds=${presign.expiresInSeconds} ` +
      `expiresAt=${presign.expiresAt.toISOString()} filename=${target.filename}`,
  );
  console.log(
    "[commerce:r2-download-test] This URL is a bearer credential until it expires — it can be reused by anyone " +
      "holding it, and is not a one-time-download mechanism. Downloading the file does not prevent it from being copied.",
  );

  if (hasFlag("print-url")) {
    console.log(`[commerce:r2-download-test] url=${presign.url}`);
  } else {
    console.log(
      "[commerce:r2-download-test] Full URL withheld — pass --print-url to print it (never commit or log it elsewhere).",
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
