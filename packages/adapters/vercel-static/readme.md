# [`@rooted-adapters/vercel-static`](https://www.npmjs.com/package/@rooted-adapters/vercel-static)

Deployment adapter for Vercel static hosting. Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add -D @rooted-adapters/vercel-static@beta
```

It's a Vite plugin for an app built with [`@rooted/application`](https://www.npmjs.com/package/@rooted/application). It runs at the end of every production build and does nothing in your bundle.

## Usage

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'
import { vercelStaticAdapter } from '@rooted-adapters/vercel-static'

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
    vercelStaticAdapter(),
  ],
})
```

`routeSeoPlugin()` isn't part of the adapter. It feeds your routes to the sitemap and the per-page meta tags, see [`@rooted/seo`](https://www.npmjs.com/package/@rooted/seo).

## What it writes

- A pre-rendered `index.html` for every static route, and for the home page `/`.
- `404.html`, the plain app shell, which the host serves for any path that isn't a file. The browser-side router renders the page from there.
- `vercel.json` in the Vite project root, with one rewrite per dynamic route pointing at `404.html`, the plain app shell. Vercel finds pre-rendered pages by itself, so static routes need no rewrite.
- `routes.json`, which nothing deployed reads, but `vite preview` answers from it.

## How the host answers

| Request | Answer |
|---------|--------|
| A static route, like `/about/` | `200` |
| A dynamic route, like `/products/42/` | `200`, with the app shell |
| A path that isn't a route | `404`, with the app shell |

`vite dev` and `vite preview` answer the same way, so a broken link fails in dev instead of after you deploy. Every route has one canonical URL, with the trailing slash: dev redirects `/about` to `/about/`.

`vercel.json` is updated, not replaced. The adapter owns `rewrites` and leaves every other key alone, so your `headers`, `redirects`, `crons` and `functions` survive a build. Rewrites you add by hand don't: the list is written from your routes every time.

There's no catch-all rewrite. Vercel serves a `404.html` in the output as the 404 page when nothing else matches, so leaving the catch-all out is what gets an unknown path a real `404`. A wildcard route is written as `:rest+`.

## Options

| Option | What it does |
|--------|--------------|
| `routes` | A manual route list, for apps that don't use `generateRouteManifest`. See below. |

## Listing routes by hand

Without `generateRouteManifest`, pass the routes to the adapter yourself:

```ts
vercelStaticAdapter({
  routes: [
    '/about/',
    '/blog/',
    '/products/:id/',
  ],
})
```

Paths without a `:param` are static and get a pre-rendered `index.html`. Paths with one are dynamic. When both the manifest and `routes` are there, the lists are merged. Manually listed routes get plain HTML with no per-route meta tags. With no routes from either, the build stops and tells you what to do.

## Deploying

Vercel deploys from git. From another pipeline, build, copy the `vercel.json` the adapter wrote into `dist`, and upload that folder:

```sh
vercel deploy dist --prod
```

Leave out `--prebuilt`: that wants Vercel's own build output in `.vercel/output`, which this adapter doesn't write. Set `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` so the CLI knows where to deploy.

## Documentation

- [Adapters guide](https://rooted-org.github.io/rooted/guide/adapters) on the docs site
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/adapters/vercel-static)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
