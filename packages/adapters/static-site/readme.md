# [`@rooted-adapters/static-site`](https://www.npmjs.com/package/@rooted-adapters/static-site)

Base adapter for S3-compatible and object-storage static hosts. Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

Works for AWS S3, GCP Cloud Storage, Azure Blob, Cloudflare R2, DigitalOcean Spaces, STACKIT, OVH, and any other S3-compatible host. Platform-specific adapters (like `@rooted-adapters/scaleway-object-storage`) extend this with pre-configured options.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

```sh
pnpm add -D @rooted-adapters/static-site@beta @rooted/seo@beta
```

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'
import { staticSiteAdapter } from '@rooted-adapters/static-site'

export default rootedManifest({
  plugins: [
    generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' }),
    routeSeoPlugin(),
    staticSiteAdapter(),
  ],
  webManifest: {
    id: 'my-app',
    name: 'My App',
    url: 'https://my-app.example.com/',
  },
})
```

More in the [adapters guide](https://github.com/rooted-org/rooted/blob/main/docs/guide/adapters.md).
