import { readAdsOff, setAdsOff } from '@chirag127/ads';
import { type AiSettingsStore, SETTINGS_EXPORT_FORMAT } from '@chirag127/ai-settings';
import { SIDEBAR_COLLAPSED_STORAGE_KEY, THEME_STORAGE_KEY } from '@chirag127/layout';

/** The `format` field of the general Oriz settings file ("Your data" card on /settings/). */
export const ORIZ_SETTINGS_FORMAT = 'oriz-settings';
export const ORIZ_SETTINGS_VERSION = 1;

type ThemeChoice = 'light' | 'dark' | 'system';

export interface OrizSettingsFile {
  format: typeof ORIZ_SETTINGS_FORMAT;
  version: number;
  theme: ThemeChoice;
  sidebarCollapsed: boolean;
  adsOff: boolean;
  /** The AI settings file (`oz-ai-settings`), with API keys only when the user turned that on. */
  ai: unknown;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function safeLocal(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

function read(storage: Storage | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** The whole settings file as JSON. API keys are in it only when `includeKeys` is true (off by default). */
export function settingsExportText(
  store: AiSettingsStore,
  includeKeys: boolean,
  storage: Storage | undefined = safeLocal(),
): string {
  const theme = read(storage, THEME_STORAGE_KEY);
  const file: OrizSettingsFile = {
    format: ORIZ_SETTINGS_FORMAT,
    version: ORIZ_SETTINGS_VERSION,
    theme: theme === 'light' || theme === 'dark' ? theme : 'system',
    sidebarCollapsed: read(storage, SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true',
    adsOff: readAdsOff(storage),
    ai: JSON.parse(store.exportJson({ includeKeys })),
  };
  return JSON.stringify(file, null, 2);
}

/**
 * Applies a settings file. Accepts the general Oriz file or a plain AI settings file. A file without keys keeps
 * the keys on this device. Throws with a plain message on anything else.
 */
export function settingsImport(
  store: AiSettingsStore,
  text: string,
  storage: Storage | undefined = safeLocal(),
): void {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not a settings file (it is not valid JSON).');
  }
  if (!isRecord(data)) throw new Error('This file is not a settings file.');
  if (data.format === SETTINGS_EXPORT_FORMAT) {
    store.importJson(text);
    return;
  }
  if (data.format !== ORIZ_SETTINGS_FORMAT) throw new Error('This file is not an Oriz settings file.');
  if (data.ai !== undefined) store.importJson(JSON.stringify(data.ai));
  try {
    if (data.theme === 'light' || data.theme === 'dark') storage?.setItem(THEME_STORAGE_KEY, data.theme);
    else if (data.theme === 'system') storage?.removeItem(THEME_STORAGE_KEY);
    if (typeof data.sidebarCollapsed === 'boolean') {
      storage?.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(data.sidebarCollapsed));
    }
  } catch {
    // Blocked storage: theme and sidebar stay as they are.
  }
  if (typeof data.adsOff === 'boolean') setAdsOff(data.adsOff, storage);
}
