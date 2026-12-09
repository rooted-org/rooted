import path from 'node:path'

import { readIndexHtmlSeoDefaults, type HtmlSeoDefaults } from '@rooted/seo'

import { APP_ICON_FILE } from './app-icon.mts'

import type { Plugin } from 'vite'

export const seoDefaultsPluginName = 'vite-plugin:rooted-seo-defaults'

export type ManifestSeoSettings = {
	/** `webManifest.url`. */
	deploymentUrl: string | undefined
	/** `seo.titleSuffix`. */
	titleSuffix: string | undefined
	/** `seo.defaultOgImage`. Without it, `pwa-512x512.png`, like the build uses, but only when there's a deployment URL and the app has that icon. */
	defaultOgImage: string | undefined
	/** Whether the build under `root` ends up with a `pwa-512x512.png`. See `hasAppIcon`. */
	hasAppIcon: (root: string) => boolean
}

/**
 * Puts the defaults the router falls back to in `import.meta.env`, so they're only configured once, in `rootedManifest`:
 *
 * - `ROOTED_DEFAULT_TITLE` and `ROOTED_DEFAULT_DESCRIPTION`, the title and description from `index.html`.
 *   The router can't read them off the page: after landing on a pre-rendered static route, the document has that route's title,
 *   not the one from `index.html`.
 * - `ROOTED_DEPLOYMENT_URL`, `ROOTED_TITLE_SUFFIX` and `ROOTED_DEFAULT_OG_IMAGE`, from `settings`. An unset one is an empty string.
 *   The deployment URL is always empty under `vite dev`, so the dev server's links point at the dev server, not production.
 *
 * During `vite dev` it watches `index.html` and restarts the server when the title or description changes,
 * because a `define` only changes when the config is loaded again. Other edits to `index.html` don't restart anything.
 */
export function seoDefaultsPlugin(settings: ManifestSeoSettings): Plugin {
	let loaded: HtmlSeoDefaults | undefined

	return {
		name: seoDefaultsPluginName,

		async config(userConfig, { command }) {
			const root = path.resolve(userConfig.root ?? process.cwd())
			loaded = await readIndexHtmlSeoDefaults(root)

			return {
				define: {
					...loaded && {
						'import.meta.env.ROOTED_DEFAULT_TITLE': JSON.stringify(loaded.title ?? ''),
						'import.meta.env.ROOTED_DEFAULT_DESCRIPTION': JSON.stringify(loaded.description ?? ''),
					},
					'import.meta.env.ROOTED_DEPLOYMENT_URL': JSON.stringify(command === 'serve' ? '' : settings.deploymentUrl ?? ''),
					'import.meta.env.ROOTED_TITLE_SUFFIX': JSON.stringify(settings.titleSuffix ?? ''),
					'import.meta.env.ROOTED_DEFAULT_OG_IMAGE': JSON.stringify(defaultOgImage(settings, root)),
				},
			}
		},

		configureServer(server) {
			const indexPath = path.join(server.config.root, 'index.html')
			server.watcher.add(indexPath)
			server.watcher.on('change', async (file) => {
				if (path.resolve(file) !== indexPath) return
				const current = await readIndexHtmlSeoDefaults(server.config.root)
				if (current?.title === loaded?.title && current?.description === loaded?.description) return
				await server.restart()
			})
		},
	}
}

// The same fallback seoPlugin uses for the pre-rendered pages. The router resolves the path against the deployment URL.
function defaultOgImage({ defaultOgImage, deploymentUrl, hasAppIcon }: ManifestSeoSettings, root: string): string {
	if (defaultOgImage) return defaultOgImage
	return deploymentUrl && hasAppIcon(root) ? APP_ICON_FILE : ''
}
