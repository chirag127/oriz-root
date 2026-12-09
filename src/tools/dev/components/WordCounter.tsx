import { useId, useMemo, useState } from 'react';
import { formatMinutes, READING_WPM, SPEAKING_WPM, textStats } from '../lib/text-stats';
import { TextArea } from './ui';

export default function WordCounter() {
  const id = useId();
  const [text, setText] = useState('');
  const stats = useMemo(() => textStats(text), [text]);
  const items = [
    { label: 'Words', value: stats.words.toLocaleString('en-IN') },
    { label: 'Characters', value: stats.characters.toLocaleString('en-IN') },
    { label: 'Characters without spaces', value: stats.charactersNoSpaces.toLocaleString('en-IN') },
    { label: 'Sentences', value: stats.sentences.toLocaleString('en-IN') },
    { label: 'Paragraphs', value: stats.paragraphs.toLocaleString('en-IN') },
    { label: 'Lines', value: stats.lines.toLocaleString('en-IN') },
    { label: 'UTF-8 bytes', value: stats.bytes.toLocaleString('en-IN') },
    { label: `Reading time (${READING_WPM} words a minute)`, value: formatMinutes(stats.readingMinutes) },
    { label: `Speaking time (${SPEAKING_WPM} words a minute)`, value: formatMinutes(stats.speakingMinutes) },
  ];

  return (
    <div className="dev-tool">
      <TextArea
        id={`${id}-in`}
        label="Your text"
        hint="Counts update as you type."
        value={text}
        onChange={setText}
        rows={12}
        mono={false}
      />
      <section aria-labelledby={`${id}-stats`} className="stack">
        <h2 id={`${id}-stats`}>Counts</h2>
        <ul className="dev-tool__metrics" role="list">
          {items.map(item => (
            <li key={item.label} className="dev-tool__metric">
              <span className="dev-tool__metric-label">{item.label}</span>
              <span className="dev-tool__metric-value">{item.value}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
