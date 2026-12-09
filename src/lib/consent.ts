export interface ConsentChoice {
  readonly version: number;
  readonly updatedAt: string;
  readonly analytics: boolean;
  readonly behaviour: boolean;
  readonly surveys: boolean;
  readonly adsOptOut: boolean;
}

export interface AnalyticsConfig {
  readonly gaId?: string;
  readonly clarityId?: string;
  readonly posthogKey?: string;
  readonly posthogHost?: string;
}

export const CONSENT_STORAGE_KEY = 'oriz_consent_v1';
export const CONSENT_VERSION = 1;
export const CONSENT_MAX_AGE_DAYS = 180;

export function createConsentChoice(
  partial: Partial<Omit<ConsentChoice, 'version' | 'updatedAt'>>,
  now: Date = new Date(),
): ConsentChoice {
  return {
    version: CONSENT_VERSION,
    updatedAt: now.toISOString(),
    analytics: Boolean(partial.analytics),
    behaviour: Boolean(partial.behaviour),
    surveys: Boolean(partial.surveys),
    adsOptOut: Boolean(partial.adsOptOut),
  };
}

export function isConsentExpired(choice: ConsentChoice, now: Date = new Date()): boolean {
  if (choice.version !== CONSENT_VERSION) {
    return true;
  }
  const timestamp = Date.parse(choice.updatedAt);
  if (Number.isNaN(timestamp)) {
    return true;
  }
  const ageMs = now.getTime() - timestamp;
  return ageMs > CONSENT_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
}

export function parseStoredConsent(raw: string | null, now: Date = new Date()): ConsentChoice | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<ConsentChoice>;
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      typeof parsed.version !== 'number' ||
      typeof parsed.updatedAt !== 'string'
    ) {
      return null;
    }
    const choice: ConsentChoice = {
      version: parsed.version,
      updatedAt: parsed.updatedAt,
      analytics: Boolean(parsed.analytics),
      behaviour: Boolean(parsed.behaviour),
      surveys: Boolean(parsed.surveys),
      adsOptOut: Boolean(parsed.adsOptOut),
    };
    return isConsentExpired(choice, now) ? null : choice;
  } catch {
    return null;
  }
}

export function readConsent(storage: Storage | undefined = getSafeStorage()): ConsentChoice | null {
  if (!storage) {
    return null;
  }
  try {
    return parseStoredConsent(storage.getItem(CONSENT_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function writeConsent(choice: ConsentChoice, storage: Storage | undefined = getSafeStorage()): boolean {
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(choice));
    return true;
  } catch {
    return false;
  }
}

export function hasGlobalPrivacyControl(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.globalPrivacyControl === true;
}

function getSafeStorage(): Storage | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

type GtagFn = (...args: unknown[]) => void;
type ClarityFn = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: GtagFn;
    clarity?: ClarityFn;
    __orizGaLoaded?: boolean;
    __orizClarityLoaded?: boolean;
    __orizPosthogLoaded?: boolean;
  }
}

function clearCookiesByPrefix(prefixes: readonly string[]): void {
  if (typeof document === 'undefined') {
    return;
  }
  const cookies = document.cookie.split(';');
  const host = typeof location !== 'undefined' ? location.hostname : '';
  const domains = host ? ['', `; domain=${host}`, `; domain=.${host}`] : [''];
  for (const raw of cookies) {
    const name = raw.split('=')[0]?.trim();
    if (!name) continue;
    if (prefixes.some(prefix => name.startsWith(prefix))) {
      for (const domainAttr of domains) {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domainAttr}`;
      }
    }
  }
}

function loadScriptOnce(src: string, id: string): void {
  if (typeof document === 'undefined' || document.getElementById(id)) {
    return;
  }
  const script = document.createElement('script');
  script.id = id;
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

export function applyConsentToAnalytics(choice: ConsentChoice, config: AnalyticsConfig): void {
  if (typeof window === 'undefined') {
    return;
  }

  // GA4 (Consent Mode v2): load script and grant analytics_storage only after consent.
  if (config.gaId) {
    if (choice.analytics) {
      window.dataLayer = window.dataLayer || [];
      // gtag.js reads the `arguments` object, not a plain array, so keep the classic stub shape.
      window.gtag =
        window.gtag ||
        function gtag() {
          // eslint-disable-next-line prefer-rest-params
          window.dataLayer?.push(arguments);
        };
      if (!window.__orizGaLoaded) {
        window.__orizGaLoaded = true;
        loadScriptOnce(
          `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(config.gaId)}`,
          'oriz-ga4-script',
        );
        window.gtag('js', new Date());
        window.gtag('config', config.gaId, { anonymize_ip: true });
      }
      window.gtag('consent', 'update', {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      });
    } else {
      window.gtag?.('consent', 'update', {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      });
      clearCookiesByPrefix(['_ga', '_gid', '_gat']);
    }
  }

  // Microsoft Clarity (consentv2): load only after behaviour consent.
  if (config.clarityId) {
    if (choice.behaviour) {
      if (!window.__orizClarityLoaded) {
        window.__orizClarityLoaded = true;
        const w = window as Window & {
          clarity?: ClarityFn & { q?: unknown[] };
        };
        if (!w.clarity) {
          const stub = ((...args: unknown[]) => {
            (stub.q = stub.q || []).push(args);
          }) as ClarityFn & { q?: unknown[] };
          w.clarity = stub;
        }
        loadScriptOnce(`https://www.clarity.ms/tag/${encodeURIComponent(config.clarityId)}`, 'oriz-clarity-script');
      }
      window.clarity?.('consentv2', {
        ad_Storage: 'denied',
        analytics_Storage: 'granted',
      });
    } else {
      window.clarity?.('consent', false);
      clearCookiesByPrefix(['_clck', '_clsk']);
    }
  }

  // PostHog (including surveys): load dynamically only after consent.
  if (config.posthogKey) {
    if (choice.surveys || choice.analytics) {
      if (!window.__orizPosthogLoaded) {
        window.__orizPosthogLoaded = true;
        void import('posthog-js')
          .then(({ default: posthog }) => {
            posthog.init(config.posthogKey!, {
              api_host: config.posthogHost || 'https://us.i.posthog.com',
              person_profiles: 'identified_only',
              capture_pageview: true,
              disable_session_recording: true,
            });
          })
          .catch(() => {
            window.__orizPosthogLoaded = false;
          });
      }
    } else if (window.__orizPosthogLoaded) {
      void import('posthog-js')
        .then(({ default: posthog }) => {
          posthog.opt_out_capturing();
          posthog.reset();
        })
        .catch(() => undefined);
      clearCookiesByPrefix(['ph_']);
    }
  }
}
