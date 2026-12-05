/** Return-context for Party detail opened from supply/customer. */

export type PartyReturnFrom = "supply" | "customer";

export type PartyReturnContext = {
  from: PartyReturnFrom;
  fromId: string;
};

type SearchParamBag =
  | string
  | string[]
  | undefined;

type SearchParamsLike = {
  from?: SearchParamBag;
  fromId?: SearchParamBag;
  page?: SearchParamBag;
};

function firstParam(value: SearchParamBag): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export function parsePartyReturnContext(
  searchParams: SearchParamsLike | URLSearchParams,
): PartyReturnContext | null {
  const fromRaw =
    searchParams instanceof URLSearchParams
      ? searchParams.get("from") ?? undefined
      : firstParam(searchParams.from);
  const fromIdRaw =
    searchParams instanceof URLSearchParams
      ? searchParams.get("fromId") ?? undefined
      : firstParam(searchParams.fromId);

  const fromId = fromIdRaw?.trim();
  if (!fromId) return null;

  if (fromRaw === "supply" || fromRaw === "customer") {
    return { from: fromRaw, fromId };
  }
  return null;
}

export function partyReturnQuery(
  ctx: PartyReturnContext | null | undefined,
): URLSearchParams {
  const q = new URLSearchParams();
  if (ctx) {
    q.set("from", ctx.from);
    q.set("fromId", ctx.fromId);
  }
  return q;
}

function withQuery(path: string, query: URLSearchParams): string {
  const qs = query.toString();
  return qs ? `${path}?${qs}` : path;
}

/** Party detail URL, optionally carrying return context. */
export function partyDetailHref(
  partyId: string,
  ctx?: PartyReturnContext | null,
): string {
  return withQuery(`/parties/${partyId}`, partyReturnQuery(ctx));
}

/** Party timeline URL; preserves return context and optional page. */
export function partyTimelineHref(
  partyId: string,
  opts?: {
    page?: number;
    returnCtx?: PartyReturnContext | null;
  },
): string {
  const q = partyReturnQuery(opts?.returnCtx);
  if (opts?.page != null && opts.page > 1) {
    q.set("page", String(opts.page));
  }
  return withQuery(`/parties/${partyId}/timeline`, q);
}

export function partyBackLink(
  ctx?: PartyReturnContext | null,
): { href: string; label: string } {
  if (ctx?.from === "supply") {
    return { href: `/supplies/${ctx.fromId}`, label: "← 返回货源" };
  }
  if (ctx?.from === "customer") {
    return { href: `/customers/${ctx.fromId}`, label: "← 返回客源" };
  }
  return { href: "/parties", label: "← 返回列表" };
}
