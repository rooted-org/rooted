# [`@rooted-adapters/aws-s3`](https://www.npmjs.com/package/@rooted-adapters/aws-s3)

Deployment adapter for AWS S3 static website hosting. Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

Also works for S3-compatible hosts: DigitalOcean Spaces, STACKIT Object Storage, and OVH Object Storage.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

```sh
pnpm add -D @rooted-adapters/aws-s3@beta @rooted/seo@beta
```

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'
import { awsS3Adapter } from '@rooted-adapters/aws-s3'

export default rootedManifest({
  plugins: [
    generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' }),
    routeSeoPlugin(),
    awsS3Adapter(),
  ],
  webManifest: {
    id: 'my-app',
    name: 'My App',
    url: 'https://my-app.example.com/',
  },
})
```

More in the [adapters guide](https://github.com/rooted-org/rooted/blob/main/docs/guide/adapters.md).
