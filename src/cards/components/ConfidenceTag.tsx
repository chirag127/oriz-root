import { CONFIDENCE_LABEL } from '../format.ts';
import type { CardConfidence } from '../types.ts';

export default function ConfidenceTag({ level }: { level: CardConfidence }) {
  const cls = level === 'high' ? 'status status--success' : level === 'low' ? 'status status--warning' : 'status';
  const icon = level === 'high' ? '✓' : level === 'low' ? '!' : '•';
  return (
    <span className={cls}>
      <span aria-hidden="true">{icon}</span> {CONFIDENCE_LABEL[level]}
    </span>
  );
}
