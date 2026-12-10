// @vitest-environment node
import { mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, test } from 'vitest'

import { seoPluginName } from '../plugins/plugin-names.mts'
import { robotsPlugin } from '../plugins/robots.mts'

import type { SeoApi } from '../plugins/seo-api.mts'
import type { Plugin, ResolvedConfig } from 'vite'

type BuildHooks = {
	configResolved: (config: ResolvedConfig) => void
	buildStart: () => void
	buildEnd: (error?: Error) => void
	closeBundle: () => Promise<void>
}

let root: string

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'rooted-seo-failed-build-'))
})

afterEach(async () => {
	await rm(root, { recursive: true, force: true })
})

/** Resolves the plugin against a config whose output folder doesn't exist, the way a failed build leaves it. */
function resolveWithoutOutput(plugin: Plugin, otherPlugins: Plugin[] = []) {
	const hooks = plugin as Omit<Plugin, keyof BuildHooks> & BuildHooks
	hooks.configResolved({
		root,
		base: '/',
		build: { outDir: path.join(root, 'dist') },
		plugins: [...otherPlugins, plugin],
	} as unknown as ResolvedConfig)
	return hooks
}

/** A stand-in for the `rooted:seo` plugin that only answers `getSitemapUrl`. */
function seoStub(sitemapUrl: string | undefined): Plugin {
	const api: Pick<SeoApi, 'getSitemapUrl'> = { getSitemapUrl: async () => sitemapUrl }
	return { name: seoPluginName, api } as Plugin
}

/** Runs a successful build and returns the robots.txt it wrote. */
async function buildRobots(otherPlugins: Plugin[] = []): Promise<string> {
	const hooks = resolveWithoutOutput(robotsPlugin(undefined), otherPlugins)
	await mkdir(path.join(root, 'dist'))
	hooks.buildStart()
	hooks.buildEnd()
	await hooks.closeBundle()
	return readFile(path.join(root, 'dist', 'robots.txt'), 'utf8')
}

describe('robotsPlugin()', () => {
	test('writes nothing after a failed build, so the real error is the one that shows', async () => {
		// Arrange
		const hooks = resolveWithoutOutput(robotsPlugin(undefined))
		hooks.buildStart()
		hooks.buildEnd(new Error('the real build error'))

		// Act
		await hooks.closeBundle()

		// Assert
		expect(await readdir(root)).toEqual([])
	})

	test('writes robots.txt after a build that succeeded', async () => {
		// Arrange
		const hooks = resolveWithoutOutput(robotsPlugin(undefined))
		await mkdir(path.join(root, 'dist'))
		hooks.buildStart()
		hooks.buildEnd()

		// Act
		await hooks.closeBundle()

		// Assert
		expect(await readdir(path.join(root, 'dist'))).toEqual(['robots.txt'])
	})

	test('links the sitemap the seo plugin says it writes', async () => {
		// Arrange
		const seo = seoStub('https://example.com/sitemap.xml')

		// Act
		const robots = await buildRobots([seo])

		// Assert
		expect(robots).toContain('Sitemap: https://example.com/sitemap.xml')
	})

	test('leaves the Sitemap line out when the seo plugin writes no sitemap', async () => {
		// Arrange
		const seo = seoStub(undefined)

		// Act
		const robots = await buildRobots([seo])

		// Assert
		expect(robots).not.toContain('Sitemap:')
	})

	test('leaves the Sitemap line out without the seo plugin', async () => {
		// Act
		const robots = await buildRobots()

		// Assert
		expect(robots).not.toContain('Sitemap:')
	})
})
