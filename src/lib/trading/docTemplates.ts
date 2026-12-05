/** Default editable document templates seeded for AI 文件生成 P1. */
export type DefaultDocTemplate = {
  code: string;
  nameZh: string;
  description: string;
  systemPrompt: string;
  outlineHint: string;
  sortOrder: number;
};

export const DEFAULT_DOC_TEMPLATES: DefaultDocTemplate[] = [
  {
    code: "quote_letter",
    nameZh: "报价函",
    description: "向买方／中介发出的规格＋报价说明",
    systemPrompt: [
      "Write a professional Chinese quote letter (报价函) for GPU / AI server equipment.",
      "Include: 抬头称呼、设备规格摘要、数量／交期／交易地点、报价与币种、付款方式、有效期、落款.",
      "Use placeholders like【待确认】when the brief omits a fact.",
      "Tone: concise, B2B, no marketing fluff.",
    ].join(" "),
    outlineHint: "抬头 → 规格摘要 → 数量交期 → 报价付款 → 有效期落款",
    sortOrder: 10,
  },
  {
    code: "intro_letter",
    nameZh: "介绍信／产品介绍",
    description: "设备／方案介绍，偏规格与优势说明",
    systemPrompt: [
      "Write a Chinese product / solution introduction for GPU servers.",
      "Cover: 背景与用途、核心配置、适用场景、交付与支持要点.",
      "Do not invent certifications or customer logos.",
      "Keep readable paragraphs; bullet lists OK for specs.",
    ].join(" "),
    outlineHint: "背景 → 核心配置 → 场景 → 交付支持",
    sortOrder: 20,
  },
  {
    code: "followup_email",
    nameZh: "跟进邮件",
    description: "交易跟进／催确认的短邮件正文",
    systemPrompt: [
      "Write a short Chinese business follow-up email body (no subject line unless asked).",
      "Include: 礼貌称呼、上次沟通要点、本次请对方确认的事项、期望回复时间、落款.",
      "Keep under ~350 Chinese characters when possible.",
    ].join(" "),
    outlineHint: "称呼 → 回顾 → 请确认事项 → 期望回复 → 落款",
    sortOrder: 30,
  },
  {
    code: "meeting_notes",
    nameZh: "会议纪要",
    description: "洽谈要点整理",
    systemPrompt: [
      "Write Chinese meeting minutes for a trading negotiation.",
      "Sections: 时间地点（若有）、参与方、讨论要点、待办与负责人、下次跟进.",
      "Be factual; mark unclear items as【待确认】.",
    ].join(" "),
    outlineHint: "基本信息 → 讨论要点 → 待办 → 下次跟进",
    sortOrder: 40,
  },
];

export function suggestTitleFromBrief(
  templateName: string,
  briefText: string,
): string {
  const brief = briefText.trim().replace(/\s+/g, " ");
  if (!brief) return templateName;
  const snippet = brief.slice(0, 36);
  return `${templateName} · ${snippet}${brief.length > 36 ? "…" : ""}`;
}
