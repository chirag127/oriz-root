import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { SmartLink } from './SmartLink';

export interface BreadcrumbStep {
  readonly label: string;
  readonly href: string;
}

interface PageIntroProps {
  readonly title: string;
  readonly lead: string;
  readonly crumbs?: readonly BreadcrumbStep[];
  readonly children?: ReactNode;
}

export function PageIntro({ title, lead, crumbs = [], children }: PageIntroProps) {
  return (
    <div className="mb-8 space-y-3 border-b pb-6">
      {crumbs.length > 0 && (
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            {crumbs.map((step, index) => (
              <li key={step.href} className="inline-flex items-center gap-1.5">
                {index > 0 && <ChevronRight className="size-3.5" aria-hidden="true" />}
                {index === crumbs.length - 1 ? (
                  <span aria-current="page" className="font-medium text-foreground">
                    {step.label}
                  </span>
                ) : (
                  <SmartLink href={step.href} className="hover:text-foreground hover:underline">
                    {step.label}
                  </SmartLink>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}
      <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{title}</h1>
      <p className="max-w-3xl text-base text-muted-foreground">{lead}</p>
      {children}
    </div>
  );
}
