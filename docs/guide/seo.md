# SEO

SEO in rooted has two halves:

1. **Per-route metadata.** Each route declares its `title`, `description`, and a few sitemap fields. The router applies these at runtime as the page changes.
2. **Build-time tooling.** When you build for production, rooted writes `sitemap.xml`, `robots.txt`, and `llms.txt` based on the routes it finds. It also injects per-route meta tags into the static HTML shipped for each route.

Most of it is wired through `@rooted/application`'s `rootedManifest` helper, with one plugin you add yourself if you use the router.

The build-time half lives in `@rooted/seo`, split across two entry points. `@rooted/seo` itself knows nothing about routing: meta tag injection, sitemap generation, `robots.txt`. `@rooted/seo/router` supplies the parts that read your routes: each page's metadata and the pages themselves.

`rootedManifest` wires up the first for you. It doesn't wire up the second, because `@rooted/application` knows nothing about routing, and that's what keeps routing optional. If you use the router, install `@rooted/seo` yourself (it comes with `@rooted/application`, but pnpm won't let you import a package you didn't add):

```sh
pnpm add -D @rooted/seo@beta
```

Then add the plugin next to `generateRouteManifest()`:

```ts
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'

plugins: [
  generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' }),
  routeSeoPlugin(),
]
```

`@rooted/seo/router` and `@rooted/router` come as a pair; importing the one without the other won't type check.

## Per-route metadata

Add a `seo` field next to `resolve` when you declare a route.

```ts
import { route, token } from '@rooted/router/routes'

export const RecipeRoute = route`/recipe/${token('id', Number)}/`({
  resolve: ({ create, tokens }) => create(Recipe, {
    id: tokens.id
  }),
  seo: {
    title: 'Recipe',
    description: 'A recipe from the rooted recipe book.',
    image: '/og/recipe.png',
    changeFrequency: 'weekly',
    priority: 0.8,
  },
})
```

The full set of fields:

| Field | What it does |
|-------|--------------|
| `title` | Sets `<title>` and `og:title`. |
| `description` | Sets `<meta name="description">` and `og:description`. |
| `image` | `og:image`, as a full URL or a path to a file in `public/`. A path is resolved against `webManifest.url`, base included, so `/og/recipe.png` ends up as `https://username.github.io/my-app/og/recipe.png`. Falls back to the generated PWA icon. |
| `noIndex` | If `true`, injects `<meta name="robots" content="noindex">` and leaves the page out of `sitemap.xml` and `llms.txt`. |
| `excludeFromSitemap` | If `true`, the route is left out of `sitemap.xml`. |
| `changeFrequency` | Sitemap `<changefreq>`. One of `always`, `hourly`, `daily`, `weekly`, `monthly`, `yearly`, `never`. |
| `priority` | Sitemap `<priority>`. A number between `0.0` and `1.0`, written as given. Anything outside that range fails the build. |

Routes without a `seo` field are still listed in the sitemap, just without per-route metadata.

The home page (`/`) is listed and pre-rendered too. It isn't a route you declare, so it has no `seo` field: it keeps the title and description from your `index.html`. Its `lastmod` is the newest change among the files `homeRouteFiles` matches, and it has none when nothing matches.

A route only counts as static when its pattern has no dynamic segments, with one exception: [constant-values tokens](./routing.md#constant-values) like `token('plan', ['free', 'pro', 'team'])` unroll into one prerendered page and one sitemap entry per listed value. A `Boolean` token unrolls the same way, to `true` and `false`. Routes with any other typed token or a wildcard stay dynamic and are skipped.

### Lazy metadata

`seo` also accepts a function. It runs once per navigation at runtime and once per generated page at build time, and receives the same typed `tokens` a resolver gets. Ignore the argument when you don't need it.

```ts
export const PlanRoute = route`/plans/${token('plan', ['free', 'pro', 'team'])}/`({
  resolve: ({ create, tokens }) => create(PlanPage, {
    plan: tokens.plan
  }),
  seo: ({ tokens }) => ({
    title: `The ${tokens.plan} plan`,
  }),
})
```

At build time the function runs as if the browser were at the page being generated: `location` points at the concrete path. That's what makes URL-dependent values, like [localized text](./localization.md), come out right per page. Keep seo functions pure and cheap; they may also be `async`. If one throws at runtime, the page still renders with the default title and description, and the error goes to the router's [`on.error`](./routing.md#when-a-route-fails).

## How metadata reaches the page

Two paths:

- **At build time**, the SEO plugin renders one HTML file per static route. Each file gets the route's `<title>`, description, canonical link, and Open Graph tags injected. Crawlers see the right tags without running JavaScript.

  The plugin doesn't read your routes to do this. It asks whoever registered a page and metadata provider, and `routeSeoPlugin` is what registers them from the route manifest. That's why the routing-free half works on its own, and it's the seam to use if your pages come from somewhere other than routes.
- **At runtime**, when the router navigates to a new route, it updates `document.title` and the existing meta tags in place. This happens inside the router; you don't have to wire it up.

  A route that doesn't set a `seo.title` or `seo.description` shows the title and description from your `index.html`, the same as its pre-rendered page. Tags that only belong to the previous route, like its Open Graph title and description or a `noindex`, are removed when you navigate away. A route without a `seo.image` gets `defaultOgImage`, or the generated app icon (`pwa-512x512.png`) when you haven't set one, `webManifest.url` is set and the app has that icon, the same as its pre-rendered page. Without a `public/icon.svg` no icon is generated, so there's no `og:image` at all.

The router uses the same settings as the build: `webManifest.url` for the canonical and `og:url`, and `seo.titleSuffix` and `seo.defaultOgImage` from your `rootedManifest`. You configure them once, in `vite.config.mts`, and the live page matches the pre-rendered one. Under `vite dev` the deployment URL is left out, so the links point at the dev server.

`titleSuffix` is only added to titles that come from a route's `seo.title`. `defaultOgImage` is the fallback when a route has no `seo.image`. Like `seo.image`, a path is taken as a file in `public/` and gets the deployment URL (or the current origin plus the Vite base) in front, so `/og/site.png` ends up absolute.

## Build-time tooling

Wire up the manifest in `vite.config.mts`:

```ts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'

import { seo } from './src/seo.mts'

export default rootedManifest({
  webManifest: {
    id: 'my-app',
    url: 'https://example.com/',
    name: 'My App',
    short_name: 'App',
    description: 'A rooted demo app.',
    theme_color: '#ffffff',
    background_color: '#faf7f2',
    display: 'standalone',
  },
  seo,
  plugins: [
    generateRouteManifest({
      glob: './src/**/_routes.mts',
      routeManifestPath: './src/_routes.g.mts',
    }),
    routeSeoPlugin(),
  ],
})
```

The `webManifest` is the standard PWA manifest. `webManifest.url` is the deployment origin. Both are reused by the SEO plugin.

## `seo` options

```ts
import type { SeoOptions } from '@rooted/seo'

export const seo: SeoOptions = {
  titleSuffix: ' | My App',     // appended to every route title
  defaultOgImage: '/og/site.png', // used when a route has no seo.image
  robots: { /* see RobotsOptions */ },  // or false to skip robots.txt
  llmsTxt: { /* see below */ },         // or false to skip llms.txt
}
```

## `llms.txt`

`llms.txt` is a Markdown file that summarises the site for language models. The default behaviour writes a list of every static route with a `title`, apart from routes marked `noIndex`. Routes marked `excludeFromSitemap` are still listed. You can override the section structure when you have a real content backend:

```ts
import type { SeoOptions } from '@rooted/seo'

export const seo: SeoOptions = {
  llmsTxt: {
    intro: 'My app is a recipe book. Browse by category or search by ingredient.',
    sections: [
      {
        title: 'Recipes',
        entries: [
          { title: 'Pasta carbonara', url: 'https://example.com/recipe/1/', description: 'Classic Roman pasta.' },
          { title: 'Chicken tikka',   url: 'https://example.com/recipe/2/' },
        ],
      },
      {
        title: 'Categories',
        entries: [
          { title: 'Italian', url: 'https://example.com/categories/italian/' },
          { title: 'Indian',  url: 'https://example.com/categories/indian/' },
        ],
      },
    ],
  },
}
```

In a real app, generate `entries` from your data source.

The file always starts with an H1, which llmstxt.org requires. It's `webManifest.name`. Without a name it's the hostname of `webManifest.url`, and without that too it's `webManifest.id`. Under it comes `intro` when you set one, otherwise `webManifest.description` as a `>` summary line. If you set an intro and still want the summary, put the `>` line at the top of the intro yourself.

Set `llmsTxt: false` to skip the file entirely.

## Adding extra sitemaps

The SEO plugin exposes a small inter-plugin API for registering additional sitemaps (for example one for icons or a content sitemap generated from a CMS). You retrieve it through the resolved Vite config:

```ts
import { seoPluginName, type SeoApi } from '@rooted/seo'

const plugin = resolvedConfig.plugins.find(p => p.name === seoPluginName)
const seoApi = (plugin as { api?: SeoApi } | undefined)?.api
seoApi?.addSitemap({
  name: 'icons',
  entries: [
    { loc: 'https://example.com/pwa-512x512.png' },
  ],
})
```

This is most useful from another Vite plugin's `configResolved` or `buildStart` hook. Plugins find each other by name rather than by importing, so `seoPluginName` is the contract; use the constant instead of writing the string.

`SeoApi` has a few other seams, all registered the same way:

| Method | What it does |
|---|---|
| `addSitemap` | Registers an extra sitemap, listed in `sitemap-index.xml`. |
| `addPageProvider` | Supplies the pages, by static path. Feeds both `sitemap.xml` and `llms.txt`. |
| `addRouteSeoProvider` | Supplies a page's metadata for `injectRouteHtml`. |
| `getPages` / `getPageSeo` | Read back what the providers supplied. |
| `addRouteHeadLinks` | Adds `<link>` tags to a page's head, used by hreflang. |
| `addSitemapAlternates` | Adds `xhtml:link` hreflang alternates to a page's `sitemap.xml` entry. |
| `addRouteHtmlTransform` | Free-form HTML transform, after meta tags and head links. |
| `addPrepareTask` | Async work that must finish before any metadata is read. Pass `{ phase: 'resolve' }` for work that evaluates route seo; the default `preload` tasks, like loading dictionaries, always run first, whatever the plugin order. |

`gitLastModified(file, root)` is exported too. It's what the sitemap uses for `lastmod`: the newest `git log` date for a file, falling back to its mtime when it isn't tracked.

## What you don't have to do

- You don't write `sitemap.xml` yourself. It is generated from the routes discovered by the manifest plugin.
- You don't write `robots.txt` yourself. The defaults are sensible. Pass `seo.robots` to override them.
- `robots.txt` only gets a `Sitemap:` line when the build writes a sitemap and `webManifest.url` is set. Without `routeSeoPlugin()` the sitemap has no route pages, so if nothing else adds any, there's no sitemap and no `Sitemap:` line.
- You don't have to update `<meta>` tags by hand. The router does it when navigating.

If you need behaviour rooted's tooling doesn't support, the surface area is small. The relevant code is in [`packages/seo/plugins`](../../packages/seo/plugins).
