export type CurrencyFormValues = {
  code: string;
  labelZh: string;
  labelEn: string | null;
};

const CODE_RE = /^[A-Z0-9]{3,8}$/;

export function normalizeCurrencyCode(raw: unknown): string {
  return String(raw ?? "")
    .trim()
    .toUpperCase();
}

export function normalizeCurrencyLabel(raw: unknown): string {
  return String(raw ?? "").trim();
}

export function validateCurrencyCode(code: string): string | null {
  if (!code) return "请填写币种代码";
  if (!CODE_RE.test(code)) {
    return "币种代码须为 3–8 位大写字母或数字（例：CNY、USDT）";
  }
  return null;
}

export function currencyValuesFromForm(
  formData: FormData,
): { ok: true; values: CurrencyFormValues } | { ok: false; error: string } {
  const code = normalizeCurrencyCode(formData.get("code"));
  const codeError = validateCurrencyCode(code);
  if (codeError) return { ok: false, error: codeError };

  const labelZh = normalizeCurrencyLabel(formData.get("labelZh"));
  if (!labelZh) return { ok: false, error: "请填写中文名称" };

  const labelEnRaw = normalizeCurrencyLabel(formData.get("labelEn"));

  return {
    ok: true,
    values: {
      code,
      labelZh,
      labelEn: labelEnRaw || null,
    },
  };
}

/** Default system currency — always treated as present for UX copy. */
export const DEFAULT_CURRENCY_CODE = "CNY";
