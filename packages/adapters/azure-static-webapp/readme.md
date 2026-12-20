# [`@rooted-adapters/azure-static-webapp`](https://www.npmjs.com/package/@rooted-adapters/azure-static-webapp)

Deployment adapter for Azure Static Web Apps. Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

Azure can't match a `:param` route exactly, so you have to pick how it's wrong, with the required `dynamicRoutes` option. There's no default, because which one hurts less depends on your site.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add -D @rooted-adapters/azure-static-webapp@beta
```

It's a Vite plugin for an app built with [`@rooted/application`](https://www.npmjs.com/package/@rooted/application). It runs at the end of every production build and does nothing in your bundle.

## Usage

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'
import { azureStaticWebappAdapter } from '@rooted-adapters/azure-static-webapp'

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
    azureStaticWebappAdapter({
      dynamicRoutes: 'catch-all',
    }),
  ],
})
```

`routeSeoPlugin()` isn't part of the adapter. It feeds your routes to the sitemap and the per-page meta tags, see [`@rooted/seo`](https://www.npmjs.com/package/@rooted/seo).

## What it writes

- A pre-rendered `index.html` for every static route, and for the home page `/`.
- `404.html`, the plain app shell, which the host serves for any path that isn't a file. The browser-side router renders the page from there.
- `staticwebapp.config.json`, with the rules for your dynamic routes.
- `routes.json`, which nothing deployed reads, but `vite preview` answers from it.

## How the host answers

| Request | `'not-found'` | `'catch-all'` |
|---------|---------------|---------------|
| A static route, like `/about/` | `200` | `200` |
| A dynamic route, like `/products/42/` | `404`, with the app shell | `200`, with the app shell |
| A path below it, like `/products/42/extra/` | `404`, with the app shell | `200`, with the app shell |
| Any other unknown path | `404`, with the app shell | `404`, unless it's under a caught prefix |

`vite dev` and `vite preview` answer the same way as the option you pick, so a broken link fails in dev instead of after you deploy.

A wildcard is only allowed at the end of an Azure rule and there's no per-segment match, so no rule means "`/products/` plus exactly one segment".

**`'not-found'`** writes no rule for dynamic routes. The page still renders, because the browser-side router takes over, but crawlers drop it. If your dynamic pages are the content you want found, that's most of your site gone from search. In return there are no soft 404s.

**`'catch-all'`** cuts each route at its first parameter, so `/products/:id/` becomes `/products/*`. Real dynamic pages get a `200`, and so does anything deeper under the same prefix, which is a soft 404 when a crawler finds it. A route that starts with a parameter, like `/:slug/`, becomes `/*` and every unknown path on the site gets a `200`. The build warns when that happens.

Azure checks rules before files, so every real file under a wildcard gets a rule of its own to stay reachable. With `/*` that's every file in the build, and Azure caps `staticwebapp.config.json` at 20 KB. The build fails if it goes over.

If you need both right, use something that runs the route matching itself, like [`@rooted-adapters/fastify`](https://www.npmjs.com/package/@rooted-adapters/fastify).

## Options

| Option | What it does |
|--------|--------------|
| `dynamicRoutes` | Required. `'not-found'` or `'catch-all'`, see above. |
| `routes` | A manual route list, for apps that don't use `generateRouteManifest`. See below. |

## Listing routes by hand

Without `generateRouteManifest`, pass the routes to the adapter yourself:

```ts
azureStaticWebappAdapter({
  dynamicRoutes: 'catch-all',
  routes: [
    '/about/',
    '/blog/',
    '/products/:id/',
  ],
})
```

Paths without a `:param` are static and get a pre-rendered `index.html`. Paths with one are dynamic. When both the manifest and `routes` are there, the lists are merged. Manually listed routes get plain HTML with no per-route meta tags. With no routes from either, the build stops and tells you what to do.

## Deploying

Use the `azure/static-web-apps-deploy` GitHub Action, but build first yourself and only let it upload: point `app_location` at `dist` and set `skip_app_build: true`. The adapter writes `staticwebapp.config.json` into `dist`, so that's where the action has to look. Left to itself, the action runs its own build in `app_location` instead of yours. See [Azure SWA deployment](https://docs.microsoft.com/en-us/azure/static-web-apps/github-actions-workflow).

## Documentation

- [Adapters guide](https://rooted-org.github.io/rooted/guide/adapters) on the docs site
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/adapters/azure-static-webapp)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
