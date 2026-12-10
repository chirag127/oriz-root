import { useCallback, useEffect, useId, useState } from 'react';
import {
  CircleCheckIcon,
  CircleXIcon,
  DownloadIcon,
  InfoIcon,
  Loader2Icon,
  LogOutIcon,
  MailIcon,
  RefreshCwIcon,
  Trash2Icon,
  TriangleAlertIcon,
} from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import type { SyncEvent } from './background-sync';
import type { FirebaseWebConfig } from './config';
import { describeAuthError } from './errors';
import type { ProviderId, SignedInUser } from './firebase-client';
import {
  clearLocalState,
  deletePreset,
  exportLocalState,
  listFavourites,
  listPresets,
  listShortlist,
  setFavourite,
  setShortlisted,
  SYNC_CHANGE_EVENT,
} from './local-store';
import { isPendingDelete } from './session-flags';
import type { PresetValue } from './sync-model';

export interface AccountPanelProps {
  readonly config: FirebaseWebConfig | null;
}

type BannerTone = 'info' | 'success' | 'warning' | 'error';

interface Banner {
  readonly tone: BannerTone;
  readonly label: string;
  readonly text: string;
}

interface DeviceSnapshot {
  readonly presets: readonly PresetValue[];
  readonly shortlist: readonly string[];
  readonly favourites: readonly string[];
}

function readSnapshot(): DeviceSnapshot {
  return {
    presets: listPresets(),
    shortlist: listShortlist(),
    favourites: listFavourites(),
  };
}

function StatusIcon({ tone }: { readonly tone: BannerTone }) {
  if (tone === 'success') return <CircleCheckIcon aria-hidden="true" />;
  if (tone === 'error') return <CircleXIcon aria-hidden="true" />;
  if (tone === 'warning') return <TriangleAlertIcon aria-hidden="true" />;
  return <InfoIcon aria-hidden="true" />;
}

function AlertBox({ banner }: { readonly banner: Banner | null }) {
  if (!banner) return null;
  const role = banner.tone === 'error' ? 'alert' : 'status';
  return (
    <Alert variant={banner.tone === 'error' ? 'destructive' : 'default'} role={role}>
      <StatusIcon tone={banner.tone} />
      <AlertTitle>{banner.label}</AlertTitle>
      <AlertDescription>{banner.text}</AlertDescription>
    </Alert>
  );
}

function formatTime(ms: number): string {
  try {
    return new Date(ms).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'just now';
  }
}

export default function AccountPanel({ config }: AccountPanelProps) {
  const [snapshot, setSnapshot] = useState<DeviceSnapshot>({ presets: [], shortlist: [], favourites: [] });
  const [user, setUser] = useState<SignedInUser | null>(null);
  const [authReady, setAuthReady] = useState(config === null);
  const [busy, setBusy] = useState<string | null>(null);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [syncText, setSyncText] = useState<string>('Not synced yet.');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [needsLinkEmail, setNeedsLinkEmail] = useState(false);
  const [clearDeviceWithCloud, setClearDeviceWithCloud] = useState(true);

  const emailInputId = useId();
  const emailHintId = useId();
  const emailErrId = useId();
  const deleteCheckId = useId();

  const refreshLocal = useCallback(() => {
    setSnapshot(readSnapshot());
  }, []);

  useEffect(() => {
    refreshLocal();
    const onLocalChange = () => refreshLocal();
    window.addEventListener(SYNC_CHANGE_EVENT, onLocalChange);
    window.addEventListener('storage', onLocalChange);
    return () => {
      window.removeEventListener(SYNC_CHANGE_EVENT, onLocalChange);
      window.removeEventListener('storage', onLocalChange);
    };
  }, [refreshLocal]);

  useEffect(() => {
    if (!config) return;
    let active = true;
    let unsubUser: (() => void) | undefined;
    let unsubSync: (() => void) | undefined;

    void (async () => {
      try {
        const [client, bg] = await Promise.all([import('./firebase-client'), import('./background-sync')]);
        if (!active) return;

        unsubUser = bg.addUserListener(nextUser => {
          if (!active) return;
          setUser(nextUser);
          setAuthReady(true);
          if (!nextUser) {
            setSyncText('Signed out. Items stay on this device.');
          } else if (isPendingDelete()) {
            setSyncText('Sync is paused while your cloud deletion is unfinished.');
          }
        });

        unsubSync = bg.addSyncListener((event: SyncEvent) => {
          if (!active) return;
          if (event.status === 'synced') {
            setSyncText(`Synced at ${formatTime(event.at)}.`);
            refreshLocal();
          } else if (event.status === 'paused') {
            setSyncText('Sync is paused while cloud deletion is unfinished.');
          } else if (event.status === 'error') {
            setSyncText(event.message);
          }
        });

        await bg.startBackgroundSync(config);

        const redirected = await client.completeRedirect(config);
        if (redirected && active) {
          setBanner({ tone: 'success', label: 'Signed in', text: 'Your device items are merging with your account.' });
        }

        const linkStatus = await client.completeEmailLink(config, window.location.href);
        if (active && linkStatus === 'signed-in') {
          window.history.replaceState({}, '', window.location.pathname);
          setBanner({ tone: 'success', label: 'Signed in', text: 'Email link confirmed. Syncing your saved items.' });
        } else if (active && linkStatus === 'needs-email') {
          setNeedsLinkEmail(true);
          setBanner({
            tone: 'info',
            label: 'Confirm your email',
            text: 'You opened this sign-in link on a different device. Enter your email address below to finish signing in.',
          });
        }
      } catch (error) {
        if (!active) return;
        setAuthReady(true);
        setBanner({ tone: 'error', label: 'Sign-in error', text: describeAuthError(error) });
      }
    })();

    return () => {
      active = false;
      unsubUser?.();
      unsubSync?.();
    };
  }, [config, refreshLocal]);

  async function handleProviderSignIn(provider: ProviderId) {
    if (!config) return;
    setBusy(provider);
    setBanner(null);
    try {
      const client = await import('./firebase-client');
      await client.signInWithProvider(config, provider);
      setBanner({ tone: 'success', label: 'Signed in', text: 'Merging your saved items.' });
    } catch (error) {
      setBanner({ tone: 'error', label: 'Could not sign in', text: describeAuthError(error) });
    } finally {
      setBusy(null);
    }
  }

  async function handleEmailSubmit(event: { preventDefault(): void }) {
    event.preventDefault();
    if (!config) return;
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@') || !trimmed.includes('.')) {
      setEmailError('Enter a valid email address, like name@example.com.');
      return;
    }
    setEmailError(null);
    setBusy('email');
    setBanner(null);
    try {
      const client = await import('./firebase-client');
      if (needsLinkEmail) {
        const status = await client.completeEmailLink(config, window.location.href, trimmed);
        if (status === 'signed-in') {
          setNeedsLinkEmail(false);
          window.history.replaceState({}, '', window.location.pathname);
          setBanner({ tone: 'success', label: 'Signed in', text: 'Email link confirmed. Syncing your saved items.' });
        }
      } else {
        const returnUrl = `${window.location.origin}/account/`;
        await client.sendEmailLink(config, trimmed, returnUrl);
        setBanner({
          tone: 'success',
          label: 'Check your inbox',
          text: `We sent a one-time sign-in link to ${trimmed}. Open it on this device to finish.`,
        });
      }
    } catch (error) {
      setBanner({ tone: 'error', label: 'Email link failed', text: describeAuthError(error) });
    } finally {
      setBusy(null);
    }
  }

  async function handleSyncNow() {
    if (!config) return;
    setBusy('sync');
    setBanner(null);
    try {
      const bg = await import('./background-sync');
      await bg.requestSync();
    } catch (error) {
      setBanner({ tone: 'error', label: 'Sync failed', text: describeAuthError(error) });
    } finally {
      setBusy(null);
    }
  }

  async function handleSignOut() {
    if (!config) return;
    setBusy('signout');
    setBanner(null);
    try {
      const client = await import('./firebase-client');
      await client.signOutUser(config);
      setBanner({
        tone: 'info',
        label: 'Signed out',
        text: 'Your saved items remain on this device and will no longer sync.',
      });
    } catch (error) {
      setBanner({ tone: 'error', label: 'Could not sign out', text: describeAuthError(error) });
    } finally {
      setBusy(null);
    }
  }

  function handleExport() {
    const json = exportLocalState();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'oriz-saved-data.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setBanner({ tone: 'success', label: 'Exported', text: 'Downloaded oriz-saved-data.json from this device.' });
  }

  function handleClearDevice() {
    const ok = clearLocalState();
    refreshLocal();
    if (ok) {
      setBanner({
        tone: 'success',
        label: 'Device data cleared',
        text: 'All presets, shortlisted cards and favourites were removed from this browser.',
      });
    } else {
      setBanner({
        tone: 'error',
        label: 'Could not clear storage',
        text: 'Your browser blocked localStorage access.',
      });
    }
  }

  async function handleDeleteCloud() {
    if (!config) return;
    setBusy('delete-cloud');
    setBanner(null);
    try {
      const client = await import('./firebase-client');
      const result = await client.deleteCloudData(config);
      if (result === 'deleted') {
        if (clearDeviceWithCloud) {
          clearLocalState({ emit: false });
          refreshLocal();
        }
        setBanner({
          tone: 'success',
          label: 'Cloud data deleted',
          text: clearDeviceWithCloud
            ? 'Your synced document, account and local browser items have been deleted.'
            : 'Your synced document and account have been deleted. Items on this device were kept.',
        });
      } else if (result === 'needs-recent-login') {
        setBanner({
          tone: 'warning',
          label: 'One more step needed',
          text: 'Your synced document is deleted. Sign in again with a fresh email link, then press Delete cloud data once more to remove the login record.',
        });
      } else {
        setBanner({ tone: 'info', label: 'Signed out', text: 'Sign in first to delete synced cloud data.' });
      }
    } catch (error) {
      setBanner({ tone: 'error', label: 'Deletion failed', text: describeAuthError(error) });
    } finally {
      setBusy(null);
    }
  }

  const totalCount = snapshot.presets.length + snapshot.shortlist.length + snapshot.favourites.length;

  return (
    <div className="space-y-6">
      <AlertBox banner={banner} />

      {config && (
        <section aria-labelledby="sync-heading">
          <Card>
            <CardHeader>
              <CardTitle>
                <h2 id="sync-heading" className="text-lg font-semibold">
                  Sign in and sync
                </h2>
              </CardTitle>
              {authReady && !user && (
                <CardDescription>
                  Everything on Oriz works without an account. Sign in only if you want to sync your tool presets,
                  shortlisted cards and favourites across devices. Signing in merges items already saved on this device.
                </CardDescription>
              )}
              {authReady && user && (
                <CardAction>
                  <Badge variant="secondary">{user.method}</Badge>
                </CardAction>
              )}
            </CardHeader>

            <CardContent className="space-y-4">
              {!authReady ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2Icon className="size-4 motion-safe:animate-spin" aria-hidden="true" />
                  Checking sign-in status…
                </p>
              ) : user ? (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <p className="text-sm">
                      Signed in as <strong className="font-semibold">{user.label}</strong> via {user.method}.
                    </p>
                    <p className="text-sm text-muted-foreground" role="status">
                      {syncText}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" onClick={() => void handleSyncNow()} disabled={busy !== null}>
                      <RefreshCwIcon className={busy === 'sync' ? 'motion-safe:animate-spin' : undefined} aria-hidden="true" />
                      {busy === 'sync' ? 'Syncing…' : 'Sync now'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void handleSignOut()}
                      disabled={busy !== null}
                    >
                      <LogOutIcon aria-hidden="true" />
                      {busy === 'signout' ? 'Signing out…' : 'Sign out'}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      onClick={() => void handleProviderSignIn('google')}
                      disabled={busy !== null}
                    >
                      {busy === 'google' ? 'Opening Google…' : 'Sign in with Google'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void handleProviderSignIn('github')}
                      disabled={busy !== null}
                    >
                      {busy === 'github' ? 'Opening GitHub…' : 'Sign in with GitHub'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void handleProviderSignIn('microsoft')}
                      disabled={busy !== null}
                    >
                      {busy === 'microsoft' ? 'Opening Microsoft…' : 'Sign in with Microsoft'}
                    </Button>
                  </div>

                  <Separator />

                  <form className="space-y-4" onSubmit={e => void handleEmailSubmit(e)} noValidate>
                    <Field data-invalid={emailError ? 'true' : undefined}>
                      <FieldLabel htmlFor={emailInputId}>
                        {needsLinkEmail ? 'Confirm your email address' : 'Or sign in with an email link'}
                      </FieldLabel>
                      <FieldDescription id={emailHintId}>
                        We send a one-time link with no password. Daily email links are limited, so Google, GitHub or
                        Microsoft is faster.
                      </FieldDescription>
                      <Input
                        id={emailInputId}
                        type="email"
                        autoComplete="email"
                        placeholder="name@example.com"
                        value={email}
                        onChange={e => {
                          setEmail(e.target.value);
                          if (emailError) setEmailError(null);
                        }}
                        aria-describedby={emailError ? `${emailHintId} ${emailErrId}` : emailHintId}
                        aria-invalid={emailError ? 'true' : undefined}
                        required
                      />
                      {emailError && <FieldError id={emailErrId}>{emailError}</FieldError>}
                    </Field>
                    <div>
                      <Button type="submit" variant="secondary" disabled={busy !== null}>
                        <MailIcon aria-hidden="true" />
                        {busy === 'email'
                          ? 'Working…'
                          : needsLinkEmail
                            ? 'Finish email sign-in'
                            : 'Send sign-in link'}
                      </Button>
                    </div>
                  </form>
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      )}

      <section aria-labelledby="saved-heading">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 id="saved-heading" className="text-lg font-semibold">
                Saved on this device
              </h2>
            </CardTitle>
            <CardDescription>
              {totalCount === 0
                ? 'No presets, shortlisted cards or favourites saved yet.'
                : `${snapshot.presets.length} presets, ${snapshot.shortlist.length} shortlisted cards, and ${snapshot.favourites.length} favourites.`}
            </CardDescription>
            <CardAction>
              <Badge variant="secondary">
                {totalCount} {totalCount === 1 ? 'item' : 'items'}
              </Badge>
            </CardAction>
          </CardHeader>

          {totalCount > 0 && (
            <CardContent className="space-y-5">
              {snapshot.presets.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">Tool presets</h3>
                  <ul className="space-y-2">
                    {snapshot.presets.map(preset => (
                      <li
                        key={`${preset.tool}:${preset.name}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                      >
                        <span className="wrap-anywhere">
                          <strong className="font-medium">{preset.name}</strong>{' '}
                          <span className="text-muted-foreground">({preset.tool})</span>
                        </span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            deletePreset(preset.tool, preset.name);
                            refreshLocal();
                          }}
                        >
                          <Trash2Icon aria-hidden="true" />
                          Remove preset {preset.name}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {snapshot.shortlist.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">Shortlisted cards</h3>
                  <ul className="space-y-2">
                    {snapshot.shortlist.map(cardId => (
                      <li
                        key={cardId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                      >
                        <span className="wrap-anywhere">{cardId}</span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setShortlisted(cardId, false);
                            refreshLocal();
                          }}
                        >
                          <Trash2Icon aria-hidden="true" />
                          Remove {cardId}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {snapshot.favourites.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">Favourites</h3>
                  <ul className="space-y-2">
                    {snapshot.favourites.map(favId => (
                      <li
                        key={favId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                      >
                        <span className="wrap-anywhere">{favId}</span>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setFavourite(favId, false);
                            refreshLocal();
                          }}
                        >
                          <Trash2Icon aria-hidden="true" />
                          Remove {favId}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          )}

          <CardFooter className="border-t">
            <Button type="button" variant="outline" onClick={handleExport}>
              <DownloadIcon aria-hidden="true" />
              Download my data (JSON)
            </Button>
          </CardFooter>
        </Card>
      </section>

      <section aria-labelledby="delete-heading">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 id="delete-heading" className="text-lg font-semibold">
                Delete my data
              </h2>
            </CardTitle>
            <CardDescription>
              You can clear data stored in this browser at any time.
              {config &&
                ' If you are signed in, you can also delete your synced Firestore document and login account.'}
            </CardDescription>
          </CardHeader>

          <CardContent>
            <Accordion type="multiple" className="rounded-lg border px-4">
              <AccordionItem value="device">
                <AccordionTrigger>Clear data on this device</AccordionTrigger>
                <AccordionContent className="space-y-3">
                  <p className="text-muted-foreground">
                    This removes all presets, shortlisted cards and favourites from this browser. It cannot be undone.
                  </p>
                  <div>
                    <Button
                      type="button"
                      variant="destructive"
                      onClick={handleClearDevice}
                      disabled={busy !== null}
                    >
                      <Trash2Icon aria-hidden="true" />
                      Delete device data
                    </Button>
                  </div>
                </AccordionContent>
              </AccordionItem>

              {config && user && (
                <AccordionItem value="cloud">
                  <AccordionTrigger>Delete synced cloud data and account</AccordionTrigger>
                  <AccordionContent className="space-y-4">
                    <p className="text-muted-foreground">
                      This permanently deletes your synced document in Firestore and removes your sign-in account from
                      Oriz.
                    </p>
                    <Field orientation="horizontal">
                      <Checkbox
                        id={deleteCheckId}
                        checked={clearDeviceWithCloud}
                        onCheckedChange={checked => setClearDeviceWithCloud(checked === true)}
                      />
                      <FieldLabel htmlFor={deleteCheckId} className="font-normal">
                        Also delete saved items on this device
                      </FieldLabel>
                    </Field>
                    <div>
                      <Button
                        type="button"
                        variant="destructive"
                        onClick={() => void handleDeleteCloud()}
                        disabled={busy !== null}
                      >
                        <Trash2Icon aria-hidden="true" />
                        {busy === 'delete-cloud' ? 'Deleting…' : 'Delete cloud data and account'}
                      </Button>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              )}
            </Accordion>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
