// Pure sync model for presets, shortlisted cards and favourites.
// The same shape lives in localStorage (signed out) and in Firestore at users/{uid} (signed in).
// Every item carries updatedAt (ms since epoch). A removed item is a tombstone (value: null),
// so a removal on one device wins over an older copy on another device.

export type JsonPrimitive = string | number | boolean | null;

export interface PresetValue {
  readonly tool: string;
  readonly name: string;
  readonly data: Readonly<Record<string, JsonPrimitive>>;
}

export interface SyncItem<T> {
  readonly value: T | null;
  readonly updatedAt: number;
}

export type SyncRecord<T> = Readonly<Record<string, SyncItem<T>>>;

export interface SyncState {
  readonly version: 1;
  readonly presets: SyncRecord<PresetValue>;
  readonly shortlist: SyncRecord<true>;
  readonly favourites: SyncRecord<true>;
}

export type SyncKind = 'presets' | 'shortlist' | 'favourites';

const DAY_MS = 86_400_000;

export const SYNC_VERSION = 1 as const;

// Live-item caps. Tombstones are capped at the same number, so a Firestore map holds at most 2x.
// The Firestore document limit is 1 MiB (https://firebase.google.com/docs/firestore/quotas), so
// maxBytes keeps the serialized state well below it.
export const SYNC_LIMITS = {
  presets: 100,
  shortlist: 200,
  favourites: 500,
  presetFields: 50,
  presetName: 60,
  toolId: 80,
  stringLength: 500,
  tombstoneMs: 90 * DAY_MS,
  maxBytes: 800_000,
} as const;

/** Map size caps enforced by firestore.rules (live + tombstones). */
export const FIRESTORE_MAP_CAPS = {
  presets: SYNC_LIMITS.presets * 2,
  shortlist: SYNC_LIMITS.shortlist * 2,
  favourites: SYNC_LIMITS.favourites * 2,
} as const;

const ITEM_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9:_./%!'()*~-]{0,699}$/;
const TOOL_PATTERN = /^[a-z0-9]+(?:[-/][a-z0-9]+)*$/;
// Firestore reserves field names matching __.*__; this pattern also blocks __proto__.
const FIELD_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;

export function isValidItemKey(key: string): boolean {
  return ITEM_KEY_PATTERN.test(key);
}

/** Stable key for a preset: `<tool>:<encoded name>`. Returns null for an invalid tool or name. */
export function presetKey(tool: string, name: string): string | null {
  if (tool.length > SYNC_LIMITS.toolId || !TOOL_PATTERN.test(tool)) return null;
  const trimmed = name.trim();
  if (trimmed.length === 0 || trimmed.length > SYNC_LIMITS.presetName) return null;
  const key = `${tool}:${encodeURIComponent(trimmed)}`;
  return isValidItemKey(key) ? key : null;
}

export function emptySyncState(): SyncState {
  return { version: SYNC_VERSION, presets: {}, shortlist: {}, favourites: {} };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseTime(value: unknown, now: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  // A clock far in the future would make an item win forever; clamp it to now.
  return Math.min(Math.trunc(value), now);
}

function parsePrimitive(value: unknown): JsonPrimitive | undefined {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value === 'string') return value.length <= SYNC_LIMITS.stringLength ? value : undefined;
  return undefined;
}

function parsePresetValue(key: string, raw: unknown): PresetValue | undefined {
  if (!isPlainObject(raw)) return undefined;
  const { tool, name, data } = raw;
  if (typeof tool !== 'string' || typeof name !== 'string' || !isPlainObject(data)) return undefined;
  if (presetKey(tool, name) !== key) return undefined;
  const entries = Object.entries(data);
  if (entries.length > SYNC_LIMITS.presetFields) return undefined;
  const fields: [string, JsonPrimitive][] = [];
  for (const [field, value] of entries) {
    if (!FIELD_PATTERN.test(field)) return undefined;
    const parsed = parsePrimitive(value);
    if (parsed === undefined) return undefined;
    fields.push([field, parsed]);
  }
  return { tool, name: name.trim(), data: Object.fromEntries(fields) };
}

function parseFlag(_key: string, raw: unknown): true | undefined {
  return raw === true ? true : undefined;
}

function parseRecord<T>(
  input: unknown,
  parseValue: (key: string, raw: unknown) => T | undefined,
  now: number,
): Record<string, SyncItem<T>> {
  if (!isPlainObject(input)) return {};
  const out: [string, SyncItem<T>][] = [];
  for (const [key, raw] of Object.entries(input)) {
    if (!isValidItemKey(key) || !isPlainObject(raw)) continue;
    const updatedAt = parseTime(raw.updatedAt, now);
    if (updatedAt === null) continue;
    if (raw.value === null) {
      out.push([key, { value: null, updatedAt }]);
      continue;
    }
    const value = parseValue(key, raw.value);
    if (value === undefined) continue;
    out.push([key, { value, updatedAt }]);
  }
  return Object.fromEntries(out);
}

/** Parses untrusted data (localStorage or Firestore). Never throws; invalid entries are dropped. */
export function parseSyncState(input: unknown, now: number = Date.now()): SyncState {
  if (!isPlainObject(input) || input.version !== SYNC_VERSION) return emptySyncState();
  return pruneState(
    {
      version: SYNC_VERSION,
      presets: parseRecord(input.presets, parsePresetValue, now),
      shortlist: parseRecord(input.shortlist, parseFlag, now),
      favourites: parseRecord(input.favourites, parseFlag, now),
    },
    now,
  );
}

/** Canonical JSON with sorted object keys, used for deterministic tie-breaks and equality. */
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort();
    return `{${keys.map(key => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function mergeItem<T>(a: SyncItem<T> | undefined, b: SyncItem<T> | undefined): SyncItem<T> | undefined {
  if (!a) return b;
  if (!b) return a;
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt ? a : b;
  // Same time: a removal wins, then the larger canonical value, so merge(a, b) === merge(b, a).
  if (a.value === null) return a;
  if (b.value === null) return b;
  return stableStringify(a.value) >= stableStringify(b.value) ? a : b;
}

function ownItem<T>(record: SyncRecord<T>, key: string): SyncItem<T> | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function mergeRecords<T>(a: SyncRecord<T>, b: SyncRecord<T>): Record<string, SyncItem<T>> {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const out: [string, SyncItem<T>][] = [];
  for (const key of keys) {
    const item = mergeItem(ownItem(a, key), ownItem(b, key));
    if (item) out.push([key, item]);
  }
  return Object.fromEntries(out);
}

function compareKeys(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function pruneRecord<T>(record: SyncRecord<T>, limit: number, now: number): Record<string, SyncItem<T>> {
  const entries = Object.entries(record);
  const newestFirst = (x: [string, SyncItem<T>], y: [string, SyncItem<T>]): number =>
    y[1].updatedAt - x[1].updatedAt || compareKeys(x[0], y[0]);
  const live = entries
    .filter(([, item]) => item.value !== null)
    .sort(newestFirst)
    .slice(0, limit);
  const removed = entries
    .filter(([, item]) => item.value === null && now - item.updatedAt <= SYNC_LIMITS.tombstoneMs)
    .sort(newestFirst)
    .slice(0, limit);
  return Object.fromEntries([...live, ...removed].sort((x, y) => compareKeys(x[0], y[0])));
}

/** Drops old tombstones and keeps the newest items within the caps. */
export function pruneState(state: SyncState, now: number = Date.now()): SyncState {
  return {
    version: SYNC_VERSION,
    presets: pruneRecord(state.presets, SYNC_LIMITS.presets, now),
    shortlist: pruneRecord(state.shortlist, SYNC_LIMITS.shortlist, now),
    favourites: pruneRecord(state.favourites, SYNC_LIMITS.favourites, now),
  };
}

/**
 * Merges two states item by item: the newer updatedAt wins, a removal wins a tie.
 * Commutative and idempotent, so the order of devices does not matter.
 */
export function mergeSyncStates(a: SyncState, b: SyncState, now: number = Date.now()): SyncState {
  return pruneState(
    {
      version: SYNC_VERSION,
      presets: mergeRecords(a.presets, b.presets),
      shortlist: mergeRecords(a.shortlist, b.shortlist),
      favourites: mergeRecords(a.favourites, b.favourites),
    },
    now,
  );
}

export function sameSyncState(a: SyncState, b: SyncState): boolean {
  return stableStringify(a) === stableStringify(b);
}

/** Keys of items that are present (not removed), newest first. */
export function liveKeys<T>(record: SyncRecord<T>): string[] {
  return Object.entries(record)
    .filter(([, item]) => item.value !== null)
    .sort((x, y) => y[1].updatedAt - x[1].updatedAt || compareKeys(x[0], y[0]))
    .map(([key]) => key);
}

export function stateByteSize(state: SyncState): number {
  return new TextEncoder().encode(JSON.stringify(state)).length;
}

export interface RemoteSyncDoc extends SyncState {
  readonly updatedAt: number;
}

/** The Firestore document body for users/{uid}. Matches firestore.rules. */
export function toRemoteDoc(state: SyncState, now: number = Date.now()): RemoteSyncDoc {
  return {
    version: SYNC_VERSION,
    presets: state.presets,
    shortlist: state.shortlist,
    favourites: state.favourites,
    updatedAt: now,
  };
}
