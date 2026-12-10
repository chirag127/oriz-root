import { tableClass, tableWrapClass } from '@/lib/ui-classes';
import { useId, useState } from 'react';
import { CASE_KINDS, convertCase } from '../lib/case';
import { CopyButton, TextArea } from './ui';

export default function CaseConverter() {
  const id = useId();
  const [text, setText] = useState('Oriz free tools for India');

  return (
    <div className="flex flex-col gap-6">
      <TextArea
        id={`${id}-in`}
        label="Text"
        hint="Results update as you type."
        value={text}
        onChange={setText}
        rows={6}
      />
      <div className={tableWrapClass}>
<table className={tableClass}>
        <caption>Converted text</caption>
        <thead>
          <tr>
            <th scope="col">Case</th>
            <th scope="col">Result</th>
            <th scope="col">Copy</th>
          </tr>
        </thead>
        <tbody>
          {CASE_KINDS.map(({ kind, label }) => {
            const value = convertCase(text, kind);
            return (
              <tr key={kind}>
                <th scope="row" data-label="Case">
                  {label}
                </th>
                <td data-label="Result" className="font-mono wrap-anywhere" style={{ whiteSpace: 'pre-wrap' }}>
                  {value}
                </td>
                <td data-label="Copy">
                  <CopyButton text={value} label={`Copy ${label}`} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
</div>
    </div>
  );
}
