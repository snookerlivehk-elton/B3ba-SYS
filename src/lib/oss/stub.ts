import type { ObjectStorage, SignedUrlOptions, UploadInput, UploadResult } from "./types";

/**
 * Phase 0 stub: no real OSS calls.
 * Production wiring will use Alibaba Cloud OSS SDK with OSS_* env vars.
 * Attachment metadata still lives in Postgres (TradingAttachment).
 */
export class StubObjectStorage implements ObjectStorage {
  async upload(input: UploadInput): Promise<UploadResult> {
    const base = process.env.OSS_PUBLIC_BASE_URL || "https://oss.stub.local";
    return {
      key: input.key,
      url: `${base.replace(/\/$/, "")}/${input.key}`,
      etag: "stub",
    };
  }

  async getSignedUrl(options: SignedUrlOptions): Promise<string> {
    const base = process.env.OSS_PUBLIC_BASE_URL || "https://oss.stub.local";
    const expires = options.expiresSeconds ?? 300;
    return `${base.replace(/\/$/, "")}/${options.key}?expires=${expires}&stub=1`;
  }

  async delete(key: string): Promise<void> {
    void key;
    // no-op in Phase 0
  }
}

export function getObjectStorage(): ObjectStorage {
  // Future: switch on OSS_ACCESS_KEY_ID presence to real Aliyun client.
  return new StubObjectStorage();
}
