import type { AttachmentKind, ContractTextRole } from "@prisma/client";

export const ATTACHMENT_KIND_LABELS: Record<AttachmentKind, string> = {
  ORIGINAL: "原生合约",
  SIGNED: "签回合约",
  SPEC: "规格／BOM",
  OTHER: "一般附件",
};

export const CONTRACT_TEXT_ROLE_LABELS: Record<ContractTextRole, string> = {
  ORIGINAL: "合约原文",
  SIGNED: "签回文字",
};

export function parseAttachmentKind(raw: unknown): AttachmentKind | null {
  const v = String(raw || "").trim().toUpperCase();
  if (v === "ORIGINAL" || v === "SIGNED" || v === "SPEC" || v === "OTHER") {
    return v;
  }
  return null;
}

export function parseContractTextRole(raw: unknown): ContractTextRole | null {
  const v = String(raw || "").trim().toUpperCase();
  if (v === "ORIGINAL" || v === "SIGNED") return v;
  return null;
}

export function attachmentKindToTextRole(
  kind: AttachmentKind,
): ContractTextRole | null {
  if (kind === "ORIGINAL") return "ORIGINAL";
  if (kind === "SIGNED") return "SIGNED";
  return null;
}

export type ContractSubjectType = "SUPPLY_OFFER" | "CUSTOMER_LEAD";

export function parseSubjectType(raw: unknown): ContractSubjectType | null {
  const v = String(raw || "").trim().toUpperCase();
  if (v === "SUPPLY_OFFER" || v === "CUSTOMER_LEAD") return v;
  return null;
}

/** Max upload size (10 MiB). */
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

const ALLOWED_MIME_PREFIXES = [
  "image/",
  "application/pdf",
  "text/",
  "application/msword",
  "application/vnd.openxmlformats-officedocument",
];

export function isAllowedAttachmentMime(mime: string | null | undefined): boolean {
  // Empty / missing MIME must not pass (was an upload bypass).
  if (!mime || !mime.trim()) return false;
  const m = mime.trim().toLowerCase();
  return ALLOWED_MIME_PREFIXES.some(
    (p) => m === p || m.startsWith(p.endsWith("/") ? p : `${p}`),
  );
}

/** Infer a conservative MIME from filename when the browser sends an empty type. */
export function guessMimeFromFileName(fileName: string | null | undefined): string | null {
  const name = (fileName || "").trim().toLowerCase();
  if (name.endsWith(".pdf")) return "application/pdf";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".gif")) return "image/gif";
  if (name.endsWith(".txt") || name.endsWith(".md") || name.endsWith(".csv"))
    return "text/plain";
  if (name.endsWith(".doc")) return "application/msword";
  if (name.endsWith(".docx"))
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (name.endsWith(".xlsx"))
    return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  return null;
}

/** Prefer browser MIME; if empty, fall back to extension guess; still must be allow-listed. */
export function resolveAllowedAttachmentMime(args: {
  mime: string | null | undefined;
  fileName: string | null | undefined;
}): string | null {
  const direct = args.mime?.trim() || "";
  if (direct && isAllowedAttachmentMime(direct)) return direct;
  if (direct) return null;
  const guessed = guessMimeFromFileName(args.fileName);
  if (guessed && isAllowedAttachmentMime(guessed)) return guessed;
  return null;
}
