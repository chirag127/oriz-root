'use client';

import { AccountPanel, AuthProvider, useOptionalUser } from '@chirag127/auth/react';
import { type ReactNode, useEffect } from 'react';
import { getAiStore } from '@/lib/ai-store';
import { PUBLIC_ENV, readFirebaseConfig } from '@/lib/env';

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
      stop = getAiStore().connectSync(sync);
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
  return (
    <AccountPanel
      turnstileSiteKey={PUBLIC_ENV.turnstileSiteKey}
      emailLinkEndpoint={PUBLIC_ENV.authEmailEndpoint}
      title="Sign in to sync"
      description="Optional. Signing in syncs your AI settings and saved items across your devices."
    />
  );
}
