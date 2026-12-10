// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { pwaAssetsServePlugin as pwaAssetsDevelopmentPlugin } from '../plugins/pwa-assets.serve.mts'

import type { Connect, ViteDevServer } from 'vite'

const squareSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#0a0"/></svg>'
const pngSignature = [0x89, 0x50, 0x4e, 0x47]

let root: string

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'rooted-pwa-assets-serve-'))
	await mkdir(path.join(root, 'public'), { recursive: true })
})

afterEach(async () => {
	await rm(root, { recursive: true, force: true })
})

/** Starts the plugin against a stand-in dev server and returns a way to send it a request. */
function devServer(options: { base?: string, icon?: string } = {}) {
	const { base = '/', icon } = options
	let middleware: Connect.NextHandleFunction | undefined
	const server = {
		config: { root, base, publicDir: path.join(root, 'public') },
		watcher: { on: vi.fn() },
		middlewares: { use: (handler: Connect.NextHandleFunction) => { middleware = handler } },
	}
	const hook = pwaAssetsDevelopmentPlugin({ icon }).configureServer as (server: ViteDevServer) => void
	hook(server as unknown as ViteDevServer)

	return async function request(url: string) {
		const headers = new Map<string, string>()
		let body: Uint8Array | undefined
		let passedOn = false
		await new Promise<void>((resolve, reject) => {
			const response = {
				setHeader: (name: string, value: string) => headers.set(name, value),
				end: (chunk: Uint8Array) => {
					body = chunk
					resolve()
				},
			}
			const next = (error?: unknown) => {
				passedOn = true
				if (error) reject(error as Error)
				else resolve()
			}
			void middleware?.({ url } as Connect.IncomingMessage, response as never, next)
		})
		return { headers, body, passedOn }
	}
}

describe('pwaAssetsServePlugin()', () => {
	test('serves an icon generated from public/icon.svg', async () => {
		// Arrange
		await writeFile(path.join(root, 'public', 'icon.svg'), squareSvg, 'utf8')
		const request = devServer()

		// Act
		const { headers, body } = await request('/pwa-512x512.png')

		// Assert
		expect(headers.get('Content-Type')).toBe('image/png')
		expect([...body?.subarray(0, 4) ?? []]).toEqual(pngSignature)
	})

	test('serves the icons under the vite base', async () => {
		// Arrange
		await writeFile(path.join(root, 'public', 'icon.svg'), squareSvg, 'utf8')
		const request = devServer({ base: '/my-app/' })

		// Act
		const { body } = await request('/my-app/apple-touch-icon-180x180.png?v=1')

		// Assert
		expect([...body?.subarray(0, 4) ?? []]).toEqual(pngSignature)
	})

	test('generates from the icon the manifest names', async () => {
		// Arrange
		await mkdir(path.join(root, 'assets'))
		await writeFile(path.join(root, 'assets', 'logo.svg'), squareSvg, 'utf8')
		const request = devServer({ icon: 'assets/logo.svg' })

		// Act
		const { body } = await request('/pwa-192x192.png')

		// Assert
		expect([...body?.subarray(0, 4) ?? []]).toEqual(pngSignature)
	})

	test('leaves an icon that public/ already has to vite', async () => {
		// Arrange
		await writeFile(path.join(root, 'public', 'icon.svg'), squareSvg, 'utf8')
		await writeFile(path.join(root, 'public', 'pwa-512x512.png'), 'hand-made', 'utf8')
		const request = devServer()

		// Act
		const { passedOn } = await request('/pwa-512x512.png')

		// Assert
		expect(passedOn).toBe(true)
	})

	test('passes on a png it does not generate', async () => {
		// Arrange
		await writeFile(path.join(root, 'public', 'icon.svg'), squareSvg, 'utf8')
		const request = devServer()

		// Act
		const { passedOn } = await request('/photos/pwa-512x512.png')

		// Assert
		expect(passedOn).toBe(true)
	})

	test('passes on when there is no icon to generate from', async () => {
		// Arrange
		const request = devServer()

		// Act
		const { passedOn } = await request('/pwa-512x512.png')

		// Assert
		expect(passedOn).toBe(true)
	})
})
