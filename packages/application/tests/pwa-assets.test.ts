// @vitest-environment node
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { pwaAssetsPlugin } from '../plugins/pwa-assets.mts'

import type { ConfigEnv, Plugin, ResolvedConfig, UserConfig } from 'vite'
import type { ManifestOptions } from 'vite-plugin-pwa'

const squareSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#0a0"/></svg>'

let root: string

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'rooted-pwa-assets-'))
})

afterEach(async () => {
	await rm(root, { recursive: true, force: true })
})

async function writeDefaultIcon() {
	await mkdir(path.join(root, 'public'), { recursive: true })
	await writeFile(path.join(root, 'public', 'icon.svg'), squareSvg, 'utf8')
}

type Hooks = Plugin & {
	config: (config: UserConfig, environment: ConfigEnv) => void
	configResolved: (config: ResolvedConfig) => void
	buildStart: () => Promise<void>
	generateBundle: () => Promise<void>
}

/** Drives the plugin's hooks the way Vite would, without booting Vite. */
function build(options: { skip?: boolean, icon?: string, webManifest?: Partial<ManifestOptions>, config?: UserConfig } = {}) {
	const { skip = false, icon, webManifest = {}, config = { root } } = options
	const warn = vi.fn()

	const plugin = pwaAssetsPlugin({ webManifest, icon, skip, deploymentUrl: undefined }) as Hooks
	plugin.config.call(plugin, config, { command: 'build', mode: 'production' })
	plugin.configResolved.call(plugin, {
		root,
		base: '/',
		publicDir: path.join(root, 'public'),
		plugins: [],
		logger: { info: vi.fn(), warn },
	} as unknown as ResolvedConfig)

	/** Runs `generateBundle` and returns the names of the files it emitted. */
	async function emitted() {
		const emitFile = vi.fn()
		await plugin.generateBundle.call({ emitFile } as unknown as Plugin)
		return emitFile.mock.calls.map(([file]) => (file as { fileName: string }).fileName)
	}

	return { warn, webManifest, start: () => plugin.buildStart.call(plugin), emitted }
}

describe('pwaAssetsPlugin()', () => {
	test('lists the generated icons when public/icon.svg sits under the vite project root', async () => {
		// Arrange
		await writeDefaultIcon()

		// Act
		const { webManifest } = build()

		// Assert -- the working directory during a test run is the repo root, so
		// finding the icon at all proves config.root was used
		expect(path.resolve(process.cwd(), 'public/icon.svg')).not.toBe(path.join(root, 'public', 'icon.svg'))
		expect(webManifest.icons?.map(icon => icon.src)).toEqual([
			'pwa-64x64.png',
			'pwa-192x192.png',
			'pwa-512x512.png',
			'maskable-icon-512x512.png',
		])
	})

	test('lists no icons when the root has no icon to generate from', () => {
		// Act
		const { webManifest } = build()

		// Assert
		expect(webManifest.icons).toEqual([])
	})

	test('reads the working directory when the config has no root, the way vite does', () => {
		// Act
		const { webManifest } = build({ config: {} })

		// Assert -- the repo root has no public/icon.svg
		expect(webManifest.icons).toEqual([])
	})

	test('leaves icons the application configured alone', async () => {
		// Arrange
		await writeDefaultIcon()

		// Act
		const { webManifest } = build({ webManifest: { icons: [{ src: 'mine.png', sizes: '48x48' }] } })

		// Assert
		expect(webManifest.icons).toEqual([{ src: 'mine.png', sizes: '48x48' }])
	})

	test('stays out of the manifest when the generator is turned off', async () => {
		// Arrange
		await writeDefaultIcon()

		// Act
		const { webManifest } = build({ skip: true })

		// Assert -- --no-pwa writes no manifest at all
		expect(webManifest.icons).toBeUndefined()
	})

	test('warns which directory it looked in when there is no icon to generate from', async () => {
		// Arrange
		const { warn, start } = build()

		// Act
		await start()

		// Assert -- the silent no-op in #316 is what made this hard to spot
		expect(warn).toHaveBeenCalledTimes(1)
		expect(warn.mock.calls[0][0]).toContain('public/icon.svg')
		expect(warn.mock.calls[0][0]).toContain(root)
	})

	test('says nothing when the generator is turned off', async () => {
		// Arrange
		const { warn, start } = build({ skip: true })

		// Act
		await start()

		// Assert
		expect(warn).not.toHaveBeenCalled()
	})

	test('emits the icons into the build output, not into public/', async () => {
		// Arrange
		await writeDefaultIcon()
		const { warn, start, emitted } = build()
		await start()

		// Act
		const files = await emitted()

		// Assert
		expect(warn).not.toHaveBeenCalled()
		expect(files).toEqual(expect.arrayContaining(['pwa-512x512.png', 'maskable-icon-512x512.png', 'apple-touch-icon-180x180.png']))
		expect(await readdir(path.join(root, 'public'))).toEqual(['icon.svg'])
	})

	test('leaves an icon that public/ already has alone', async () => {
		// Arrange
		await writeDefaultIcon()
		await writeFile(path.join(root, 'public', 'pwa-512x512.png'), '', 'utf8')
		const { start, emitted } = build()
		await start()

		// Act
		const files = await emitted()

		// Assert
		expect(files).not.toContain('pwa-512x512.png')
		expect(files).toContain('pwa-192x192.png')
	})

	test('generates from the icon the manifest names, outside public/', async () => {
		// Arrange
		await mkdir(path.join(root, 'assets'))
		await writeFile(path.join(root, 'assets', 'logo.svg'), squareSvg, 'utf8')
		const { webManifest, start, emitted } = build({ icon: 'assets/logo.svg' })
		await start()

		// Act
		const files = await emitted()

		// Assert
		expect(webManifest.icons?.map(icon => icon.src)).toContain('pwa-512x512.png')
		expect(files).toContain('pwa-512x512.png')
		expect(await readdir(path.join(root, 'assets'))).toEqual(['logo.svg'])
	})

	test('warns with the configured path when the manifest names an icon that is not there', async () => {
		// Arrange
		const { warn, start } = build({ icon: 'assets/missing.svg' })

		// Act
		await start()

		// Assert
		expect(warn).toHaveBeenCalledTimes(1)
		expect(warn.mock.calls[0][0]).toContain('assets/missing.svg')
	})
})
