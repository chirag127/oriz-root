// shadcn/ui Alert with an icon per kind. Errors use role="alert"; info is a note; the rest are status.
import type { ReactNode } from 'react';
import { CircleCheck, CircleExclamationPoint, Info, TriangleExclamationPoint } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export type StatusKind = 'error' | 'success' | 'warning' | 'info';

const ICONS = {
  error: CircleExclamationPoint,
  success: CircleCheck,
  warning: TriangleExclamationPoint,
  info: Info,
} as const;

export function StatusAlert({
  kind,
  title,
  children,
  className,
}: {
  kind: StatusKind;
  title: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const Icon = ICONS[kind];
  const role = kind === 'error' ? 'alert' : kind === 'info' ? 'note' : 'status';
  return (
    <Alert variant={kind === 'error' ? 'destructive' : 'default'} role={role} className={className}>
      <Icon aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      {children ? <AlertDescription>{children}</AlertDescription> : null}
    </Alert>
  );
}

export default StatusAlert;
