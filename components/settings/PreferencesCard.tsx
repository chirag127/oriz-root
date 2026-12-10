'use client';

import { AdsToggle } from '@chirag127/ads';
import { ConsentSettingsButton } from '@chirag127/consent';
import { ThemeToggle } from '@chirag127/layout';

export function PreferencesCard() {
  return (
    <div className="space-y-5 rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Theme</p>
          <p className="text-sm text-muted-foreground">Light, dark or follow your device.</p>
        </div>
        <ThemeToggle />
      </div>
      <AdsToggle />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Analytics consent</p>
          <p className="text-sm text-muted-foreground">
            Change or withdraw your cookie and analytics choice.
          </p>
        </div>
        <ConsentSettingsButton className="inline-flex h-9 items-center rounded-md border bg-background px-3 text-sm font-medium hover:bg-accent">
          Privacy choices
        </ConsentSettingsButton>
      </div>
    </div>
  );
}
