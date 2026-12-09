/**
 * YAML checker and converter for the subset most config files use (YAML 1.2 core schema):
 * block mappings and sequences, flow [ ] and { }, plain and quoted scalars, | and > block text
 * with - and + chomping, and comments. Anchors, aliases, tags, complex keys, directives and
 * multiple documents are reported as unsupported instead of being guessed.
 * Spec: https://yaml.org/spec/1.2.2/
 */

export type YamlValue = string | number | boolean | null | YamlValue[] | { [key: string]: YamlValue };

export type YamlResult = { ok: true; value: YamlValue } | { ok: false; message: string; line: number };

class YamlSyntaxError extends Error {
  readonly line: number;
  constructor(message: string, line: number) {
    super(message);
    this.line = line;
  }
}

interface Line {
  readonly lineNo: number;
  readonly indent: number;
  readonly text: string;
  readonly tab: boolean;
}

const BLOCK_HEADER = /^[|>](?:[1-9][-+]?|[-+][1-9]?)?$/;
const NUMBER = /^[-+]?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

function stripInlineComment(value: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && value[i - 1] !== '\\') inDouble = !inDouble;
    else if (ch === '#' && !inSingle && !inDouble && (i === 0 || /\s/.test(value[i - 1] ?? ''))) {
      return value.slice(0, i).trimEnd();
    }
  }
  return value.trimEnd();
}

function splitFlowItems(inner: string, lineNo: number): string[] {
  const items: string[] = [];
  let current = '';
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i] ?? '';
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && inner[i - 1] !== '\\') inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '[' || ch === '{') depth += 1;
      else if (ch === ']' || ch === '}') {
        depth -= 1;
        if (depth < 0) throw new YamlSyntaxError('Unexpected closing bracket in an inline list or map.', lineNo);
      } else if (ch === ',' && depth === 0) {
        items.push(current.trim());
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (inSingle || inDouble) throw new YamlSyntaxError('A quoted value is not closed.', lineNo);
  if (depth !== 0) throw new YamlSyntaxError('A bracket or brace is not closed.', lineNo);
  if (current.trim() !== '') items.push(current.trim());
  return items;
}

/** Index of the ":" that separates a key from its value, or -1. */
function findMappingColon(text: string): number {
  let inSingle = false;
  let inDouble = false;
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && text[i - 1] !== '\\') inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '[' || ch === '{') depth += 1;
      else if (ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
      else if (ch === '#' && (i === 0 || /\s/.test(text[i - 1] ?? ''))) return -1;
      else if (ch === ':' && depth === 0) {
        const next = text[i + 1];
        if (next === undefined || next === ' ' || next === '\t') return i;
      }
    }
  }
  return -1;
}

function unquoteKey(rawKey: string, lineNo: number): string {
  const key = rawKey.trim();
  if (key === '') throw new YamlSyntaxError('A key is empty.', lineNo);
  if (key === '<<') throw new YamlSyntaxError('Merge keys (<<) are not supported by this checker.', lineNo);
  if (/^[&*!]/.test(key)) {
    throw new YamlSyntaxError('Anchors (&), aliases (*) and tags (!) are not supported by this checker.', lineNo);
  }
  if (key.startsWith('"')) {
    try {
      const parsed: unknown = JSON.parse(key);
      if (typeof parsed === 'string') return parsed;
    } catch {
      // Falls through to the error below.
    }
    throw new YamlSyntaxError('A double-quoted key is not valid.', lineNo);
  }
  if (key.startsWith("'")) {
    if (key.length < 2 || !key.endsWith("'")) throw new YamlSyntaxError('A single-quoted key is not closed.', lineNo);
    return key.slice(1, -1).replace(/''/g, "'");
  }
  return key;
}

function setKey(obj: Record<string, YamlValue>, key: string, value: YamlValue, lineNo: number): void {
  if (Object.prototype.hasOwnProperty.call(obj, key)) {
    throw new YamlSyntaxError(`The key "${key}" appears twice in the same map.`, lineNo);
  }
  Object.defineProperty(obj, key, { value, enumerable: true, writable: true, configurable: true });
}

function parseScalar(raw: string, lineNo: number): YamlValue {
  const text = stripInlineComment(raw).trim();
  if (text === '' || text === '~' || /^(?:null|Null|NULL)$/.test(text)) return null;
  if (/^(?:true|True|TRUE)$/.test(text)) return true;
  if (/^(?:false|False|FALSE)$/.test(text)) return false;

  if (text.startsWith('"')) {
    if (text.length < 2 || !text.endsWith('"'))
      throw new YamlSyntaxError('A double-quoted value is not closed.', lineNo);
    try {
      const parsed: unknown = JSON.parse(text);
      if (typeof parsed === 'string') return parsed;
    } catch {
      // Falls through to the error below.
    }
    throw new YamlSyntaxError('A double-quoted value has a bad escape sequence or a stray quote.', lineNo);
  }
  if (text.startsWith("'")) {
    if (text.length < 2 || !text.endsWith("'"))
      throw new YamlSyntaxError('A single-quoted value is not closed.', lineNo);
    return text.slice(1, -1).replace(/''/g, "'");
  }
  if (text.startsWith('[')) {
    if (!text.endsWith(']')) throw new YamlSyntaxError('An inline list "[" is not closed.', lineNo);
    const inner = text.slice(1, -1).trim();
    return inner === '' ? [] : splitFlowItems(inner, lineNo).map(item => parseScalar(item, lineNo));
  }
  if (text.startsWith('{')) {
    if (!text.endsWith('}')) throw new YamlSyntaxError('An inline map "{" is not closed.', lineNo);
    const inner = text.slice(1, -1).trim();
    const obj: Record<string, YamlValue> = {};
    if (inner === '') return obj;
    for (const pair of splitFlowItems(inner, lineNo)) {
      const colon = findMappingColon(pair);
      if (colon === -1) throw new YamlSyntaxError(`Expected "key: value" inside { } near "${pair}".`, lineNo);
      setKey(obj, unquoteKey(pair.slice(0, colon), lineNo), parseScalar(pair.slice(colon + 1), lineNo), lineNo);
    }
    return obj;
  }
  if (/^[&*!]/.test(text)) {
    throw new YamlSyntaxError('Anchors (&), aliases (*) and tags (!) are not supported by this checker.', lineNo);
  }
  if (NUMBER.test(text)) {
    const num = Number(text);
    if (Number.isFinite(num)) return num;
  }
  if (/^0x[0-9a-fA-F]+$/.test(text)) return Number.parseInt(text.slice(2), 16);
  return text;
}

function readLines(raw: readonly string[]): Line[] {
  const out: Line[] = [];
  let seenContent = false;
  let ended = false;
  raw.forEach((text, idx) => {
    const lineNo = idx + 1;
    const lead = /^[ \t]*/.exec(text)?.[0] ?? '';
    const body = text.slice(lead.length);
    const trimmed = body.trim();
    if (trimmed === '' || trimmed.startsWith('#')) return;
    if (lead === '' && trimmed.startsWith('%')) {
      throw new YamlSyntaxError('Directives such as %YAML are not supported by this checker.', lineNo);
    }
    if (lead === '' && /^---(?:\s|$)/.test(body)) {
      if (seenContent) {
        throw new YamlSyntaxError(
          'This text has more than one YAML document (---). Check one document at a time.',
          lineNo,
        );
      }
      const after = body.slice(3).trim();
      if (after !== '' && !after.startsWith('#')) {
        throw new YamlSyntaxError('Content on the --- line is not supported. Start it on the next line.', lineNo);
      }
      return;
    }
    if (lead === '' && /^\.\.\.(?:\s|$)/.test(body)) {
      ended = true;
      return;
    }
    if (ended) {
      throw new YamlSyntaxError(
        'Content after the end marker (...) starts a second document, which is not supported.',
        lineNo,
      );
    }
    seenContent = true;
    out.push({ lineNo, indent: lead.length, text: body.trimEnd(), tab: lead.includes('\t') });
  });
  return out;
}

/** Reads | or > block text that starts on the line after headerLineNo (1-based). */
function parseBlockScalar(
  raw: readonly string[],
  headerLineNo: number,
  parentIndent: number,
  header: string,
): { value: string; nextLineNo: number } {
  const folded = header.startsWith('>');
  const chomp = header.includes('-') ? '-' : header.includes('+') ? '+' : '';
  const body: string[] = [];
  let blockIndent: number | null = null;
  let idx = headerLineNo;
  while (idx < raw.length) {
    const text = raw[idx] ?? '';
    if (text.trim() === '') {
      body.push('');
      idx += 1;
      continue;
    }
    const indent = text.length - text.trimStart().length;
    if (indent <= parentIndent) break;
    blockIndent ??= indent;
    if (indent < blockIndent) {
      throw new YamlSyntaxError('This line of block text is indented less than the first line of the block.', idx + 1);
    }
    body.push(text.slice(blockIndent));
    idx += 1;
  }
  let trailing = 0;
  while (body.length > 0 && body[body.length - 1] === '') {
    body.pop();
    trailing += 1;
  }
  let text = '';
  if (!folded) {
    text = body.join('\n');
  } else {
    let prevText = false;
    for (const line of body) {
      if (line === '') {
        text += '\n';
        prevText = false;
      } else {
        text += prevText ? ` ${line}` : line;
        prevText = true;
      }
    }
  }
  const value =
    body.length === 0 ? '' : chomp === '-' ? text : chomp === '+' ? text + '\n'.repeat(trailing + 1) : `${text}\n`;
  return { value, nextLineNo: idx + 1 };
}

function parseDocument(input: string): YamlValue {
  const raw = input.replace(/\r\n?/g, '\n').split('\n');
  const lines = readLines(raw);
  let pos = 0;
  const peek = (): Line | undefined => lines[pos];
  const isSeqItem = (text: string) => text === '-' || text.startsWith('- ');
  const checkLine = (line: Line) => {
    if (line.tab) throw new YamlSyntaxError('Tabs are not allowed for YAML indentation. Use spaces.', line.lineNo);
    if (line.text === '?' || line.text.startsWith('? ')) {
      throw new YamlSyntaxError('Complex keys (?) are not supported by this checker.', line.lineNo);
    }
  };
  const skipTo = (lineNo: number) => {
    while (pos < lines.length && (lines[pos]?.lineNo ?? 0) < lineNo) pos += 1;
  };
  const badIndent = (line: Line) =>
    new YamlSyntaxError('Unexpected indentation. Check the spaces at the start of this line.', line.lineNo);

  function parseNode(indent: number): YamlValue {
    const line = peek();
    if (!line || line.indent < indent) return null;
    checkLine(line);
    if (isSeqItem(line.text)) return parseSequence(line.indent);
    if (findMappingColon(line.text) !== -1) return parseMapping(line.indent);
    pos += 1;
    return parseScalar(line.text, line.lineNo);
  }

  /** Value after "key:" or "- ". ownerIndent is the column of the key or the dash. */
  function parseValue(rest: string, line: Line, ownerIndent: number, allowSameIndentList: boolean): YamlValue {
    if (BLOCK_HEADER.test(rest)) {
      const block = parseBlockScalar(raw, line.lineNo, ownerIndent, rest);
      skipTo(block.nextLineNo);
      return block.value;
    }
    if (rest === '') {
      const next = peek();
      if (next && next.indent > ownerIndent) return parseNode(next.indent);
      if (allowSameIndentList && next && next.indent === ownerIndent && isSeqItem(next.text)) {
        checkLine(next);
        return parseSequence(next.indent);
      }
      return null;
    }
    return parseScalar(rest, line.lineNo);
  }

  function parseEntry(obj: Record<string, YamlValue>, line: Line, text: string, keyIndent: number): void {
    const colon = findMappingColon(text);
    if (colon === -1) throw new YamlSyntaxError('Expected "key: value" here.', line.lineNo);
    const key = unquoteKey(text.slice(0, colon), line.lineNo);
    const rest = stripInlineComment(text.slice(colon + 1)).trim();
    setKey(obj, key, parseValue(rest, line, keyIndent, true), line.lineNo);
  }

  function parseMapping(indent: number): Record<string, YamlValue> {
    const obj: Record<string, YamlValue> = {};
    for (let line = peek(); line && line.indent >= indent; line = peek()) {
      if (line.indent > indent) throw badIndent(line);
      checkLine(line);
      if (isSeqItem(line.text)) {
        throw new YamlSyntaxError('A list item cannot sit at the same level as the keys of a map.', line.lineNo);
      }
      pos += 1;
      parseEntry(obj, line, line.text, indent);
    }
    return obj;
  }

  function parseSequence(indent: number): YamlValue[] {
    const arr: YamlValue[] = [];
    for (let line = peek(); line && line.indent >= indent; line = peek()) {
      if (line.indent > indent) throw badIndent(line);
      if (!isSeqItem(line.text)) break;
      checkLine(line);
      pos += 1;
      const gap = /^-(\s*)/.exec(line.text)?.[1]?.length ?? 0;
      const rest = stripInlineComment(line.text.slice(1 + gap)).trim();
      const itemIndent = indent + 1 + gap;
      if (rest === '-' || rest.startsWith('- ')) {
        throw new YamlSyntaxError(
          'A list inside a list on one line ("- - a") is not supported. Put the inner list on its own lines.',
          line.lineNo,
        );
      }
      if (rest !== '' && !BLOCK_HEADER.test(rest) && findMappingColon(rest) !== -1) {
        const obj: Record<string, YamlValue> = {};
        parseEntry(obj, line, rest, itemIndent);
        for (let next = peek(); next && next.indent === itemIndent && !isSeqItem(next.text); next = peek()) {
          checkLine(next);
          pos += 1;
          parseEntry(obj, next, next.text, itemIndent);
        }
        arr.push(obj);
      } else {
        arr.push(parseValue(rest, line, indent, false));
      }
    }
    return arr;
  }

  const first = peek();
  if (!first) return null;
  const value = parseNode(first.indent);
  const left = peek();
  if (left) {
    throw left.indent > first.indent
      ? badIndent(left)
      : new YamlSyntaxError('Unexpected content. Check the indentation of this line.', left.lineNo);
  }
  return value;
}

export function parseYaml(input: string): YamlResult {
  try {
    return { ok: true, value: parseDocument(input) };
  } catch (err) {
    if (err instanceof YamlSyntaxError) return { ok: false, message: err.message, line: err.line };
    throw err;
  }
}

const YAML_RESERVED = /^(?:true|false|null|~|yes|no|on|off|y|n)$/i;

function formatYamlKey(key: string): string {
  return /^[A-Za-z_][A-Za-z0-9_./-]*$/.test(key) && !YAML_RESERVED.test(key) ? key : JSON.stringify(key);
}

function formatYamlScalar(value: string | number | boolean | null): string {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'null';
  if (
    value === '' ||
    YAML_RESERVED.test(value) ||
    NUMBER.test(value) ||
    /^0x/i.test(value) ||
    /^[\s\-?:,[\]{}#&*!|>'"%@`]/.test(value) ||
    /\s$/.test(value) ||
    /:\s|:$|\s#|[\n\r\t]/.test(value)
  ) {
    return JSON.stringify(value);
  }
  return value;
}

export function stringifyYaml(value: unknown, indentStep = 2): string {
  function dump(val: unknown, level: number): string {
    const pad = ' '.repeat(level * indentStep);
    if (val === null || val === undefined) return 'null';
    if (typeof val === 'boolean' || typeof val === 'number' || typeof val === 'string') return formatYamlScalar(val);
    if (Array.isArray(val)) {
      if (val.length === 0) return '[]';
      return val
        .map(item => {
          if (item !== null && typeof item === 'object') {
            if (Array.isArray(item)) {
              return item.length === 0 ? `${pad}- []` : `${pad}-\n${dump(item, level + 1)}`;
            }
            if (Object.keys(item).length === 0) return `${pad}- {}`;
            const nested = dump(item, level + 1);
            return `${pad}- ${nested.slice((level + 1) * indentStep)}`;
          }
          return `${pad}- ${formatYamlScalar((item ?? null) as string | number | boolean | null)}`;
        })
        .join('\n');
    }
    const entries = Object.entries(val as Record<string, unknown>);
    if (entries.length === 0) return '{}';
    return entries
      .map(([k, v]) => {
        const key = formatYamlKey(k);
        if (v !== null && typeof v === 'object') {
          if (Array.isArray(v) && v.length === 0) return `${pad}${key}: []`;
          if (!Array.isArray(v) && Object.keys(v).length === 0) return `${pad}${key}: {}`;
          return `${pad}${key}:\n${dump(v, level + 1)}`;
        }
        return `${pad}${key}: ${formatYamlScalar((v ?? null) as string | number | boolean | null)}`;
      })
      .join('\n');
  }
  return `${dump(value, 0)}\n`;
}
