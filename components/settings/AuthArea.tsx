'use client';

import { AccountPanel, AuthProvider, useOptionalUser } from '@chirag127/auth/react';
import type { SyncStatusInfo } from '@chirag127/sync';
import { type ReactNode, useEffect, useSyncExternalStore } from 'react';
import { getAiStore } from '@/lib/ai-store';
import { PUBLIC_ENV, readFirebaseConfig } from '@/lib/env';
import { clearLegacySyncKeysFlag, syncStatusText } from '@/lib/settings-sync';

const FIREBASE_CONFIG = readFirebaseConfig();

/** The one-line note on the Account and sync card (owner decision ops-key-sync: keys sync, no opt-out). */
export const KEY_SYNC_NOTE =
  'Your settings, including your AI API keys, sync to your own account when you sign in. Only you can read them.';

// The live sync status for this tab, shared by SyncBridge (writer) and AccountCard (reader).
let status: SyncStatusInfo | null = null;
const listeners = new Set<() => void>();
function setStatus(next: SyncStatusInfo | null) {
  status = next;
  for (const l of listeners) l();
}
const subscribeStatus = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const getStatus = () => status;
const getServerStatus = () => null;

/** Wraps a settings page in the Firebase auth context when this build has a Firebase web config. */
export function AuthArea({ children }: { readonly children: ReactNode }) {
  if (!FIREBASE_CONFIG) return <>{children}</>;
  return (
    <AuthProvider firebaseConfig={FIREBASE_CONFIG}>
      <SyncBridge />
      {children}
    </AuthProvider>
  );
}

/** When the visitor is signed in, sync the AI settings (order, switches, keys, models) to their own Firestore doc. */
function SyncBridge() {
  const ctx = useOptionalUser();
  const uid = ctx?.user?.uid;
  useEffect(() => {
    clearLegacySyncKeysFlag();
  }, []);
  useEffect(() => {
    if (!uid) return;
    let live = true;
    let stop: (() => void) | undefined;
    let stopStatus: (() => void) | undefined;
    setStatus(null);
    void (async () => {
      const [{ getFirebaseAuth }, { createFirestoreSyncStore }] = await Promise.all([
        import('@chirag127/auth'),
        import('@chirag127/sync/firestore'),
      ]);
      const auth = await getFirebaseAuth();
      if (!live) return;
      const sync = createFirestoreSyncStore({ uid, app: auth.app });
      setStatus(sync.status);
      stopStatus = sync.onStatus(setStatus);
      // Plain sync, as the owner chose: the whole settings document, API keys included, no opt-out.
      stop = getAiStore().connectSync(sync);
    })().catch((error: unknown) => {
      console.error('AI settings sync failed to start', error);
      if (live) setStatus({ status: 'error', pending: 0, error });
    });
    return () => {
      live = false;
      stop?.();
      stopStatus?.();
      setStatus(null);
    };
  }, [uid]);
  return null;
}

function SyncStatusLine() {
  const info = useSyncExternalStore(subscribeStatus, getStatus, getServerStatus);
  const failed = info?.status === 'error';
  return (
    <p
      role={failed ? 'alert' : 'status'}
      className={`text-sm leading-normal ${failed ? 'text-destructive' : 'text-muted-foreground'}`}
    >
      {syncStatusText(info)}
    </p>
  );
}

export function AccountCard() {
  const ctx = useOptionalUser();
  if (!ctx) {
    return (
      <div className="space-y-2 rounded-xl border bg-card p-5">
        <p className="text-base">
          Sign-in is not set up on this build. Everything still works without an account; your settings stay
          in this browser.
        </p>
        <p className="text-sm leading-normal text-muted-foreground">{KEY_SYNC_NOTE}</p>
      </div>
    );
  }
  // The email link needs the oriz-auth Worker and a Turnstile site key. Until both are set, offer Google only,
  // so the "Other options" form never loads Turnstile with an empty key.
  const emailLinkReady = Boolean(PUBLIC_ENV.turnstileSiteKey && PUBLIC_ENV.authEmailEndpoint);
  return (
    <div className={emailLinkReady ? 'space-y-3' : 'space-y-3 [&_details]:hidden'}>
      <AccountPanel
        className="max-w-none"
        turnstileSiteKey={PUBLIC_ENV.turnstileSiteKey}
        emailLinkEndpoint={PUBLIC_ENV.authEmailEndpoint}
        title="Sign in to sync"
        description="Optional. Signing in syncs your settings, AI keys and saved items across your devices."
      />
      {ctx.user && <SyncStatusLine />}
      <p className="text-sm leading-normal text-muted-foreground">{KEY_SYNC_NOTE}</p>
    </div>
  );
}
