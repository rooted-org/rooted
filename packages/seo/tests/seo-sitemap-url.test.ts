// @vitest-environment node
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, test } from 'vitest'

import { seoPlugin } from '../plugins/seo.mts'

import type { SeoApi } from '../plugins/seo-api.mts'
import type { Plugin, ResolvedConfig } from 'vite'

const deploymentUrl = 'https://example.com/'

let root: string

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'rooted-seo-sitemap-url-'))
})

afterEach(async () => {
	await rm(root, { recursive: true, force: true })
})

/** A resolved seo plugin's api, in an empty project, so there are no home route files to give the root a sitemap entry. */
function api(url: string | undefined): SeoApi {
	const plugin = seoPlugin(url, {}, undefined) as Omit<Plugin, 'configResolved'> & {
		api: SeoApi
		configResolved: (config: ResolvedConfig) => void
	}
	plugin.configResolved({ root, base: '/', build: { outDir: path.join(root, 'dist') } } as unknown as ResolvedConfig)
	return plugin.api
}

describe('getSitemapUrl()', () => {
	test('is undefined when there are no pages, because no sitemap.xml gets written', async () => {
		// Arrange
		const seo = api(deploymentUrl)

		// Act
		const url = await seo.getSitemapUrl()

		// Assert
		expect(url).toBeUndefined()
	})

	test('is undefined when every page is marked noIndex', async () => {
		// Arrange -- a noindex page in the sitemap gets flagged by search engines
		const seo = api(deploymentUrl)
		seo.addPageProvider(async () => [{ path: '/brew/' }])
		seo.addRouteSeoProvider(staticPath => staticPath === '/brew/' ? { noIndex: true } : undefined)

		// Act
		const url = await seo.getSitemapUrl()

		// Assert
		expect(url).toBeUndefined()
	})

	test('is undefined when every page is left out of the sitemap', async () => {
		// Arrange
		const seo = api(deploymentUrl)
		seo.addPageProvider(async () => [{ path: '/about/', excludeFromSitemap: true }])

		// Act
		const url = await seo.getSitemapUrl()

		// Assert
		expect(url).toBeUndefined()
	})

	test('points at sitemap.xml when there are pages to list', async () => {
		// Arrange
		const seo = api(deploymentUrl)
		seo.addPageProvider(async () => [{ path: '/about/' }])

		// Act
		const url = await seo.getSitemapUrl()

		// Assert
		expect(url).toBe('https://example.com/sitemap.xml')
	})

	test('points at sitemap-index.xml when an additional sitemap is registered', async () => {
		// Arrange
		const seo = api(deploymentUrl)
		seo.addSitemap({ name: 'icons', entries: [{ loc: 'https://example.com/icon.png' }] })

		// Act
		const url = await seo.getSitemapUrl()

		// Assert
		expect(url).toBe('https://example.com/sitemap-index.xml')
	})

	test('is undefined without a deployment URL, since robots.txt needs an absolute one', async () => {
		// Arrange
		const seo = api(undefined)
		seo.addPageProvider(async () => [{ path: '/about/' }])

		// Act
		const url = await seo.getSitemapUrl()

		// Assert
		expect(url).toBeUndefined()
	})
})
