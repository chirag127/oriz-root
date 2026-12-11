// Sends a test push alert to the oriz.in topics with FCM HTTP v1 (free on the Spark plan).
// 1. Signs a service-account JWT and gets an OAuth access token.
// 2. Reads every saved browser token from Firestore (collection group users/{uid}/push).
// 3. Subscribes each token to its topics (FCM Topic Subscription API, fcm.googleapis.com
//    .../registrations/{token}/topicSubscriptions), and deletes token docs that FCM reports as gone.
// 4. Sends one notification per chosen topic.
// Env: FIREBASE_SERVICE_ACCOUNT_JSON (raw JSON or base64), PUSH_TOPIC (new-guides | new-tools | all),
//      PUSH_TITLE, PUSH_BODY, PUSH_LINK (same-origin https://oriz.in URL).
// Usage: node scripts/push-send.ts
import { createSign } from 'node:crypto';
import { resolve } from 'node:path';

export const TOPICS = ['new-guides', 'new-tools'] as const;
export type Topic = (typeof TOPICS)[number];
const SITE = 'https://oriz.in';
const SCOPE = 'https://www.googleapis.com/auth/cloud-platform';

export interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

export interface SavedToken {
  /** Full Firestore document name. */
  name: string;
  token: string;
  topics: Topic[];
}

type Fetch = typeof fetch;

export function parseServiceAccount(raw: string | undefined): ServiceAccount {
  const text = raw?.trim() ?? '';
  if (!text)
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is empty. See okf/push-alerts.md for the setup steps.');
  const json = text.startsWith('{') ? text : Buffer.from(text, 'base64').toString('utf8');
  const value = JSON.parse(json) as Partial<ServiceAccount>;
  if (!value.project_id || !value.client_email || !value.private_key) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is missing project_id, client_email or private_key.');
  }
  return { project_id: value.project_id, client_email: value.client_email, private_key: value.private_key };
}

export function pickTopics(input: string | undefined): Topic[] {
  const value = input?.trim() || 'all';
  if (value === 'all') return [...TOPICS];
  if ((TOPICS as readonly string[]).includes(value)) return [value as Topic];
  throw new Error(`PUSH_TOPIC must be one of: all, ${TOPICS.join(', ')}.`);
}

export function safeLink(input: string | undefined): string {
  const url = new URL(input?.trim() || '/blog/', SITE);
  if (url.origin !== SITE) throw new Error(`PUSH_LINK must be on ${SITE}.`);
  return url.href;
}

const b64url = (data: string | Buffer) => Buffer.from(data).toString('base64url');

export function signJwt(sa: ServiceAccount, nowSeconds: number): string {
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: SCOPE,
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    }),
  );
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${claims}`);
  return `${header}.${claims}.${b64url(signer.sign(sa.private_key))}`;
}

async function call(f: Fetch, url: string, init: RequestInit, what: string): Promise<unknown> {
  const res = await f(url, init);
  const text = await res.text();
  if (!res.ok) throw new Error(`${what} failed: HTTP ${res.status} ${text.slice(0, 300)}`);
  return text ? (JSON.parse(text) as unknown) : {};
}

export async function accessToken(f: Fetch, sa: ServiceAccount, nowSeconds: number): Promise<string> {
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion: signJwt(sa, nowSeconds),
  });
  const data = (await call(
    f,
    'https://oauth2.googleapis.com/token',
    { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body },
    'OAuth token',
  )) as { access_token?: string };
  if (!data.access_token) throw new Error('OAuth token response had no access_token.');
  return data.access_token;
}

/** Firestore runQuery rows to saved tokens. Rows without a document or a valid token are skipped. */
export function parseTokenRows(rows: unknown): SavedToken[] {
  if (!Array.isArray(rows)) return [];
  const out: SavedToken[] = [];
  for (const row of rows as { document?: { name?: string; fields?: Record<string, unknown> } }[]) {
    const doc = row.document;
    if (!doc?.name || !doc.fields) continue;
    const token = (doc.fields.token as { stringValue?: string } | undefined)?.stringValue;
    const values =
      (doc.fields.topics as { arrayValue?: { values?: { stringValue?: string }[] } } | undefined)?.arrayValue
        ?.values ?? [];
    const topics = values
      .map((v) => v.stringValue)
      .filter((t): t is Topic => (TOPICS as readonly (string | undefined)[]).includes(t));
    if (token) out.push({ name: doc.name, token, topics });
  }
  return out;
}

export function buildMessage(topic: Topic, title: string, body: string, link: string) {
  return {
    message: {
      topic,
      notification: { title, body },
      webpush: { fcm_options: { link }, notification: { icon: `${SITE}/pwa-192.png` } },
    },
  };
}

/** Errors that mean the token no longer exists, so its Firestore copy can go. */
const GONE = new Set(['NOT_FOUND', 'UNREGISTERED']);
const GONE_STATUS = new Set([404]);

export interface SendReport {
  tokens: number;
  subscribed: number;
  pruned: number;
  sent: string[];
}

export async function run(env: Record<string, string | undefined>, f: Fetch = fetch): Promise<SendReport> {
  const sa = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  const topics = pickTopics(env.PUSH_TOPIC);
  const link = safeLink(env.PUSH_LINK);
  const title = env.PUSH_TITLE?.trim() || 'Test alert from Oriz';
  const body = env.PUSH_BODY?.trim() || 'Push alerts work. New guides and tools will show up here.';
  const token = await accessToken(f, sa, Math.floor(Date.now() / 1000));
  const auth = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  const base = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents`;

  const rows = await call(
    f,
    `${base}:runQuery`,
    {
      method: 'POST',
      headers: auth,
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'push', allDescendants: true }] } }),
    },
    'Firestore token query',
  );
  const saved = parseTokenRows(rows);
  const gone = new Set<string>();
  let subscribed = 0;
  for (const topic of topics) {
    for (const item of saved.filter((s) => s.topics.includes(topic))) {
      if (gone.has(item.name)) continue;
      // FCM Topic Subscription API (replaces Instance ID batchAdd, which Google retires on 2027-09-29).
      const url =
        `https://fcm.googleapis.com/v1/projects/${sa.project_id}/registrations/` +
        `${encodeURIComponent(item.token)}/topicSubscriptions?topicName=${topic}`;
      const res = await f(url, { method: 'POST', headers: auth, body: '{}' });
      if (res.ok) {
        subscribed += 1;
        continue;
      }
      const text = await res.text();
      if (GONE_STATUS.has(res.status) || [...GONE].some((code) => text.includes(code))) {
        gone.add(item.name);
        continue;
      }
      throw new Error(`Topic subscribe (${topic}) failed: HTTP ${res.status} ${text.slice(0, 300)}`);
    }
  }
  for (const name of gone) {
    await call(
      f,
      `https://firestore.googleapis.com/v1/${name}`,
      { method: 'DELETE', headers: auth },
      'Prune token',
    );
  }
  const sent: string[] = [];
  for (const topic of topics) {
    const data = (await call(
      f,
      `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`,
      { method: 'POST', headers: auth, body: JSON.stringify(buildMessage(topic, title, body, link)) },
      `Send (${topic})`,
    )) as { name?: string };
    sent.push(data.name ?? topic);
  }
  return { tokens: saved.length, subscribed, pruned: gone.size, sent };
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  run(process.env).then(
    (r) =>
      console.log(
        `push-send: ${r.tokens} saved tokens, ${r.subscribed} topic subscriptions, ${r.pruned} pruned, sent ${r.sent.length} messages.`,
      ),
    (error: unknown) => {
      console.error(`push-send FAILED: ${error instanceof Error ? error.message : String(error)}`);
      process.exit(1);
    },
  );
}
