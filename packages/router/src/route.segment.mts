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

// What a browser percent-encodes in a URL's path: controls, space, " # < > ? ` { } and everything past ASCII.
// Anything else, a % included, is written as it is.
// eslint-disable-next-line no-control-regex -- controls are exactly what a browser encodes
const pathEncodeSet = /[\u0000-\u0020"#<>?`{}\u007F]|[^\u0000-\u007F]/gu

/**
 * Writes the constant text of a route pattern the way it shows up in `location.pathname`,
 * so `/café/` in a pattern is compared with `/caf%C3%A9/` in the URL.
 * Unlike {@link encodeTokenValue} it leaves `/`, `+`, `:` and friends alone, the same as a browser does in a path.
 */
export function encodePathText(text: string): string {
	return text.replaceAll(pathEncodeSet, character => encodeURIComponent(character))
}

function dateSegment(date: Date): string {
	const iso = date.toISOString()
	return iso.endsWith('T00:00:00.000Z') ? iso.slice(0, 10) : iso
}
