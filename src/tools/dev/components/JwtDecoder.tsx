import { Button } from '@/components/ui/button';
import { tableClass, tableWrapClass } from '@/lib/ui-classes';
import { useId, useMemo, useState } from 'react';
import { encodeBase64 } from '../lib/encode';
import { decodeJwt } from '../lib/jwt';
import { Alert, OutputBlock, TextArea } from './ui';

function sampleToken(): string {
  const header = encodeBase64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }), true);
  const payload = encodeBase64(
    JSON.stringify({ sub: 'user-123', name: 'Asha', iat: 1735689600, exp: 1767225600 }),
    true,
  );
  return `${header}.${payload}.c2FtcGxlLW5vdC1hLXJlYWwtc2lnbmF0dXJl`;
}

export default function JwtDecoder() {
  const id = useId();
  const [token, setToken] = useState('');
  const result = useMemo(() => (token.trim() === '' ? null : decodeJwt(token, Date.now())), [token]);

  return (
    <div className="flex flex-col gap-6">
      <TextArea
        id={`${id}-token`}
        label="JSON Web Token"
        hint="Paste a token. A leading “Bearer ” is removed for you."
        value={token}
        onChange={setToken}
        rows={6}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" onClick={() => setToken(sampleToken())}>
          Load a sample token
        </Button>
      </div>
      {result && !result.ok && (
        <Alert kind="error" label="Cannot decode.">
          {result.message}
        </Alert>
      )}
      {result?.ok && (
        <>
          {result.expired === true && (
            <Alert kind="warning" label="Expired.">
              The exp time is in the past.
            </Alert>
          )}
          {result.expired === false && result.notYetValid !== true && (
            <Alert kind="success" label="Not expired.">
              The exp time is in the future. The signature is not checked.
            </Alert>
          )}
          {result.notYetValid === true && (
            <Alert kind="warning" label="Not valid yet.">
              The nbf time is in the future.
            </Alert>
          )}
          {result.expired === null && (
            <Alert kind="info" label="No expiry.">
              This token has no exp claim.
            </Alert>
          )}
          {result.warnings.map(w => (
            <Alert key={w} kind="warning" label="Warning.">
              {w}
            </Alert>
          ))}
          <OutputBlock id={`${id}-header`} label="Header" value={JSON.stringify(result.header, null, 2)} />
          <OutputBlock id={`${id}-payload`} label="Payload" value={JSON.stringify(result.payload, null, 2)} />
          {result.times.length > 0 && (
            <div className={tableWrapClass}>
<table className={tableClass}>
              <caption>Times in the payload</caption>
              <thead>
                <tr>
                  <th scope="col">Claim</th>
                  <th scope="col">Unix seconds</th>
                  <th scope="col">Date (UTC)</th>
                </tr>
              </thead>
              <tbody>
                {result.times.map(t => (
                  <tr key={t.claim}>
                    <th scope="row" data-label="Claim">
                      {t.label}
                    </th>
                    <td data-label="Unix seconds">{t.seconds}</td>
                    <td data-label="Date (UTC)">{t.iso}</td>
                  </tr>
                ))}
              </tbody>
            </table>
</div>
          )}
          <OutputBlock
            id={`${id}-sig`}
            label="Signature (Base64URL, not verified)"
            value={result.signature || '(empty)'}
          />
        </>
      )}
    </div>
  );
}
