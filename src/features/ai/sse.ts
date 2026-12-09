// Streaming reader for OpenAI-compatible chat completion endpoints (Server-Sent Events).
// Used for gpt4free targets (Pollinations, g4f.space) and BYOK providers (OpenRouter, Gemini, Groq).

import { ProviderError, type StreamEvent } from './chain';

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export const defaultFetch: FetchLike = (input, init) => fetch(input, init);

/** Retry-After is either seconds or an HTTP date (RFC 9110, section 10.2.3). */
export function parseRetryAfter(value: string | null, nowMs: number = Date.now()): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, Math.ceil((date - nowMs) / 1000));
}

/** Splits a byte-decoded SSE stream into `data:` payloads. Handles chunks cut mid-line and CRLF. */
export class SseLineBuffer {
  private buffer = '';

  push(chunk: string): string[] {
    this.buffer += chunk;
    const lines = this.buffer.split(/\r?\n/);
    this.buffer = lines.pop() ?? '';
    return SseLineBuffer.payloads(lines);
  }

  flush(): string[] {
    const rest = this.buffer;
    this.buffer = '';
    return SseLineBuffer.payloads([rest]);
  }

  private static payloads(lines: readonly string[]): string[] {
    const out: string[] = [];
    for (const line of lines) {
      if (line.startsWith(':')) {
        out.push(''); // comment or keep-alive: still a sign of life
        continue;
      }
      if (!line.startsWith('data:')) continue;
      out.push(line.slice(5).trim());
    }
    return out;
  }
}

function errorMessage(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value !== null) {
    const message = (value as { message?: unknown }).message;
    if (typeof message === 'string') return message;
  }
  return undefined;
}

/** Turns one `data:` payload into an event. Throws ProviderError for an in-stream error object. */
export function parseSsePayload(payload: string): StreamEvent | null {
  if (payload === '[DONE]') return null;
  if (payload === '') return { type: 'alive' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(payload);
  } catch {
    return { type: 'alive' };
  }
  if (typeof parsed !== 'object' || parsed === null) return { type: 'alive' };
  const record = parsed as { error?: unknown; choices?: unknown };
  if (record.error !== undefined && record.error !== null) {
    const code = (record.error as { code?: unknown }).code;
    throw new ProviderError(errorMessage(record.error) ?? 'provider error', {
      ...(typeof code === 'number' ? { status: code } : {}),
    });
  }
  const choices = Array.isArray(record.choices) ? record.choices : [];
  const first: unknown = choices[0];
  if (typeof first === 'object' && first !== null) {
    const delta = (first as { delta?: unknown }).delta;
    if (typeof delta === 'object' && delta !== null) {
      const content = (delta as { content?: unknown }).content;
      if (typeof content === 'string' && content.length > 0) return { type: 'text', text: content };
    }
  }
  // Reasoning chunks (delta.reasoning), role-only deltas and usage chunks all count as alive.
  return { type: 'alive' };
}

function messageFromJson(json: unknown): string {
  if (typeof json !== 'object' || json === null) return '';
  const choices = (json as { choices?: unknown }).choices;
  if (!Array.isArray(choices)) return '';
  const first: unknown = choices[0];
  if (typeof first !== 'object' || first === null) return '';
  const message = (first as { message?: unknown }).message;
  if (typeof message !== 'object' || message === null) return '';
  const content = (message as { content?: unknown }).content;
  return typeof content === 'string' ? content : '';
}

async function errorFromResponse(response: Response): Promise<ProviderError> {
  const detail = await response.text().catch(() => '');
  let message = detail;
  try {
    const parsed: unknown = JSON.parse(detail);
    if (typeof parsed === 'object' && parsed !== null) {
      message = errorMessage((parsed as { error?: unknown }).error) ?? detail;
    }
  } catch {
    // Not JSON; keep the plain text.
  }
  const short = message.replace(/\s+/g, ' ').trim().slice(0, 160);
  const retryAfterSec = parseRetryAfter(response.headers.get('retry-after'));
  return new ProviderError(short ? `HTTP ${response.status}: ${short}` : `HTTP ${response.status}`, {
    status: response.status,
    ...(retryAfterSec === undefined ? {} : { retryAfterSec }),
  });
}

export interface StreamRequest {
  readonly headers?: Readonly<Record<string, string>>;
  readonly body: Readonly<Record<string, unknown>>;
  readonly signal: AbortSignal;
}

/** POST a chat completion with `stream: true` and yield text and alive events. */
export async function* streamChatCompletion(
  fetchImpl: FetchLike,
  url: string,
  request: StreamRequest,
): AsyncGenerator<StreamEvent, void, undefined> {
  const response = await fetchImpl(url, {
    method: 'POST',
    signal: request.signal,
    credentials: 'omit',
    referrerPolicy: 'strict-origin-when-cross-origin',
    headers: { 'Content-Type': 'application/json', ...request.headers },
    body: JSON.stringify({ ...request.body, stream: true }),
  });
  if (!response.ok) throw await errorFromResponse(response);

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json') || !response.body) {
    // Some servers ignore stream: true and answer with one JSON object.
    const text = messageFromJson(await response.json());
    if (text) yield { type: 'text', text };
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const lines = new SseLineBuffer();
  let finished = false;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      const payloads = done
        ? [...lines.push(decoder.decode()), ...lines.flush()]
        : lines.push(decoder.decode(value, { stream: true }));
      for (const payload of payloads) {
        const event = parseSsePayload(payload);
        if (event) yield event;
      }
      if (done) {
        finished = true;
        return;
      }
    }
  } finally {
    // Stopped early (abort, error or the consumer left): close the connection.
    if (!finished) await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
