// Tailwind class strings for markup that cannot use the React components in src/components/ui:
// static Astro tables and forms, plain cards and long text. Values copy the shadcn/ui defaults
// (card.tsx, table.tsx, input.tsx, native-select.tsx) so static and island markup look the same.

export const cardClass = 'rounded-xl border bg-card text-card-foreground shadow-xs';

/** A card that is one big link (tool and dataset lists). */
export const cardLinkClass =
  'flex h-full flex-col gap-1.5 rounded-xl border bg-card p-5 text-card-foreground shadow-xs transition-colors outline-none hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50';

export const tableWrapClass = 'relative w-full overflow-x-auto';

export const tableClass =
  'w-full caption-bottom text-sm [&_caption]:mt-4 [&_caption]:text-muted-foreground [&_tr]:border-b [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-muted/50 [&_tbody_tr:last-child]:border-0 [&_td]:p-2 [&_td]:align-middle [&_th]:h-10 [&_th]:px-2 [&_th]:text-left [&_th]:align-middle [&_th]:font-medium [&_th]:text-foreground';

/** Long text (legal pages, help answers, dataset notes) with the typography plugin. */
export const proseClass = 'prose prose-neutral max-w-none dark:prose-invert';

export const linkClass = 'font-medium underline underline-offset-4 hover:text-primary';

export const sectionHeadingClass = 'text-xl font-semibold tracking-tight';

export const inputClass =
  'h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30';

export const selectClass =
  'h-9 w-full min-w-0 appearance-none rounded-md border border-input bg-transparent py-1 pr-8 pl-2.5 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 dark:hover:bg-input/50 [&_option]:bg-[Canvas] [&_option]:text-[CanvasText]';
