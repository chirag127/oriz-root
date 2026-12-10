# oriz-in agent instructions

Oriz (oriz.in): one Astro 7 static site, served by one Cloudflare Worker with static
assets only. No Worker code, no Cloudflare Pages, no site-owned AI keys.

## Commands

| Job | Command | Healthy output (tail) |
| --- | --- | --- |
| Install | `npm ci` | `added N packages` |
| Typecheck | `npm run typecheck` | `Result (N files): 0 errors` |
| Lint (CSS) | `npm run lint` | no output, exit 0 |
| Unit tests | `npm test` | `Test Files  13 passed (13)` |
| Build | `npm run build` | `dist check OK: N/18000 files, ... 0 oversized, 0 .map leaks` |
| A11y smoke | `npm run test:a11y` (after build) | `33 passed` |
| Add a shadcn component | `npx shadcn@4.24.1 add <name> -y` | `Created N files` |
| Preview Worker | `npm run preview:worker` | `Ready on http://localhost:8787` |
| Deploy | CI only (`deploy.yml` after `ci` passes on main) | `Deployed oriz-in` |

`npm run build` = `astro build` + `pagefind --site dist` + `node scripts/check-dist.ts`
(fails above 18,000 files, any file over 25 MiB, or any `.map` in dist).

## Folder contract (parallel agents own one folder each)

- `src/pages/{index,plans,about,contact,404}.astro`, `src/pages/legal/*.astro`: shared shell pages.
- `src/pages/tools/<group>/<tool>/index.astro` + `src/tools/<group>/`: tool pages and islands/logic.
- `src/pages/data/<dataset>/` + `src/data/<dataset>/`: datasets with official source and date.
- `src/pages/cards/` + `src/cards/<bank>/`: card JSON per `card.schema.json`.
- `src/pages/ai/` + `src/features/ai/`: AI chat (gpt4free, Puter.js, then BYOK in memory).
- `src/features/auth/`: Firebase Auth + Firestore sync (optional, sync only).
- `src/pages/blog/`: guides shell; posts come later as a content collection.
- `src/pages/help/`: help articles.
- Shared, edit only with care: `src/layouts/`, `src/components/`, `src/lib/`, `src/styles/`,
  `astro.config.mjs`, `package.json`.

## Rules

- UI (owner decision 2026-12-10, replaces Clear Paper): shadcn/ui with its default theme (Radix base,
  `radix-vega` style, neutral colour; `components.json`), Tailwind CSS v4 (`@tailwindcss/vite`), Lucide
  icons. Light and dark exactly as shadcn ships them: `.dark` class on `<html>`, set before paint by the
  inline script in `BaseLayout.astro` from `localStorage.theme` (`light`/`dark`) or the system setting;
  `src/components/ModeToggle.tsx` offers light, dark and system. ECharts for charts, TanStack Table with
  the shadcn data-table pattern for big sortable grids. No own design tokens and no custom low-vision
  layer; use `src/components/ui/*` and Tailwind utilities, keep custom CSS minimal
  (`src/styles/globals.css` is the only global stylesheet). Dense layouts are fine.
- Shell: `src/layouts/BaseLayout.astro` (header, breadcrumbs, optional `sidebar` slot, footer, consent
  card, Sonner toaster). All nav links live in `src/lib/nav.ts`. Lists of cards are `<ul class="card-grid">`
  (a11y test hook).
- One H1 per page, skip link (`a.skip-link` to `#main`), landmarks, a label on every field, visible focus.
  Target WCAG 2.2 AA (axe in `tests/a11y`, light and dark). Interactive tools are React islands; everything
  else is static.
- Facts (tax rates, limits) cite an official source in code or data; unknown is `null`.
- Every third-party script loads only from a `PUBLIC_*` env value; absent value means not loaded.
  GA4, Clarity, PostHog only after consent. Ads off unless `PUBLIC_ADS_ENABLED=true`.
- Internal links end with `/` (`trailingSlash: 'always'`).
- Secrets go in GitHub secrets or local untracked `.env`; never commit them.
