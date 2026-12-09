import { describe, test, expect } from 'vitest'

import { seoPlugin } from '../plugins/seo.mts'

import type { SeoApi } from '../plugins/seo-api.mts'
import type { SeoOptions } from '../plugins/seo.mts'
import type { ResolvedConfig } from 'vite'

const shell = '<html><head><title>x</title>\n</head><body></body></html>'

function api(): SeoApi {
	return (seoPlugin('https://example.com/', { name: 'Recipes', description: 'All the recipes' }, undefined) as unknown as { api: SeoApi }).api
}

function apiUnderBase(options: SeoOptions | undefined): SeoApi {
	const plugin = seoPlugin('https://username.github.io/my-app/', {}, options) as unknown as {
		api: SeoApi
		configResolved(config: Partial<ResolvedConfig>): void
	}
	plugin.configResolved({ base: '/my-app/' })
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
