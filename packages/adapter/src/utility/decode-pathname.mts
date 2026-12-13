/**
 * Splits a request's pathname on `/` and undoes the percent-encoding of each segment, so it can be compared with the route paths the manifest hands over, which are written as typed (`/café/`, not `/caf%C3%A9/`).
 * Decoding per segment keeps an encoded slash (`%2F`) inside its segment. A malformed escape gives `undefined`, which matches no route.
 */
export function decodeSegments(pathname: string): string[] | undefined {
	try {
		return pathname.split('/').map(segment => decodeURIComponent(segment))
	}
	catch {
		return undefined
	}
}

/** A key for a list of segments that can't be confused with another list, the way joining on `/` could after decoding. */
export function segmentsKey(segments: string[]): string {
	return segments.join('\u0000')
}
