import { parseYaml, stringifyYaml } from './yaml';

export interface JsonValidationOk {
  ok: true;
  value: unknown;
  formatted: string;
  minified: string;
}

export interface JsonValidationError {
  ok: false;
  message: string;
  line: number | null;
  column: number | null;
}

export type JsonValidationResult = JsonValidationOk | JsonValidationError;

function locateOffset(source: string, offset: number): { line: number; column: number } {
  let line = 1;
  let column = 1;
  const clamped = Math.max(0, Math.min(offset, source.length));
  for (let i = 0; i < clamped; i += 1) {
    if (source[i] === '\n') {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
  }
  return { line, column };
}

export function validateAndFormatJson(input: string, indent: number | '\t' = 2): JsonValidationResult {
  if (input.trim() === '') {
    return { ok: false, message: 'Input is empty.', line: 1, column: 1 };
  }
  try {
    const value: unknown = JSON.parse(input);
    return {
      ok: true,
      value,
      formatted: JSON.stringify(value, null, indent),
      minified: JSON.stringify(value),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON.';
    const lineColMatch = /line\s+(\d+)\s+column\s+(\d+)/i.exec(message);
    if (lineColMatch) {
      return {
        ok: false,
        message,
        line: Number(lineColMatch[1]),
        column: Number(lineColMatch[2]),
      };
    }
    const posMatch = /position\s+(\d+)/i.exec(message);
    if (posMatch) {
      const loc = locateOffset(input, Number(posMatch[1]));
      return { ok: false, message, line: loc.line, column: loc.column };
    }
    return { ok: false, message, line: null, column: null };
  }
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function flattenObject(
  input: Record<string, unknown>,
  prefix = '',
  out: Record<string, string> = {},
): Record<string, string> {
  for (const [key, val] of Object.entries(input)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (val === null || val === undefined) {
      out[fullKey] = '';
    } else if (Array.isArray(val)) {
      out[fullKey] = JSON.stringify(val);
    } else if (typeof val === 'object') {
      flattenObject(val as Record<string, unknown>, fullKey, out);
    } else {
      out[fullKey] = String(val);
    }
  }
  return out;
}

export function jsonToCsv(jsonInput: string): { ok: true; output: string } | { ok: false; message: string } {
  const parsed = validateAndFormatJson(jsonInput);
  if (!parsed.ok) {
    return { ok: false, message: parsed.message };
  }

  const raw = parsed.value;
  const rows: Record<string, unknown>[] = Array.isArray(raw)
    ? raw.map(item =>
        item !== null && typeof item === 'object' && !Array.isArray(item)
          ? (item as Record<string, unknown>)
          : { value: item },
      )
    : raw !== null && typeof raw === 'object'
      ? [raw as Record<string, unknown>]
      : [{ value: raw }];

  if (rows.length === 0) {
    return { ok: true, output: '' };
  }

  const flatRows = rows.map(row => flattenObject(row));
  const headers: string[] = [];
  const headerSet = new Set<string>();
  for (const row of flatRows) {
    for (const key of Object.keys(row)) {
      if (!headerSet.has(key)) {
        headerSet.add(key);
        headers.push(key);
      }
    }
  }

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...flatRows.map(row => headers.map(h => escapeCsvCell(row[h] ?? '')).join(',')),
  ];
  return { ok: true, output: lines.join('\n') };
}

export function csvToJson(csvInput: string): { ok: true; output: string } | { ok: false; message: string } {
  const trimmed = csvInput.trim();
  if (!trimmed) {
    return { ok: false, message: 'CSV input is empty.' };
  }

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i] ?? '';
    const next = trimmed[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentCell);
      currentCell = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  if (inQuotes) {
    return { ok: false, message: 'Unterminated quoted cell in CSV.' };
  }
  currentRow.push(currentCell);
  rows.push(currentRow);

  const headers = rows[0] ?? [];
  if (headers.length === 0) {
    return { ok: false, message: 'CSV must include a header row.' };
  }

  const objects = rows.slice(1).map(row => {
    const record: Record<string, string> = {};
    headers.forEach((header, idx) => {
      record[header.trim() || `column_${idx + 1}`] = row[idx] ?? '';
    });
    return record;
  });

  return { ok: true, output: JSON.stringify(objects, null, 2) };
}

export function jsonToYaml(jsonInput: string): { ok: true; output: string } | { ok: false; message: string } {
  const parsed = validateAndFormatJson(jsonInput);
  if (!parsed.ok) {
    return { ok: false, message: parsed.message };
  }
  return { ok: true, output: stringifyYaml(parsed.value) };
}

export function yamlToJson(yamlInput: string): { ok: true; output: string } | { ok: false; message: string } {
  const parsed = parseYaml(yamlInput);
  if (!parsed.ok) {
    return { ok: false, message: `Line ${parsed.line}: ${parsed.message}` };
  }
  return { ok: true, output: JSON.stringify(parsed.value, null, 2) };
}
