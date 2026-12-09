import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { firebaseConfigFromEnv, isAuthConfigured } from './config';
import { authErrorCode, describeAuthError } from './errors';
import {
  clearLocalState,
  deletePreset,
  exportLocalState,
  isFavourite,
  isShortlisted,
  listFavourites,
  listPresets,
  listShortlist,
  readLocalState,
  savePreset,
  setFavourite,
  setShortlisted,
  SYNC_STORAGE_KEY,
} from './local-store';
import {
  emptySyncState,
  FIRESTORE_MAP_CAPS,
  isValidItemKey,
  liveKeys,
  mergeSyncStates,
  parseSyncState,
  presetKey,
  pruneState,
  sameSyncState,
  SYNC_LIMITS,
  SYNC_VERSION,
  toRemoteDoc,
  type SyncState,
} from './sync-model';

class MemoryStorage implements Storage {
  private readonly map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

class ThrowingStorage extends MemoryStorage {
  override getItem(): string | null {
    throw new Error('storage blocked');
  }
  override setItem(): void {
    throw new Error('storage blocked');
  }
  override removeItem(): void {
    throw new Error('storage blocked');
  }
}

describe('sync-model merge logic', () => {
  const T0 = 1_700_000_000_000;

  it('merges disjoint items from two devices', () => {
    const deviceA: SyncState = {
      version: SYNC_VERSION,
      presets: {
        'money/sip:Goal': { value: { tool: 'money/sip', name: 'Goal', data: { monthly: 5000 } }, updatedAt: T0 },
      },
      shortlist: { 'hdfc-millennia': { value: true, updatedAt: T0 } },
      favourites: { 'tools/money/sip': { value: true, updatedAt: T0 } },
    };
    const deviceB: SyncState = {
      version: SYNC_VERSION,
      presets: {
        'tax/income:FY26': { value: { tool: 'tax/income', name: 'FY26', data: { regime: 'new' } }, updatedAt: T0 + 10 },
      },
      shortlist: { 'sbi-cashback': { value: true, updatedAt: T0 + 10 } },
      favourites: { 'tools/tax/income': { value: true, updatedAt: T0 + 10 } },
    };

    const merged = mergeSyncStates(deviceA, deviceB, T0 + 100);
    expect(Object.keys(merged.presets).sort()).toEqual(['money/sip:Goal', 'tax/income:FY26']);
    expect(liveKeys(merged.shortlist).sort()).toEqual(['hdfc-millennia', 'sbi-cashback']);
    expect(liveKeys(merged.favourites).sort()).toEqual(['tools/money/sip', 'tools/tax/income']);
  });

  it('is commutative and idempotent (order of devices does not matter)', () => {
    const a: SyncState = {
      version: SYNC_VERSION,
      presets: {
        'money/sip:Plan': { value: { tool: 'money/sip', name: 'Plan', data: { monthly: 10000 } }, updatedAt: T0 },
      },
      shortlist: { 'card-a': { value: true, updatedAt: T0 }, 'card-b': { value: null, updatedAt: T0 } },
      favourites: { 'fav-1': { value: true, updatedAt: T0 + 50 } },
    };
    const b: SyncState = {
      version: SYNC_VERSION,
      presets: {
        'money/sip:Plan': { value: { tool: 'money/sip', name: 'Plan', data: { monthly: 20000 } }, updatedAt: T0 },
      },
      shortlist: { 'card-a': { value: null, updatedAt: T0 }, 'card-b': { value: true, updatedAt: T0 } },
      favourites: { 'fav-1': { value: null, updatedAt: T0 + 10 } },
    };

    const ab = mergeSyncStates(a, b, T0 + 100);
    const ba = mergeSyncStates(b, a, T0 + 100);
    expect(sameSyncState(ab, ba)).toBe(true);
    expect(sameSyncState(mergeSyncStates(ab, b, T0 + 100), ab)).toBe(true);
    // Tie goes to removal (tombstone)
    expect(ab.shortlist['card-a']?.value).toBeNull();
    expect(ab.shortlist['card-b']?.value).toBeNull();
    // Newer live item beats older tombstone
    expect(ab.favourites['fav-1']?.value).toBe(true);
  });

  it('lets newer tombstone beat older live item and newer live item resurrect tombstone', () => {
    const olderLive: SyncState = {
      ...emptySyncState(),
      shortlist: { 'hdfc-infinia': { value: true, updatedAt: T0 } },
    };
    const newerDelete: SyncState = {
      ...emptySyncState(),
      shortlist: { 'hdfc-infinia': { value: null, updatedAt: T0 + 5_000 } },
    };
    const afterDelete = mergeSyncStates(olderLive, newerDelete, T0 + 10_000);
    expect(afterDelete.shortlist['hdfc-infinia']?.value).toBeNull();
    expect(liveKeys(afterDelete.shortlist)).toEqual([]);

    const resurrected: SyncState = {
      ...emptySyncState(),
      shortlist: { 'hdfc-infinia': { value: true, updatedAt: T0 + 20_000 } },
    };
    const afterResurrect = mergeSyncStates(afterDelete, resurrected, T0 + 30_000);
    expect(afterResurrect.shortlist['hdfc-infinia']?.value).toBe(true);
    expect(liveKeys(afterResurrect.shortlist)).toEqual(['hdfc-infinia']);
  });

  it('prunes expired tombstones and caps live items to SYNC_LIMITS', () => {
    const expiredAt = T0;
    const now = T0 + SYNC_LIMITS.tombstoneMs + 1;
    const shortlist: Record<string, { value: true | null; updatedAt: number }> = {
      'old-tombstone': { value: null, updatedAt: expiredAt },
      'fresh-tombstone': { value: null, updatedAt: now - 1000 },
    };
    for (let i = 0; i < SYNC_LIMITS.shortlist + 15; i += 1) {
      shortlist[`card-${String(i).padStart(3, '0')}`] = {
        value: true,
        updatedAt: now - (SYNC_LIMITS.shortlist + 15 - i),
      };
    }
    const pruned = pruneState({ ...emptySyncState(), shortlist }, now);
    expect(pruned.shortlist['old-tombstone']).toBeUndefined();
    expect(pruned.shortlist['fresh-tombstone']?.value).toBeNull();
    expect(liveKeys(pruned.shortlist)).toHaveLength(SYNC_LIMITS.shortlist);
    expect(liveKeys(pruned.shortlist)[0]).toBe(`card-${String(SYNC_LIMITS.shortlist + 14).padStart(3, '0')}`);
  });

  it('rejects invalid keys, prototype pollution and clamps future timestamps', () => {
    expect(isValidItemKey('__proto__')).toBe(false);
    expect(isValidItemKey('__reserved__')).toBe(false);
    expect(presetKey('money/sip', 'My Goal')).toBe('money/sip:My%20Goal');
    expect(presetKey('../bad', 'x')).toBeNull();

    const parsed = parseSyncState(
      {
        version: 1,
        presets: {},
        shortlist: {
          'valid-card': { value: true, updatedAt: T0 + 999_999_999 },
          __proto__: { value: true, updatedAt: T0 },
        },
        favourites: {
          bad: { value: 'not-true', updatedAt: T0 },
        },
      },
      T0,
    );
    expect(parsed.shortlist['valid-card']?.updatedAt).toBe(T0);
    expect(Object.hasOwn(parsed.shortlist, '__proto__')).toBe(false);
    expect(Object.keys(parsed.favourites)).toEqual([]);
  });

  it('builds a Firestore document matching firestore.rules fields', () => {
    const doc = toRemoteDoc(emptySyncState(), T0);
    expect(Object.keys(doc).sort()).toEqual(['favourites', 'presets', 'shortlist', 'updatedAt', 'version']);
    expect(doc.version).toBe(1);
    expect(doc.updatedAt).toBe(T0);
  });
});

describe('local-store (signed-out storage)', () => {
  const T0 = 1_700_000_000_000;

  it('saves, lists, removes, exports and clears items without Firebase', () => {
    const storage = new MemoryStorage();
    expect(setFavourite('tools/money/sip', true, { storage, now: T0, emit: false })).toBe(true);
    expect(isFavourite('tools/money/sip', { storage, now: T0 })).toBe(true);
    expect(listFavourites({ storage, now: T0 })).toEqual(['tools/money/sip']);

    expect(setShortlisted('hdfc-millennia', true, { storage, now: T0, emit: false })).toBe(true);
    expect(isShortlisted('hdfc-millennia', { storage, now: T0 })).toBe(true);
    expect(listShortlist({ storage, now: T0 })).toEqual(['hdfc-millennia']);

    expect(
      savePreset('money/sip', 'Retirement', { monthly: 15000, years: 20 }, { storage, now: T0, emit: false }),
    ).toBe(true);
    expect(listPresets('money/sip', { storage, now: T0 })).toEqual([
      { tool: 'money/sip', name: 'Retirement', data: { monthly: 15000, years: 20 } },
    ]);

    const exported = JSON.parse(exportLocalState({ storage, now: T0 }));
    expect(exported.favourites).toEqual(['tools/money/sip']);
    expect(exported.shortlistedCards).toEqual(['hdfc-millennia']);
    expect(exported.presets).toHaveLength(1);

    expect(deletePreset('money/sip', 'Retirement', { storage, now: T0 + 100, emit: false })).toBe(true);
    expect(listPresets('money/sip', { storage, now: T0 + 100 })).toEqual([]);
    // Tombstone is preserved in storage for future merge
    const raw = readLocalState({ storage, now: T0 + 100 });
    expect(raw.presets['money/sip:Retirement']?.value).toBeNull();

    expect(clearLocalState({ storage, emit: false })).toBe(true);
    expect(storage.getItem(SYNC_STORAGE_KEY)).toBeNull();
  });

  it('survives blocked storage without throwing', () => {
    const storage = new ThrowingStorage();
    expect(readLocalState({ storage })).toEqual(emptySyncState());
    expect(setFavourite('tools/money/sip', true, { storage, emit: false })).toBe(false);
    expect(clearLocalState({ storage, emit: false })).toBe(false);
  });
});

describe('firebase config and errors', () => {
  it('hides auth when any required PUBLIC_FIREBASE_* var is missing', () => {
    expect(isAuthConfigured({})).toBe(false);
    expect(
      firebaseConfigFromEnv({
        PUBLIC_FIREBASE_API_KEY: 'key',
        PUBLIC_FIREBASE_AUTH_DOMAIN: 'example.firebaseapp.com',
        PUBLIC_FIREBASE_PROJECT_ID: 'proj',
      }),
    ).toBeNull();
    expect(
      firebaseConfigFromEnv({
        PUBLIC_FIREBASE_API_KEY: ' key ',
        PUBLIC_FIREBASE_AUTH_DOMAIN: 'example.firebaseapp.com',
        PUBLIC_FIREBASE_PROJECT_ID: 'proj',
        PUBLIC_FIREBASE_APP_ID: '1:123:web:abc',
      }),
    ).toEqual({
      apiKey: 'key',
      authDomain: 'example.firebaseapp.com',
      projectId: 'proj',
      appId: '1:123:web:abc',
    });
  });

  it('maps Firebase error codes to plain-language messages', () => {
    expect(authErrorCode({ code: 'auth/popup-blocked' })).toBe('auth/popup-blocked');
    expect(authErrorCode('plain')).toBeNull();
    expect(describeAuthError({ code: 'auth/quota-exceeded' })).toContain('Google, GitHub or Microsoft');
    expect(describeAuthError(new Error('unknown'))).toContain('safe on this device');
  });
});

describe('firestore.rules contract', () => {
  it('enforces owner-only access and matches FIRESTORE_MAP_CAPS', () => {
    const rules = readFileSync(resolve(import.meta.dirname, 'firestore.rules'), 'utf8');
    expect(rules).toContain("rules_version = '2';");
    expect(rules).toContain('request.auth != null && request.auth.uid == userId');
    expect(rules).toContain('match /users/{userId}');
    expect(rules).toContain('match /{document=**}');
    expect(rules).toContain('allow read, write: if false;');
    expect(rules).toContain(`data.presets.size() <= ${FIRESTORE_MAP_CAPS.presets}`);
    expect(rules).toContain(`data.shortlist.size() <= ${FIRESTORE_MAP_CAPS.shortlist}`);
    expect(rules).toContain(`data.favourites.size() <= ${FIRESTORE_MAP_CAPS.favourites}`);
  });
});
