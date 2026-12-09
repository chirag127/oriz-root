import { describe, expect, it } from 'vitest';
import {
  CONSENT_STORAGE_KEY,
  CONSENT_VERSION,
  createConsentChoice,
  parseStoredConsent,
  readConsent,
  writeConsent,
} from '../../src/lib/consent';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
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
    throw new Error('blocked');
  }
  override setItem(): void {
    throw new Error('blocked');
  }
}

describe('consent', () => {
  const now = new Date('2026-12-09T00:00:00Z');

  it('defaults every optional service to off', () => {
    const choice = createConsentChoice({}, now);
    expect(choice).toMatchObject({
      version: CONSENT_VERSION,
      analytics: false,
      behaviour: false,
      surveys: false,
      adsOptOut: false,
    });
  });

  it('round-trips through storage', () => {
    const storage = new MemoryStorage();
    const choice = createConsentChoice({ analytics: true }, new Date());
    expect(writeConsent(choice, storage)).toBe(true);
    expect(storage.getItem(CONSENT_STORAGE_KEY)).not.toBeNull();
    expect(readConsent(storage)).toEqual(choice);
  });

  it('rejects garbage, old versions and expired choices', () => {
    expect(parseStoredConsent(null, now)).toBeNull();
    expect(parseStoredConsent('not json', now)).toBeNull();
    expect(parseStoredConsent(JSON.stringify({ version: 0, updatedAt: now.toISOString() }), now)).toBeNull();
    const old = createConsentChoice({ analytics: true }, new Date('2026-01-01T00:00:00Z'));
    expect(parseStoredConsent(JSON.stringify(old), now)).toBeNull();
  });

  it('survives blocked storage', () => {
    const storage = new ThrowingStorage();
    expect(writeConsent(createConsentChoice({}), storage)).toBe(false);
    expect(readConsent(storage)).toBeNull();
  });
});
