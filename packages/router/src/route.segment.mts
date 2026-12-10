/**
 * Turns a token value into the text it takes in a URL path.
 *
 * A `Date` is written as `YYYY-MM-DD` when it's midnight UTC and as `toISOString()` otherwise, both of which the `Date` token reads back.
 * Everything else goes through `String()`. The result is percent-encoded, a wildcard per segment so its slashes stay slashes.
 */
export function encodeTokenValue(value: unknown, isWildcard: boolean): string {
	const text = value instanceof Date ? dateSegment(value) : String(value)
	if (!isWildcard) return encodeURIComponent(text)
	return text.split('/').map(segment => encodeURIComponent(segment)).join('/')
}

/**
 * Undoes the percent-encoding of a path segment, or of every segment a wildcard covers, before a token reads it.
 * Returns `undefined` for a malformed escape like `%E0%A4%A`, which no token should match.
 */
export function decodeTokenSegment(segment: string, isWildcard: boolean): string | undefined {
	try {
		if (!isWildcard) return decodeURIComponent(segment)
		return segment.split('/').map(part => decodeURIComponent(part)).join('/')
	}
	catch {
		return undefined
	}
}

function dateSegment(date: Date): string {
	const iso = date.toISOString()
	return iso.endsWith('T00:00:00.000Z') ? iso.slice(0, 10) : iso
}
