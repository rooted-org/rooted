# Getting started

Build a working rooted app from scratch. By the end you have a component that mounts, an app shell, and (optionally) a route.

This guide assumes Vite. Rooted does not require Vite at runtime, but the build setup, the route discovery plugin and the CSS loader do.

## 1. Install

```sh
pnpm add -D @rooted/application@beta vite typescript
pnpm add @rooted/components@beta
```

Rooted is in beta, so install from the `@beta` tag and pin exact versions. The [beta program](./beta.md) page explains why.

Add the rest as you need them: `@rooted/router` for routing, `@rooted/store` for shared state, `@rooted/storage` for `localStorage` and friends.

## 2. Configure Vite

`rootedManifest()` from `@rooted/application` is the Vite config for a rooted app. It configures everything rooted needs to function.

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'

export default rootedManifest({
  webManifest: {
    id: 'my-app',
    name: 'My App',
  },
})
```

`name` is required. It's what people see when they install the app, and the build stops without it.

Be aware, a production build also gets a service worker and web manifest ([PWA](./pwa.md)), and SEO output like `robots.txt` ([SEO](./seo.md)). The app icons are generated from a `public/icon.svg`, so add one when you have a logo, the [PWA](./pwa.md) page has the details. Once you know where the app will be deployed, set `webManifest.url` to that address. The SEO output and the base path are built from it.

Configure TypeScript imports and other ambient types:

```ts
// src/vite-env.d.ts
/// <reference types="@rooted/components/types" />
```

Point TypeScript at the preset that ships with `@rooted/application`:

```json
// tsconfig.json
{
  "extends": "@rooted/application/tsconfig",
  "include": ["src"]
}
```

The preset is set up for Vite: bundler module resolution, `noEmit`, strict mode, and `allowImportingTsExtensions`, which the `.mts` imports in this guide need. Vite doesn't type check, so run `tsc` yourself (or in CI) to catch type errors.

## 3. Set up the page

Rooted mounts the app inside an element on the page. The default selector is `#app`.

```html
<!-- index.html -->
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>My app</title>
    <link rel="stylesheet" href="/index.tokens.css">
    <link rel="stylesheet" href="/index.theme.css">
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.mts"></script>
  </body>
</html>
```

The two stylesheets are the app's global CSS: `index.tokens.css` holds design values as CSS custom properties, `index.theme.css` holds app-global styles like fonts and the `#app` element. They're linked here so they load before any JavaScript. Step 6 covers component styles, [Styling](./styling.md) covers both files.

Create both files next to `index.html`, in the project root. Empty is fine for now. Don't put them in `public/`: from the root, Vite bundles and minifies them, from `public/` it copies them as they are. If they're missing, the build doesn't fail, it warns that they "don't exist at build time" and the browser gets a 404 for each.

## 4. Write a component

```ts
// src/greeting.mts
import { component } from '@rooted/components'

export const Greeting = component({
  name: 'greeting',
  onMount({ append, element }) {
    append(element('p', { textContent: 'Hello from rooted!' }))
  },
})
```

A component is a plain object with a `name` and an `onMount`. The runtime wraps it in a custom element when the component is mounted. The `name` must be unique across the whole app.

## 5. Bootstrap the app

```ts
// src/main.mts
import { application } from '@rooted/components/application'
import { component } from '@rooted/components'

import { Greeting } from './greeting.mts'

const App = component({
  name: 'app',
  onMount({ append, create, element }) {
    append(element('h1', { textContent: 'My App' }))
    append(
      create(Greeting)
    )
  },
})

application(App)
```

`append` takes nodes and strings, not component definitions. `create(Greeting)` turns the definition into an element you can append.

`application(App)` looks for `#app` and mounts the app root inside it, replacing whatever it held. The `#app` element itself stays, which is what lets a pre-rendered page find it again in the browser. You can pass `{ selector: '#root' }` or `{ element: someNode }` if you want something different.

## 6. Add styles

CSS lives in `.css` files next to the component. Import the file as a CSS module and pass it to `styles`.

```ts
// src/greeting.mts
import { component } from '@rooted/components'

import styles from './greeting.css'

export const Greeting = component({
  name: 'greeting',
  styles,
  onMount({ append, element }) {
    append(element('p', { classes: styles.message, textContent: 'Hello!' }))
  },
})
```

```css
/* src/greeting.css */
.message {
  color: tomato;
}
```

Class names are scoped to this component and the components nested inside it. The component's host element is `display: contents`, so it has no box of its own and styling it does nothing. When you need padding or a border around the content, put a class on an element of your own.

The CSS loader that `rootedManifest()` added in step 2 is what turns the import into a scoped CSS module.

For the full CSS layering story, see [Styling](./styling.md).

## 7. Add a route (optional)

Install the router, and `@rooted/seo` for the plugin that turns your routes into SEO output:

```sh
pnpm add @rooted/router@beta
pnpm add -D @rooted/seo@beta
```

Routes live in `_routes.mts` files next to the components they render. The Vite plugin discovers them at build time and writes a generated file that imports every route at once.

```ts
// src/articles/_routes.mts
import { route, token } from '@rooted/router/routes'

export const ArticleRoute = route`/articles/${token('id', Number)}/`({
  async resolve({ create, tokens }) {
    const { Article } = await import('./article.mts')
    return create(Article, {
      id: tokens.id
    })
  },
})
```

Add the route manifest plugin and `routeSeoPlugin()` to the config from step 2. The second one feeds your routes to the sitemap and the per-page meta tags ([SEO](./seo.md)):

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'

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
  ],
})
```

The plugin writes `src/_routes.g.mts` on build, so it isn't there yet on a fresh checkout. Reference the ambient types so TypeScript still resolves the import:

```ts
// src/vite-env.d.ts
/// <reference types="@rooted/components/types" />
/// <reference types="@rooted/router/types" />
```

```ts
// src/main.mts
import { application } from '@rooted/components/application'
import { component } from '@rooted/components'
import { router } from '@rooted/router/application'

import { Home } from './home.mts'
import { NotFound } from './not-found.mts'
import { appRoutes } from './_routes.g.mts' // generated by the plugin

const Router = router({
  home:     Home,
  notFound: NotFound,
  ...appRoutes,
})

application(
  component({
    name: 'app',
    onMount({ append, create }) {
      append(
        create(Router)
      )
    },
  })
)
```

`Home` and `NotFound` are plain components like `Greeting`. `Article` takes `{ id: number }` as its options, see [Typed options](./components.md#typed-options).

For the full router story, see [Routing](./routing.md).

## 8. Build for production

```json
// package.json
"scripts": {
  "dev": "vite",
  "build": "vite build -- --minify"
}
```

Without `--minify` the CSS isn't minified, which is handy when you want to read the output, and not what you want to ship. The `--` keeps Vite from reading the flag as its own option, the same as `--no-pwa` in [PWA](./pwa.md).

## Where to next

- [Application model](./application-model.md). The vertical-slice layout rooted apps use, and how the pieces fit together.
- [Components](./components.md). Everything `component()` and the mount context can do.
- [FAQ](./faq.md). Things that trip people up.
