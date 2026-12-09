// Puter.js tier. The visitor pays through their own Puter account ("user-pays" model) and must
// sign in. Sources (read 2026-12-09): https://docs.puter.com/AI/chat/ ,
// https://docs.puter.com/user-pays-model/ , https://docs.puter.com/Auth/signIn/ (signIn must run
// from a click, or it fails with popup_blocked).
//
// The script is unversioned and runs on our origin, so it is loaded only after the visitor presses
// "Continue with Puter". It is never loaded on page view.

import { ProviderError, type ChatMessage, type Provider, type StreamEvent } from './chain';

export const PUTER_SCRIPT_URL = 'https://js.puter.com/v2/';
export const PUTER_DEFAULT_MODEL = 'gemini-3.5-flash-lite';

export interface PuterChatPart {
  readonly text?: unknown;
  readonly type?: unknown;
}

export interface PuterLike {
  readonly auth: {
    isSignedIn(): boolean;
    signIn(): Promise<unknown>;
  };
  readonly ai: {
    chat(
      messages: ChatMessage[],
      testMode: boolean,
      options: { model?: string; stream: true },
    ): Promise<AsyncIterable<PuterChatPart>>;
  };
}

function isPuterLike(value: unknown): value is PuterLike {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as { auth?: { isSignedIn?: unknown; signIn?: unknown }; ai?: { chat?: unknown } };
  return (
    typeof candidate.auth?.isSignedIn === 'function' &&
    typeof candidate.auth.signIn === 'function' &&
    typeof candidate.ai?.chat === 'function'
  );
}

export function getPuter(): PuterLike | undefined {
  if (typeof window === 'undefined') return undefined;
  const value: unknown = (window as unknown as { puter?: unknown }).puter;
  return isPuterLike(value) ? value : undefined;
}

let loading: Promise<PuterLike> | null = null;

/** Load Puter.js once. Call only from a visitor action. */
export function loadPuter(): Promise<PuterLike> {
  const ready = getPuter();
  if (ready) return Promise.resolve(ready);
  if (loading) return loading;
  loading = new Promise<PuterLike>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = PUTER_SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      const puter = getPuter();
      if (puter) resolve(puter);
      else reject(new Error('Puter.js loaded but did not start.'));
    };
    script.onerror = () => reject(new Error('Puter.js could not be loaded. Check your connection or blocker.'));
    document.head.append(script);
  }).catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

function describePuterError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null) {
    const record = error as { message?: unknown; error?: unknown };
    if (typeof record.message === 'string') return record.message;
    if (typeof record.error === 'string') return record.error;
    if (typeof record.error === 'object' && record.error !== null) {
      const inner = (record.error as { message?: unknown }).message;
      if (typeof inner === 'string') return inner;
    }
  }
  return 'Puter error';
}

export function isPopupBlocked(error: unknown): boolean {
  return /popup/i.test(describePuterError(error));
}

export function puterProvider(
  getInstance: () => PuterLike | undefined = getPuter,
  model: string = PUTER_DEFAULT_MODEL,
): Provider {
  return {
    id: 'puter',
    label: 'Puter',
    group: 'puter',
    model,
    firstTokenMs: 20_000,
    async *run(messages, signal): AsyncGenerator<StreamEvent, void, undefined> {
      const puter = getInstance();
      // Never trigger Puter's own sign-in popup from here; the visitor starts it with a button.
      if (!puter || !puter.auth.isSignedIn()) {
        throw new ProviderError('Puter needs sign-in', { code: 'NEEDS_SIGNIN' });
      }
      let stream: AsyncIterable<PuterChatPart>;
      try {
        stream = await puter.ai.chat([...messages], false, { model, stream: true });
      } catch (error) {
        throw new ProviderError(describePuterError(error), { cause: error });
      }
      for await (const part of stream) {
        if (signal.aborted) return;
        if (typeof part?.text === 'string' && part.text.length > 0) yield { type: 'text', text: part.text };
        else yield { type: 'alive' };
      }
    },
  };
}
