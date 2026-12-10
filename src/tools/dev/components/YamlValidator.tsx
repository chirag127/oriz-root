import { useId, useMemo, useState } from 'react';
import { parseYaml, stringifyYaml } from '../lib/yaml';
import { Alert, OutputBlock, TextArea } from './ui';

const SAMPLE = `# A sample config
name: oriz
version: 1
features:
  - tools
  - guides
build:
  output: static
  trailing_slash: true
`;

export default function YamlValidator() {
  const id = useId();
  const [input, setInput] = useState(SAMPLE);
  const result = useMemo(() => (input.trim() === '' ? null : parseYaml(input)), [input]);

  return (
    <div className="flex flex-col gap-6">
      <TextArea
        id={`${id}-in`}
        label="YAML input"
        hint="Checked as you type. Use spaces, not tabs, for indentation."
        value={input}
        onChange={setInput}
        rows={14}
      />
      {result === null && (
        <Alert kind="info" label="Waiting.">
          Paste YAML above to check it.
        </Alert>
      )}
      {result && !result.ok && (
        <Alert kind="error" label={`Error on line ${result.line}.`}>
          {result.message}
        </Alert>
      )}
      {result?.ok && (
        <>
          <Alert kind="success" label="Valid YAML.">
            No syntax errors found.
          </Alert>
          <OutputBlock
            id={`${id}-json`}
            label="As JSON"
            value={JSON.stringify(result.value, null, 2)}
            filename="data.json"
            mime="application/json"
          />
          <OutputBlock
            id={`${id}-yaml`}
            label="Tidied YAML"
            value={stringifyYaml(result.value)}
            filename="data.yaml"
            mime="application/yaml"
          />
        </>
      )}
    </div>
  );
}
