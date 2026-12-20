# [`@rooted-adapters/cloudflare-pages`](https://www.npmjs.com/package/@rooted-adapters/cloudflare-pages)

Deployment adapter for Cloudflare Pages static hosting. Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

This is for static hosting only. Server-side logic with Cloudflare Workers or Functions needs a setup this adapter doesn't cover.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add -D @rooted-adapters/cloudflare-pages@beta
```

It's a Vite plugin for an app built with [`@rooted/application`](https://www.npmjs.com/package/@rooted/application). It runs at the end of every production build and does nothing in your bundle.

## Usage

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'
import { cloudflarePagesAdapter } from '@rooted-adapters/cloudflare-pages'

export default rootedManifest({
  webManifest: {
    id: 'my-app',
    name: 'My App',
  },
  plugins: [
    generateRouteManifest({
      glob: './src/**/_routes.mts',
      routeManifestPath: './src/_routes.g.mts',
    }),
    routeSeoPlugin(),
    cloudflarePagesAdapter(),
  ],
})
```

`routeSeoPlugin()` isn't part of the adapter. It feeds your routes to the sitemap and the per-page meta tags, see [`@rooted/seo`](https://www.npmjs.com/package/@rooted/seo).

## What it writes

- A pre-rendered `index.html` for every static route, and for the home page `/`.
- `404.html`, the plain app shell, which the host serves for any path that isn't a file. The browser-side router renders the page from there.
- `_redirects`, with one `200` rule per dynamic route pointing at the app shell, so `/products/42/` is served with a `200` and the browser-side router renders it.
- `routes.json`, which nothing deployed reads, but `vite preview` answers from it.

## How the host answers

| Request | Answer |
|---------|--------|
| A static route, like `/about/` | `200` |
| A dynamic route, like `/products/42/` | `200`, with the app shell |
| A path that isn't a route | `404`, with the app shell |

`vite dev` and `vite preview` answer the same way, so a broken link fails in dev instead of after you deploy. Every route has one canonical URL, with the trailing slash: dev redirects `/about` to `/about/`.

There's no catch-all rule. Cloudflare serves the nearest `404.html` with a real `404` for a request that matches no file, and it doesn't support `404` as a `_redirects` status. A `/*  /404.html  200` line would be the only way to catch unknown paths, and it would answer them wrong. Pages only does this when a top-level `404.html` exists, which the adapter always writes.

The rules are written without a trailing slash, so both `/products/42` and `/products/42/` serve the page. `vite dev` still redirects the first to the second, Cloudflare doesn't.

## Options

| Option | What it does |
|--------|--------------|
| `routes` | A manual route list, for apps that don't use `generateRouteManifest`. See below. |

## Listing routes by hand

Without `generateRouteManifest`, pass the routes to the adapter yourself:

```ts
cloudflarePagesAdapter({
  routes: [
    '/about/',
    '/blog/',
    '/products/:id/',
  ],
})
```

Paths without a `:param` are static and get a pre-rendered `index.html`. Paths with one are dynamic. When both the manifest and `routes` are there, the lists are merged. Manually listed routes get plain HTML with no per-route meta tags. With no routes from either, the build stops and tells you what to do.

## Deploying

Cloudflare Pages deploys from git: set the build command to your `build` script and the output directory to `dist`. From another pipeline, use Wrangler:

```sh
wrangler pages deploy dist
```

## Documentation

- [Adapters guide](https://rooted-org.github.io/rooted/guide/adapters) on the docs site
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/adapters/cloudflare-pages)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
