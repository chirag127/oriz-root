/**
 * Standard 5-field Unix cron: minute hour day-of-month month day-of-week.
 * Field syntax and the day-of-month / day-of-week OR rule follow crontab(5) from cronie / Vixie cron,
 * https://man7.org/linux/man-pages/man5/crontab.5.html
 */

interface FieldSpec {
  readonly name: string;
  readonly min: number;
  readonly max: number;
  readonly names?: readonly string[];
  readonly nameBase?: number;
}

export const MONTH_LABELS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;
export const DAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

const SPECS: readonly FieldSpec[] = [
  { name: 'minute', min: 0, max: 59 },
  { name: 'hour', min: 0, max: 23 },
  { name: 'day of month', min: 1, max: 31 },
  { name: 'month', min: 1, max: 12, names: MONTH_LABELS.map(m => m.slice(0, 3).toUpperCase()), nameBase: 1 },
  { name: 'day of week', min: 0, max: 7, names: DAY_LABELS.map(d => d.slice(0, 3).toUpperCase()), nameBase: 0 },
];

const MACROS: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
};

export interface CronField {
  readonly name: string;
  readonly source: string;
  readonly values: readonly number[];
  /** True when the field starts with "*"; used by the day-of-month / day-of-week rule. */
  readonly unrestricted: boolean;
}

export interface CronSchedule {
  readonly expression: string;
  readonly minute: CronField;
  readonly hour: CronField;
  readonly dayOfMonth: CronField;
  readonly month: CronField;
  readonly dayOfWeek: CronField;
}

export type CronParseResult = { ok: true; schedule: CronSchedule } | { ok: false; message: string };

class CronError extends Error {}

function parseValue(token: string, spec: FieldSpec): number {
  let value: number;
  if (/^\d+$/.test(token)) {
    value = Number(token);
  } else {
    const idx = spec.names?.indexOf(token.toUpperCase()) ?? -1;
    if (idx === -1) throw new CronError(`"${token}" is not a valid ${spec.name}.`);
    value = idx + (spec.nameBase ?? 0);
  }
  if (value < spec.min || value > spec.max) {
    throw new CronError(`${spec.name} must be between ${spec.min} and ${spec.max}; got ${value}.`);
  }
  return value;
}

function parseField(source: string, spec: FieldSpec): CronField {
  const values = new Set<number>();
  const isDow = spec.name === 'day of week';
  for (const part of source.split(',')) {
    if (part === '') throw new CronError(`Empty item in the ${spec.name} field.`);
    const pieces = part.split('/');
    if (pieces.length > 2) throw new CronError(`Too many "/" in the ${spec.name} field.`);
    const [rangePart = '', stepPart] = pieces;
    let step = 1;
    if (stepPart !== undefined) {
      if (!/^\d+$/.test(stepPart) || Number(stepPart) === 0) {
        throw new CronError(`The step after "/" in the ${spec.name} field must be a whole number above 0.`);
      }
      step = Number(stepPart);
    }
    let start: number;
    let end: number;
    if (rangePart === '*') {
      start = spec.min;
      end = isDow ? 6 : spec.max;
    } else if (rangePart.includes('-')) {
      const [a = '', b = '', extra] = rangePart.split('-');
      if (extra !== undefined) throw new CronError(`Bad range "${rangePart}" in the ${spec.name} field.`);
      start = parseValue(a, spec);
      end = parseValue(b, spec);
      if (start > end) throw new CronError(`Range "${rangePart}" in the ${spec.name} field goes backwards.`);
    } else {
      start = parseValue(rangePart, spec);
      end = stepPart !== undefined ? (isDow ? 6 : spec.max) : start;
    }
    for (let v = start; v <= end; v += step) values.add(isDow && v === 7 ? 0 : v);
  }
  return {
    name: spec.name,
    source,
    values: [...values].sort((a, b) => a - b),
    unrestricted: source.startsWith('*'),
  };
}

export function parseCron(expression: string): CronParseResult {
  const trimmed = expression.trim();
  if (trimmed === '') return { ok: false, message: 'Enter a cron expression, for example */15 * * * *.' };
  const lower = trimmed.toLowerCase();
  if (lower === '@reboot')
    return { ok: false, message: '@reboot runs once when the machine starts, so it has no schedule to show.' };
  const expanded = MACROS[lower] ?? trimmed;
  if (expanded.startsWith('@')) return { ok: false, message: `Unknown shortcut "${trimmed}".` };
  const fields = expanded.split(/\s+/);
  if (fields.length !== 5) {
    const hint =
      fields.length === 6 ? ' Six fields usually means seconds or a year, which standard cron does not have.' : '';
    return {
      ok: false,
      message: `Expected 5 fields (minute, hour, day of month, month, day of week); found ${fields.length}.${hint}`,
    };
  }
  try {
    const [minute, hour, dayOfMonth, month, dayOfWeek] = fields.map((f, idx) => parseField(f, SPECS[idx] as FieldSpec));
    return {
      ok: true,
      schedule: {
        expression: trimmed,
        minute: minute as CronField,
        hour: hour as CronField,
        dayOfMonth: dayOfMonth as CronField,
        month: month as CronField,
        dayOfWeek: dayOfWeek as CronField,
      },
    };
  } catch (err) {
    if (err instanceof CronError) return { ok: false, message: err.message };
    throw err;
  }
}

const pad = (n: number) => String(n).padStart(2, '0');

function joinList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

function groupRanges(values: readonly number[]): [number, number][] {
  const ranges: [number, number][] = [];
  for (const v of values) {
    const last = ranges[ranges.length - 1];
    if (last && v === last[1] + 1) last[1] = v;
    else ranges.push([v, v]);
  }
  return ranges;
}

function describeValues(values: readonly number[], fmt: (n: number) => string): string {
  const parts: string[] = [];
  for (const [a, b] of groupRanges(values)) {
    if (b - a >= 2) parts.push(`${fmt(a)} through ${fmt(b)}`);
    else {
      parts.push(fmt(a));
      if (b !== a) parts.push(fmt(b));
    }
  }
  return joinList(parts);
}

const stepOf = (source: string) => /^\*\/(\d+)$/.exec(source)?.[1];
const isPlainList = (field: CronField) => /^\d+(,\d+)*$/.test(field.source);

function describeTime(s: CronSchedule): string {
  const { minute, hour } = s;
  if (isPlainList(minute) && isPlainList(hour) && minute.values.length * hour.values.length <= 6) {
    return `At ${joinList(hour.values.flatMap(h => minute.values.map(m => `${pad(h)}:${pad(m)}`)))}`;
  }
  const minuteStep = stepOf(minute.source);
  let text =
    minute.source === '*'
      ? 'Every minute'
      : minuteStep
        ? `Every ${minuteStep} minutes`
        : `At minute ${describeValues(minute.values, String)}`;
  const hourStep = stepOf(hour.source);
  if (hour.source === '*') {
    if (minute.source !== '*' && !minuteStep) text += ' of every hour';
  } else if (hourStep) {
    text += `, every ${hourStep} hours from 00:00`;
  } else {
    const ranges = groupRanges(hour.values);
    const only = ranges.length === 1 ? ranges[0] : undefined;
    if (only && only[1] > only[0]) text += `, between ${pad(only[0])}:00 and ${pad(only[1])}:59`;
    else
      text += `, during the ${describeValues(hour.values, h => `${pad(h)}:00`)} hour${hour.values.length > 1 ? 's' : ''}`;
  }
  return text;
}

export function describeCron(s: CronSchedule): string {
  const parts = [describeTime(s)];
  const domSet = s.dayOfMonth.source !== '*';
  const dowSet = s.dayOfWeek.source !== '*';
  const domText = `on day ${describeValues(s.dayOfMonth.values, String)} of the month`;
  const dowText = `on ${describeValues(s.dayOfWeek.values, d => DAY_LABELS[d] ?? String(d))}`;
  if (domSet && dowSet) {
    const joiner = s.dayOfMonth.unrestricted || s.dayOfWeek.unrestricted ? 'and' : 'or';
    parts.push(`${domText} ${joiner} ${dowText}`);
  } else if (domSet) {
    parts.push(domText);
  } else if (dowSet) {
    parts.push(dowText);
  }
  if (s.month.source !== '*') {
    parts.push(`in ${describeValues(s.month.values, m => MONTH_LABELS[m - 1] ?? String(m))}`);
  }
  return `${parts.join(', ')}.`;
}

/**
 * Next run times after `from`, for a clock at a fixed UTC offset (330 for IST, 0 for UTC).
 * Searches at most 5 years ahead; impossible dates such as 30 February return an empty list.
 */
export function nextRuns(s: CronSchedule, from: Date, count: number, offsetMinutes: number): Date[] {
  const minutes = new Set(s.minute.values);
  const hours = new Set(s.hour.values);
  const doms = new Set(s.dayOfMonth.values);
  const months = new Set(s.month.values);
  const dows = new Set(s.dayOfWeek.values);
  const orDays = !s.dayOfMonth.unrestricted && !s.dayOfWeek.unrestricted;
  const offsetMs = offsetMinutes * 60_000;

  let wall = Math.floor((from.getTime() + offsetMs) / 60_000) * 60_000 + 60_000;
  const limit = wall + 5 * 366 * 86_400_000;
  const runs: Date[] = [];

  while (runs.length < count && wall < limit) {
    const d = new Date(wall);
    const y = d.getUTCFullYear();
    const mo = d.getUTCMonth();
    const day = d.getUTCDate();
    const h = d.getUTCHours();
    if (!months.has(mo + 1)) {
      wall = Date.UTC(y, mo + 1, 1);
      continue;
    }
    const domOk = doms.has(day);
    const dowOk = dows.has(d.getUTCDay());
    if (!(orDays ? domOk || dowOk : domOk && dowOk)) {
      wall = Date.UTC(y, mo, day + 1);
      continue;
    }
    if (!hours.has(h)) {
      wall = Date.UTC(y, mo, day, h + 1);
      continue;
    }
    if (!minutes.has(d.getUTCMinutes())) {
      wall += 60_000;
      continue;
    }
    runs.push(new Date(wall - offsetMs));
    wall += 60_000;
  }
  return runs;
}
