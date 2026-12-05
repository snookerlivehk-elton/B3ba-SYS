import { describe, expect, it } from "vitest";
import {
  INCLUDE_DISABLED_LABEL,
  INCLUDE_DISABLED_PARAM,
  includeDisabledHref,
  parseIncludeDisabled,
  partyAssignBlockedMessage,
  partyListWhere,
  partyPickerWhere,
} from "./partyDisabled";

describe("parseIncludeDisabled", () => {
  it("defaults off", () => {
    expect(parseIncludeDisabled(undefined)).toBe(false);
    expect(parseIncludeDisabled(null)).toBe(false);
    expect(parseIncludeDisabled("")).toBe(false);
    expect(parseIncludeDisabled("0")).toBe(false);
    expect(parseIncludeDisabled("false")).toBe(false);
  });

  it("accepts common truthy tokens", () => {
    expect(parseIncludeDisabled("1")).toBe(true);
    expect(parseIncludeDisabled("true")).toBe(true);
    expect(parseIncludeDisabled("YES")).toBe(true);
    expect(parseIncludeDisabled("on")).toBe(true);
    expect(parseIncludeDisabled(["1"])).toBe(true);
  });
});

describe("party list / picker where", () => {
  it("hides disabled by default on list", () => {
    expect(partyListWhere(false)).toEqual({ isDisabled: false });
    expect(partyListWhere(true)).toEqual({});
  });

  it("excludes disabled from picker; keeps current id", () => {
    expect(partyPickerWhere()).toEqual({ isDisabled: false });
    expect(partyPickerWhere({ includePartyId: "p-keep" })).toEqual({
      OR: [{ isDisabled: false }, { id: "p-keep" }],
    });
  });
});

describe("includeDisabledHref", () => {
  it("omits param when off; adds when on", () => {
    expect(includeDisabledHref("/parties", false)).toBe("/parties");
    expect(includeDisabledHref("/parties", true)).toBe(
      `/parties?${INCLUDE_DISABLED_PARAM}=1`,
    );
  });

  it("uses 含停用 label", () => {
    expect(INCLUDE_DISABLED_LABEL).toBe("含停用");
  });
});

describe("partyAssignBlockedMessage", () => {
  it("allows active parties", () => {
    expect(
      partyAssignBlockedMessage(
        { isDisabled: false },
        { selectedPartyId: "p1" },
      ),
    ).toBeNull();
  });

  it("blocks new assignment of disabled party", () => {
    expect(
      partyAssignBlockedMessage(
        { isDisabled: true },
        { selectedPartyId: "p1" },
      ),
    ).toMatch(/停用/);
  });

  it("allows keeping already-assigned disabled party", () => {
    expect(
      partyAssignBlockedMessage(
        { isDisabled: true },
        { currentPartyId: "p1", selectedPartyId: "p1" },
      ),
    ).toBeNull();
  });

  it("blocks switching to a different disabled party", () => {
    expect(
      partyAssignBlockedMessage(
        { isDisabled: true },
        { currentPartyId: "p-old", selectedPartyId: "p-new" },
      ),
    ).toMatch(/停用/);
  });
});
