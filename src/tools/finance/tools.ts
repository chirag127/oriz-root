// Registry entries for the finance group (read by src/lib/storefront.ts via src/tools/registry.ts).
import { FINANCE_TOOLS } from './catalog';

export interface FinanceRegistryEntry {
  readonly title: string;
  readonly href: string;
  readonly description: string;
  readonly group: 'finance';
  readonly keywords: readonly string[];
}

export const FINANCE_REGISTRY: readonly FinanceRegistryEntry[] = FINANCE_TOOLS.map(t => ({
  title: t.name,
  href: t.href,
  description: t.description,
  group: 'finance',
  keywords: t.keywords,
}));
