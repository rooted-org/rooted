# [`@rooted-adapters/firebase-hosting`](https://www.npmjs.com/package/@rooted-adapters/firebase-hosting)

Deployment adapter for Firebase Hosting. Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

Writes `firebase.json` to the Vite project root with one rewrite per dynamic route, pointing at `200.html`, a copy of the SPA shell. Anything else that doesn't exist gets `404.html` with a real 404.

The file is updated, not replaced: the adapter sets `hosting.public`, `hosting.trailingSlash` and `hosting.rewrites` (and `hosting.ignore` if it's missing) and keeps everything else, so `firebase init` sections, `site`, `headers` and `redirects` survive a build. Rewrites you add by hand are replaced.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

```sh
pnpm add -D @rooted-adapters/firebase-hosting@beta
```

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { firebaseHostingAdapter } from '@rooted-adapters/firebase-hosting'

export default rootedManifest({
  plugins: [
    generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' }),
    firebaseHostingAdapter(),
  ],
  webManifest: {
    id: 'my-app',
    name: 'My App',
  },
})
```

More in the [adapters guide](https://github.com/rooted-org/rooted/blob/main/docs/guide/adapters.md).
