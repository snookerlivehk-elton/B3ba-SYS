/** Blob storage interface — Alibaba Cloud OSS in production. */

export type UploadInput = {
  key: string;
  body: Buffer | Uint8Array | string;
  contentType?: string;
  metadata?: Record<string, string>;
};

export type UploadResult = {
  key: string;
  /** Absolute or signed URL for download (may be temporary). */
  url: string;
  etag?: string;
};

export type SignedUrlOptions = {
  key: string;
  expiresSeconds?: number;
  method?: "GET" | "PUT";
};

export interface ObjectStorage {
  upload(input: UploadInput): Promise<UploadResult>;
  getSignedUrl(options: SignedUrlOptions): Promise<string>;
  delete(key: string): Promise<void>;
  /** Read object bytes (OCR / local serve). Missing key → null. */
  read(key: string): Promise<Buffer | null>;
}
