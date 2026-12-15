import { baseUrl, environment } from '@rooted/util'

import type { RouteSeoMetadata } from './route.metadata.mts'
import type { SeoDefaults } from './seo-meta.defaults.mts'
import type { ElementFactory } from '@rooted/components/elements'

/**
 * Updates `document.title` and the relevant `<meta>` / `<link>` tags in `document.head` to reflect the SEO metadata of the matched route.
 *
 * Called by the router after each successful route match, with the route's seo already evaluated (lazy seo resolvers run in the router,
 * per navigation). A route without a title or description gets `defaults` for them, the same as the build gives its page.
 * The title suffix, deployment URL and default `og:image` come from `defaults` too, so they match the build,
 * and route-specific tags from the previous route are removed rather than left behind. No-ops outside a browser context.
 */
export function applyRouteSeoMeta(
	seo: RouteSeoMetadata | undefined,
	currentPath: string,
	defaults: SeoDefaults,
	element: ElementFactory,
): void {
	if (!environment.hasDom) return

	document.title = seo?.title
		? `${seo.title}${defaults.titleSuffix ?? ''}`
		: defaults.title

	setMetaByName('description', seo?.description || defaults.description, element)
	setMetaByName('robots', seo?.noIndex ? 'noindex' : undefined, element)

	const canonicalUrl = toAppUrl(currentPath, defaults.deploymentUrl)
	setLinkCanonical(canonicalUrl, element)

	setMetaByProperty('og:title', seo?.title, element)
	setMetaByProperty('og:description', seo?.description, element)
	setMetaByProperty('og:url', canonicalUrl, element)

	const ogImage = seo?.image ?? defaults.defaultOgImage
	setMetaByProperty('og:image', toOgImageUrl(ogImage, defaults.deploymentUrl), element)
}

// appPath is an in-app path, without the Vite base. Resolving it with its leading slash would throw away
// the deployment URL's path, so the slash is dropped first. Same as the build does for the prerendered pages.
function toAppUrl(appPath: string, deploymentUrl: string | undefined): string {
	const relativePath = appPath.replace(/^\/+/, '')
	if (deploymentUrl) return new URL(relativePath, deploymentUrl).href

	return new URL(baseUrl() + relativePath, location.origin).href
}

// Same rule as resolvePublicUrl in @rooted/seo: a path is a public/ file under the app base, a full URL is left alone
function toOgImageUrl(image: string | undefined, deploymentUrl: string | undefined): string | undefined {
	if (!image) return undefined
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
		// `property` is an RDFa attribute with no DOM property behind it, so it can't go in the props
		tag = element('meta', { content })
		tag.setAttribute('property', property)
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
