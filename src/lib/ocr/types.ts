export type OcrInput = {
  /** File bytes when available (image/PDF). */
  bytes?: Buffer | Uint8Array | null;
  mimeType?: string | null;
  fileName?: string | null;
  /** Optional hint / paste already provided by user. */
  hintText?: string | null;
};

export type OcrResult = {
  text: string;
  provider: "stub" | "openrouter-vision" | "paste";
  degraded: boolean;
  note?: string;
};

export interface OcrProvider {
  extract(input: OcrInput): Promise<OcrResult>;
}
