"use client";

import { useMemo, useState } from "react";
import { diffLines, type DiffChunk } from "@/lib/trading/textDiff";
import {
  explainDiffHeuristic,
  type AnnotatedBodyPart,
  type DiffExplanation,
} from "@/lib/trading/contractDiffExplain";

const LEGEND =
  "红＝直接冲突 · 黄＝原文独有 · 蓝＝签回对照／另有 · 黑＝一致";
const DISCLAIMER = "本标注仅作商务比对，不构成法律意见。";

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
  const [techOpen, setTechOpen] = useState(false);

  const chunks = useMemo(
    () => external ?? diffLines(original, signed),
    [original, signed, external],
  );

  const localExplanation = useMemo(
    () => explainDiffHeuristic(chunks),
    [chunks],
  );

  const explanation = externalExplanation ?? localExplanation;
  const bodyParts = explanation.bodyParts?.length
    ? explanation.bodyParts
    : localExplanation.bodyParts;
  const overview = explanation.overview ?? localExplanation.overview;

  if (chunks.length === 0 && bodyParts.length === 0) {
    return <p className="muted">无内容</p>;
  }

  return (
    <div className="contract-diff-wrap">
      <section className="contract-annotate-legend" aria-label="标注图例">
        <p className="contract-annotate-legend__colors">
          <span className="contract-annotate-swatch contract-annotate-swatch--conflict">
            红
          </span>
          ＝直接冲突 ·{" "}
          <span className="contract-annotate-swatch contract-annotate-swatch--a-only">
            黄
          </span>
          ＝原文独有 ·{" "}
          <span className="contract-annotate-swatch contract-annotate-swatch--b-hint">
            蓝
          </span>
          ＝签回对照／另有 ·{" "}
          <span className="contract-annotate-swatch contract-annotate-swatch--equal">
            黑
          </span>
          ＝一致
        </p>
        <p className="contract-annotate-legend__disclaimer">{DISCLAIMER}</p>
        <span className="sr-only">{LEGEND}</span>
      </section>

      <section className="contract-annotate-overview" aria-label="差异总览">
        <div className="contract-annotate-overview__head">
          <h4 className="contract-annotate-overview__title">差异总览</h4>
          <span className="contract-diff-summary__badge">
            {explanation.source === "ai" ? "AI 标注" : "规则标注"}
          </span>
        </div>
        {explanation.note ? (
          <p className="contract-diff-summary__note">{explanation.note}</p>
        ) : null}
        <ul className="contract-annotate-overview__counts">
          <li>
            <span className="contract-annotate-swatch contract-annotate-swatch--conflict">
              冲突
            </span>{" "}
            {overview.conflict}
          </li>
          <li>
            <span className="contract-annotate-swatch contract-annotate-swatch--a-only">
              原文独有
            </span>{" "}
            {overview.aOnly}
          </li>
          <li>
            <span className="contract-annotate-swatch contract-annotate-swatch--b-hint">
              签回另有
            </span>{" "}
            {overview.bHint}
          </li>
        </ul>
        <p className="contract-annotate-overview__split">
          实质条款 {overview.substantive} · 格式／版式 {overview.format}
        </p>
        {explanation.bullets.length > 0 ? (
          <ul className="contract-diff-summary__list">
            {explanation.bullets.slice(0, 8).map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        ) : null}
      </section>

      <section
        className="contract-annotate-body"
        aria-label="原文标注正文"
      >
        <h4 className="contract-annotate-body__title">标注正文（原文）</h4>
        <div className="contract-annotate-body__content">
          {bodyParts.map((part, i) => (
            <AnnotatedPart key={`${part.kind}-${i}`} part={part} />
          ))}
        </div>
      </section>

      <details
        className="contract-diff-tech"
        open={techOpen}
        onToggle={(e) => setTechOpen((e.target as HTMLDetailsElement).open)}
      >
        <summary className="contract-diff-tech__summary">
          展开行级 +/- 技术差异
          {chunks.some((c) => c.op !== "equal")
            ? `（删 ${chunks.filter((c) => c.op === "del").length} · 增 ${chunks.filter((c) => c.op === "add").length}）`
            : ""}
        </summary>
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
      </details>
    </div>
  );
}

function AnnotatedPart({ part }: { part: AnnotatedBodyPart }) {
  if (part.kind === "equal") {
    return (
      <span className="contract-annotate-eq">{part.text || "\n"}</span>
    );
  }

  if (part.kind === "b_hint") {
    return (
      <span className="contract-annotate-b-hint">
        <span className="contract-annotate-note">{part.note}</span>
        {part.bText ? (
          <span className="contract-annotate-b-hint__snip">{part.bText}</span>
        ) : null}
      </span>
    );
  }

  if (part.kind === "a_only") {
    return (
      <span className="contract-annotate-a-only">
        <span className="contract-annotate-a-only__text">{part.text}</span>
        <span className="contract-annotate-note">{part.note}</span>
      </span>
    );
  }

  // conflict
  return (
    <span className="contract-annotate-conflict">
      <span className="contract-annotate-conflict__text">{part.text}</span>
      <span className="contract-annotate-note">{part.note}</span>
    </span>
  );
}
