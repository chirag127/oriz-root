// Visitor-owned API keys (BYOK). Default: kept in memory only, gone when the tab closes.
// Optional: saved on this device, encrypted with AES-GCM under a non-extractable Web Crypto key
// that lives in IndexedDB next to the ciphertext. This stops the key from sitting in plain text in
// browser storage or a backup. It does not protect against someone using the same browser profile.
// Keys are never sent to oriz.in; only the provider host receives them.

export type ByokId = 'g4f' | 'openrouter' | 'gemini' | 'groq';

export const BYOK_IDS: readonly ByokId[] = ['g4f', 'openrouter', 'gemini', 'groq'];

export function isByokId(value: unknown): value is ByokId {
  return typeof value === 'string' && (BYOK_IDS as readonly string[]).includes(value);
}

export class MemoryKeyStore {
  private readonly keys = new Map<ByokId, string>();

  get(id: ByokId): string | undefined {
    return this.keys.get(id);
  }

  set(id: ByokId, secret: string): void {
    const trimmed = secret.trim();
    if (trimmed) this.keys.set(id, trimmed);
    else this.keys.delete(id);
  }

  delete(id: ByokId): void {
    this.keys.delete(id);
  }

  has(id: ByokId): boolean {
    return this.keys.has(id);
  }
}

export interface EncryptedSecret {
  readonly v: 1;
  readonly iv: Uint8Array<ArrayBuffer>;
  readonly data: ArrayBuffer;
}

export function createWrappingKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function encryptSecret(key: CryptoKey, secret: string): Promise<EncryptedSecret> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(secret));
  return { v: 1, iv, data };
}

export async function decryptSecret(key: CryptoKey, record: EncryptedSecret): Promise<string> {
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: record.iv }, key, record.data);
  return new TextDecoder().decode(plain);
}

export function isEncryptedSecret(value: unknown): value is EncryptedSecret {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as { v?: unknown; iv?: unknown; data?: unknown };
  return record.v === 1 && record.iv instanceof Uint8Array && record.data instanceof ArrayBuffer;
}

const DB_NAME = 'oriz-ai';
const STORE = 'secrets';
const WRAP_KEY_ID = '__wrapping-key__';

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

/** Encrypted key storage in IndexedDB. Browser only; `open()` returns null where unsupported. */
export class SavedKeys {
  private readonly db: IDBDatabase;

  private constructor(db: IDBDatabase) {
    this.db = db;
  }

  static async open(factory: IDBFactory | undefined = globalThis.indexedDB): Promise<SavedKeys | null> {
    if (!factory || !globalThis.crypto?.subtle) return null;
    const open = factory.open(DB_NAME, 1);
    open.onupgradeneeded = () => {
      if (!open.result.objectStoreNames.contains(STORE)) open.result.createObjectStore(STORE);
    };
    return new SavedKeys(await request(open));
  }

  private async read(key: string): Promise<unknown> {
    const tx = this.db.transaction(STORE, 'readonly');
    return request(tx.objectStore(STORE).get(key));
  }

  private async write(key: string, value: unknown): Promise<void> {
    const tx = this.db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, key);
    await transactionDone(tx);
  }

  private async wrappingKey(): Promise<CryptoKey> {
    const existing = await this.read(WRAP_KEY_ID);
    if (existing instanceof CryptoKey) return existing;
    const key = await createWrappingKey();
    await this.write(WRAP_KEY_ID, key);
    return key;
  }

  async save(id: ByokId, secret: string): Promise<void> {
    const key = await this.wrappingKey();
    await this.write(id, await encryptSecret(key, secret));
  }

  async remove(id: ByokId): Promise<void> {
    const tx = this.db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    await transactionDone(tx);
  }

  /** Returns the keys it could decrypt. Records that fail to decrypt are removed and listed. */
  async loadAll(): Promise<{ keys: Map<ByokId, string>; dropped: ByokId[] }> {
    const keys = new Map<ByokId, string>();
    const dropped: ByokId[] = [];
    const wrapping = await this.read(WRAP_KEY_ID);
    for (const id of BYOK_IDS) {
      const record = await this.read(id);
      if (record === undefined) continue;
      if (!(wrapping instanceof CryptoKey) || !isEncryptedSecret(record)) {
        dropped.push(id);
        await this.remove(id);
        continue;
      }
      try {
        keys.set(id, await decryptSecret(wrapping, record));
      } catch {
        dropped.push(id);
        await this.remove(id);
      }
    }
    return { keys, dropped };
  }
}
