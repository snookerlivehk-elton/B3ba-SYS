import { describe, expect, it } from "vitest";
import {
  attachmentDisplayLabel,
  formatSpecBomRowsJson,
  normalizeSpecBomRow,
  parseSpecBomRows,
  parseSpecBomRowsInput,
} from "./specBom";

describe("specBom helpers", () => {
  it("normalizes module/description/qty aliases", () => {
    expect(
      normalizeSpecBomRow({
        manufacture: "CPU",
        Description: "Intel 6776P",
        QTY: 2,
      }),
    ).toEqual({ module: "CPU", description: "Intel 6776P", qty: "2" });
  });

  it("parses JSON array and { rows }", () => {
    const rows = parseSpecBomRows([
      { module: "Memory", description: "128GB", qty: "32" },
      { module: "", description: "", qty: "" },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0].module).toBe("Memory");

    const fromInput = parseSpecBomRowsInput(
      JSON.stringify({ rows: [{ module: "NIC", description: "800G", qty: 1 }] }),
    );
    expect(fromInput.error).toBeUndefined();
    expect(fromInput.rows[0]).toEqual({
      module: "NIC",
      description: "800G",
      qty: "1",
    });
  });

  it("formats and labels", () => {
    expect(formatSpecBomRowsJson([])).toBe("[]");
    expect(
      attachmentDisplayLabel({ displayTitle: " BOM ", fileName: "x.jpg" }),
    ).toBe("BOM");
    expect(
      attachmentDisplayLabel({ displayTitle: null, fileName: "dell.jpg" }),
    ).toBe("dell.jpg");
  });
});
