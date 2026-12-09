# [`@rooted-adapters/firebase-hosting`](https://www.npmjs.com/package/@rooted-adapters/firebase-hosting)

Deployment adapter for Firebase Hosting. Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

Writes `firebase.json` to the Vite project root with rewrite rules for dynamic routes and a catch-all pointing at the SPA shell.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

```sh
pnpm add -D @rooted-adapters/firebase-hosting@beta @rooted/seo@beta
```

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'
import { firebaseHostingAdapter } from '@rooted-adapters/firebase-hosting'

export default rootedManifest({
  plugins: [
    generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' }),
    routeSeoPlugin(),
    firebaseHostingAdapter(),
  ],
  webManifest: {
    id: 'my-app',
    name: 'My App',
    url: 'https://my-app.web.app/',
  },
})
```

More in the [adapters guide](https://github.com/rooted-org/rooted/blob/main/docs/guide/adapters.md).
