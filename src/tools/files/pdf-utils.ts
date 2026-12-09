// Pure helpers for the in-browser PDF tools. No DOM access here, so Vitest can run them in Node.

export type RangeResult =
  | { readonly ok: true; readonly groups: number[][] }
  | { readonly ok: false; readonly error: string };

/**
 * Parses page ranges such as "1-3, 5, 8-" into groups of 1-based page numbers.
 * Each comma-separated part becomes one group (one output file when splitting).
 * "8-" means page 8 to the last page.
 */
export function parsePageRanges(input: string, pageCount: number): RangeResult {
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    return { ok: false, error: 'The PDF has no pages.' };
  }
  const parts = input
    .split(',')
    .map(part => part.trim())
    .filter(part => part.length > 0);
  if (parts.length === 0) {
    return { ok: false, error: 'Enter at least one page or range, for example 1-3, 5.' };
  }
  const groups: number[][] = [];
  for (const part of parts) {
    const match = /^(\d+)\s*(?:-\s*(\d*))?$/.exec(part);
    if (!match) {
      return { ok: false, error: `"${part}" is not a page or range. Use numbers like 4 or 2-6.` };
    }
    const start = Number(match[1]);
    const hasDash = part.includes('-');
    const end = hasDash ? (match[2] ? Number(match[2]) : pageCount) : start;
    if (start < 1 || end < 1) {
      return { ok: false, error: `"${part}": page numbers start at 1.` };
    }
    if (start > pageCount || end > pageCount) {
      return { ok: false, error: `"${part}": this PDF has only ${pageCount} page${pageCount === 1 ? '' : 's'}.` };
    }
    if (start > end) {
      return { ok: false, error: `"${part}": the first page must not be after the last page.` };
    }
    const group: number[] = [];
    for (let page = start; page <= end; page += 1) group.push(page);
    groups.push(group);
  }
  return { ok: true, groups };
}

/** One group per page: [[1], [2], ...]. */
export function splitEveryPage(pageCount: number): number[][] {
  return Array.from({ length: Math.max(0, pageCount) }, (_, index) => [index + 1]);
}

/** Groups of `size` pages: size 2 on 5 pages gives [[1,2],[3,4],[5]]. */
export function splitEveryN(pageCount: number, size: number): number[][] {
  if (!Number.isInteger(size) || size < 1) throw new RangeError('size must be a positive integer');
  const groups: number[][] = [];
  for (let start = 1; start <= pageCount; start += size) {
    const group: number[] = [];
    for (let page = start; page < start + size && page <= pageCount; page += 1) group.push(page);
    groups.push(group);
  }
  return groups;
}

/** File name without its last extension. "a.b.pdf" gives "a.b". */
export function baseName(fileName: string): string {
  const trimmed = fileName.trim();
  const dot = trimmed.lastIndexOf('.');
  const base = dot > 0 ? trimmed.slice(0, dot) : trimmed;
  return base.length > 0 ? base : 'file';
}

/** Output name for a group of pages: "report-page-3.pdf" or "report-pages-1-4.pdf". */
export function groupFileName(sourceName: string, group: readonly number[]): string {
  const base = baseName(sourceName);
  const first = group[0];
  const last = group[group.length - 1];
  if (first === undefined || last === undefined) return `${base}.pdf`;
  return first === last ? `${base}-page-${first}.pdf` : `${base}-pages-${first}-${last}.pdf`;
}

/** Human-readable size using 1024-based units. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return 'unknown size';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export interface SizeChange {
  readonly savedBytes: number;
  /** Percent smaller, one decimal. Negative when the result is bigger. Null when the original is empty. */
  readonly percent: number | null;
}

export function sizeChange(beforeBytes: number, afterBytes: number): SizeChange {
  const savedBytes = beforeBytes - afterBytes;
  const percent = beforeBytes > 0 ? Math.round((savedBytes / beforeBytes) * 1000) / 10 : null;
  return { savedBytes, percent };
}

/** Returns a new array with the item moved. Out-of-range moves return a copy unchanged. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const copy = [...items];
  if (from < 0 || from >= copy.length || to < 0 || to >= copy.length || from === to) return copy;
  const [item] = copy.splice(from, 1);
  if (item !== undefined) copy.splice(to, 0, item);
  return copy;
}

/** Plain-language message for errors thrown by pdf-lib, pdf.js or the browser. */
export function describeFileError(error: unknown, fileName?: string): string {
  const name = error instanceof Error ? error.name : '';
  const message = error instanceof Error ? error.message : String(error);
  const prefix = fileName ? `${fileName}: ` : '';
  if (/password|encrypt/i.test(name) || /password|encrypt/i.test(message)) {
    return `${prefix}This PDF is password protected. Remove the password in your PDF reader first, then try again.`;
  }
  if (name === 'InvalidPDFException' || /no pdf header|failed to parse|invalid pdf/i.test(message)) {
    return `${prefix}This file does not look like a valid PDF.`;
  }
  return `${prefix}Something went wrong: ${message}`;
}
