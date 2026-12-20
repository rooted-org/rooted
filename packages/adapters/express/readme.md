# [`@rooted-adapters/express`](https://www.npmjs.com/package/@rooted-adapters/express)

Deployment adapter for server-side hosting with Express. Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

It writes a ready-to-run Node server, so it works on any host that runs Node: Railway, Render, fly.io, Heroku, a VPS, or Google Cloud Run in a container. No host-specific adapter is needed for those.

Requires `express >= 5.0.0`.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add -D @rooted-adapters/express@beta
pnpm add express
```

Express doesn't ship its own types. Add `@types/express` as a dev dependency to get a typed `app` in your middleware: without it `app` is `any`, and nothing warns you.

## Usage

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'
import { expressAdapter } from '@rooted-adapters/express'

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
    expressAdapter(),
  ],
})
```

Build, then start the server:

```sh
node dist/server.mjs
```

The `PORT` environment variable sets the port, 3000 by default. The server listens on `0.0.0.0`, so it works in containers.

## What it writes

- A pre-rendered `index.html` for every static route, and for the home page `/`.
- `404.html`, the plain app shell.
- `routes.json`, the route list the server reads at startup.
- `server.mjs`, the Express server. It serves the pre-rendered files, registers the dynamic routes, and serves the shell for everything else.
- `middleware/`, your own middleware files compiled to `.mjs`, if you set `middlewarePath`.

## How the server answers

| Request | Answer |
|---------|--------|
| A static route, like `/about/` | `200` |
| A dynamic route, like `/products/42/` | `200`, with the app shell |
| A path that isn't a route | `404`, with the app shell for a navigation, empty for anything else |

`vite dev` and `vite preview` answer the same way, so a broken link fails in dev instead of after you deploy. Every route has one canonical URL, with the trailing slash: dev redirects `/about` to `/about/`.

This server is the one host that answers every case exactly: it runs the same route matching as the router. A request that doesn't accept HTML, like a missing image or a `fetch`, gets an empty `404` rather than a page of HTML it can't use. `/products/42` redirects with a `301` to `/products/42/`, but only for paths that really are routes, so files are never touched.

## Adding middleware

To register Express plugins or middleware (proxies, auth, rate-limiting), point `middlewarePath` at a folder of files. Use the `createMiddleware` helper so editors pick up the Express instance type. It comes from the `/middleware` subpath, which has no dependencies, so your middleware files don't load the Vite plugin at runtime:

```ts
expressAdapter({
  middlewarePath: './src/server-middleware',
})
```

```ts
// src/server-middleware/01-api-proxy.mts
import { createMiddleware } from '@rooted-adapters/express/middleware'
import { createProxyMiddleware } from 'http-proxy-middleware'

export default createMiddleware((app) => {
  app.use('/api', createProxyMiddleware({ target: process.env.API_URL }))
})
```

The function may be sync or async. The server awaits it either way.

- Files can be `.mts`, `.ts`, `.mjs` or `.js`. They're compiled with rolldown at build time, relative imports bundled in, packages from `node_modules` left external.
- They load in file-name order, so use numeric prefixes (`01-`, `02-`) to control it. Every file in the folder runs as middleware, so keep shared helpers in a sibling folder.
- Middleware runs before the rooted handlers, so a route you register wins over the 404 handling. There's no hook for running after them.

The same files run during `vite dev` and `vite preview`, inside Vite's own process and on Vite's own port. No second process and no `server.proxy` entry. Dev loads them from source and rebuilds the Express instance when you edit one. Preview runs the built `dist/middleware/*.mjs`, so build first. Anything your middleware has no route for falls through to Vite.

The middleware is mounted under the app's base path, so with a base of `/gym/` a route you register as `/api/ping` answers at `/gym/api/ping`, in the built server and in dev alike. Fetch it with `href.path('/api/ping')`. The middleware is mounted as a sub-app at the base, so `req.url` inside it is `/api/ping` and `req.baseUrl` is `/gym`. An `app.use()` in your middleware runs for every request under the base, rooted's own files included.

## Options

| Option | What it does |
|--------|--------------|
| `middlewarePath` | A folder of middleware files, relative to the Vite project root. See above. |
| `routes` | A manual route list, for apps that don't use `generateRouteManifest`. See below. |

## Listing routes by hand

Without `generateRouteManifest`, pass the routes to the adapter yourself:

```ts
expressAdapter({
  routes: [
    '/about/',
    '/blog/',
    '/products/:id/',
  ],
})
```

Paths without a `:param` are static and get a pre-rendered `index.html`. Paths with one are dynamic. When both the manifest and `routes` are there, the lists are merged. Manually listed routes get plain HTML with no per-route meta tags. With no routes from either, the build stops and tells you what to do.

## Deploying

Build, copy `dist/` and your `package.json` to the host, install the production dependencies there (`pnpm install --prod`, which brings `express`), and run `node dist/server.mjs`. The server imports Express, so `dist/` alone doesn't start.

## Documentation

- [Adapters guide](https://rooted-org.github.io/rooted/guide/adapters) on the docs site
- [Server middleware](https://rooted-org.github.io/rooted/advanced/server-middleware), including where dev and the built server differ
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/adapters/express)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
