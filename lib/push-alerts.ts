// Opt-in web push alerts (Firebase Cloud Messaging, free on the Spark plan).
// Nothing here runs on page load. The browser permission prompt appears only after the visitor presses
// "Get alerts", and Firebase loads only after that prompt is answered with "Allow".
// A signed-in visitor's token is saved under users/{uid}/push/{token}. The push-test workflow
// (scripts/push-send.ts) subscribes saved tokens to the chosen topics before it sends.
import type { FirebaseApp } from 'firebase/app';

export const PUSH_TOPICS = [
  { id: 'new-guides', label: 'New guides' },
  { id: 'new-tools', label: 'New tools' },
] as const;

export type PushTopic = (typeof PUSH_TOPICS)[number]['id'];

/** Static file in public/. The scope matches no page, so the worker only receives pushes. */
export const PUSH_SW_PATH = '/firebase-messaging-sw.js';
export const PUSH_SW_SCOPE = '/firebase-cloud-messaging-push-scope';
/** localStorage key with the token, owner uid and topics of this browser's alerts. */
export const PUSH_STATE_KEY = 'oriz:push';

export interface PushState {
  token: string;
  uid: string;
  topics: PushTopic[];
}

export interface PushDeps {
  requestPermission(): Promise<NotificationPermission>;
  getToken(vapidKey: string | undefined): Promise<string>;
  deleteToken(): Promise<void>;
  saveToken(uid: string, token: string, topics: readonly PushTopic[]): Promise<void>;
  removeToken(uid: string, token: string): Promise<void>;
}

export type EnableResult =
  | { ok: true; state: PushState }
  | { ok: false; reason: 'denied' | 'dismissed' | 'no-topics' };

const TOPIC_IDS: ReadonlySet<string> = new Set(PUSH_TOPICS.map((t) => t.id));

export function isPushTopic(value: unknown): value is PushTopic {
  return typeof value === 'string' && TOPIC_IDS.has(value);
}

/** Cheap feature check with no Firebase. iOS Safari has push only for sites added to the Home Screen. */
export function pushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'PushManager' in window &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator
  );
}

/**
 * Asks for permission (first, so the call stays inside the click for Safari), gets an FCM token
 * and saves it to the visitor's account.
 */
export async function enableAlerts(
  deps: PushDeps,
  options: { uid: string; topics: readonly PushTopic[]; vapidKey?: string; storage?: Storage },
): Promise<EnableResult> {
  const topics = options.topics.filter(isPushTopic);
  if (topics.length === 0) return { ok: false, reason: 'no-topics' };
  const permission = await deps.requestPermission();
  if (permission === 'denied') return { ok: false, reason: 'denied' };
  if (permission !== 'granted') return { ok: false, reason: 'dismissed' };
  const token = await deps.getToken(options.vapidKey?.trim() || undefined);
  await deps.saveToken(options.uid, token, topics);
  const state: PushState = { token, uid: options.uid, topics: [...topics] };
  writePushState(state, options.storage);
  return { ok: true, state };
}

/**
 * Turns alerts off. The account copy is removed when its owner is signed in; the FCM token is always deleted,
 * so topic sends stop reaching this browser and the workflow prunes any copy it still finds.
 */
export async function disableAlerts(
  deps: PushDeps,
  state: PushState,
  options: { currentUid: string | null; storage?: Storage },
): Promise<void> {
  if (options.currentUid === state.uid) await deps.removeToken(state.uid, state.token);
  await deps.deleteToken();
  writePushState(null, options.storage);
}

export function readPushState(storage: Storage | undefined = safeLocal()): PushState | null {
  try {
    const raw = storage?.getItem(PUSH_STATE_KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { token, uid, topics } = value as Record<string, unknown>;
    if (typeof token !== 'string' || typeof uid !== 'string' || !Array.isArray(topics)) return null;
    return { token, uid, topics: topics.filter(isPushTopic) };
  } catch {
    return null;
  }
}

export function writePushState(state: PushState | null, storage: Storage | undefined = safeLocal()): void {
  try {
    if (state) storage?.setItem(PUSH_STATE_KEY, JSON.stringify(state));
    else storage?.removeItem(PUSH_STATE_KEY);
  } catch {
    // Blocked storage: the switch shows "off" on the next visit, and turning it on again reuses the token.
  }
}

/** Real browser dependencies. `getApp` is awaited only after the permission prompt. */
export function browserPushDeps(getApp: () => Promise<FirebaseApp>): PushDeps {
  const messaging = async () => {
    const [mod, app] = await Promise.all([import('firebase/messaging'), getApp()]);
    return { mod, messaging: mod.getMessaging(app) };
  };
  const firestore = async () => {
    const [mod, app] = await Promise.all([import('firebase/firestore'), getApp()]);
    return { mod, db: mod.getFirestore(app) };
  };
  return {
    requestPermission: () => Notification.requestPermission(),
    async getToken(vapidKey) {
      const { mod, messaging: m } = await messaging();
      if (!(await mod.isSupported())) throw new Error('This browser cannot receive push alerts.');
      // The SDK registers PUSH_SW_PATH with PUSH_SW_SCOPE (its defaults) and waits until it is active.
      // Without a project VAPID key the SDK uses its default key.
      return mod.getToken(m, vapidKey ? { vapidKey } : {});
    },
    async deleteToken() {
      const { mod, messaging: m } = await messaging();
      await mod.deleteToken(m);
      const registration = await navigator.serviceWorker.getRegistration(PUSH_SW_SCOPE);
      await registration?.unregister();
    },
    async saveToken(uid, token, topics) {
      const { mod, db } = await firestore();
      await mod.setDoc(mod.doc(db, 'users', uid, 'push', token), {
        token,
        topics: [...topics],
        createdAt: mod.serverTimestamp(),
      });
    },
    async removeToken(uid, token) {
      const { mod, db } = await firestore();
      await mod.deleteDoc(mod.doc(db, 'users', uid, 'push', token));
    },
  };
}

function safeLocal(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}
