// @vitest-environment node
import { EventEmitter } from 'node:events'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { generateRouteManifest } from '../plugins/manifest.mts'

import type { ResolvedConfig, ViteDevServer } from 'vite'

let root: string

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'rooted-manifest-'))
})

afterEach(async () => {
	await rm(root, { recursive: true, force: true })
})

describe('generateRouteManifest()', () => {
	test('picks up a route file added while the dev server runs', async () => {
		// Arrange
		// The manifest only collects the exports, so a plain object stands in for a route and keeps the files import-free.
		await writeRouteFile('first/_routes.mts', 'export const FirstRoute = { pattern: \'/first/\' }')
		const plugin = generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' })
		const server = fakeServer()
		await start(plugin, server)
		const added = await writeRouteFile('second/_routes.mts', 'export const SecondRoute = { pattern: \'/second/\' }')

		// Act
		server.watcher.emit('add', added)
		await vi.waitFor(() => expect(server.hot.send).toHaveBeenCalled())

		// Assert
		expect(plugin.api?.routes).toEqual([{ pattern: '/first/' }, { pattern: '/second/' }])
	})

	test('drops a route file removed while the dev server runs', async () => {
		// Arrange
		await writeRouteFile('first/_routes.mts', 'export const FirstRoute = { pattern: \'/first/\' }')
		const removed = await writeRouteFile('second/_routes.mts', 'export const SecondRoute = { pattern: \'/second/\' }')
		const plugin = generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' })
		const server = fakeServer()
		await start(plugin, server)
		await rm(removed)

		// Act
		server.watcher.emit('unlink', removed)
		await vi.waitFor(() => expect(server.hot.send).toHaveBeenCalled())

		// Assert
		expect(plugin.api?.routes).toEqual([{ pattern: '/first/' }])
	})

	test('picks up a route added to an existing route file while the dev server runs', async () => {
		// Arrange
		const edited = await writeRouteFile('first/_routes.mts', 'export const FirstRoute = { pattern: \'/first/\' }')
		const plugin = generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' })
		const server = fakeServer()
		await start(plugin, server)
		await writeRouteFile('first/_routes.mts', [
			'export const FirstRoute = { pattern: \'/first/\' }',
			'export const ProbeRoute = { pattern: \'/probe/\' }',
		].join('\n'))

		// Act
		server.watcher.emit('change', edited)

		// Assert
		await vi.waitFor(() => expect(plugin.api?.routes).toEqual([{ pattern: '/first/' }, { pattern: '/probe/' }]))
	})

	test('picks up a route renamed in place while the dev server runs', async () => {
		// Arrange
		const edited = await writeRouteFile('first/_routes.mts', 'export const FirstRoute = { pattern: \'/first/\' }')
		const plugin = generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' })
		const server = fakeServer()
		await start(plugin, server)
		await writeRouteFile('first/_routes.mts', 'export const FirstRoute = { pattern: \'/renamed/\' }')

		// Act
		server.watcher.emit('change', edited)

		// Assert
		await vi.waitFor(() => expect(plugin.api?.routes).toEqual([{ pattern: '/renamed/' }]))
	})

	test('leaves the manifest alone when some other file changes', async () => {
		// Arrange
		await writeRouteFile('first/_routes.mts', 'export const FirstRoute = { pattern: \'/first/\' }')
		const plugin = generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' })
		const server = fakeServer()
		await start(plugin, server)
		const routesBefore = plugin.api?.routes
		const other = await writeRouteFile('first/page.mts', 'export const page = 1')

		// Act
		server.watcher.emit('change', other)
		await new Promise(resolve => setTimeout(resolve, 50))

		// Assert
		expect(plugin.api?.routes).toBe(routesBefore)
	})

	test('keeps the last good routes when an edited route file fails to load', async () => {
		// Arrange
		const edited = await writeRouteFile('first/_routes.mts', 'export const FirstRoute = { pattern: \'/first/\' }')
		const plugin = generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' })
		const server = fakeServer()
		const logger = await start(plugin, server)
		await writeRouteFile('first/_routes.mts', 'export const FirstRoute = { pattern: ')

		// Act
		server.watcher.emit('change', edited)

		// Assert
		await vi.waitFor(() => expect(logger.error).toHaveBeenCalled())
		expect(plugin.api?.routes).toEqual([{ pattern: '/first/' }])
	})

	test('names the route file whose imports fail at module scope', async () => {
		// Arrange
		await writeRouteFile('first/_routes.mts', 'export const FirstRoute = { pattern: \'/first/\' }')
		await writeRouteFile('_shared/library.mts', 'export const library = await fetch(\'/boards.json\')')
		await writeRouteFile('second/_routes.mts', [
			'import { library } from \'../_shared/library.mts\'',
			'export const SecondRoute = { pattern: \'/second/\', library }',
		].join('\n'))
		const plugin = generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' })

		// Act
		const starting = start(plugin, fakeServer())

		// Assert
		await expect(starting).rejects.toThrow(/src\/second\/_routes\.mts: TypeError: Failed to parse URL from \/boards\.json/)
		await expect(starting).rejects.toThrow(/run in Node when the route manifest is built/)
	})

	test('leaves out the route files that load fine on their own', async () => {
		// Arrange
		await writeRouteFile('first/_routes.mts', 'export const FirstRoute = { pattern: \'/first/\' }')
		await writeRouteFile('second/_routes.mts', 'throw new Error(\'boom\')\nexport const SecondRoute = { pattern: \'/second/\' }')
		const plugin = generateRouteManifest({ glob: './src/**/_routes.mts', routeManifestPath: './src/_routes.g.mts' })

		// Act
		const starting = start(plugin, fakeServer())

		// Assert
		await expect(starting).rejects.toThrow(/^Couldn't read the routes from:\n- src\/second\/_routes\.mts: Error: boom\n\n/)
	})
})

async function writeRouteFile(relativePath: string, source: string) {
	const filePath = path.join(root, 'src', relativePath)
	await mkdir(path.dirname(filePath), { recursive: true })
	await writeFile(filePath, source, 'utf8')
	return filePath
}

function fakeServer() {
	return {
		watcher: new EventEmitter(),
		moduleGraph: { getModuleById: () => undefined },
		hot: { send: vi.fn() },
	}
}

async function start(plugin: ReturnType<typeof generateRouteManifest>, server: ReturnType<typeof fakeServer>) {
	const configResolved = plugin.configResolved as (config: ResolvedConfig) => void
	const buildStart = plugin.buildStart as () => Promise<void>
	const configureServer = plugin.configureServer as (server: ViteDevServer) => void

	const logger = { error: vi.fn() }

	configResolved({ root, logger } as unknown as ResolvedConfig)
	await buildStart()
	configureServer(server as unknown as ViteDevServer)

	return logger
}
