// Provider list for the Oriz AI chat. No site-owned key, no proxy, no OpenAI-direct option.
//
// gpt4free (tier 1): the g4f.dev JS client is not bundled. npm @gpt4free/g4f.dev 1.1.2 defaults to
// https://g4f.dev/ai/ (HTTP 405 on 2026-12-09) and its 429 wait ignores abort; the CDN build is
// unversioned. Both gpt4free upstream targets are OpenAI-compatible with CORS *, so we call them
// with plain fetch (research note ai-chat.md, sections 2 and 7.2, verified 2026-12-09):
//   - Pollinations, the upstream behind gpt4free's Pollinations provider. Free requests are anonymous
//     and limited per IP: one text reply at a time, at least 45 s apart, at most 100 a day; then 402
//     with Retry-After. Source: https://raw.githubusercontent.com/pollinations/pollinations/master/APIDOCS.md
//   - g4f.space, gpt4free's hosted API with model "auto". Anonymous calls returned 402 "No cake
//     credits" on 2026-12-09, so the chain moves on quickly.
// BYOK (tier 3): CORS preflights from https://oriz.in passed for all three on 2026-12-09.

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
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    url: 'https://openrouter.ai/api/v1/chat/completions',
    // Free model ids on OpenRouter change often; the visitor can edit this field.
    defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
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
    // https://console.groq.com/docs/openai ; production models: https://console.groq.com/docs/models
    url: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModel: 'llama-3.3-70b-versatile',
    keyUrl: 'https://console.groq.com/keys',
    privacyNote: 'Groq receives your question and the page text you send with it.',
  },
};

export const BYOK_ORDER: readonly ByokId[] = ['openrouter', 'gemini', 'groq'];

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

/** The full chain in order: gpt4free targets, Puter.js, then the visitor's own keys. */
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
    openAiCompatibleProvider({
      id: 'g4f-space',
      label: 'gpt4free (g4f.space)',
      group: 'gpt4free',
      url: G4F_SPACE_URL,
      model: 'auto',
      firstTokenMs: 12_000,
      ...fetchOption,
    }),
    puterProvider(options.getPuter ?? getPuter),
    ...BYOK_ORDER.map(id => {
      const meta = BYOK_PROVIDERS[id];
      return byokProvider(meta, options.getKey, options.models?.[id]?.trim() || meta.defaultModel, options.fetchImpl);
    }),
  ];
}
