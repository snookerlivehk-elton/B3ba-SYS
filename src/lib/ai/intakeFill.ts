import type { PackageTag } from "@prisma/client";
import { getConfiguredTextModel } from "./modelConfig";
import type { FieldLexicon } from "@/lib/trading/fieldLexicon";
import { parsePackageTag } from "@/lib/trading/packageTag";
import {
  extractTradeLocationsFromText,
  normalizeTradeLocations,
} from "@/lib/trading/tradeLocations";
import {
  extractPaymentMethodsFromText,
  mapLegacyPaymentMethods,
} from "@/lib/trading/settingsTradeTerms";

export type IntakeKind = "supply" | "customer";

export type IntakeFillSuggestion = {
  packageTag?: PackageTag | null;
  brand?: string | null;
  model?: string | null;
  nicLabel?: string | null;
  tradeLocations?: string[];
  paymentMethods?: string[];
  currencies?: string[];
  /** @deprecated prefer currencies */
  currency?: string | null;
  quantityAvailable?: number | null;
  moq?: number | null;
  costMin?: number | null;
  costMax?: number | null;
  quoteMin?: number | null;
  quoteMax?: number | null;
  offlineCollect?: boolean | null;
  templateNote?: string | null;
};

export type IntakeFillResult = {
  suggestion: IntakeFillSuggestion;
  notes: string[];
  model: string | null;
  skipped: boolean;
  skipReason?: string;
  /** true when lexicon keyword mapping filled something without LLM */
  usedLexiconFallback: boolean;
};

function openRouterReady(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY?.trim());
}

function pickLexiconMatch(text: string, options: string[]): string | null {
  const lower = text.toLowerCase();
  let best: string | null = null;
  for (const opt of options) {
    const o = opt.trim();
    if (!o) continue;
    if (lower.includes(o.toLowerCase())) {
      if (!best || o.length > best.length) best = o;
    }
  }
  return best;
}

function pickAllLexiconMatches(text: string, options: string[]): string[] {
  const lower = text.toLowerCase();
  const hits: string[] = [];
  for (const opt of options) {
    const o = opt.trim();
    if (!o) continue;
    if (lower.includes(o.toLowerCase())) hits.push(o);
  }
  return hits;
}

/** Normalize memory labels: legacy T3/T4 → 3T/4T. */
function normalizeMemoryLabel(raw: string | null): string | null {
  if (!raw) return null;
  const t = raw.trim();
  if (!t) return null;
  const legacy = t.match(/^T(\d+)$/i);
  if (legacy) return `${legacy[1]}T`;
  return t;
}

/** Pull `品牌=…` / `型号：…` style values from paste lines. */
function extractLabeledValue(
  text: string,
  labels: string[],
): string | null {
  for (const label of labels) {
    const re = new RegExp(
      `${label}\\s*[=:：]\\s*([^\\n\\r,，;；]+)`,
      "i",
    );
    const m = text.match(re);
    if (m?.[1]) {
      const v = m[1].trim();
      if (v) return v;
    }
  }
  return null;
}

function uniqCodes(values: string[]): string[] {
  return mapLegacyPaymentMethods(values);
}

/** Optional trailing wan marker: w / W / 万 / 萬 / （万）. */
const WAN_UNIT_RE = String.raw`(?:\s*[wW万萬]|\s*[（(]\s*[万萬]\s*[）)])?`;
const WAN_NUM_RE = String.raw`(\d+(?:\.\d+)?)`;
const WAN_RANGE_SEP_RE = String.raw`\s*[-–~～至到/／]+\s*`;
const COST_PRICE_LABEL_RE = String.raw`(?:成本價|成本价|成本|cost)`;
const QUOTE_PRICE_LABEL_RE =
  String.raw`(?:原单价|原單價|报价|報價|单价|單價|价格|價格|quote)`;

/**
 * Cost / quote fields are already in 万.
 * Strip w/W/万/萬; never multiply by 10000.
 * Also undo AI mistakes that expanded wan → absolute yuan (e.g. 14000000).
 */
export function parseWanUnitAmount(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return null;
    return coerceMistakenYuanToWan(raw);
  }
  const s = String(raw)
    .trim()
    .replace(/,/g, "");
  if (!s) return null;

  const withUnit = s.match(
    new RegExp(`^${WAN_NUM_RE}${WAN_UNIT_RE}\\s*$`, "i"),
  );
  if (withUnit) {
    const n = Number(withUnit[1]);
    if (!Number.isFinite(n)) return null;
    // Explicit wan marker → keep literal wan value (no ×10000).
    if (/[wW万萬]/.test(s)) return n;
    return coerceMistakenYuanToWan(n);
  }

  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return coerceMistakenYuanToWan(n);
}

/** If a model wrote yuan (1400万 → 14000000), store wan again. */
function coerceMistakenYuanToWan(n: number): number {
  if (Number.isInteger(n) && Math.abs(n) >= 10_000 && n % 10_000 === 0) {
    return n / 10_000;
  }
  return n;
}

type WanRange = { min: number | null; max: number | null };

function extractLabeledWanRange(text: string, labelRe: string): WanRange {
  const range = text.match(
    new RegExp(
      `${labelRe}\\s*[=:：]?\\s*${WAN_NUM_RE}${WAN_UNIT_RE}${WAN_RANGE_SEP_RE}${WAN_NUM_RE}${WAN_UNIT_RE}`,
      "i",
    ),
  );
  if (range) {
    return {
      min: parseWanUnitAmount(range[1]),
      max: parseWanUnitAmount(range[2]),
    };
  }
  const single = text.match(
    new RegExp(`${labelRe}\\s*[=:：]?\\s*${WAN_NUM_RE}${WAN_UNIT_RE}`, "i"),
  );
  if (single) {
    return { min: parseWanUnitAmount(single[1]), max: null };
  }
  return { min: null, max: null };
}

/** Free-text `1400-1700（萬）` / `1400w` / `1700W` without a cost/quote label. */
function extractFreeTextWanRange(text: string): WanRange {
  const range = text.match(
    new RegExp(
      `${WAN_NUM_RE}${WAN_UNIT_RE}${WAN_RANGE_SEP_RE}${WAN_NUM_RE}\\s*[（(]?\\s*[万萬wW]\\s*[）)]?`,
      "i",
    ),
  );
  if (range) {
    return {
      min: parseWanUnitAmount(range[1]),
      max: parseWanUnitAmount(range[2]),
    };
  }

  const singles: number[] = [];
  const singleRe = new RegExp(`${WAN_NUM_RE}\\s*[wW万萬](?![a-zA-Z])`, "gi");
  let m: RegExpExecArray | null;
  while ((m = singleRe.exec(text)) != null) {
    const n = parseWanUnitAmount(`${m[1]}w`);
    if (n != null) singles.push(n);
  }
  if (singles.length >= 2) {
    return { min: Math.min(...singles.slice(0, 2)), max: Math.max(...singles.slice(0, 2)) };
  }
  if (singles.length === 1) {
    return { min: singles[0], max: null };
  }
  return { min: null, max: null };
}

/** Deterministic lexicon mapping when OpenRouter is unavailable. */
export function mapIntakeWithLexicon(
  rawText: string,
  lexicon: FieldLexicon,
): IntakeFillSuggestion {
  const text = rawText ?? "";
  const packageTag = parsePackageTag(
    text.includes("期货") || text.includes("期貨") || /forward/i.test(text)
      ? "FORWARD"
      : text.includes("现货") || text.includes("現貨") || /spot/i.test(text)
        ? "SPOT"
        : null,
  );

  const labeledBrand = extractLabeledValue(text, ["品牌", "brand"]);
  const labeledModel = extractLabeledValue(text, ["型号", "型號", "model"]);
  const labeledMemory = extractLabeledValue(text, [
    "内存",
    "內存",
    "记忆体",
    "記憶體",
    "memory",
  ]);

  const brand = pickLexiconMatch(text, lexicon.brands) ?? labeledBrand;
  const model = pickLexiconMatch(text, lexicon.models) ?? labeledModel;

  const memoryOptions = [
    ...lexicon.nicLabels,
    ...lexicon.nicLabels.flatMap((v) => {
      const modern = v.trim().match(/^(\d+)T$/i);
      if (modern) return [`T${modern[1]}`];
      const legacy = v.trim().match(/^T(\d+)$/i);
      if (legacy) return [`${legacy[1]}T`];
      return [];
    }),
    "3T",
    "4T",
    "T3",
    "T4",
  ];
  const nicLabel = normalizeMemoryLabel(
    pickLexiconMatch(text, memoryOptions) ?? labeledMemory,
  );
  const tradeLocations = extractTradeLocationsFromText(text);
  const paymentMethods = uniqCodes([
    ...pickAllLexiconMatches(text, lexicon.paymentMethods),
    ...extractPaymentMethodsFromText(text, lexicon.paymentMethods),
  ]);

  let currency: string | null = extractLabeledValue(text, [
    "货币",
    "貨幣",
    "币种",
    "幣種",
    "currency",
  ]);
  if (currency) {
    currency = currency.toUpperCase().replace(/[^A-Z]/g, "") || currency;
  }
  if (!currency) {
    for (const code of ["USDT", "HKD", "USD", "CNY"]) {
      if (new RegExp(`\\b${code}\\b`, "i").test(text) || text.includes(code)) {
        currency = code;
        break;
      }
    }
  }

  const qtyMatch =
    text.match(
      /(?:数量|數量|qty|数量可用|可售)\s*[=:：]?\s*(\d+(?:\.\d+)?)/i,
    ) ||
    text.match(/(?:^|\n)\s*(\d+)\s*\+\s*(?:\n|$)/m);
  const moqMatch =
    text.match(/MOQ\s*[=:：]?\s*(\d+(?:\.\d+)?)/i) ||
    text.match(/Mow\s*[=:：]?\s*(\d+(?:\.\d+)?)/i) ||
    text.match(/(?:起订|起訂|MOQ)\s*[=:：]?\s*(\d+(?:\.\d+)?)/i);

  const costLabeled = extractLabeledWanRange(text, COST_PRICE_LABEL_RE);
  const quoteLabeled = extractLabeledWanRange(text, QUOTE_PRICE_LABEL_RE);
  const freeWan = extractFreeTextWanRange(text);

  const quoteMin = quoteLabeled.min;
  const quoteMax = quoteLabeled.max;
  const hasLabeledPrice =
    costLabeled.min != null ||
    costLabeled.max != null ||
    quoteMin != null ||
    quoteMax != null;

  // Unlabeled wan amounts (1400w / 1400-1700（萬）) only when no cost/quote label hit.
  let costMin = costLabeled.min;
  let costMax = costLabeled.max;
  if (!hasLabeledPrice && (freeWan.min != null || freeWan.max != null)) {
    costMin = freeWan.min;
    costMax = freeWan.max;
  }

  const offlineCollect =
    /可代收|线下收款|線下收款|offline\s*collect/i.test(text)
      ? true
      : /不可代收|线上收款|線上收款/i.test(text)
        ? false
        : null;

  let remarks: string | null = null;
  const remarksMatch = text.match(
    /(?:备注|備註|模版备注|模版備註|remarks?|note)\s*[=:：]\s*([\s\S]+)/i,
  );
  if (remarksMatch?.[1]) {
    remarks = remarksMatch[1].trim() || null;
  }

  return {
    packageTag,
    brand,
    model,
    nicLabel,
    tradeLocations,
    paymentMethods,
    currency,
    currencies: currency ? [currency] : undefined,
    quantityAvailable: qtyMatch ? Number(qtyMatch[1]) : null,
    moq: moqMatch ? Number(moqMatch[1]) : null,
    quoteMin,
    quoteMax,
    costMin,
    costMax,
    offlineCollect,
    templateNote: remarks,
  };
}

function lexiconPromptBlock(lexicon: FieldLexicon): string {
  return [
    "Historical field values (prefer mapping to these when close):",
    `brands: ${lexicon.brands.slice(0, 40).join(" | ") || "(none)"}`,
    `models: ${lexicon.models.slice(0, 40).join(" | ") || "(none)"}`,
    `内存/memory (nicLabel): ${lexicon.nicLabels.slice(0, 40).join(" | ") || "(none)"} — prefer 3T/4T style`,
    `tradeLocations (ONLY these): ${lexicon.tradeLocations.join(" | ")}`,
    `paymentMethods (TradeTermDict codes): ${lexicon.paymentMethods.slice(0, 40).join(" | ") || "(none)"}`,
  ].join("\n");
}

function asStr(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s || null;
}

function asNum(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Prefer lexicon wan when AI expanded the same figure into yuan. */
function preferWanAmount(
  primary?: number | null,
  fallback?: number | null,
): number | null {
  const a = primary != null && Number.isFinite(primary) ? primary : null;
  const b = fallback != null && Number.isFinite(fallback) ? fallback : null;
  if (a == null) return b;
  if (b == null) return a;
  if (a === b * 10_000) return b;
  return a;
}

function asList(v: unknown): string[] {
  if (Array.isArray(v)) {
    return v.map((x) => String(x).trim()).filter(Boolean);
  }
  if (typeof v === "string" && v.trim()) {
    return v
      .split(/[,，;/|]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

/** Normalize AI JSON (and tests) onto intake fields; cost/quote stay in 万. */
export function normalizeSuggestion(
  raw: Record<string, unknown>,
  lexicon?: FieldLexicon,
  rawText?: string,
): IntakeFillSuggestion {
  const offline = raw.offlineCollect;
  const fromModel = mapLegacyPaymentMethods(asList(raw.paymentMethods));
  const fromText = rawText
    ? extractPaymentMethodsFromText(
        rawText,
        lexicon?.paymentMethods ?? undefined,
      )
    : [];
  return {
    packageTag: parsePackageTag(raw.packageTag),
    brand: asStr(raw.brand),
    model: asStr(raw.model),
    nicLabel: normalizeMemoryLabel(asStr(raw.nicLabel)),
    tradeLocations: normalizeTradeLocations(asList(raw.tradeLocations)),
    paymentMethods: uniqCodes([...fromModel, ...fromText]),
    currency: asStr(raw.currency),
    currencies: Array.isArray(raw.currencies)
      ? (raw.currencies as unknown[])
          .map((v) => String(v).trim().toUpperCase())
          .filter(Boolean)
      : asStr(raw.currency)
        ? [String(asStr(raw.currency)).toUpperCase()]
        : undefined,
    quantityAvailable: asNum(raw.quantityAvailable),
    moq: asNum(raw.moq),
    costMin: parseWanUnitAmount(raw.costMin ?? raw.cost),
    costMax: parseWanUnitAmount(raw.costMax),
    quoteMin: parseWanUnitAmount(raw.quoteMin ?? raw.quote),
    quoteMax: parseWanUnitAmount(raw.quoteMax),
    offlineCollect:
      typeof offline === "boolean"
        ? offline
        : offline == null
          ? null
          : ["Y", "yes", "true", "1", "是"].includes(
              String(offline).trim().toLowerCase(),
            ),
    templateNote: asStr(raw.templateNote),
  };
}

/** Prefer AI fields; fill gaps from lexicon fallback (esp. multi-select). */
export function mergeIntakeSuggestions(
  primary: IntakeFillSuggestion,
  fallback: IntakeFillSuggestion,
): IntakeFillSuggestion {
  const pickStr = (a?: string | null, b?: string | null) =>
    a != null && String(a).trim() !== "" ? a : (b ?? null);
  const pickNum = (a?: number | null, b?: number | null) =>
    a != null && Number.isFinite(a) ? a : (b ?? null);
  const pickList = (a?: string[], b?: string[]) =>
    a && a.length > 0 ? a : (b ?? []);

  return {
    packageTag: primary.packageTag ?? fallback.packageTag ?? null,
    brand: pickStr(primary.brand, fallback.brand),
    model: pickStr(primary.model, fallback.model),
    nicLabel: pickStr(primary.nicLabel, fallback.nicLabel),
    tradeLocations: pickList(primary.tradeLocations, fallback.tradeLocations),
    paymentMethods: uniqCodes([
      ...(primary.paymentMethods ?? []),
      ...(fallback.paymentMethods ?? []),
    ]),
    currency: pickStr(primary.currency, fallback.currency),
    currencies: pickList(
      primary.currencies ??
        (primary.currency ? [primary.currency] : undefined),
      fallback.currencies ??
        (fallback.currency ? [fallback.currency] : undefined),
    ),
    quantityAvailable: pickNum(
      primary.quantityAvailable,
      fallback.quantityAvailable,
    ),
    moq: pickNum(primary.moq, fallback.moq),
    costMin: preferWanAmount(primary.costMin, fallback.costMin),
    costMax: preferWanAmount(primary.costMax, fallback.costMax),
    quoteMin: preferWanAmount(primary.quoteMin, fallback.quoteMin),
    quoteMax: preferWanAmount(primary.quoteMax, fallback.quoteMax),
    offlineCollect:
      primary.offlineCollect != null
        ? primary.offlineCollect
        : (fallback.offlineCollect ?? null),
    templateNote: pickStr(primary.templateNote, fallback.templateNote),
  };
}

/**
 * Map pasted intake text → form fields.
 * Uses historical lexicon as mapping hints; OpenRouter when configured.
 */
export async function fillIntakeFromText(args: {
  kind: IntakeKind;
  rawText: string;
  lexicon: FieldLexicon;
}): Promise<IntakeFillResult> {
  const raw = args.rawText ?? "";
  if (!raw.trim()) {
    return {
      suggestion: {},
      notes: ["无文字可解析"],
      model: null,
      skipped: true,
      skipReason: "empty",
      usedLexiconFallback: false,
    };
  }

  const fallback = mapIntakeWithLexicon(raw, args.lexicon);

  if (!openRouterReady() || process.env.AI_INTAKE_ENABLED === "false") {
    return {
      suggestion: fallback,
      notes: [
        "OpenRouter 未配置：已用历史字段词表做关键词映射，请人工核对后保存",
      ],
      model: null,
      skipped: true,
      skipReason: "no_openrouter",
      usedLexiconFallback: true,
    };
  }

  const model = await getConfiguredTextModel();
  const base =
    process.env.OPENROUTER_BASE_URL?.trim() || "https://openrouter.ai/api/v1";
  const timeoutMs = Number(process.env.AI_REQUEST_TIMEOUT_MS || 60000);

  const system = [
    `Extract ${args.kind} trading intake fields from Chinese/English text.`,
    "Map free text onto historical lexicon values when close (e.g. 内存 3T/4T; legacy T3/T4 → 3T/4T).",
    'packageTag must be "SPOT" (现货) or "FORWARD" (期货) or null.',
    "costMin/costMax/quoteMin/quoteMax are already in 万 (ten-thousands).",
    "Examples: 1400w / 1700W / 1400 万 / 价格：1400 w / 1400-1700（萬） → 1400 and 1700.",
    "Strip w/W/万/萬. Do NOT multiply by 10000 or convert to absolute yuan.",
    "Respond with JSON only:",
    JSON.stringify({
      packageTag: "SPOT",
      brand: "",
      model: "",
      nicLabel: "",
      tradeLocations: [""],
      paymentMethods: [""],
      currency: "CNY",
      quantityAvailable: 0,
      moq: 0,
      costMin: 0,
      costMax: 0,
      quoteMin: 0,
      quoteMax: 0,
      offlineCollect: false,
      templateNote: "",
    }),
    "Omit unknown fields or use null/empty.",
  ].join("\n");

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`${base.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer":
          process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
        "X-Title": "VH systems intake fill",
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: `${lexiconPromptBlock(args.lexicon)}\n\nIntake text:\n${raw}`,
          },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        suggestion: fallback,
        notes: [`AI 解析 HTTP ${res.status}；已回退历史词表映射`],
        model,
        skipped: true,
        skipReason: `http_${res.status}`,
        usedLexiconFallback: true,
      };
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content ?? "{}";
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(content) as Record<string, unknown>;
    } catch {
      return {
        suggestion: fallback,
        notes: ["AI 返回非 JSON；已回退历史词表映射"],
        model,
        skipped: true,
        skipReason: "bad_json",
        usedLexiconFallback: true,
      };
    }

    return {
      suggestion: mergeIntakeSuggestions(
        normalizeSuggestion(parsed, args.lexicon, raw),
        fallback,
      ),
      notes: ["已用 AI + 历史字段词表解析，请核对后保存"],
      model,
      skipped: false,
      usedLexiconFallback: false,
    };
  } catch (e) {
    return {
      suggestion: fallback,
      notes: [
        `AI 解析失败（${e instanceof Error ? e.message : "error"}）；已回退词表映射`,
      ],
      model: null,
      skipped: true,
      skipReason: "error",
      usedLexiconFallback: true,
    };
  }
}
