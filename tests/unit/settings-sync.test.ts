import { createAiSettingsStore, type SettingsSync } from '@chirag127/ai-settings';
import { describe, expect, it, vi } from 'vitest';
import { readSyncKeys, withKeyPolicy, writeSyncKeys } from '@/lib/settings-sync';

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

function browser(clock: () => number, includeKeys: () => boolean, cloud: SettingsSync) {
  const store = createAiSettingsStore({ storage: new MemoryStorage(), now: clock });
  const connect = () =>
    store.connectSync(withKeyPolicy(cloud, { includeKeys, localKeys: () => store.get().keys }));
  return { store, connect };
}

describe('settings sync across two browsers', () => {
  it('keeps API keys on the device unless the visitor opted in', async () => {
    let t = 1000;
    const cloud = fakeCloud();
    const a = browser(
      () => t,
      () => false,
      cloud.sync,
    );
    const b = browser(
      () => t,
      () => false,
      cloud.sync,
    );
    t = 500;
    b.store.update({ keys: { gemini: 'key-b' } });
    t = 1000;
    a.store.update({ keys: { groq: 'key-a' }, order: ['groq'] });
    a.connect();
    await vi.waitFor(() => expect(cloud.doc()).toBeDefined());
    expect(cloud.doc()).not.toHaveProperty('keys');

    t = 2000;
    b.connect();
    await vi.waitFor(() => expect(b.store.get().order[0]).toBe('groq'));
    // B took A's newer settings but kept its own key, and never received A's key.
    expect(b.store.get().keys).toEqual({ gemini: 'key-b' });
    expect(a.store.get().keys).toEqual({ groq: 'key-a' });
  });

  it('the newer change wins on both browsers (last write wins by updatedAt)', async () => {
    let t = 1000;
    const cloud = fakeCloud();
    const a = browser(
      () => t,
      () => false,
      cloud.sync,
    );
    const b = browser(
      () => t,
      () => false,
      cloud.sync,
    );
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

  it('syncs keys after opt-in and removes them from the cloud after opt-out', async () => {
    let t = 1000;
    let optIn = true;
    const cloud = fakeCloud();
    const a = browser(
      () => t,
      () => optIn,
      cloud.sync,
    );
    const b = browser(
      () => t,
      () => optIn,
      cloud.sync,
    );
    a.connect();
    b.connect();
    a.store.update({ keys: { groq: 'key-a' } });
    expect(cloud.doc()).toMatchObject({ keys: { groq: 'key-a' } });
    expect(b.store.get().keys).toEqual({ groq: 'key-a' });

    optIn = false;
    t = 2000;
    a.store.update({});
    expect(cloud.doc()).not.toHaveProperty('keys');
    expect(a.store.get().keys).toEqual({ groq: 'key-a' });
  });

  it('remembers the opt-in per device, off by default', () => {
    const storage = new MemoryStorage();
    expect(readSyncKeys(storage)).toBe(false);
    writeSyncKeys(true, storage);
    expect(readSyncKeys(storage)).toBe(true);
    writeSyncKeys(false, storage);
    expect(readSyncKeys(storage)).toBe(false);
  });
});
