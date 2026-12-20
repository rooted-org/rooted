# [`@rooted/seo`](https://www.npmjs.com/package/@rooted/seo)

Build-time SEO for [`@rooted/*`](https://github.com/rooted-org/rooted#rooted). Meta tags, Open Graph, canonical links, sitemaps, `robots.txt` and `llms.txt`, injected into the HTML your adapter writes out.

Nothing in the main entry point knows about routing, so it works in an app that doesn't use `@rooted/router`. Per-route metadata and the sitemap entries built from the route manifest live in `@rooted/seo/router`, which needs the router installed.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add -D @rooted/seo@beta
```

`rootedManifest()` from [`@rooted/application`](https://www.npmjs.com/package/@rooted/application) wires up the routing-free half for you. You install this package yourself when you use the router (pnpm won't let you import a package you didn't add), or when you write a plugin that adds to the page head or the sitemap.

## Usage

With the router, add `routeSeoPlugin()` next to the route manifest plugin:

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'

export default rootedManifest({
  webManifest: {
    id: 'my-app',
    url: 'https://example.com/',
    name: 'My App',
  },
  seo: {
    titleSuffix: ' | My App',
    defaultOgImage: '/og/site.png',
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

Then give a route its metadata next to `resolve`:

```ts
import { route, token } from '@rooted/router/routes'

export const PlanRoute = route`/plans/${token('plan', ['free', 'pro', 'team'])}/`({
  resolve: ({ create, tokens }) => create(PlanPage, {
    plan: tokens.plan,
  }),
  seo: ({ tokens }) => ({
    title: `The ${tokens.plan} plan`,
    description: 'What the plan includes.',
    changeFrequency: 'monthly',
  }),
})
```

`seo` takes an object or a function. The function runs once per navigation in the browser and once per generated page at build time, as if the browser were at that page, so URL-dependent values like localized text come out right.

### Route fields

| Field | What it does |
|-------|--------------|
| `title` | `<title>` and `og:title`. `titleSuffix` is added to it. |
| `description` | `<meta name="description">` and `og:description`. |
| `image` | `og:image`, a full URL or a path into `public/`, resolved against `webManifest.url`. Falls back to `defaultOgImage`, then the generated app icon. |
| `noIndex` | Adds `noindex` and leaves the page out of `sitemap.xml` and `llms.txt`. |
| `excludeFromSitemap` | Leaves the page out of `sitemap.xml` only. |
| `changeFrequency`, `priority` | Sitemap `<changefreq>` and `<priority>`. A priority outside `0.0` to `1.0` fails the build. |

## What you get

- One HTML file per static route, with its title, description, canonical link and Open Graph tags already in it, so crawlers don't need to run JavaScript.
- `sitemap.xml`, with `lastmod` from the newest git commit of each route's files (or the file's modified time when it isn't tracked).
- `robots.txt`, with a `Sitemap:` line when there's a sitemap and `webManifest.url` is set.
- `llms.txt`, listing every static route with a title. Override the sections with `seo.llmsTxt`, or set it to `false`.

At runtime the router updates the same tags in place as you navigate, from the same settings. You configure them once, in `vite.config.mts`.

## Writing a plugin that adds to it

```ts
import { seoPluginName, type SeoApi } from '@rooted/seo'

configResolved(resolved) {
  const seo = resolved.plugins.find(plugin => plugin.name === seoPluginName)
  const api = (seo as { api?: SeoApi } | undefined)?.api

  api?.addRouteHtmlTransform((html, staticPath) => html)
  api?.addSitemap({ name: 'images', entries: [] })
}
```

Plugins find each other by name rather than by importing, so `seoPluginName` is the contract. Use the constant instead of writing the string.

| `SeoApi` method | What it does |
|-----------------|--------------|
| `addSitemap` | Registers an extra sitemap, listed in `sitemap-index.xml`. |
| `addPageProvider` | Supplies pages by static path, for `sitemap.xml` and `llms.txt`. |
| `addRouteSeoProvider` | Supplies a page's metadata. |
| `getPages`, `getPageSeo` | Read back what the providers supplied. |
| `addRouteHeadLinks` | Adds `<link>` tags to a page's head, like hreflang. |
| `addSitemapAlternates` | Adds hreflang alternates to a page's sitemap entry. |
| `addRouteHtmlTransform` | A free-form HTML transform, after the meta tags and head links. |
| `addPrepareTask` | Async work that has to finish before any metadata is read. |

Also exported: `seoPlugin`, `robotsPlugin` and `llmsTxtPlugin` (which `rootedManifest` adds), `gitLastModified`, `readHtmlSeoDefaults`, `resolvePublicUrl`, and from `@rooted/seo/router`, `resolveRouteSeo`.

## Limitations

- Only static routes are pre-rendered and listed. Routes with a typed token or a wildcard stay dynamic and are skipped. Constant tokens and `Boolean` tokens unroll to one page per value.
- The home page `/` isn't a route you declare, so it keeps the title and description from your `index.html`.

## Documentation

- [SEO guide](https://rooted-org.github.io/rooted/guide/seo) on the docs site
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/seo)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
