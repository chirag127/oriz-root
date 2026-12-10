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
    <div className="flex flex-col gap-6">
      <TextArea
        id={`${id}-in`}
        label="Your text"
        hint="Counts update as you type."
        value={text}
        onChange={setText}
        rows={12}
        mono={false}
      />
      <section aria-labelledby={`${id}-stats`} className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold tracking-tight" id={`${id}-stats`}>Counts</h2>
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2" role="list">
          {items.map(item => (
            <li key={item.label} className="rounded-lg border bg-card px-3 py-2 text-card-foreground">
              <span className="block text-xs text-muted-foreground">{item.label}</span>
              <span className="block text-2xl font-semibold wrap-anywhere">{item.value}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
