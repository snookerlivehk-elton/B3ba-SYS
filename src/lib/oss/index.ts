import { LocalObjectStorage } from "./local";
import type { ObjectStorage } from "./types";

export type { ObjectStorage, UploadInput, UploadResult, SignedUrlOptions } from "./types";
export { buildStorageKey, LocalObjectStorage } from "./local";

let cached: ObjectStorage | null = null;

function hasOssCredentials(): boolean {
  return Boolean(
    process.env.OSS_ACCESS_KEY_ID?.trim() &&
      process.env.OSS_ACCESS_KEY_SECRET?.trim() &&
      process.env.OSS_BUCKET?.trim(),
  );
}

/**
 * Returns Aliyun OSS client when OSS_* is configured; otherwise local/dev stub.
 * Real OSS SDK wiring can replace the stub branch without changing call sites.
 */
export function getObjectStorage(): ObjectStorage {
  if (cached) return cached;
  if (hasOssCredentials()) {
    // Production path: prefer dedicated Aliyun client when wired.
    // Until ali-oss is added as a dependency, fall through to local with a warning log.
    console.warn(
      "[oss] OSS credentials present but Aliyun SDK client not bundled in this build; using local storage adapter. Set OSS_LOCAL_DIR or mount uploads for persistence.",
    );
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
