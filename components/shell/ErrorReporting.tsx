'use client';

// Sentry error reporting, only after the visitor accepts analytics. The reporter is a separate chunk
// loaded with a dynamic import, so pages carry no extra bytes until consent. No SDK, no replay, no IP.
import { useConsent } from '@chirag127/consent';
import { useEffect } from 'react';
import { PUBLIC_ENV } from '@/lib/env';

export function ErrorReporting() {
  const { choice } = useConsent();
  const allowed = Boolean(choice?.analytics);
  useEffect(() => {
    const dsn = PUBLIC_ENV.sentryDsn;
    if (!allowed || !dsn) {
      return;
    }
    let stop: (() => void) | undefined;
    let cancelled = false;
    import('@chirag127/errors')
      .then(({ startErrorReporting }) => {
        if (cancelled) {
          return;
        }
        stop = startErrorReporting({
          dsn,
          sampleRate: 0.1,
          maxEvents: 5,
          release: PUBLIC_ENV.sentryRelease,
          environment: 'production',
          tags: { site: 'oriz-in' },
        }).stop;
      })
      .catch(() => {
        // The chunk failed to load (offline or blocked). Error reporting is optional.
      });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [allowed]);

  return null;
}
