"use client";

import { useMemo } from "react";
import { diffLines, type DiffChunk } from "@/lib/trading/textDiff";

export function ContractDiffView({
  original,
  signed,
  chunks: external,
}: {
  original: string;
  signed: string;
  chunks?: DiffChunk[];
}) {
  const chunks = useMemo(
    () => external ?? diffLines(original, signed),
    [original, signed, external],
  );

  if (chunks.length === 0) {
    return <p className="muted">无内容</p>;
  }

  return (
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
  );
}
