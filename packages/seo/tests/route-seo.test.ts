import { describe, test, expect, vi } from 'vitest'

import { route } from '@rooted/router/routes'

import { routeSeoPlugin } from '../plugins/route-seo.mts'

import type { PageProvider, RouteSeoProvider, SeoPreparePhase, SeoPrepareTask } from '../plugins/seo-api.mts'
import type { ResolvedConfig } from 'vite'

type Registered = {
	seoProviders: RouteSeoProvider[]
	pageProviders: PageProvider[]
	prepareTasks: SeoPrepareTask[]
	preparePhases: (SeoPreparePhase | undefined)[]
	warn: ReturnType<typeof vi.fn>
}

function setup(options: { routes?: unknown[], withManifest?: boolean, withSeo?: boolean } = {}): Registered {
	const { routes = [], withManifest = true, withSeo = true } = options

	const registered: Registered = {
		seoProviders: [],
		pageProviders: [],
		prepareTasks: [],
		preparePhases: [],
		warn: vi.fn(),
	}

	const manifestPlugin = {
		name: 'vite-plugin:generate-rooted-route-manifest',
		api: { routes, routeManifestPath: '', routeSourceFiles: new Map() },
	}
	const seoPlugin = {
		name: 'rooted:seo',
		api: {
			addRouteSeoProvider(p: RouteSeoProvider) { registered.seoProviders.push(p) },
			addPageProvider(p: PageProvider) { registered.pageProviders.push(p) },
			addPrepareTask(task: SeoPrepareTask, options?: { phase?: SeoPreparePhase }) {
				registered.prepareTasks.push(task)
				registered.preparePhases.push(options?.phase)
			},
		},
	}

	const fakeConfig = {
		root: process.cwd(),
		plugins: [
			...(withManifest ? [manifestPlugin] : []),
			...(withSeo ? [seoPlugin] : []),
		],
		logger: { warn: registered.warn },
	} as unknown as ResolvedConfig

	const plugin = routeSeoPlugin()
	;(plugin.configResolved as (config: ResolvedConfig) => void)(fakeConfig)

	return registered
}

describe('routeSeoPlugin()', () => {
	test('registers its seams when the manifest and seo plugins are both present', () => {
		// Arrange
		const aboutRoute = route`/about/`({ resolve: () => Promise.resolve(void 0), seo: { title: 'About' } })

		// Act
		const registered = setup({ routes: [aboutRoute] })

		// Assert
		expect(registered.seoProviders).toHaveLength(1)
		expect(registered.pageProviders).toHaveLength(1)
		expect(registered.prepareTasks).toHaveLength(1)
	})

	test('resolves route seo in the resolve phase, after dictionaries and other preloads', () => {
		// Act
		const registered = setup()

		// Assert
		expect(registered.preparePhases).toEqual(['resolve'])
	})

	test('resolves route seo into the provider once prepare has run', async () => {
		// Arrange
		const aboutRoute = route`/about/`({ resolve: () => Promise.resolve(void 0), seo: { title: 'About' } })
		const registered = setup({ routes: [aboutRoute] })

		// Act
		for (const task of registered.prepareTasks) await task()

		// Assert
		expect(registered.seoProviders[0]!('/about/')).toEqual({ title: 'About' })
	})

	test('reports static paths as pages', async () => {
		// Arrange
		const aboutRoute = route`/about/`({ resolve: () => Promise.resolve(void 0), seo: { title: 'About' } })
		const registered = setup({ routes: [aboutRoute] })

		// Act
		for (const task of registered.prepareTasks) await task()
		const pages = await registered.pageProviders[0]!()

		// Assert
		expect(pages.map(page => page.path)).toEqual(['/', '/about/'])
	})

	test('reports the home page even though the manifest has no route for it', async () => {
		// Arrange
		const registered = setup({ routes: [] })

		// Act
		for (const task of registered.prepareTasks) await task()
		const pages = await registered.pageProviders[0]!()

		// Assert -- `router()` adds `/` at runtime, so the manifest never sees it
		expect(pages).toEqual([{ path: '/' }])
	})

	test('reports routes marked excludeFromSitemap, flagged rather than dropped', async () => {
		// Arrange
		const hiddenRoute = route`/hidden/`({
			resolve: () => Promise.resolve(void 0),
			seo: { title: 'Hidden', excludeFromSitemap: true },
		})
		const registered = setup({ routes: [hiddenRoute] })

		// Act
		for (const task of registered.prepareTasks) await task()
		const pages = await registered.pageProviders[0]!()

		// Assert
		// `llms.txt` lists these even though `sitemap.xml` skips them, so the page
		// has to survive the seam with the flag attached.
		expect(pages.map(page => page.path)).toEqual(['/', '/hidden/'])
		expect(pages[1]!.excludeFromSitemap).toBe(true)
		expect(registered.seoProviders[0]!('/hidden/')).toEqual({ title: 'Hidden', excludeFromSitemap: true })
	})

	test('stays quiet when there is no manifest plugin', () => {
		// Arrange, Act
		const registered = setup({ withManifest: false })

		// Assert
		// An app without routing is a normal setup, so this must not warn.
		expect(registered.warn).not.toHaveBeenCalled()
		expect(registered.seoProviders).toHaveLength(0)
		expect(registered.prepareTasks).toHaveLength(0)
	})

	test('stays quiet when there is no seo plugin', () => {
		// Arrange, Act
		const registered = setup({ withSeo: false })

		// Assert
		expect(registered.warn).not.toHaveBeenCalled()
		expect(registered.pageProviders).toHaveLength(0)
	})
})
