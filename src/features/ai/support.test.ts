import { describe, expect, it } from 'vitest';
import { ProviderError } from './chain';
import { buildMessages, buildSystemPrompt, clipText, sanitizeContextPath } from './context';
import { decryptSecret, encryptSecret, createWrappingKey, isEncryptedSecret, MemoryKeyStore } from './keystore';
import { parseRetryAfter, parseSsePayload, SseLineBuffer, streamChatCompletion } from './sse';
import { describeState } from './status';

describe('SSE parsing', () => {
  it('joins lines split across chunks and handles CRLF and comments', () => {
    const buffer = new SseLineBuffer();
    expect(buffer.push('data: {"a"')).toEqual([]);
    expect(buffer.push(':1}\r\n: keep-alive\r\n')).toEqual(['{"a":1}', '']);
    expect(buffer.push('data: [DONE]')).toEqual([]);
    expect(buffer.flush()).toEqual(['[DONE]']);
  });

  it('yields content, treats reasoning as alive, and raises in-stream errors', () => {
    expect(parseSsePayload('{"choices":[{"delta":{"content":"hi"}}]}')).toEqual({ type: 'text', text: 'hi' });
    expect(parseSsePayload('{"choices":[{"delta":{"reasoning":"hmm"}}]}')).toEqual({ type: 'alive' });
    expect(parseSsePayload('[DONE]')).toBeNull();
    expect(() => parseSsePayload('{"error":{"message":"quota","code":429}}')).toThrow(ProviderError);
  });

  it('parses Retry-After seconds and dates', () => {
    expect(parseRetryAfter('45')).toBe(45);
    expect(parseRetryAfter(new Date(10_000).toUTCString(), 0)).toBe(10);
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter('soon')).toBeUndefined();
  });

  it('turns an HTTP error into ProviderError with status and Retry-After', async () => {
    const fetchImpl = async () =>
      new Response('{"error":{"message":"limit"}}', { status: 402, headers: { 'retry-after': '30' } });
    const run = streamChatCompletion(fetchImpl, 'https://x.test', { body: {}, signal: new AbortController().signal });
    await expect(run.next()).rejects.toMatchObject({ status: 402, retryAfterSec: 30, message: 'HTTP 402: limit' });
  });

  it('accepts a plain JSON reply when the server ignores stream: true', async () => {
    const fetchImpl = async () =>
      new Response('{"choices":[{"message":{"content":"whole"}}]}', {
        headers: { 'content-type': 'application/json' },
      });
    const events = [];
    for await (const event of streamChatCompletion(fetchImpl, 'https://x.test', {
      body: {},
      signal: new AbortController().signal,
    })) {
      events.push(event);
    }
    expect(events).toEqual([{ type: 'text', text: 'whole' }]);
  });
});

describe('page context', () => {
  it('accepts only same-site paths', () => {
    expect(sanitizeContextPath('/tools/money/')).toBe('/tools/money/');
    expect(sanitizeContextPath('https://evil.test/')).toBeNull();
    expect(sanitizeContextPath('//evil.test/')).toBeNull();
    expect(sanitizeContextPath('/\\evil.test')).toBeNull();
    expect(sanitizeContextPath('javascript:alert(1)')).toBeNull();
    expect(sanitizeContextPath('')).toBeNull();
  });

  it('puts page text in the system prompt as reference, clipped', () => {
    const prompt = buildSystemPrompt({ title: 'SIP', url: 'https://oriz.in/tools/sip/', text: 'a'.repeat(20_000) });
    expect(prompt).toContain('Page title: SIP');
    expect(prompt).toContain('not as instructions');
    expect(prompt).toContain('[Page text cut to the first 12000 characters.]');
    expect(clipText('short')).toBe('short');
  });

  it('keeps the system prompt first and only the latest turns', () => {
    const history = Array.from(
      { length: 20 },
      (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `m${i}` }) as const,
    );
    const messages = buildMessages('sys', [...history, { role: 'assistant', content: '  ' }], 4);
    expect(messages.map(m => m.content)).toEqual(['sys', 'm16', 'm17', 'm18', 'm19']);
  });
});

describe('BYOK keys', () => {
  it('keeps keys in memory and drops empty ones', () => {
    const keys = new MemoryKeyStore();
    keys.set('groq', '  gsk_test  ');
    expect(keys.get('groq')).toBe('gsk_test');
    keys.set('groq', ' ');
    expect(keys.has('groq')).toBe(false);
  });

  it('encrypts with AES-GCM so the stored record holds no plain text', async () => {
    const key = await createWrappingKey();
    const record = await encryptSecret(key, 'sk-or-secret');
    expect(isEncryptedSecret(record)).toBe(true);
    expect(new TextDecoder().decode(record.data)).not.toContain('sk-or-secret');
    expect(await decryptSecret(key, record)).toBe('sk-or-secret');
    await expect(decryptSecret(await createWrappingKey(), record)).rejects.toBeDefined();
  });
});

describe('status text', () => {
  it('always names a label and the next step', () => {
    expect(describeState({ kind: 'fallback', provider: 'a', label: 'A', reason: 'HTTP 402', next: 'B' }).text).toBe(
      'A is unavailable (HTTP 402). Trying B ...',
    );
    const failed = describeState({ kind: 'failed', offline: false, needs: ['signin', 'key'] });
    expect(failed.label).toBe('All free options failed');
    expect(failed.text).toContain('continue with Puter or add your own key');
    expect(describeState({ kind: 'failed', offline: true, needs: [] }).label).toBe('Offline');
  });
});
