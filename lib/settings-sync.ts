import type { SyncStatusInfo } from '@chirag127/sync';

/**
 * The old "Also sync my API keys" flag. Keys now always sync with the other settings (owner decision
 * ops-key-sync, 2026-12-11: "sync plain no opt out"), so the flag has no meaning and is removed once.
 */
export const LEGACY_SYNC_KEYS_STORAGE_KEY = 'oriz:sync-ai-keys';

/** Removes the stale opt-in flag. Blocked storage is ignored: the flag is never read again. */
export function clearLegacySyncKeysFlag(storage: Storage | undefined = safeLocal()): void {
  try {
    storage?.removeItem(LEGACY_SYNC_KEYS_STORAGE_KEY);
  } catch {
    // Blocked storage: nothing to clean up.
  }
}

function errorText(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  return 'unknown error';
}

/** The plain-words sync status line on the Account and sync card. */
export function syncStatusText(info: SyncStatusInfo | null, now: number = Date.now()): string {
  if (!info) return 'Connecting to your account...';
  switch (info.status) {
    case 'idle':
      return 'Synced. Your settings and keys are saved in your account.';
    case 'pending':
    case 'saving':
      return 'Saving your changes to your account...';
    case 'paused': {
      const until = info.pausedUntil && info.pausedUntil > now ? new Date(info.pausedUntil) : null;
      const when = until
        ? ` until ${until.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
        : '';
      return `Sync is paused${when} (daily free limit). Your settings still work on this device.`;
    }
    case 'error':
      return `Sync failed: ${errorText(info.error)}. Your settings still work on this device.`;
  }
}

function safeLocal(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}
