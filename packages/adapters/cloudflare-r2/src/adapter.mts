import { staticAdapter } from '@rooted/adapter'

import type { AdapterRoutes } from '@rooted/adapter'
import type { Plugin } from 'vite'

/**
 * Options for {@link cloudflareR2Adapter}.
 */
export type CloudflareR2AdapterOptions = {
	/**
	 * Manual route list for projects that don't use `generateRouteManifest`.
	 * See {@link AdapterRoutes}.
	 */
	routes?: AdapterRoutes
}

/**
 * Adapter for Cloudflare R2 static website hosting.
 *
 * Writes pre-rendered HTML files and a `404.html` SPA shell, but R2 won't use either by itself.
 * A public bucket, on `r2.dev` or a custom domain, only serves objects by their exact key.
 * It has no index document and no error document,
 * so `/plants/3/` is a plain 404 instead of `/plants/3/index.html`, and unknown paths get Cloudflare's 404 instead of the shell.
 *
 * On a custom domain you can fix the first part with a URL rewrite rule that appends `index.html` to paths ending in `/`.
 * Serving `404.html` for unknown paths takes a Worker in front of the bucket.
 * `r2.dev` URLs can't have rules at all, and Cloudflare rate-limits them.
 *
 * If you don't need R2 specifically, `@rooted-adapters/cloudflare-pages` does all of this with no extra setup.
 *
 * @example `vite.config.ts`
 * ```ts
 * import { rootedManifest } from '@rooted/application'
 * import { cloudflareR2Adapter } from '@rooted-adapters/cloudflare-r2'
 *
 * export default rootedManifest({
 *   plugins: [cloudflareR2Adapter()],
 * })
 * ```
 */
export function cloudflareR2Adapter(options?: CloudflareR2AdapterOptions): Plugin[] {
	return staticAdapter({ name: 'rooted:cloudflare-r2', routes: options?.routes })
}
