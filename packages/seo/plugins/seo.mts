import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'

import { glob } from 'tinyglobby'

import { trackBuildFailure } from './build-failure.mts'
import { gitLastModified } from './git-last-modified.mts'
import { seoPluginName } from './plugin-names.mts'
import { resolvePublicUrl } from './public-url.mts'
import { injectCanonical, injectHeadLinks, injectMetaTags, injectOgTags, injectRootJsonLd } from './seo-html.mts'
import { buildSitemapIndexXml, buildSitemapXml } from './seo-sitemap.mts'

import type { RobotsOptions } from './robots.mts'
import type { AdditionalSitemap, LlmsTxtOptions, PageEntry, PageProvider, PageSeoMetadata, RouteHeadLinkProvider, RouteHtmlTransform, RouteSeoProvider, SeoApi, SeoPreparePhase, SeoPrepareTask, SitemapAlternateProvider, SitemapEntry } from './seo-api.mts'
import type { Plugin, ResolvedConfig } from 'vite'
import type { ManifestOptions } from 'vite-plugin-pwa'

const DEFAULT_HOME_ROUTE_FILES = [
	'./src/navigation/application.mts',
	'./src/navigation/*.mts',
	'!./src/navigation/not-found.mts',
]


/** The PWA icon `@rooted/application` generates, and the `og:image` fallback when nothing else is set. */
const APP_ICON_FILE = 'pwa-512x512.png'

export type SeoOptions = {
	/**
	 * Glob patterns (relative to the Vite project root) used to discover home/navigation files.
	 * The newest `git log` date among all matched files is used as the `lastmod` for the root sitemap entry.
	 * Supports negation patterns (prefix with `!`).
	 * @default ['./src/navigation/application.mts', './src/navigation/*.mts', '!./src/navigation/not-found.mts']
	 */
	homeRouteFiles?: string[]
	/**
	 * Default `og:image` injected when a route has no `seo.image`.
	 * A path is taken as a file in `public/` and resolved against the deployment URL, base included,
	 * so `'/og/site.png'` becomes `https://username.github.io/my-app/og/site.png`. Full URLs are left alone.
	 * Falls back to `{deploymentUrl}pwa-512x512.png` when omitted, but only when the build has that file. Without it there's no `og:image`.
	 */
	defaultOgImage?: string
	/**
	 * String appended to every injected `<title>`, e.g. `' | My App'`.
	 * Only applied when the route has a `seo.title`.
	 */
	titleSuffix?: string
	/**
	 * Options for the generated `robots.txt`. Set to `false` to disable robots.txt generation entirely.
	 * @default undefined - generates a default robots.txt
	 */
	robots?: RobotsOptions | false
	/**
	 * Options for the generated `llms.txt`. Set to `false` to disable `llms.txt` generation entirely.
	 * @default undefined - generates a default llms.txt from named static routes
	 */
	llmsTxt?: LlmsTxtOptions | false
}

/**
 * SEO plugin. Generates `sitemap.xml` (and a `sitemap-index.xml` when additional sitemaps are registered) from all static routes discovered by {@link generateRouteManifest},
 * plus a root entry whose `lastmod` is the newest git commit date across the configured home route files.
 *
 * HTML meta tag injection is the adapter's responsibility.
 * The plugin exposes {@link SeoApi} (`plugin.api`) so adapters and other plugins can:
 * - inject meta tags via `injectRouteHtml` / `injectRootHtml`
 * - register additional sitemaps via `addSitemap`
 *
 * Runs only during production builds. If no static routes are found at all,
 * nothing is written.
 *
 * Uses `git log` to determine per-file `lastmod`, falling back to `stat` mtime when the file is not tracked.
 *
 * @internal Automatically included by {@link rootedManifest}. Configure via
 * `seo` in the manifest options.
 */
export function seoPlugin(
	deploymentUrl: string | undefined,
	webManifest: Partial<ManifestOptions> & { name?: string, description?: string },
	options: SeoOptions | undefined,
): Plugin {
	let config: ResolvedConfig

	const additionalSitemaps = new Map<string, AdditionalSitemap>()
	const headLinkProviders: RouteHeadLinkProvider[] = []
	const sitemapAlternateProviders: SitemapAlternateProvider[] = []
	const routeSeoProviders: RouteSeoProvider[] = []
	const pageProviders: PageProvider[] = []
	let collectedPages: Promise<PageEntry[]> | undefined
	const htmlTransforms: RouteHtmlTransform[] = []
	const prepareTasks: Record<SeoPreparePhase, SeoPrepareTask[]> = { preload: [], resolve: [] }
	let prepared: Promise<void> | undefined
	let sitemapEntries: Promise<Map<string, SitemapEntry>> | undefined

	function prepare(): Promise<void> {
		return prepared ??= (async () => {
			for (const task of prepareTasks.preload) await task()
			for (const task of prepareTasks.resolve) await task()
		})()
	}

	const titleSuffix = options?.titleSuffix

	function getPages(): Promise<PageEntry[]> {
		return collectedPages ??= (async () => {
			const byPath = new Map<string, PageEntry>()
			for (const provider of pageProviders) {
				for (const page of await provider()) {
					if (byPath.has(page.path)) continue
					byPath.set(page.path, page)
				}
			}
			return [...byPath.values()]
		})()
	}

	/**
	 * The entries for `sitemap.xml`, worked out once.
	 * `closeBundle` writes them, and `getSitemapUrl` uses them to tell whether there is a `sitemap.xml` at all.
	 * Both run during `closeBundle`, in whatever order Vite calls the plugins, so neither can wait for the file itself.
	 */
	function collectSitemapEntries(): Promise<Map<string, SitemapEntry>> {
		return sitemapEntries ??= (async () => {
			await prepare()

			const homeGlobs = options?.homeRouteFiles ?? DEFAULT_HOME_ROUTE_FILES
			const homeFiles = await glob(homeGlobs, { cwd: config.root, absolute: true })
			const homeDates = await Promise.all(homeFiles.map((f: string) => gitLastModified(f, config.root)))
			const homeLastModified = homeDates.toSorted().at(-1)

			const entries = new Map<string, SitemapEntry>()
			if (homeLastModified !== undefined) {
				const loc = toLocation('/')
				entries.set(loc, { loc, lastmod: homeLastModified, ...sitemapAlternates('/') })
			}
			for (const { path: staticPath, excludeFromSitemap, ...entry } of await getPages()) {
				// A sitemap lists what search engines should index, so a noindex page in it contradicts itself
				if (excludeFromSitemap || routeSeo(staticPath)?.noIndex) continue
				const loc = toLocation(staticPath)
				if (entries.has(loc)) continue
				entries.set(loc, { loc, ...entry, ...sitemapAlternates(staticPath) })
			}
			return entries
		})()
	}

	function defaultOgImage(): string | undefined {
		if (options?.defaultOgImage) return resolvePublicUrl(options.defaultOgImage, deploymentUrl, config.base)
		if (!deploymentUrl) return undefined
		// No `public/icon.svg` means no generated icons, and an og:image pointing at a missing file is worse than none.
		// Called once the bundle is written, so an icon from `public/` or one the PWA plugin emitted is in the output by now.
		const iconPresent = [config.build.outDir, config.publicDir]
			.some(directory => directory && existsSync(path.resolve(config.root, directory, APP_ICON_FILE)))
		return iconPresent ? new URL(APP_ICON_FILE, deploymentUrl).href : undefined
	}

	function routeSeo(staticPath: string): PageSeoMetadata | undefined {
		for (const provider of routeSeoProviders) {
			const seo = provider(staticPath)
			if (seo !== undefined) return seo
		}
		return undefined
	}

	function sitemapAlternates(staticPath: string): Pick<SitemapEntry, 'alternates'> {
		const alternates = sitemapAlternateProviders.flatMap(provider => provider(staticPath) ?? [])
		if (alternates.length === 0) return {}
		return { alternates: alternates.map(({ hreflang, path }) => ({ hreflang, href: toLocation(path) })) }
	}

	function toLocation(staticPath: string): string {
		return deploymentUrl
			? new URL(staticPath.slice(1), deploymentUrl).href
			: config.base + staticPath.slice(1)
	}

	const build = trackBuildFailure()

	return {
		name: seoPluginName,
		...build.hooks,
		apply: 'build',

		api: {
			addSitemap(sitemap: AdditionalSitemap): void {
				additionalSitemaps.set(sitemap.name, sitemap)
			},
			async getSitemapUrl(): Promise<string | undefined> {
				if (!deploymentUrl) return undefined
				if (additionalSitemaps.size > 0) return new URL('sitemap-index.xml', deploymentUrl).href
				const entries = await collectSitemapEntries()
				return entries.size > 0 ? new URL('sitemap.xml', deploymentUrl).href : undefined
			},
			injectRouteHtml(html: string, staticPath: string): string {
				const seo = routeSeo(staticPath)
				const image = seo?.image && resolvePublicUrl(seo.image, deploymentUrl, config.base)
				let result = injectRootJsonLd(html, webManifest, deploymentUrl)
				result = injectMetaTags(result, image ? { ...seo, image } : seo, toLocation(staticPath), defaultOgImage(), titleSuffix)
				const links = headLinkProviders.flatMap(provider => provider(staticPath) ?? [])
				if (links.length > 0) {
					result = injectHeadLinks(result, links.map(link => ({ rel: link.rel, hreflang: link.hreflang, href: toLocation(link.path) })))
				}
				for (const transform of htmlTransforms) result = transform(result, staticPath)
				return result
			},
			injectRootHtml(html: string): string {
				let result = injectRootJsonLd(html, webManifest, deploymentUrl)
				result = injectCanonical(result, toLocation('/'))
				result = injectOgTags(result, undefined, toLocation('/'), defaultOgImage())
				return result
			},
			addRouteHeadLinks(provider: RouteHeadLinkProvider): void {
				headLinkProviders.push(provider)
			},
			addSitemapAlternates(provider: SitemapAlternateProvider): void {
				sitemapAlternateProviders.push(provider)
			},
			addRouteSeoProvider(provider: RouteSeoProvider): void {
				routeSeoProviders.push(provider)
			},
			addPageProvider(provider: PageProvider): void {
				pageProviders.push(provider)
			},
			getPages,
			getPageSeo: routeSeo,
			addRouteHtmlTransform(transform: RouteHtmlTransform): void {
				htmlTransforms.push(transform)
			},
			addPrepareTask(task: SeoPrepareTask, taskOptions?: { phase?: SeoPreparePhase }): void {
				prepareTasks[taskOptions?.phase ?? 'preload'].push(task)
			},
			prepare,
		} satisfies SeoApi,

		configResolved(resolved) {
			config = resolved
		},

		async closeBundle() {
			if (build.failed()) return

			const outputDirectory = config.build.outDir
			const today = new Date().toISOString().slice(0, 10)
			const entries = await collectSitemapEntries()

			if (entries.size > 0) {
				await writeFile(
					path.join(outputDirectory, 'sitemap.xml'),
					buildSitemapXml([...entries.values()]),
					'utf8',
				)
			}

			if (additionalSitemaps.size > 0) {
				await writeAdditionalSitemaps(outputDirectory, additionalSitemaps, entries, toLocation, today)
			}
		},
	}
}

async function writeAdditionalSitemaps(
	outputDirectory: string,
	additionalSitemaps: Map<string, AdditionalSitemap>,
	entries: Map<string, SitemapEntry>,
	toLocation: (path: string) => string,
	today: string,
): Promise<void> {
	for (const sitemap of additionalSitemaps.values()) {
		await writeFile(
			path.join(outputDirectory, `sitemap-${sitemap.name}.xml`),
			buildSitemapXml(sitemap.entries),
			'utf8',
		)
	}

	const indexEntries = [
		...(entries.size > 0
			? [{ loc: toLocation('/sitemap.xml'), lastmod: [...entries.values()].map(entry => entry.lastmod ?? today).toSorted().at(-1) ?? today }]
			: []
		),
		...[...additionalSitemaps.values()].map(sitemap => ({
			loc: toLocation(`/sitemap-${sitemap.name}.xml`),
			lastmod: sitemap.entries.map(entry => entry.lastmod ?? today).toSorted().at(-1) ?? today,
		})),
	]

	await writeFile(
		path.join(outputDirectory, 'sitemap-index.xml'),
		buildSitemapIndexXml(indexEntries),
		'utf8',
	)
}
