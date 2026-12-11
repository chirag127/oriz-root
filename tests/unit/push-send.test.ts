import { generateKeyPairSync } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import {
  buildMessage,
  parseServiceAccount,
  parseTokenRows,
  pickTopics,
  run,
  safeLink,
  signJwt,
} from '@/scripts/push-send';

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const SA = {
  project_id: 'demo-project',
  client_email: 'sender@demo-project.iam.gserviceaccount.com',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
};

const doc = (uid: string, token: string, topics: string[]) => ({
  document: {
    name: `projects/demo-project/databases/(default)/documents/users/${uid}/push/${token}`,
    fields: {
      token: { stringValue: token },
      topics: { arrayValue: { values: topics.map((t) => ({ stringValue: t })) } },
    },
  },
});

describe('inputs', () => {
  it('reads raw or base64 service account JSON and rejects empty values', () => {
    expect(parseServiceAccount(JSON.stringify(SA)).project_id).toBe('demo-project');
    expect(parseServiceAccount(Buffer.from(JSON.stringify(SA)).toString('base64')).client_email).toBe(
      SA.client_email,
    );
    expect(() => parseServiceAccount('')).toThrow(/empty/);
    expect(() => parseServiceAccount('{"project_id":"x"}')).toThrow(/missing/);
  });

  it('accepts only the two topics and same-origin links', () => {
    expect(pickTopics(undefined)).toEqual(['new-guides', 'new-tools']);
    expect(pickTopics('new-tools')).toEqual(['new-tools']);
    expect(() => pickTopics('spam')).toThrow(/PUSH_TOPIC/);
    expect(safeLink('/tools/')).toBe('https://oriz.in/tools/');
    expect(() => safeLink('https://evil.example/')).toThrow(/PUSH_LINK/);
  });

  it('signs an RS256 JWT for the token endpoint', () => {
    const [header, claims, sig] = signJwt(SA, 1000).split('.');
    expect(JSON.parse(Buffer.from(header ?? '', 'base64url').toString())).toEqual({
      alg: 'RS256',
      typ: 'JWT',
    });
    const body = JSON.parse(Buffer.from(claims ?? '', 'base64url').toString());
    expect(body).toMatchObject({
      iss: SA.client_email,
      aud: 'https://oauth2.googleapis.com/token',
      exp: 4600,
    });
    expect(sig?.length).toBeGreaterThan(100);
  });

  it('keeps valid token rows and known topics only', () => {
    const rows = [doc('u1', 't1', ['new-guides', 'spam']), { readTime: 'x' }, { document: { name: 'n' } }];
    expect(parseTokenRows(rows)).toEqual([
      { name: rows[0]?.document?.name, token: 't1', topics: ['new-guides'] },
    ]);
    expect(parseTokenRows({})).toEqual([]);
  });

  it('builds an FCM v1 topic message with a web link', () => {
    expect(buildMessage('new-tools', 'T', 'B', 'https://oriz.in/tools/')).toEqual({
      message: {
        topic: 'new-tools',
        notification: { title: 'T', body: 'B' },
        webpush: {
          fcm_options: { link: 'https://oriz.in/tools/' },
          notification: { icon: 'https://oriz.in/pwa-192.png' },
        },
      },
    });
  });
});

describe('run (mocked Google APIs)', () => {
  it('subscribes saved tokens, prunes gone ones and sends one message per topic', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
    const fetchMock = vi.fn(async (url: string | URL | Request, init: RequestInit = {}) => {
      const u = String(url);
      calls.push({ url: u, init });
      if (u.startsWith('https://oauth2.googleapis.com/token')) return json({ access_token: 'at' });
      if (u.endsWith(':runQuery'))
        return json([doc('u1', 't1', ['new-guides', 'new-tools']), doc('u2', 't2', ['new-guides'])]);
      if (u.includes('/topicSubscriptions?topicName=')) {
        if (u.includes('/registrations/t2/')) {
          return new Response(JSON.stringify({ error: { status: 'NOT_FOUND' } }), { status: 404 });
        }
        return json({});
      }
      if (init.method === 'DELETE') return new Response('', { status: 200 });
      if (u.includes('/messages:send')) return json({ name: 'projects/demo-project/messages/1' });
      return new Response('unexpected', { status: 500 });
    });

    const report = await run(
      { FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(SA), PUSH_TOPIC: 'all' },
      fetchMock as unknown as typeof fetch,
    );
    expect(report).toEqual({
      tokens: 2,
      subscribed: 2,
      pruned: 1,
      sent: ['projects/demo-project/messages/1', 'projects/demo-project/messages/1'],
    });
    const deletes = calls.filter((c) => c.init.method === 'DELETE').map((c) => c.url);
    expect(deletes).toEqual([
      'https://firestore.googleapis.com/v1/projects/demo-project/databases/(default)/documents/users/u2/push/t2',
    ]);
    const sends = calls.filter((c) => c.url.includes('/messages:send'));
    expect(sends.map((c) => JSON.parse(String(c.init.body)).message.topic)).toEqual([
      'new-guides',
      'new-tools',
    ]);
    expect((sends[0]?.init.headers ?? {}) as Record<string, string>).toMatchObject({
      authorization: 'Bearer at',
    });
  });

  it('fails loudly on an API error', async () => {
    const fetchMock = vi.fn(async () => new Response('denied', { status: 403 }));
    await expect(
      run({ FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(SA) }, fetchMock as unknown as typeof fetch),
    ).rejects.toThrow(/OAuth token failed: HTTP 403/);
  });
});
