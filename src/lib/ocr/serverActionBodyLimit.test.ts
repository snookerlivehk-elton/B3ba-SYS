import { describe, expect, it } from "vitest";
import {
  SERVER_ACTIONS_BODY_SIZE_LIMIT_BYTES,
  estimateFormDataPayloadBytes,
  isServerActionBodyTooLargeError,
  serverActionBodyTooLargeMessage,
} from "./serverActionBodyLimit";

describe("serverActionBodyLimit", () => {
  it("estimates FormData string payload size", () => {
    const fd = new FormData();
    fd.set("imagesJsonA", "a".repeat(1000));
    fd.set("imagesJsonB", "b".repeat(500));
    const n = estimateFormDataPayloadBytes(fd);
    expect(n).toBeGreaterThan(1500);
    expect(n).toBeLessThan(2000);
  });

  it("detects Next body-limit errors", () => {
    expect(
      isServerActionBodyTooLargeError(new Error("Body exceeded 1 MB limit")),
    ).toBe(true);
    expect(isServerActionBodyTooLargeError(new Error("OCR failed"))).toBe(
      false,
    );
  });

  it("formats a friendly Chinese message with the configured MB", () => {
    const msg = serverActionBodyTooLargeMessage(
      SERVER_ACTIONS_BODY_SIZE_LIMIT_BYTES,
    );
    expect(msg).toContain("20MB");
    expect(msg).toContain("过大");
  });
});
