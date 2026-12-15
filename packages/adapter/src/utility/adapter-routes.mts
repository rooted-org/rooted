import { isDynamicPattern } from './route-pattern.mts'

import type { AdapterRoutes, ResolvedAdapterRoutes } from '../adapter.mts'
import type { RouteManifestApi } from '@rooted/router/manifest'
import type { RouteParameter } from '@rooted/router/routes'

export function resolveAdapterRoutes(
	manifestApi: RouteManifestApi | undefined,
	routes: AdapterRoutes | undefined,
): ResolvedAdapterRoutes {
	const manualRoutes = routes ?? []
	return {
		staticPaths: [...new Set([
			...collectStaticRoutePaths(manifestApi),
			...manualRoutes.filter(route => !isDynamicPattern(route)),
		])],
		dynamicPatterns: [...new Set([
			...collectDynamicRoutePatterns(manifestApi),
			...manualRoutes.filter(route => isDynamicPattern(route)),
		])],
	}
}

function collectStaticRoutePaths(manifestApi: RouteManifestApi | undefined): string[] {
	if (!manifestApi) return []

	// `router()` always has a home page, but it only becomes a route at runtime, so the manifest never lists it
	const paths: string[] = ['/']
	for (const route of manifestApi.routes) {
		if (!Object.hasOwn(route, 'getMetadata')) continue
		const metadata = route.getMetadata()
		// staticPaths includes constant-token routes unrolled to concrete paths
		if (metadata.staticPaths === false) continue
		paths.push(...metadata.staticPaths)
	}
	return paths
}

function collectDynamicRoutePatterns(manifestApi: RouteManifestApi | undefined): string[] {
	const patterns: string[] = []
	for (const route of manifestApi?.routes ?? []) {
		if (!Object.hasOwn(route, 'getMetadata')) continue
		const metadata = route.getMetadata()
		if (metadata.hasErrors) continue
		const routePatterns = buildRoutePatterns(route)
		// Routes that unroll to concrete paths are prerendered. A Boolean token unrolls to `true` and `false`,
		// but `TRUE`, `t` or `1` still match, so its `:key` pattern stays to send those to the app shell.
		patterns.push(...metadata.staticPaths === false ? routePatterns : routePatterns.filter(pattern => pattern.includes('/:')))
	}
	return patterns
}

// Builds the URL patterns for a route's parts, using :key for parameters and *key for a wildcard.
// A wildcard is always a route's last interpolation, which is what `hasWildcard` says it found.
// Constant-values tokens are spelled out, one pattern per value, so a value that isn't listed doesn't match.
// That's what the router does too: `/de-DE/plants/1/` is a 404 when only en-GB and nl-NL are configured.
function buildRoutePatterns(route: RouteManifestApi['routes'][number]): string[] {
	const { routeParts, hasWildcard } = route.getMetadata()
	const wildcard = hasWildcard ? routeParts.findLast(part => typeof part !== 'string') : undefined

	let patterns = ['']
	for (const part of routeParts) {
		const segments = patternSegments(part, part === wildcard)
		patterns = patterns.flatMap(pattern => segments.map(segment => pattern + segment))
	}
	return patterns
}

function patternSegments(part: string | RouteParameter, isWildcard: boolean): string[] {
	if (typeof part === 'string') return [part]
	if (Object.hasOwn(part, 'getMetadata')) return buildRoutePatterns(part as RouteManifestApi['routes'][number])

	// Parameter token -- always has a `key`. Only a constant-values token has an array as its type.
	const { key, type } = part as { key: string, type: unknown }
	if (isWildcard) return [`*${key}`]
	if (Array.isArray(type)) return type.map(String)
	return [`:${key}`]
}
