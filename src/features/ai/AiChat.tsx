// Oriz AI chat island (React). Used by /ai/ (mode "full") and by AskPagePanel (mode "page").

import { useEffect, useRef, useState, type KeyboardEvent, type SubmitEvent } from 'react';
import {
  ArrowUpIcon,
  BotIcon,
  ChevronDownIcon,
  CircleCheckIcon,
  CircleXIcon,
  InfoIcon,
  KeyRoundIcon,
  Loader2Icon,
  LogInIcon,
  MessageSquareIcon,
  RotateCcwIcon,
  SparklesIcon,
  SquareIcon,
  Trash2Icon,
  TriangleAlertIcon,
  UserIcon,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Kbd } from '@/components/ui/kbd';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { runChain, type BreakerStore, type ChatMessage, type NeedsAction } from './chain';
import {
  buildMessages,
  buildSystemPrompt,
  extractFromDocument,
  fetchPageContext,
  sanitizeContextPath,
  type PageContext,
} from './context';
import { isByokId, MemoryKeyStore, SavedKeys, type ByokId } from './keystore';
import { BYOK_ORDER, BYOK_PROVIDERS, createDefaultProviders } from './providers';
import { isPopupBlocked, loadPuter } from './puter';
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

function StatusIcon({ tone, loading }: { readonly tone: Tone; readonly loading: boolean }) {
  if (loading) return <Loader2Icon className="motion-safe:animate-spin" aria-hidden="true" />;
  if (tone === 'success') return <CircleCheckIcon aria-hidden="true" />;
  if (tone === 'error') return <CircleXIcon aria-hidden="true" />;
  if (tone === 'warning') return <TriangleAlertIcon aria-hidden="true" />;
  return <InfoIcon aria-hidden="true" />;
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
  const logRef = useRef<HTMLDivElement | null>(null);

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

  // Keep the newest message in view inside the chat box only (never scrolls the page).
  useEffect(() => {
    const viewport = logRef.current?.closest<HTMLElement>('[data-slot="scroll-area-viewport"]');
    if (viewport) viewport.scrollTop = viewport.scrollHeight;
  }, [turns]);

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
  const loading = status.kind === 'trying' || status.kind === 'answering';
  const hasQuestion = lastQuestionIndex(turns) >= 0;
  const showPuter = needs.includes('signin') || settingsOpen;
  const keyMeta = BYOK_PROVIDERS[keyProvider];

  return (
    <div className="space-y-4">
      <Alert variant={view.tone === 'error' ? 'destructive' : 'default'} role="status" aria-live="polite">
        <StatusIcon tone={view.tone} loading={loading} />
        <AlertTitle>{view.label}</AlertTitle>
        <AlertDescription>{view.text}</AlertDescription>
      </Alert>

      {notice && (
        <Alert role="status" aria-live="polite">
          <InfoIcon aria-hidden="true" />
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      <Card size="sm" className="gap-0 py-0">
        <CardHeader className="items-center border-b py-4">
          <CardTitle className="flex items-center gap-2">
            <SparklesIcon className="size-4 text-muted-foreground" aria-hidden="true" />
            <span>{mode === 'page' ? 'Page assistant' : 'Conversation'}</span>
          </CardTitle>
          {keyIds.length > 0 && (
            <CardAction>
              <Badge variant="secondary">
                {keyIds.length} {keyIds.length === 1 ? 'key' : 'keys'}
              </Badge>
            </CardAction>
          )}
        </CardHeader>

        <CardContent className="gap-0 px-0">
          <ScrollArea className={cn('w-full', mode === 'page' ? 'h-72' : 'h-96 sm:h-[26rem]')}>
            <div className="p-4" ref={logRef}>
              {turns.length === 0 ? (
                <Empty className="border-0 p-6 sm:p-10">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <MessageSquareIcon aria-hidden="true" />
                    </EmptyMedia>
                    <EmptyTitle>No questions yet</EmptyTitle>
                    <EmptyDescription>Answers appear here as they arrive.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                // tabIndex: keyboard users can focus the log and scroll it with the arrow keys.
                <ol
                  className="flex flex-col gap-4 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  aria-label="Conversation"
                  tabIndex={0}
                >
                  {turns.map((turn, i) => {
                    const isUser = turn.role === 'user';
                    return (
                      <li
                        key={i}
                        className={cn('flex flex-col gap-1.5', isUser ? 'items-end' : 'items-start')}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                          {isUser ? (
                            <UserIcon className="size-3.5" aria-hidden="true" />
                          ) : (
                            <BotIcon className="size-3.5" aria-hidden="true" />
                          )}
                          <span>{isUser ? 'You' : turn.provider ? `AI (${turn.provider})` : 'AI'}</span>
                        </div>
                        <div
                          className={cn(
                            'max-w-[90%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere sm:max-w-[80%]',
                            isUser
                              ? 'rounded-br-sm bg-primary text-primary-foreground shadow-xs'
                              : 'rounded-bl-sm border bg-muted text-foreground',
                          )}
                        >
                          {turn.content ||
                            (turn.role === 'assistant' ? (
                              <span className="inline-flex items-center gap-2">
                                <Loader2Icon className="size-3.5 motion-safe:animate-spin" aria-hidden="true" />
                                Waiting for the answer ...
                              </span>
                            ) : (
                              ''
                            ))}
                        </div>
                        {turn.note && <p className="text-xs text-muted-foreground">{turn.note}</p>}
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </ScrollArea>
        </CardContent>

        <CardFooter className="block border-t p-4">
          <form className="space-y-4" onSubmit={onSubmit}>
            {mode === 'full' && (
              <Field>
                <FieldLabel htmlFor={`${idBase}-page`}>Oriz page to ask about (optional)</FieldLabel>
                <Input
                  id={`${idBase}-page`}
                  type="text"
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="/tools/"
                  value={contextPath}
                  onChange={event => setContextPath(event.target.value)}
                  aria-describedby={`${idBase}-page-hint`}
                />
                <FieldDescription id={`${idBase}-page-hint`}>
                  An address on this site that starts with /, for example /tools/. Leave it empty for a general
                  question.
                </FieldDescription>
              </Field>
            )}

            <Field>
              <FieldLabel htmlFor={`${idBase}-question`}>
                {mode === 'page' ? 'Your question about this page' : 'Your question'}
              </FieldLabel>
              <Textarea
                id={`${idBase}-question`}
                ref={questionRef}
                rows={3}
                placeholder={
                  mode === 'page'
                    ? 'Ask a question about this page...'
                    : 'Ask about Oriz tools, guides, data or cards...'
                }
                value={question}
                onChange={event => setQuestion(event.target.value)}
                onKeyDown={onQuestionKey}
                aria-describedby={`${idBase}-question-hint`}
              />
              <FieldDescription id={`${idBase}-question-hint`}>
                Press Send, or <Kbd className="text-foreground">Ctrl</Kbd> +{' '}
                <Kbd className="text-foreground">Enter</Kbd>. Do not type passwords, ID numbers or bank details.
              </FieldDescription>
            </Field>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" disabled={busy}>
                <ArrowUpIcon aria-hidden="true" />
                Send
              </Button>
              {busy && (
                <Button type="button" variant="outline" onClick={stop}>
                  <SquareIcon aria-hidden="true" />
                  Stop
                </Button>
              )}
              {!busy && hasQuestion && (
                <Button type="button" variant="outline" onClick={retry}>
                  <RotateCcwIcon aria-hidden="true" />
                  Retry
                </Button>
              )}
              {!busy && turns.length > 0 && (
                <Button type="button" variant="ghost" onClick={clearChat}>
                  <Trash2Icon aria-hidden="true" />
                  Clear chat
                </Button>
              )}
            </div>
          </form>
        </CardFooter>
      </Card>

      {showPuter && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => void continueWithPuter()}
            disabled={puterBusy}
          >
            <LogInIcon aria-hidden="true" />
            Continue with Puter (free, needs a Puter account)
          </Button>
        </div>
      )}

      <Collapsible
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        className="rounded-xl border bg-card text-card-foreground shadow-xs"
      >
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <span className="flex items-center gap-2">
              <KeyRoundIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>Use your own key (gpt4free, OpenRouter, Gemini or Groq)</span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              {keyIds.length > 0 && <Badge variant="secondary">{keyIds.length} added</Badge>}
              <ChevronDownIcon
                className={cn('size-4 text-muted-foreground transition-transform', settingsOpen && 'rotate-180')}
                aria-hidden="true"
              />
            </span>
          </button>
        </CollapsibleTrigger>

        <CollapsibleContent className="space-y-4 border-t px-4 py-4">
          <p className="text-sm text-muted-foreground">
            Your key stays in this tab's memory and goes only to the provider you pick, never to Oriz. It is tried after
            the free options.
          </p>

          {keyIds.length > 0 && (
            <ul className="space-y-2">
              {keyIds.map(id => (
                <li
                  key={id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{BYOK_PROVIDERS[id].label}</span>
                    <Badge variant="outline">{savedIds.includes(id) ? 'Saved on this device' : 'This tab only'}</Badge>
                  </span>
                  <Button type="button" variant="outline" size="sm" onClick={() => void forgetKey(id)}>
                    <Trash2Icon aria-hidden="true" />
                    Forget {BYOK_PROVIDERS[id].label} key
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <form className="space-y-4" onSubmit={event => void saveKey(event)}>
            <Field>
              <FieldLabel htmlFor={`${idBase}-provider`}>Provider</FieldLabel>
              <NativeSelect
                id={`${idBase}-provider`}
                className="w-full"
                value={keyProvider}
                onChange={event => {
                  if (isByokId(event.target.value)) setKeyProvider(event.target.value);
                }}
              >
                {BYOK_ORDER.map(id => (
                  <NativeSelectOption key={id} value={id}>
                    {BYOK_PROVIDERS[id].label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <FieldDescription>{keyMeta.privacyNote}</FieldDescription>
            </Field>

            <Field>
              <FieldLabel htmlFor={`${idBase}-key`}>{keyMeta.label} API key</FieldLabel>
              <Input
                id={`${idBase}-key`}
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={keyInput}
                onChange={event => setKeyInput(event.target.value)}
                aria-describedby={`${idBase}-key-hint`}
              />
              <FieldDescription id={`${idBase}-key-hint`}>
                Get a key at <a href={keyMeta.keyUrl}>{keyMeta.keyUrl.replace('https://', '')}</a>.
              </FieldDescription>
            </Field>

            <Field>
              <FieldLabel htmlFor={`${idBase}-model`}>{keyMeta.label} model</FieldLabel>
              <Input
                id={`${idBase}-model`}
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={models[keyProvider]}
                onChange={event => {
                  const value = event.target.value;
                  setModels(current => ({ ...current, [keyProvider]: value }));
                }}
              />
            </Field>

            <Field orientation="horizontal">
              <Checkbox
                id={`${idBase}-remember`}
                checked={remember}
                onCheckedChange={checked => setRemember(checked === true)}
              />
              <FieldLabel htmlFor={`${idBase}-remember`} className="font-normal">
                Remember on this device (saved encrypted in this browser)
              </FieldLabel>
            </Field>

            <div>
              <Button type="submit">Add key</Button>
            </div>
          </form>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
