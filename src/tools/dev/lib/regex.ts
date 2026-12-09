export interface RegexMatchItem {
  readonly index: number;
  readonly match: string;
  readonly groups: readonly (string | undefined)[];
  readonly namedGroups: Readonly<Record<string, string | undefined>>;
}

export interface RegexTestOk {
  ok: true;
  matches: readonly RegexMatchItem[];
  replaced: string | null;
}

export interface RegexTestError {
  ok: false;
  message: string;
}

export type RegexTestResult = RegexTestOk | RegexTestError;

const ALLOWED_FLAGS = new Set(['d', 'g', 'i', 'm', 's', 'u', 'v', 'y']);
const MAX_MATCHES = 500;

export function runRegexTest(pattern: string, flags: string, sample: string, replacement?: string): RegexTestResult {
  for (const ch of flags) {
    if (!ALLOWED_FLAGS.has(ch)) {
      return { ok: false, message: `Unsupported regex flag "${ch}".` };
    }
  }

  let regex: RegExp;
  try {
    regex = new RegExp(pattern, flags);
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Invalid regular expression.' };
  }

  const matches: RegexMatchItem[] = [];
  if (flags.includes('g') || flags.includes('y')) {
    let m: RegExpExecArray | null;
    while ((m = regex.exec(sample)) !== null && matches.length < MAX_MATCHES) {
      matches.push({
        index: m.index,
        match: m[0],
        groups: m.slice(1),
        namedGroups: m.groups ? { ...m.groups } : {},
      });
      if (m[0].length === 0) {
        regex.lastIndex += 1;
        if (regex.lastIndex > sample.length) break;
      }
    }
  } else {
    const m = regex.exec(sample);
    if (m) {
      matches.push({
        index: m.index,
        match: m[0],
        groups: m.slice(1),
        namedGroups: m.groups ? { ...m.groups } : {},
      });
    }
  }

  let replaced: string | null = null;
  if (replacement !== undefined) {
    const replaceRegex = new RegExp(pattern, flags);
    replaced = sample.replace(replaceRegex, replacement);
  }

  return { ok: true, matches, replaced };
}
