import { describe, expect, it } from "vitest";
import {
  ATTACHMENT_KIND_LABELS,
  attachmentKindToTextRole,
  isAllowedAttachmentMime,
  resolveAllowedAttachmentMime,
  parseAttachmentKind,
  parseContractTextRole,
  parseSubjectType,
} from "./attachments";
import { formatCascadeDeleteSuffix } from "./attachmentCascade";
import {
  planAttachmentDeleteLog,
  planAttachmentRenameLog,
  planAttachmentUploadLog,
  planContractCompareLog,
  planContractTextConfirmLog,
  planContractTextDeleteLog,
  planSpecPdfExportLog,
  planSpecTextConfirmLog,
  planSpecTextDeleteLog,
} from "./updateLog";

describe("attachment parsers", () => {
  it("parses kinds and roles", () => {
    expect(parseAttachmentKind("original")).toBe("ORIGINAL");
    expect(parseAttachmentKind("SIGNED")).toBe("SIGNED");
    expect(parseAttachmentKind("spec")).toBe("SPEC");
    expect(parseAttachmentKind("x")).toBeNull();
    expect(parseContractTextRole("signed")).toBe("SIGNED");
    expect(parseSubjectType("CUSTOMER_LEAD")).toBe("CUSTOMER_LEAD");
    expect(attachmentKindToTextRole("OTHER")).toBeNull();
    expect(attachmentKindToTextRole("ORIGINAL")).toBe("ORIGINAL");
    expect(attachmentKindToTextRole("SPEC")).toBeNull();
    expect(ATTACHMENT_KIND_LABELS.SIGNED).toContain("签回");
    expect(ATTACHMENT_KIND_LABELS.SPEC).toContain("BOM");
  });

  it("allows common mime types", () => {
    expect(isAllowedAttachmentMime("application/pdf")).toBe(true);
    expect(isAllowedAttachmentMime("image/png")).toBe(true);
    expect(isAllowedAttachmentMime("application/zip")).toBe(false);
  });

  it("rejects empty or missing mime types", () => {
    expect(isAllowedAttachmentMime(null)).toBe(false);
    expect(isAllowedAttachmentMime(undefined)).toBe(false);
    expect(isAllowedAttachmentMime("")).toBe(false);
    expect(isAllowedAttachmentMime("   ")).toBe(false);
  });

  it("resolves mime via extension when browser type is empty", () => {
    expect(
      resolveAllowedAttachmentMime({ mime: "", fileName: "a.pdf" }),
    ).toBe("application/pdf");
    expect(
      resolveAllowedAttachmentMime({ mime: null, fileName: "x.exe" }),
    ).toBeNull();
    expect(
      resolveAllowedAttachmentMime({ mime: "application/zip", fileName: "a.pdf" }),
    ).toBeNull();
  });
});

describe("attachment update-log planners", () => {
  it("plans upload / delete / confirm / compare", () => {
    const upload = planAttachmentUploadLog({
      subjectType: "SUPPLY_OFFER",
      supplyOfferId: "s1",
      actorUserId: "u1",
      actorDisplayName: "A",
      fileName: "合同.pdf",
      kindLabel: "原生合约",
      attachmentId: "a1",
    });
    expect(upload.eventType).toBe("ATTACHMENT");
    expect(upload.title).toContain("上传附件");

    const del = planAttachmentDeleteLog({
      subjectType: "CUSTOMER_LEAD",
      customerLeadId: "c1",
      actorUserId: "u1",
      actorDisplayName: "A",
      fileName: "签回.pdf",
      kindLabel: "签回合约",
      attachmentId: "a2",
      cascadedContractTexts: 2,
      cascadedAttachmentTexts: 1,
      cascadeSuffix: formatCascadeDeleteSuffix({
        contractTextCount: 2,
        attachmentTextCount: 1,
        pdfStorageKeys: ["k"],
      }),
    });
    expect(del.diff).toMatchObject({
      action: "delete",
      cascadedContractTexts: 2,
      cascadedAttachmentTexts: 1,
    });
    expect(del.title).toContain("并清除");
    expect(del.body).toContain("合约文字 2");

    const delContract = planContractTextDeleteLog({
      subjectType: "SUPPLY_OFFER",
      supplyOfferId: "s1",
      actorUserId: "u1",
      actorDisplayName: "A",
      roleLabel: "合约原文",
      versionId: "ct1",
      status: "CONFIRMED",
    });
    expect(delContract.diff).toMatchObject({ action: "delete_contract_text" });

    const delSpec = planSpecTextDeleteLog({
      subjectType: "SUPPLY_OFFER",
      supplyOfferId: "s1",
      actorUserId: "u1",
      actorDisplayName: "A",
      versionId: "at1",
      status: "CONFIRMED",
      attachmentLabel: "BOM",
      hadPdf: true,
    });
    expect(delSpec.diff).toMatchObject({
      action: "delete_spec_text",
      hadPdf: true,
    });

    const confirm = planContractTextConfirmLog({
      subjectType: "SUPPLY_OFFER",
      supplyOfferId: "s1",
      actorUserId: "u1",
      actorDisplayName: "A",
      roleLabel: "合约原文",
      versionId: "v1",
      supersededId: "v0",
    });
    expect(confirm.eventType).toBe("CONTRACT_TEXT_CONFIRM");

    const compare = planContractCompareLog({
      subjectType: "SUPPLY_OFFER",
      supplyOfferId: "s1",
      actorUserId: "u1",
      actorDisplayName: "A",
      addedLines: 2,
      deletedLines: 1,
      hasChanges: true,
    });
    expect(compare.eventType).toBe("CONTRACT_COMPARE");
    expect(compare.body).toContain("新增 2 行");

    const rename = planAttachmentRenameLog({
      subjectType: "SUPPLY_OFFER",
      supplyOfferId: "s1",
      actorUserId: "u1",
      actorDisplayName: "A",
      fileName: "bom.jpg",
      attachmentId: "a3",
      fromTitle: null,
      toTitle: "BOM",
    });
    expect(rename.diff).toMatchObject({ action: "rename", to: "BOM" });

    const spec = planSpecTextConfirmLog({
      subjectType: "SUPPLY_OFFER",
      supplyOfferId: "s1",
      actorUserId: "u1",
      actorDisplayName: "A",
      versionId: "v2",
      attachmentLabel: "BOM",
      rowCount: 9,
    });
    expect(spec.eventType).toBe("SPEC_TEXT_CONFIRM");
    expect(spec.body).toContain("9 行");

    const pdf = planSpecPdfExportLog({
      subjectType: "SUPPLY_OFFER",
      supplyOfferId: "s1",
      actorUserId: "u1",
      actorDisplayName: "A",
      versionId: "v2",
      attachmentLabel: "BOM",
      fileName: "BOM-v2.pdf",
      storageKey: "supply_offer/s1/BOM-v2.pdf",
      fileUrl: "/api/files/supply_offer/s1/BOM-v2.pdf",
      sizeBytes: 4096,
      rowCount: 9,
    });
    expect(pdf.eventType).toBe("SPEC_PDF_EXPORT");
    expect(pdf.diff).toMatchObject({ action: "export_spec_pdf", fileName: "BOM-v2.pdf" });
  });
});
