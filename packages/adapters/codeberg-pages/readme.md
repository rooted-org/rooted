# [`@rooted-adapters/codeberg-pages`](https://www.npmjs.com/package/@rooted-adapters/codeberg-pages)

Deployment adapter for [Codeberg Pages](https://codeberg.page/). Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

Codeberg Pages follows the [git-pages.org](https://git-pages.org/) standard, so this writes the same files as [`@rooted-adapters/git-pages`](https://www.npmjs.com/package/@rooted-adapters/git-pages).

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add -D @rooted-adapters/codeberg-pages@beta
```

It's a Vite plugin for an app built with [`@rooted/application`](https://www.npmjs.com/package/@rooted/application). It runs at the end of every production build and does nothing in your bundle.

## Usage

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'
import { codebergPagesAdapter } from '@rooted-adapters/codeberg-pages'

export default rootedManifest({
  webManifest: {
    id: 'my-app',
    name: 'My App',
    url: 'https://username.codeberg.page/my-app/',
  },
  plugins: [
    generateRouteManifest({
      glob: './src/**/_routes.mts',
      routeManifestPath: './src/_routes.g.mts',
    }),
    routeSeoPlugin(),
    codebergPagesAdapter(),
  ],
})
```

`routeSeoPlugin()` isn't part of the adapter. It feeds your routes to the sitemap and the per-page meta tags, see [`@rooted/seo`](https://www.npmjs.com/package/@rooted/seo).

## What it writes

- A pre-rendered `index.html` for every static route, and for the home page `/`.
- `404.html`, the plain app shell, which the host serves for any path that isn't a file. The browser-side router renders the page from there.
- `routes.json`, which nothing deployed reads, but `vite preview` answers from it.

## How the host answers

| Request | Answer |
|---------|--------|
| A static route, like `/about/` | `200` |
| A dynamic route, like `/products/42/` | `404`, with the app shell |
| A path that isn't a route | `404`, with the app shell |

`vite dev` and `vite preview` answer the same way, so a broken link fails in dev instead of after you deploy. Every route has one canonical URL, with the trailing slash: dev redirects `/about` to `/about/`.

This host only serves files. There's no rule for `/products/42/`, so it falls through to the fallback file with a `404`. The page still renders, because the browser-side router takes over, but crawlers and link checkers see a 404. If that matters for your dynamic pages, pick a host that can match them, like Netlify, Cloudflare Pages, Firebase, Vercel, or one of the Node server adapters.

## Options

| Option | What it does |
|--------|--------------|
| `routes` | A manual route list, for apps that don't use `generateRouteManifest`. See below. |

## Listing routes by hand

Without `generateRouteManifest`, pass the routes to the adapter yourself:

```ts
codebergPagesAdapter({
  routes: [
    '/about/',
    '/blog/',
    '/products/:id/',
  ],
})
```

Paths without a `:param` are static and get a pre-rendered `index.html`. Paths with one are dynamic. When both the manifest and `routes` are there, the lists are merged. Manually listed routes get plain HTML with no per-route meta tags. With no routes from either, the build stops and tells you what to do.

## Deploying

Push the contents of `dist` to the branch Codeberg Pages serves, `pages` by default, or a `pages` repository of your own. A project site is served from a subfolder, so set `webManifest.url` to the full address and the base path comes out right.

## Documentation

- [Adapters guide](https://rooted-org.github.io/rooted/guide/adapters) on the docs site
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/adapters/codeberg-pages)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
