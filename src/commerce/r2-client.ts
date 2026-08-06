import { GetObjectCommand, HeadBucketCommand, HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { readR2Env } from "./env";
import { CommerceConfigError } from "./errors";
import type { R2MetadataFailureCategory, R2ObjectMetadataResult, R2PresignResult } from "./types";
import {
  buildContentDisposition,
  isExpectedExtensionForContentType,
  isSafeDownloadFilename,
  isValidContentType,
  isValidObjectKey,
  maskObjectKey,
  resolvePresignExpiration,
} from "./validation";

/**
 * Pure, CLI-safe Cloudflare R2 client and delivery utilities, using the
 * S3-compatible API. This module deliberately does NOT `import "server-only"`
 * — it is imported directly both by Next server code (via the guarded
 * `./r2.ts` wrapper) and by standalone `sanity exec`/tsx CLI scripts, which
 * cannot tolerate that package (see the note in `env.ts`). Application route
 * handlers and server components should import `./r2.ts`, never this file
 * directly, so a stray Client Component import still fails the build.
 *
 * Lazy: importing this file never constructs a client or makes a network
 * call. This phase assumes a private bucket throughout — there is no public
 * URL construction anywhere in this module, no custom domain, and no
 * upload/delete mutation is implemented.
 */

let cachedClient: S3Client | null = null;

export function getR2Client(): S3Client {
  if (cachedClient) return cachedClient;

  const env = readR2Env();
  if (!env) {
    throw new CommerceConfigError(
      "R2 is not configured: one or more of R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, R2_ENDPOINT is missing.",
    );
  }

  cachedClient = new S3Client({
    region: "auto",
    endpoint: env.endpoint,
    credentials: {
      accessKeyId: env.accessKeyId,
      secretAccessKey: env.secretAccessKey,
    },
  });
  return cachedClient;
}

/** Read-only bucket-access probe. Invoked only by an explicit developer command, never at startup. */
export async function probeR2BucketAccess(): Promise<{ accessible: true }> {
  const env = readR2Env();
  if (!env) {
    throw new CommerceConfigError("R2 is not configured.");
  }
  const client = getR2Client();
  await client.send(new HeadBucketCommand({ Bucket: env.bucketName }));
  return { accessible: true };
}

/**
 * Read-only existence probe for a private object. Never returns a URL, and
 * masks the key in any surrounding log output the caller produces.
 */
export async function probeR2ObjectExists(
  objectKey: string,
): Promise<{ exists: boolean; maskedKey: string; sizeBytes?: number }> {
  const env = readR2Env();
  if (!env) {
    throw new CommerceConfigError("R2 is not configured.");
  }
  const client = getR2Client();
  const maskedKey = maskObjectKey(objectKey);

  try {
    const result = await client.send(new HeadObjectCommand({ Bucket: env.bucketName, Key: objectKey }));
    return { exists: true, maskedKey, sizeBytes: result.ContentLength };
  } catch (error) {
    const name = (error as { name?: string }).name;
    if (name === "NotFound" || name === "NoSuchKey") {
      return { exists: false, maskedKey };
    }
    throw error;
  }
}

/** Categorizes a caught AWS SDK error without leaking it to the caller/logs. */
function categorizeR2Error(error: unknown): R2MetadataFailureCategory {
  const name = (error as { name?: string } | undefined)?.name;
  const httpStatusCode = (error as { $metadata?: { httpStatusCode?: number } } | undefined)?.$metadata
    ?.httpStatusCode;

  if (name === "NotFound" || name === "NoSuchKey" || httpStatusCode === 404) return "notFound";
  if (name === "AccessDenied" || name === "Forbidden" || httpStatusCode === 403) return "forbidden";
  if (
    name === "TimeoutError" ||
    name === "NetworkingError" ||
    name === "ECONNREFUSED" ||
    name === "ENOTFOUND" ||
    name === "ETIMEDOUT"
  ) {
    return "networkFailure";
  }
  return "unknown";
}

/**
 * Read-only metadata lookup for a private object via `HeadObjectCommand`.
 * Never downloads the object body. Accepts only a trusted, already-validated
 * server-side object key — this is not a generic "check any key" endpoint,
 * and the key is expected to have already passed `isValidObjectKey` upstream
 * (the trusted commerce lookup / diagnostics do this before calling here).
 */
export async function getObjectMetadata(objectKey: string): Promise<R2ObjectMetadataResult> {
  if (!isValidObjectKey(objectKey)) {
    return { ok: false, category: "invalidKey" };
  }

  const env = readR2Env();
  if (!env) {
    return { ok: false, category: "notConfigured" };
  }

  try {
    const client = getR2Client();
    const result = await client.send(new HeadObjectCommand({ Bucket: env.bucketName, Key: objectKey }));
    return {
      ok: true,
      contentLength: result.ContentLength,
      contentType: result.ContentType,
      lastModified: result.LastModified,
      etag: result.ETag,
    };
  } catch (error) {
    return { ok: false, category: categorizeR2Error(error) };
  }
}

/**
 * Generates a short-lived presigned GET URL for a single private object.
 *
 * Every input is re-validated here regardless of what the caller already
 * checked (defense in depth): the object key, the download filename (a
 * strict allow-list charset — see `isSafeDownloadFilename` — that makes the
 * `Content-Disposition` header safe without any escaping), the extension
 * matching the declared content type, the content type itself, and the
 * expiration (clamped to `PRESIGN_EXPIRATION_BOUNDS` via
 * `resolvePresignExpiration`).
 *
 * The returned URL is a bearer credential for the remainder of its
 * lifetime — anyone holding it can use it, and it can be reused (not a
 * one-time download) until it expires. Never log, print, commit, or store
 * the returned `url` outside of an explicit, opt-in developer action.
 */
export async function createPresignedDownloadUrl(params: {
  objectKey: string;
  filename: string;
  contentType: string;
  expiresInSeconds?: number | null;
}): Promise<R2PresignResult> {
  const { objectKey, filename, contentType } = params;

  if (!isValidObjectKey(objectKey)) {
    return { ok: false, reason: "invalidObjectKey" };
  }
  if (!isSafeDownloadFilename(filename)) {
    return { ok: false, reason: "invalidFilename" };
  }
  if (!isValidContentType(contentType)) {
    return { ok: false, reason: "invalidContentType" };
  }
  if (!isExpectedExtensionForContentType(filename, contentType)) {
    return { ok: false, reason: "unexpectedExtensionForContentType" };
  }

  const env = readR2Env();
  if (!env) {
    return { ok: false, reason: "notConfigured" };
  }

  const expiresInSeconds = resolvePresignExpiration(params.expiresInSeconds);
  const contentDisposition = buildContentDisposition(filename);
  const client = getR2Client();

  const command = new GetObjectCommand({
    Bucket: env.bucketName,
    Key: objectKey,
    ResponseContentDisposition: contentDisposition,
    ResponseContentType: contentType,
  });

  const url = await getSignedUrl(client, command, { expiresIn: expiresInSeconds });

  return {
    ok: true,
    url,
    expiresAt: new Date(Date.now() + expiresInSeconds * 1000),
    expiresInSeconds,
    contentDisposition,
  };
}
