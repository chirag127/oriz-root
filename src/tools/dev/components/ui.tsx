// Small form and output helpers for the developer tools, built on shadcn/ui components.
import type { ReactNode } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { toast } from 'sonner';
import { StatusAlert, type StatusKind } from '@/components/StatusAlert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox as UiCheckbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

export type AlertKind = StatusKind;

export function Alert({ kind, label, children }: { kind: AlertKind; label: string; children?: ReactNode }) {
  return (
    <StatusAlert kind={kind} title={label}>
      {children}
    </StatusAlert>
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
    <Badge variant={pass ? 'secondary' : 'outline'}>
      {pass ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}
      {pass ? passText : failText}
    </Badge>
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
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copied to the clipboard.');
    } catch {
      toast.error('Copy failed. Select the text and press Ctrl+C.');
    }
  }
  return (
    <Button type="button" variant="outline" size="sm" onClick={copy} disabled={text === ''}>
      <Copy aria-hidden="true" />
      {label}
    </Button>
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
    <section className="flex flex-col gap-3" aria-labelledby={id}>
      <h2 id={id} className="text-lg font-semibold tracking-tight">
        {label}
      </h2>
      <pre
        className="max-h-[32rem] max-w-full overflow-auto rounded-lg border bg-muted/50 p-3 font-mono text-sm whitespace-pre-wrap wrap-anywhere"
        tabIndex={0}
        aria-labelledby={id}
      >
        {value}
      </pre>
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton text={value} />
        {filename && (
          <Button type="button" variant="outline" size="sm" onClick={() => downloadText(filename, value, mime)}>
            <Download aria-hidden="true" />
            Download {filename}
          </Button>
        )}
      </div>
    </section>
  );
}

function Hint({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p className="text-sm text-muted-foreground" id={id}>
      {children}
    </p>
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
    <div className="grid min-w-0 gap-2">
      <Label htmlFor={id}>{label}</Label>
      {hint && <Hint id={hintId}>{hint}</Hint>}
      <Textarea
        id={id}
        className={cn('field-sizing-fixed', mono && 'font-mono')}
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
    <div className="grid min-w-0 gap-2">
      <Label htmlFor={id}>{label}</Label>
      {hint && <Hint id={hintId}>{hint}</Hint>}
      <Input
        id={id}
        className={cn(mono && 'font-mono')}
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
    <div className="grid min-w-0 gap-2">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect id={id} className="w-full" value={value} onChange={e => onChange(e.target.value as T)}>
        {options.map(option => (
          <NativeSelectOption key={option.value} value={option.value}>
            {option.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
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
    <div className="flex items-center gap-2">
      <UiCheckbox id={id} checked={checked} onCheckedChange={value => onChange(value === true)} />
      <Label htmlFor={id} className="leading-snug font-normal">
        {label}
      </Label>
    </div>
  );
}
