# oriz-in agent instructions

Oriz (oriz.in): one Astro 7 static site, served by one Cloudflare Worker with static
assets only. No Worker code, no Cloudflare Pages, no site-owned AI keys.

## Commands

| Job | Command | Healthy output (tail) |
| --- | --- | --- |
| Install | `npm ci` | `added N packages` |
| Typecheck | `npm run typecheck` | `Result (N files): 0 errors` |
| Lint (CSS) | `npm run lint` | no output, exit 0 |
| Unit tests | `npm test` | `Test Files  3 passed (3)` |
| Build | `npm run build` | `dist check OK: N/18000 files, ... 0 oversized, 0 .map leaks` |
| A11y smoke | `npm run test:a11y` (after build) | `14 passed` |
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

- Clear Paper only: `vendor/clear-paper/clear-paper.css` (sync with
  `npm run sync:clear-paper`, never edit). Use its variables; no colour literals or px fonts in CSS
  (Stylelint enforces). Light theme, 7:1, 48px targets, no modals, animation or sticky headers.
- One H1 per page, skip link, landmarks. Interactive tools are React islands; everything else is static.
- Facts (tax rates, limits) cite an official source in code or data; unknown is `null`.
- Every third-party script loads only from a `PUBLIC_*` env value; absent value means not loaded.
  GA4, Clarity, PostHog only after consent. Ads off unless `PUBLIC_ADS_ENABLED=true`.
- Internal links end with `/` (`trailingSlash: 'always'`).
- Secrets go in GitHub secrets or local untracked `.env`; never commit them.
