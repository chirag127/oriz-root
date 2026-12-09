// Small localStorage flags with no Firebase import, so every page can read them cheaply.

export const AUTH_ACTIVE_KEY = 'oriz:auth:active';
export const EMAIL_FOR_LINK_KEY = 'oriz:auth:email-for-link';
export const PENDING_DELETE_KEY = 'oriz:auth:pending-delete';

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function readFlag(key: string): string | null {
  try {
    return storage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writeFlag(key: string, value: string | null): void {
  try {
    const s = storage();
    if (!s) return;
    if (value === null) s.removeItem(key);
    else s.setItem(key, value);
  } catch {
    // Blocked storage: sign-in still works for this page view; nothing else to do.
  }
}

/** True when this browser signed in before, so background sync should load Firebase. */
export function isAuthActive(): boolean {
  return readFlag(AUTH_ACTIVE_KEY) === '1';
}

export function markAuthActive(active: boolean): void {
  writeFlag(AUTH_ACTIVE_KEY, active ? '1' : null);
}

/** Set while a cloud delete is unfinished, so sync does not upload the data again. */
export function isPendingDelete(): boolean {
  return readFlag(PENDING_DELETE_KEY) === '1';
}

export function setPendingDelete(pending: boolean): void {
  writeFlag(PENDING_DELETE_KEY, pending ? '1' : null);
}
