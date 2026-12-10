import { badgeVariants } from '@/components/ui/badge';
import { CONFIDENCE_LABEL } from '../format.ts';
import type { CardConfidence } from '../types.ts';

export default function ConfidenceTag({ level }: { level: CardConfidence }) {
  const variant = level === 'high' ? 'default' : level === 'medium' ? 'secondary' : 'outline';
  const icon = level === 'high' ? '✓' : level === 'low' ? '!' : '•';
  return (
    <span className={badgeVariants({ variant })}>
      <span aria-hidden="true">{icon}</span> {CONFIDENCE_LABEL[level]}
    </span>
  );
}
