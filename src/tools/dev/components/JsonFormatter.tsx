import { Button } from '@/components/ui/button';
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
    <div className="flex flex-col gap-6">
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
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={() => run('format')}>
          Format
        </Button>
        <Button type="button" variant="outline" onClick={() => run('minify')}>
          Minify
        </Button>
        <Button type="button" variant="outline" onClick={() => run('validate')}>
          Validate only
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setInput('');
            setOutput('');
            setError(null);
            setValid(false);
          }}
        >
          Clear
        </Button>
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
