// @vitest-environment happy-dom
// "Get alerts" card with mocked Notification, auth and Firebase: no prompt on render, one prompt per click.
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const user = vi.hoisted(() => ({
  current: { user: { uid: 'u1' } } as { user: { uid: string } | null } | null,
}));
const fb = vi.hoisted(() => ({
  getToken: vi.fn(async () => 'tok-1'),
  deleteToken: vi.fn(async () => true),
  setDoc: vi.fn(async () => {}),
  deleteDoc: vi.fn(async () => {}),
}));

vi.mock('@chirag127/auth/react', () => ({ useOptionalUser: () => user.current }));
vi.mock('@chirag127/auth', () => ({ getFirebaseAuth: async () => ({ app: { name: 'app' } }) }));
vi.mock('firebase/messaging', () => ({
  getMessaging: vi.fn(() => ({ m: 1 })),
  isSupported: vi.fn(async () => true),
  getToken: fb.getToken,
  deleteToken: fb.deleteToken,
}));
vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(() => ({ db: 1 })),
  doc: vi.fn((_db: unknown, ...path: string[]) => path.join('/')),
  setDoc: fb.setDoc,
  deleteDoc: fb.deleteDoc,
  serverTimestamp: vi.fn(() => 'ts'),
}));

let root: Root;
let host: HTMLDivElement;
const requestPermission = vi.fn(async (): Promise<NotificationPermission> => 'granted');

async function render() {
  const { GetAlerts } = await import('@/components/push/GetAlerts');
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(createElement(GetAlerts)));
}

const button = (name: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === name) ?? null;

async function click(name: string) {
  const b = button(name);
  if (!b) throw new Error(`No button ${name}`);
  await act(async () => {
    b.click();
  });
  // Let the dynamic imports and awaited mocks settle.
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  user.current = { user: { uid: 'u1' } };
  localStorage.clear();
  requestPermission.mockClear();
  for (const f of Object.values(fb)) f.mockClear();
  Object.defineProperty(window, 'Notification', {
    configurable: true,
    value: { permission: 'default', requestPermission },
  });
  Object.defineProperty(window, 'PushManager', { configurable: true, value: {} });
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { getRegistration: vi.fn(async () => ({ unregister: vi.fn(async () => true) })) },
  });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('GetAlerts', () => {
  it('never prompts on render, and prompts once on click, then saves the token under the user', async () => {
    await render();
    expect(requestPermission).not.toHaveBeenCalled();
    expect(fb.getToken).not.toHaveBeenCalled();
    expect(button('Get alerts')).not.toBeNull();

    await click('Get alerts');
    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(fb.getToken).toHaveBeenCalledTimes(1);
    expect(fb.setDoc).toHaveBeenCalledWith(
      'users/u1/push/tok-1',
      expect.objectContaining({ token: 'tok-1', topics: ['new-guides', 'new-tools'] }),
    );
    expect(host.textContent).toContain('Alerts are on for this browser.');
    expect(button('Stop alerts')).not.toBeNull();
  });

  it('Stop alerts removes the saved token and deletes the FCM token', async () => {
    await render();
    await click('Get alerts');
    await click('Stop alerts');
    expect(fb.deleteDoc).toHaveBeenCalledWith('users/u1/push/tok-1');
    expect(fb.deleteToken).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain('Alerts are off for this browser.');
    expect(button('Get alerts')).not.toBeNull();
  });

  it('shows the blocked message and gets no token when permission is denied', async () => {
    requestPermission.mockResolvedValueOnce('denied');
    await render();
    await click('Get alerts');
    expect(fb.getToken).not.toHaveBeenCalled();
    expect(host.textContent).toContain('Notifications are blocked');
  });

  it('asks signed-out visitors to sign in and shows no button', async () => {
    user.current = { user: null };
    await render();
    expect(button('Get alerts')).toBeNull();
    expect(host.textContent).toContain('Sign in above to get alerts.');
    expect(requestPermission).not.toHaveBeenCalled();
  });
});
