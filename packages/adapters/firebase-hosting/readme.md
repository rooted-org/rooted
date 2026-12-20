# [`@rooted-adapters/firebase-hosting`](https://www.npmjs.com/package/@rooted-adapters/firebase-hosting)

Deployment adapter for Firebase Hosting. Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add -D @rooted-adapters/firebase-hosting@beta
```

It's a Vite plugin for an app built with [`@rooted/application`](https://www.npmjs.com/package/@rooted/application). It runs at the end of every production build and does nothing in your bundle.

## Usage

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'
import { firebaseHostingAdapter } from '@rooted-adapters/firebase-hosting'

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
    firebaseHostingAdapter(),
  ],
})
```

`routeSeoPlugin()` isn't part of the adapter. It feeds your routes to the sitemap and the per-page meta tags, see [`@rooted/seo`](https://www.npmjs.com/package/@rooted/seo).

## What it writes

- A pre-rendered `index.html` for every static route, and for the home page `/`.
- `404.html`, the plain app shell, which the host serves for any path that isn't a file. The browser-side router renders the page from there.
- `200.html`, a copy of the shell that the dynamic routes are rewritten to. Firebase answers `404` whenever the file it serves is `404.html`, rewrite or not, so a dynamic route pointed there would look missing to crawlers.
- `firebase.json` in the Vite project root (not in `dist`), with one rewrite per dynamic route and `"trailingSlash": true`.
- `routes.json`, which nothing deployed reads, but `vite preview` answers from it.

## How the host answers

| Request | Answer |
|---------|--------|
| A static route, like `/about/` | `200` |
| A dynamic route, like `/products/42/` | `200`, with the app shell |
| A path that isn't a route | `404`, with the app shell |

`vite dev` and `vite preview` answer the same way, so a broken link fails in dev instead of after you deploy. Every route has one canonical URL, with the trailing slash: dev redirects `/about` to `/about/`.

`firebase.json` is updated, not replaced. The adapter owns `hosting.public`, `hosting.trailingSlash` and `hosting.rewrites`, and sets `hosting.ignore` if it's missing. Everything else stays, so Firestore, Functions, the emulators, `site` or `target`, and your own `headers` and `redirects` survive a build. Rewrites you add by hand don't: the list is written from your routes every time. A multi-site `hosting` array fails the build, because the adapter can't tell which site is this app.

Firebase's `*` matches one path segment, so each `:param` becomes one `*`, and a wildcard route becomes `**`. There's no catch-all rewrite: Firebase checks redirects, then files, then rewrites, then the 404 page, so without one an unknown path gets `404.html` with a real `404`.

## Options

| Option | What it does |
|--------|--------------|
| `routes` | A manual route list, for apps that don't use `generateRouteManifest`. See below. |

## Listing routes by hand

Without `generateRouteManifest`, pass the routes to the adapter yourself:

```ts
firebaseHostingAdapter({
  routes: [
    '/about/',
    '/blog/',
    '/products/:id/',
  ],
})
```

Paths without a `:param` are static and get a pre-rendered `index.html`. Paths with one are dynamic. When both the manifest and `routes` are there, the lists are merged. Manually listed routes get plain HTML with no per-route meta tags. With no routes from either, the build stops and tells you what to do.

## Deploying

Install the Firebase CLI and deploy from the project root after building:

```sh
firebase deploy --only hosting --project <id>
```

On your own machine `firebase login` is enough. A CI pipeline can't open a browser, so give it a service account key through `GOOGLE_APPLICATION_CREDENTIALS` (`firebase login:ci` tokens are deprecated).

## Documentation

- [Adapters guide](https://rooted-org.github.io/rooted/guide/adapters) on the docs site
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/adapters/firebase-hosting)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
