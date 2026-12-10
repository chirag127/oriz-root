'use client';

import { type AiSettingsStore, createAiSettingsStore } from '@chirag127/ai-settings';

let store: AiSettingsStore | undefined;

/**
 * The one AI settings store for this tab. Every app on oriz.in reads the same localStorage key, so a change
 * here applies to all of them. Call it only in the browser (effects or event handlers).
 */
export function getAiStore(): AiSettingsStore {
  store ??= createAiSettingsStore();
  return store;
}
