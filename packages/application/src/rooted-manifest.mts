import { defineConfig } from 'vite'
import { ManifestOptions, type VitePWAOptions } from 'vite-plugin-pwa'

import { prerenderSettings, type SettleOptions } from '@rooted/adapter'
import { cssLoader } from '@rooted/components/css-loader'
import { llmsTxtPlugin, robotsPlugin, seoPlugin, type SeoOptions } from '@rooted/seo'
import { ArrayElement } from '@rooted/util'

type RuntimeCaching = NonNullable<NonNullable<VitePWAOptions['workbox']>['runtimeCaching']>[number]

import { hasAppIcon } from '../plugins/app-icon.mts'
import { importCycleDetector, type ImportCycleOptions } from '../plugins/import-cycle-detector.mts'
import { pwaAssetsPlugin } from '../plugins/pwa-assets.mts'
import { pwaAssetsServePlugin } from '../plugins/pwa-assets.serve.mts'
import { buildWebManifest, pwaPreset } from '../plugins/pwa-preset.mts'
import { pwaRegisterPlugin } from '../plugins/pwa-register.mts'
import { seoDefaultsPlugin } from '../plugins/seo-defaults.mts'

import { isRootedModule } from './rooted-vendor.mts'

import type { BuildEnvironmentOptions, ConfigEnv, UserConfig } from 'vite'

function codeSplittingGroups(applicationGroups: CodeSplittingGroups): CodeSplittingGroups {
	return [
		// Group all @rooted/* packages into a single vendor chunk
		// Module ids are absolute paths, so it goes by where a module lives, not by its import specifier
		{ name: 'vendor/@rooted', test: isRootedModule(process.cwd()) },
		// Custom groups should be hit before the _shared in case they're grouped and in the folder
		...applicationGroups,
		// Chunk shared if not imported correctly
		{
			debugName: 'shared',
			priority: Number.NEGATIVE_INFINITY,
			entriesAware: true,
			name: (id) => {
				const index = id.indexOf('_shared/')
				if (index === -1) return
				const folder = id.slice(index + '_shared/'.length).split('/')[0]
				return `shared/${folder}`
			},
			test: id => id.includes('_shared/'),
		},
	]
}

type RolldownOptions = NonNullable<BuildEnvironmentOptions['rolldownOptions']>
type TreeshakeOptions = ArrayElement<NonNullable<RolldownOptions['treeshake']>>
type OutputOptions = ArrayElement<NonNullable<RolldownOptions['output']>>
/** Rolldown's code-splitting config object. */
export type CodeSplittingOptions = NonNullable<Exclude<OutputOptions['codeSplitting'], boolean>>
/** The `groups` field of {@link CodeSplittingOptions}. Build chunks by predicate. */
export type CodeSplittingGroups = NonNullable<CodeSplittingOptions['groups']>

/** Optional build-time checks rooted runs over the bundle. */
export type DetectorOptions = {
	importCycle?: ImportCycleOptions
}

/** Configuration object accepted by {@link rootedManifest}. */
export type RootedApplicationManifest = {
	resolve?: UserConfig['resolve']
	plugins?: UserConfig['plugins']
	/**
	 * Passed to rolldown's `output.codeSplitting`. Your `groups` come after rooted's `vendor/@rooted` group,
	 * which gathers every `@rooted/*` package from `node_modules` into one chunk, and before the `_shared/` folder groups.
	 */
	codeSplitting?: CodeSplittingOptions
	detectors?: DetectorOptions
	treeshaking?: TreeshakeOptions
	webManifest: Partial<ManifestOptions> & {
		id: ManifestOptions['id']
		/**
		 * The app's name, as people see it when they install it. Also the H1 of `llms.txt`.
		 * There's no default: a placeholder would end up on someone's home screen.
		 */
		name: string
		/** Deployment URL (e.g. `homepage` from `package.json`). The pathname is used as Vite's `base`. */
		url?: string
	}
	/**
	 * Path (relative to Vite root) to the source SVG used to generate PWA icons, for example `'assets/logo.svg'`.
	 * When omitted, `public/icon.svg` under the Vite root is used if it's there. The icons go into the build output, not next to the SVG.
	 * If neither is available, the web manifest lists no icons, pages get no fallback `og:image`, and the build warns about it.
	 */
	icon?: string
	/**
	 * Path (relative to Vite root) to an SVG for the maskable and Apple touch icons, drawn edge to edge with no padding or rounded corners.
	 * When omitted, `public/maskable-icon.svg` is used if it's there.
	 *
	 * Without one, those two icons are `icon` shrunk onto a square of `webManifest.background_color`,
	 * because Android crops maskable icons to its own shape and iOS rounds the corners itself.
	 * That looks fine for a transparent icon. A rounded, coloured one ends up as a tile on a tile, and that's when this is worth drawing.
	 * Keep what matters inside the middle 80%, Android can crop the rest.
	 */
	maskableIcon?: string
	seo?: SeoOptions
	/**
	 * How long pre-rendering waits for each page to finish before writing it.
	 * By default a page is done once its document has gone 30ms without changing, and never waits longer than 2 seconds.
	 *
	 * @example
	 * ```ts
	 * // A page that loads its content in steps, with pauses in between
	 * prerender: { quietPeriod: 100, timeout: 5000 }
	 * ```
	 */
	prerender?: SettleOptions
	runtimeCaching?: RuntimeCaching[]
	/**
	 * Extra files for the service worker to precache, or to leave out, on top of rooted's own list.
	 * Both are globs relative to the build output, the way workbox reads them.
	 *
	 * By default the worker precaches scripts, stylesheets, HTML, JSON, images, fonts, wasm and the web manifest.
	 * It leaves out `routes.json` and host config files (`*.config.json`), and anything not on that list,
	 * like `robots.txt`, `llms.txt`, the sitemaps and source maps.
	 * `exclude` wins over `include` and over the defaults, so it's also how you drop something rooted would precache.
	 *
	 * @example
	 * ```ts
	 * export default rootedManifest({
	 *   precache: {
	 *     include: ['**\/*.mp3'],           // short sounds the app plays offline
	 *     exclude: ['photos/**'],           // too big to download on install
	 *   },
	 * })
	 * ```
	 */
	precache?: {
		include?: string[]
		exclude?: string[]
	}
	/**
	 * Scripts to load at the top of the generated service worker, before workbox sets itself up.
	 * Each one is a URL relative to the worker, so a file in `public/` is just its file name.
	 *
	 * This is where your own worker code goes, for the odd thing the generated worker doesn't do,
	 * like update behaviour that differs from rooted's.
	 * Because these run first, an `install` or `activate` listener in them sees the event before workbox does.
	 *
	 * rooted doesn't bundle or check these. They load with `importScripts`, so they're classic scripts, not modules.
	 *
	 * @example
	 * ```ts
	 * export default rootedManifest({
	 *   workerScripts: ['my-worker-code.js'], // public/my-worker-code.js
	 * })
	 * ```
	 */
	workerScripts?: string[]
}

function resolveBase(url: string | undefined): string | undefined {
	if (!url) return undefined
	const pathname = new URL(url).pathname
	if (!pathname.endsWith('/')) {
		throw new Error(`manifest.webManifest.url pathname must end with a slash, got: "${pathname}"`)
	}
	return pathname
}

/**
 * Builds the Vite config for a rooted app. Returns the value to use as the default export of `vite.config.mts`.
 *
 * Wires up the rooted plumbing (CSS loader, SEO plugins, sitemap, llms.txt,
 * robots.txt, PWA preset, import-cycle detector) plus your own `plugins` and `resolve` overrides.
 *
 * CSS is only minified when the build runs with `--minify` (`vite build -- --minify`), so a plain build keeps CSS readable.
 * Pass `--no-pwa` to skip generating the service worker.
 *
 * Route SEO is not included, because this package knows nothing about routing.
 * If you use the router, add `routeSeoPlugin()` from `@rooted/seo/router` to `plugins`, next to `generateRouteManifest()`.
 *
 * @example
 * ```ts
 * import { rootedManifest } from '@rooted/application'
 * import { generateRouteManifest } from '@rooted/router/manifest'
 * import { routeSeoPlugin } from '@rooted/seo/router'
 *
 * import { seo } from './src/seo.mts'
 *
 * export default rootedManifest({
 *   webManifest: {
 *     id: 'my-app',
 *     url: 'https://example.com/',
 *     name: 'My App',
 *   },
 *   seo,
 *   plugins: [
 *     generateRouteManifest({
 *       glob: './src/** /_routes.mts',
 *       routeManifestPath: './src/_routes.g.mts',
 *     }),
 *     routeSeoPlugin(),
 *   ],
 * })
 * ```
 */
export function rootedManifest(manifest: RootedApplicationManifest) {
	function buildConfig(environment: ConfigEnv): UserConfig {
		const minify = environment.command === 'build' && process.argv.includes('--minify')
		const mangle = !process.argv.includes('--no-mangle')

		const skipPwaGenerator = process.argv.includes('--no-pwa')

		if (!manifest.webManifest.name?.trim()) {
			throw new Error('manifest.webManifest.name is required, it is the name people see when they install the app.')
		}

		// Shared on purpose: the assets plugin lists the icons it generates in here.
		const webManifest = buildWebManifest(manifest)

		return {
			appType: 'spa',
			base: resolveBase(manifest.webManifest.url),
			resolve: manifest.resolve,
			dev: {
				sourcemap: true,
			},
			build: {
				rolldownOptions: {
					treeshake: manifest.treeshaking ?? {
						moduleSideEffects: 'no-external',
						propertyReadSideEffects: false,
						unknownGlobalSideEffects: false,
					},
					output: {
						codeSplitting: {
							...manifest.codeSplitting,
							groups: codeSplittingGroups(manifest.codeSplitting?.groups ?? []),
						},
						...(mangle && {
							entryFileNames: '[hash].js',
							chunkFileNames: '[hash].js',
							assetFileNames: '[hash][extname]',
						}),
					},
				},
				target: 'esnext',
				// Only with --minify, like `esbuild.minifyWhitespace` below. Lightning CSS ships with Vite, esbuild doesn't.
				cssMinify: minify && 'lightningcss',
				minify: 'terser',
				// Only while developing. `bundleReport()` adds its own for the length of a report build.
				sourcemap: environment.mode === 'development',
			},
			esbuild: {
				minifyWhitespace: minify,
				treeShaking: true,
			},
			plugins: [
				importCycleDetector(manifest.detectors?.importCycle),
				...manifest.plugins ?? [],
				cssLoader({
					minify,
				}),
				pwaPreset({ manifest, webManifest, skipPwaGenerator, minify, runtimeCaching: manifest.runtimeCaching, workerScripts: manifest.workerScripts, precache: manifest.precache }),
				pwaRegisterPlugin({ skip: skipPwaGenerator }),
				pwaAssetsPlugin({ webManifest, icon: manifest.icon, maskableIcon: manifest.maskableIcon, skip: skipPwaGenerator, deploymentUrl: manifest.webManifest.url }),
				pwaAssetsServePlugin({ icon: manifest.icon, maskableIcon: manifest.maskableIcon, background: webManifest.background_color }),
				seoPlugin(manifest.webManifest.url, manifest.webManifest, manifest.seo),
				seoDefaultsPlugin({
					deploymentUrl: manifest.webManifest.url,
					titleSuffix: manifest.seo?.titleSuffix,
					defaultOgImage: manifest.seo?.defaultOgImage,
					hasAppIcon: root => hasAppIcon(root, { icon: manifest.icon, skipPwaGenerator }),
				}),
				manifest.prerender && prerenderSettings(manifest.prerender),
				manifest.seo?.robots !== false && robotsPlugin(manifest.seo?.robots),
				manifest.seo?.llmsTxt !== false && llmsTxtPlugin(manifest.webManifest.url, manifest.webManifest, manifest.seo?.llmsTxt || undefined),
			],
		}
	}

	return defineConfig(buildConfig)
}
