// Oriz AI chat island (React). Used by /ai/ (mode "full") and by AskPagePanel (mode "page").
// Clear Paper: labels above fields, 48px targets, text status with an icon, no modals, no motion.

import { useEffect, useRef, useState, type SubmitEvent, type KeyboardEvent } from 'react';
import { runChain, type BreakerStore, type ChatMessage, type NeedsAction } from './chain';
import {
  buildMessages,
  buildSystemPrompt,
  extractFromDocument,
  fetchPageContext,
  sanitizeContextPath,
  type PageContext,
} from './context';
import { BYOK_ORDER, BYOK_PROVIDERS, createDefaultProviders } from './providers';
import { isPopupBlocked, loadPuter } from './puter';
import { isByokId, MemoryKeyStore, SavedKeys, type ByokId } from './keystore';
import { describeState, type Tone, type UiState } from './status';

export interface AiChatProps {
  /** "page": answers about the page the panel sits on. "full": the /ai/ page, with an optional page address. */
  readonly mode?: 'full' | 'page';
}

interface Turn {
  readonly role: 'user' | 'assistant';
  readonly content: string;
  readonly provider?: string;
  readonly note?: string;
}

function sessionStore(): BreakerStore | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

const TONE_CLASS: Record<Tone, string> = {
  neutral: 'status',
  success: 'status status--success',
  warning: 'status status--warning',
  error: 'status status--error',
};

function StatusIcon({ tone }: { readonly tone: Tone }) {
  // Simple line icons; the label next to them carries the meaning.
  const path =
    tone === 'success'
      ? 'M5 12l5 5 9-10'
      : tone === 'error'
        ? 'M6 6l12 12M18 6L6 18'
        : tone === 'warning'
          ? 'M12 4l9 16H3zM12 10v4M12 17v.5'
          : 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8v.5M12 11v5';
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={path} />
    </svg>
  );
}

export default function AiChat({ mode = 'full' }: AiChatProps) {
  const idBase = mode === 'page' ? 'ask-page' : 'ai-chat';
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState('');
  const [contextPath, setContextPath] = useState('');
  const [status, setStatus] = useState<UiState>({ kind: 'ready' });
  const [busy, setBusy] = useState(false);
  const [needs, setNeeds] = useState<readonly NeedsAction[]>([]);
  const [notice, setNotice] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [keyProvider, setKeyProvider] = useState<ByokId>('g4f');
  const [keyInput, setKeyInput] = useState('');
  const [remember, setRemember] = useState(false);
  const [models, setModels] = useState<Record<ByokId, string>>({
    g4f: BYOK_PROVIDERS.g4f.defaultModel,
    openrouter: BYOK_PROVIDERS.openrouter.defaultModel,
    gemini: BYOK_PROVIDERS.gemini.defaultModel,
    groq: BYOK_PROVIDERS.groq.defaultModel,
  });
  const [savedIds, setSavedIds] = useState<readonly ByokId[]>([]);
  const [keyIds, setKeyIds] = useState<readonly ByokId[]>([]);
  const [puterBusy, setPuterBusy] = useState(false);

  const keysRef = useRef(new MemoryKeyStore());
  const savedRef = useRef<SavedKeys | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const questionRef = useRef<HTMLTextAreaElement | null>(null);

  const refreshKeyIds = (): void => setKeyIds(BYOK_ORDER.filter(id => keysRef.current.has(id)));

  useEffect(() => {
    if (mode === 'full') {
      const fromQuery = sanitizeContextPath(new URLSearchParams(window.location.search).get('page'));
      if (fromQuery) setContextPath(fromQuery);
    }
    let cancelled = false;
    // Only open storage when the visitor saved a key before; the database exists only after a save.
    void (async () => {
      try {
        const databases = typeof indexedDB.databases === 'function' ? await indexedDB.databases() : [];
        if (!databases.some(db => db.name === 'oriz-ai')) return;
        const saved = await SavedKeys.open();
        if (!saved || cancelled) return;
        savedRef.current = saved;
        const { keys, dropped } = await saved.loadAll();
        if (cancelled) return;
        for (const [id, secret] of keys) keysRef.current.set(id, secret);
        setSavedIds([...keys.keys()]);
        refreshKeyIds();
        if (dropped.length > 0) setNotice('A saved key could not be read and was removed. Add it again.');
      } catch {
        setNotice('Saved keys could not be read in this browser.');
      }
    })();
    return () => {
      cancelled = true;
      abortRef.current?.abort();
    };
  }, [mode]);

  async function loadContext(): Promise<PageContext | null> {
    if (mode === 'page') return extractFromDocument(document, window.location.href);
    const path = contextPath.trim();
    if (!path) return null;
    return fetchPageContext(path);
  }

  async function ask(text: string, base: readonly Turn[]): Promise<void> {
    const history: Turn[] = [...base, { role: 'user', content: text }];
    const index = history.length;
    setTurns([...history, { role: 'assistant', content: '' }]);
    setBusy(true);
    setNeeds([]);
    setNotice('');

    const updateAnswer = (patch: (turn: Turn) => Turn): void =>
      setTurns(current => current.map((turn, i) => (i === index ? patch(turn) : turn)));

    let context: PageContext | null = null;
    try {
      context = await loadContext();
    } catch (error) {
      setNotice(`${error instanceof Error ? error.message : 'The page could not be read.'} Answering without it.`);
    }

    const messages: ChatMessage[] = buildMessages(
      buildSystemPrompt(context),
      history.map(turn => ({ role: turn.role, content: turn.content })),
    );
    const controller = new AbortController();
    abortRef.current = controller;
    let answer = '';
    const result = await runChain({
      providers: createDefaultProviders({ getKey: id => keysRef.current.get(id), models }),
      messages,
      signal: controller.signal,
      storage: sessionStore(),
      isOnline: () => navigator.onLine,
      onState: state => setStatus(state),
      onText: (provider, chunk) => {
        answer += chunk;
        const label = provider.model ? `${provider.label}, ${provider.model}` : provider.label;
        updateAnswer(turn => ({ ...turn, content: answer, provider: label }));
      },
    });
    abortRef.current = null;
    setBusy(false);
    setNeeds(result.ok ? [] : result.needs);

    if (result.ok) {
      updateAnswer(turn => ({ ...turn, note: `Answered by ${turn.provider ?? result.provider}.` }));
    } else if (result.reason === 'cut-off') {
      updateAnswer(turn => ({ ...turn, note: 'Cut off before the end. Press Retry to ask again.' }));
    } else if (answer) {
      updateAnswer(turn => ({ ...turn, note: 'Stopped by you.' }));
    } else {
      // Nothing came back: drop the empty answer, keep the question so Retry can resend it.
      setTurns(current => current.filter((_, i) => i !== index));
      if (result.needs.includes('key')) setSettingsOpen(true);
    }
  }

  function onSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const text = question.trim();
    if (!text || busy) return;
    setQuestion('');
    void ask(text, turns);
  }

  function onQuestionKey(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  function lastQuestionIndex(list: readonly Turn[]): number {
    for (let i = list.length - 1; i >= 0; i -= 1) if (list[i]?.role === 'user') return i;
    return -1;
  }

  function retry(): void {
    if (busy) return;
    const i = lastQuestionIndex(turns);
    const last = turns[i];
    if (!last) return;
    void ask(last.content, turns.slice(0, i));
  }

  function stop(): void {
    abortRef.current?.abort();
  }

  function clearChat(): void {
    if (busy) return;
    setTurns([]);
    setNeeds([]);
    setStatus({ kind: 'ready' });
    questionRef.current?.focus();
  }

  async function continueWithPuter(): Promise<void> {
    setPuterBusy(true);
    setNotice('');
    try {
      const puter = await loadPuter();
      if (!puter.auth.isSignedIn()) await puter.auth.signIn();
      if (puter.auth.isSignedIn()) {
        setNotice('Signed in to Puter.');
        if (lastQuestionIndex(turns) >= 0 && !busy) retry();
      }
    } catch (error) {
      setNotice(
        isPopupBlocked(error)
          ? 'Your browser blocked the Puter sign-in window. Press "Continue with Puter" again.'
          : `Puter sign-in did not finish: ${error instanceof Error ? error.message : 'unknown error'}.`,
      );
    } finally {
      setPuterBusy(false);
    }
  }

  async function saveKey(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const secret = keyInput.trim();
    if (!secret) {
      setNotice('Paste a key first.');
      return;
    }
    keysRef.current.set(keyProvider, secret);
    setKeyInput('');
    refreshKeyIds();
    const label = BYOK_PROVIDERS[keyProvider].label;
    try {
      if (remember) {
        savedRef.current ??= await SavedKeys.open();
        if (!savedRef.current) throw new Error('no storage');
        await savedRef.current.save(keyProvider, secret);
        setSavedIds(ids => [...new Set([...ids, keyProvider])]);
        setNotice(`${label} key added and saved encrypted on this device.`);
      } else {
        await savedRef.current?.remove(keyProvider);
        setSavedIds(ids => ids.filter(id => id !== keyProvider));
        setNotice(`${label} key added for this tab only.`);
      }
    } catch {
      setNotice(`${label} key added for this tab only. It could not be saved on this device.`);
    }
  }

  async function forgetKey(id: ByokId): Promise<void> {
    keysRef.current.delete(id);
    refreshKeyIds();
    try {
      await savedRef.current?.remove(id);
    } catch {
      // The in-memory key is gone either way; a stale record fails to decrypt later and is dropped.
    }
    setSavedIds(ids => ids.filter(saved => saved !== id));
    setNotice(`${BYOK_PROVIDERS[id].label} key forgotten.`);
  }

  const view = describeState(status);
  const hasQuestion = lastQuestionIndex(turns) >= 0;
  const showPuter = needs.includes('signin') || settingsOpen;
  const keyMeta = BYOK_PROVIDERS[keyProvider];

  return (
    <div className="ai-chat">
      <p className={`ai-status ${TONE_CLASS[view.tone]}`} role="status" aria-live="polite">
        <StatusIcon tone={view.tone} />
        <span>
          <span className="ai-status__label">{view.label}:</span>
          <span>{view.text}</span>
        </span>
      </p>

      {notice && (
        <p className="hint" role="status">
          {notice}
        </p>
      )}

      {turns.length === 0 ? (
        <p className="text-muted">No questions yet. Answers appear here as they arrive.</p>
      ) : (
        <ol className="ai-log" aria-label="Conversation">
          {turns.map((turn, i) => (
            <li key={i} className={`ai-turn ai-turn--${turn.role}`}>
              <p className="ai-turn__who">
                {turn.role === 'user' ? 'You' : turn.provider ? `AI (${turn.provider})` : 'AI'}
              </p>
              <div className="ai-turn__text">
                {turn.content || (turn.role === 'assistant' ? 'Waiting for the answer ...' : '')}
              </div>
              {turn.note && <p className="ai-turn__note hint">{turn.note}</p>}
            </li>
          ))}
        </ol>
      )}

      <form className="ai-form" onSubmit={onSubmit}>
        {mode === 'full' && (
          <div className="field">
            <label htmlFor={`${idBase}-page`}>Oriz page to ask about (optional)</label>
            <input
              id={`${idBase}-page`}
              className="input"
              type="text"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={contextPath}
              onChange={event => setContextPath(event.target.value)}
              aria-describedby={`${idBase}-page-hint`}
            />
            <p className="hint" id={`${idBase}-page-hint`}>
              An address on this site that starts with /, for example /tools/. Leave it empty for a general question.
            </p>
          </div>
        )}
        <div className="field">
          <label htmlFor={`${idBase}-question`}>
            {mode === 'page' ? 'Your question about this page' : 'Your question'}
          </label>
          <textarea
            id={`${idBase}-question`}
            ref={questionRef}
            className="textarea"
            rows={3}
            value={question}
            onChange={event => setQuestion(event.target.value)}
            onKeyDown={onQuestionKey}
            aria-describedby={`${idBase}-question-hint`}
          />
          <p className="hint" id={`${idBase}-question-hint`}>
            Press Send, or Control and Enter. Do not type passwords, ID numbers or bank details.
          </p>
        </div>
        <div className="cluster ai-form-actions">
          <button type="submit" className="btn" disabled={busy}>
            Send
          </button>
          {busy && (
            <button type="button" className="btn btn--secondary" onClick={stop}>
              Stop
            </button>
          )}
          {!busy && hasQuestion && (
            <button type="button" className="btn btn--secondary" onClick={retry}>
              Retry
            </button>
          )}
          {!busy && turns.length > 0 && (
            <button type="button" className="btn btn--secondary" onClick={clearChat}>
              Clear chat
            </button>
          )}
        </div>
      </form>

      {showPuter && (
        <div className="cluster ai-actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => void continueWithPuter()}
            disabled={puterBusy}
          >
            Continue with Puter (free, needs a Puter account)
          </button>
        </div>
      )}

      <details
        className="ai-settings"
        open={settingsOpen}
        onToggle={event => setSettingsOpen(event.currentTarget.open)}
      >
        <summary>Use your own key (gpt4free, OpenRouter, Gemini or Groq)</summary>
        <p>
          Your key stays in this tab's memory and goes only to the provider you pick, never to Oriz. It is tried after
          the free options.
        </p>
        {keyIds.length > 0 && (
          <ul>
            {keyIds.map(id => (
              <li key={id}>
                {BYOK_PROVIDERS[id].label} key added
                {savedIds.includes(id) ? ', saved on this device' : ', this tab only'}.{' '}
                <button type="button" className="btn btn--secondary" onClick={() => void forgetKey(id)}>
                  Forget {BYOK_PROVIDERS[id].label} key
                </button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={event => void saveKey(event)}>
          <div className="field">
            <label htmlFor={`${idBase}-provider`}>Provider</label>
            <select
              id={`${idBase}-provider`}
              className="select"
              value={keyProvider}
              onChange={event => {
                if (isByokId(event.target.value)) setKeyProvider(event.target.value);
              }}
            >
              {BYOK_ORDER.map(id => (
                <option key={id} value={id}>
                  {BYOK_PROVIDERS[id].label}
                </option>
              ))}
            </select>
            <p className="hint">{keyMeta.privacyNote}</p>
          </div>
          <div className="field">
            <label htmlFor={`${idBase}-key`}>{keyMeta.label} API key</label>
            <input
              id={`${idBase}-key`}
              className="input"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={keyInput}
              onChange={event => setKeyInput(event.target.value)}
              aria-describedby={`${idBase}-key-hint`}
            />
            <p className="hint" id={`${idBase}-key-hint`}>
              Get a key at <a href={keyMeta.keyUrl}>{keyMeta.keyUrl.replace('https://', '')}</a>.
            </p>
          </div>
          <div className="field">
            <label htmlFor={`${idBase}-model`}>{keyMeta.label} model</label>
            <input
              id={`${idBase}-model`}
              className="input"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={models[keyProvider]}
              onChange={event => {
                const value = event.target.value;
                setModels(current => ({ ...current, [keyProvider]: value }));
              }}
            />
          </div>
          <div className="choice">
            <input
              id={`${idBase}-remember`}
              type="checkbox"
              checked={remember}
              onChange={event => setRemember(event.target.checked)}
            />
            <label htmlFor={`${idBase}-remember`}>Remember on this device (saved encrypted in this browser)</label>
          </div>
          <div className="cluster ai-form-actions">
            <button type="submit" className="btn">
              Add key
            </button>
          </div>
        </form>
      </details>
    </div>
  );
}
