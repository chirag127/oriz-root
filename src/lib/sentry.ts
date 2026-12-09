let sentryInitStarted = false;

export function initSentryLazy(dsn: string | undefined): void {
  if (!dsn || typeof window === 'undefined' || sentryInitStarted) {
    return;
  }

  const start = (): void => {
    if (sentryInitStarted) {
      return;
    }
    sentryInitStarted = true;
    void import('@sentry/browser')
      .then(Sentry => {
        Sentry.init({
          dsn,
          // Sentry 11 replaced sendDefaultPii with dataCollection; collect no user data.
          dataCollection: {
            userInfo: false,
            cookies: false,
            httpHeaders: false,
            httpBodies: [],
            urlQueryParams: false,
          },
          tracesSampleRate: 0,
        });
      })
      .catch(() => {
        sentryInitStarted = false;
      });
  };

  window.addEventListener('error', start, { once: true });
  window.addEventListener('unhandledrejection', start, { once: true });

  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(start, { timeout: 4000 });
  } else {
    globalThis.setTimeout(start, 2500);
  }
}
