import type { AiSettings, SettingsSync } from '@chirag127/ai-settings';

/** localStorage flag: "1" when the visitor ticked "Also sync my API keys". Off by default. */
export const SYNC_KEYS_STORAGE_KEY = 'oriz:sync-ai-keys';

type Keys = AiSettings['keys'];

export interface KeyPolicy {
  /** True when the visitor chose to sync their API keys to their account. */
  includeKeys(): boolean;
  /** The keys saved on this device right now. */
  localKeys(): Keys;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Wraps the account sync so API keys leave the device only when the visitor opted in.
 * - Outgoing: without opt-in the `keys` field is removed before the write.
 * - Incoming: without opt-in the device keeps its own keys (a remote copy can never wipe them);
 *   with opt-in remote keys are merged over the local ones.
 * The rest of the settings sync as one document, last write wins by `updatedAt` (the kit store rule).
 */
export function withKeyPolicy(sync: SettingsSync, policy: KeyPolicy): SettingsSync {
  const incoming = (raw: unknown): unknown => {
    if (!isRecord(raw)) return raw;
    const local = policy.localKeys();
    if (!policy.includeKeys()) return { ...raw, keys: local };
    const remote = isRecord(raw.keys) ? raw.keys : {};
    return { ...raw, keys: { ...local, ...remote } };
  };
  return {
    async get<T = unknown>(key: string): Promise<T | undefined> {
      return incoming(await sync.get(key)) as T | undefined;
    },
    set<T>(key: string, value: T): void {
      if (!policy.includeKeys() && isRecord(value)) {
        const { keys: _keys, ...rest } = value;
        sync.set(key, rest);
        return;
      }
      sync.set(key, value);
    },
    subscribe<T = unknown>(key: string, listener: (value: T | undefined) => void): () => void {
      return sync.subscribe(key, (value) => listener(incoming(value) as T | undefined));
    },
  };
}

export function readSyncKeys(storage: Storage | undefined = safeLocal()): boolean {
  try {
    return storage?.getItem(SYNC_KEYS_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeSyncKeys(on: boolean, storage: Storage | undefined = safeLocal()): void {
  try {
    if (on) storage?.setItem(SYNC_KEYS_STORAGE_KEY, '1');
    else storage?.removeItem(SYNC_KEYS_STORAGE_KEY);
  } catch {
    // Blocked storage: the choice lasts only for this page.
  }
}

function safeLocal(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}
