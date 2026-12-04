import OSS from "ali-oss";
import type { ObjectStorage, SignedUrlOptions, UploadInput, UploadResult } from "./types";

export type AliyunOssClient = Pick<
  OSS,
  "put" | "delete" | "get" | "signatureUrl"
>;

function normalizeRegion(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\.aliyuncs\.com.*$/i, "")
    .replace(/\/+$/, "");
}

export function createAliyunClientFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): AliyunOssClient {
  const accessKeyId = env.OSS_ACCESS_KEY_ID?.trim();
  const accessKeySecret = env.OSS_ACCESS_KEY_SECRET?.trim();
  const bucket = env.OSS_BUCKET?.trim();
  if (!accessKeyId || !accessKeySecret || !bucket) {
    throw new Error(
      "Aliyun OSS requires OSS_ACCESS_KEY_ID, OSS_ACCESS_KEY_SECRET, and OSS_BUCKET",
    );
  }

  const region = normalizeRegion(env.OSS_REGION || "oss-cn-hongkong");
  const endpoint = env.OSS_ENDPOINT?.trim() || undefined;

  return new OSS({
    region,
    accessKeyId,
    accessKeySecret,
    bucket,
    endpoint,
    secure: true,
  });
}

/**
 * Alibaba Cloud OSS adapter used when OSS_* credentials are configured.
 */
export class AliyunObjectStorage implements ObjectStorage {
  constructor(private readonly client: AliyunOssClient = createAliyunClientFromEnv()) {}

  async upload(input: UploadInput): Promise<UploadResult> {
    const body =
      typeof input.body === "string"
        ? Buffer.from(input.body)
        : Buffer.from(input.body);

    const putOptions: OSS.PutObjectOptions = {
      mime: input.contentType,
    };
    if (input.metadata) {
      putOptions.headers = Object.fromEntries(
        Object.entries(input.metadata).map(([k, v]) => [`x-oss-meta-${k}`, v]),
      );
    }

    const result = await this.client.put(input.key, body, putOptions);

    const publicBase = process.env.OSS_PUBLIC_BASE_URL?.trim();
    const url = publicBase
      ? `${publicBase.replace(/\/$/, "")}/${input.key}`
      : typeof result.url === "string" && result.url
        ? result.url
        : await this.getSignedUrl({ key: input.key, expiresSeconds: 3600 });

    const headers = result.res?.headers as Record<string, string> | undefined;
    const etagHeader = headers?.etag;
    const etag =
      typeof etagHeader === "string"
        ? etagHeader.replaceAll('"', "")
        : undefined;

    return {
      key: input.key,
      url,
      etag,
    };
  }

  async getSignedUrl(options: SignedUrlOptions): Promise<string> {
    return this.client.signatureUrl(options.key, {
      expires: options.expiresSeconds ?? 3600,
      method: options.method ?? "GET",
    });
  }

  async delete(key: string): Promise<void> {
    await this.client.delete(key);
  }

  async read(key: string): Promise<Buffer | null> {
    try {
      const result = await this.client.get(key);
      if (Buffer.isBuffer(result.content)) return result.content;
      if (result.content == null) return null;
      return Buffer.from(result.content as string | Uint8Array);
    } catch (err) {
      const status = (err as { status?: number; code?: string } | null)?.status;
      const code = (err as { status?: number; code?: string } | null)?.code;
      if (status === 404 || code === "NoSuchKey") return null;
      throw err;
    }
  }
}
