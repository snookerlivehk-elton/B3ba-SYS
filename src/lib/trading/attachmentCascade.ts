/**
 * Cascade helpers when soft-deleting TradingAttachment:
 * related ContractTextVersion / AttachmentTextVersion rows are hard-deleted
 * (those models have no deletedAt; attachment itself stays soft-delete).
 */

export type AttachmentCascadeSummary = {
  contractTextCount: number;
  attachmentTextCount: number;
  pdfStorageKeys: string[];
};

export function emptyCascadeSummary(): AttachmentCascadeSummary {
  return {
    contractTextCount: 0,
    attachmentTextCount: 0,
    pdfStorageKeys: [],
  };
}

/** Human-readable suffix for delete messages / update-log titles. */
export function formatCascadeDeleteSuffix(
  summary: AttachmentCascadeSummary,
): string {
  const parts: string[] = [];
  if (summary.contractTextCount > 0) {
    parts.push(`${summary.contractTextCount} 笔合约文字`);
  }
  if (summary.attachmentTextCount > 0) {
    parts.push(`${summary.attachmentTextCount} 笔规格提取`);
  }
  if (parts.length === 0) return "";
  return `，并清除 ${parts.join("、")}`;
}

export function totalCascadedExtracts(
  summary: AttachmentCascadeSummary,
): number {
  return summary.contractTextCount + summary.attachmentTextCount;
}
