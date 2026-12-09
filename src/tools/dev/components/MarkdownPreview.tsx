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
    <div className="dev-tool">
      <div className="dev-tool__grid dev-tool__grid--two">
        <TextArea id={`${id}-in`} label="Markdown" value={text} onChange={setText} rows={18} />
        <section className="stack" aria-labelledby={`${id}-preview`}>
          <h2 id={`${id}-preview`}>Preview</h2>
          <div className="dev-tool__preview" dangerouslySetInnerHTML={{ __html: preview }} />
        </section>
      </div>
      <OutputBlock id={`${id}-html`} label="HTML" value={html} filename="document.html" mime="text/html" />
    </div>
  );
}
