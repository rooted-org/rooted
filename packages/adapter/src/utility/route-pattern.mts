/**
 * Whether a segment of a route pattern is a parameter: `:id` matches one segment, `*rest` (a wildcard) matches one or more.
 *
 * @example
 * ```ts
 * isParameterSegment(':id')   // true
 * isParameterSegment('*rest') // true
 * isParameterSegment('tags')  // false
 * ```
 */
export function isParameterSegment(segment: string): boolean {
	return segment.startsWith(':') || segment.startsWith('*')
}

/** Whether a segment of a route pattern is a wildcard (`*rest`), which takes the rest of the path, slashes and all. */
export function isWildcardSegment(segment: string): boolean {
	return segment.startsWith('*')
}

/** Whether a route path has any parameter or wildcard in it, so it can't be prerendered as a file. */
export function isDynamicPattern(pattern: string): boolean {
	return pattern.split('/').some(segment => isParameterSegment(segment))
}

/**
 * Matches the segments of a path against the segments of a pattern, both split on `/`.
 *
 * A `:param` takes exactly one non-empty segment. A `*wildcard` takes one or more, none of them empty,
 * and what comes after it in the pattern has to match the end of the path.
 *
 * @example
 * ```ts
 * matchPatternSegments('/tags/*rest/'.split('/'), '/tags/a/b/'.split('/')) // true
 * matchPatternSegments('/recipe/:id/'.split('/'), '/recipe/42/x/'.split('/')) // false
 * ```
 */
export function matchPatternSegments(pattern: string[], parts: string[]): boolean {
	const wildcardIndex = pattern.findIndex(segment => isWildcardSegment(segment))
	if (wildcardIndex === -1) {
		return pattern.length === parts.length && pattern.every((segment, index) => segmentMatches(segment, parts[index]))
	}

	const tail = pattern.slice(wildcardIndex + 1)
	const tailStart = parts.length - tail.length
	if (tailStart <= wildcardIndex) return false

	return pattern.slice(0, wildcardIndex).every((segment, index) => segmentMatches(segment, parts[index]))
		&& tail.every((segment, index) => segmentMatches(segment, parts[tailStart + index]))
		&& parts.slice(wildcardIndex, tailStart).every(part => part !== '')
}

function segmentMatches(segment: string, part: string | undefined): boolean {
	if (part === undefined) return false
	return segment.startsWith(':') ? part !== '' : segment === part
}
