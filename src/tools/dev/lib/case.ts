export type CaseKind =
  | 'camel'
  | 'pascal'
  | 'snake'
  | 'constant'
  | 'kebab'
  | 'train'
  | 'dot'
  | 'title'
  | 'sentence'
  | 'upper'
  | 'lower';

export const CASE_KINDS: readonly { kind: CaseKind; label: string }[] = [
  { kind: 'camel', label: 'camelCase' },
  { kind: 'pascal', label: 'PascalCase' },
  { kind: 'snake', label: 'snake_case' },
  { kind: 'constant', label: 'CONSTANT_CASE' },
  { kind: 'kebab', label: 'kebab-case' },
  { kind: 'train', label: 'Train-Case' },
  { kind: 'dot', label: 'dot.case' },
  { kind: 'title', label: 'Title Case' },
  { kind: 'sentence', label: 'Sentence case' },
  { kind: 'upper', label: 'UPPER CASE' },
  { kind: 'lower', label: 'lower case' },
];

export function splitWords(text: string): string[] {
  return text
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2')
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);
}

const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

function fromWords(words: string[], kind: CaseKind): string {
  const lower = words.map(w => w.toLowerCase());
  switch (kind) {
    case 'camel':
      return lower.map((w, i) => (i === 0 ? w : cap(w))).join('');
    case 'pascal':
      return lower.map(cap).join('');
    case 'snake':
      return lower.join('_');
    case 'constant':
      return lower.join('_').toUpperCase();
    case 'kebab':
      return lower.join('-');
    case 'train':
      return lower.map(cap).join('-');
    case 'dot':
      return lower.join('.');
    default:
      return lower.join(' ');
  }
}

export function convertCase(text: string, kind: CaseKind): string {
  switch (kind) {
    case 'upper':
      return text.toUpperCase();
    case 'lower':
      return text.toLowerCase();
    case 'title':
      return text
        .toLowerCase()
        .replace(/(^|[^\p{L}\p{M}\p{N}'’])(\p{L})/gu, (_m, p: string, c: string) => p + c.toUpperCase());
    case 'sentence':
      return text
        .toLowerCase()
        .replace(/(^\s*|[.!?]\s+|\n\s*)(\p{L})/gu, (_m, p: string, c: string) => p + c.toUpperCase());
    default:
      return text
        .split('\n')
        .map(line => fromWords(splitWords(line), kind))
        .join('\n');
  }
}
