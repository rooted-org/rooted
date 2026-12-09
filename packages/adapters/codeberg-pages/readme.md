# [`@rooted-adapters/codeberg-pages`](https://www.npmjs.com/package/@rooted-adapters/codeberg-pages)

Deployment adapter for Codeberg Pages. Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

Follows the [git-pages.org](https://git-pages.org/) standard that Codeberg Pages supports.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

```sh
pnpm add -D @rooted-adapters/codeberg-pages@beta @rooted/seo@beta
```

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'
import { codebergPagesAdapter } from '@rooted-adapters/codeberg-pages'

export default rootedManifest({
  plugins: [
    generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' }),
    routeSeoPlugin(),
    codebergPagesAdapter(),
  ],
  webManifest: {
    id: 'my-app',
    name: 'My App',
    url: 'https://username.codeberg.page/my-app/',
  },
})
```

More in the [adapters guide](https://github.com/rooted-org/rooted/blob/main/docs/guide/adapters.md).
