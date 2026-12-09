import { useCallback, useEffect, useId, useState } from 'react';
import type { FirebaseWebConfig } from './config';
import { describeAuthError } from './errors';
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
import type { ProviderId, SignedInUser } from './firebase-client';
import type { SyncEvent } from './background-sync';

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
  const symbol = tone === 'success' ? '✓' : tone === 'error' ? '✕' : tone === 'warning' ? '!' : 'i';
  return (
    <span className="alert__icon" aria-hidden="true">
      {symbol}
    </span>
  );
}

function AlertBox({ banner }: { readonly banner: Banner | null }) {
  if (!banner) return null;
  const role = banner.tone === 'error' ? 'alert' : 'status';
  return (
    <div className={`alert alert--${banner.tone}`} role={role}>
      <StatusIcon tone={banner.tone} />
      <div className="alert__body">
        <p className="alert__label">{banner.label}</p>
        <p>{banner.text}</p>
      </div>
    </div>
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
    <div className="stack-lg">
      <AlertBox banner={banner} />

      {config && (
        <section className="card stack" aria-labelledby="sync-heading">
          <h2 id="sync-heading">Sign in and sync</h2>
          {!authReady ? (
            <p className="text-muted">Checking sign-in status…</p>
          ) : user ? (
            <div className="stack">
              <p>
                Signed in as <strong>{user.label}</strong> via {user.method}.
              </p>
              <p className="text-muted" role="status">
                {syncText}
              </p>
              <div className="cluster">
                <button type="button" className="btn" onClick={() => void handleSyncNow()} disabled={busy !== null}>
                  {busy === 'sync' ? 'Syncing…' : 'Sync now'}
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => void handleSignOut()}
                  disabled={busy !== null}
                >
                  {busy === 'signout' ? 'Signing out…' : 'Sign out'}
                </button>
              </div>
            </div>
          ) : (
            <div className="stack">
              <p>
                Everything on Oriz works without an account. Sign in only if you want to sync your tool presets,
                shortlisted cards and favourites across devices. Signing in merges items already saved on this device.
              </p>
              <div className="cluster">
                <button
                  type="button"
                  className="btn"
                  onClick={() => void handleProviderSignIn('google')}
                  disabled={busy !== null}
                >
                  {busy === 'google' ? 'Opening Google…' : 'Sign in with Google'}
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => void handleProviderSignIn('github')}
                  disabled={busy !== null}
                >
                  {busy === 'github' ? 'Opening GitHub…' : 'Sign in with GitHub'}
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => void handleProviderSignIn('microsoft')}
                  disabled={busy !== null}
                >
                  {busy === 'microsoft' ? 'Opening Microsoft…' : 'Sign in with Microsoft'}
                </button>
              </div>

              <form onSubmit={e => void handleEmailSubmit(e)} noValidate>
                <div className={`field${emailError ? ' field--error' : ''}`}>
                  <label htmlFor={emailInputId}>
                    {needsLinkEmail ? 'Confirm your email address' : 'Or sign in with an email link'}
                  </label>
                  <p className="hint" id={emailHintId}>
                    We send a one-time link with no password. Daily email links are limited, so Google, GitHub or
                    Microsoft is faster.
                  </p>
                  <input
                    id={emailInputId}
                    className="input"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={e => {
                      setEmail(e.target.value);
                      if (emailError) setEmailError(null);
                    }}
                    aria-describedby={emailError ? `${emailHintId} ${emailErrId}` : emailHintId}
                    aria-invalid={emailError ? 'true' : undefined}
                    required
                  />
                  {emailError && (
                    <p className="error-text" id={emailErrId}>
                      {emailError}
                    </p>
                  )}
                </div>
                <button type="submit" className="btn btn--secondary" disabled={busy !== null}>
                  {busy === 'email' ? 'Working…' : needsLinkEmail ? 'Finish email sign-in' : 'Send sign-in link'}
                </button>
              </form>
            </div>
          )}
        </section>
      )}

      <section className="card stack" aria-labelledby="saved-heading">
        <h2 id="saved-heading">Saved on this device</h2>
        <p className="text-muted">
          {totalCount === 0
            ? 'No presets, shortlisted cards or favourites saved yet.'
            : `${snapshot.presets.length} presets, ${snapshot.shortlist.length} shortlisted cards, and ${snapshot.favourites.length} favourites.`}
        </p>

        {snapshot.presets.length > 0 && (
          <div className="stack">
            <h3>Tool presets</h3>
            <ul className="stack">
              {snapshot.presets.map(preset => (
                <li key={`${preset.tool}:${preset.name}`} className="cluster">
                  <span>
                    <strong>{preset.name}</strong> <span className="text-muted">({preset.tool})</span>
                  </span>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => {
                      deletePreset(preset.tool, preset.name);
                      refreshLocal();
                    }}
                  >
                    Remove preset {preset.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {snapshot.shortlist.length > 0 && (
          <div className="stack">
            <h3>Shortlisted cards</h3>
            <ul className="stack">
              {snapshot.shortlist.map(cardId => (
                <li key={cardId} className="cluster">
                  <span>{cardId}</span>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => {
                      setShortlisted(cardId, false);
                      refreshLocal();
                    }}
                  >
                    Remove {cardId}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {snapshot.favourites.length > 0 && (
          <div className="stack">
            <h3>Favourites</h3>
            <ul className="stack">
              {snapshot.favourites.map(favId => (
                <li key={favId} className="cluster">
                  <span>{favId}</span>
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => {
                      setFavourite(favId, false);
                      refreshLocal();
                    }}
                  >
                    Remove {favId}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="cluster">
          <button type="button" className="btn btn--secondary" onClick={handleExport}>
            Download my data (JSON)
          </button>
        </div>
      </section>

      <section className="card stack" aria-labelledby="delete-heading">
        <h2 id="delete-heading">Delete my data</h2>
        <p>
          You can clear data stored in this browser at any time.
          {config && ' If you are signed in, you can also delete your synced Firestore document and login account.'}
        </p>

        <details>
          <summary>Clear data on this device</summary>
          <div className="stack">
            <p>This removes all presets, shortlisted cards and favourites from this browser. It cannot be undone.</p>
            <div className="cluster">
              <button type="button" className="btn btn--danger" onClick={handleClearDevice} disabled={busy !== null}>
                Delete device data
              </button>
            </div>
          </div>
        </details>

        {config && user && (
          <details>
            <summary>Delete synced cloud data and account</summary>
            <div className="stack">
              <p>
                This permanently deletes your synced document in Firestore and removes your sign-in account from Oriz.
              </p>
              <div className="choice">
                <input
                  type="checkbox"
                  id={deleteCheckId}
                  checked={clearDeviceWithCloud}
                  onChange={e => setClearDeviceWithCloud(e.target.checked)}
                />
                <label htmlFor={deleteCheckId}>Also delete saved items on this device</label>
              </div>
              <div className="cluster">
                <button
                  type="button"
                  className="btn btn--danger"
                  onClick={() => void handleDeleteCloud()}
                  disabled={busy !== null}
                >
                  {busy === 'delete-cloud' ? 'Deleting…' : 'Delete cloud data and account'}
                </button>
              </div>
            </div>
          </details>
        )}
      </section>
    </div>
  );
}
