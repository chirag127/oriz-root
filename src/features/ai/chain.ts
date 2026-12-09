// Provider fallback chain for the Oriz AI chat.
//
// The browser talks to each provider directly. Oriz owns no AI key and runs no proxy.
// Order (user decision 2026-12-09): gpt4free targets, then Puter.js, then the visitor's own key.
// Design and limits: research note ai-chat.md (2026-12-09), sections 6 and 7.6.
//
// Rules this module enforces:
// - One AbortController per attempt, with a first-token, an idle and a total timeout.
// - "Stop" aborts the current attempt only and never moves on to the next provider.
// - Partial output followed by a failure keeps the text and stops ("cut off"); it never restarts elsewhere.
// - A per-session circuit breaker (sessionStorage) skips providers that just failed.

export type ChatRole = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  readonly role: ChatRole;
  readonly content: string;
}

/** `alive` is any chunk that proves the provider is working (for example reasoning tokens). */
export type StreamEvent = { readonly type: 'text'; readonly text: string } | { readonly type: 'alive' };

export type ProviderGroup = 'gpt4free' | 'puter' | 'byok';
export type NeedsAction = 'signin' | 'key';

export interface Provider {
  readonly id: string;
  readonly label: string;
  readonly group: ProviderGroup;
  readonly model?: string;
  /** Time allowed until the first chunk arrives. */
  readonly firstTokenMs: number;
  /** Minimum gap between two calls to this provider (free-tier pacing). */
  readonly minIntervalMs?: number;
  run(messages: readonly ChatMessage[], signal: AbortSignal): AsyncIterable<StreamEvent>;
}

export type ProviderErrorCode = 'NEEDS_KEY' | 'NEEDS_SIGNIN';

export class ProviderError extends Error {
  readonly status: number | undefined;
  readonly retryAfterSec: number | undefined;
  readonly code: ProviderErrorCode | undefined;

  constructor(
    message: string,
    init: { status?: number; retryAfterSec?: number; code?: ProviderErrorCode; cause?: unknown } = {},
  ) {
    super(message, init.cause === undefined ? undefined : { cause: init.cause });
    this.name = 'ProviderError';
    this.status = init.status;
    this.retryAfterSec = init.retryAfterSec;
    this.code = init.code;
  }
}

export type ChainState =
  | { readonly kind: 'trying'; readonly provider: string; readonly label: string }
  | {
      readonly kind: 'answering';
      readonly provider: string;
      readonly label: string;
      readonly model: string | undefined;
    }
  | { readonly kind: 'skipped'; readonly provider: string; readonly label: string; readonly reason: string }
  | {
      readonly kind: 'fallback';
      readonly provider: string;
      readonly label: string;
      readonly reason: string;
      readonly next: string | undefined;
    }
  | { readonly kind: 'needs-action'; readonly provider: string; readonly label: string; readonly action: NeedsAction }
  | { readonly kind: 'done'; readonly provider: string; readonly label: string; readonly model: string | undefined }
  | { readonly kind: 'cut-off'; readonly provider: string; readonly label: string; readonly reason: string }
  | { readonly kind: 'stopped' }
  | { readonly kind: 'failed'; readonly offline: boolean; readonly needs: readonly NeedsAction[] };

export type ChainResult =
  | { readonly ok: true; readonly provider: string }
  | {
      readonly ok: false;
      readonly reason: 'stopped' | 'cut-off' | 'failed';
      readonly provider: string | undefined;
      readonly needs: readonly NeedsAction[];
      readonly offline: boolean;
    };

export interface BreakerStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface BreakerEntry {
  readonly until: number | 'session';
  readonly reason: string;
}

export interface ChainOptions {
  readonly providers: readonly Provider[];
  readonly messages: readonly ChatMessage[];
  readonly onState: (state: ChainState) => void;
  readonly onText: (provider: Provider, text: string) => void;
  /** The visitor's Stop button. */
  readonly signal?: AbortSignal;
  /** Usually sessionStorage. null turns the breaker and pacing off. */
  readonly storage?: BreakerStore | null;
  readonly now?: () => number;
  readonly idleMs?: number;
  readonly totalMs?: number;
  readonly isOnline?: () => boolean;
}

export const ABORT_USER = 'user-stop';
export const ABORT_FIRST_TOKEN = 'first-token-timeout';
export const ABORT_IDLE = 'idle-timeout';
export const ABORT_TOTAL = 'total-timeout';

export const DEFAULT_IDLE_MS = 20_000;
export const DEFAULT_TOTAL_MS = 120_000;
export const COOLDOWN_SHORT_MS = 5 * 60_000;
export const COOLDOWN_429_DEFAULT_SEC = 60;

const BREAKER_PREFIX = 'oriz-ai-cb:';
const LAST_CALL_PREFIX = 'oriz-ai-last:';

// Storage can throw in private windows or when site data is blocked. The breaker and pacing are
// optimisations only, so a failing store just means every provider is tried again.
function safeGet(store: BreakerStore, key: string): string | null {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(store: BreakerStore, key: string, value: string): void {
  try {
    store.setItem(key, value);
  } catch {
    // See safeGet.
  }
}

function safeRemove(store: BreakerStore, key: string): void {
  try {
    store.removeItem(key);
  } catch {
    // See safeGet.
  }
}

function readEntry(store: BreakerStore, id: string): BreakerEntry | null {
  const raw = safeGet(store, BREAKER_PREFIX + id);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { until, reason } = parsed as { until?: unknown; reason?: unknown };
    if ((until === 'session' || typeof until === 'number') && typeof reason === 'string') return { until, reason };
    return null;
  } catch {
    return null;
  }
}

/** The breaker entry that still blocks `id`, or null. */
export function activeBreaker(store: BreakerStore, id: string, now: number): BreakerEntry | null {
  const entry = readEntry(store, id);
  if (!entry) return null;
  if (entry.until === 'session' || entry.until > now) return entry;
  return null;
}

export function resetBreaker(store: BreakerStore, id: string): void {
  safeRemove(store, BREAKER_PREFIX + id);
}

export interface FailureClass {
  readonly reason: string;
  readonly entry: BreakerEntry | null;
  readonly needs: NeedsAction | null;
}

/** Decide what a failed attempt means for the breaker. Exported for tests. */
export function classifyFailure(error: unknown, abortReason: unknown, now: number, firstTokenMs: number): FailureClass {
  if (error instanceof ProviderError && error.code === 'NEEDS_KEY')
    return { reason: 'no key', entry: null, needs: 'key' };
  if (error instanceof ProviderError && error.code === 'NEEDS_SIGNIN') {
    return { reason: 'needs sign-in', entry: null, needs: 'signin' };
  }
  const shortCooldown = (reason: string): FailureClass => ({
    reason,
    entry: { until: now + COOLDOWN_SHORT_MS, reason },
    needs: null,
  });
  if (abortReason === ABORT_FIRST_TOKEN) return shortCooldown(`no reply within ${Math.round(firstTokenMs / 1000)} s`);
  if (abortReason === ABORT_IDLE) return shortCooldown('the reply stalled');
  if (abortReason === ABORT_TOTAL) return shortCooldown('the reply took too long');

  const status = error instanceof ProviderError ? error.status : undefined;
  const retryAfter = error instanceof ProviderError ? error.retryAfterSec : undefined;
  if (status === 401 || status === 403) {
    const reason = `HTTP ${status}`;
    return { reason, entry: { until: 'session', reason }, needs: null };
  }
  if (status === 402) {
    // Pollinations sends 402 with Retry-After when its free per-IP limit is used up (a cool-down).
    // g4f.space sends 402 "No cake credits" without it (no credits on that key), which lasts for the visit.
    const reason = 'HTTP 402';
    if (retryAfter !== undefined && retryAfter > 0) {
      return {
        reason: `${reason}, free limit reached`,
        entry: { until: now + retryAfter * 1000, reason },
        needs: null,
      };
    }
    return { reason, entry: { until: 'session', reason }, needs: null };
  }
  if (status === 429) {
    const seconds = retryAfter !== undefined && retryAfter > 0 ? retryAfter : COOLDOWN_429_DEFAULT_SEC;
    const reason = 'HTTP 429, rate limited';
    return { reason, entry: { until: now + seconds * 1000, reason }, needs: null };
  }
  if (status !== undefined) return shortCooldown(`HTTP ${status}`);
  if (error instanceof TypeError) return shortCooldown('network error');
  if (error instanceof Error && error.message) return shortCooldown(error.message.slice(0, 120));
  return shortCooldown('unknown error');
}

class AttemptAborted extends Error {
  readonly reason: unknown;
  constructor(reason: unknown) {
    super(`aborted: ${String(reason)}`);
    this.name = 'AttemptAborted';
    this.reason = reason;
  }
}

/** Race `next()` against the abort signal, so a provider that ignores `signal` cannot hang the chain. */
function nextOrAbort<T>(iterator: AsyncIterator<T>, signal: AbortSignal): Promise<IteratorResult<T>> {
  if (signal.aborted) return Promise.reject(new AttemptAborted(signal.reason));
  return new Promise((resolve, reject) => {
    const onAbort = (): void => reject(new AttemptAborted(signal.reason));
    signal.addEventListener('abort', onAbort, { once: true });
    iterator.next().then(
      value => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      },
    );
  });
}

type Attempt =
  | { readonly kind: 'ok' }
  | { readonly kind: 'stopped'; readonly got: boolean }
  | { readonly kind: 'error'; readonly error: unknown; readonly abortReason: unknown; readonly got: boolean };

async function attempt(provider: Provider, options: ChainOptions, idleMs: number, totalMs: number): Promise<Attempt> {
  const controller = new AbortController();
  const onUserStop = (): void => controller.abort(ABORT_USER);
  options.signal?.addEventListener('abort', onUserStop, { once: true });
  let timer = setTimeout(() => controller.abort(ABORT_FIRST_TOKEN), provider.firstTokenMs);
  const totalTimer = setTimeout(() => controller.abort(ABORT_TOTAL), totalMs);
  let got = false;
  let finished = false;
  let iterator: AsyncIterator<StreamEvent> | undefined;
  try {
    iterator = provider.run(options.messages, controller.signal)[Symbol.asyncIterator]();
    for (;;) {
      const step = await nextOrAbort(iterator, controller.signal);
      if (step.done) {
        finished = true;
        break;
      }
      clearTimeout(timer);
      timer = setTimeout(() => controller.abort(ABORT_IDLE), idleMs);
      const event = step.value;
      if (event.type === 'text' && event.text) {
        if (!got) {
          got = true;
          options.onState({ kind: 'answering', provider: provider.id, label: provider.label, model: provider.model });
        }
        options.onText(provider, event.text);
      }
    }
    if (!got) return { kind: 'error', error: new ProviderError('empty reply'), abortReason: undefined, got };
    return { kind: 'ok' };
  } catch (error) {
    const abortReason: unknown = controller.signal.aborted ? controller.signal.reason : undefined;
    if (abortReason === ABORT_USER) return { kind: 'stopped', got };
    return { kind: 'error', error, abortReason, got };
  } finally {
    clearTimeout(timer);
    clearTimeout(totalTimer);
    options.signal?.removeEventListener('abort', onUserStop);
    if (!controller.signal.aborted) controller.abort('attempt-finished');
    if (!finished && iterator?.return) {
      // Best effort cleanup of a provider that is still running; its outcome no longer matters.
      iterator.return().catch(() => undefined);
    }
  }
}

export async function runChain(options: ChainOptions): Promise<ChainResult> {
  const now = options.now ?? Date.now;
  const store = options.storage ?? null;
  const idleMs = options.idleMs ?? DEFAULT_IDLE_MS;
  const totalMs = options.totalMs ?? DEFAULT_TOTAL_MS;
  const needs = new Set<NeedsAction>();
  const { providers } = options;
  const stopped = (provider: string | undefined): ChainResult => {
    options.onState({ kind: 'stopped' });
    return { ok: false, reason: 'stopped', provider, needs: [...needs], offline: false };
  };

  for (let index = 0; index < providers.length; index += 1) {
    const provider = providers[index];
    if (!provider) continue;
    if (options.signal?.aborted) return stopped(undefined);
    const base = { provider: provider.id, label: provider.label };

    if (store) {
      const blocked = activeBreaker(store, provider.id, now());
      if (blocked) {
        const reason =
          blocked.until === 'session'
            ? `${blocked.reason}, off for this visit`
            : `${blocked.reason}, try again in ${Math.ceil((blocked.until - now()) / 1000)} s`;
        options.onState({ kind: 'skipped', ...base, reason });
        continue;
      }
      if (provider.minIntervalMs) {
        const last = Number(safeGet(store, LAST_CALL_PREFIX + provider.id));
        const waited = now() - last;
        if (last > 0 && waited < provider.minIntervalMs) {
          const seconds = Math.ceil((provider.minIntervalMs - waited) / 1000);
          options.onState({ kind: 'skipped', ...base, reason: `next free slot in ${seconds} s` });
          continue;
        }
        safeSet(store, LAST_CALL_PREFIX + provider.id, String(now()));
      }
    }

    options.onState({ kind: 'trying', ...base });
    const result = await attempt(provider, options, idleMs, totalMs);

    if (result.kind === 'ok') {
      if (store) resetBreaker(store, provider.id);
      options.onState({ kind: 'done', ...base, model: provider.model });
      return { ok: true, provider: provider.id };
    }
    if (result.kind === 'stopped') return stopped(provider.id);

    const failure = classifyFailure(result.error, result.abortReason, now(), provider.firstTokenMs);
    if (failure.needs) {
      needs.add(failure.needs);
      options.onState({ kind: 'needs-action', ...base, action: failure.needs });
      continue;
    }
    if (store && failure.entry) safeSet(store, BREAKER_PREFIX + provider.id, JSON.stringify(failure.entry));
    if (result.got) {
      options.onState({ kind: 'cut-off', ...base, reason: failure.reason });
      return { ok: false, reason: 'cut-off', provider: provider.id, needs: [...needs], offline: false };
    }
    options.onState({ kind: 'fallback', ...base, reason: failure.reason, next: providers[index + 1]?.label });
  }

  const offline = options.isOnline ? !options.isOnline() : false;
  const needList = [...needs];
  options.onState({ kind: 'failed', offline, needs: needList });
  return { ok: false, reason: 'failed', provider: undefined, needs: needList, offline };
}
