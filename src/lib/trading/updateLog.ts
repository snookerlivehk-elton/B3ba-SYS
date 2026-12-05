/**
 * Update-log helpers for supply / customer / party.
 * Chronological who / what / when via TradingTimelineEntry.
 */

import type { TimelineEventType } from "@prisma/client";
import { formatNoteEntryTitle } from "./noteTitleTags";
import { templateNoteChangeTitle } from "./visibility";

export type UpdateLogSubjectType = "SUPPLY_OFFER" | "CUSTOMER_LEAD" | "PARTY";

export type AppendUpdateLogInput = {
  subjectType: UpdateLogSubjectType;
  supplyOfferId?: string | null;
  customerLeadId?: string | null;
  partyId?: string | null;
  eventType: TimelineEventType;
  actorUserId: string;
  actorDisplayName: string;
  title?: string | null;
  body?: string | null;
  titleTag?: string | null;
  reminderDueAt?: Date | null;
  diff?: Record<string, unknown> | null;
  /** e.g. DEAL — link back from synced 洽谈 notes (#16) */
  relatedEntityType?: string | null;
  relatedEntityId?: string | null;
};

/** Build a TEMPLATE_NOTE_CHANGE entry title/diff (not a timeline NOTE body). */
export function buildTemplateNoteChange(args: {
  actorDisplayName: string;
  from: string | null | undefined;
  to: string | null | undefined;
}): Pick<AppendUpdateLogInput, "eventType" | "title" | "diff"> {
  return {
    eventType: "TEMPLATE_NOTE_CHANGE",
    title: templateNoteChangeTitle(args.from, args.to),
    diff: {
      field: "templateNote",
      from: args.from ?? null,
      to: args.to ?? null,
      changedBy: args.actorDisplayName,
    },
  };
}

export function assertSubjectIds(input: AppendUpdateLogInput): void {
  if (input.subjectType === "SUPPLY_OFFER" && !input.supplyOfferId) {
    throw new Error("supplyOfferId required for SUPPLY_OFFER update log");
  }
  if (input.subjectType === "CUSTOMER_LEAD" && !input.customerLeadId) {
    throw new Error("customerLeadId required for CUSTOMER_LEAD update log");
  }
  if (input.subjectType === "PARTY" && !input.partyId) {
    throw new Error("partyId required for PARTY update log");
  }
}

type FieldChangeRow = {
  field: string;
  from: string | null;
  to: string | null;
  title: string;
  isTemplateNote?: boolean;
  isStatus?: boolean;
};

type SubjectIds = {
  subjectType: UpdateLogSubjectType;
  supplyOfferId?: string;
  customerLeadId?: string;
  partyId?: string;
};

/** Shared FIELD / STATUS / TEMPLATE_NOTE_CHANGE planner for supply / customer / party. */
function planSubjectFieldChangeLogs(args: {
  subject: SubjectIds;
  actorUserId: string;
  actorDisplayName: string;
  changes: FieldChangeRow[];
  /** Party edits are plain FIELD_CHANGE only (no template/status flags). */
  allowTemplateAndStatus?: boolean;
}): AppendUpdateLogInput[] {
  const allow = args.allowTemplateAndStatus ?? false;
  return args.changes.map((change) => {
    if (allow && change.isTemplateNote) {
      const note = buildTemplateNoteChange({
        actorDisplayName: args.actorDisplayName,
        from: change.from,
        to: change.to,
      });
      return {
        ...args.subject,
        actorUserId: args.actorUserId,
        actorDisplayName: args.actorDisplayName,
        ...note,
        body: null,
      };
    }

    const eventType =
      allow && change.isStatus
        ? ("STATUS_CHANGE" as const)
        : ("FIELD_CHANGE" as const);

    return {
      ...args.subject,
      eventType,
      actorUserId: args.actorUserId,
      actorDisplayName: args.actorDisplayName,
      title: change.title,
      body: null,
      diff: {
        field: change.field,
        from: change.from,
        to: change.to,
        changedBy: args.actorDisplayName,
      },
    };
  });
}

function planSubjectNoteLog(args: {
  subject: SubjectIds;
  actorUserId: string;
  actorDisplayName: string;
  body: string;
  titleTag?: string | null;
  reminderDueAt?: Date | null;
  includeReminderInDiff: boolean;
}): AppendUpdateLogInput {
  const titleTag = args.titleTag?.trim() || null;
  const diff: Record<string, unknown> = {
    kind: "timeline_note",
    authoredBy: args.actorDisplayName,
    titleTag,
  };
  if (args.includeReminderInDiff) {
    diff.reminderDueAt = args.reminderDueAt?.toISOString() ?? null;
  }
  return {
    ...args.subject,
    eventType: "NOTE",
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    title: formatNoteEntryTitle({
      actorDisplayName: args.actorDisplayName,
      titleTag,
    }),
    body: args.body,
    titleTag,
    reminderDueAt: args.reminderDueAt ?? null,
    diff,
  };
}

/** Pure planner: party FIELD_CHANGE rows from a card edit. */
export function planPartyFieldChangeLogs(args: {
  partyId: string;
  actorUserId: string;
  actorDisplayName: string;
  changes: Array<{
    field: string;
    from: string | null;
    to: string | null;
    title: string;
  }>;
}): AppendUpdateLogInput[] {
  return planSubjectFieldChangeLogs({
    subject: { subjectType: "PARTY", partyId: args.partyId },
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    changes: args.changes,
    allowTemplateAndStatus: false,
  });
}

export function planPartyCreatedLog(args: {
  partyId: string;
  actorUserId: string;
  actorDisplayName: string;
  name: string;
  roleLabel: string;
}): AppendUpdateLogInput {
  return {
    subjectType: "PARTY",
    partyId: args.partyId,
    eventType: "CREATED",
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    title: `建立联络人「${args.name}」（${args.roleLabel}）`,
    body: null,
    diff: {
      name: args.name,
      roleLabel: args.roleLabel,
      createdBy: args.actorDisplayName,
    },
  };
}

export function planPartyNoteLog(args: {
  partyId: string;
  actorUserId: string;
  actorDisplayName: string;
  body: string;
  titleTag?: string | null;
}): AppendUpdateLogInput {
  return planSubjectNoteLog({
    subject: { subjectType: "PARTY", partyId: args.partyId },
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    body: args.body,
    titleTag: args.titleTag,
    includeReminderInDiff: false,
  });
}

export function planSupplyCreatedLog(args: {
  supplyOfferId: string;
  actorUserId: string;
  actorDisplayName: string;
  title: string | null;
  statusLabel: string;
  partyName: string;
  isIncomplete: boolean;
}): AppendUpdateLogInput {
  const display = args.title?.trim() || "（无标题）";
  return {
    subjectType: "SUPPLY_OFFER",
    supplyOfferId: args.supplyOfferId,
    eventType: "CREATED",
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    title: `建立货源「${display}」（${args.statusLabel} · ${args.partyName}）`,
    body: null,
    diff: {
      title: args.title,
      statusLabel: args.statusLabel,
      partyName: args.partyName,
      isIncomplete: args.isIncomplete,
      createdBy: args.actorDisplayName,
    },
  };
}

/** Field / status / template-note change logs for a supply edit. */
export function planSupplyFieldChangeLogs(args: {
  supplyOfferId: string;
  actorUserId: string;
  actorDisplayName: string;
  changes: Array<{
    field: string;
    from: string | null;
    to: string | null;
    title: string;
    isTemplateNote?: boolean;
    isStatus?: boolean;
  }>;
}): AppendUpdateLogInput[] {
  return planSubjectFieldChangeLogs({
    subject: {
      subjectType: "SUPPLY_OFFER",
      supplyOfferId: args.supplyOfferId,
    },
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    changes: args.changes,
    allowTemplateAndStatus: true,
  });
}

/** Per-field package diffs (MOQ / price / currency / label). */
export function planSupplyPackageChangeLogs(args: {
  supplyOfferId: string;
  actorUserId: string;
  actorDisplayName: string;
  changes: Array<{
    field: string;
    from: string | null;
    to: string | null;
    title: string;
  }>;
}): AppendUpdateLogInput[] {
  return planSubjectFieldChangeLogs({
    subject: {
      subjectType: "SUPPLY_OFFER",
      supplyOfferId: args.supplyOfferId,
    },
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    changes: args.changes,
    allowTemplateAndStatus: false,
  });
}

export function planSupplyNoteLog(args: {
  supplyOfferId: string;
  actorUserId: string;
  actorDisplayName: string;
  body: string;
  titleTag?: string | null;
  reminderDueAt?: Date | null;
}): AppendUpdateLogInput {
  return planSubjectNoteLog({
    subject: {
      subjectType: "SUPPLY_OFFER",
      supplyOfferId: args.supplyOfferId,
    },
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    body: args.body,
    titleTag: args.titleTag,
    reminderDueAt: args.reminderDueAt,
    includeReminderInDiff: true,
  });
}

export function planCustomerCreatedLog(args: {
  customerLeadId: string;
  actorUserId: string;
  actorDisplayName: string;
  title: string;
  statusLabel: string;
  partyName: string;
  isIncomplete: boolean;
}): AppendUpdateLogInput {
  const display = args.title.trim() || "（无标题）";
  return {
    subjectType: "CUSTOMER_LEAD",
    customerLeadId: args.customerLeadId,
    eventType: "CREATED",
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    title: `建立客源「${display}」（${args.statusLabel} · ${args.partyName}）`,
    body: null,
    diff: {
      title: args.title,
      statusLabel: args.statusLabel,
      partyName: args.partyName,
      isIncomplete: args.isIncomplete,
      createdBy: args.actorDisplayName,
    },
  };
}

/** Field / status / template-note change logs for a customer edit. */
export function planCustomerFieldChangeLogs(args: {
  customerLeadId: string;
  actorUserId: string;
  actorDisplayName: string;
  changes: Array<{
    field: string;
    from: string | null;
    to: string | null;
    title: string;
    isTemplateNote?: boolean;
    isStatus?: boolean;
  }>;
}): AppendUpdateLogInput[] {
  return planSubjectFieldChangeLogs({
    subject: {
      subjectType: "CUSTOMER_LEAD",
      customerLeadId: args.customerLeadId,
    },
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    changes: args.changes,
    allowTemplateAndStatus: true,
  });
}

export function planCustomerNoteLog(args: {
  customerLeadId: string;
  actorUserId: string;
  actorDisplayName: string;
  body: string;
  titleTag?: string | null;
  reminderDueAt?: Date | null;
}): AppendUpdateLogInput {
  return planSubjectNoteLog({
    subject: {
      subjectType: "CUSTOMER_LEAD",
      customerLeadId: args.customerLeadId,
    },
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    body: args.body,
    titleTag: args.titleTag,
    reminderDueAt: args.reminderDueAt,
    includeReminderInDiff: true,
  });
}

export function planAttachmentUploadLog(args: {
  subjectType: UpdateLogSubjectType;
  supplyOfferId?: string;
  customerLeadId?: string;
  actorUserId: string;
  actorDisplayName: string;
  fileName: string;
  kindLabel: string;
  attachmentId: string;
}): AppendUpdateLogInput {
  return {
    subjectType: args.subjectType,
    supplyOfferId: args.supplyOfferId,
    customerLeadId: args.customerLeadId,
    eventType: "ATTACHMENT",
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    title: `上传附件「${args.fileName}」（${args.kindLabel}）· ${args.actorDisplayName}`,
    body: null,
    diff: {
      action: "upload",
      attachmentId: args.attachmentId,
      fileName: args.fileName,
      kindLabel: args.kindLabel,
      changedBy: args.actorDisplayName,
    },
  };
}

export function planAttachmentDeleteLog(args: {
  subjectType: UpdateLogSubjectType;
  supplyOfferId?: string;
  customerLeadId?: string;
  actorUserId: string;
  actorDisplayName: string;
  fileName: string;
  kindLabel: string;
  attachmentId: string;
  /** Hard-deleted ContractTextVersion rows linked via sourceAttachmentId */
  cascadedContractTexts?: number;
  /** Hard-deleted AttachmentTextVersion rows (SPEC／BOM extracts + PDF meta) */
  cascadedAttachmentTexts?: number;
  cascadeSuffix?: string;
}): AppendUpdateLogInput {
  const cascadedContractTexts = args.cascadedContractTexts ?? 0;
  const cascadedAttachmentTexts = args.cascadedAttachmentTexts ?? 0;
  const suffix = args.cascadeSuffix ?? "";
  return {
    subjectType: args.subjectType,
    supplyOfferId: args.supplyOfferId,
    customerLeadId: args.customerLeadId,
    eventType: "ATTACHMENT",
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    title: `删除附件「${args.fileName}」（${args.kindLabel}）${suffix}· ${args.actorDisplayName}`,
    body:
      cascadedContractTexts + cascadedAttachmentTexts > 0
        ? `级联清除合约文字 ${cascadedContractTexts}、规格提取 ${cascadedAttachmentTexts}`
        : null,
    diff: {
      action: "delete",
      attachmentId: args.attachmentId,
      fileName: args.fileName,
      kindLabel: args.kindLabel,
      cascadedContractTexts,
      cascadedAttachmentTexts,
      changedBy: args.actorDisplayName,
    },
  };
}

export function planContractTextDeleteLog(args: {
  subjectType: UpdateLogSubjectType;
  supplyOfferId?: string;
  customerLeadId?: string;
  actorUserId: string;
  actorDisplayName: string;
  roleLabel: string;
  versionId: string;
  status: string;
}): AppendUpdateLogInput {
  return {
    subjectType: args.subjectType,
    supplyOfferId: args.supplyOfferId,
    customerLeadId: args.customerLeadId,
    eventType: "ATTACHMENT",
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    title: `删除${args.roleLabel}（${args.status}）· ${args.actorDisplayName}`,
    body: null,
    diff: {
      action: "delete_contract_text",
      versionId: args.versionId,
      roleLabel: args.roleLabel,
      status: args.status,
      changedBy: args.actorDisplayName,
    },
  };
}

export function planSpecTextDeleteLog(args: {
  subjectType: UpdateLogSubjectType;
  supplyOfferId?: string;
  customerLeadId?: string;
  actorUserId: string;
  actorDisplayName: string;
  versionId: string;
  status: string;
  attachmentLabel?: string | null;
  hadPdf?: boolean;
}): AppendUpdateLogInput {
  const label = args.attachmentLabel?.trim() || "规格／BOM";
  return {
    subjectType: args.subjectType,
    supplyOfferId: args.supplyOfferId,
    customerLeadId: args.customerLeadId,
    eventType: "ATTACHMENT",
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    title: `删除规格提取「${label}」（${args.status}）· ${args.actorDisplayName}`,
    body: null,
    diff: {
      action: "delete_spec_text",
      versionId: args.versionId,
      status: args.status,
      attachmentLabel: label,
      hadPdf: Boolean(args.hadPdf),
      changedBy: args.actorDisplayName,
    },
  };
}

export function planContractTextConfirmLog(args: {
  subjectType: UpdateLogSubjectType;
  supplyOfferId?: string;
  customerLeadId?: string;
  actorUserId: string;
  actorDisplayName: string;
  roleLabel: string;
  versionId: string;
  supersededId?: string | null;
}): AppendUpdateLogInput {
  return {
    subjectType: args.subjectType,
    supplyOfferId: args.supplyOfferId,
    customerLeadId: args.customerLeadId,
    eventType: "CONTRACT_TEXT_CONFIRM",
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    title: `确认${args.roleLabel} · ${args.actorDisplayName}`,
    body: null,
    diff: {
      action: "confirm",
      roleLabel: args.roleLabel,
      versionId: args.versionId,
      supersededId: args.supersededId ?? null,
      changedBy: args.actorDisplayName,
    },
  };
}

export function planContractCompareLog(args: {
  subjectType: UpdateLogSubjectType;
  supplyOfferId?: string;
  customerLeadId?: string;
  actorUserId: string;
  actorDisplayName: string;
  addedLines: number;
  deletedLines: number;
  hasChanges: boolean;
}): AppendUpdateLogInput {
  return {
    subjectType: args.subjectType,
    supplyOfferId: args.supplyOfferId,
    customerLeadId: args.customerLeadId,
    eventType: "CONTRACT_COMPARE",
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    title: `比对原文 vs 签回 · ${args.actorDisplayName}`,
    body: args.hasChanges
      ? `新增 ${args.addedLines} 行 · 删除 ${args.deletedLines} 行`
      : "无文字差异",
    diff: {
      action: "compare",
      addedLines: args.addedLines,
      deletedLines: args.deletedLines,
      hasChanges: args.hasChanges,
      changedBy: args.actorDisplayName,
    },
  };
}

export function planAttachmentRenameLog(args: {
  subjectType: UpdateLogSubjectType;
  supplyOfferId?: string;
  customerLeadId?: string;
  actorUserId: string;
  actorDisplayName: string;
  fileName: string;
  attachmentId: string;
  fromTitle: string | null;
  toTitle: string | null;
}): AppendUpdateLogInput {
  return {
    subjectType: args.subjectType,
    supplyOfferId: args.supplyOfferId,
    customerLeadId: args.customerLeadId,
    eventType: "ATTACHMENT",
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    title: `重命名附件显示名「${args.fileName}」· ${args.actorDisplayName}`,
    body: null,
    diff: {
      action: "rename",
      attachmentId: args.attachmentId,
      fileName: args.fileName,
      field: "displayTitle",
      from: args.fromTitle,
      to: args.toTitle,
      changedBy: args.actorDisplayName,
    },
  };
}

export function planSpecTextConfirmLog(args: {
  subjectType: UpdateLogSubjectType;
  supplyOfferId?: string;
  customerLeadId?: string;
  actorUserId: string;
  actorDisplayName: string;
  versionId: string;
  attachmentLabel: string;
  rowCount: number;
  supersededId?: string | null;
}): AppendUpdateLogInput {
  return {
    subjectType: args.subjectType,
    supplyOfferId: args.supplyOfferId,
    customerLeadId: args.customerLeadId,
    eventType: "SPEC_TEXT_CONFIRM",
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    title: `确认规格／BOM「${args.attachmentLabel}」· ${args.actorDisplayName}`,
    body: args.rowCount > 0 ? `${args.rowCount} 行结构化表列` : null,
    diff: {
      action: "confirm_spec",
      versionId: args.versionId,
      attachmentLabel: args.attachmentLabel,
      rowCount: args.rowCount,
      supersededId: args.supersededId ?? null,
      changedBy: args.actorDisplayName,
    },
  };
}

export function planSpecPdfExportLog(args: {
  subjectType: UpdateLogSubjectType;
  supplyOfferId?: string;
  customerLeadId?: string;
  actorUserId: string;
  actorDisplayName: string;
  versionId: string;
  attachmentLabel: string;
  fileName: string;
  storageKey: string;
  fileUrl: string;
  sizeBytes: number;
  rowCount: number;
}): AppendUpdateLogInput {
  return {
    subjectType: args.subjectType,
    supplyOfferId: args.supplyOfferId,
    customerLeadId: args.customerLeadId,
    eventType: "SPEC_PDF_EXPORT",
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    title: `导出规格 PDF「${args.attachmentLabel}」· ${args.actorDisplayName}`,
    body: args.fileName,
    diff: {
      action: "export_spec_pdf",
      versionId: args.versionId,
      attachmentLabel: args.attachmentLabel,
      fileName: args.fileName,
      storageKey: args.storageKey,
      fileUrl: args.fileUrl,
      sizeBytes: args.sizeBytes,
      rowCount: args.rowCount,
      changedBy: args.actorDisplayName,
    },
  };
}
