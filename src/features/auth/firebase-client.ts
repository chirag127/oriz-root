// Browser-only Firebase wrapper. Firebase is loaded on demand with dynamic imports,
// so visitors who never sign in download none of it.
//
// Sign-in uses a pop-up window opened from a click (a separate browser window, not an in-page
// modal). Redirect sign-in is only a fallback when the pop-up is blocked: with authDomain on
// firebaseapp.com, redirects break in browsers that partition third-party storage
// (https://firebase.google.com/docs/auth/web/redirect-best-practices), and a static site
// cannot proxy /__/auth/ without Worker code.

import type { Auth, AuthProvider, User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore/lite';
import type { FirebaseWebConfig } from './config';
import { authErrorCode } from './errors';
import { readLocalState, writeLocalState } from './local-store';
import {
  EMAIL_FOR_LINK_KEY,
  isPendingDelete,
  markAuthActive,
  readFlag,
  setPendingDelete,
  writeFlag,
} from './session-flags';
import {
  emptySyncState,
  mergeSyncStates,
  parseSyncState,
  sameSyncState,
  stateByteSize,
  SYNC_LIMITS,
  toRemoteDoc,
  type SyncState,
} from './sync-model';

type AuthModule = typeof import('firebase/auth');
type StoreModule = typeof import('firebase/firestore/lite');

interface FirebaseHandles {
  readonly auth: Auth;
  readonly db: Firestore;
  readonly authMod: AuthModule;
  readonly storeMod: StoreModule;
}

export type ProviderId = 'google' | 'github' | 'microsoft';

export interface SignedInUser {
  readonly uid: string;
  readonly label: string;
  readonly method: string;
}

export type SyncResult =
  | { readonly status: 'synced'; readonly state: SyncState; readonly at: number; readonly dirty: boolean }
  | { readonly status: 'signed-out' }
  | { readonly status: 'paused' };

export const USERS_COLLECTION = 'users';

let handles: Promise<FirebaseHandles> | null = null;

export function loadFirebase(config: FirebaseWebConfig): Promise<FirebaseHandles> {
  handles ??= (async () => {
    const [appMod, authMod, storeMod] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
      import('firebase/firestore/lite'),
    ]);
    const app = appMod.getApps()[0] ?? appMod.initializeApp({ ...config });
    return { auth: authMod.getAuth(app), db: storeMod.getFirestore(app), authMod, storeMod };
  })();
  return handles;
}

function makeProvider(authMod: AuthModule, id: ProviderId): AuthProvider {
  switch (id) {
    case 'google': {
      const provider = new authMod.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      return provider;
    }
    case 'github':
      return new authMod.GithubAuthProvider();
    case 'microsoft': {
      const provider = new authMod.OAuthProvider('microsoft.com');
      provider.setCustomParameters({ prompt: 'select_account' });
      return provider;
    }
  }
}

const PROVIDER_LABELS: Readonly<Record<string, string>> = {
  'google.com': 'Google',
  'github.com': 'GitHub',
  'microsoft.com': 'Microsoft',
  password: 'email link',
  emailLink: 'email link',
};

function providerIdFromFirebase(firebaseId: string | undefined): ProviderId | null {
  if (firebaseId === 'google.com') return 'google';
  if (firebaseId === 'github.com') return 'github';
  if (firebaseId === 'microsoft.com') return 'microsoft';
  return null;
}

function toSignedInUser(user: User): SignedInUser {
  const firebaseId = user.providerData[0]?.providerId ?? 'password';
  return {
    uid: user.uid,
    label: user.email ?? user.displayName ?? 'your account',
    method: PROVIDER_LABELS[firebaseId] ?? firebaseId,
  };
}

export async function signInWithProvider(config: FirebaseWebConfig, id: ProviderId): Promise<void> {
  const { auth, authMod } = await loadFirebase(config);
  const provider = makeProvider(authMod, id);
  try {
    await authMod.signInWithPopup(auth, provider);
  } catch (error) {
    if (authErrorCode(error) === 'auth/popup-blocked') {
      markAuthActive(true);
      await authMod.signInWithRedirect(auth, provider);
      return;
    }
    throw error;
  }
  markAuthActive(true);
}

/** Finishes a redirect sign-in after the page loads again. */
export async function completeRedirect(config: FirebaseWebConfig): Promise<boolean> {
  const { auth, authMod } = await loadFirebase(config);
  const result = await authMod.getRedirectResult(auth);
  if (result) markAuthActive(true);
  return result !== null;
}

/** Sends a one-time sign-in link. Spark plan: 5 email-link sign-ins a day (firebase.google.com/docs/auth/limits). */
export async function sendEmailLink(config: FirebaseWebConfig, email: string, returnUrl: string): Promise<void> {
  const { auth, authMod } = await loadFirebase(config);
  await authMod.sendSignInLinkToEmail(auth, email, { url: returnUrl, handleCodeInApp: true });
  writeFlag(EMAIL_FOR_LINK_KEY, email);
}

export function looksLikeEmailLink(href: string): boolean {
  try {
    const url = new URL(href);
    return url.searchParams.has('oobCode') && url.searchParams.get('mode') === 'signIn';
  } catch {
    return false;
  }
}

/**
 * Completes sign-in when the page was opened from an email link.
 * Returns 'needs-email' when the link was opened on another device and the email is unknown.
 */
export async function completeEmailLink(
  config: FirebaseWebConfig,
  href: string,
  email?: string,
): Promise<'none' | 'needs-email' | 'signed-in'> {
  if (!looksLikeEmailLink(href)) return 'none';
  const { auth, authMod } = await loadFirebase(config);
  if (!authMod.isSignInWithEmailLink(auth, href)) return 'none';
  const address = email ?? readFlag(EMAIL_FOR_LINK_KEY);
  if (!address) return 'needs-email';
  await authMod.signInWithEmailLink(auth, address, href);
  writeFlag(EMAIL_FOR_LINK_KEY, null);
  markAuthActive(true);
  return 'signed-in';
}

export async function watchUser(
  config: FirebaseWebConfig,
  callback: (user: SignedInUser | null) => void,
): Promise<() => void> {
  const { auth, authMod } = await loadFirebase(config);
  return authMod.onAuthStateChanged(auth, user => callback(user ? toSignedInUser(user) : null));
}

/**
 * Merges this device's items with the synced copy inside a Firestore transaction,
 * writes the result to both places, and reports whether local changes arrived meanwhile.
 */
export async function syncNow(config: FirebaseWebConfig): Promise<SyncResult> {
  if (isPendingDelete()) return { status: 'paused' };
  const { auth, db, storeMod } = await loadFirebase(config);
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return { status: 'signed-out' };
  const ref = storeMod.doc(db, USERS_COLLECTION, user.uid);
  const merged = await storeMod.runTransaction(db, async transaction => {
    const now = Date.now();
    const snapshot = await transaction.get(ref);
    const remote = snapshot.exists() ? parseSyncState(snapshot.data(), now) : emptySyncState();
    const next = mergeSyncStates(readLocalState({ now }), remote, now);
    if (stateByteSize(next) > SYNC_LIMITS.maxBytes) {
      throw new Error('Saved items are too large to sync.');
    }
    if (!snapshot.exists() || !sameSyncState(next, remote)) {
      transaction.set(ref, toRemoteDoc(next, now));
    }
    return next;
  });
  const at = Date.now();
  // Keep any change made on this device while the transaction ran.
  const final = mergeSyncStates(readLocalState({ now: at }), merged, at);
  writeLocalState(final, { emit: false });
  return { status: 'synced', state: final, at, dirty: !sameSyncState(final, merged) };
}

export async function signOutUser(config: FirebaseWebConfig): Promise<void> {
  const { auth, authMod } = await loadFirebase(config);
  await authMod.signOut(auth);
  markAuthActive(false);
}

export type DeleteResult = 'deleted' | 'signed-out' | 'needs-recent-login';

/**
 * Deletes the synced document, then the Firebase Auth user.
 * Local items are left alone; the caller clears them if the visitor asked.
 */
export async function deleteCloudData(config: FirebaseWebConfig): Promise<DeleteResult> {
  const { auth, db, authMod, storeMod } = await loadFirebase(config);
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return 'signed-out';
  setPendingDelete(true);
  await storeMod.deleteDoc(storeMod.doc(db, USERS_COLLECTION, user.uid));
  try {
    await authMod.deleteUser(user);
  } catch (error) {
    if (authErrorCode(error) !== 'auth/requires-recent-login') throw error;
    const providerId = providerIdFromFirebase(user.providerData[0]?.providerId);
    if (!providerId) {
      // Email-link users must open a fresh link; sync stays paused until they finish.
      await authMod.signOut(auth);
      markAuthActive(false);
      return 'needs-recent-login';
    }
    await authMod.reauthenticateWithPopup(user, makeProvider(authMod, providerId));
    await authMod.deleteUser(user);
  }
  setPendingDelete(false);
  markAuthActive(false);
  return 'deleted';
}
