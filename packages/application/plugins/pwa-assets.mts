import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { seoPluginName } from '@rooted/seo'

import { DEFAULT_ICON_PATH, findIconSource } from './app-icon.mts'

import type { SeoApi } from '@rooted/seo'
import type { ImageAssetsInstructions } from '@vite-pwa/assets-generator/api'
import type { PluginOption, ResolvedConfig, UserConfig } from 'vite'
import type { ManifestOptions } from 'vite-plugin-pwa'

/** What the `minimal-2023` preset writes, minus the Apple touch icon, which the manifest doesn't list. */
const generatedIcons: ManifestOptions['icons'] = [
	{ src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
	{ src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
	{ src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
	{ src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
]

/** What's left when there's nothing to generate from: no icons, rather than a link to a file that isn't there. */
const fallbackIcons: ManifestOptions['icons'] = []

export type PwaAssetsOptions = {
	/** The manifest handed to `vite-plugin-pwa`, so the icons this generates can be written into it. */
	webManifest: Partial<ManifestOptions>
	/** `icon` from the rooted manifest. Without it, `public/icon.svg` is used when it's there. */
	icon: string | undefined
	skip: boolean
	deploymentUrl: string | undefined
}

/**
 * Generates PWA icon assets with the `@vite-pwa/assets-generator` API and lists them in the web manifest.
 * The source is `icon` from the rooted manifest, or `public/icon.svg` when that isn't set.
 *
 * Uses the `minimal-2023` preset (without `favicon.ico`; SVG is used instead),
 * which produces:
 * - `pwa-64x64.png`, `pwa-192x192.png`, `pwa-512x512.png` (transparent)
 * - `maskable-icon-512x512.png` (maskable)
 * - `apple-touch-icon-180x180.png` (Apple)
 *
 * The icons go straight into the build output, never into your source tree. One that's already in `public/` isn't generated,
 * so a hand-tuned icon there wins. When there's no icon to generate from, the manifest lists no icons and the build says so.
 *
 * When a deployment URL is configured and the SEO plugin is present,
 * registers the generated icons as a `sitemap-icons.xml` entry via `SeoApi.addSitemap`.
 *
 * @internal Automatically included by {@link rootedManifest}. Only runs during production builds.
 */
export function pwaAssetsPlugin({ webManifest, icon, skip, deploymentUrl }: PwaAssetsOptions): PluginOption {
	let viteConfig: ResolvedConfig
	let seoApi: SeoApi | undefined
	let instructions: ImageAssetsInstructions | undefined

	return {
		name: 'rooted:pwa-assets',
		apply: 'build',

		// Vite hasn't resolved a root yet while `rootedManifest` builds the config,
		// and vite-plugin-pwa reads the manifest in its `configResolved`. `config`
		// is the moment in between: the root is known, and writing to the object
		// vite-plugin-pwa holds still counts.
		config(config: UserConfig) {
			if (skip) return

			// The same rule Vite applies, because it hasn't applied it yet.
			const root = config.root ? path.resolve(config.root) : process.cwd()
			webManifest.icons ??= findIconSource(root, icon) ? generatedIcons : fallbackIcons
		},

		configResolved(config) {
			viteConfig = config
			const seoPlugin = config.plugins.find(p => p.name === seoPluginName)
			seoApi = (seoPlugin as { api?: SeoApi } | undefined)?.api
		},

		async buildStart() {
			instructions = undefined
			if (skip) return

			const svgPath = findIconSource(viteConfig.root, icon)
			if (!svgPath) {
				viteConfig.logger.warn(
					`[rooted:pwa-assets] no ${icon ?? DEFAULT_ICON_PATH} in ${viteConfig.root}, so no PWA icons were generated. `
					+ (icon === undefined
						? 'Add that file, or set `icon` in the rooted manifest to generate from somewhere else.'
						: 'Check the `icon` path in the rooted manifest, it is read relative to the Vite root.'),
				)
				return
			}

			instructions = await readInstructions(svgPath, viteConfig.base)

			if (!seoApi) return

			const toAbsolute = (filename: string) =>
				deploymentUrl ? new URL(filename, deploymentUrl).href : `${viteConfig.base}${filename}`
			const today = new Date().toISOString().slice(0, 10)

			seoApi.addSitemap({
				name: 'icons',
				entries: [
					{ loc: toAbsolute('pwa-512x512.png'), lastmod: today },
					{ loc: toAbsolute('pwa-192x192.png'), lastmod: today },
					{ loc: toAbsolute('apple-touch-icon-180x180.png'), lastmod: today },
				],
			})
		},

		async generateBundle() {
			if (!instructions) return

			const icons = [
				...Object.values(instructions.transparent),
				...Object.values(instructions.maskable),
				...Object.values(instructions.apple),
			]
			for (const generated of icons) {
				// A file in public/ is copied as it is, and a hand-made icon is what someone wants.
				if (viteConfig.publicDir && existsSync(path.join(viteConfig.publicDir, generated.name))) continue
				this.emitFile({ type: 'asset', fileName: generated.name, source: new Uint8Array(await generated.buffer()) })
			}
		},
	}
}

/** Reads the `minimal-2023` icon set for `svgPath`. Shared with the dev server, which serves the same files. */
export async function readInstructions(svgPath: string, base: string): Promise<ImageAssetsInstructions> {
	const [
		{ instructions },
		{ minimal2023Preset },
	] = await Promise.all([
		import('@vite-pwa/assets-generator/api/instructions'),
		import('@vite-pwa/assets-generator/presets/minimal-2023'),
	])

	return await instructions({
		imageResolver: () => readFile(svgPath),
		imageName: svgPath,
		originalName: path.basename(svgPath),
		preset: {
			...minimal2023Preset,
			transparent: {
				...minimal2023Preset.transparent,
				favicons: [],
			},
		},
		htmlLinks: { xhtml: false, includeId: false },
		basePath: base,
		resolveSvgName(name) { return path.basename(name) },
	})
}
