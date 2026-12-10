// @vitest-environment node
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, test } from 'vitest'

import { llmsTxtPlugin } from '../plugins/llms-txt.mts'
import { seoPluginName } from '../plugins/plugin-names.mts'

import type { PageSeoMetadata, SeoApi } from '../plugins/seo-api.mts'
import type { Plugin, ResolvedConfig } from 'vite'

type BuildHooks = {
	configResolved: (config: ResolvedConfig) => void
	closeBundle: () => Promise<void>
}

const deploymentUrl = 'https://recipes.example.com/'

/** Stands in for the seo plugin, with a home page as the only page. */
function seoPluginWith(getPageSeo: SeoApi['getPageSeo']) {
	return {
		name: seoPluginName,
		api: {
			prepare: async () => {},
			getPages: async () => [{ path: '/' }],
			getPageSeo,
		} as Partial<SeoApi>,
	}
}

const seoPlugin = seoPluginWith(() => ({ title: 'Home' }))

let root: string

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'rooted-seo-llms-txt-'))
	await mkdir(path.join(root, 'dist'))
})

afterEach(async () => {
	await rm(root, { recursive: true, force: true })
})

/** Runs the plugin's build hooks and returns the `llms.txt` it wrote. */
async function buildLlmsTxt(plugin: Plugin, seo = seoPlugin) {
	const hooks = plugin as Omit<Plugin, keyof BuildHooks> & BuildHooks
	hooks.configResolved({
		root,
		base: '/',
		build: { outDir: path.join(root, 'dist') },
		plugins: [seo, plugin],
	} as unknown as ResolvedConfig)
	await hooks.closeBundle()
	return readFile(path.join(root, 'dist', 'llms.txt'), 'utf8')
}

describe('llmsTxtPlugin()', () => {
	test('starts with the web manifest name as the H1', async () => {
		// Arrange
		const plugin = llmsTxtPlugin(deploymentUrl, { name: 'Recipe book' }, undefined)

		// Act
		const llmsTxt = await buildLlmsTxt(plugin)

		// Assert
		expect(llmsTxt.split('\n')[0]).toBe('# Recipe book')
	})

	test('uses the deployment hostname as the H1 when the web manifest has no name', async () => {
		// Arrange
		const plugin = llmsTxtPlugin(deploymentUrl, {}, undefined)

		// Act
		const llmsTxt = await buildLlmsTxt(plugin)

		// Assert
		expect(llmsTxt.split('\n')[0]).toBe('# recipes.example.com')
	})

	test('uses the web manifest id as the H1 when there is no name or deployment url', async () => {
		// Arrange
		const plugin = llmsTxtPlugin(undefined, { id: 'recipe-book' }, undefined)

		// Act
		const llmsTxt = await buildLlmsTxt(plugin)

		// Assert
		expect(llmsTxt.split('\n')[0]).toBe('# recipe-book')
	})

	test('puts the web manifest description under the H1 as a summary', async () => {
		// Arrange
		const plugin = llmsTxtPlugin(deploymentUrl, { name: 'Recipe book', description: 'Recipes by category.' }, undefined)

		// Act
		const llmsTxt = await buildLlmsTxt(plugin)

		// Assert
		expect(llmsTxt).toMatch(/^# Recipe book\n\n> Recipes by category\.\n\n## Pages\n/)
	})

	test('replaces the description summary with the intro when one is set', async () => {
		// Arrange
		const plugin = llmsTxtPlugin(
			deploymentUrl,
			{ name: 'Recipe book', description: 'Recipes by category.' },
			{ intro: 'Browse by category or search by ingredient.' },
		)

		// Act
		const llmsTxt = await buildLlmsTxt(plugin)

		// Assert
		expect(llmsTxt).toMatch(/^# Recipe book\n\nBrowse by category or search by ingredient\.\n\n## Pages\n/)
	})
})

describe('llmsTxtPlugin() home page', () => {
	test('lists the home page with the title and description from index.html', async () => {
		// Arrange
		await writeFile(path.join(root, 'index.html'), '<head><title>Recipes</title><meta name="description" content="All of them"></head>', 'utf8')
		const plugin = llmsTxtPlugin(deploymentUrl, { name: 'Recipe book' }, undefined)

		// Act
		const llmsTxt = await buildLlmsTxt(plugin, seoPluginWith(() => undefined))

		// Assert
		expect(llmsTxt).toContain('- [Recipes](https://recipes.example.com/): All of them')
	})

	test('prefers a seo title registered for the home page over index.html', async () => {
		// Arrange
		await writeFile(path.join(root, 'index.html'), '<head><title>Recipes</title></head>', 'utf8')
		const plugin = llmsTxtPlugin(deploymentUrl, { name: 'Recipe book' }, undefined)

		// Act
		const llmsTxt = await buildLlmsTxt(plugin)

		// Assert
		expect(llmsTxt).toContain('- [Home](https://recipes.example.com/)')
	})
})

describe('llmsTxtPlugin() noIndex', () => {
	test('leaves out a page marked noIndex', async () => {
		// Arrange
		const plugin = llmsTxtPlugin(deploymentUrl, { name: 'Recipe book' }, undefined)
		const pageSeo: Record<string, PageSeoMetadata> = {
			'/': { title: 'Home' },
			'/account/': { title: 'Account', noIndex: true },
			'/recipes/': { title: 'Recipes', excludeFromSitemap: true },
		}
		const seo = {
			name: seoPluginName,
			api: {
				prepare: async () => {},
				getPages: async () => [{ path: '/' }, { path: '/account/' }, { path: '/recipes/' }],
				getPageSeo: (staticPath: string) => pageSeo[staticPath],
			} as Partial<SeoApi>,
		}

		// Act
		const llmsTxt = await buildLlmsTxt(plugin, seo)

		// Assert
		expect(llmsTxt).not.toContain('Account')
		expect(llmsTxt).toContain('- [Recipes](https://recipes.example.com/recipes/)')
	})
})
