# Deploy: Cloudflare Workers

The site and Storybook run on Cloudflare Workers (Ryan, 28 Dec 2026). The API stays on DigitalOcean. Domains, DNS and the
other apps are in the wiki: `02-Engineering/Deployments.md`.

| Worker | Address | Branch | Config |
| --- | --- | --- | --- |
| `slashie-web` | `www.slashie.app` | `main` | `wrangler.jsonc` |
| `slashie-web-staging` | `beta.slashie.app`, behind Cloudflare Access | `staging` | `wrangler.jsonc`, `env.staging` |
| `slashie-ui` | `ui.slashie.app` | `staging` | `storybook/wrangler.jsonc` |

[OpenNext](https://opennext.js.org/cloudflare) turns the Next.js build into a Worker (`open-next.config.ts`). Storybook is
files only.

## Set up in Cloudflare

Workers & Pages, then each Worker, then Settings, then Build. Connect the repository `SlashieApp/web` with the root
directory `/`, and set:

| Worker | Build command | Deploy command | Other branches |
| --- | --- | --- | --- |
| `slashie-web` | `npx opennextjs-cloudflare build` | `npx opennextjs-cloudflare deploy` | on, with `npx wrangler preview` |
| `slashie-web-staging` | `npx opennextjs-cloudflare build` | `npx opennextjs-cloudflare deploy --env staging` | off |
| `slashie-ui` | `bun run build-storybook` | `npx wrangler deploy -c storybook/wrangler.jsonc` | off |

- **The site needs the Workers Paid plan.** The Worker is about 4.8 MB compressed, and the free plan stops at 3 MB.
- **Domains** are added in the dashboard, under the Worker's Domains & Routes. No Worker has a `*.workers.dev` address:
  it would be a second public copy of the site, and a way around Access for staging.
- **`slashie.app` goes to `www.slashie.app`** with a Cloudflare Redirect Rule: status 308, path and query kept (FE-616).
- **Cloudflare Access** covers `beta.slashie.app` as a self-hosted application.
- **Deploy with `opennextjs-cloudflare deploy`,** not with `wrangler deploy`, which leaves out what was made at build time.
  It also creates the R2 bucket of the cache when there is none yet. The build's API token needs "Workers R2 Storage:
  Edit" for that, which the token Cloudflare makes for you has.

## The cache

The marketing pages (`src/i18n/prerenderedPaths.ts`) are made once per language at build time and served from a cache, so a
visit costs the Worker almost nothing. Before that, each visit made the page again, and Cloudflare stopped some of them
for using too much CPU time (error 1102, web#888).

| Part | `slashie-web` | `slashie-web-staging` | Preview links |
| --- | --- | --- | --- |
| R2 bucket with the pages (`NEXT_INC_CACHE_R2_BUCKET`) | `slashie-web-opennext-cache` | `slashie-web-staging-opennext-cache` | staging's |
| Durable Object that has an old page made again (`NEXT_CACHE_DO_QUEUE`) | yes | yes | no |

- **Prices are kept for an hour** (`getPricingForPage.ts`), so a new price can take that long to show on `/home` and
  `/pricing`. If the API gave none, the page tries again after a minute.
- **Each build has its own pages.** After a deploy nobody gets a page of the one before. Old builds stay in the bucket and
  can be deleted: nothing reads them.
- **A page in the cache is the same for everyone.** It reads nothing from the request, not even through a layout or
  `not-found.tsx`, which Next draws along with every page. What depends on the visitor is added in the browser
  (`useHasAuthSession`). Check a new one in the output of the build: `●` is made at build time, `ƒ` is made on each visit.
- **Browsers ask each time** (`Cache-Control` in `next.config.ts`) and get a short "not changed" answer.
- **You cannot roll back in the dashboard to a version from before the Durable Object** (29 Dec 2026). Revert the commit
  instead.

## Preview links

A push to a branch other than `main` gets a link of its own, from `npx wrangler preview` (Worker Previews, in beta at
Cloudflare; Ryan, 29 Dec 2026). `npx wrangler versions upload` gives no link, because the Worker has a Durable Object.

- **They are public, and they use the live API.** Put Cloudflare Access in front of them.
- **They need staging's bucket to exist.** A preview does not create it, a deploy of staging does.
- **Signing in may not work there.** Google, Apple and Turnstile only accept addresses they know, and each preview has a
  new one. For work behind sign-in use staging, or `bun run preview`.
- **The first visit to a page makes it,** because a preview starts with an empty cache, and it stays as it is until the
  next push.

## Build variables

All of them are **build** variables (Settings, Build, Variables and secrets). The build writes a `NEXT_PUBLIC_` value into
the pages, so a change needs a new build. The Workers need no runtime variable and hold no secret: AI keys, GitHub tokens
and R2 keys are in the API only.

| Variable | `slashie-web` | `slashie-web-staging` | `slashie-ui` |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_GRAPHQL_URL` | `https://api.slashie.app` | the API staging uses | `https://api.slashie.app` |
| `SCHEMA_ACCESS_TOKEN` (secret) | yes | yes | yes |
| `NEXT_PUBLIC_APP_URL` | `https://www.slashie.app` | `https://beta.slashie.app` | no |
| `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` | yes | yes | yes |
| `NEXT_PUBLIC_MAPBOX_STYLE_LIGHT`, `NEXT_PUBLIC_MAPBOX_STYLE_DARK` | yes | yes | yes |
| `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` | yes | yes | no |
| `NEXT_PUBLIC_POSTHOG_HOST` | `https://e.slashie.app` | `https://e.slashie.app` | no |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | yes | yes | no |
| `NEXT_PUBLIC_APPLE_CLIENT_ID` | yes | yes | no |
| `NEXT_PUBLIC_APPLE_REDIRECT_URI` | leave out | leave out | no |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | yes | yes | no |

`SCHEMA_ACCESS_TOKEN` only fetches the API's schema while building (`scripts/ensure-codegen.mjs`). It never reaches the
site. The build asks the live schema, so a pull request that uses a new API field builds only once that API is live.

## Try it on your machine

```bash
bun run preview
```

It builds the Worker and serves it with Cloudflare's own runtime. Open it as `localhost`, not `127.0.0.1`: `/zh-hk` pages
show English on `127.0.0.1`.

## What works differently here

- **Pictures are served as they are** (`images.unoptimized`). The API makes every photo a small JPEG before we show it.
- **Cloudflare adds no headers by itself.** `next.config.ts` sets the HTTPS-only header on every page, and
  `public/_headers` lets browsers keep the files whose name changes with their content.
- **`src/proxy.ts` runs in the Worker.** OpenNext calls its support for this experimental. After an upgrade of Next.js or
  OpenNext, check with `bun run preview` that `/` goes to `/home` signed out and `/search` signed in, and that a `/zh-hk`
  page is in Chinese.
