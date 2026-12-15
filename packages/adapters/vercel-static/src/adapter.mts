import path from 'node:path'

import { staticAdapter, writeHostConfigFile } from '@rooted/adapter'

import type { AdapterRoutes } from '@rooted/adapter'
import type { Plugin } from 'vite'

/**
 * Options for {@link vercelStaticAdapter}.
 */
export type VercelStaticAdapterOptions = {
	/**
	 * Manual route list for projects that don't use `generateRouteManifest`.
	 * See {@link AdapterRoutes}.
	 */
	routes?: AdapterRoutes
}

/**
 * Adapter for Vercel static hosting.
 *
 * Writes `vercel.json` to the Vite project root, on every build.
 * The adapter owns `rewrites` and leaves every other key alone, so your `headers`, `redirects`, `crons` and `functions` survive a build.
 * Rewrites you add yourself don't: the adapter writes that list from your routes and replaces it every time.
 *
 * Vercel serves pre-rendered HTML files automatically (it finds `/categories/index.html` for `/categories/`),
 * so rewrites are only generated for parameterized routes.
 * The destination is `404.html` -- the plain SPA shell.
 *
 * There is no catch-all rewrite. Vercel serves a `404.html` in the output directory "as the 404 page when a route does not match any other static file",
 * so dropping the catch-all is what gets an unknown path a real `404`.
 * A `/(.*)` rule in front of it answers `200` for everything instead.
 *
 * @example `vite.config.ts`
 * ```ts
 * import { rootedManifest } from '@rooted/application'
 * import { generateRouteManifest } from '@rooted/router/manifest'
 * import { vercelStaticAdapter } from '@rooted-adapters/vercel-static'
 *
 * export default rootedManifest({
 *   plugins: [
 *     generateRouteManifest({ glob: './src/**\/_routes.mts', routeManifestPath: './src/_routes.g.mts' }),
 *     vercelStaticAdapter(),
 *   ],
 * })
 * ```
 */
export function vercelStaticAdapter(options?: VercelStaticAdapterOptions): Plugin[] {
	return staticAdapter({
		name: 'rooted:vercel-static',
		routes: options?.routes,
		// The rewrites below are what Vercel matches :param routes with.
		dynamicRoutes: 'routed',
		async setup({ config, resolvedRoutes }) {
			const dynamicRewrites: VercelRewrite[] = resolvedRoutes.dynamicPatterns
				.map(p => ({
					source: toVercelSource(p),
					destination: '/404.html',
				}))

			await writeHostConfigFile(path.join(config.root, 'vercel.json'), existing => ({
				...existing,
				rewrites: dynamicRewrites,
			}))
		},
	})
}

type VercelRewrite = { source: string; destination: string }

// Vercel reads path-to-regexp: `:param` as is, and a `*wildcard` becomes `:wildcard+`, one or more segments.
function toVercelSource(pattern: string): string {
	const source = pattern.replace(/\*([\w]+)/g, ':$1+')
	return source.endsWith('/') ? source.slice(0, -1) : source
}
