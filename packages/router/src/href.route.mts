import { tupleResult } from '@rooted/util'

import { devHelper } from './dev-helper.mts'
import { isRoute, routeMetadata } from './route.metadata.mts'
import { encodeTokenValue } from './route.segment.mts'
import * as tokens from './route.tokens.mts'

import type { AnyRoute, RouteParameterDictionary } from './route.mts'
import type { TokenMatchResult } from './route.tokens.mts'

/**
 * @internal Builds a path string from a route and its parameter dictionary.
 * Each token value is fed back through its own matcher for validation, then percent-encoded.
 * Throws if any token value is invalid or an unrecognized part is encountered.
 * An empty string for a token builds an empty segment (`/people//`) that no route matches. That only warns, in dev.
 * A value of `.` or `..` (or a wildcard segment that is one) throws: the URL would resolve it, and the link would go somewhere else.
 */
export function buildPathForRoute<TRoute extends AnyRoute>(route: TRoute, parameters: RouteParameterDictionary<TRoute>): string {
	const emptyTokens: string[] = []
	const path = tupleResult.unTuple(buildPath(route, parameters as Record<string, unknown>, emptyTokens))

	if (emptyTokens.length > 0) devHelper.warnEmptySegments?.(emptyTokens, path)
	return path
}

// Parent routes are built into the same path, so their empty tokens land in the same list.
function buildPath(route: AnyRoute, parameters: Record<string, unknown>, emptyTokens: string[]): TokenMatchResult<string> {
	let url = ''

	for (const part of route[routeMetadata].routeParts) {
		if (isRoute(part)) {
			const parentResult = buildPath(part, parameters, emptyTokens)
			if (tupleResult.isError(parentResult)) return parentResult
			url += tupleResult.value(parentResult)
			continue
		}
		if (!tokens.isParameterToken(part)) {
			url += part
			continue
		}
		if (tokens.isWildcardParameter(part)) {
			const segments = encodeTokenValue(parameters[part.key], true)
			if (segments.split('/').some(isDotSegment)) return dotSegmentError(part.key, parameters[part.key])
			url += segments
			continue
		}
		if (tokens.isParameterToken(part)) {
			// Feed through the matcher again to validate the value
			const result = part.match(parameters[part.key] as string) as TokenMatchResult<string>
			if (tupleResult.isError(result)) return result
			const segment = encodeTokenValue(tupleResult.value(result), false)
			if (isDotSegment(segment)) return dotSegmentError(part.key, parameters[part.key])
			if (segment === '') emptyTokens.push(part.key)
			url += segment
			continue
		}

		return tupleResult.error(Object.assign(new Error(`Unrecognized route part '${String(part)}'`), { part }))
	}

	return tupleResult.success(url)
}

// `encodeURIComponent` leaves dots alone, and `%2E` doesn't help: the URL parser resolves both spellings away.
function isDotSegment(segment: string): boolean {
	return segment === '.' || segment === '..'
}

function dotSegmentError(key: string, value: unknown): TokenMatchResult<string> {
	return tupleResult.error(new Error(
		`Token '${key}' can't be written into a path as "${String(value)}": a segment that's only "." or ".." is resolved away by the URL, `
		+ 'so the link would point somewhere else.',
	))
}
