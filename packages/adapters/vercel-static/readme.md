# [`@rooted-adapters/vercel-static`](https://www.npmjs.com/package/@rooted-adapters/vercel-static)

Deployment adapter for Vercel static hosting. Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

Writes `vercel.json` to the Vite project root with rewrite rules for dynamic routes, pointing at the SPA shell (`404.html`). There is no catch-all rewrite on purpose: Vercel serves `404.html` with a real `404` for any path that matches nothing, and a catch-all would answer `200` for everything.

The file is updated, not replaced: the adapter sets `rewrites` and keeps every other key, so your `headers`, `redirects`, `crons` and `functions` survive a build. Rewrites you add by hand are replaced.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

```sh
pnpm add -D @rooted-adapters/vercel-static@beta
```

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { vercelStaticAdapter } from '@rooted-adapters/vercel-static'

export default rootedManifest({
  plugins: [
    generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' }),
    vercelStaticAdapter(),
  ],
  webManifest: {
    id: 'my-app',
    name: 'My App',
  },
})
```

More in the [adapters guide](https://github.com/rooted-org/rooted/blob/main/docs/guide/adapters.md).
