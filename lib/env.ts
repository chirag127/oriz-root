// Client-safe public env helpers. Next.js only inlines literal process.env.NEXT_PUBLIC_* accesses.
import { type FirebaseConfig, firebaseConfigFromEnv } from '@chirag127/auth';

export function readFirebaseConfig(): FirebaseConfig | null {
  try {
    return firebaseConfigFromEnv({
      NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
      NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    });
  } catch {
    return null;
  }
}

export const PUBLIC_ENV = {
  cfBeaconToken: process.env.NEXT_PUBLIC_CF_BEACON_TOKEN?.trim() || undefined,
  gaId: process.env.NEXT_PUBLIC_GA_ID?.trim() || undefined,
  clarityId: process.env.NEXT_PUBLIC_CLARITY_ID?.trim() || undefined,
  posthogKey: process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim() || undefined,
  posthogHost: process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || 'https://us.i.posthog.com',
  adsEnabled: process.env.NEXT_PUBLIC_ADS_ENABLED,
  adsenseClient: process.env.NEXT_PUBLIC_ADSENSE_CLIENT?.trim() || undefined,
  turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || '',
  authEmailEndpoint: process.env.NEXT_PUBLIC_AUTH_EMAIL_ENDPOINT?.trim() || '',
  // Sentry DSN is public by design. Reporting starts only after analytics consent.
  sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() || undefined,
  sentryRelease: process.env.NEXT_PUBLIC_SENTRY_RELEASE?.trim() || undefined,
} as const;
