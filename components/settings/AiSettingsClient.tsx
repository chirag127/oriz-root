'use client';

import { AiSettingsPanel, type AiSettingsStore, parseSettings } from '@chirag127/ai-settings';
import { finishOpenRouterConnect } from '@chirag127/oz-ai';
import { type ChangeEvent, useEffect, useState } from 'react';
import { getAiStore } from '@/lib/ai-store';

const BUTTON =
  'inline-flex h-9 items-center justify-center rounded-md border bg-background px-3 text-sm font-medium hover:bg-accent';

export function AiSettingsClient() {
  const [store, setStore] = useState<AiSettingsStore | null>(null);
  const [callbackUrl, setCallbackUrl] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const s = getAiStore();
    setStore(s);
    setCallbackUrl(`${window.location.origin}/settings/ai/`);
    finishOpenRouterConnect()
      .then((key) => {
        if (!key) return;
        s.update({ keys: { ...s.get().keys, openrouter: key } });
        window.history.replaceState(null, '', window.location.pathname);
        setNotice('OpenRouter is connected. The key is saved on this device.');
      })
      .catch((error: unknown) =>
        setNotice(error instanceof Error ? error.message : 'OpenRouter connect failed.'),
      );
  }, []);

  if (!store) return <p className="text-sm text-muted-foreground">Loading AI settings...</p>;

  return (
    <div className="space-y-6">
      {notice && (
        <p role="status" className="rounded-md border bg-muted/40 px-3 py-2 text-sm">
          {notice}
        </p>
      )}
      <AiSettingsPanel store={store} openRouterCallbackUrl={callbackUrl} />
      <ImportExport store={store} onNotice={setNotice} />
    </div>
  );
}

function ImportExport({ store, onNotice }: { store: AiSettingsStore; onNotice: (text: string) => void }) {
  const exportFile = () => {
    const blob = new Blob([`${JSON.stringify(store.get(), null, 2)}\n`], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'oriz-ai-settings.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    try {
      const { updatedAt: _ignored, ...patch } = parseSettings(JSON.parse(await file.text()));
      store.update(patch);
      onNotice('Settings imported.');
    } catch {
      onNotice('That file is not a valid Oriz AI settings file.');
    }
  };

  return (
    <section aria-labelledby="ai-backup" className="space-y-3 rounded-xl border bg-card p-5">
      <h2 id="ai-backup" className="text-base font-semibold">
        Back up or move your AI settings
      </h2>
      <p className="text-sm text-muted-foreground">
        The export file holds your provider order, switches, models and API keys in plain text. Keep it
        private.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BUTTON} onClick={exportFile}>
          Export settings
        </button>
        <label className={`${BUTTON} cursor-pointer`}>
          Import settings
          <input type="file" accept="application/json,.json" className="sr-only" onChange={importFile} />
        </label>
      </div>
    </section>
  );
}
