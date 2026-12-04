import { AliyunObjectStorage } from "./aliyun";
import { LocalObjectStorage } from "./local";
import type { ObjectStorage } from "./types";

export type { ObjectStorage, UploadInput, UploadResult, SignedUrlOptions } from "./types";
export { buildStorageKey, LocalObjectStorage } from "./local";
export { AliyunObjectStorage } from "./aliyun";

let cached: ObjectStorage | null = null;

export function hasOssCredentials(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return Boolean(
    env.OSS_ACCESS_KEY_ID?.trim() &&
      env.OSS_ACCESS_KEY_SECRET?.trim() &&
      env.OSS_BUCKET?.trim(),
  );
}

/**
 * Returns Aliyun OSS client when OSS_* is configured; otherwise local/dev stub.
 */
export function getObjectStorage(): ObjectStorage {
  if (cached) return cached;
  if (hasOssCredentials()) {
    cached = new AliyunObjectStorage();
    return cached;
  }
  cached = new LocalObjectStorage();
  return cached;
}

export function resetObjectStorageForTests(): void {
  cached = null;
}

export function isOssLiveConfigured(): boolean {
  return hasOssCredentials();
}

/**
 * Prefer a fresh signed URL when OSS is live; otherwise keep the stored/local URL.
 */
export async function resolveObjectDownloadUrl(args: {
  storageKey: string | null | undefined;
  storedUrl: string | null | undefined;
  expiresSeconds?: number;
}): Promise<string> {
  const key = args.storageKey?.trim();
  if (key && hasOssCredentials()) {
    return getObjectStorage().getSignedUrl({
      key,
      expiresSeconds: args.expiresSeconds ?? 3600,
    });
  }
  return (args.storedUrl || "").trim();
}
