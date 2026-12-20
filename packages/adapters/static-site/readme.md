# [`@rooted-adapters/static-site`](https://www.npmjs.com/package/@rooted-adapters/static-site)

Base adapter for S3-compatible and object-storage static hosting. Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

Use it for a host that serves a bucket of files and has no adapter of its own. For AWS S3, Google Cloud Storage, Azure Blob, Cloudflare R2 and Scaleway there are specific adapters with the right defaults and deploy notes, so prefer those.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add -D @rooted-adapters/static-site@beta
```

It's a Vite plugin for an app built with [`@rooted/application`](https://www.npmjs.com/package/@rooted/application). It runs at the end of every production build and does nothing in your bundle.

## Usage

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'
import { staticSiteAdapter } from '@rooted-adapters/static-site'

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
    staticSiteAdapter({
      fallbackFileName: '404.html',
    }),
  ],
})
```

`routeSeoPlugin()` isn't part of the adapter. It feeds your routes to the sitemap and the per-page meta tags, see [`@rooted/seo`](https://www.npmjs.com/package/@rooted/seo).

## What it writes

- A pre-rendered `index.html` for every static route, and for the home page `/`.
- `404.html` (or the name you pass as `fallbackFileName`, the plain app shell, which the host serves for any path that isn't a file. The browser-side router renders the page from there.
- `routes.json`, which nothing deployed reads, but `vite preview` answers from it.

## How the host answers

| Request | Answer |
|---------|--------|
| A static route, like `/about/` | `200` |
| A dynamic route, like `/products/42/` | `404`, with the app shell |
| A path that isn't a route | `404`, with the app shell |

`vite dev` and `vite preview` answer the same way, so a broken link fails in dev instead of after you deploy. Every route has one canonical URL, with the trailing slash: dev redirects `/about` to `/about/`.

This host only serves files. There's no rule for `/products/42/`, so it falls through to the fallback file with a `404`. The page still renders, because the browser-side router takes over, but crawlers and link checkers see a 404. If that matters for your dynamic pages, pick a host that can match them, like Netlify, Cloudflare Pages, Firebase, Vercel, or one of the Node server adapters.

This assumes the bucket is set up as a website, with `index.html` as its index document and the fallback file as its error document.

## Options

| Option | What it does |
|--------|--------------|
| `fallbackFileName` | The name of the fallback HTML file. Defaults to `'404.html'`. Some hosts want another name, Scaleway wants `error.html`. |
| `routes` | A manual route list, for apps that don't use `generateRouteManifest`. See below. |

## Listing routes by hand

Without `generateRouteManifest`, pass the routes to the adapter yourself:

```ts
staticSiteAdapter({
  routes: [
    '/about/',
    '/blog/',
    '/products/:id/',
  ],
})
```

Paths without a `:param` are static and get a pre-rendered `index.html`. Paths with one are dynamic. When both the manifest and `routes` are there, the lists are merged. Manually listed routes get plain HTML with no per-route meta tags. With no routes from either, the build stops and tells you what to do.

## Deploying

Upload `dist` with your host's own CLI or an S3 tool like `rclone`. Then set the bucket's index document to `index.html` and its error document to the fallback file, `404.html` unless you changed it.

## Documentation

- [Adapters guide](https://rooted-org.github.io/rooted/guide/adapters) on the docs site
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/adapters/static-site)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
