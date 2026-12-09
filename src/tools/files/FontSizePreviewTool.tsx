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

  function resetToClearPaper() {
    setSizeRem(1.25);
    setLineHeight(1.7);
    setMeasureCh(56);
    setLetterSpacingEm(0);
    setWordSpacingEm(0);
  }

  return (
    <div className="stack">
      <div className="field">
        <label htmlFor={sampleId}>Sample text</label>
        <textarea id={sampleId} className="textarea" value={sample} onChange={e => setSample(e.target.value)} />
      </div>

      <div className="field">
        <label htmlFor={sizeId}>
          Font size: {sizeRem.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')} rem ({remToPx(sizeRem)} px at{' '}
          {BROWSER_DEFAULT_FONT_PX} px default)
        </label>
        <input
          id={sizeId}
          type="range"
          min={0.875}
          max={2.5}
          step={0.0625}
          className="file-range"
          value={sizeRem}
          onChange={e => setSizeRem(Number(e.target.value))}
        />
      </div>

      <div className="field">
        <label htmlFor={lineHeightId}>Line height: {lineHeight.toFixed(2)}</label>
        <input
          id={lineHeightId}
          type="range"
          min={1.2}
          max={2.2}
          step={0.05}
          className="file-range"
          value={lineHeight}
          onChange={e => setLineHeight(Number(e.target.value))}
        />
      </div>

      <div className="field">
        <label htmlFor={measureId}>Line width: {measureCh} ch</label>
        <input
          id={measureId}
          type="range"
          min={35}
          max={85}
          step={1}
          className="file-range"
          value={measureCh}
          onChange={e => setMeasureCh(Number(e.target.value))}
        />
        <p className="hint">WCAG 2.2 AAA (SC 1.4.8) recommends keeping line width to 80 characters or fewer.</p>
      </div>

      <div className="field">
        <label htmlFor={letterId}>Letter spacing: {letterSpacingEm.toFixed(2)} em</label>
        <input
          id={letterId}
          type="range"
          min={0}
          max={0.2}
          step={0.01}
          className="file-range"
          value={letterSpacingEm}
          onChange={e => setLetterSpacingEm(Number(e.target.value))}
        />
      </div>

      <div className="field">
        <label htmlFor={wordId}>Word spacing: {wordSpacingEm.toFixed(2)} em</label>
        <input
          id={wordId}
          type="range"
          min={0}
          max={0.4}
          step={0.02}
          className="file-range"
          value={wordSpacingEm}
          onChange={e => setWordSpacingEm(Number(e.target.value))}
        />
      </div>

      <div className="cluster">
        <button type="button" className="btn btn--secondary" onClick={resetToClearPaper}>
          Reset to Clear Paper defaults (1.25 rem, 1.7 line height, 56 ch)
        </button>
      </div>

      <section aria-label="Live text preview" className="font-preview-box">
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
