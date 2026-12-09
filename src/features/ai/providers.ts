// Provider list for the Oriz AI chat. No site-owned key, no proxy, no OpenAI-direct option.
//
// gpt4free: the g4f.dev JS client (https://g4f.dev/dist/js/client.js) is not bundled. It is
// unversioned and its 429 wait ignores abort. Both gpt4free targets are OpenAI-compatible with
// CORS *, so we call them with plain fetch. Live checks on 2026-12-09 from an https://oriz.in origin,
// including the official client.js running in Chromium:
//   - Pollinations (tier 1), the upstream behind gpt4free's Pollinations provider, answers
//     anonymously with model "openai" ("auto" is not on its Classic API: HTTP 404). Free requests
//     are limited per IP: one text reply at a time, at least 45 s apart, at most 100 a day; then 402
//     with Retry-After. Source: https://raw.githubusercontent.com/pollinations/pollinations/master/APIDOCS.md
//   - g4f.space with model "auto" (a random public server) answers HTTP 402 "No cake credits" to
//     every anonymous call, on /v1 and on every /api/<provider> route. So it is a visitor-key
//     option: a free g4f.dev account (https://g4f.dev/members.html) gives a key for g4f.space/v1.
// Puter (tier 2) needs the visitor's own Puter account. Visitor keys (tier 3) come last.
// CORS preflights from https://oriz.in passed for all four key providers on 2026-12-09.

import type { Provider } from './chain';
import type { ByokId } from './keystore';
import { ProviderError } from './chain';
import { defaultFetch, streamChatCompletion, type FetchLike } from './sse';
import { getPuter, puterProvider, type PuterLike } from './puter';

export const POLLINATIONS_URL = 'https://text.pollinations.ai/openai';
export const POLLINATIONS_MIN_INTERVAL_MS = 45_000;
export const G4F_SPACE_URL = 'https://g4f.space/v1/chat/completions';

export const MAX_REPLY_TOKENS = 1024;

export interface ByokMeta {
  readonly id: ByokId;
  readonly label: string;
  readonly url: string;
  readonly defaultModel: string;
  readonly keyUrl: string;
  readonly privacyNote: string;
}

export const BYOK_PROVIDERS: Readonly<Record<ByokId, ByokMeta>> = {
  g4f: {
    id: 'g4f',
    label: 'gpt4free (g4f.dev)',
    url: G4F_SPACE_URL,
    // "auto" picks a random public server (https://g4f.space/v1/models, 2026-12-09).
    defaultModel: 'auto',
    keyUrl: 'https://g4f.dev/members.html',
    privacyNote:
      'gpt4free sends your question to a public AI server it picks. g4f.dev may keep usage logs and parts of prompts for up to 14 days.',
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    url: 'https://openrouter.ai/api/v1/chat/completions',
    // The Free Models Router, listed at price 0 (https://openrouter.ai/api/v1/models, 2026-12-09).
    // Free model ids change often; the visitor can edit this field.
    defaultModel: 'openrouter/free',
    keyUrl: 'https://openrouter.ai/keys',
    privacyNote: 'OpenRouter passes your question to the model host you pick. Some free models log prompts.',
  },
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    // OpenAI-compatible endpoint: https://ai.google.dev/gemini-api/docs/openai
    url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    // Listed as free of charge on the free tier (https://ai.google.dev/gemini-api/docs/pricing, 2026-12-09).
    defaultModel: 'gemini-3.5-flash-lite',
    keyUrl: 'https://aistudio.google.com/apikey',
    privacyNote: 'On the Gemini free tier, Google may use your questions to improve its products.',
  },
  groq: {
    id: 'groq',
    label: 'Groq',
    // https://console.groq.com/docs/openai ; llama-3.3-70b-versatile was shut down on 2026-08-16 and
    // openai/gpt-oss-120b is Groq's listed replacement (https://console.groq.com/docs/deprecations).
    url: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModel: 'openai/gpt-oss-120b',
    keyUrl: 'https://console.groq.com/keys',
    privacyNote: 'Groq receives your question and the page text you send with it.',
  },
};

export const BYOK_ORDER: readonly ByokId[] = ['g4f', 'openrouter', 'gemini', 'groq'];

export interface OpenAiCompatibleConfig {
  readonly id: string;
  readonly label: string;
  readonly group: Provider['group'];
  readonly url: string;
  readonly model: string;
  readonly firstTokenMs: number;
  readonly minIntervalMs?: number;
  readonly getHeaders?: () => Readonly<Record<string, string>>;
  readonly fetchImpl?: FetchLike;
}

export function openAiCompatibleProvider(config: OpenAiCompatibleConfig): Provider {
  const fetchImpl = config.fetchImpl ?? defaultFetch;
  return {
    id: config.id,
    label: config.label,
    group: config.group,
    model: config.model,
    firstTokenMs: config.firstTokenMs,
    ...(config.minIntervalMs === undefined ? {} : { minIntervalMs: config.minIntervalMs }),
    async *run(messages, signal) {
      const headers = config.getHeaders?.() ?? {};
      yield* streamChatCompletion(fetchImpl, config.url, {
        signal,
        headers,
        body: { model: config.model, messages, max_tokens: MAX_REPLY_TOKENS },
      });
    },
  };
}

export interface DefaultProviderOptions {
  readonly getKey: (id: ByokId) => string | undefined;
  readonly getPuter?: () => PuterLike | undefined;
  readonly models?: Partial<Record<ByokId, string>>;
  readonly fetchImpl?: FetchLike;
}

export function byokProvider(
  meta: ByokMeta,
  getKey: (id: ByokId) => string | undefined,
  model: string,
  fetchImpl?: FetchLike,
): Provider {
  return openAiCompatibleProvider({
    id: meta.id,
    label: meta.label,
    group: 'byok',
    url: meta.url,
    model,
    firstTokenMs: 15_000,
    ...(fetchImpl ? { fetchImpl } : {}),
    getHeaders: () => {
      const key = getKey(meta.id);
      if (!key) throw new ProviderError(`No ${meta.label} key`, { code: 'NEEDS_KEY' });
      return { Authorization: `Bearer ${key}` };
    },
  });
}

/** The full chain in order: anonymous gpt4free (Pollinations), Puter.js, then the visitor's own keys. */
export function createDefaultProviders(options: DefaultProviderOptions): Provider[] {
  const fetchOption = options.fetchImpl ? { fetchImpl: options.fetchImpl } : {};
  return [
    openAiCompatibleProvider({
      id: 'pollinations',
      label: 'gpt4free (Pollinations)',
      group: 'gpt4free',
      url: POLLINATIONS_URL,
      model: 'openai',
      // A stream that arrives early waits for the next free slot, so allow up to 50 s.
      firstTokenMs: 50_000,
      minIntervalMs: POLLINATIONS_MIN_INTERVAL_MS,
      ...fetchOption,
    }),
    puterProvider(options.getPuter ?? getPuter),
    ...BYOK_ORDER.map(id => {
      const meta = BYOK_PROVIDERS[id];
      return byokProvider(meta, options.getKey, options.models?.[id]?.trim() || meta.defaultModel, options.fetchImpl);
    }),
  ];
}
