import { decodeBase64 } from './encode';

export interface JwtTime {
  readonly claim: 'exp' | 'nbf' | 'iat';
  readonly label: string;
  readonly seconds: number;
  readonly iso: string;
}

export interface JwtDecodedOk {
  ok: true;
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  times: readonly JwtTime[];
  /** null when the token has no exp claim. */
  expired: boolean | null;
  /** null when the token has no nbf claim. */
  notYetValid: boolean | null;
  warnings: readonly string[];
}

export interface JwtDecodedError {
  ok: false;
  message: string;
}

export type JwtDecoded = JwtDecodedOk | JwtDecodedError;

const TIME_LABELS: Record<JwtTime['claim'], string> = {
  exp: 'Expires (exp)',
  nbf: 'Not valid before (nbf)',
  iat: 'Issued at (iat)',
};

function decodePart(part: string, name: string): Record<string, unknown> | string {
  if (!/^[A-Za-z0-9_-]+$/.test(part)) {
    return `The ${name} has characters that are not allowed in Base64URL.`;
  }
  const decoded = decodeBase64(part);
  if (!decoded.ok) return `The ${name} is not valid Base64URL.`;
  try {
    const value: unknown = JSON.parse(decoded.output);
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      return `The ${name} is not a JSON object.`;
    }
    return value as Record<string, unknown>;
  } catch {
    return `The ${name} is not valid JSON.`;
  }
}

export function decodeJwt(token: string, nowMs: number): JwtDecoded {
  const trimmed = token.trim().replace(/^Bearer\s+/i, '');
  if (trimmed === '') return { ok: false, message: 'Paste a token to decode it.' };
  const parts = trimmed.split('.');
  if (parts.length === 5) {
    return {
      ok: false,
      message: 'This looks like an encrypted token (JWE, 5 parts). Only signed tokens (JWS, 3 parts) can be read.',
    };
  }
  if (parts.length !== 3) {
    return { ok: false, message: `A JWT has 3 parts separated by dots. This text has ${parts.length}.` };
  }
  const [rawHeader = '', rawPayload = '', signature = ''] = parts;
  const header = decodePart(rawHeader, 'header');
  if (typeof header === 'string') return { ok: false, message: header };
  const payload = decodePart(rawPayload, 'payload');
  if (typeof payload === 'string') return { ok: false, message: payload };

  const times: JwtTime[] = [];
  for (const claim of ['iat', 'nbf', 'exp'] as const) {
    const value = payload[claim];
    if (typeof value === 'number' && Number.isFinite(value)) {
      const date = new Date(value * 1000);
      times.push({
        claim,
        label: TIME_LABELS[claim],
        seconds: value,
        iso: Number.isNaN(date.getTime()) ? 'Out of range' : date.toISOString(),
      });
    }
  }

  const exp = payload.exp;
  const nbf = payload.nbf;
  const warnings: string[] = [];
  if (typeof header.alg === 'string' && header.alg.toLowerCase() === 'none') {
    warnings.push('The algorithm is "none", so this token has no signature. Never accept such tokens.');
  }
  if (exp !== undefined && typeof exp !== 'number') warnings.push('The exp claim is not a number.');

  return {
    ok: true,
    header,
    payload,
    signature,
    times,
    expired: typeof exp === 'number' ? nowMs >= exp * 1000 : null,
    notYetValid: typeof nbf === 'number' ? nowMs < nbf * 1000 : null,
    warnings,
  };
}
