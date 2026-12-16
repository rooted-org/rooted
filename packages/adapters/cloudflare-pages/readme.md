# [`@rooted-adapters/cloudflare-pages`](https://www.npmjs.com/package/@rooted-adapters/cloudflare-pages)

Deployment adapter for Cloudflare Pages static hosting. Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

Writes a `_redirects` file with one rule per dynamic route, so Cloudflare Pages serves the SPA shell for those. There's no catch-all: an unknown path gets the host's `404.html` with a real `404`. This adapter is for static hosting only -- for Cloudflare Workers or Functions, a separate setup is needed.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

```sh
pnpm add -D @rooted-adapters/cloudflare-pages@beta
```

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { cloudflarePagesAdapter } from '@rooted-adapters/cloudflare-pages'

export default rootedManifest({
  plugins: [
    generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' }),
    cloudflarePagesAdapter(),
  ],
  webManifest: {
    id: 'my-app',
    name: 'My App',
  },
})
```

More in the [adapters guide](https://github.com/rooted-org/rooted/blob/main/docs/guide/adapters.md).
