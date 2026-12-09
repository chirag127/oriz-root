export type DiffKind = 'equal' | 'add' | 'del';

export interface DiffLine {
  readonly kind: DiffKind;
  readonly text: string;
  readonly leftLine: number | null;
  readonly rightLine: number | null;
}

export interface DiffResult {
  readonly lines: readonly DiffLine[];
  readonly added: number;
  readonly removed: number;
  readonly unchanged: number;
}

export function diffLines(leftText: string, rightText: string, ignoreWhitespace = false): DiffResult {
  const left = leftText === '' ? [] : leftText.replace(/\r\n/g, '\n').split('\n');
  const right = rightText === '' ? [] : rightText.replace(/\r\n/g, '\n').split('\n');

  const norm = (line: string) => (ignoreWhitespace ? line.trim().replace(/\s+/g, ' ') : line);
  const m = left.length;
  const n = right.length;

  // Guard against huge O(m*n) memory on very large inputs by trimming common prefix/suffix first.
  let start = 0;
  while (start < m && start < n && norm(left[start] ?? '') === norm(right[start] ?? '')) {
    start += 1;
  }
  let endL = m - 1;
  let endR = n - 1;
  while (endL >= start && endR >= start && norm(left[endL] ?? '') === norm(right[endR] ?? '')) {
    endL -= 1;
    endR -= 1;
  }

  const lines: DiffLine[] = [];
  for (let i = 0; i < start; i += 1) {
    lines.push({ kind: 'equal', text: left[i] ?? '', leftLine: i + 1, rightLine: i + 1 });
  }

  const midL = left.slice(start, endL + 1);
  const midR = right.slice(start, endR + 1);
  const aLen = midL.length;
  const bLen = midR.length;

  if (aLen * bLen <= 400_000) {
    const dp: Int32Array[] = Array.from({ length: aLen + 1 }, () => new Int32Array(bLen + 1));
    for (let i = aLen - 1; i >= 0; i -= 1) {
      const row = dp[i]!;
      const nextRow = dp[i + 1]!;
      const aVal = norm(midL[i] ?? '');
      for (let j = bLen - 1; j >= 0; j -= 1) {
        if (aVal === norm(midR[j] ?? '')) {
          row[j] = (nextRow[j + 1] ?? 0) + 1;
        } else {
          row[j] = Math.max(nextRow[j] ?? 0, row[j + 1] ?? 0);
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < aLen && j < bLen) {
      if (norm(midL[i] ?? '') === norm(midR[j] ?? '')) {
        lines.push({
          kind: 'equal',
          text: midR[j] ?? '',
          leftLine: start + i + 1,
          rightLine: start + j + 1,
        });
        i += 1;
        j += 1;
      } else if ((dp[i + 1]?.[j] ?? 0) >= (dp[i]?.[j + 1] ?? 0)) {
        lines.push({ kind: 'del', text: midL[i] ?? '', leftLine: start + i + 1, rightLine: null });
        i += 1;
      } else {
        lines.push({ kind: 'add', text: midR[j] ?? '', leftLine: null, rightLine: start + j + 1 });
        j += 1;
      }
    }
    while (i < aLen) {
      lines.push({ kind: 'del', text: midL[i] ?? '', leftLine: start + i + 1, rightLine: null });
      i += 1;
    }
    while (j < bLen) {
      lines.push({ kind: 'add', text: midR[j] ?? '', leftLine: null, rightLine: start + j + 1 });
      j += 1;
    }
  } else {
    for (let i = 0; i < aLen; i += 1) {
      lines.push({ kind: 'del', text: midL[i] ?? '', leftLine: start + i + 1, rightLine: null });
    }
    for (let j = 0; j < bLen; j += 1) {
      lines.push({ kind: 'add', text: midR[j] ?? '', leftLine: null, rightLine: start + j + 1 });
    }
  }

  for (let i = endL + 1, j = endR + 1; i < m && j < n; i += 1, j += 1) {
    lines.push({ kind: 'equal', text: left[i] ?? '', leftLine: i + 1, rightLine: j + 1 });
  }

  let added = 0;
  let removed = 0;
  let unchanged = 0;
  for (const line of lines) {
    if (line.kind === 'add') added += 1;
    else if (line.kind === 'del') removed += 1;
    else unchanged += 1;
  }

  return { lines, added, removed, unchanged };
}
