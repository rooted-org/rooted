import { VitePWA, type ManifestOptions, type VitePWAOptions } from 'vite-plugin-pwa'

import { findAppShell } from '@rooted/adapter'

import { fitPrecache, tooLargeWarning } from './pwa-precache.mts'

type RuntimeCaching = NonNullable<NonNullable<VitePWAOptions['workbox']>['runtimeCaching']>[number]

import type { RootedApplicationManifest } from '../src/rooted-manifest.mts'

const imageCacheEntry: RuntimeCaching = {
	urlPattern: /\.(?:webp|avif|jpe?g|png|gif|svg)(?:\?.*)?$/i,
	handler: 'CacheFirst',
	options: {
		cacheName: 'images',
		expiration: {
			maxEntries: 60,
			maxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
		},
	},
}

/**
 * What the worker precaches. vite-plugin-pwa's default only takes scripts, stylesheets and HTML,
 * which leaves out the app's own data files, icons and fonts, so a page that needs one breaks offline.
 * Host config files and `routes.json` are build output too, but they're for the host,
 * and a host that doesn't serve them would fail the worker's install. `robots.txt`, `llms.txt` and the sitemaps are for crawlers, so they stay out as well.
 */
export const precacheGlobPatterns = [
	'**/*.{js,css,html,wasm,webmanifest}',
	'**/*.{json,svg,png,jpg,jpeg,gif,webp,avif,ico}',
	'**/*.{woff,woff2,ttf,otf}',
]
/**
 * What the worker leaves out, even when `precacheGlobPatterns` matches it.
 * An app's own `precache.exclude` is added to these.
 */
export const precacheGlobIgnores = [
	// Workbox's own default, which setting globIgnores replaces
	'**/node_modules/**/*',
	// The route table the server adapters read at startup, not something a page loads
	'routes.json',
	// Like Azure's staticwebapp.config.json
	'**/*.config.json',
]

/**
 * The web manifest, minus the icons: those depend on the Vite root, which nobody knows yet at this point,
 * so `pwaAssetsPlugin` fills them in from its `config` hook.
 */
export function buildWebManifest(manifest: RootedApplicationManifest): Partial<ManifestOptions> {
	return {
		theme_color: '#ffffff',
		background_color: '#f8faf2',
		display: 'standalone',
		...manifest.webManifest,
	}
}

export type PwaOptions = {
	manifest: RootedApplicationManifest
	webManifest: Partial<ManifestOptions>
	skipPwaGenerator: boolean
	minify: boolean
	runtimeCaching: RuntimeCaching[] | undefined
	workerScripts: string[] | undefined
	precache: RootedApplicationManifest['precache']
}
/**
 * The options handed to vite-plugin-pwa.
 * Split out from {@link pwaPreset} so the settings that decide how an update reaches the page can be asserted without booting Vite.
 */
export function pwaPresetOptions(
	{ manifest, webManifest, skipPwaGenerator, minify, runtimeCaching, workerScripts, precache }: PwaOptions,
): Partial<VitePWAOptions> {
	let warn = (message: string) => console.warn(message)

	return {
		// Utility for speeding up build times
		disable: skipPwaGenerator,
		// A new version never takes over the running page:
		// no `skipWaiting()`, no `clientsClaim()`, just the message listener workbox adds when skipWaiting is off.
		// So it activates when the browser lets it, once every window of the app is closed,
		// or when `applyUpdate` from `@rooted/pwa` sends that message.
		registerType: 'prompt',
		// rooted emits its own registration script, which also checks for updates while the app runs.
		// vite-plugin-pwa's `registerSW.js` only registers.
		injectRegister: false,
		filename: `worker.js`,
		minify,
		manifestFilename: `${manifest.webManifest.id}.webmanifest`,
		workbox: {
			sourcemap: !minify,
			navigateFallbackDenylist: [/\.\w+$/],
			globPatterns: [...precacheGlobPatterns, ...(precache?.include ?? [])],
			globIgnores: [...precacheGlobIgnores, ...(precache?.exclude ?? [])],
			runtimeCaching: [imageCacheEntry, ...(runtimeCaching ?? [])],
			// Workbox puts these at the very top of the worker, ahead of its own listeners.
			...(workerScripts && { importScripts: workerScripts }),
		},
		manifest: webManifest,
		integration: {
			// The adapter pre-renders the home page into `index.html`, workbox's default navigation fallback.
			// Serving that for every navigation would show the home page until the app boots, so use the adapter's plain shell instead.
			configureOptions(viteConfig, options) {
				warn = message => viteConfig.logger.warn(message)
				const appShell = findAppShell(viteConfig.plugins)
				if (appShell) options.workbox = { ...options.workbox, navigateFallback: appShell }
			},
			// The build output exists by now, so the globs can be fitted to it
			async beforeBuildServiceWorker(options) {
				const { tooLarge } = await fitPrecache(options.workbox, precacheGlobPatterns)
				const warning = tooLargeWarning(tooLarge)
				if (warning) warn(warning)
			},
		},
	}
}

export function pwaPreset(options: PwaOptions) {
	return VitePWA(pwaPresetOptions(options))
}
