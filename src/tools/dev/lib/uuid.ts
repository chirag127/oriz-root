/**
 * UUID version 4 and version 7 generation and inspection.
 * Source: RFC 9562, sections 5.4 (v4) and 5.7 (v7), https://www.rfc-editor.org/rfc/rfc9562
 */

export type RandomBytes = (length: number) => Uint8Array;

const secureRandom: RandomBytes = length => globalThis.crypto.getRandomValues(new Uint8Array(length));

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toUuid(bytes: Uint8Array): string {
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export function uuidV4(random: RandomBytes = secureRandom): string {
  const bytes = random(16);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  return toUuid(bytes);
}

export function uuidV7(nowMs: number = Date.now(), random: RandomBytes = secureRandom): string {
  const bytes = random(16);
  let ms = Math.max(0, Math.floor(nowMs));
  for (let i = 5; i >= 0; i -= 1) {
    bytes[i] = ms % 256;
    ms = Math.floor(ms / 256);
  }
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x70;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  return toUuid(bytes);
}

export interface UuidInfoOk {
  ok: true;
  normalized: string;
  version: number;
  variant: string;
  /** Unix milliseconds embedded in a version 7 UUID, else null. */
  timestampMs: number | null;
  label: string;
}

export interface UuidInfoError {
  ok: false;
  message: string;
}

export function inspectUuid(input: string): UuidInfoOk | UuidInfoError {
  const cleaned = input
    .trim()
    .replace(/^urn:uuid:/i, '')
    .replace(/^\{(.*)\}$/, '$1');
  if (!UUID_RE.test(cleaned)) {
    return { ok: false, message: 'Not a UUID. A UUID is 32 hexadecimal digits in groups of 8-4-4-4-12.' };
  }
  const normalized = cleaned.toLowerCase();
  if (normalized === '00000000-0000-0000-0000-000000000000') {
    return { ok: true, normalized, version: 0, variant: 'none', timestampMs: null, label: 'Nil UUID (all zeros)' };
  }
  if (normalized === 'ffffffff-ffff-ffff-ffff-ffffffffffff') {
    return { ok: true, normalized, version: 15, variant: 'none', timestampMs: null, label: 'Max UUID (all ones)' };
  }
  const version = Number.parseInt(normalized.charAt(14), 16);
  const variantNibble = Number.parseInt(normalized.charAt(19), 16);
  const variant =
    variantNibble < 8
      ? 'NCS (reserved)'
      : variantNibble < 12
        ? 'RFC 9562'
        : variantNibble < 14
          ? 'Microsoft (reserved)'
          : 'Future (reserved)';
  const timestampMs = version === 7 ? Number.parseInt(normalized.replace(/-/g, '').slice(0, 12), 16) : null;
  const labels: Record<number, string> = {
    1: 'Version 1 (time and node)',
    2: 'Version 2 (DCE security)',
    3: 'Version 3 (MD5 name-based)',
    4: 'Version 4 (random)',
    5: 'Version 5 (SHA-1 name-based)',
    6: 'Version 6 (reordered time)',
    7: 'Version 7 (Unix time-ordered)',
    8: 'Version 8 (custom)',
  };
  return {
    ok: true,
    normalized,
    version,
    variant,
    timestampMs,
    label: labels[version] ?? `Unknown version ${version}`,
  };
}
