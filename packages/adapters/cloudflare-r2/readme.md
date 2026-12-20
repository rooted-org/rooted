# [`@rooted-adapters/cloudflare-r2`](https://www.npmjs.com/package/@rooted-adapters/cloudflare-r2)

Deployment adapter for Cloudflare R2 static website hosting. Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

It writes the same files as the other object-storage adapters, but R2 won't use them by itself. A public bucket only serves objects by their exact key: it has no index document and no error document. You'll need some Cloudflare setup in front of it, see below. If you don't need R2 itself, [`@rooted-adapters/cloudflare-pages`](https://www.npmjs.com/package/@rooted-adapters/cloudflare-pages) does all of this with no extra setup.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add -D @rooted-adapters/cloudflare-r2@beta
```

It's a Vite plugin for an app built with [`@rooted/application`](https://www.npmjs.com/package/@rooted/application). It runs at the end of every production build and does nothing in your bundle.

## Usage

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'
import { cloudflareR2Adapter } from '@rooted-adapters/cloudflare-r2'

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
    cloudflareR2Adapter(),
  ],
})
```

`routeSeoPlugin()` isn't part of the adapter. It feeds your routes to the sitemap and the per-page meta tags, see [`@rooted/seo`](https://www.npmjs.com/package/@rooted/seo).

## What it writes

- A pre-rendered `index.html` for every static route, and for the home page `/`.
- `404.html`, the plain app shell, which the host serves for any path that isn't a file. The browser-side router renders the page from there.
- `routes.json`, which nothing deployed reads, but `vite preview` answers from it.

## How the host answers

| Request | Answer |
|---------|--------|
| A static route, like `/about/` | `200`, once you add the rewrite rule |
| A dynamic route, like `/products/42/` | `404`, with the app shell if a Worker serves it |
| A path that isn't a route | `404`, with the app shell if a Worker serves it |

`vite dev` and `vite preview` answer the same way, so a broken link fails in dev instead of after you deploy. Every route has one canonical URL, with the trailing slash: dev redirects `/about` to `/about/`.

Without any setup, `/about/` is a plain 404 instead of `/about/index.html`, and unknown paths get Cloudflare's own 404 page instead of the app shell. On a custom domain:

- add a URL rewrite rule that appends `index.html` to paths ending in `/`,
- and put a Worker in front of the bucket if you want unknown paths to get `404.html`.

`r2.dev` URLs can't have rules at all, and Cloudflare rate-limits them, so they're only good for trying things out. Dev can't see your Cloudflare setup, so it answers as if you'd done both.

## Options

| Option | What it does |
|--------|--------------|
| `routes` | A manual route list, for apps that don't use `generateRouteManifest`. See below. |

## Listing routes by hand

Without `generateRouteManifest`, pass the routes to the adapter yourself:

```ts
cloudflareR2Adapter({
  routes: [
    '/about/',
    '/blog/',
    '/products/:id/',
  ],
})
```

Paths without a `:param` are static and get a pre-rendered `index.html`. Paths with one are dynamic. When both the manifest and `routes` are there, the lists are merged. Manually listed routes get plain HTML with no per-route meta tags. With no routes from either, the build stops and tells you what to do.

## Deploying

`wrangler r2 object put` only uploads one file at a time, so use an S3 tool like `rclone` or the AWS CLI:

```sh
aws s3 sync dist s3://<bucket> --delete \
  --endpoint-url https://<account-id>.r2.cloudflarestorage.com \
  --region auto
```

Authenticate with an R2 API token.

## Documentation

- [Adapters guide](https://rooted-org.github.io/rooted/guide/adapters) on the docs site
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/adapters/cloudflare-r2)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
