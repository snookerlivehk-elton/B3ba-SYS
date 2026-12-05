/** Default payment-method codes shown on forms (TradeTermDict). */
export const DEFAULT_TRADE_TERM_SEED = [
  { code: "LC", labelZh: "信用证", labelEn: "Letter of Credit", sortOrder: 0 },
  {
    code: "SBLC",
    labelZh: "备用信用证",
    labelEn: "Standby Letter of Credit",
    sortOrder: 1,
  },
  { code: "TT", labelZh: "电汇", labelEn: "Telegraphic Transfer", sortOrder: 2 },
  { code: "COD", labelZh: "货到付款", labelEn: "Cash on Delivery", sortOrder: 3 },
  { code: "预付", labelZh: "预付", labelEn: "Prepaid", sortOrder: 4 },
  { code: "共管", labelZh: "共管", labelEn: "Escrow / Joint Control", sortOrder: 5 },
  { code: "本票", labelZh: "本票", labelEn: "Promissory Note", sortOrder: 6 },
  { code: "USDT", labelZh: "USDT", labelEn: "Tether USD", sortOrder: 7 },
] as const;

export const DEFAULT_PAYMENT_METHOD_CODES = DEFAULT_TRADE_TERM_SEED.map(
  (t) => t.code,
);

/** Legacy TradeTermDict codes to deactivate on migrate/seed. */
export const LEGACY_TRADE_TERM_CODES = [
  "CASH",
  "PREPAID",
  "OA",
  "MIXED",
] as const;

/**
 * Map legacy payment-method strings (form values / package paymentMethod)
 * onto the locked default codes when possible.
 */
export const LEGACY_PAYMENT_METHOD_MAP: Record<string, string> = {
  现金: "COD",
  現金: "COD",
  CASH: "COD",
  Cash: "COD",
  PREPAID: "预付",
  Prepaid: "预付",
  prepaid: "预付",
  支付宝: "TT",
  支付寶: "TT",
  微信: "TT",
  WeChat: "TT",
  Alipay: "TT",
  OA: "TT",
  MIXED: "TT",
};

export type TradeTermFormValues = {
  code: string;
  labelZh: string;
  labelEn: string | null;
};

const CODE_RE = /^[\p{L}\p{N}_-]{1,24}$/u;

export function normalizeTradeTermCode(raw: unknown): string {
  const t = String(raw ?? "").trim();
  if (!t) return "";
  // Uppercase ASCII letters only; keep CJK / digits / symbols as-is.
  return t.replace(/[A-Za-z]+/g, (chunk) => chunk.toUpperCase());
}

export function normalizeTradeTermLabel(raw: unknown): string {
  return String(raw ?? "").trim();
}

export function validateTradeTermCode(code: string): string | null {
  if (!code) return "请填写条款代码";
  if (!CODE_RE.test(code)) {
    return "条款代码须为 1–24 位字母／数字／中文（可含 _ -）";
  }
  return null;
}

export function tradeTermValuesFromForm(
  formData: FormData,
): { ok: true; values: TradeTermFormValues } | { ok: false; error: string } {
  const code = normalizeTradeTermCode(formData.get("code"));
  const codeError = validateTradeTermCode(code);
  if (codeError) return { ok: false, error: codeError };

  const labelZh = normalizeTradeTermLabel(formData.get("labelZh"));
  if (!labelZh) return { ok: false, error: "请填写中文名称" };

  const labelEnRaw = normalizeTradeTermLabel(formData.get("labelEn"));

  return {
    ok: true,
    values: {
      code,
      labelZh,
      labelEn: labelEnRaw || null,
    },
  };
}

export function mapLegacyPaymentMethod(raw: string): string {
  const t = raw.trim();
  if (!t) return t;
  return LEGACY_PAYMENT_METHOD_MAP[t] ?? t;
}

export function mapLegacyPaymentMethods(values: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const v of values) {
    const mapped = mapLegacyPaymentMethod(v);
    if (!mapped || seen.has(mapped)) continue;
    seen.add(mapped);
    out.push(mapped);
  }
  return out;
}
