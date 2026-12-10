import { useId, useMemo, useState } from 'react';
import { renderMarkdown } from '../lib/markdown';
import { OutputBlock, TextArea } from './ui';

const SAMPLE = `# Weekly note

Oriz tools run **in your browser**. See [the tools](https://oriz.in/tools/).

- Fast
- Free
- Private

| Tool | Group |
| --- | --- |
| JSON formatter | Developer |

\`\`\`js
console.log('hello');
\`\`\`
`;

export default function MarkdownPreview() {
  const id = useId();
  const [text, setText] = useState(SAMPLE);
  const preview = useMemo(() => renderMarkdown(text, { headingOffset: 2 }), [text]);
  const html = useMemo(() => renderMarkdown(text), [text]);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <TextArea id={`${id}-in`} label="Markdown" value={text} onChange={setText} rows={18} />
        <section className="flex flex-col gap-4" aria-labelledby={`${id}-preview`}>
          <h2 className="text-lg font-semibold tracking-tight" id={`${id}-preview`}>Preview</h2>
          <div className="prose prose-sm prose-neutral max-w-none rounded-lg border p-3 wrap-anywhere dark:prose-invert" dangerouslySetInnerHTML={{ __html: preview }} />
        </section>
      </div>
      <OutputBlock id={`${id}-html`} label="HTML" value={html} filename="document.html" mime="text/html" />
    </div>
  );
}
