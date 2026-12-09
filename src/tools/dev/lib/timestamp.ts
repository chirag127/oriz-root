/**
 * Unix timestamp helpers.
 * IST is UTC+05:30 with no daylight saving time (IANA tz database zone Asia/Kolkata,
 * https://data.iana.org/time-zones/tzdb/asia).
 */

export const IST_OFFSET_MINUTES = 330;
/** ECMAScript Date range: plus or minus 8.64e15 ms (ECMA-262, Time Values and Time Range). */
const MAX_MS = 8.64e15;

export type TimestampUnit = 'auto' | 's' | 'ms';

export type ParsedTimestamp =
  | { ok: true; ms: number; detected: 'seconds' | 'milliseconds' | 'date text' }
  | { ok: false; message: string };

export function parseTimestampInput(input: string, unit: TimestampUnit = 'auto'): ParsedTimestamp {
  const text = input.trim();
  if (text === '') return { ok: false, message: 'Enter a timestamp or a date.' };

  if (/^[-+]?\d+(\.\d+)?$/.test(text)) {
    const value = Number(text);
    const digits = text.replace(/^[-+]/, '').split('.')[0]?.length ?? 0;
    const asMs = unit === 'ms' || (unit === 'auto' && digits >= 11);
    const ms = asMs ? value : value * 1000;
    if (!Number.isFinite(ms) || Math.abs(ms) > MAX_MS) {
      return { ok: false, message: 'This number is outside the range of dates a browser can show.' };
    }
    return { ok: true, ms: Math.trunc(ms), detected: asMs ? 'milliseconds' : 'seconds' };
  }

  const parsed = Date.parse(text);
  if (Number.isNaN(parsed)) {
    return {
      ok: false,
      message: 'Not a number or a date this browser can read. Try 1735689600 or 2025-01-01T00:00:00Z.',
    };
  }
  return { ok: true, ms: parsed, detected: 'date text' };
}

function pad(n: number, width = 2): string {
  return String(Math.abs(n)).padStart(width, '0');
}

/** ISO 8601 with a fixed offset, for example 2025-01-01T05:30:00+05:30. */
export function toOffsetIso(ms: number, offsetMinutes: number): string {
  const shifted = new Date(ms + offsetMinutes * 60_000).toISOString().slice(0, 19);
  if (offsetMinutes === 0) return `${shifted}Z`;
  const sign = offsetMinutes > 0 ? '+' : '-';
  return `${shifted}${sign}${pad(Math.floor(Math.abs(offsetMinutes) / 60))}:${pad(Math.abs(offsetMinutes) % 60)}`;
}

export function relativeTime(ms: number, nowMs: number): string {
  const diffSeconds = Math.round((ms - nowMs) / 1000);
  const abs = Math.abs(diffSeconds);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (abs < 60) return rtf.format(diffSeconds, 'second');
  if (abs < 3600) return rtf.format(Math.round(diffSeconds / 60), 'minute');
  if (abs < 86_400) return rtf.format(Math.round(diffSeconds / 3600), 'hour');
  if (abs < 86_400 * 30) return rtf.format(Math.round(diffSeconds / 86_400), 'day');
  if (abs < 86_400 * 365) return rtf.format(Math.round(diffSeconds / (86_400 * 30.44)), 'month');
  return rtf.format(Math.round(diffSeconds / (86_400 * 365.25)), 'year');
}

export interface TimestampRow {
  readonly label: string;
  readonly value: string;
}

export function describeTimestamp(ms: number, nowMs: number, localZone?: string): TimestampRow[] {
  const date = new Date(ms);
  const human = (timeZone: string) =>
    new Intl.DateTimeFormat('en-IN', { timeZone, dateStyle: 'full', timeStyle: 'long' }).format(date);
  const rows: TimestampRow[] = [
    { label: 'Unix seconds', value: String(Math.floor(ms / 1000)) },
    { label: 'Unix milliseconds', value: String(ms) },
    { label: 'ISO 8601 (UTC)', value: date.toISOString() },
    { label: 'ISO 8601 (IST)', value: toOffsetIso(ms, IST_OFFSET_MINUTES) },
    { label: 'UTC', value: human('UTC') },
    { label: 'India (IST)', value: human('Asia/Kolkata') },
  ];
  if (localZone && localZone !== 'Asia/Kolkata' && localZone !== 'UTC') {
    rows.push({ label: `Your time zone (${localZone})`, value: human(localZone) });
  }
  rows.push({ label: 'Relative to now', value: relativeTime(ms, nowMs) });
  return rows;
}

/** Reads a datetime-local value (YYYY-MM-DDTHH:MM[:SS]) as wall time at a fixed UTC offset. */
export function wallTimeToMs(value: string, offsetMinutes: number): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi, s] = m;
  const utc = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s ?? '0'));
  return utc - offsetMinutes * 60_000;
}
