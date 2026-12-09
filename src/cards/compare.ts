import type { CompareValue } from './types.ts';

export interface RowDiff {
  /** True when at least two cards are shown and their values are not all the same (unknown counts as a value). */
  differs: boolean;
  /** Column indexes holding the best numeric value; empty when there is no clear best. */
  best: number[];
}

export const MAX_COMPARE = 4;
export const MIN_COMPARE = 2;

export function diffRow(values: readonly (CompareValue | undefined)[], better: 'higher' | 'lower' | null): RowDiff {
  const keys = values.map(v => JSON.stringify(v ?? null));
  const differs = values.length >= 2 && new Set(keys).size > 1;
  const best: number[] = [];
  if (differs && better) {
    const nums = values.map(v => (typeof v === 'number' ? v : null));
    const known = nums.filter((n): n is number => n !== null);
    if (known.length >= 2 && new Set(known).size > 1) {
      const target = better === 'higher' ? Math.max(...known) : Math.min(...known);
      nums.forEach((n, i) => {
        if (n === target) best.push(i);
      });
    }
  }
  return { differs, best };
}

export function parseSelection(search: string): string[] {
  const raw = new URLSearchParams(search).get('cards') ?? '';
  const ids = raw
    .split(',')
    .map(s => s.trim())
    .filter(s => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s));
  return [...new Set(ids)].slice(0, MAX_COMPARE);
}
