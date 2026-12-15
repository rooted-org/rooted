import { buildPathForRoute } from './href.route.mts'
import { isRoute, routeMetadata } from './route.metadata.mts'
import { isBooleanParameter, isParameterToken, type RouteParameter } from './route.tokens.mts'

import type { AnyRoute, RouteParameterDictionary } from './route.mts'

/**
 * The path a matched route's canonical tag points at.
 *
 * A `Boolean` token matches `TRUE`, `t`, `1` and so on, but only `true` and `false` are prerendered and listed in the sitemap.
 * So a route with one gets its path written back the way `href.for` writes it, and `/flags/T/` points at `/flags/true/`.
 * Any other route keeps the path it was visited on.
 */
export function canonicalRoutePath(route: AnyRoute, tokens: Record<string, unknown>, visitedPath: string): string {
	if (!hasBooleanToken(route[routeMetadata].routeParts)) return visitedPath
	return buildPathForRoute(route, tokens as RouteParameterDictionary<AnyRoute>)
}

function hasBooleanToken(routeParts: ReadonlyArray<string | RouteParameter>): boolean {
	return routeParts.some(part => {
		if (isRoute(part)) return hasBooleanToken(part[routeMetadata].routeParts)
		return isParameterToken(part) && isBooleanParameter(part)
	})
}
