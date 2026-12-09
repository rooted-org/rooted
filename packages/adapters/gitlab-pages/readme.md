# [`@rooted-adapters/gitlab-pages`](https://www.npmjs.com/package/@rooted-adapters/gitlab-pages)

Deployment adapter for GitLab Pages (static mode). Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

Writes a `_redirects` file so GitLab Pages serves the SPA shell for unknown paths. For a GitLab deployment running a Node.js server, use `@rooted-adapters/fastify` or `@rooted-adapters/express` instead.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

```sh
pnpm add -D @rooted-adapters/gitlab-pages@beta @rooted/seo@beta
```

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'
import { gitlabPagesAdapter } from '@rooted-adapters/gitlab-pages'

export default rootedManifest({
  plugins: [
    generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' }),
    routeSeoPlugin(),
    gitlabPagesAdapter(),
  ],
  webManifest: {
    id: 'my-app',
    name: 'My App',
    url: 'https://username.gitlab.io/my-app/',
  },
})
```

More in the [adapters guide](https://github.com/rooted-org/rooted/blob/main/docs/guide/adapters.md).
