import { HeadBucketCommand, HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";

import { readR2Env } from "./env";
import { CommerceConfigError } from "./errors";
import { maskObjectKey } from "./validation";

/**
 * Server-only Cloudflare R2 client foundation, using the S3-compatible API.
 * Never imported by a `"use client"` file — see the note in `env.ts` on why
 * this uses that convention rather than the `server-only` package.
 *
 * Lazy: importing this file never constructs a client or makes a network
 * call. This phase assumes a private bucket throughout — there is no public
 * URL construction anywhere in this module, and no upload/delete mutation is
 * implemented. Presigned download links are deferred to a later phase; only
 * the read-only client and validation-oriented probes exist here.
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
