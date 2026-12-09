import { useState, type ReactNode } from 'react';

export type AlertKind = 'error' | 'success' | 'warning' | 'info';

const ICONS: Record<AlertKind, string> = { error: '!', success: '✓', warning: '!', info: 'i' };

export function Alert({ kind, label, children }: { kind: AlertKind; label: string; children?: ReactNode }) {
  return (
    <div className={`alert alert--${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <span className="alert__icon" aria-hidden="true">
        {ICONS[kind]}
      </span>
      <div className="alert__body">
        <p>
          <span className="alert__label">{label} </span>
          {children}
        </p>
      </div>
    </div>
  );
}

export function PassFail({
  pass,
  passText = 'Pass',
  failText = 'Fail',
}: {
  pass: boolean;
  passText?: string;
  failText?: string;
}) {
  return (
    <span className={`status ${pass ? 'status--success' : 'status--error'}`}>
      <span aria-hidden="true">{pass ? '✓' : '✗'}</span>
      {pass ? passText : failText}
    </span>
  );
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(filename: string, text: string, mime = 'text/plain'): void {
  downloadBlob(filename, new Blob([text], { type: `${mime};charset=utf-8` }));
}

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [message, setMessage] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Copied.');
    } catch {
      setMessage('Copy failed. Select the text and press Ctrl+C.');
    }
  }
  return (
    <span className="cluster">
      <button type="button" className="btn btn--secondary" onClick={copy} disabled={text === ''}>
        {label}
      </button>
      <span role="status">{message}</span>
    </span>
  );
}

export function OutputBlock({
  id,
  label,
  value,
  filename,
  mime,
}: {
  id: string;
  label: string;
  value: string;
  filename?: string;
  mime?: string;
}) {
  return (
    <section className="stack" aria-labelledby={id}>
      <h2 id={id}>{label}</h2>
      <pre className="dev-tool__output" tabIndex={0} aria-labelledby={id}>
        {value}
      </pre>
      <div className="cluster">
        <CopyButton text={value} />
        {filename && (
          <button type="button" className="btn btn--secondary" onClick={() => downloadText(filename, value, mime)}>
            Download {filename}
          </button>
        )}
      </div>
    </section>
  );
}

export function TextArea({
  id,
  label,
  value,
  onChange,
  rows = 10,
  hint,
  mono = true,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  hint?: string;
  mono?: boolean;
}) {
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className="field dev-tool__field">
      <label htmlFor={id}>{label}</label>
      {hint && (
        <p className="hint" id={hintId}>
          {hint}
        </p>
      )}
      <textarea
        id={id}
        className={mono ? 'textarea dev-tool__mono' : 'textarea'}
        rows={rows}
        value={value}
        onChange={e => onChange(e.target.value)}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        aria-describedby={hintId}
      />
    </div>
  );
}

export function TextInput({
  id,
  label,
  value,
  onChange,
  hint,
  mono = false,
  type = 'text',
  inputMode,
  min,
  max,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  mono?: boolean;
  type?: 'text' | 'number' | 'datetime-local' | 'password' | 'url';
  inputMode?: 'text' | 'numeric' | 'decimal' | 'url';
  min?: number;
  max?: number;
}) {
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className="field dev-tool__field">
      <label htmlFor={id}>{label}</label>
      {hint && (
        <p className="hint" id={hintId}>
          {hint}
        </p>
      )}
      <input
        id={id}
        className={mono ? 'input dev-tool__mono' : 'input'}
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        inputMode={inputMode}
        min={min}
        max={max}
        aria-describedby={hintId}
      />
    </div>
  );
}

export function SelectField<T extends string>({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
}) {
  return (
    <div className="field dev-tool__field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="select" value={value} onChange={e => onChange(e.target.value as T)}>
        {options.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Checkbox({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="choice">
      <input id={id} type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
      <label htmlFor={id}>{label}</label>
    </div>
  );
}
