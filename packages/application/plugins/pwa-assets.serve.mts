import { existsSync } from 'node:fs'
import path from 'node:path'

import { DEFAULT_ICON_PATH, DEFAULT_MASKABLE_ICON_PATH, findIconSource, findMaskableIconSource } from './app-icon.mts'
import { readIcons } from './pwa-assets.generate.mts'

import type { IconFile, IconSources } from './pwa-assets.generate.mts'
import type { Plugin } from 'vite'

export type PwaAssetsServeOptions = {
	/** `icon` from the rooted manifest. Without it, `public/icon.svg` is used when it's there. */
	icon: string | undefined
	/** `maskableIcon` from the rooted manifest. Without it, `public/maskable-icon.svg` is used when it's there. */
	maskableIcon: string | undefined
	/** The manifest's `background_color`, which fills the padding on the maskable and Apple icons. */
	background: string | undefined
}

/**
 * Serves the generated PWA icons from `vite dev`, so `og:image`, the web manifest and an `apple-touch-icon` link point at a file that's there, the same as after a build.
 *
 * The icons are generated on the first request for one, and again after one of the source SVGs changes.
 * A file of the same name in `public/` is left to Vite, the way the build leaves it alone.
 *
 * @internal Automatically included by {@link rootedManifest}. Only runs under `vite dev`.
 */
export function pwaAssetsServePlugin({ icon, maskableIcon, background }: PwaAssetsServeOptions): Plugin {
	let generated: Promise<Map<string, IconFile>> | undefined

	return {
		name: 'rooted:pwa-assets-serve',
		apply: 'serve',

		configureServer(server) {
			const { root, base, publicDir } = server.config

			// Where the sources would be, whether they're there or not: adding or
			// removing a maskable-icon.svg changes the icons as much as editing it does.
			const sourcePaths = [
				path.resolve(root, icon ?? DEFAULT_ICON_PATH),
				path.resolve(root, maskableIcon ?? DEFAULT_MASKABLE_ICON_PATH),
			]
			server.watcher.on('all', (_event, file) => {
				if (sourcePaths.includes(path.resolve(file))) generated = undefined
			})

			server.middlewares.use(async (request, response, next) => {
				const pathname = request.url?.split('?')[0]
				if (!pathname?.startsWith(base) || !pathname.endsWith('.png')) return next()

				const fileName = pathname.slice(base.length)
				if (fileName.includes('/') || (publicDir && existsSync(path.join(publicDir, fileName)))) return next()

				const svgPath = findIconSource(root, icon)
				if (!svgPath) return next()

				try {
					generated ??= generate({ icon: svgPath, maskableIcon: findMaskableIconSource(root, maskableIcon), background }, base)
					const asset = (await generated).get(fileName)
					if (!asset) return next()

					response.setHeader('Content-Type', 'image/png')
					response.setHeader('Cache-Control', 'no-cache')
					response.end(await asset.buffer())
				}
				catch (error) {
					generated = undefined
					next(error)
				}
			})
		},
	}
}

async function generate(sources: IconSources, base: string): Promise<Map<string, IconFile>> {
	const icons = await readIcons(sources, base)
	return new Map(icons.map(icon => [icon.name, icon]))
}
