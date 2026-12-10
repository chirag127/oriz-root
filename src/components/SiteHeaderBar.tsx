import * as React from 'react';
import { ChevronRight, Menu, Search } from 'lucide-react';

import { ModeToggle } from '@/components/ModeToggle';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Kbd } from '@/components/ui/kbd';
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from '@/components/ui/navigation-menu';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { isAuthActive } from '@/features/auth/session-flags';
import { BLOG_HUBS, DIRECT_HEADER_NAV, TOOLS_NAV_ITEMS, getCommandGroups } from '@/lib/nav';
import { SITE, isNavItemActive } from '@/lib/site';
import { cn } from '@/lib/utils';

export interface SiteHeaderBarProps {
  pathname: string;
  /** True when every required PUBLIC_FIREBASE_* value is set; shows the sign-in link. */
  authOn: boolean;
}

const sheetLinkClass = 'block rounded-md px-2.5 py-2 text-sm transition-colors hover:bg-muted';
const sheetHeadingClass =
  'mb-1.5 flex items-center justify-between text-xs font-semibold tracking-wide text-muted-foreground uppercase hover:text-foreground';

export function SiteHeaderBar({ pathname, authOn }: SiteHeaderBarProps) {
  const [commandOpen, setCommandOpen] = React.useState(false);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [authLabel, setAuthLabel] = React.useState('Sign in');

  const commandGroups = React.useMemo(() => getCommandGroups(authOn), [authOn]);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen(open => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  React.useEffect(() => {
    // Same rule as src/features/auth/AuthSync.astro: "Account" once this browser has signed in.
    if (authOn && isAuthActive()) setAuthLabel('Account');
  }, [authOn]);

  const navigate = (href: string) => {
    setCommandOpen(false);
    setSheetOpen(false);
    window.location.assign(href);
  };

  const current = (href: string) => (isNavItemActive(pathname, href) ? 'page' : undefined);

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2 lg:gap-4">
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="md:hidden" aria-label="Open menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0">
              <SheetHeader className="border-b px-4 py-3 text-left">
                <SheetTitle>{SITE.name}</SheetTitle>
                <SheetDescription className="sr-only">Site navigation</SheetDescription>
              </SheetHeader>
              <ScrollArea className="h-[calc(100svh-4rem)]">
                <nav aria-label="Mobile" className="flex flex-col gap-5 p-4">
                  <div>
                    <a href="/tools/" className={sheetHeadingClass}>
                      Tools
                      <ChevronRight className="size-3.5" aria-hidden="true" />
                    </a>
                    <ul className="space-y-0.5">
                      {TOOLS_NAV_ITEMS.map(item => (
                        <li key={item.href}>
                          <a
                            href={item.href}
                            aria-current={current(item.href)}
                            className={cn(sheetLinkClass, current(item.href) && 'bg-muted font-medium')}
                          >
                            {item.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Separator />

                  <div>
                    <a href="/blog/" className={sheetHeadingClass}>
                      Blog
                      <ChevronRight className="size-3.5" aria-hidden="true" />
                    </a>
                    <ul className="space-y-0.5">
                      {BLOG_HUBS.map(hub => (
                        <li key={hub.href}>
                          <a
                            href={hub.href}
                            aria-current={current(hub.href)}
                            className={cn(sheetLinkClass, current(hub.href) && 'bg-muted font-medium')}
                          >
                            {hub.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Separator />

                  <ul className="space-y-0.5">
                    {[
                      ...DIRECT_HEADER_NAV,
                      { label: 'Plans', href: '/plans/' },
                      { label: 'Search', href: '/search/' },
                      ...(authOn ? [{ label: authLabel, href: '/account/' }] : []),
                    ].map(item => (
                      <li key={item.href}>
                        <a
                          href={item.href}
                          aria-current={current(item.href)}
                          className={cn(sheetLinkClass, 'font-medium', current(item.href) && 'bg-muted')}
                        >
                          {item.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              </ScrollArea>
            </SheetContent>
          </Sheet>

          <a href="/" className="shrink-0 rounded-md px-1.5 py-1 text-base font-bold tracking-tight">
            {SITE.name}
          </a>

          <NavigationMenu aria-label="Main" className="hidden md:flex">
            <NavigationMenuList>
              <NavigationMenuItem>
                <NavigationMenuTrigger className={cn(current('/tools/') && 'bg-muted')}>Tools</NavigationMenuTrigger>
                <NavigationMenuContent>
                  <div className="w-[420px] p-1 lg:w-[500px]">
                    <NavigationMenuLink href="/tools/" className="mb-1 flex-col items-start gap-0.5 border-b pb-2">
                      <span className="font-medium">All tools</span>
                      <span className="text-xs text-muted-foreground">
                        Calculators, converters and utilities that run in your browser.
                      </span>
                    </NavigationMenuLink>
                    <ul className="grid grid-cols-2 gap-1">
                      {TOOLS_NAV_ITEMS.map(item => (
                        <li key={item.href}>
                          <NavigationMenuLink href={item.href} className="h-full flex-col items-start gap-1">
                            <span className="font-medium leading-none">{item.label}</span>
                            <span className="line-clamp-2 text-xs leading-snug text-muted-foreground">
                              {item.description}
                            </span>
                          </NavigationMenuLink>
                        </li>
                      ))}
                    </ul>
                  </div>
                </NavigationMenuContent>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuTrigger className={cn(current('/blog/') && 'bg-muted')}>Blog</NavigationMenuTrigger>
                <NavigationMenuContent>
                  <div className="w-[480px] p-1 lg:w-[640px]">
                    <NavigationMenuLink href="/blog/" className="mb-1 flex-col items-start gap-0.5 border-b pb-2">
                      <span className="font-medium">All guides</span>
                      <span className="text-xs text-muted-foreground">
                        Plain-language guides across nine everyday topics.
                      </span>
                    </NavigationMenuLink>
                    <ul className="grid grid-cols-2 gap-1 lg:grid-cols-3">
                      {BLOG_HUBS.map(hub => (
                        <li key={hub.href}>
                          <NavigationMenuLink href={hub.href} className="h-full flex-col items-start gap-1">
                            <span className="font-medium leading-none">{hub.label}</span>
                            <span className="line-clamp-2 text-xs leading-snug text-muted-foreground">
                              {hub.description}
                            </span>
                          </NavigationMenuLink>
                        </li>
                      ))}
                    </ul>
                  </div>
                </NavigationMenuContent>
              </NavigationMenuItem>

              {DIRECT_HEADER_NAV.map(item => (
                <NavigationMenuItem key={item.href}>
                  <NavigationMenuLink
                    href={item.href}
                    active={Boolean(current(item.href))}
                    className={navigationMenuTriggerStyle()}
                  >
                    {item.label}
                  </NavigationMenuLink>
                </NavigationMenuItem>
              ))}
            </NavigationMenuList>
          </NavigationMenu>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            type="button"
            onClick={() => setCommandOpen(true)}
            className="hidden w-48 justify-between text-muted-foreground sm:inline-flex lg:w-56"
          >
            <span className="inline-flex items-center gap-2">
              <Search aria-hidden="true" />
              Search
            </span>
            {/* text-foreground: the kit's muted-on-muted Kbd is 4.35:1, below WCAG AA for small text. */}
            <Kbd className="text-foreground">Ctrl K</Kbd>
          </Button>
          <Button
            variant="outline"
            size="icon"
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Search"
            className="sm:hidden"
          >
            <Search aria-hidden="true" />
          </Button>

          {authOn && (
            <Button variant="ghost" asChild className="hidden md:inline-flex">
              <a href="/account/" aria-current={current('/account/')}>
                {authLabel}
              </a>
            </Button>
          )}

          <ModeToggle />
        </div>
      </div>

      <CommandDialog
        open={commandOpen}
        onOpenChange={setCommandOpen}
        title="Go to a page"
        description="Jump to a section, tool group or guide hub, or search the site."
      >
        <Command>
          <CommandInput placeholder="Type a page, tool or topic..." />
          <CommandList>
            <CommandEmpty>No page matches. Choose "Search the site" to search every page.</CommandEmpty>
            {commandGroups.map(group => (
              <CommandGroup key={group.heading} heading={group.heading}>
                {group.items.map(item => (
                  <CommandItem
                    key={`${group.heading}-${item.href}`}
                    value={`${group.heading} ${item.label} ${item.description ?? ''} ${(item.keywords ?? []).join(' ')}`}
                    onSelect={() => navigate(item.href)}
                  >
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-medium">{item.label}</span>
                      {item.description && (
                        <span className="truncate text-xs text-muted-foreground">{item.description}</span>
                      )}
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </CommandDialog>
    </header>
  );
}
