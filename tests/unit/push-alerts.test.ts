import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  browserPushDeps,
  disableAlerts,
  enableAlerts,
  PUSH_STATE_KEY,
  type PushDeps,
  pushSupported,
  readPushState,
  writePushState,
} from '@/lib/push-alerts';

class MemoryStorage implements Storage {
  readonly #map = new Map<string, string>();
  get length() {
    return this.#map.size;
  }
  clear() {
    this.#map.clear();
  }
  getItem(key: string) {
    return this.#map.get(key) ?? null;
  }
  key(index: number) {
    return [...this.#map.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.#map.delete(key);
  }
  setItem(key: string, value: string) {
    this.#map.set(key, value);
  }
}

function fakeDeps(permission: NotificationPermission): PushDeps & { saved: Map<string, string[]> } {
  const saved = new Map<string, string[]>();
  return {
    saved,
    requestPermission: vi.fn(async () => permission),
    getToken: vi.fn(async () => 'tok-1'),
    deleteToken: vi.fn(async () => {}),
    saveToken: vi.fn(async (uid: string, token: string, topics: readonly string[]) => {
      saved.set(`${uid}/${token}`, [...topics]);
    }),
    removeToken: vi.fn(async (uid: string, token: string) => {
      saved.delete(`${uid}/${token}`);
    }),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('enableAlerts', () => {
  it('asks once, gets a token and saves it under the user', async () => {
    const deps = fakeDeps('granted');
    const storage = new MemoryStorage();
    const result = await enableAlerts(deps, {
      uid: 'u1',
      topics: ['new-guides', 'new-tools'],
      vapidKey: ' key ',
      storage,
    });
    expect(result).toEqual({
      ok: true,
      state: { token: 'tok-1', uid: 'u1', topics: ['new-guides', 'new-tools'] },
    });
    expect(deps.requestPermission).toHaveBeenCalledTimes(1);
    expect(deps.getToken).toHaveBeenCalledWith('key');
    expect(deps.saved.get('u1/tok-1')).toEqual(['new-guides', 'new-tools']);
    expect(readPushState(storage)?.token).toBe('tok-1');
  });

  it('uses the SDK default key when no VAPID key is set', async () => {
    const deps = fakeDeps('granted');
    await enableAlerts(deps, { uid: 'u1', topics: ['new-tools'], storage: new MemoryStorage() });
    expect(deps.getToken).toHaveBeenCalledWith(undefined);
  });

  it('stops without a token when permission is denied or dismissed', async () => {
    for (const [permission, reason] of [
      ['denied', 'denied'],
      ['default', 'dismissed'],
    ] as const) {
      const deps = fakeDeps(permission);
      const storage = new MemoryStorage();
      const result = await enableAlerts(deps, { uid: 'u1', topics: ['new-guides'], storage });
      expect(result).toEqual({ ok: false, reason });
      expect(deps.getToken).not.toHaveBeenCalled();
      expect(deps.saveToken).not.toHaveBeenCalled();
      expect(storage.getItem(PUSH_STATE_KEY)).toBeNull();
    }
  });

  it('never prompts when no topic is picked', async () => {
    const deps = fakeDeps('granted');
    const result = await enableAlerts(deps, { uid: 'u1', topics: [], storage: new MemoryStorage() });
    expect(result).toEqual({ ok: false, reason: 'no-topics' });
    expect(deps.requestPermission).not.toHaveBeenCalled();
  });
});

describe('disableAlerts', () => {
  it('removes the account copy and the token', async () => {
    const deps = fakeDeps('granted');
    const storage = new MemoryStorage();
    const on = await enableAlerts(deps, { uid: 'u1', topics: ['new-guides'], storage });
    if (!on.ok) throw new Error('expected alerts on');
    await disableAlerts(deps, on.state, { currentUid: 'u1', storage });
    expect(deps.saved.size).toBe(0);
    expect(deps.deleteToken).toHaveBeenCalledTimes(1);
    expect(readPushState(storage)).toBeNull();
  });

  it('still deletes the token when another user is signed in', async () => {
    const deps = fakeDeps('granted');
    const storage = new MemoryStorage();
    await disableAlerts(
      deps,
      { token: 't', uid: 'u1', topics: ['new-tools'] },
      { currentUid: null, storage },
    );
    expect(deps.removeToken).not.toHaveBeenCalled();
    expect(deps.deleteToken).toHaveBeenCalledTimes(1);
  });
});

describe('stored state', () => {
  it('drops unknown topics and rejects broken JSON', () => {
    const storage = new MemoryStorage();
    storage.setItem(PUSH_STATE_KEY, JSON.stringify({ token: 't', uid: 'u', topics: ['new-tools', 'spam'] }));
    expect(readPushState(storage)).toEqual({ token: 't', uid: 'u', topics: ['new-tools'] });
    storage.setItem(PUSH_STATE_KEY, '{nope');
    expect(readPushState(storage)).toBeNull();
    writePushState(null, storage);
    expect(storage.getItem(PUSH_STATE_KEY)).toBeNull();
  });
});

describe('browser dependencies', () => {
  it('reports no support without Notification, and calls the mocked prompt only when asked', async () => {
    vi.stubGlobal('window', {});
    expect(pushSupported()).toBe(false);

    const requestPermission = vi.fn(async () => 'granted' as const);
    vi.stubGlobal('Notification', { requestPermission });
    vi.stubGlobal('window', { Notification: {}, PushManager: {} });
    vi.stubGlobal('navigator', { serviceWorker: {} });
    expect(pushSupported()).toBe(true);

    const getApp = vi.fn();
    const deps = browserPushDeps(getApp);
    expect(requestPermission).not.toHaveBeenCalled();
    expect(await deps.requestPermission()).toBe('granted');
    expect(requestPermission).toHaveBeenCalledTimes(1);
    // Firebase is not touched by the prompt.
    expect(getApp).not.toHaveBeenCalled();
  });

  it('passes the VAPID key to the mocked Firebase SDK, and leaves it out when unset', async () => {
    const getToken = vi.fn(async () => 'fcm-token');
    const deleteToken = vi.fn(async () => true);
    vi.doMock('firebase/messaging', () => ({
      getMessaging: vi.fn(() => ({ m: 1 })),
      isSupported: vi.fn(async () => true),
      getToken,
      deleteToken,
    }));
    const unregister = vi.fn(async () => true);
    const getRegistration = vi.fn(async () => ({ unregister }));
    vi.stubGlobal('navigator', { serviceWorker: { getRegistration } });
    const { browserPushDeps: fresh, PUSH_SW_SCOPE } = await import('@/lib/push-alerts');
    const deps = fresh(async () => ({}) as never);
    expect(await deps.getToken('vapid')).toBe('fcm-token');
    expect(getToken).toHaveBeenLastCalledWith({ m: 1 }, { vapidKey: 'vapid' });
    await deps.getToken(undefined);
    expect(getToken).toHaveBeenLastCalledWith({ m: 1 }, {});
    await deps.deleteToken();
    expect(deleteToken).toHaveBeenCalledTimes(1);
    expect(getRegistration).toHaveBeenCalledWith(PUSH_SW_SCOPE);
    expect(unregister).toHaveBeenCalledTimes(1);
    vi.doUnmock('firebase/messaging');
  });

  it('reports an unsupported browser before asking for a token', async () => {
    const getToken = vi.fn(async () => 'fcm-token');
    vi.doMock('firebase/messaging', () => ({
      getMessaging: vi.fn(() => ({})),
      isSupported: vi.fn(async () => false),
      getToken,
      deleteToken: vi.fn(async () => true),
    }));
    vi.resetModules();
    const { browserPushDeps: fresh } = await import('@/lib/push-alerts');
    await expect(fresh(async () => ({}) as never).getToken(undefined)).rejects.toThrow(/cannot receive/);
    expect(getToken).not.toHaveBeenCalled();
    vi.doUnmock('firebase/messaging');
  });
});
