'use client';

import { AdsToggle } from '@chirag127/ads';
import { ConsentSettingsButton } from '@chirag127/consent';
import { SIDEBAR_COLLAPSED_STORAGE_KEY, ThemeToggle } from '@chirag127/layout';
import { useEffect, useId, useState } from 'react';

const BUTTON =
  'inline-flex h-9 items-center rounded-md border bg-background px-3 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none';

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

/** Remembered desktop sidebar state, shared by every Oriz app on this origin. The shell reads it on page load. */
function SidebarPreference() {
  const id = useId();
  const [collapsed, setCollapsed] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => setCollapsed(readCollapsed()), []);

  const change = (next: boolean) => {
    setCollapsed(next);
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(next));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <label htmlFor={id} className="text-sm font-medium">
          Start with the sidebar collapsed
        </label>
        <p className="text-sm text-muted-foreground">
          On wide screens the sidebar shrinks to an icon rail and opens when you point at it or tab into it.
        </p>
        {saved && (
          <p role="status" className="text-xs text-muted-foreground">
            Saved. It applies to every Oriz app on the next page you open.
          </p>
        )}
      </div>
      <input
        id={id}
        type="checkbox"
        className="size-4"
        checked={collapsed}
        onChange={(e) => change(e.target.checked)}
      />
    </div>
  );
}

export function DisplayCard() {
  return (
    <div className="space-y-5 rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Theme</p>
          <p className="text-sm text-muted-foreground">Light, dark or follow your device.</p>
        </div>
        <ThemeToggle />
      </div>
      <SidebarPreference />
    </div>
  );
}

export function PrivacyCard() {
  return (
    <div className="space-y-5 rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Analytics consent</p>
          <p className="text-sm text-muted-foreground">
            Change or withdraw your cookie and analytics choice.
          </p>
        </div>
        <ConsentSettingsButton className={BUTTON}>Privacy choices</ConsentSettingsButton>
      </div>
      <AdsToggle />
    </div>
  );
}
