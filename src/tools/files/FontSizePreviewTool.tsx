import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useId, useState } from 'react';
import { BROWSER_DEFAULT_FONT_PX, remToPx } from './text-utils';

const DEFAULT_SAMPLE =
  'Clear reading starts with large type, generous line height, and lines that are not too wide. Adjust the sliders below to test what feels comfortable on your screen.';

export default function FontSizePreviewTool() {
  const sampleId = useId();
  const sizeId = useId();
  const lineHeightId = useId();
  const measureId = useId();
  const letterId = useId();
  const wordId = useId();

  const [sample, setSample] = useState(DEFAULT_SAMPLE);
  const [sizeRem, setSizeRem] = useState(1.25);
  const [lineHeight, setLineHeight] = useState(1.7);
  const [measureCh, setMeasureCh] = useState(56);
  const [letterSpacingEm, setLetterSpacingEm] = useState(0);
  const [wordSpacingEm, setWordSpacingEm] = useState(0);

  function resetToDefaults() {
    setSizeRem(1.25);
    setLineHeight(1.7);
    setMeasureCh(56);
    setLetterSpacingEm(0);
    setWordSpacingEm(0);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-2">
        <Label htmlFor={sampleId}>Sample text</Label>
        <Textarea id={sampleId} className="min-h-32" value={sample} onChange={e => setSample(e.target.value)} />
      </div>

      <div className="grid gap-2">
        <Label htmlFor={sizeId}>
          Font size: {sizeRem.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')} rem ({remToPx(sizeRem)} px at{' '}
          {BROWSER_DEFAULT_FONT_PX} px default)
        </Label>
        <input
          id={sizeId}
          type="range"
          min={0.875}
          max={2.5}
          step={0.0625}
          className="w-full accent-primary"
          value={sizeRem}
          onChange={e => setSizeRem(Number(e.target.value))}
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor={lineHeightId}>Line height: {lineHeight.toFixed(2)}</Label>
        <input
          id={lineHeightId}
          type="range"
          min={1.2}
          max={2.2}
          step={0.05}
          className="w-full accent-primary"
          value={lineHeight}
          onChange={e => setLineHeight(Number(e.target.value))}
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor={measureId}>Line width: {measureCh} ch</Label>
        <input
          id={measureId}
          type="range"
          min={35}
          max={85}
          step={1}
          className="w-full accent-primary"
          value={measureCh}
          onChange={e => setMeasureCh(Number(e.target.value))}
        />
        <p className="text-sm text-muted-foreground">WCAG 2.2 AAA (SC 1.4.8) recommends keeping line width to 80 characters or fewer.</p>
      </div>

      <div className="grid gap-2">
        <Label htmlFor={letterId}>Letter spacing: {letterSpacingEm.toFixed(2)} em</Label>
        <input
          id={letterId}
          type="range"
          min={0}
          max={0.2}
          step={0.01}
          className="w-full accent-primary"
          value={letterSpacingEm}
          onChange={e => setLetterSpacingEm(Number(e.target.value))}
        />
      </div>

      <div className="grid gap-2">
        <Label htmlFor={wordId}>Word spacing: {wordSpacingEm.toFixed(2)} em</Label>
        <input
          id={wordId}
          type="range"
          min={0}
          max={0.4}
          step={0.02}
          className="w-full accent-primary"
          value={wordSpacingEm}
          onChange={e => setWordSpacingEm(Number(e.target.value))}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" onClick={resetToDefaults}>
          Reset to the starting values (1.25 rem, 1.7 line height, 56 ch)
        </Button>
      </div>

      <section aria-label="Live text preview" className="rounded-xl border bg-background p-4 wrap-anywhere">
        <p
          style={{
            fontSize: `${sizeRem}rem`,
            lineHeight,
            maxWidth: `${measureCh}ch`,
            letterSpacing: `${letterSpacingEm}em`,
            wordSpacing: `${wordSpacingEm}em`,
          }}
        >
          {sample || 'Type or paste some text above to preview it here.'}
        </p>
      </section>
    </div>
  );
}
