import Link from "next/link";
import { ShellPage } from "@/components/ShellPage";
import { requireTradingContext } from "@/lib/auth/require";
import {
  listDealsForSearchFilter,
  runGlobalSearch,
  searchHitTypeLabel,
  type GlobalSearchHit,
} from "@/lib/trading/globalSearch";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; dealId?: string }>;
}) {
  await requireTradingContext();
  const params = await searchParams;
  const qRaw = params.q ?? "";
  const dealId = params.dealId?.trim() || "";

  const [deals, result] = await Promise.all([
    listDealsForSearchFilter(),
    runGlobalSearch({ query: qRaw, dealId: dealId || null }),
  ]);

  const hasQuery = result.query.length > 0;
  const dealValid =
    !dealId || deals.some((d) => d.id === dealId) || result.scope != null;

  return (
    <ShellPage
      title="搜索"
      description="关键词搜货源／客源栏位与备注、联络人、时间轴日志、附件名，以及已确认的 OCR／SPEC／合约文字。可选限定某一洽谈。"
    >
      <form className="search-form" method="get" action="/search">
        <label className="field">
          <span className="field__label">关键词</span>
          <input
            className="field__control"
            type="search"
            name="q"
            defaultValue={qRaw}
            placeholder="例如品牌、电话、备注、附件名…"
            enterKeyHint="search"
            autoComplete="off"
            autoFocus
          />
        </label>

        <label className="field">
          <span className="field__label">洽谈（可选）</span>
          <select
            className="field__control"
            name="dealId"
            defaultValue={dealId}
          >
            <option value="">全部（不限洽谈）</option>
            {deals.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>

        <button type="submit" className="btn-primary">
          搜索
        </button>
      </form>

      {!hasQuery ? (
        <p className="muted search-hint">输入关键词后点搜索。</p>
      ) : !dealValid ? (
        <p className="muted search-hint">找不到所选洽谈，请重选后搜索。</p>
      ) : (
        <>
          <p className="party-toolbar__meta search-meta">
            「{result.query}」共 {result.hits.length} 笔
            {result.scope ? " · 已限洽谈" : ""}
            {result.truncated ? " · 已截断" : ""}
          </p>

          {result.hits.length === 0 ? (
            <p className="muted">没有符合的结果。</p>
          ) : (
            <ul className="party-list">
              {result.hits.map((hit) => (
                <li key={`${hit.type}-${hit.id}`}>
                  <SearchResultRow hit={hit} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </ShellPage>
  );
}

function SearchResultRow({ hit }: { hit: GlobalSearchHit }) {
  return (
    <Link href={hit.href} className="party-card search-result">
      <div className="party-card__row">
        <span className="party-card__name">{hit.title}</span>
        <span className="party-card__role search-result__type">
          {searchHitTypeLabel(hit.type)}
        </span>
      </div>
      {hit.snippet ? (
        <div className="party-card__sub search-result__snippet">
          {hit.snippet}
        </div>
      ) : null}
    </Link>
  );
}
