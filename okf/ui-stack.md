---
type: Decision
title: UI stack, shadcn/ui on Tailwind CSS v4
description: Oriz uses shadcn/ui with its default neutral theme, Tailwind CSS v4 and shadcn light and dark mode; Clear Paper is retired.
tags: [ui, shadcn, tailwind, dark-mode, accessibility]
status: stable
generated: { by: claude, at: 2026-12-10 }
sources:
  - id: shadcn-astro
    resource: https://ui.shadcn.com/docs/installation/astro
    title: shadcn/ui, Astro installation
  - id: shadcn-dark-astro
    resource: https://ui.shadcn.com/docs/dark-mode/astro
    title: shadcn/ui, dark mode in Astro
  - id: tailwind-astro
    resource: https://tailwindcss.com/docs/installation/framework-guides/astro
    title: Tailwind CSS v4 with Astro
  - id: shadcn-create
    resource: https://ui.shadcn.com/docs/changelog/2025-12-shadcn-create
    title: shadcn create (Vega is the classic look)
---

# UI stack

Owner decision of 2026-12-10 (workspace rule `instructions/ui-design.md`): no own theme. Clear Paper
(`vendor/clear-paper/`, `scripts/sync-clear-paper.ts`, Atkinson Hyperlegible fonts) was removed.

## Setup (checked 2026-12-10)

- Tailwind CSS 4.3.5 through `@tailwindcss/vite` in `astro.config.mjs`[^tailwind-astro].
- shadcn CLI 4.24.1: `npx shadcn@4.24.1 init -b radix -p vega -y --no-monorepo --no-rtl`[^shadcn-astro].
  Style `radix-vega` is the classic shadcn look[^shadcn-create]; base colour neutral; Lucide icons;
  Inter Variable font. Class merging uses the `cn` package (`src/lib/utils.ts` re-exports it).
- Components in `src/components/ui/`, added with `npx shadcn@4.24.1 add <name> -y`. Do not hand-edit
  them beyond fixes; `sonner.tsx` was changed to read the `.dark` class instead of `next-themes`.
- `src/styles/globals.css` holds the default neutral `:root` and `.dark` variables, plus the
  `@tailwindcss/typography` plugin (`prose`) and one `.card-grid` rule.

## Dark mode

Class strategy per the shadcn Astro guide[^shadcn-dark-astro]: an inline script in the `<head>` of
`BaseLayout.astro` adds `.dark` to `<html>` before paint when `localStorage.theme` is `dark`, or when it is
absent and the system prefers dark. `ModeToggle.tsx` stores `light` or `dark`, or removes the key for
system.

## Accessibility

Kit defaults only, no custom low-vision layer. Tests target WCAG 2.2 AA with axe, in light mode on 18
pages and in dark mode on 11 pages (one per area), plus H1, skip link, card grid and 320px reflow checks.

[^shadcn-astro]: <https://ui.shadcn.com/docs/installation/astro>
[^shadcn-dark-astro]: <https://ui.shadcn.com/docs/dark-mode/astro>
[^tailwind-astro]: <https://tailwindcss.com/docs/installation/framework-guides/astro>
[^shadcn-create]: <https://ui.shadcn.com/docs/changelog/2025-12-shadcn-create>
