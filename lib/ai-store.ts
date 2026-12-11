'use client';

import { type AiSettingsStore, createAiSettingsStore } from '@chirag127/ai-settings';

let store: AiSettingsStore | undefined;
let serverStore: AiSettingsStore | undefined;

/**
 * The one AI settings store for this tab. Every app on oriz.in reads the same localStorage key, so a change
 * here applies to all of them. During the static build (no window) it returns an in-memory store with the
 * default settings, so pages can render the panel into the static HTML.
 */
export function getAiStore(): AiSettingsStore {
  if (typeof window === 'undefined') {
    serverStore ??= createAiSettingsStore({ storage: null });
    return serverStore;
  }
  store ??= createAiSettingsStore();
  return store;
}
