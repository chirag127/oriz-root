'use client';

import { AccountPanel, AuthProvider, useOptionalUser } from '@chirag127/auth/react';
import { type ReactNode, useEffect, useId, useState } from 'react';
import { getAiStore } from '@/lib/ai-store';
import { PUBLIC_ENV, readFirebaseConfig } from '@/lib/env';
import { readSyncKeys, withKeyPolicy, writeSyncKeys } from '@/lib/settings-sync';

const FIREBASE_CONFIG = readFirebaseConfig();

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
    if (!uid) return;
    let live = true;
    let stop: (() => void) | undefined;
    void (async () => {
      const [{ getFirebaseAuth }, { createFirestoreSyncStore }] = await Promise.all([
        import('@chirag127/auth'),
        import('@chirag127/sync/firestore'),
      ]);
      const auth = await getFirebaseAuth();
      if (!live) return;
      const sync = createFirestoreSyncStore({ uid, app: auth.app });
      const store = getAiStore();
      // Plain sync, as the owner chose. API keys go to the account only when the visitor ticks the box.
      stop = store.connectSync(
        withKeyPolicy(sync, { includeKeys: readSyncKeys, localKeys: () => store.get().keys }),
      );
    })().catch((error: unknown) => {
      console.error('AI settings sync failed to start', error);
    });
    return () => {
      live = false;
      stop?.();
    };
  }, [uid]);
  return null;
}

export function AccountCard() {
  const ctx = useOptionalUser();
  if (!ctx) {
    return (
      <div className="rounded-xl border border-dashed bg-card p-5 text-sm text-muted-foreground">
        Sign-in is not set up on this build. Everything still works without an account; your settings stay in
        this browser.
      </div>
    );
  }
  // The email link needs the oriz-auth Worker and a Turnstile site key. Until both are set, offer Google only,
  // so the "Other options" form never loads Turnstile with an empty key.
  const emailLinkReady = Boolean(PUBLIC_ENV.turnstileSiteKey && PUBLIC_ENV.authEmailEndpoint);
  return (
    <div className={emailLinkReady ? 'space-y-3' : 'space-y-3 [&_details]:hidden'}>
      <AccountPanel
        turnstileSiteKey={PUBLIC_ENV.turnstileSiteKey}
        emailLinkEndpoint={PUBLIC_ENV.authEmailEndpoint}
        title="Sign in to sync"
        description="Optional. Signing in syncs your AI settings and saved items across your devices."
      />
      {ctx.user && <SyncKeysToggle />}
    </div>
  );
}

/** Off by default: API keys stay on this device unless the visitor ticks the box. */
function SyncKeysToggle() {
  const id = useId();
  const [on, setOn] = useState(false);
  useEffect(() => setOn(readSyncKeys()), []);
  const change = (next: boolean) => {
    setOn(next);
    writeSyncKeys(next);
    // Push once now, so the account copy gains or drops the keys at once.
    getAiStore().update({});
  };
  return (
    <div className="flex max-w-sm items-start gap-3 rounded-xl border bg-card p-4 text-sm">
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 size-4"
        checked={on}
        onChange={(e) => change(e.target.checked)}
      />
      <div>
        <label htmlFor={id} className="font-medium">
          Also sync my API keys
        </label>
        <p className="text-muted-foreground">
          Off by default. When on, your own AI keys are saved in your account in plain text, readable only by
          you.
        </p>
      </div>
    </div>
  );
}
