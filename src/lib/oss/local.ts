import { createHash, randomUUID } from "crypto";
import { mkdir, writeFile, unlink, readFile, access } from "fs/promises";
import path from "path";
import type { ObjectStorage, SignedUrlOptions, UploadInput, UploadResult } from "./types";

const localBlobDir =
  process.env.OSS_LOCAL_DIR || path.join(process.cwd(), "uploads");

async function ensureDir(dir: string) {
  await mkdir(dir, { recursive: true });
}

function resolveKeyPath(key: string): string {
  const safe = key.replace(/\.\./g, "").replace(/^\/+/, "");
  return path.join(localBlobDir, safe);
}

/**
 * Local filesystem blob store used when OSS_* credentials are unset.
 * Writes under ./uploads (or OSS_LOCAL_DIR) so CI / dev work without Aliyun secrets.
 */
export class LocalObjectStorage implements ObjectStorage {
  async upload(input: UploadInput): Promise<UploadResult> {
    const full = resolveKeyPath(input.key);
    await ensureDir(path.dirname(full));
    const buf =
      typeof input.body === "string"
        ? Buffer.from(input.body)
        : Buffer.from(input.body);
    await writeFile(full, buf);
    const etag = createHash("md5").update(buf).digest("hex");
    const base = process.env.OSS_PUBLIC_BASE_URL || "/api/files";
    return {
      key: input.key,
      url: `${base.replace(/\/$/, "")}/${input.key}`,
      etag,
    };
  }

  async getSignedUrl(options: SignedUrlOptions): Promise<string> {
    const base = process.env.OSS_PUBLIC_BASE_URL || "/api/files";
    const expires = options.expiresSeconds ?? 300;
    return `${base.replace(/\/$/, "")}/${options.key}?expires=${expires}&local=1`;
  }

  async delete(key: string): Promise<void> {
    const full = resolveKeyPath(key);
    try {
      await unlink(full);
    } catch {
      // ignore missing
    }
  }

  async read(key: string): Promise<Buffer | null> {
    const full = resolveKeyPath(key);
    try {
      await access(full);
      return await readFile(full);
    } catch {
      return null;
    }
  }
}

export function buildStorageKey(args: {
  subjectType: "SUPPLY_OFFER" | "CUSTOMER_LEAD";
  subjectId: string;
  fileName: string;
}): string {
  const safeName = args.fileName.replace(/[^\w.\-()\u4e00-\u9fff]+/g, "_").slice(0, 120);
  return `${args.subjectType.toLowerCase()}/${args.subjectId}/${Date.now()}-${randomUUID().slice(0, 8)}-${safeName}`;
}

/** Blob key for AI 文件生成 PDF exports. */
export function buildDocGenStorageKey(args: {
  draftId: string;
  fileName: string;
}): string {
  const safeName = args.fileName
    .replace(/[^\w.\-()\u4e00-\u9fff]+/g, "_")
    .slice(0, 120);
  return `doc-gen/${args.draftId}/${Date.now()}-${randomUUID().slice(0, 8)}-${safeName}`;
}
