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
  if (!mime) return true;
  const m = mime.toLowerCase();
  return ALLOWED_MIME_PREFIXES.some(
    (p) => m === p || m.startsWith(p.endsWith("/") ? p : `${p}`),
  );
}
