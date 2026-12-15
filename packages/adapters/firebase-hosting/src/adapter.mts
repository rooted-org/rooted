import { writeFile } from 'node:fs/promises'
import path from 'node:path'

import { isHostConfig, staticAdapter, writeHostConfigFile } from '@rooted/adapter'

import type { AdapterRoutes } from '@rooted/adapter'
import type { Plugin } from 'vite'

/**
 * Options for {@link firebaseHostingAdapter}.
 */
export type FirebaseHostingAdapterOptions = {
	/**
	 * Manual route list for projects that don't use `generateRouteManifest`.
	 * See {@link AdapterRoutes}.
	 */
	routes?: AdapterRoutes
}

/**
 * Adapter for Firebase Hosting.
 *
 * Writes `firebase.json` to the Vite project root (not the output directory), on every build.
 * The adapter owns `hosting.public`, `hosting.trailingSlash` and `hosting.rewrites`, and sets `hosting.ignore` when you haven't.
 * Everything else in the file is left alone, so Firestore, Functions, the emulators, `site` or `target`, and your own `headers` and `redirects` survive a build.
 * Rewrites you add yourself don't: the adapter writes that list from your routes and replaces it every time.
 * A multi-site `hosting` array fails the build, because the adapter can't tell which site is this app.
 *
 * One rewrite rule is generated per parameterized route, so `/recipe/42/` serves the SPA shell and the browser-side router renders it.
 * Firebase uses glob syntax where `*` matches a single path segment, so the rooted `:param` maps to one `*` each.
 *
 * The rewrites point at `200.html`, a copy of the shell written next to `404.html`.
 * Firebase answers with a `404` status whenever the file it serves is `404.html`, rewrite or not,
 * so a dynamic route pointed there would render fine in a browser but read as missing to crawlers and link checkers.
 *
 * There is no catch-all rewrite. Firebase resolves a request in a fixed order -- redirects, exact-match static content,
 * configured rewrites, then the custom 404 page -- so with the catch-all gone an unmatched path falls through to `404.html` with a real `404`.
 * A `{ "source": "**" }` rule would sit in front of that and answer `200` for every typo, which is what it used to do.
 *
 * `"trailingSlash": true` is always included since the rooted router enforces trailing slashes.
 *
 * @example `vite.config.ts`
 * ```ts
 * import { rootedManifest } from '@rooted/application'
 * import { generateRouteManifest } from '@rooted/router/manifest'
 * import { firebaseHostingAdapter } from '@rooted-adapters/firebase-hosting'
 *
 * export default rootedManifest({
 *   plugins: [
 *     generateRouteManifest({ glob: './src/**\/_routes.mts', routeManifestPath: './src/_routes.g.mts' }),
 *     firebaseHostingAdapter(),
 *   ],
 * })
 * ```
 */
export function firebaseHostingAdapter(options?: FirebaseHostingAdapterOptions): Plugin[] {
	return staticAdapter({
		name: 'rooted:firebase-hosting',
		routes: options?.routes,
		// The rewrites below are what Firebase matches :param routes with.
		dynamicRoutes: 'routed',
		async setup({ outputDirectory, indexHtml, config, resolvedRoutes }) {
			const outDirectory = path.relative(config.root, config.build.outDir) || 'dist'

			// The same shell as 404.html under a name Firebase doesn't treat as the error page
			await writeFile(path.join(outputDirectory, dynamicShellFileName), indexHtml, 'utf8')

			const dynamicRewrites: FirebaseRewrite[] = resolvedRoutes.dynamicPatterns
				.map(p => ({ source: toWildcard(p), destination: `/${dynamicShellFileName}` }))

			await writeHostConfigFile(path.join(config.root, 'firebase.json'), existing => {
				const hosting = existing.hosting ?? {}
				if (!isHostConfig(hosting)) {
					throw new Error(
						'[rooted:firebase-hosting] firebase.json has a hosting array (multiple sites). '
						+ 'The adapter only writes a single hosting object, so give this app its own firebase.json.',
					)
				}
				return {
					...existing,
					hosting: {
						ignore: ['firebase.json', '**/.*'],
						...hosting,
						public: outDirectory,
						trailingSlash: true,
						rewrites: dynamicRewrites,
					},
				}
			})
		},
	})
}

/** What the rewrites serve. Firebase sends `404.html` with a 404 status even through a rewrite, so dynamic routes need their own copy. */
const dynamicShellFileName = '200.html'

type FirebaseRewrite = { source: string; destination: string }

// Converts :param tokens to Firebase glob segments: `*` for one segment, `**` for a wildcard's one or more.
function toWildcard(pattern: string): string {
	return pattern.replace(/\*[\w]+/g, '**').replace(/:[\w]+/g, '*')
}
