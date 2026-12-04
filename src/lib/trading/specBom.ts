/**
 * SPEC／BOM structured row helpers.
 * Rows are { module, description, qty } — never auto-fill supply template fields.
 */

export type SpecBomRow = {
  module: string;
  description: string;
  qty: string;
};

export function normalizeSpecBomRow(raw: unknown): SpecBomRow | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const moduleName =
    typeof r.module === "string"
      ? r.module
      : typeof r.manufacture === "string"
        ? r.manufacture
        : typeof r.Module === "string"
          ? r.Module
          : "";
  const description =
    typeof r.description === "string"
      ? r.description
      : typeof r.option === "string"
        ? r.option
        : typeof r.Description === "string"
          ? r.Description
          : "";
  let qty = "";
  if (typeof r.qty === "number" && Number.isFinite(r.qty)) {
    qty = String(r.qty);
  } else if (typeof r.qty === "string") {
    qty = r.qty.trim();
  } else if (typeof r.QTY === "number" && Number.isFinite(r.QTY)) {
    qty = String(r.QTY);
  } else if (typeof r.QTY === "string") {
    qty = r.QTY.trim();
  }
  if (!moduleName.trim() && !description.trim() && !qty.trim()) return null;
  return {
    module: moduleName.trim(),
    description: description.trim(),
    qty: qty.trim(),
  };
}

export function parseSpecBomRows(raw: unknown): SpecBomRow[] {
  if (!raw) return [];
  if (typeof raw === "string") {
    try {
      return parseSpecBomRows(JSON.parse(raw));
    } catch {
      return [];
    }
  }
  if (!Array.isArray(raw)) return [];
  return raw
    .map(normalizeSpecBomRow)
    .filter((r): r is SpecBomRow => r !== null);
}

/** Parse editable draft JSON (array or { rows: [...] }). */
export function parseSpecBomRowsInput(raw: string): {
  rows: SpecBomRow[];
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { rows: [] };
  try {
    const data = JSON.parse(trimmed) as unknown;
    if (Array.isArray(data)) {
      return { rows: parseSpecBomRows(data) };
    }
    if (data && typeof data === "object" && Array.isArray((data as { rows?: unknown }).rows)) {
      return { rows: parseSpecBomRows((data as { rows: unknown }).rows) };
    }
    return { rows: [], error: "结构化行须为 JSON 数组" };
  } catch {
    return { rows: [], error: "结构化行 JSON 无法解析" };
  }
}

export function formatSpecBomRowsJson(rows: SpecBomRow[]): string {
  return JSON.stringify(rows, null, 2);
}

export function attachmentDisplayLabel(args: {
  displayTitle?: string | null;
  fileName: string;
}): string {
  const title = args.displayTitle?.trim();
  return title || args.fileName;
}
