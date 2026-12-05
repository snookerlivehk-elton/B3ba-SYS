/** Fixed trade-location options (multi-select). Cities / custom "other" removed. */
export const TRADE_LOCATION_OPTIONS = ["国内", "香港", "海外"] as const;

export type TradeLocationOption = (typeof TRADE_LOCATION_OPTIONS)[number];

const LOCATION_SET = new Set<string>(TRADE_LOCATION_OPTIONS);

/** Mainland city / region labels that map to 国内. */
const DOMESTIC_ALIASES = new Set([
  "国内",
  "國內",
  "中国",
  "中國",
  "内地",
  "內地",
  "大陆",
  "大陸",
  "深圳",
  "上海",
  "广州",
  "廣州",
  "北京",
  "东莞",
  "東莞",
  "杭州",
  "苏州",
  "蘇州",
  "南京",
  "成都",
  "武汉",
  "武漢",
  "厦门",
  "廈門",
  "福州",
  "天津",
  "重庆",
  "重慶",
  "青岛",
  "青島",
  "西安",
  "合肥",
  "长沙",
  "長沙",
  "郑州",
  "鄭州",
  "珠海",
  "中山",
  "佛山",
  "惠州",
]);

const HK_ALIASES = new Set([
  "香港",
  "HK",
  "HKG",
  "Hong Kong",
  "HONG KONG",
]);

const OVERSEAS_ALIASES = new Set([
  "海外",
  "国外",
  "國外",
  "新加坡",
  "Singapore",
  "SINGAPORE",
  "马来西亚",
  "馬來西亞",
  "台湾",
  "台灣",
  "日本",
  "韩国",
  "韓國",
  "美国",
  "美國",
  "欧洲",
  "歐洲",
]);

/** Map a free-text / legacy location label onto the fixed 3 options when possible. */
export function normalizeTradeLocation(raw: string): TradeLocationOption | null {
  const t = raw.trim();
  if (!t) return null;
  if (LOCATION_SET.has(t)) return t as TradeLocationOption;
  if (HK_ALIASES.has(t) || HK_ALIASES.has(t.toUpperCase())) return "香港";
  if (OVERSEAS_ALIASES.has(t) || OVERSEAS_ALIASES.has(t.toUpperCase())) {
    return "海外";
  }
  if (DOMESTIC_ALIASES.has(t)) return "国内";
  return null;
}

export function normalizeTradeLocations(values: string[]): TradeLocationOption[] {
  const out: TradeLocationOption[] = [];
  const seen = new Set<string>();
  for (const v of values) {
    const mapped = normalizeTradeLocation(v);
    if (!mapped || seen.has(mapped)) continue;
    seen.add(mapped);
    out.push(mapped);
  }
  return out;
}

export function isTradeLocationOption(value: string): value is TradeLocationOption {
  return LOCATION_SET.has(value);
}

/** Scan free text for fixed location options + common city aliases. */
export function extractTradeLocationsFromText(text: string): TradeLocationOption[] {
  const hits: TradeLocationOption[] = [];
  const seen = new Set<string>();

  const push = (loc: TradeLocationOption | null) => {
    if (!loc || seen.has(loc)) return;
    seen.add(loc);
    hits.push(loc);
  };

  for (const opt of TRADE_LOCATION_OPTIONS) {
    if (text.includes(opt)) push(opt);
  }

  // Alias scan (longer tokens first to reduce noise)
  const aliases = [
    ...HK_ALIASES,
    ...OVERSEAS_ALIASES,
    ...DOMESTIC_ALIASES,
  ].filter((a) => a.length >= 2);
  aliases.sort((a, b) => b.length - a.length);

  const lower = text.toLowerCase();
  for (const alias of aliases) {
    if (text.includes(alias) || lower.includes(alias.toLowerCase())) {
      push(normalizeTradeLocation(alias));
    }
  }

  return hits;
}
