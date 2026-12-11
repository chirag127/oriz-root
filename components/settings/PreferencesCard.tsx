'use client';

import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';
import { readAdsOff, setAdsOff, subscribeAdsState } from '@chirag127/ads';
import {
  ConfirmDialog,
  clearAiConsent,
  SettingsFileFields,
  SwitchField,
  useAiSettings,
  useHydrated,
} from '@chirag127/ai-settings';
import { ConsentSettingsButton, useConsent } from '@chirag127/consent';
import {
  applyTheme,
  resolveTheme,
  SIDEBAR_COLLAPSED_STORAGE_KEY,
  THEME_STORAGE_KEY,
} from '@chirag127/layout';
import { isEnabled, providerInfo } from '@chirag127/oz-ai';
import { Monitor, Moon, Sun } from 'lucide-react';
import { type ReactNode, useEffect, useId, useState, useSyncExternalStore } from 'react';
import { SmartLink } from '@/components/shell/SmartLink';
import { getAiStore } from '@/lib/ai-store';
import { settingsExportText, settingsImport } from '@/lib/settings-file';

export const CARD = 'space-y-4 rounded-xl border bg-card p-5 text-card-foreground';
export const CARD_TITLE = 'text-lg font-semibold';
export const HELP = 'text-sm leading-normal text-muted-foreground';
export const BUTTON =
  'inline-flex h-11 shrink-0 items-center justify-center rounded-md border border-input bg-background px-4 text-base font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none';

type ThemeChoice = 'light' | 'dark' | 'system';

function readThemeChoice(): ThemeChoice {
  try {
    const v = window.localStorage.getItem(THEME_STORAGE_KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

function prefersDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function saveThemeChoice(choice: ThemeChoice) {
  try {
    if (choice === 'system') window.localStorage.removeItem(THEME_STORAGE_KEY);
    else window.localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // Blocked storage: the choice lasts for this page only.
  }
  applyTheme(document.documentElement, resolveTheme(choice === 'system' ? null : choice, prefersDark()));
}

const THEMES: readonly { value: ThemeChoice; label: string; icon: ReactNode }[] = [
  { value: 'light', label: 'Light', icon: <Sun className="size-4" aria-hidden="true" /> },
  { value: 'dark', label: 'Dark', icon: <Moon className="size-4" aria-hidden="true" /> },
  { value: 'system', label: 'System', icon: <Monitor className="size-4" aria-hidden="true" /> },
];

function ThemeChooser() {
  const labelId = useId();
  const [choice, setChoice] = useState<ThemeChoice>('system');
  useEffect(() => setChoice(readThemeChoice()), []);
  // In System mode, follow the device when it switches between light and dark.
  useEffect(() => {
    if (choice !== 'system' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme(document.documentElement, resolveTheme(null, mq.matches));
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [choice]);

  return (
    <div className="space-y-2">
      <p id={labelId} className="text-base font-medium">
        Theme
      </p>
      <ToggleGroup
        aria-labelledby={labelId}
        value={[choice]}
        onValueChange={(next) => {
          const picked = next[0] as ThemeChoice | undefined;
          if (!picked) return;
          setChoice(picked);
          saveThemeChoice(picked);
        }}
        className="inline-flex flex-wrap gap-1 rounded-lg border border-input p-1"
      >
        {THEMES.map((t) => (
          <Toggle
            key={t.value}
            value={t.value}
            className="inline-flex h-11 min-w-24 items-center justify-center gap-2 rounded-md px-3 text-base font-medium transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[pressed]:bg-primary data-[pressed]:text-primary-foreground motion-reduce:transition-none"
          >
            {t.icon}
            {t.label}
          </Toggle>
        ))}
      </ToggleGroup>
    </div>
  );
}

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

/** Remembered desktop sidebar state, shared by every Oriz app on this origin. The shell reads it on page load. */
function SidebarPreference() {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => setCollapsed(readCollapsed()), []);
  const change = (next: boolean) => {
    setCollapsed(next);
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(next));
    } catch {
      // Blocked storage: the choice lasts for this page only.
    }
  };
  return (
    <SwitchField
      label="Start with the sidebar collapsed"
      help="On wide screens the sidebar shrinks to an icon rail. It applies to every Oriz app from the next page you open."
      checked={collapsed}
      onCheckedChange={change}
    />
  );
}

export function AppearanceCard() {
  return (
    <div className={CARD}>
      <ThemeChooser />
      <SidebarPreference />
      <p className={HELP}>
        To make text bigger, use your browser zoom (Ctrl and +). Oriz follows your device&apos;s reduced
        motion and high contrast settings.
      </p>
    </div>
  );
}

const getAdsOff = () => readAdsOff();
const getServerAdsOff = () => false;

function ConsentState() {
  const { choice, ready } = useConsent();
  const text = !ready ? '' : choice === null ? 'Not asked' : choice.analytics ? 'Allowed' : 'Declined';
  return <span className="inline-block min-w-20 font-medium">{text}</span>;
}

export function PrivacyCard() {
  const adsOff = useSyncExternalStore(subscribeAdsState, getAdsOff, getServerAdsOff);
  return (
    <div className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-base">
            Analytics consent: <ConsentState />
          </p>
          <p className={HELP}>Optional analytics load only after you choose Accept.</p>
        </div>
        <ConsentSettingsButton className={BUTTON}>Change</ConsentSettingsButton>
      </div>
      <SwitchField
        label="Show ads on this device"
        help="Ads help keep these tools free. Settings and sign-in pages never show ads."
        checked={!adsOff}
        onCheckedChange={(show) => setAdsOff(!show)}
      />
      <p className="text-base">
        <SmartLink
          href="/privacy/"
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          Privacy notice
        </SmartLink>
      </p>
    </div>
  );
}

const RESET_KEYS = [THEME_STORAGE_KEY, SIDEBAR_COLLAPSED_STORAGE_KEY] as const;

export function DataCard() {
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState(false);
  const resetAll = () => {
    getAiStore().reset();
    clearAiConsent();
    setAdsOff(false);
    try {
      for (const key of RESET_KEYS) window.localStorage.removeItem(key);
    } catch {
      // Blocked storage: nothing stored to reset.
    }
    applyTheme(document.documentElement, resolveTheme(null, prefersDark()));
    setConfirm(false);
    setDone(true);
  };
  return (
    <div className={CARD}>
      <p className={HELP}>
        Save all your Oriz settings (theme, sidebar, ads and AI) to a file, or load them from one.
      </p>
      <SettingsFileFields
        fileName="oriz-settings.json"
        exportText={(includeKeys) => settingsExportText(getAiStore(), includeKeys)}
        importText={(text) => {
          settingsImport(getAiStore(), text);
          if (typeof window !== 'undefined') window.location.reload();
        }}
      />
      <div className="border-t pt-4">
        <button type="button" className={`${BUTTON} text-destructive`} onClick={() => setConfirm(true)}>
          Reset all settings
        </button>
        {done && (
          <p role="status" className={`${HELP} mt-2`}>
            All settings are back to the defaults.
          </p>
        )}
      </div>
      <ConfirmDialog
        open={confirm}
        title="Reset all settings?"
        description="This sets theme, sidebar, ads and every AI setting, including your API keys, back to the defaults on this device. When you are signed in, the reset also syncs to your account."
        confirmLabel="Reset all"
        onConfirm={resetAll}
        onCancel={() => setConfirm(false)}
      />
    </div>
  );
}

/** "AI" link card on /settings/. The live line appears after hydration in a reserved line, so nothing shifts. */
export function AiLinkCard() {
  const s = useAiSettings(getAiStore());
  const hydrated = useHydrated();
  const on = s.order.filter((id) => !providerInfo(id).hidden && isEnabled(id, s.enabled));
  const first = on[0] ? providerInfo(on[0]).label : undefined;
  return (
    <div className={CARD}>
      <p className="text-base">Choose AI services, their order, your own keys and privacy per feature.</p>
      <p className={`${HELP} min-h-6`} aria-live="polite">
        {hydrated ? `${on.length} services on.${first ? ` First: ${first}.` : ''}` : ''}
      </p>
      <SmartLink
        href="/settings/ai/"
        className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-4 text-base font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none"
      >
        Open AI settings
      </SmartLink>
    </div>
  );
}
