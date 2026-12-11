'use client';

import { AiSettingsPanel } from '@chirag127/ai-settings';
import { finishOpenRouterConnect } from '@chirag127/oz-ai';
import { useEffect, useState } from 'react';
import { AI_FEATURES } from '@/lib/ai-features';
import { getAiStore } from '@/lib/ai-store';

/** The page OpenRouter sends the visitor back to after Connect (PKCE). */
export const OPENROUTER_CALLBACK_PATH = '/settings/ai/';

/**
 * The full kit AI settings panel. It is in the static HTML with the default settings, so nothing shifts while
 * it loads; the stored settings show right after hydration. Providers in four groups with one-line rows,
 * "Try my own keys first", privacy per feature grouped by app, downloads, English, consent and reset.
 */
export function AiSettingsClient() {
  // The static HTML renders the panel with the default settings (getAiStore has no storage on the server).
  const [store] = useState(getAiStore);
  const [callbackUrl, setCallbackUrl] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setCallbackUrl(`${window.location.origin}${OPENROUTER_CALLBACK_PATH}`);
    finishOpenRouterConnect()
      .then((key) => {
        if (!key) return;
        store.update({ keys: { ...store.get().keys, openrouter: key } });
        window.history.replaceState(null, '', window.location.pathname);
        setNotice({ ok: true, text: 'OpenRouter is connected. The key is saved and syncs to your account.' });
      })
      .catch((error: unknown) =>
        setNotice({ ok: false, text: error instanceof Error ? error.message : 'OpenRouter connect failed.' }),
      );
  }, [store]);

  return (
    <div className="space-y-4">
      {notice && (
        <p
          role={notice.ok ? 'status' : 'alert'}
          className={`rounded-md border px-3 py-2 text-base ${notice.ok ? 'bg-muted/40' : 'text-destructive'}`}
        >
          {notice.text}
        </p>
      )}
      <AiSettingsPanel store={store} openRouterCallbackUrl={callbackUrl} features={AI_FEATURES} showOllama />
    </div>
  );
}
