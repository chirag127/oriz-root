import { describe, expect, it, vi } from 'vitest';
import {
  ProviderError,
  activeBreaker,
  classifyFailure,
  runChain,
  type BreakerStore,
  type ChainState,
  type ChatMessage,
  type Provider,
  type StreamEvent,
} from './chain';
import { BYOK_PROVIDERS, createDefaultProviders } from './providers';
import { puterProvider, type PuterLike } from './puter';

class MemoryStore implements BreakerStore {
  readonly map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

class ThrowingStore implements BreakerStore {
  getItem(): string | null {
    throw new Error('blocked');
  }
  setItem(): void {
    throw new Error('blocked');
  }
  removeItem(): void {
    throw new Error('blocked');
  }
}

const MESSAGES: ChatMessage[] = [{ role: 'user', content: 'hi' }];

type Script = (signal: AbortSignal) => AsyncIterable<StreamEvent>;

function provider(id: string, script: Script, extra: Partial<Provider> = {}): Provider & { calls: number } {
  const p = {
    id,
    label: id,
    group: 'gpt4free' as const,
    firstTokenMs: 1000,
    calls: 0,
    run(_messages: readonly ChatMessage[], signal: AbortSignal) {
      p.calls += 1;
      return script(signal);
    },
    ...extra,
  };
  return p;
}

const says = (...parts: string[]): Script =>
  async function* () {
    for (const text of parts) yield { type: 'text', text };
  };

const fails = (error: unknown): Script =>
  // eslint-disable-next-line require-yield
  async function* () {
    throw error;
  };

/** Never yields and ignores the abort signal (like a client whose retry wait ignores abort). */
const hangs: Script = async function* () {
  await new Promise(() => undefined);
};

function collect() {
  const states: ChainState[] = [];
  let text = '';
  return {
    states,
    get text() {
      return text;
    },
    onState: (s: ChainState) => states.push(s),
    onText: (_p: Provider, t: string) => {
      text += t;
    },
  };
}

describe('runChain fallback', () => {
  it('answers from the first provider that works and reports each step', async () => {
    const a = provider('a', fails(new ProviderError('HTTP 402', { status: 402 })));
    const b = provider('b', says('Hel', 'lo'));
    const c = provider('c', says('never'));
    const out = collect();
    const result = await runChain({ providers: [a, b, c], messages: MESSAGES, storage: new MemoryStore(), ...out });
    expect(result).toEqual({ ok: true, provider: 'b' });
    expect(out.text).toBe('Hello');
    expect(c.calls).toBe(0);
    expect(out.states.map(s => s.kind)).toEqual(['trying', 'fallback', 'trying', 'answering', 'done']);
    const fallback = out.states[1];
    expect(fallback?.kind === 'fallback' && fallback.next).toBe('b');
  });

  it('opens the breaker for the visit on 402 without Retry-After and skips that provider next time', async () => {
    const store = new MemoryStore();
    const a = provider('a', fails(new ProviderError('no cake credits', { status: 402 })));
    const b = provider('b', says('ok'));
    await runChain({ providers: [a, b], messages: MESSAGES, storage: store, ...collect() });
    expect(activeBreaker(store, 'a', Date.now())).toEqual({ until: 'session', reason: 'HTTP 402' });
    const out = collect();
    await runChain({ providers: [a, b], messages: MESSAGES, storage: store, ...out });
    expect(a.calls).toBe(1);
    expect(out.states[0]?.kind).toBe('skipped');
  });

  it('treats 402 with Retry-After (Pollinations free limit) as a cool-down only', () => {
    const now = 1_000_000;
    const failure = classifyFailure(new ProviderError('x', { status: 402, retryAfterSec: 30 }), undefined, now, 1000);
    expect(failure.entry).toEqual({ until: now + 30_000, reason: 'HTTP 402' });
  });

  it('cools down on 429 until Retry-After, then tries again', async () => {
    const store = new MemoryStore();
    let now = 1_000_000;
    const a = provider('a', fails(new ProviderError('slow down', { status: 429, retryAfterSec: 10 })));
    const b = provider('b', says('ok'));
    await runChain({ providers: [a, b], messages: MESSAGES, storage: store, now: () => now, ...collect() });
    await runChain({ providers: [a, b], messages: MESSAGES, storage: store, now: () => now + 5_000, ...collect() });
    expect(a.calls).toBe(1);
    now += 11_000;
    await runChain({ providers: [a, b], messages: MESSAGES, storage: store, now: () => now, ...collect() });
    expect(a.calls).toBe(2);
  });

  it('a success resets the breaker', async () => {
    const store = new MemoryStore();
    store.setItem('oriz-ai-cb:a', JSON.stringify({ until: 5, reason: 'old' }));
    const a = provider('a', says('ok'));
    await runChain({ providers: [a], messages: MESSAGES, storage: store, now: () => 10, ...collect() });
    expect(store.getItem('oriz-ai-cb:a')).toBeNull();
  });

  it('keeps partial text and stops on a mid-stream failure (no restart on the next provider)', async () => {
    const a = provider('a', async function* () {
      yield { type: 'text', text: 'Half an ' };
      throw new ProviderError('HTTP 500', { status: 500 });
    });
    const b = provider('b', says('other'));
    const out = collect();
    const result = await runChain({ providers: [a, b], messages: MESSAGES, storage: null, ...out });
    expect(result.ok).toBe(false);
    expect(!result.ok && result.reason).toBe('cut-off');
    expect(out.text).toBe('Half an ');
    expect(b.calls).toBe(0);
    expect(out.states.at(-1)?.kind).toBe('cut-off');
  });

  it('Stop aborts the current attempt only and never moves on', async () => {
    const stop = new AbortController();
    const a = provider('a', hangs);
    const b = provider('b', says('other'));
    const out = collect();
    const pending = runChain({ providers: [a, b], messages: MESSAGES, storage: null, signal: stop.signal, ...out });
    setTimeout(() => stop.abort(), 10);
    const result = await pending;
    expect(!result.ok && result.reason).toBe('stopped');
    expect(b.calls).toBe(0);
    expect(out.states.at(-1)).toEqual({ kind: 'stopped' });
  });

  it('times out a provider that never answers and ignores abort, then falls back', async () => {
    const store = new MemoryStore();
    const a = provider('a', hangs, { firstTokenMs: 20 });
    const b = provider('b', says('ok'));
    const out = collect();
    const result = await runChain({ providers: [a, b], messages: MESSAGES, storage: store, ...out });
    expect(result).toEqual({ ok: true, provider: 'b' });
    const fallback = out.states.find(s => s.kind === 'fallback');
    expect(fallback?.kind === 'fallback' && fallback.reason).toMatch(/no reply within/);
    expect(activeBreaker(store, 'a', Date.now())).not.toBeNull();
  });

  it('alive events (reasoning chunks) keep the first-token timer from firing', async () => {
    const a = provider(
      'a',
      async function* () {
        for (let i = 0; i < 4; i += 1) {
          await new Promise(resolve => setTimeout(resolve, 15));
          yield { type: 'alive' };
        }
        yield { type: 'text', text: 'thought it through' };
      },
      { firstTokenMs: 30 },
    );
    const out = collect();
    const result = await runChain({ providers: [a], messages: MESSAGES, storage: null, idleMs: 30, ...out });
    expect(result.ok).toBe(true);
    expect(out.text).toBe('thought it through');
  });

  it('an empty reply counts as a failure and falls back', async () => {
    const a = provider('a', async function* () {
      yield { type: 'alive' };
    });
    const b = provider('b', says('ok'));
    const result = await runChain({ providers: [a, b], messages: MESSAGES, storage: null, ...collect() });
    expect(result).toEqual({ ok: true, provider: 'b' });
  });

  it('skips providers that need a key or sign-in, without opening the breaker, and reports what is needed', async () => {
    const store = new MemoryStore();
    const a = provider('a', fails(new ProviderError('no key', { code: 'NEEDS_KEY' })));
    const b = provider('b', fails(new ProviderError('sign in', { code: 'NEEDS_SIGNIN' })));
    const c = provider('c', fails(new TypeError('Failed to fetch')));
    const out = collect();
    const result = await runChain({
      providers: [a, b, c],
      messages: MESSAGES,
      storage: store,
      isOnline: () => true,
      ...out,
    });
    expect(result).toEqual({
      ok: false,
      reason: 'failed',
      provider: undefined,
      needs: ['key', 'signin'],
      offline: false,
    });
    expect(store.getItem('oriz-ai-cb:a')).toBeNull();
    expect(store.getItem('oriz-ai-cb:b')).toBeNull();
    expect(activeBreaker(store, 'c', Date.now())?.reason).toBe('network error');
    expect(out.states.filter(s => s.kind === 'needs-action')).toHaveLength(2);
  });

  it('reports offline when every provider failed and the browser is offline', async () => {
    const a = provider('a', fails(new TypeError('Failed to fetch')));
    const out = collect();
    const result = await runChain({ providers: [a], messages: MESSAGES, storage: null, isOnline: () => false, ...out });
    expect(!result.ok && result.offline).toBe(true);
    expect(out.states.at(-1)).toEqual({ kind: 'failed', offline: true, needs: [] });
  });

  it('paces a provider with a minimum interval (Pollinations: 45 s between free replies)', async () => {
    const store = new MemoryStore();
    let now = 1_000_000;
    const a = provider('a', says('one'), { minIntervalMs: 45_000 });
    const b = provider('b', says('two'));
    await runChain({ providers: [a, b], messages: MESSAGES, storage: store, now: () => now, ...collect() });
    now += 10_000;
    const out = collect();
    const result = await runChain({ providers: [a, b], messages: MESSAGES, storage: store, now: () => now, ...out });
    expect(result).toEqual({ ok: true, provider: 'b' });
    const skipped = out.states[0];
    expect(skipped?.kind === 'skipped' && skipped.reason).toBe('next free slot in 35 s');
    now += 40_000;
    await runChain({ providers: [a, b], messages: MESSAGES, storage: store, now: () => now, ...collect() });
    expect(a.calls).toBe(2);
  });

  it('still works when storage throws (private window)', async () => {
    const a = provider('a', fails(new ProviderError('x', { status: 403 })));
    const b = provider('b', says('ok'));
    const result = await runChain({
      providers: [a, b],
      messages: MESSAGES,
      storage: new ThrowingStore(),
      ...collect(),
    });
    expect(result).toEqual({ ok: true, provider: 'b' });
  });
});

function sseResponse(lines: string[], init: ResponseInit = {}): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const line of lines) controller.enqueue(encoder.encode(line));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' }, ...init });
}

describe('default provider chain with mocked network', () => {
  it('runs gpt4free targets, then Puter, then BYOK, and sends the key only to its provider', async () => {
    const calls: { url: string; auth: string | undefined }[] = [];
    const fetchImpl = vi.fn(async (url: string, init: RequestInit) => {
      const headers = (init.headers ?? {}) as Record<string, string>;
      calls.push({ url, auth: headers.Authorization });
      if (url.includes('pollinations')) return new Response('busy', { status: 402, headers: { 'retry-after': '40' } });
      if (url.includes('openrouter')) return new Response('bad key', { status: 401 });
      return sseResponse([
        'data: {"choices":[{"delta":{"reasoning":"thinking"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"Na"}}]}\n\ndata: {"choices":[{"de',
        'lta":{"content":"maste"}}]}\n\n',
        'data: [DONE]\n\n',
      ]);
    });
    const puter: PuterLike = {
      auth: { isSignedIn: () => false, signIn: async () => undefined },
      ai: { chat: async () => (async function* () {})() },
    };
    const providers = createDefaultProviders({
      getKey: id => ({ openrouter: 'or-key', gemini: 'gm-key' })[id as 'openrouter' | 'gemini'],
      getPuter: () => puter,
      fetchImpl,
    });
    // Anonymous g4f.space always answers 402 "No cake credits" (checked 2026-12-09), so it is only a BYOK option.
    expect(providers.map(p => p.id)).toEqual(['pollinations', 'puter', 'g4f', 'openrouter', 'gemini', 'groq']);
    expect(providers.some(p => /openai\.com/.test(String((p as { url?: string }).url)))).toBe(false);

    const store = new MemoryStore();
    const out = collect();
    const result = await runChain({ providers, messages: MESSAGES, storage: store, ...out });
    expect(result).toEqual({ ok: true, provider: 'gemini' });
    expect(out.text).toBe('Namaste');
    expect(calls.map(c => new URL(c.url).host)).toEqual([
      'text.pollinations.ai',
      'openrouter.ai',
      'generativelanguage.googleapis.com',
    ]);
    expect(calls[0]?.auth).toBeUndefined();
    expect(calls[1]?.auth).toBe('Bearer or-key');
    expect(calls[2]?.auth).toBe('Bearer gm-key');
    expect(out.states.find(s => s.kind === 'needs-action')).toMatchObject({ provider: 'puter', action: 'signin' });
    expect(out.states.find(s => s.kind === 'needs-action' && s.provider === 'g4f')).toMatchObject({ action: 'key' });
    // Pollinations 402 + Retry-After is a cool-down, a bad key is off for the visit, a missing key sets no breaker.
    expect(activeBreaker(store, 'pollinations', Date.now())?.until).not.toBe('session');
    expect(activeBreaker(store, 'openrouter', Date.now())?.until).toBe('session');
    expect(store.getItem('oriz-ai-cb:g4f')).toBeNull();
    expect(store.getItem('oriz-ai-cb:groq')).toBeNull();
  });

  it('sends a visitor gpt4free key to g4f.space with the auto model', async () => {
    const calls: { url: string; auth: string | undefined; body: Record<string, unknown> }[] = [];
    const fetchImpl = vi.fn(async (url: string, init: RequestInit) => {
      const headers = (init.headers ?? {}) as Record<string, string>;
      calls.push({ url, auth: headers.Authorization, body: JSON.parse(String(init.body)) as Record<string, unknown> });
      if (url.includes('pollinations')) return new Response('busy', { status: 402, headers: { 'retry-after': '40' } });
      return sseResponse(['data: {"choices":[{"delta":{"content":"auto ok"}}]}\n\n', 'data: [DONE]\n\n']);
    });
    const puter: PuterLike = {
      auth: { isSignedIn: () => false, signIn: async () => undefined },
      ai: { chat: async () => (async function* () {})() },
    };
    const providers = createDefaultProviders({
      getKey: id => (id === 'g4f' ? 'g4f-key' : undefined),
      getPuter: () => puter,
      fetchImpl,
    });
    const out = collect();
    const result = await runChain({ providers, messages: MESSAGES, storage: new MemoryStore(), ...out });
    expect(result).toEqual({ ok: true, provider: 'g4f' });
    expect(out.text).toBe('auto ok');
    expect(calls).toHaveLength(2);
    expect(calls[1]).toMatchObject({
      url: 'https://g4f.space/v1/chat/completions',
      auth: 'Bearer g4f-key',
      body: { model: 'auto', stream: true },
    });
  });

  it('uses current free default models for the BYOK providers', () => {
    // OpenRouter: the free models router is listed at price 0 (api/v1/models, 2026-12-09).
    expect(BYOK_PROVIDERS.openrouter.defaultModel).toBe('openrouter/free');
    // Groq shut down llama-3.3-70b-versatile on 2026-08-16; its listed replacement is openai/gpt-oss-120b.
    expect(BYOK_PROVIDERS.groq.defaultModel).toBe('openai/gpt-oss-120b');
    expect(BYOK_PROVIDERS.g4f.defaultModel).toBe('auto');
  });

  it('uses Puter when the visitor is signed in', async () => {
    const chat = vi.fn(async () =>
      (async function* () {
        yield { type: 'text', text: 'from ' };
        yield { type: 'text', text: 'Puter' };
      })(),
    );
    const puter: PuterLike = { auth: { isSignedIn: () => true, signIn: async () => undefined }, ai: { chat } };
    const out = collect();
    const result = await runChain({
      providers: [puterProvider(() => puter)],
      messages: MESSAGES,
      storage: null,
      ...out,
    });
    expect(result).toEqual({ ok: true, provider: 'puter' });
    expect(out.text).toBe('from Puter');
    expect(chat).toHaveBeenCalledWith(MESSAGES, false, { model: 'gemini-3.5-flash-lite', stream: true });
  });

  it('never calls Puter sign-in itself (popups need a click)', async () => {
    const signIn = vi.fn(async () => undefined);
    const puter: PuterLike = { auth: { isSignedIn: () => false, signIn }, ai: { chat: vi.fn() } };
    const result = await runChain({
      providers: [puterProvider(() => puter)],
      messages: MESSAGES,
      storage: null,
      ...collect(),
    });
    expect(!result.ok && result.needs).toEqual(['signin']);
    expect(signIn).not.toHaveBeenCalled();
  });
});
