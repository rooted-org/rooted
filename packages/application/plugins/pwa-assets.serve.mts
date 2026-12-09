import { existsSync } from 'node:fs'
import path from 'node:path'

import { findIconSource } from './app-icon.mts'
import { readInstructions } from './pwa-assets.mts'

import type { ImageAssetsInstructions } from '@vite-pwa/assets-generator/api'
import type { Plugin } from 'vite'

type IconFile = ImageAssetsInstructions['transparent'][string]

export type PwaAssetsServeOptions = {
	/** `icon` from the rooted manifest. Without it, `public/icon.svg` is used when it's there. */
	icon: string | undefined
}

/**
 * Serves the generated PWA icons from `vite dev`, so `og:image`, the web manifest and an `apple-touch-icon` link point at a file that's there, the same as after a build.
 *
 * The icons are generated on the first request for one, and again after the source SVG changes.
 * A file of the same name in `public/` is left to Vite, the way the build leaves it alone.
 *
 * @internal Automatically included by {@link rootedManifest}. Only runs under `vite dev`.
 */
export function pwaAssetsServePlugin({ icon }: PwaAssetsServeOptions): Plugin {
	let generated: Promise<Map<string, IconFile>> | undefined

	return {
		name: 'rooted:pwa-assets-serve',
		apply: 'serve',

		configureServer(server) {
			const { root, base, publicDir } = server.config

			server.watcher.on('change', file => {
				if (path.resolve(file) === findIconSource(root, icon)) generated = undefined
			})

			server.middlewares.use(async (request, response, next) => {
				const pathname = request.url?.split('?')[0]
				if (!pathname?.startsWith(base) || !pathname.endsWith('.png')) return next()

				const fileName = pathname.slice(base.length)
				if (fileName.includes('/') || (publicDir && existsSync(path.join(publicDir, fileName)))) return next()

				const svgPath = findIconSource(root, icon)
				if (!svgPath) return next()

				try {
					generated ??= generate(svgPath, base)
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

async function generate(svgPath: string, base: string): Promise<Map<string, IconFile>> {
	const instructions = await readInstructions(svgPath, base)
	const assets = [
		...Object.values(instructions.transparent),
		...Object.values(instructions.maskable),
		...Object.values(instructions.apple),
	]
	return new Map(assets.map(asset => [asset.name, asset]))
}
