import { decodeSegments, segmentsKey } from './decode-pathname.mts'
import { matchPatternSegments } from './route-pattern.mts'

/** Adds the trailing slash that every route path is written with. */
export function withTrailingSlash(value: string): string {
	return value.endsWith('/') ? value : `${value}/`
}

/** A path whose last segment carries an extension is a file, not a route. */
export function looksLikeFile(pathname: string): boolean {
	return (pathname.split('/').pop() ?? '').includes('.')
}

/**
 * Tells app routes apart from everything else, with the same semantics as the router in the generated `server.mjs`:
 * a `:param` matches exactly one non-empty segment, a `*wildcard` one or more, and the rest of the path is compared as written,
 * after undoing the request's percent-encoding, so a `/café/` route matches the `/caf%C3%A9/` a browser asks for.
 *
 * Keep it that way. The point of this matcher is that `vite dev` and the built server agree on what counts as a route,
 * so a broken link fails in both.
 *
 * @example
 * ```ts
 * const matches = createRouteMatcher(resolveAdapterRoutes(manifestApi, options.routes))
 * matches('/recipe/42/')       // true
 * matches('/recipe/42/extra/') // false, :id is one segment
 * matches('/tags/a/b/')        // true for a /tags/*rest/ pattern
 * ```
 */
export function createRouteMatcher(
	routes: { staticPaths: string[], dynamicPatterns: string[] },
): (pathname: string) => boolean {
	const staticPaths = new Set(['/', ...routes.staticPaths.map(withTrailingSlash)].map(path => segmentsKey(path.split('/'))))
	const dynamicPatterns = routes.dynamicPatterns.map(pattern => withTrailingSlash(pattern).split('/'))

	return (pathname: string) => {
		const parts = decodeSegments(pathname)
		if (!parts) return false
		if (staticPaths.has(segmentsKey(parts))) return true
		return dynamicPatterns.some(pattern => matchPatternSegments(pattern, parts))
	}
}
