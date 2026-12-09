# [`@rooted-adapters/git-pages`](https://www.npmjs.com/package/@rooted-adapters/git-pages)

Base adapter for git-hosted static pages. Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

Works for any git page host following the [git-pages.org](https://git-pages.org/) standard. Platform-specific adapters (GitHub Pages, GitLab Pages, Codeberg Pages) extend this one.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

```sh
pnpm add -D @rooted-adapters/git-pages@beta @rooted/seo@beta
```

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'
import { gitPagesAdapter } from '@rooted-adapters/git-pages'

export default rootedManifest({
  plugins: [
    generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' }),
    routeSeoPlugin(),
    gitPagesAdapter(),
  ],
  webManifest: {
    id: 'my-app',
    name: 'My App',
    url: 'https://my-app.example.com/',
  },
})
```

More in the [adapters guide](https://github.com/rooted-org/rooted/blob/main/docs/guide/adapters.md).
