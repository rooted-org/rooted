import { baseUrl } from '@rooted/util'

/**
 * Whether the browser would land in this app for `href`: the same origin, and a path under the app's base.
 * Anything else (another site, `mailto:`, a page next to the app on the same host) is left to the browser,
 * because `history.pushState` can't go there, or the router has nothing to show for it.
 *
 * A base that isn't a path (a CDN URL, or a relative `./`) says nothing about where the app lives, so only the origin counts then.
 */
export function isInApp(href: string): boolean {
	const target = parseUrl(href)
	if (target === undefined || target.origin !== location.origin) return false

	const base = baseUrl()
	if (!base.startsWith('/')) return true
	return target.pathname.startsWith(base) || `${target.pathname}/` === base
}

// Not URL.parse(), which Safari only has since 18
function parseUrl(href: string): URL | undefined {
	try {
		return new URL(href, location.href)
	}
	catch {
		return undefined
	}
}
