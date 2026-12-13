// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { glob } from 'tinyglobby'
import { afterEach, describe, expect, test } from 'vitest'

import { staticAdapter } from '@rooted/adapter'

import { pwaPresetOptions } from '../plugins/pwa-preset.mts'

import type { RootedApplicationManifest } from '../src/rooted-manifest.mts'
import type { ResolvedConfig } from 'vite'
import type { VitePWAOptions } from 'vite-plugin-pwa'

function options(manifest: Partial<RootedApplicationManifest> = {}) {
	return pwaPresetOptions({
		manifest: { webManifest: { id: 'test-app' }, ...manifest } as RootedApplicationManifest,
		webManifest: { id: 'test-app' },
		skipPwaGenerator: false,
		minify: false,
		runtimeCaching: undefined,
		workerScripts: manifest.workerScripts,
		precache: manifest.precache,
	})
}

describe('pwaPresetOptions()', () => {
	test('leaves the running page alone, which autoUpdate did not', () => {
		// Act
		const preset = options()

		// Assert -- #331: autoUpdate makes workbox emit skipWaiting() and clientsClaim(),
		// so a new worker claimed the open document and its unvisited route chunks 404'd.
		expect(preset.registerType).toBe('prompt')
	})

	test('keeps vite-plugin-pwa from injecting its own registration', () => {
		// Act
		const preset = options()

		// Assert -- registerSW.js only registers.
		// rooted emits a script that also checks for updates while the app runs.
		expect(preset.injectRegister).toBe(false)
	})

	test('puts the user runtime caching after the built-in image rule', () => {
		// Arrange
		const apiCache = { urlPattern: /\/api\//, handler: 'NetworkFirst' as const }

		// Act
		const preset = pwaPresetOptions({
			manifest: { webManifest: { id: 'test-app' } } as RootedApplicationManifest,
			webManifest: { id: 'test-app' },
			skipPwaGenerator: false,
			minify: false,
			runtimeCaching: [apiCache],
			workerScripts: undefined,
			precache: undefined,
		})

		// Assert
		expect(preset.workbox?.runtimeCaching).toHaveLength(2)
		expect(preset.workbox?.runtimeCaching?.at(-1)).toBe(apiCache)
	})

	test('loads your own worker scripts through workbox, which puts them ahead of its own listeners', () => {
		// Act
		const preset = options({ workerScripts: ['my-worker-code.js'] })

		// Assert
		expect(preset.workbox?.importScripts).toEqual(['my-worker-code.js'])
	})

	test('adds no worker scripts when the app has none', () => {
		// Act
		const preset = options()

		// Assert
		expect(preset.workbox).not.toHaveProperty('importScripts')
	})

	test('falls back to the adapter\'s plain shell for navigations, not the pre-rendered home page', async () => {
		// Arrange
		const preset = options()
		const viteConfig = { plugins: staticAdapter({ name: 'test-adapter', fallbackFileName: 'shell.html' }) } as unknown as ResolvedConfig
		const userOptions: Partial<VitePWAOptions> = { ...preset }

		// Act
		await preset.integration?.configureOptions?.(viteConfig, userOptions)

		// Assert
		expect(userOptions.workbox?.navigateFallback).toBe('shell.html')
	})

	test('keeps workbox\'s own navigation fallback without an adapter', async () => {
		// Arrange
		const preset = options()
		const viteConfig = { plugins: [] } as unknown as ResolvedConfig
		const userOptions: Partial<VitePWAOptions> = { ...preset }

		// Act
		await preset.integration?.configureOptions?.(viteConfig, userOptions)

		// Assert
		expect(userOptions.workbox).not.toHaveProperty('navigateFallback')
	})
})

describe('precache', () => {
	let outputDirectory: string | undefined

	afterEach(async () => {
		if (outputDirectory) await rm(outputDirectory, { recursive: true, force: true })
		outputDirectory = undefined
	})

	// What workbox would glob from the build output with the preset's patterns
	async function precached(files: string[], precache?: RootedApplicationManifest['precache']) {
		outputDirectory = await mkdtemp(path.join(tmpdir(), 'rooted-precache-'))
		for (const file of files) {
			await mkdir(path.dirname(path.join(outputDirectory, file)), { recursive: true })
			await writeFile(path.join(outputDirectory, file), '')
		}
		const { workbox } = options({ precache })
		return (await glob(workbox?.globPatterns ?? [], { cwd: outputDirectory, ignore: workbox?.globIgnores })).toSorted()
	}

	test('takes the data files, images and fonts the build emits, not only scripts and pages', async () => {
		// Act
		const files = await precached([
			'index.html',
			'assets/app.js',
			'assets/app.css',
			'beans.json',
			'icon.svg',
			'pwa-512x512.png',
			'assets/serif.woff2',
			'test-app.webmanifest',
		])

		// Assert -- #583: the default only took js, css and html, so a route fetching beans.json broke offline
		expect(files).toEqual([
			'assets/app.css',
			'assets/app.js',
			'assets/serif.woff2',
			'beans.json',
			'icon.svg',
			'index.html',
			'pwa-512x512.png',
			'test-app.webmanifest',
		])
	})

	test('leaves out files meant for the host or for crawlers', async () => {
		// Act
		const files = await precached([
			'index.html',
			'routes.json',
			'staticwebapp.config.json',
			'robots.txt',
			'llms.txt',
			'sitemap.xml',
			'assets/app.js.map',
		])

		// Assert
		expect(files).toEqual(['index.html'])
	})

	test('adds the app\'s own include and exclude globs to the defaults', async () => {
		// Act
		const files = await precached(['index.html', 'sounds/ding.mp3', 'photos/big.jpg', 'beans.json'], {
			include: ['**/*.mp3'],
			exclude: ['photos/**'],
		})

		// Assert
		expect(files).toEqual(['beans.json', 'index.html', 'sounds/ding.mp3'])
	})
})
