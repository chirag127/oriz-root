// Firebase web config from PUBLIC_FIREBASE_* env values. The web config is public by design
// (https://firebase.google.com/docs/projects/api-keys); access is enforced by firestore.rules.

export interface FirebaseWebConfig {
  readonly apiKey: string;
  readonly authDomain: string;
  readonly projectId: string;
  readonly appId: string;
  readonly storageBucket?: string;
  readonly messagingSenderId?: string;
}

export interface FirebaseEnv {
  readonly PUBLIC_FIREBASE_API_KEY?: string;
  readonly PUBLIC_FIREBASE_AUTH_DOMAIN?: string;
  readonly PUBLIC_FIREBASE_PROJECT_ID?: string;
  readonly PUBLIC_FIREBASE_APP_ID?: string;
  readonly PUBLIC_FIREBASE_STORAGE_BUCKET?: string;
  readonly PUBLIC_FIREBASE_MESSAGING_SENDER_ID?: string;
}

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/** Returns null unless every required value is set, so sign-in stays hidden. */
export function firebaseConfigFromEnv(env: FirebaseEnv): FirebaseWebConfig | null {
  const apiKey = clean(env.PUBLIC_FIREBASE_API_KEY);
  const authDomain = clean(env.PUBLIC_FIREBASE_AUTH_DOMAIN);
  const projectId = clean(env.PUBLIC_FIREBASE_PROJECT_ID);
  const appId = clean(env.PUBLIC_FIREBASE_APP_ID);
  if (!apiKey || !authDomain || !projectId || !appId) return null;
  const storageBucket = clean(env.PUBLIC_FIREBASE_STORAGE_BUCKET);
  const messagingSenderId = clean(env.PUBLIC_FIREBASE_MESSAGING_SENDER_ID);
  return {
    apiKey,
    authDomain,
    projectId,
    appId,
    ...(storageBucket ? { storageBucket } : {}),
    ...(messagingSenderId ? { messagingSenderId } : {}),
  };
}

export function isAuthConfigured(env: FirebaseEnv): boolean {
  return firebaseConfigFromEnv(env) !== null;
}
