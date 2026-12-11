import { createAiSettingsStore, type SettingsSync } from '@chirag127/ai-settings';
import { describe, expect, it, vi } from 'vitest';
import { clearLegacySyncKeysFlag, LEGACY_SYNC_KEYS_STORAGE_KEY, syncStatusText } from '@/lib/settings-sync';

class MemoryStorage implements Storage {
  readonly #map = new Map<string, string>();
  get length() {
    return this.#map.size;
  }
  clear() {
    this.#map.clear();
  }
  getItem(key: string) {
    return this.#map.get(key) ?? null;
  }
  key(index: number) {
    return [...this.#map.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.#map.delete(key);
  }
  setItem(key: string, value: string) {
    this.#map.set(key, value);
  }
}

/** One Firestore doc shared by two browsers; every write reaches every subscriber, like onSnapshot. */
function fakeCloud() {
  let doc: unknown;
  const listeners = new Set<(v: unknown) => void>();
  const sync: SettingsSync = {
    get: async <T = unknown>() => doc as T | undefined,
    set: (_key, value) => {
      doc = JSON.parse(JSON.stringify(value));
      for (const l of listeners) l(doc);
    },
    subscribe: <T = unknown>(_key: string, listener: (value: T | undefined) => void) => {
      const l = listener as (v: unknown) => void;
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
  return { sync, doc: () => doc as Record<string, unknown> | undefined };
}

/** A browser with its own storage, synced the way AuthArea does it: the plain cloud store, no key filter. */
function browser(clock: () => number, cloud: SettingsSync) {
  const store = createAiSettingsStore({ storage: new MemoryStorage(), now: clock });
  return { store, connect: () => store.connectSync(cloud) };
}

describe('settings sync across two browsers (keys always sync, no opt-out)', () => {
  it('sends API keys from A to the account and on to B', async () => {
    let t = 1000;
    const cloud = fakeCloud();
    const a = browser(() => t, cloud.sync);
    const b = browser(() => t, cloud.sync);
    a.store.update({ keys: { groq: 'key-a' }, order: ['pollinations'] });
    a.connect();
    await vi.waitFor(() => expect(cloud.doc()).toMatchObject({ keys: { groq: 'key-a' } }));

    t = 2000;
    b.connect();
    await vi.waitFor(() => expect(b.store.get().keys).toEqual({ groq: 'key-a' }));
    // Schema 3 keeps the try order grouped; inside the free group A put Pollinations first.
    expect(b.store.get().order[0]).toBe('pollinations');
  });

  it('sends a key added on B back to A', async () => {
    let t = 1000;
    const cloud = fakeCloud();
    const a = browser(() => t, cloud.sync);
    const b = browser(() => t, cloud.sync);
    a.connect();
    b.connect();
    a.store.update({ keys: { groq: 'key-a' } });
    expect(b.store.get().keys).toEqual({ groq: 'key-a' });

    t = 2000;
    b.store.update({ keys: { ...b.store.get().keys, gemini: 'key-b' } });
    expect(cloud.doc()).toMatchObject({ keys: { groq: 'key-a', gemini: 'key-b' } });
    expect(a.store.get().keys).toEqual({ groq: 'key-a', gemini: 'key-b' });
  });

  it('removing a key on one browser removes it everywhere', () => {
    let t = 1000;
    const cloud = fakeCloud();
    const a = browser(() => t, cloud.sync);
    const b = browser(() => t, cloud.sync);
    a.connect();
    b.connect();
    a.store.update({ keys: { groq: 'key-a', gemini: 'key-g' } });
    t = 2000;
    b.store.update({ keys: { gemini: 'key-g' } });
    expect(a.store.get().keys).toEqual({ gemini: 'key-g' });
    expect(cloud.doc()?.keys).toEqual({ gemini: 'key-g' });
  });

  it('the newer change wins on both browsers (last write wins by updatedAt)', () => {
    let t = 1000;
    const cloud = fakeCloud();
    const a = browser(() => t, cloud.sync);
    const b = browser(() => t, cloud.sync);
    a.connect();
    b.connect();
    a.store.update({ english: false });
    t = 3000;
    b.store.update({ english: true, customUrl: 'https://example.test/v1' });
    expect(a.store.get().english).toBe(true);
    expect(a.store.get().customUrl).toBe('https://example.test/v1');
    // An older copy arriving late does not overwrite the newer one.
    cloud.sync.set('ai-settings', { ...a.store.get(), english: false, updatedAt: 1 });
    expect(a.store.get().english).toBe(true);
    expect(b.store.get().english).toBe(true);
  });
});

describe('legacy opt-in flag', () => {
  it('removes the old "Also sync my API keys" flag once', () => {
    const storage = new MemoryStorage();
    storage.setItem(LEGACY_SYNC_KEYS_STORAGE_KEY, '1');
    storage.setItem('other', 'x');
    clearLegacySyncKeysFlag(storage);
    expect(storage.getItem(LEGACY_SYNC_KEYS_STORAGE_KEY)).toBeNull();
    expect(storage.getItem('other')).toBe('x');
  });

  it('ignores blocked storage', () => {
    const blocked = {
      removeItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    expect(() => clearLegacySyncKeysFlag(blocked)).not.toThrow();
  });
});

describe('sync status line', () => {
  it('says the state in plain words', () => {
    expect(syncStatusText(null)).toBe('Connecting to your account...');
    expect(syncStatusText({ status: 'idle', pending: 0 })).toMatch(/^Synced\./);
    expect(syncStatusText({ status: 'saving', pending: 1 })).toMatch(/^Saving/);
    expect(syncStatusText({ status: 'error', pending: 1, error: new Error('Missing database') })).toBe(
      'Sync failed: Missing database. Your settings still work on this device.',
    );
    expect(syncStatusText({ status: 'paused', pending: 1, pausedUntil: 0 }, 10)).toMatch(
      /^Sync is paused \(/,
    );
  });
});
