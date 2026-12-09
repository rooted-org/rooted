import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, test, expect } from 'vitest'

import { seoPlugin } from '../plugins/seo.mts'

import type { SeoApi } from '../plugins/seo-api.mts'
import type { SeoOptions } from '../plugins/seo.mts'
import type { ResolvedConfig } from 'vite'

const shell = '<html><head><title>x</title>\n</head><body></body></html>'

let root: string

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'rooted-seo-route-html-'))
})

afterEach(async () => {
	await rm(root, { recursive: true, force: true })
})

type ConfiguredPlugin = {
	api: SeoApi
	configResolved(config: Partial<ResolvedConfig>): void
}

/** The parts of a resolved config the plugin reads, with `root` as the project. */
function resolvedConfig(base = '/'): Partial<ResolvedConfig> {
	return { base, root, publicDir: path.join(root, 'public'), build: { outDir: 'dist' } as ResolvedConfig['build'] }
}

function api(): SeoApi {
	const plugin = seoPlugin('https://example.com/', { name: 'Recipes', description: 'All the recipes' }, undefined) as unknown as ConfiguredPlugin
	plugin.configResolved(resolvedConfig())
	return plugin.api
}

function apiUnderBase(options: SeoOptions | undefined): SeoApi {
	const plugin = seoPlugin('https://username.github.io/my-app/', {}, options) as unknown as ConfiguredPlugin
	plugin.configResolved(resolvedConfig('/my-app/'))
	return plugin.api
}

describe('injectRouteHtml()', () => {
	test('adds the site\'s WebSite JSON-LD to a route page', () => {
		// Act
		const result = api().injectRouteHtml(shell, '/about/')

		// Assert
		expect(result).toContain('"@type": "WebSite"')
		expect(result).toContain('"name": "Recipes"')
	})

	test('points the canonical at the route, not the root', () => {
		// Act
		const result = api().injectRouteHtml(shell, '/about/')

		// Assert
		expect(result).toContain('<link rel="canonical" href="https://example.com/about/" />')
		expect(result.match(/rel="canonical"/g)).toHaveLength(1)
	})

	test('resolves a route\'s og:image against the deployment URL, base included', () => {
		// Arrange
		const seoApi = apiUnderBase(undefined)
		seoApi.addRouteSeoProvider(() => ({ image: '/og/about.png' }))

		// Act
		const result = seoApi.injectRouteHtml(shell, '/about/')

		// Assert
		expect(result).toContain('<meta property="og:image" content="https://username.github.io/my-app/og/about.png" />')
	})

	test('resolves defaultOgImage against the deployment URL, base included', () => {
		// Arrange
		const seoApi = apiUnderBase({ defaultOgImage: '/og/site.png' })

		// Act
		const result = seoApi.injectRouteHtml(shell, '/about/')

		// Assert
		expect(result).toContain('<meta property="og:image" content="https://username.github.io/my-app/og/site.png" />')
	})
})

describe('injectRootHtml()', () => {
	test('resolves defaultOgImage against the deployment URL, base included', () => {
		// Arrange
		const seoApi = apiUnderBase({ defaultOgImage: '/og/site.png' })

		// Act
		const result = seoApi.injectRootHtml(shell)

		// Assert
		expect(result).toContain('<meta property="og:image" content="https://username.github.io/my-app/og/site.png" />')
	})
})

describe('og:image fallback', () => {
	async function writeIcon(directory: string) {
		await mkdir(path.join(root, directory), { recursive: true })
		await writeFile(path.join(root, directory, 'pwa-512x512.png'), '', 'utf8')
	}

	test('points at the app icon when the build output has one', async () => {
		// Arrange
		await writeIcon('dist')

		// Act
		const result = api().injectRouteHtml(shell, '/about/')

		// Assert
		expect(result).toContain('<meta property="og:image" content="https://example.com/pwa-512x512.png" />')
	})

	test('points at the app icon when public/ has one', async () => {
		// Arrange
		await writeIcon('public')

		// Act
		const result = api().injectRootHtml(shell)

		// Assert
		expect(result).toContain('<meta property="og:image" content="https://example.com/pwa-512x512.png" />')
	})

	test('leaves og:image out when the app has no icon', () => {
		// Act
		const result = api().injectRouteHtml(shell, '/about/')

		// Assert
		expect(result).not.toContain('og:image')
	})
})
