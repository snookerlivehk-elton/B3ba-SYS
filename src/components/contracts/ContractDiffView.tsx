"use client";

import { useMemo } from "react";
import { diffLines, type DiffChunk } from "@/lib/trading/textDiff";
import {
  explainDiffHeuristic,
  type DiffExplanation,
} from "@/lib/trading/contractDiffExplain";

export function ContractDiffView({
  original,
  signed,
  chunks: external,
  explanation: externalExplanation,
}: {
  original: string;
  signed: string;
  chunks?: DiffChunk[];
  explanation?: DiffExplanation | null;
}) {
  const chunks = useMemo(
    () => external ?? diffLines(original, signed),
    [original, signed, external],
  );

  const localExplanation = useMemo(
    () => explainDiffHeuristic(chunks),
    [chunks],
  );

  const explanation = externalExplanation ?? localExplanation;

  if (chunks.length === 0) {
    return <p className="muted">无内容</p>;
  }

  return (
    <div className="contract-diff-wrap">
      {explanation.bullets.length > 0 ? (
        <section
          className="contract-diff-summary"
          aria-label="差异说明"
        >
          <div className="contract-diff-summary__head">
            <h4 className="contract-diff-summary__title">差异说明</h4>
            <span className="contract-diff-summary__badge">
              {explanation.source === "ai" ? "AI 摘要" : "规则摘要"}
            </span>
          </div>
          {explanation.note ? (
            <p className="contract-diff-summary__note">{explanation.note}</p>
          ) : null}
          <ul className="contract-diff-summary__list">
            {explanation.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="contract-diff" aria-label="合约文字差异">
        {chunks.map((c, i) => (
          <pre
            key={`${c.op}-${i}`}
            className={
              c.op === "add"
                ? "contract-diff__line contract-diff__line--add"
                : c.op === "del"
                  ? "contract-diff__line contract-diff__line--del"
                  : "contract-diff__line"
            }
          >
            <span className="contract-diff__mark">
              {c.op === "add" ? "+" : c.op === "del" ? "−" : " "}
            </span>
            {c.text}
          </pre>
        ))}
      </div>
    </div>
  );
}
