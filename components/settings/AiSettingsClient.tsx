'use client';

import { AiSettingsPanel, type AiSettingsStore } from '@chirag127/ai-settings';
import { finishOpenRouterConnect } from '@chirag127/oz-ai';
import { useEffect, useState } from 'react';
import { AI_FEATURES } from '@/lib/ai-features';
import { getAiStore } from '@/lib/ai-store';

/** The page OpenRouter sends the visitor back to after Connect (PKCE). */
export const OPENROUTER_CALLBACK_PATH = '/settings/';

/**
 * The full kit AI settings panel: provider order (drag plus keyboard buttons), on/off, model per tier with a live
 * List, timeouts, retries, privacy per feature for all 10 apps, download rules, English switch, Ollama Connect
 * (touches localhost only after Connect), BYOK keys, usage, consent, import/export (keys only when ticked) and reset.
 */
export function AiSettingsClient() {
  const [store, setStore] = useState<AiSettingsStore | null>(null);
  const [callbackUrl, setCallbackUrl] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const s = getAiStore();
    setStore(s);
    setCallbackUrl(`${window.location.origin}${OPENROUTER_CALLBACK_PATH}`);
    finishOpenRouterConnect()
      .then((key) => {
        if (!key) return;
        s.update({ keys: { ...s.get().keys, openrouter: key } });
        window.history.replaceState(null, '', `${window.location.pathname}#ai`);
        setNotice({ ok: true, text: 'OpenRouter is connected. The key is saved on this device.' });
      })
      .catch((error: unknown) =>
        setNotice({ ok: false, text: error instanceof Error ? error.message : 'OpenRouter connect failed.' }),
      );
  }, []);

  if (!store) return <p className="text-sm text-muted-foreground">Loading AI settings...</p>;

  return (
    <div className="space-y-4">
      {notice && (
        <p
          role={notice.ok ? 'status' : 'alert'}
          className={`rounded-md border px-3 py-2 text-sm ${notice.ok ? 'bg-muted/40' : 'text-destructive'}`}
        >
          {notice.text}
        </p>
      )}
      <AiSettingsPanel store={store} openRouterCallbackUrl={callbackUrl} features={AI_FEATURES} showOllama />
    </div>
  );
}
