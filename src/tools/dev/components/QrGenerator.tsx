import { Button } from '@/components/ui/button';
import QRCode from 'qrcode';
import { useEffect, useId, useState } from 'react';
import { buildWifiPayload, type WifiSecurity } from '../lib/qr';
import { Alert, Checkbox, downloadBlob, SelectField, TextArea, TextInput } from './ui';

type Kind = 'text' | 'wifi';
type Level = 'L' | 'M' | 'Q' | 'H';

/** Plain black on white scans most reliably. */
const QR_COLORS = { dark: '#000000', light: '#FFFFFF' };

export default function QrGenerator() {
  const id = useId();
  const [kind, setKind] = useState<Kind>('text');
  const [text, setText] = useState('https://oriz.in/');
  const [ssid, setSsid] = useState('');
  const [password, setPassword] = useState('');
  const [security, setSecurity] = useState<WifiSecurity>('WPA');
  const [hidden, setHidden] = useState(false);
  const [level, setLevel] = useState<Level>('M');
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  let payload = '';
  let payloadError: string | null = null;
  try {
    payload = kind === 'text' ? text : buildWifiPayload({ ssid, password, security, hidden });
  } catch (err) {
    payloadError = err instanceof Error ? err.message : 'Check the Wi-Fi details.';
  }

  useEffect(() => {
    if (payloadError || payload === '') {
      setSvg(null);
      setError(payloadError);
      return;
    }
    let cancelled = false;
    QRCode.toString(payload, { type: 'svg', errorCorrectionLevel: level, margin: 4, color: QR_COLORS })
      .then(result => {
        if (!cancelled) {
          setSvg(result);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setSvg(null);
          setError(err instanceof Error ? err.message : 'This text is too long for a QR code.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [payload, payloadError, level]);

  async function downloadPng() {
    try {
      const url = await QRCode.toDataURL(payload, {
        errorCorrectionLevel: level,
        margin: 4,
        width: 1024,
        color: QR_COLORS,
      });
      const blob = await (await fetch(url)).blob();
      downloadBlob('qr-code.png', blob);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not make the PNG.');
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <SelectField
        id={`${id}-kind`}
        label="QR code for"
        value={kind}
        onChange={setKind}
        options={[
          { value: 'text', label: 'Link or text' },
          { value: 'wifi', label: 'Wi-Fi network' },
        ]}
      />
      {kind === 'text' ? (
        <TextArea id={`${id}-text`} label="Link or text" value={text} onChange={setText} rows={4} mono={false} />
      ) : (
        <>
          <TextInput id={`${id}-ssid`} label="Network name (SSID)" value={ssid} onChange={setSsid} />
          <SelectField
            id={`${id}-sec`}
            label="Security"
            value={security}
            onChange={setSecurity}
            options={[
              { value: 'WPA', label: 'WPA, WPA2 or WPA3' },
              { value: 'WEP', label: 'WEP (old)' },
              { value: 'nopass', label: 'No password' },
            ]}
          />
          {security !== 'nopass' && (
            <TextInput id={`${id}-pass`} label="Password" value={password} onChange={setPassword} type="password" />
          )}
          <Checkbox id={`${id}-hidden`} label="Hidden network" checked={hidden} onChange={setHidden} />
        </>
      )}
      <SelectField
        id={`${id}-level`}
        label="Error correction"
        value={level}
        onChange={setLevel}
        options={[
          { value: 'L', label: 'Low (7%), smallest code' },
          { value: 'M', label: 'Medium (15%), recommended' },
          { value: 'Q', label: 'Quartile (25%)' },
          { value: 'H', label: 'High (30%), for printed codes' },
        ]}
      />
      {error && (
        <Alert kind="error" label="No QR code yet.">
          {error}
        </Alert>
      )}
      {svg && (
        <section className="flex flex-col items-start gap-3 rounded-xl border bg-card p-4 text-card-foreground" aria-labelledby={`${id}-qr`}>
          <h2 className="text-lg font-semibold tracking-tight" id={`${id}-qr`}>Your QR code</h2>
          <img
            src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
            alt={kind === 'wifi' ? `QR code to join the Wi-Fi network ${ssid}` : `QR code for: ${text.slice(0, 120)}`}
            width={256}
            height={256}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
             
              onClick={() => downloadBlob('qr-code.svg', new Blob([svg], { type: 'image/svg+xml' }))}
            >
              Download SVG
            </Button>
            <Button type="button" variant="outline" onClick={downloadPng}>
              Download PNG
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
