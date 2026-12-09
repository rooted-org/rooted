import { baseUrl, environment } from '@rooted/util'

import type { RouteSeoMetadata } from './route.metadata.mts'
import type { SeoDefaults } from './seo-meta.defaults.mts'
import type { ElementFactory } from '@rooted/components/elements'

/**
 * Options for runtime SEO meta tag injection, passed via `seo` in {@link RouterOptions}.
 *
 * @example
 * ```ts
 * create(Router, {
 *   seo: {
 *     deploymentUrl: 'https://example.com/app/',
 *     titleSuffix: ' | My App',
 *   },
 * })
 * ```
 */
export type RouterSeoOptions = {
	/**
	 * Base URL of the deployed site, including the base path when the app isn't at the root (e.g. `'https://example.com/app/'`).
	 * Used to build the `og:url` and canonical href. The route path is appended to it, so keep the trailing slash.
	 * Without it, the current origin plus the Vite base is used.
	 */
	deploymentUrl?: string
	/**
	 * Fallback `og:image` when a route has no `seo.image`.
	 * A full URL, or a path to a file in `public/`, which gets the deployment URL (or origin plus Vite base) in front,
	 * the same way `og:url` does. So `'/og/site.png'` becomes `https://example.com/app/og/site.png`.
	 */
	defaultOgImage?: string
	/**
	 * String appended to every `<title>` set at runtime, e.g. `' | My App'`.
	 * Only applied when the matched route has a `seo.title`.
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
		? `${seo.title}${options?.titleSuffix ?? ''}`
		: defaults.title

	setMetaByName('description', seo?.description || defaults.description, element)
	setMetaByName('robots', seo?.noIndex ? 'noindex' : undefined, element)

	const canonicalUrl = toAppUrl(currentPath, options?.deploymentUrl)
	setLinkCanonical(canonicalUrl, element)

	setMetaByProperty('og:title', seo?.title, element)
	setMetaByProperty('og:description', seo?.description, element)
	setMetaByProperty('og:url', canonicalUrl, element)

	const ogImage = seo?.image ?? options?.defaultOgImage
	if (ogImage) setMetaByProperty('og:image', toOgImageUrl(ogImage, options?.deploymentUrl), element)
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
