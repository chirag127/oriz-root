// Device storage for presets, shortlisted cards and favourites. Works signed out.
// Other features call these helpers; when the visitor is signed in, background sync
// picks up each change through the SYNC_CHANGE_EVENT window event.

import {
  emptySyncState,
  liveKeys,
  parseSyncState,
  presetKey,
  pruneState,
  isValidItemKey,
  stateByteSize,
  SYNC_LIMITS,
  type JsonPrimitive,
  type PresetValue,
  type SyncItem,
  type SyncState,
} from './sync-model';

export const SYNC_STORAGE_KEY = 'oriz:sync:v1';
export const SYNC_CHANGE_EVENT = 'oriz:sync-change';

export interface StoreOptions {
  /** Storage to use; pass null to simulate blocked storage. Defaults to window.localStorage. */
  readonly storage?: Storage | null;
  readonly now?: number;
  /** Dispatch SYNC_CHANGE_EVENT after a write (default true). */
  readonly emit?: boolean;
}

function resolveStorage(options: StoreOptions): Storage | null {
  if ('storage' in options) return options.storage ?? null;
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function emitChange(): void {
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SYNC_CHANGE_EVENT));
  }
}

export function readLocalState(options: StoreOptions = {}): SyncState {
  const storage = resolveStorage(options);
  if (!storage) return emptySyncState();
  let raw: string | null;
  try {
    raw = storage.getItem(SYNC_STORAGE_KEY);
  } catch {
    return emptySyncState();
  }
  if (!raw) return emptySyncState();
  try {
    return parseSyncState(JSON.parse(raw), options.now ?? Date.now());
  } catch {
    return emptySyncState();
  }
}

export function writeLocalState(state: SyncState, options: StoreOptions = {}): boolean {
  const storage = resolveStorage(options);
  if (!storage) return false;
  try {
    storage.setItem(SYNC_STORAGE_KEY, JSON.stringify(state));
  } catch {
    return false;
  }
  if (options.emit !== false) emitChange();
  return true;
}

function commit(next: SyncState, options: StoreOptions, now: number): boolean {
  const pruned = pruneState(next, now);
  if (stateByteSize(pruned) > SYNC_LIMITS.maxBytes) return false;
  return writeLocalState(pruned, options);
}

function flagItem(on: boolean, now: number): SyncItem<true> {
  return { value: on ? true : null, updatedAt: now };
}

export function setFavourite(id: string, on: boolean, options: StoreOptions = {}): boolean {
  if (!isValidItemKey(id)) return false;
  const now = options.now ?? Date.now();
  const state = readLocalState({ ...options, now });
  return commit({ ...state, favourites: { ...state.favourites, [id]: flagItem(on, now) } }, options, now);
}

export function setShortlisted(cardId: string, on: boolean, options: StoreOptions = {}): boolean {
  if (!isValidItemKey(cardId)) return false;
  const now = options.now ?? Date.now();
  const state = readLocalState({ ...options, now });
  return commit({ ...state, shortlist: { ...state.shortlist, [cardId]: flagItem(on, now) } }, options, now);
}

export function isFavourite(id: string, options: StoreOptions = {}): boolean {
  const record = readLocalState(options).favourites;
  return Object.hasOwn(record, id) && record[id]?.value === true;
}

export function isShortlisted(cardId: string, options: StoreOptions = {}): boolean {
  const record = readLocalState(options).shortlist;
  return Object.hasOwn(record, cardId) && record[cardId]?.value === true;
}

export function listFavourites(options: StoreOptions = {}): string[] {
  return liveKeys(readLocalState(options).favourites);
}

export function listShortlist(options: StoreOptions = {}): string[] {
  return liveKeys(readLocalState(options).shortlist);
}

/** Saves or replaces a named preset for a tool (tool id like "money/sip"). */
export function savePreset(
  tool: string,
  name: string,
  data: Readonly<Record<string, JsonPrimitive>>,
  options: StoreOptions = {},
): boolean {
  const key = presetKey(tool, name);
  if (!key) return false;
  const now = options.now ?? Date.now();
  const candidate = parseSyncState(
    { version: 1, presets: { [key]: { value: { tool, name, data }, updatedAt: now } } },
    now,
  ).presets[key];
  if (!candidate || candidate.value === null) return false;
  const state = readLocalState({ ...options, now });
  return commit({ ...state, presets: { ...state.presets, [key]: candidate } }, options, now);
}

export function deletePreset(tool: string, name: string, options: StoreOptions = {}): boolean {
  const key = presetKey(tool, name);
  if (!key) return false;
  const now = options.now ?? Date.now();
  const state = readLocalState({ ...options, now });
  return commit({ ...state, presets: { ...state.presets, [key]: { value: null, updatedAt: now } } }, options, now);
}

/** Live presets, newest first, optionally for one tool. */
export function listPresets(tool?: string, options: StoreOptions = {}): PresetValue[] {
  const presets = readLocalState(options).presets;
  const out: PresetValue[] = [];
  for (const key of liveKeys(presets)) {
    const value = presets[key]?.value;
    if (value && (tool === undefined || value.tool === tool)) out.push(value);
  }
  return out;
}

/** Removes every saved item from this device. Synced copies are not touched. */
export function clearLocalState(options: StoreOptions = {}): boolean {
  const storage = resolveStorage(options);
  if (!storage) return false;
  try {
    storage.removeItem(SYNC_STORAGE_KEY);
  } catch {
    return false;
  }
  if (options.emit !== false) emitChange();
  return true;
}

/** Human-readable export of everything stored on this device (DPDP right of access). */
export function exportLocalState(options: StoreOptions = {}): string {
  const state = readLocalState(options);
  return JSON.stringify(
    {
      exportedAt: new Date(options.now ?? Date.now()).toISOString(),
      favourites: liveKeys(state.favourites),
      shortlistedCards: liveKeys(state.shortlist),
      presets: listPresets(undefined, options),
      raw: state,
    },
    null,
    2,
  );
}
