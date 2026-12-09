import { useId, useState } from 'react';
import { decodeBase64, decodeHtml, decodeUrl, encodeBase64, encodeHtml, encodeUrl } from '../lib/encode';
import { Alert, OutputBlock, SelectField, TextArea } from './ui';

type Mode = 'base64' | 'base64url' | 'url' | 'uri' | 'html';

const MODES: readonly { value: Mode; label: string }[] = [
  { value: 'base64', label: 'Base64' },
  { value: 'base64url', label: 'Base64URL (for URLs and JWTs)' },
  { value: 'url', label: 'URL component (encodeURIComponent)' },
  { value: 'uri', label: 'Full URL (encodeURI)' },
  { value: 'html', label: 'HTML entities' },
];

function transform(
  mode: Mode,
  direction: 'encode' | 'decode',
  input: string,
): { ok: true; output: string } | { ok: false; message: string } {
  if (direction === 'encode') {
    if (mode === 'base64' || mode === 'base64url')
      return { ok: true, output: encodeBase64(input, mode === 'base64url') };
    if (mode === 'url' || mode === 'uri') return { ok: true, output: encodeUrl(input, mode === 'uri') };
    return { ok: true, output: encodeHtml(input) };
  }
  if (mode === 'base64' || mode === 'base64url') return decodeBase64(input);
  if (mode === 'url' || mode === 'uri') return decodeUrl(input);
  return { ok: true, output: decodeHtml(input) };
}

export default function EncoderDecoder() {
  const id = useId();
  const [mode, setMode] = useState<Mode>('base64');
  const [input, setInput] = useState('नमस्ते, Oriz!');
  const [output, setOutput] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function run(direction: 'encode' | 'decode') {
    const result = transform(mode, direction, input);
    if (result.ok) {
      setOutput(result.output);
      setError(null);
    } else {
      setOutput(null);
      setError(result.message);
    }
  }

  return (
    <div className="dev-tool">
      <SelectField id={`${id}-mode`} label="Format" value={mode} onChange={setMode} options={MODES} />
      <TextArea id={`${id}-in`} label="Input" value={input} onChange={setInput} rows={8} />
      <div className="cluster">
        <button type="button" className="btn" onClick={() => run('encode')}>
          Encode
        </button>
        <button type="button" className="btn btn--secondary" onClick={() => run('decode')}>
          Decode
        </button>
        {output !== null && (
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => {
              setInput(output);
              setOutput(null);
            }}
          >
            Use result as input
          </button>
        )}
      </div>
      {error && (
        <Alert kind="error" label="Could not decode.">
          {error}
        </Alert>
      )}
      {output !== null && <OutputBlock id={`${id}-out`} label="Result" value={output} />}
    </div>
  );
}
