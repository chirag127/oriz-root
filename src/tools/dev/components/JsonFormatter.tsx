import { useId, useState } from 'react';
import { validateAndFormatJson } from '../lib/json';
import { Alert, OutputBlock, SelectField, TextArea } from './ui';

type Indent = '2' | '4' | 'tab';

export default function JsonFormatter() {
  const id = useId();
  const [input, setInput] = useState('{"name":"Oriz","tools":["json","yaml"],"free":true}');
  const [indent, setIndent] = useState<Indent>('2');
  const [output, setOutput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [valid, setValid] = useState(false);

  function run(mode: 'format' | 'minify' | 'validate') {
    const result = validateAndFormatJson(input, indent === 'tab' ? '\t' : Number(indent));
    if (!result.ok) {
      setError(
        result.line !== null ? `Line ${result.line}, column ${result.column}: ${result.message}` : result.message,
      );
      setValid(false);
      setOutput('');
      return;
    }
    setError(null);
    setValid(true);
    setOutput(mode === 'format' ? result.formatted : mode === 'minify' ? result.minified : '');
  }

  return (
    <div className="dev-tool">
      <TextArea id={`${id}-in`} label="JSON input" value={input} onChange={setInput} rows={12} />
      <SelectField
        id={`${id}-indent`}
        label="Indent"
        value={indent}
        onChange={setIndent}
        options={[
          { value: '2', label: '2 spaces' },
          { value: '4', label: '4 spaces' },
          { value: 'tab', label: 'Tab' },
        ]}
      />
      <div className="cluster">
        <button type="button" className="btn" onClick={() => run('format')}>
          Format
        </button>
        <button type="button" className="btn btn--secondary" onClick={() => run('minify')}>
          Minify
        </button>
        <button type="button" className="btn btn--secondary" onClick={() => run('validate')}>
          Validate only
        </button>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => {
            setInput('');
            setOutput('');
            setError(null);
            setValid(false);
          }}
        >
          Clear
        </button>
      </div>
      {error && (
        <Alert kind="error" label="Not valid JSON.">
          {error}
        </Alert>
      )}
      {valid && (
        <Alert kind="success" label="Valid JSON.">
          The input parsed without errors.
        </Alert>
      )}
      {output && (
        <OutputBlock id={`${id}-out`} label="Result" value={output} filename="data.json" mime="application/json" />
      )}
    </div>
  );
}
