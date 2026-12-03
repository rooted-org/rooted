import { baseUrl, environment } from '@rooted/util'

import type { RouteSeoMetadata } from './route.metadata.mts'
import type { SeoDefaults } from './seo-meta.defaults.mts'
import type { ElementFactory } from '@rooted/components/elements'

/**
 * Overrides for runtime SEO meta tags, passed via `seo` in {@link RouterOptions}.
 *
 * You usually don't need these.
 * With `rootedManifest`, the router already uses `webManifest.url`, `seo.titleSuffix` and `seo.defaultOgImage` from your Vite config,
 * the same values the pre-rendered pages get.
 * Set one here only when the runtime should differ from the build.
 *
 * @example
 * ```ts
 * create(Router, {
 *   seo: {
 *     // No suffix in the browser tab, the pre-rendered pages still have it
 *     titleSuffix: '',
 *   },
 * })
 * ```
 */
export type RouterSeoOptions = {
	/**
	 * Base URL of the deployed site, including the base path when the app isn't at the root (e.g. `'https://example.com/app/'`).
	 * Used to build the `og:url` and canonical href. The route path is appended to it, so keep the trailing slash.
	 * Defaults to `webManifest.url`. Without either, the current origin plus the Vite base is used.
	 */
	deploymentUrl?: string
	/**
	 * Fallback `og:image` when a route has no `seo.image`. Defaults to `seo.defaultOgImage`.
	 * A full URL, or a path to a file in `public/`, which gets the deployment URL (or origin plus Vite base) in front,
	 * the same way `og:url` does. So `'/og/site.png'` becomes `https://example.com/app/og/site.png`.
	 */
	defaultOgImage?: string
	/**
	 * String appended to a route's `seo.title`, e.g. `' | My App'`. Defaults to `seo.titleSuffix`.
	 * A route without a `seo.title` gets the `index.html` title, without the suffix.
	 */
	titleSuffix?: string
}

/**
 * Updates `document.title` and the relevant `<meta>` / `<link>` tags in `document.head` to reflect the SEO metadata of the matched route.
 *
 * Called by the router after each successful route match, with the route's seo already evaluated (lazy seo resolvers run in the router,
 * per navigation). A route without a title or description gets `defaults` for them, the same as the build gives its page,
 * and route-specific tags from the previous route are removed rather than left behind. No-ops outside a browser context.
 */
export function applyRouteSeoMeta(
	seo: RouteSeoMetadata | undefined,
	currentPath: string,
	options: RouterSeoOptions | undefined,
	defaults: SeoDefaults,
	element: ElementFactory,
): void {
	if (!environment.hasDom) return

	document.title = seo?.title
		? `${seo.title}${options?.titleSuffix ?? defaults.titleSuffix ?? ''}`
		: defaults.title

	setMetaByName('description', seo?.description || defaults.description, element)
	setMetaByName('robots', seo?.noIndex ? 'noindex' : undefined, element)

	const deploymentUrl = options?.deploymentUrl ?? defaults.deploymentUrl
	const canonicalUrl = toAppUrl(currentPath, deploymentUrl)
	setLinkCanonical(canonicalUrl, element)

	setMetaByProperty('og:title', seo?.title, element)
	setMetaByProperty('og:description', seo?.description, element)
	setMetaByProperty('og:url', canonicalUrl, element)

	const ogImage = seo?.image ?? options?.defaultOgImage ?? defaults.defaultOgImage
	if (ogImage) setMetaByProperty('og:image', toOgImageUrl(ogImage, deploymentUrl), element)
}

// appPath is an in-app path, without the Vite base. Resolving it with its leading slash would throw away
// the deployment URL's path, so the slash is dropped first. Same as the build does for the prerendered pages.
function toAppUrl(appPath: string, deploymentUrl: string | undefined): string {
	const relativePath = appPath.replace(/^\/+/, '')
	if (deploymentUrl) return new URL(relativePath, deploymentUrl).href

	return new URL(baseUrl() + relativePath, location.origin).href
}

// Same rule as resolvePublicUrl in @rooted/seo: a path is a public/ file under the app base, a full URL is left alone
function toOgImageUrl(image: string, deploymentUrl: string | undefined): string {
	if (image.startsWith('//') || URL.canParse(image)) return image
	return toAppUrl(image, deploymentUrl)
}

function setMetaByName(name: string, content: string | undefined, element: ElementFactory): void {
	let tag = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)
	if (!content) {
		tag?.remove()
		return
	}
	if (!tag) {
		tag = element('meta', { name, content })
		document.head.append(tag)
		return
	}
	tag.content = content
}

function setMetaByProperty(property: string, content: string | undefined, element: ElementFactory): void {
	let tag = document.head.querySelector<HTMLMetaElement>(`meta[property="${property}"]`)
	if (!content) {
		tag?.remove()
		return
	}
	if (!tag) {
		tag = element('meta', { property, content })
		document.head.append(tag)
		return
	}
	tag.content = content
}

function setLinkCanonical(href: string, element: ElementFactory): void {
	let tag = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
	if (!tag) {
		tag = element('link', { rel: 'canonical', href })
		document.head.append(tag)
		return
	}
	tag.href = href
}
