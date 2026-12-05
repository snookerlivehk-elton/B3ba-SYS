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
 * Map legacy / synonym payment-method strings (form values, AI labels, paste text)
 * onto TradeTermDict codes when possible.
 */
export const LEGACY_PAYMENT_METHOD_MAP: Record<string, string> = {
  // COD
  现金: "COD",
  現金: "COD",
  CASH: "COD",
  Cash: "COD",
  货到付款: "COD",
  貨到付款: "COD",
  // 预付
  PREPAID: "预付",
  Prepaid: "预付",
  prepaid: "预付",
  預付: "预付",
  预付款: "预付",
  預付款: "预付",
  // LC
  "L/C": "LC",
  信用证: "LC",
  信用證: "LC",
  "Letter of Credit": "LC",
  "letter of credit": "LC",
  // SBLC
  "S/BLC": "SBLC",
  备用信用证: "SBLC",
  備用信用證: "SBLC",
  备证: "SBLC",
  備證: "SBLC",
  // TT
  "T/T": "TT",
  电汇: "TT",
  電匯: "TT",
  支付宝: "TT",
  支付寶: "TT",
  微信: "TT",
  WeChat: "TT",
  Alipay: "TT",
  OA: "TT",
  MIXED: "TT",
  // others
  共管账户: "共管",
  共管帳戶: "共管",
  Escrow: "共管",
  本票支付: "本票",
};

/** Synonym tokens scanned in free text (longer first). Code itself is always matched. */
export const PAYMENT_METHOD_TEXT_ALIASES: Record<string, readonly string[]> = {
  LC: ["信用证", "信用證", "L/C", "Letter of Credit"],
  SBLC: ["备用信用证", "備用信用證", "备证", "備證", "S/BLC"],
  TT: ["电汇", "電匯", "T/T"],
  COD: ["货到付款", "貨到付款", "现金", "現金"],
  预付: ["預付", "预付款", "預付款", "prepaid"],
  共管: ["共管账户", "共管帳戶", "escrow"],
  本票: ["本票支付"],
  USDT: ["usdt", "U盾"],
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

function paymentLookupKey(raw: string): string {
  const t = raw.trim();
  if (!t) return "";
  // ASCII-only tokens → uppercase for stable synonym lookup (LC, TT, PREPAID).
  if (/^[\x00-\x7F]+$/.test(t)) return t.toUpperCase();
  return t;
}

export function mapLegacyPaymentMethod(raw: string): string {
  const t = raw.trim();
  if (!t) return t;
  const direct = LEGACY_PAYMENT_METHOD_MAP[t] ?? LEGACY_PAYMENT_METHOD_MAP[paymentLookupKey(t)];
  if (direct) return direct;
  // Already a known default code (case-insensitive ASCII).
  const upper = paymentLookupKey(t);
  const known = DEFAULT_PAYMENT_METHOD_CODES.find(
    (c) => c === t || paymentLookupKey(c) === upper,
  );
  return known ?? t;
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

/** True when `token` appears in text (word-aware for short ASCII codes like LC/TT). */
function textHasPaymentToken(text: string, token: string): boolean {
  const t = token.trim();
  if (!t) return false;
  if (/^[A-Za-z]{1,4}$/.test(t)) {
    return new RegExp(`(^|[^A-Za-z0-9])${t}([^A-Za-z0-9]|$)`, "i").test(text);
  }
  return text.includes(t) || text.toLowerCase().includes(t.toLowerCase());
}

/**
 * Scan free text for TradeTermDict payment codes + common synonyms
 * (预付/預付, LC/信用证, TT/电汇, …). Restricts to `allowedCodes` when provided.
 */
export function extractPaymentMethodsFromText(
  text: string,
  allowedCodes?: readonly string[],
): string[] {
  const allowed =
    allowedCodes && allowedCodes.length > 0
      ? new Set(allowedCodes)
      : new Set<string>(DEFAULT_PAYMENT_METHOD_CODES);
  const hits: string[] = [];
  const seen = new Set<string>();
  const push = (code: string) => {
    const mapped = mapLegacyPaymentMethod(code);
    if (!mapped || seen.has(mapped)) return;
    if (!allowed.has(mapped)) return;
    seen.add(mapped);
    hits.push(mapped);
  };

  // Explicit "支付方式 / 付款方式 = a/b/c" lists
  const listMatch = text.match(
    /(?:支付方式|付款方式|付款|支付)\s*[=:：]?\s*([^\n\r]+)/i,
  );
  if (listMatch) {
    for (const part of listMatch[1].split(/[,，、;/|＋+\s]+/)) {
      const token = part.trim();
      if (token) push(token);
    }
  }

  for (const code of allowed) {
    if (!code) continue;
    if (textHasPaymentToken(text, code)) {
      push(code);
    }
    const aliases = PAYMENT_METHOD_TEXT_ALIASES[code] ?? [];
    for (const alias of [...aliases].sort((a, b) => b.length - a.length)) {
      if (textHasPaymentToken(text, alias)) {
        push(code);
      }
    }
  }

  // Synonym keys not already covered via alias table (e.g. PREPAID → 预付)
  for (const [syn, code] of Object.entries(LEGACY_PAYMENT_METHOD_MAP)) {
    if (!allowed.has(code)) continue;
    if (textHasPaymentToken(text, syn)) {
      push(code);
    }
  }

  return hits;
}
