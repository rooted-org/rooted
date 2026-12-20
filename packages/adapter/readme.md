# [`@rooted/adapter`](https://www.npmjs.com/package/@rooted/adapter)

Base adapter primitives for the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework. This package is for **adapter authors**, not app developers.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

If you're deploying an app, install one of the `@rooted-adapters/*` packages instead. See the [adapters guide](https://rooted-org.github.io/rooted/guide/adapters) for which one fits your host.

## What an adapter does

An adapter is a set of Vite plugins that writes the files a host needs to serve a rooted app, at the end of a production build:

- a pre-rendered `index.html` for every static route, and for the home page,
- a fallback file (usually `404.html`) the host serves for any URL that isn't a real file, so the browser-side router can take over,
- any host-specific config (`_redirects`, `firebase.json`, `staticwebapp.config.json`, ...),
- and for Node servers, a `routes.json` and a ready-to-run `server.mjs`.

It also makes `vite dev` and `vite preview` answer with the same status codes and redirects your host will, so a broken link fails in dev instead of after you deploy. You get that by using `staticAdapter` or `routedAdapter`, there's nothing extra to wire up.

## Install

```sh
pnpm add -D @rooted/adapter@beta
```

## A static host

```ts
import { writeFile } from 'node:fs/promises'
import path from 'node:path'

import { staticAdapter } from '@rooted/adapter'
import type { Plugin } from 'vite'

export function myHostAdapter(): Plugin[] {
  return staticAdapter({
    name: 'rooted:my-host',
    // 'routed' if the config you write makes the host match :param routes itself,
    // 'catch-all' if it can only match everything under a prefix
    dynamicRoutes: 'not-found',
    async setup({ outputDirectory, resolvedRoutes }) {
      // resolvedRoutes.staticPaths: the pre-rendered paths
      // resolvedRoutes.dynamicPatterns: the :param patterns
      await writeFile(
        path.join(outputDirectory, '_my-host-config'),
        buildMyConfig(resolvedRoutes),
        'utf8',
      )
    },
  })
}
```

`setup` runs after the fallback file is written and before static routes are pre-rendered. `dynamicRoutes` tells dev and preview how your host answers a `:param` route, so they don't show you a flattering version of it. It defaults to `'not-found'`.

Both `staticAdapter` and `routedAdapter` return `Plugin[]`, not one plugin: the build half is `apply: 'build'` and the serve halves are `apply: 'serve'`. Vite flattens nested arrays in `plugins`, so it drops into a config like a single plugin does.

## Server adapters

If your host runs a Node server and you accept a folder of user middleware, give `routedAdapter` a `middlewarePath` and a `createServer`. It then runs the same files during `vite dev` and `vite preview`, handling discovery, ordering, loading and the connect-chain fall-through. You supply the framework instance.

```ts
import { routedAdapter } from '@rooted/adapter'
import type { Connect, Plugin } from 'vite'

export function myServerAdapter(options?: MyOptions): Plugin[] {
  return routedAdapter<MyApplication>({
    name: 'rooted:my-server',
    middlewarePath: options?.middlewarePath,
    async createServer(middleware) {
      const app = createMyApplication()
      for (const register of middleware) await register(app)
      // Must call next() for anything it has no route for.
      return { handle: app as unknown as Connect.NextHandleFunction }
    },
    /* ... */
  })
}
```

With a `createServer` you get three plugins: `rooted:my-server` builds, `rooted:my-server-dev` runs the middleware, and `rooted:my-server-not-found` gives dev and preview the same 404s and canonical redirects as the generated server. The middleware plugin does nothing when `middlewarePath` is `undefined`, so you can pass the option straight through.

## The pieces

The plugins above are built from these, and they're exported so a custom adapter doesn't have to work them out again:

| Export | What it does |
|--------|--------------|
| `resolveAdapterRoutes` | Merges the route manifest with the adapter's manual `routes` option into static paths and dynamic patterns. |
| `createRouteMatcher` | A predicate with the same `:param` and `*wildcard` rules as the generated server. `isParameterSegment`, `isWildcardSegment` and `matchPatternSegments` read patterns yourself. |
| `looksLikeFile`, `withTrailingSlash` | The checks behind the canonical trailing-slash redirect. |
| `requestTarget`, `wantsHtml`, `stripBase` | The in-base pathname of a request, or nothing when it isn't yours to answer. |
| `writeHostConfigFile`, `isHostConfig` | Updates a host's JSON config (`firebase.json`, `vercel.json`) instead of replacing it, so settings people added themselves survive the build. |
| `buildServerPreamble`, `buildMiddlewareBlock` | The opening of a generated `server.mjs`, so a new server adapter only writes what its framework does differently. |
| `buildRedirectsFile` | A Netlify-style `_redirects` file that sends every dynamic pattern to the fallback with a `200`, base path included. |
| `catchAllPrefixes`, `createCatchAllMatcher` | For hosts that can only match everything under a prefix: cuts each pattern at its first parameter, and matches the way such a host will. |
| `findAppShell` | The fallback file name the adapter in a config writes, for plugins that need to know it. |
| `nodeMiddlewareServer`, `routedNotFound` | The dev and preview plugins, if you'd rather compose them yourself. |

The route table in the generated server and the matcher in dev have to agree on what counts as a route, or a link works in one and 404s in the other. That's why they're built from the same place, and why it's worth using these rather than writing your own.

For base adapters to build on, see [`@rooted-adapters/static-site`](https://www.npmjs.com/package/@rooted-adapters/static-site) (object storage) and [`@rooted-adapters/git-pages`](https://www.npmjs.com/package/@rooted-adapters/git-pages) (git-hosted pages).

## Documentation

- [Writing your own adapter](https://rooted-org.github.io/rooted/guide/adapters#writing-your-own-adapter) in the adapters guide
- [Server middleware](https://rooted-org.github.io/rooted/advanced/server-middleware)
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/adapter)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
