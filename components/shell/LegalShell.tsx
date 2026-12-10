import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { type BreadcrumbStep, PageIntro } from './PageIntro';

interface LegalShellProps {
  readonly title: string;
  readonly lead: string;
  readonly updated: string;
  readonly crumbs: readonly BreadcrumbStep[];
  readonly children: ReactNode;
}

export function LegalShell({ title, lead, updated, crumbs, children }: LegalShellProps) {
  return (
    <article className="max-w-3xl">
      <PageIntro title={title} lead={lead} crumbs={crumbs}>
        <div className="pt-1">
          <Badge variant="outline">Last updated: {updated}</Badge>
        </div>
      </PageIntro>
      <div className="oriz-prose">{children}</div>
    </article>
  );
}
