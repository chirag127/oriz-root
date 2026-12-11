'use client';

import { useOptionalUser } from '@chirag127/auth/react';
import { useEffect, useId, useState } from 'react';
import {
  browserPushDeps,
  disableAlerts,
  enableAlerts,
  PUSH_TOPICS,
  type PushState,
  type PushTopic,
  pushSupported,
  readPushState,
} from '@/lib/push-alerts';

const BUTTON =
  'inline-flex h-9 items-center rounded-md border bg-background px-3 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50 motion-reduce:transition-none';

const VAPID_KEY = process.env.NEXT_PUBLIC_FCM_VAPID_KEY?.trim() || undefined;

const deps = browserPushDeps(async () => {
  const { getFirebaseAuth } = await import('@chirag127/auth');
  return (await getFirebaseAuth()).app;
});

const REASONS = {
  denied: 'Notifications are blocked for oriz.in. Allow them in your browser site settings, then try again.',
  dismissed: 'No alerts set up. Press the button again when you are ready.',
  'no-topics': 'Pick at least one kind of alert.',
} as const;

/** "Get alerts": opt-in web push. No prompt on page load; the browser asks only after the button press. */
export function GetAlerts() {
  const ctx = useOptionalUser();
  const uid = ctx?.user?.uid ?? null;
  const groupId = useId();
  const [supported, setSupported] = useState<boolean | null>(null);
  const [state, setState] = useState<PushState | null>(null);
  const [topics, setTopics] = useState<PushTopic[]>(PUSH_TOPICS.map((t) => t.id));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    setSupported(pushSupported());
    setState(readPushState());
  }, []);

  const toggle = (id: PushTopic, on: boolean) =>
    setTopics((list) => (on ? [...new Set([...list, id])] : list.filter((t) => t !== id)));

  const turnOn = async () => {
    if (!uid) return;
    setBusy(true);
    setMessage('');
    try {
      const result = await enableAlerts(deps, { uid, topics, vapidKey: VAPID_KEY });
      if (result.ok) {
        setState(result.state);
        setMessage('Alerts are on for this browser.');
      } else {
        setMessage(REASONS[result.reason]);
      }
    } catch (error) {
      console.error('Push alerts failed to start', error);
      setMessage('Alerts could not be turned on in this browser. Please try again later.');
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    if (!state) return;
    setBusy(true);
    setMessage('');
    try {
      await disableAlerts(deps, state, { currentUid: uid });
      setState(null);
      setMessage('Alerts are off for this browser.');
    } catch (error) {
      console.error('Push alerts failed to stop', error);
      setMessage('Alerts could not be turned off. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div id="alerts" className="scroll-mt-6 space-y-3 rounded-xl border bg-card p-5 text-sm">
      <div>
        <p className="font-medium">Alerts for new guides and tools</p>
        <p className="text-muted-foreground">
          Optional browser notifications, at most a few a month. Your browser asks for permission only after
          you press the button.
        </p>
      </div>
      {supported === false ? (
        <p className="text-muted-foreground">
          This browser cannot show web push alerts. On iPhone and iPad, add oriz.in to your Home Screen first.
        </p>
      ) : state ? (
        <div className="flex flex-wrap items-center gap-3">
          <p>
            On for:{' '}
            {PUSH_TOPICS.filter((t) => state.topics.includes(t.id))
              .map((t) => t.label)
              .join(', ')}
          </p>
          <button type="button" className={BUTTON} disabled={busy} onClick={() => void turnOff()}>
            Stop alerts
          </button>
        </div>
      ) : !ctx ? (
        <p className="text-muted-foreground">Alerts need sign-in, which is not set up on this build.</p>
      ) : !uid ? (
        <p className="text-muted-foreground">
          Sign in above to get alerts. Your alert choice is saved in your account.
        </p>
      ) : (
        <div className="space-y-3">
          <fieldset aria-labelledby={groupId} className="space-y-2">
            <legend id={groupId} className="sr-only">
              Kinds of alerts
            </legend>
            {PUSH_TOPICS.map((t) => (
              <label key={t.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="size-4"
                  checked={topics.includes(t.id)}
                  onChange={(e) => toggle(t.id, e.target.checked)}
                />
                {t.label}
              </label>
            ))}
          </fieldset>
          <button type="button" className={BUTTON} disabled={busy} onClick={() => void turnOn()}>
            Get alerts
          </button>
        </div>
      )}
      {message && (
        <p role="status" className="text-muted-foreground">
          {message}
        </p>
      )}
    </div>
  );
}
