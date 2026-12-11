# oriz-root

The home site of <https://oriz.in> and the top umbrella for every Oriz repo.

- The repo root is the home site: the directory of the 10 tool apps and 16 guide hubs, shared AI and
  account settings, open datasets, help and legal pages.
- Three umbrella repos sit inside it as Git submodules: `apps/`, `guides/` and `kit/`.
- GitHub retired the name `oriz`, so the repo is `chirag127/oriz-root`. The Worker is still `oriz-in`.

## Layout

| Path | Repo | What it holds |
| --- | --- | --- |
| `/` (repo root) | `chirag127/oriz-root` | The home site (Next.js 16 static export, one assets-only Worker `oriz-in`). |
| `apps/` | [`chirag127/oriz-apps`](https://github.com/chirag127/oriz-apps) | The 10 tool apps, one submodule each at `apps/apps/oriz-<name>/`. |
| `guides/` | [`chirag127/oriz-guides`](https://github.com/chirag127/oriz-guides) | The 16 blog hubs at `guides/hubs/oriz-blog-<slug>/`, plus the `/blog/` index, `/blog/rss.xml`, the redirect list builder, cross-hub checks, the migration report, taxonomy and blog rules, and the new-hub template. |
| `kit/` | [`chirag127/oriz-kit`](https://github.com/chirag127/oriz-kit) | The shared `@chirag127/*` npm packages. Packed tarballs are in `kit/.tarballs/`. |

## Map of oriz.in paths to repos

| oriz.in path | Repo | Served by |
| --- | --- | --- |
| `/`, `/tools/`, `/data/`, `/settings/`, `/help/`, `/about/`, `/privacy/`, `/terms/`, `/legal/`, `/support/`, `/contact/` | `oriz-root` | Worker `oriz-in` (Custom Domain on the root) |
| `/blog/`, `/blog/rss.xml` | `oriz-guides` (`site/`) | Worker `oriz-in`: its build copies the guides site into `out/blog/` |
| `/blog/<slug>/` for invest, tax, banking, careers, business, tech, ai, gov, learn, health, family, home, food, travel, style, leisure | `oriz-blog-<slug>` | One Worker per hub, on a path route |
| `/pdf/` (with `/invoice/` and `/resume/`) | `oriz-documents` | The app's own Worker |
| `/images/`, `/text/`, `/dev-tools/`, `/money/`, `/markets/`, `/cards/`, `/learning/`, `/design/`, `/play/` | `oriz-<name>` (for example `/dev-tools/` is `oriz-dev-tools`) | The app's own Worker |

`lib/site.ts` is the single list of these apps and hubs.

## Clone

```sh
git clone --recurse-submodules https://github.com/chirag127/oriz-root.git
```

To fetch only part of it:

```sh
git clone https://github.com/chirag127/oriz-root.git
cd oriz-root
git submodule update --init guides      # needed to build the home site locally
git submodule update --init --recursive apps   # all tool apps
```

## Run the home site locally

```sh
pnpm install
pnpm install --frozen-lockfile --dir guides   # the /blog/ site; or set ORIZ_GUIDES_DIR
cp .env.example .env.local                    # optional; empty values switch features off
pnpm dev                                      # http://localhost:3000
pnpm build                                    # out/ + out/blog/ + search index + file-count check
pnpm check:budget                             # 220 KB gzip JS per page
pnpm test
```

The home site build never reads `apps/` or `kit/`. TypeScript, Biome, Vitest and Tailwind exclude all
three submodules. Kit packages come from the `vendor/*.tgz` copies.

## How deploys work

- Each repo deploys itself from its own CI. An umbrella only records which commit of each repo is current.
- Home site: `ci.yml` runs on every push to `main`. It checks out this repo without submodules and
  checks out `chirag127/oriz-guides` into `.oriz-guides` without hub submodules. Then it runs typecheck,
  lint, test, build and the JS budget. `deploy.yml` uploads that build with `wrangler deploy`. It needs
  the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repo secrets.
- Apps and hubs: each one has its own `deploy.yml` and Worker.
- After a change in `guides` (for example a new `data/blog-feed.json`), push it, then push any commit
  here so the home site rebuilds `/blog/`.
- Nothing here may use up a free-tier limit: no new Worker, route or cron job.

## Update a submodule pointer

Commit and push inside the child repo first. Then here:

```sh
git add apps guides kit
git commit -m "chore: bump umbrella pointers"
```

## License

MIT
