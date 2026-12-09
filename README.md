# Oriz

Free tools, guides, data and card comparisons for India, at <https://oriz.in>.

- Astro 7 static site with React islands, PWA, Pagefind search.
- Served by one Cloudflare Worker with static assets (`wrangler.jsonc`).
- Designed with [Clear Paper](https://github.com/chirag127/clear-paper): large text, high contrast, WCAG 2.2 AAA.

## Run locally

```sh
npm ci
cp .env.example .env   # optional; empty values switch features off
npm run dev            # http://localhost:4321
npm run build          # dist/ + search index + size check
npm test               # unit tests
npm run test:a11y      # axe and reflow checks against the built site
```

## Deploy

Pushes to `main` run `ci`; when it passes, `deploy` runs `wrangler deploy` with the
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets.

## Licence

MIT.
