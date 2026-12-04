export type DiffOp = "equal" | "add" | "del";

export type DiffChunk = {
  op: DiffOp;
  text: string;
};

/**
 * Line-oriented LCS diff for confirmed ORIGINAL vs SIGNED contract text.
 */
export function diffLines(original: string, signed: string): DiffChunk[] {
  const a = splitLines(original);
  const b = splitLines(signed);
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    Array(m + 1).fill(0),
  );
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const chunks: DiffChunk[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push(chunks, "equal", a[i]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      push(chunks, "del", a[i]);
      i++;
    } else {
      push(chunks, "add", b[j]);
      j++;
    }
  }
  while (i < n) {
    push(chunks, "del", a[i++]);
  }
  while (j < m) {
    push(chunks, "add", b[j++]);
  }
  return chunks;
}

export type DiffSummary = {
  chunks: DiffChunk[];
  addedLines: number;
  deletedLines: number;
  equalLines: number;
  hasChanges: boolean;
};

export function summarizeDiff(original: string, signed: string): DiffSummary {
  const chunks = diffLines(original, signed);
  let addedLines = 0;
  let deletedLines = 0;
  let equalLines = 0;
  for (const c of chunks) {
    const lines = c.text.split("\n").length;
    if (c.op === "add") addedLines += lines;
    else if (c.op === "del") deletedLines += lines;
    else equalLines += lines;
  }
  return {
    chunks,
    addedLines,
    deletedLines,
    equalLines,
    hasChanges: addedLines + deletedLines > 0,
  };
}

function splitLines(text: string): string[] {
  if (!text) return [];
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
}

function push(chunks: DiffChunk[], op: DiffOp, text: string) {
  const last = chunks[chunks.length - 1];
  if (last && last.op === op) {
    last.text += `\n${text}`;
  } else {
    chunks.push({ op, text });
  }
}
