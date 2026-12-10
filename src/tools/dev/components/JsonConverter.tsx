import { Button } from '@/components/ui/button';
import { useId, useState } from 'react';
import { csvToJson, jsonToCsv, jsonToYaml, yamlToJson } from '../lib/json';
import { Alert, OutputBlock, SelectField, TextArea } from './ui';

type Mode = 'json-csv' | 'json-yaml' | 'csv-json' | 'yaml-json';

const MODES: readonly { value: Mode; label: string; from: string; file: string; mime: string }[] = [
  { value: 'json-csv', label: 'JSON to CSV', from: 'JSON', file: 'data.csv', mime: 'text/csv' },
  { value: 'json-yaml', label: 'JSON to YAML', from: 'JSON', file: 'data.yaml', mime: 'application/yaml' },
  { value: 'csv-json', label: 'CSV to JSON', from: 'CSV', file: 'data.json', mime: 'application/json' },
  { value: 'yaml-json', label: 'YAML to JSON', from: 'YAML', file: 'data.json', mime: 'application/json' },
];

const CONVERT: Record<Mode, (input: string) => { ok: true; output: string } | { ok: false; message: string }> = {
  'json-csv': jsonToCsv,
  'json-yaml': jsonToYaml,
  'csv-json': csvToJson,
  'yaml-json': yamlToJson,
};

export default function JsonConverter() {
  const id = useId();
  const [mode, setMode] = useState<Mode>('json-csv');
  const [input, setInput] = useState(
    '[\n  {"name": "Asha", "city": "Bhubaneswar"},\n  {"name": "Ravi", "city": "Pune"}\n]',
  );
  const [output, setOutput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const meta = MODES.find(m => m.value === mode) ?? MODES[0]!;

  function convert() {
    const result = CONVERT[mode](input);
    if (result.ok) {
      setOutput(result.output);
      setError(null);
    } else {
      setOutput('');
      setError(result.message);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <SelectField
        id={`${id}-mode`}
        label="Conversion"
        value={mode}
        onChange={value => {
          setMode(value);
          setOutput('');
          setError(null);
        }}
        options={MODES}
      />
      <TextArea id={`${id}-in`} label={`${meta.from} input`} value={input} onChange={setInput} rows={12} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" onClick={convert}>
          Convert
        </Button>
        {output && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const reverse: Record<Mode, Mode> = {
                'json-csv': 'csv-json',
                'json-yaml': 'yaml-json',
                'csv-json': 'json-csv',
                'yaml-json': 'json-yaml',
              };
              setInput(output);
              setMode(reverse[mode]);
              setOutput('');
            }}
          >
            Use result as input
          </Button>
        )}
      </div>
      {error && (
        <Alert kind="error" label="Could not convert.">
          {error}
        </Alert>
      )}
      {output !== '' && (
        <OutputBlock id={`${id}-out`} label="Result" value={output} filename={meta.file} mime={meta.mime} />
      )}
    </div>
  );
}
