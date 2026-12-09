# [`@rooted-adapters/gcp-cloud-storage`](https://www.npmjs.com/package/@rooted-adapters/gcp-cloud-storage)

Deployment adapter for Google Cloud Storage static website hosting. Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

```sh
pnpm add -D @rooted-adapters/gcp-cloud-storage@beta @rooted/seo@beta
```

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'
import { gcpCloudStorageAdapter } from '@rooted-adapters/gcp-cloud-storage'

export default rootedManifest({
  plugins: [
    generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' }),
    routeSeoPlugin(),
    gcpCloudStorageAdapter(),
  ],
  webManifest: {
    id: 'my-app',
    name: 'My App',
    url: 'https://my-app.example.com/',
  },
})
```

More in the [adapters guide](https://github.com/rooted-org/rooted/blob/main/docs/guide/adapters.md).
