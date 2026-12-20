# [`@rooted/router`](https://www.npmjs.com/package/@rooted/router)

Typed routing for the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework. Routes are values: you declare a URL pattern with typed tokens, and the same value builds links to it, so a missing parameter is a type error rather than a broken link.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add @rooted/router@beta
```

It needs [`@rooted/components`](https://www.npmjs.com/package/@rooted/components) and Vite for the route discovery plugin.

## Usage

Declare a route in a `_routes.mts` file next to the component it renders:

```ts
// src/articles/_routes.mts
import { route, token } from '@rooted/router/routes'

export const ArticleRoute = route`/articles/${token('id', Number)}/`({
  async resolve({ create, tokens }) {
    const { Article } = await import('./article.mts')
    return create(Article, {
      id: tokens.id,
    })
  },
})
```

Collect every `_routes.mts` with the Vite plugin:

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'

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
  ],
})
```

Then hand them to the router and mount it like any other component:

```ts
import { router } from '@rooted/router/application'

import { appRoutes } from './_routes.g.mts'
import { Home } from './home.mts'
import { NotFound } from './not-found.mts'

const Router = router({
  home: Home,
  notFound: NotFound,
  ...appRoutes,
})

append(
  create(Router)
)
```

`_routes.g.mts` only exists after a build, so reference the ambient types to keep the import resolvable before then:

```ts
/// <reference types="@rooted/router/types" />
```

## Linking and navigating

```ts
import { href, Link, navigate } from '@rooted/router'

import { ArticleRoute } from './articles/_routes.mts'

create(Link, {
  href: href.for(ArticleRoute, { id: 42 }),
  children: 'Read article',
})

navigate(href.path('/about/'))
```

`href.for` and `href.path` put the app's base path in front, so links keep working when the app is served from a subfolder. A plain string is used exactly as written, which is outside the app whenever there's a base path. Use strings for links that aren't app routes.

## Entry points

| Import | What's in it |
|--------|--------------|
| `@rooted/router/routes` | `route`, `token`, `wildcard` and the route types. Use it in `_routes.mts` files. |
| `@rooted/router/application` | `router(...)` plus what you need to declare routes. |
| `@rooted/router` | `Link`, `navigate`, `href`, `gate`, `restoreScrollPosition`, the navigation events and `RouterOptions`. |
| `@rooted/router/manifest` | `generateRouteManifest`, the Vite plugin that writes `_routes.g.mts`. |
| `@rooted/router/types` | Ambient types for the generated manifest. |

## Patterns

- **Tokens.** `token('id', Number)` parses a segment. The built-ins are `String`, `Number`, `Boolean`, `BigInt` and `Date`. `Number`, `BigInt` and `Date` are strict, so each value has one URL: `16` matches, `016` and `16.0` don't.
- **Constants.** `token('plan', ['free', 'pro', 'team'])` only matches the listed values and keeps their literal type. Routes whose only dynamic parts are constants get a pre-rendered page and a sitemap entry per value.
- **Wildcard.** `wildcard()` as the last interpolation matches the rest of the path, as `tokens.rest`.
- **Child routes.** Interpolate a parent route first, `` route`/${ArticleRoute}/comments/` ``, and the child inherits its tokens.
- **Not found.** Returning `undefined` from `resolve` means the URL doesn't match after all. The router renders `notFound` and doesn't fall back to a shorter parent route.

The route whose pattern consumes the most characters wins. On a tie, the one without a wildcard wins.

## Things to know

- Route files, and everything they import, run in Node when the manifest is built. Code at their module scope can't count on a browser. Load data in `resolve`.
- Nothing is cached. `resolve` runs every time the path changes, also on Back. Keep expensive results yourself.
- A navigation that only changes the query string, hash or history state leaves the rendered route alone.
- If `resolve` throws, the router renders `notFound` and passes the error to `on.error`, then to `reportError` unless you mark it handled.
- `gate(route, render)` shows content while a route matches, independently of the router. It's for one shell that shows different parts at different URLs.

## Documentation

- [Routing guide](https://rooted-org.github.io/rooted/guide/routing) on the docs site
- [Application model](https://rooted-org.github.io/rooted/guide/application-model), for how route files fit in an app
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/router)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
