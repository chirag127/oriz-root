import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { tableClass, tableWrapClass } from '@/lib/ui-classes';
import { useId, useState } from 'react';
import {
  composite,
  contrastChecks,
  contrastRatio,
  formatColor,
  formatRatio,
  parseColor,
  toHex,
  type Rgba,
} from '../lib/color';
import { Alert, CopyButton, PassFail, TextInput } from './ui';

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };

function ColourField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const parsed = parseColor(value);
  return (
    <div className="flex flex-col gap-4">
      <TextInput
        id={id}
        label={label}
        hint="HEX, rgb() or hsl(), for example #0A3C8C."
        value={value}
        onChange={onChange}
        mono
      />
      <div className="grid min-w-0 gap-2">
        <Label htmlFor={`${id}-pick`}>{label}: colour picker</Label>
        <input
          id={`${id}-pick`}
          className="h-9 w-16 cursor-pointer rounded-md border border-input bg-transparent p-1"
          type="color"
          value={parsed ? toHex(parsed).toLowerCase() : '#000000'}
          onChange={e => onChange(e.target.value.toUpperCase())}
        />
      </div>
      {!parsed && value.trim() !== '' && (
        <p className="text-sm font-medium text-destructive" role="alert">
          <span aria-hidden="true">!</span> This is not a colour this tool can read.
        </p>
      )}
    </div>
  );
}

export default function ColourConverter() {
  const id = useId();
  const [colour, setColour] = useState('#0A3C8C');
  const [fg, setFg] = useState('#1A1713');
  const [bg, setBg] = useState('#FAF7F0');
  const parsed = parseColor(colour);
  const fgC = parseColor(fg);
  const bgC = parseColor(bg);
  const ratio = fgC && bgC ? contrastRatio(fgC, bgC) : null;
  const bgSolid = bgC ? (bgC.a < 1 ? composite(bgC, WHITE) : bgC) : null;
  const fgSolid = fgC && bgSolid ? (fgC.a < 1 ? composite(fgC, bgSolid) : fgC) : null;

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4" aria-labelledby={`${id}-conv`}>
        <h2 className="text-lg font-semibold tracking-tight" id={`${id}-conv`}>Convert a colour</h2>
        <ColourField id={`${id}-c`} label="Colour" value={colour} onChange={setColour} />
        {parsed && (
          <div className={tableWrapClass}>
<table className={tableClass}>
            <caption>The colour in other formats</caption>
            <thead>
              <tr>
                <th scope="col">Format</th>
                <th scope="col">Value</th>
                <th scope="col">Copy</th>
              </tr>
            </thead>
            <tbody>
              {formatColor(parsed).map(row => (
                <tr key={row.label}>
                  <th scope="row" data-label="Format">
                    {row.label}
                  </th>
                  <td data-label="Value" className="font-mono wrap-anywhere">
                    {row.value}
                  </td>
                  <td data-label="Copy">
                    <CopyButton text={row.value} label={`Copy ${row.label}`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
</div>
        )}
      </section>
      <section className="flex flex-col gap-4" aria-labelledby={`${id}-contrast`}>
        <h2 className="text-lg font-semibold tracking-tight" id={`${id}-contrast`}>Check contrast (WCAG 2.2)</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <ColourField id={`${id}-fg`} label="Text colour" value={fg} onChange={setFg} />
          <ColourField id={`${id}-bg`} label="Background colour" value={bg} onChange={setBg} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setFg(bg);
              setBg(fg);
            }}
          >
            Swap colours
          </Button>
        </div>
        {ratio !== null && fgSolid && bgSolid && (
          <>
            <div className="min-h-28 rounded-lg border p-4" style={{ color: toHex(fgSolid), background: toHex(bgSolid) }}>
              <p className="mb-2 text-2xl font-bold">Large sample text</p>
              <p className="text-base">Normal sample text to judge how easy it is to read.</p>
            </div>
            <Alert
              kind={ratio >= 7 ? 'success' : ratio >= 4.5 ? 'warning' : 'error'}
              label={`Contrast ratio ${formatRatio(ratio)} to 1.`}
            >
              {ratio >= 7
                ? 'Passes every text rule.'
                : ratio >= 4.5
                  ? 'Passes AA for text but not AAA.'
                  : 'Too low for normal text.'}
            </Alert>
            <div className={tableWrapClass}>
<table className={tableClass}>
              <caption>WCAG 2.2 results</caption>
              <thead>
                <tr>
                  <th scope="col">Rule</th>
                  <th scope="col">Level</th>
                  <th scope="col">Needs</th>
                  <th scope="col">Result</th>
                </tr>
              </thead>
              <tbody>
                {contrastChecks(ratio).map(check => (
                  <tr key={check.rule}>
                    <th scope="row" data-label="Rule">
                      {check.rule}
                    </th>
                    <td data-label="Level">{check.level}</td>
                    <td data-label="Needs">{check.required} to 1</td>
                    <td data-label="Result">
                      <PassFail pass={check.pass} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
</div>
          </>
        )}
      </section>
    </div>
  );
}
