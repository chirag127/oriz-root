// Runs sync while a visitor is signed in: once when the user is known, then a short while
// after each local change (debounced). Safe to start more than once per page.

import type { FirebaseWebConfig } from './config';
import { describeAuthError } from './errors';
import { syncNow, watchUser, type SignedInUser, type SyncResult } from './firebase-client';
import { SYNC_CHANGE_EVENT } from './local-store';
import { markAuthActive } from './session-flags';

export type SyncEvent = SyncResult | { readonly status: 'error'; readonly message: string };

const DEBOUNCE_MS = 2_000;
const syncListeners = new Set<(event: SyncEvent) => void>();
const userListeners = new Set<(user: SignedInUser | null) => void>();

let started: Promise<void> | null = null;
let activeConfig: FirebaseWebConfig | null = null;
let signedIn = false;
let running = false;
let rerun = false;
let timer: ReturnType<typeof setTimeout> | undefined;

function notify(event: SyncEvent): void {
  for (const listener of syncListeners) listener(event);
}

async function run(): Promise<void> {
  if (!activeConfig || !signedIn) return;
  if (running) {
    rerun = true;
    return;
  }
  running = true;
  try {
    const result = await syncNow(activeConfig);
    if (result.status === 'signed-out') markAuthActive(false);
    if (result.status === 'synced' && result.dirty) rerun = true;
    notify(result);
  } catch (error) {
    notify({ status: 'error', message: describeAuthError(error) });
  } finally {
    running = false;
    if (rerun) {
      rerun = false;
      schedule();
    }
  }
}

function schedule(): void {
  if (!signedIn) return;
  clearTimeout(timer);
  timer = setTimeout(() => void run(), DEBOUNCE_MS);
}

export function addSyncListener(listener: (event: SyncEvent) => void): () => void {
  syncListeners.add(listener);
  return () => syncListeners.delete(listener);
}

export function addUserListener(listener: (user: SignedInUser | null) => void): () => void {
  userListeners.add(listener);
  return () => userListeners.delete(listener);
}

/** Syncs immediately (for a "Sync now" button). */
export function requestSync(): Promise<void> {
  clearTimeout(timer);
  return run();
}

export function startBackgroundSync(config: FirebaseWebConfig): Promise<void> {
  started ??= (async () => {
    activeConfig = config;
    await watchUser(config, user => {
      signedIn = user !== null;
      markAuthActive(signedIn);
      for (const listener of userListeners) listener(user);
      if (signedIn) void run();
    });
    window.addEventListener(SYNC_CHANGE_EVENT, schedule);
  })();
  return started;
}
