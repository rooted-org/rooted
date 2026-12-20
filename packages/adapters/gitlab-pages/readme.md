# [`@rooted-adapters/gitlab-pages`](https://www.npmjs.com/package/@rooted-adapters/gitlab-pages)

Deployment adapter for GitLab Pages (static mode). Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

For a GitLab deployment that runs a Node.js server, use [`@rooted-adapters/fastify`](https://www.npmjs.com/package/@rooted-adapters/fastify) or [`@rooted-adapters/express`](https://www.npmjs.com/package/@rooted-adapters/express) instead.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add -D @rooted-adapters/gitlab-pages@beta
```

It's a Vite plugin for an app built with [`@rooted/application`](https://www.npmjs.com/package/@rooted/application). It runs at the end of every production build and does nothing in your bundle.

## Usage

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'
import { gitlabPagesAdapter } from '@rooted-adapters/gitlab-pages'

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
    gitlabPagesAdapter(),
  ],
})
```

`routeSeoPlugin()` isn't part of the adapter. It feeds your routes to the sitemap and the per-page meta tags, see [`@rooted/seo`](https://www.npmjs.com/package/@rooted/seo).

## What it writes

- A pre-rendered `index.html` for every static route, and for the home page `/`.
- `404.html`, the plain app shell, which the host serves for any path that isn't a file. The browser-side router renders the page from there.
- `_redirects`, with one `200` rule per dynamic route pointing at the app shell, so `/products/42/` is served with a `200` and the browser-side router renders it.
- `routes.json`, which nothing deployed reads, but `vite preview` answers from it.

## How the host answers

| Request | Answer |
|---------|--------|
| A static route, like `/about/` | `200` |
| A dynamic route, like `/products/42/` | `200`, with the app shell |
| A path that isn't a route | `404`, with the app shell |

`vite dev` and `vite preview` answer the same way, so a broken link fails in dev instead of after you deploy. Every route has one canonical URL, with the trailing slash: dev redirects `/about` to `/about/`.

The `_redirects` file uses Netlify's syntax, which GitLab reads. GitLab matches `:param` against one path segment and doesn't match empty strings, the same as the router. The rules carry the Vite `base`, which a project site on `namespace.gitlab.io/project/` needs.

There's no catch-all rule. GitLab serves `/404.html` for a path that resolves to nothing and supports no rewrite status other than `200`, so a catch-all would turn every unknown path into a soft 404.

Two things to know. The rules are written without a trailing slash, so both `/products/42` and `/products/42/` serve the page: `vite dev` redirects the first to the second, GitLab doesn't. And on a `*.gitlab.io` namespace domain, GitLab's own 404 page can win over yours ([gitlab-pages#183](https://gitlab.com/gitlab-org/gitlab-pages/-/issues/183)).

## Options

| Option | What it does |
|--------|--------------|
| `routes` | A manual route list, for apps that don't use `generateRouteManifest`. See below. |

## Listing routes by hand

Without `generateRouteManifest`, pass the routes to the adapter yourself:

```ts
gitlabPagesAdapter({
  routes: [
    '/about/',
    '/blog/',
    '/products/:id/',
  ],
})
```

Paths without a `:param` are static and get a pre-rendered `index.html`. Paths with one are dynamic. When both the manifest and `routes` are there, the lists are merged. Manually listed routes get plain HTML with no per-route meta tags. With no routes from either, the build stops and tells you what to do.

## Deploying

A `pages` job with `artifacts.paths: [public]` is the convention, so build, then rename or copy `dist` to `public`. See [GitLab Pages from scratch](https://docs.gitlab.com/ee/user/project/pages/getting_started/pages_from_scratch.html).

```yaml
pages:
  script:
    - pnpm install
    - pnpm build
    - mv dist public
  artifacts:
    paths:
      - public
```

## Documentation

- [Adapters guide](https://rooted-org.github.io/rooted/guide/adapters) on the docs site
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/adapters/gitlab-pages)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
