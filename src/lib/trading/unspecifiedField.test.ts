import { describe, expect, it } from "vitest";
import {
  UNSPECIFIED_FIELD_VALUE,
  displayProductToken,
  isUnspecifiedOrWildcard,
  normalizeBrandModelMemory,
} from "./unspecifiedField";

describe("unspecifiedField", () => {
  it("defaults blank to 無指定", () => {
    expect(normalizeBrandModelMemory("")).toBe(UNSPECIFIED_FIELD_VALUE);
    expect(normalizeBrandModelMemory("  ")).toBe(UNSPECIFIED_FIELD_VALUE);
    expect(normalizeBrandModelMemory("NVIDIA")).toBe("NVIDIA");
  });

  it("canonicalizes legacy ANY／无指定／任意 to 無指定", () => {
    expect(normalizeBrandModelMemory("ANY")).toBe(UNSPECIFIED_FIELD_VALUE);
    expect(normalizeBrandModelMemory("any")).toBe(UNSPECIFIED_FIELD_VALUE);
    expect(normalizeBrandModelMemory("无指定")).toBe(UNSPECIFIED_FIELD_VALUE);
    expect(normalizeBrandModelMemory("任意")).toBe(UNSPECIFIED_FIELD_VALUE);
    expect(normalizeBrandModelMemory("*")).toBe(UNSPECIFIED_FIELD_VALUE);
  });

  it("drops wildcard tokens from title product parts", () => {
    expect(displayProductToken(UNSPECIFIED_FIELD_VALUE)).toBeNull();
    expect(displayProductToken("")).toBeNull();
    expect(displayProductToken("H100")).toBe("H100");
  });

  it("treats empty and 無指定 as wildcard", () => {
    expect(isUnspecifiedOrWildcard(null)).toBe(true);
    expect(isUnspecifiedOrWildcard(UNSPECIFIED_FIELD_VALUE)).toBe(true);
    expect(isUnspecifiedOrWildcard("无指定")).toBe(true);
  });
});
