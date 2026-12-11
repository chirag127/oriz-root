# Oriz

The root site of <https://oriz.in>: the directory of the 10 Oriz tool apps and 16 guide hubs,
shared AI and account settings, open datasets, help and legal pages.

- Next.js 16 static export with shadcn/ui (Base UI) and the `@chirag127/*` kit.
- Served by one Cloudflare Worker with static assets only (`wrangler.jsonc`).
- Tool apps and guide hubs live in their own repos and Workers under `oriz.in/<path>/`.
- `/blog/` and `/blog/rss.xml` are built in [oriz-guides](https://github.com/chirag127/oriz-guides) and copied
  into `out/blog/` by `scripts/blog.ts`, so this Worker serves them with no extra Worker or route.

## Run locally

```sh
pnpm install
pnpm install --frozen-lockfile --dir ../oriz-guides   # the blog site; or set ORIZ_GUIDES_DIR
cp .env.example .env.local   # optional; empty values switch features off
pnpm dev                     # http://localhost:3000
pnpm build                   # out/ + out/blog/ + search index + file-count check
pnpm check:budget            # 220 KB gzip JS per page
pnpm test
```

## Deploy

CI deploys on every push to `main` after checks pass (`.github/workflows/deploy.yml`).
It needs the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repo secrets.

## License

MIT
