// @vitest-environment node
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { inflateSync } from 'node:zlib'

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { pwaAssetsPlugin } from '../plugins/pwa-assets.mts'

import type { ConfigEnv, Plugin, ResolvedConfig, UserConfig } from 'vite'
import type { ManifestOptions } from 'vite-plugin-pwa'

const squareSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#0a0"/></svg>'
const redSquareSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#f00"/></svg>'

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

async function writeMaskableIcon(name = 'maskable-icon.svg') {
	await mkdir(path.join(root, 'public'), { recursive: true })
	await writeFile(path.join(root, 'public', name), redSquareSvg, 'utf8')
}

/**
 * The colour of a PNG's top-left pixel, as `#rrggbb`. That pixel is padding on a padded icon.
 *
 * Whatever filter a PNG's first row uses, its first pixel is stored as it is,
 * so this only has to inflate the image data and read past the filter byte.
 */
function cornerColour(png: Uint8Array): string {
	const buffer = Buffer.from(png)
	const chunks = new Map<string, Buffer[]>()
	for (let offset = 8; offset < buffer.length;) {
		const length = buffer.readUInt32BE(offset)
		const type = buffer.toString('latin1', offset + 4, offset + 8)
		chunks.set(type, [...chunks.get(type) ?? [], buffer.subarray(offset + 8, offset + 8 + length)])
		offset += length + 12
	}

	const [header] = chunks.get('IHDR') ?? []
	const pixels = inflateSync(Buffer.concat(chunks.get('IDAT') ?? []))
	// Colour type 3 is a palette image: the pixel is an index into PLTE.
	const [red, green, blue] = header[9] === 3
		? chunks.get('PLTE')![0].subarray(pixels[1] * 3, pixels[1] * 3 + 3)
		: pixels.subarray(1, 4)

	return `#${[red, green, blue].map(channel => channel.toString(16).padStart(2, '0')).join('')}`
}

type Hooks = Plugin & {
	config: (config: UserConfig, environment: ConfigEnv) => void
	configResolved: (config: ResolvedConfig) => void
	buildStart: () => Promise<void>
	generateBundle: () => Promise<void>
}

/** Drives the plugin's hooks the way Vite would, without booting Vite. */
function build(options: { skip?: boolean, icon?: string, maskableIcon?: string, webManifest?: Partial<ManifestOptions>, config?: UserConfig } = {}) {
	const { skip = false, icon, maskableIcon, webManifest = {}, config = { root } } = options
	const warn = vi.fn()

	const plugin = pwaAssetsPlugin({ webManifest, icon, maskableIcon, skip, deploymentUrl: undefined }) as Hooks
	plugin.config.call(plugin, config, { command: 'build', mode: 'production' })
	plugin.configResolved.call(plugin, {
		root,
		base: '/',
		publicDir: path.join(root, 'public'),
		plugins: [],
		logger: { info: vi.fn(), warn },
	} as unknown as ResolvedConfig)

	/** Runs `generateBundle` and returns the files it emitted, by name. */
	async function emittedFiles() {
		const emitFile = vi.fn()
		await plugin.generateBundle.call({ emitFile } as unknown as Plugin)
		const files = emitFile.mock.calls.map(([file]) => file as { fileName: string, source: Uint8Array })
		return new Map(files.map(file => [file.fileName, file.source]))
	}

	/** Runs `generateBundle` and returns the names of the files it emitted. */
	async function emitted() {
		return [...(await emittedFiles()).keys()]
	}

	return { warn, webManifest, start: () => plugin.buildStart.call(plugin), emitted, emittedFiles }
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

	test('pads the maskable and Apple icons with the background colour, not white', async () => {
		// Arrange
		await writeDefaultIcon()
		const { start, emittedFiles } = build({ webManifest: { background_color: '#123456' } })
		await start()

		// Act
		const files = await emittedFiles()

		// Assert
		expect(cornerColour(files.get('maskable-icon-512x512.png')!)).toBe('#123456')
		expect(cornerColour(files.get('apple-touch-icon-180x180.png')!)).toBe('#123456')
	})

	test('keeps the transparent icons transparent', async () => {
		// Arrange
		await writeDefaultIcon()
		const { start, emittedFiles } = build({ webManifest: { background_color: '#123456' } })
		await start()

		// Act
		const files = await emittedFiles()

		// Assert
		expect(cornerColour(files.get('pwa-512x512.png')!)).not.toBe('#123456')
	})

	test('draws the maskable and Apple icons from public/maskable-icon.svg without padding', async () => {
		// Arrange
		await writeDefaultIcon()
		await writeMaskableIcon()
		const { start, emittedFiles } = build({ webManifest: { background_color: '#123456' } })
		await start()

		// Act
		const files = await emittedFiles()

		// Assert
		expect(cornerColour(files.get('maskable-icon-512x512.png')!)).toBe('#ff0000')
		expect(cornerColour(files.get('apple-touch-icon-180x180.png')!)).toBe('#ff0000')
		expect(cornerColour(files.get('pwa-512x512.png')!)).not.toBe('#ff0000')
	})

	test('draws the maskable and Apple icons from the maskable icon the manifest names', async () => {
		// Arrange
		await writeDefaultIcon()
		await writeMaskableIcon('full-bleed.svg')
		const { start, emittedFiles } = build({ maskableIcon: 'public/full-bleed.svg' })
		await start()

		// Act
		const files = await emittedFiles()

		// Assert
		expect(cornerColour(files.get('maskable-icon-512x512.png')!)).toBe('#ff0000')
	})

	test('warns and pads the regular icon when the maskable icon the manifest names is not there', async () => {
		// Arrange
		await writeDefaultIcon()
		const { warn, start } = build({ maskableIcon: 'assets/missing.svg' })

		// Act
		await start()

		// Assert
		expect(warn).toHaveBeenCalledTimes(1)
		expect(warn.mock.calls[0][0]).toContain('assets/missing.svg')
	})
})
