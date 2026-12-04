import { afterEach, describe, expect, it, vi } from "vitest";
import { AliyunObjectStorage } from "./aliyun";
import {
  getObjectStorage,
  hasOssCredentials,
  resetObjectStorageForTests,
  resolveObjectDownloadUrl,
} from "./index";
import type { AliyunOssClient } from "./aliyun";

function mockClient(overrides: Partial<AliyunOssClient> = {}): AliyunOssClient {
  return {
    put: vi.fn(async (key: string) => ({
      name: key,
      url: `https://bucket.oss-cn-hongkong.aliyuncs.com/${key}`,
      res: { status: 200, headers: { etag: '"abc123"' }, size: 0, rt: 1 },
    })),
    delete: vi.fn(async () => ({ res: { status: 204, headers: {}, size: 0, rt: 1 } })),
    get: vi.fn(async () => ({
      content: Buffer.from("hello"),
      res: { status: 200, headers: {}, size: 5, rt: 1 },
    })),
    signatureUrl: vi.fn((key: string) => `https://signed.example/${key}?sig=1`),
    ...overrides,
  } as AliyunOssClient;
}

describe("hasOssCredentials", () => {
  it("requires id, secret, and bucket", () => {
    expect(
      hasOssCredentials({
        OSS_ACCESS_KEY_ID: "id",
        OSS_ACCESS_KEY_SECRET: "secret",
        OSS_BUCKET: "bucket",
      }),
    ).toBe(true);
    expect(
      hasOssCredentials({
        OSS_ACCESS_KEY_ID: "id",
        OSS_ACCESS_KEY_SECRET: "secret",
        OSS_BUCKET: "",
      }),
    ).toBe(false);
  });
});

describe("AliyunObjectStorage", () => {
  afterEach(() => {
    resetObjectStorageForTests();
    delete process.env.OSS_PUBLIC_BASE_URL;
  });

  it("uploads via put and returns etag + url", async () => {
    const client = mockClient();
    const storage = new AliyunObjectStorage(client);
    const result = await storage.upload({
      key: "supply_offer/1/a.pdf",
      body: Buffer.from("%PDF"),
      contentType: "application/pdf",
    });

    expect(client.put).toHaveBeenCalledWith(
      "supply_offer/1/a.pdf",
      expect.any(Buffer),
      { mime: "application/pdf" },
    );
    expect(result.key).toBe("supply_offer/1/a.pdf");
    expect(result.url).toContain("supply_offer/1/a.pdf");
    expect(result.etag).toBe("abc123");
  });

  it("prefers OSS_PUBLIC_BASE_URL for upload result url", async () => {
    process.env.OSS_PUBLIC_BASE_URL = "https://cdn.example.com/files";
    const client = mockClient();
    const storage = new AliyunObjectStorage(client);
    const result = await storage.upload({
      key: "k.bin",
      body: "x",
    });
    expect(result.url).toBe("https://cdn.example.com/files/k.bin");
  });

  it("reads object bytes and maps 404 to null", async () => {
    const ok = new AliyunObjectStorage(mockClient());
    await expect(ok.read("a")).resolves.toEqual(Buffer.from("hello"));

    const missing = new AliyunObjectStorage(
      mockClient({
        get: vi.fn(async () => {
          const err = Object.assign(new Error("missing"), {
            status: 404,
            code: "NoSuchKey",
          });
          throw err;
        }),
      }),
    );
    await expect(missing.read("gone")).resolves.toBeNull();
  });

  it("signs and deletes", async () => {
    const client = mockClient();
    const storage = new AliyunObjectStorage(client);
    await expect(
      storage.getSignedUrl({ key: "a.pdf", expiresSeconds: 120 }),
    ).resolves.toContain("a.pdf");
    expect(client.signatureUrl).toHaveBeenCalledWith("a.pdf", {
      expires: 120,
      method: "GET",
    });
    await storage.delete("a.pdf");
    expect(client.delete).toHaveBeenCalledWith("a.pdf");
  });
});

describe("getObjectStorage routing", () => {
  afterEach(() => {
    resetObjectStorageForTests();
    delete process.env.OSS_ACCESS_KEY_ID;
    delete process.env.OSS_ACCESS_KEY_SECRET;
    delete process.env.OSS_BUCKET;
  });

  it("uses local stub when credentials unset", () => {
    resetObjectStorageForTests();
    const storage = getObjectStorage();
    expect(storage.constructor.name).toBe("LocalObjectStorage");
  });
});

describe("resolveObjectDownloadUrl", () => {
  afterEach(() => {
    resetObjectStorageForTests();
    delete process.env.OSS_ACCESS_KEY_ID;
    delete process.env.OSS_ACCESS_KEY_SECRET;
    delete process.env.OSS_BUCKET;
  });

  it("returns stored url when OSS is not configured", async () => {
    await expect(
      resolveObjectDownloadUrl({
        storageKey: "k",
        storedUrl: "/api/files/k",
      }),
    ).resolves.toBe("/api/files/k");
  });
});
