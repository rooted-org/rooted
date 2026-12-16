/**
 * Low-level helpers for composing and parsing the `document.cookie` string.
 *
 * These functions never touch `document.cookie` themselves. That lives in {@link ./cookie-storage.mts},
 * which keeps this file trivially testable.
 */

const SAME_SITE_LABEL: Record<globalThis.CookieSameSite, string> = {
	lax: 'Lax',
	none: 'None',
	strict: 'Strict',
}

/**
 * Build the string to assign to `document.cookie` for a single cookie.
 *
 * Takes the browser's {@link https://developer.mozilla.org/en-US/docs/Web/API/CookieStore/set#options | CookieInit} directly. `value` is expected to already be a string.
 * Callers in `cookie-storage.mts` handle JSON encoding before reaching this layer.
 *
 * A few things happen on the way out:
 * - Name and value are URL-encoded.
 * - `expires` is converted from a `DOMHighResTimeStamp` to a UTC string.
 * - Every cookie is `Secure`. Chrome and Firefox count `http://localhost` as secure, so local development works there, but Safari and any other plain `http` origin (a LAN address while testing on a phone, say) drop the cookie.
 * - `null` attribute values are treated as unset, per the CookieStore spec.
 *
 * @example
 * ```ts
 * buildCookieString({ name: 'token', value: 'abc', path: '/', sameSite: 'lax' })
 * // 'token=abc; Path=/; SameSite=Lax; Secure'
 * ```
 */
export function buildCookieString(init: globalThis.CookieInit): string {
	const { name, value, domain, path, expires, sameSite, partitioned } = init

	const parts: string[] = [
		`${encodeURIComponent(name)}=${encodeURIComponent(value)}`,
	]

	if (domain != undefined) parts.push(`Domain=${domain}`)
	if (path != undefined) parts.push(`Path=${path}`)
	if (expires != undefined) parts.push(`Expires=${new Date(expires).toUTCString()}`)
	if (sameSite != undefined) parts.push(`SameSite=${SAME_SITE_LABEL[sameSite]}`)
	parts.push('Secure')
	if (partitioned === true) parts.push('Partitioned')

	return parts.join('; ')
}

/**
 * Parse the whole `document.cookie` string into a `Map<name, value>`.
 * Both sides are URL-decoded, and a side that isn't valid percent-encoding (`discount=50%`, from a server say) is kept as written.
 *
 * When two cookies share a name, the first one wins. That's the one with the longest path,
 * which the browser lists first: an app's own cookie, not a same-named one at the host's root.
 *
 * @example
 * ```ts
 * parseCookieHeader('a=1; b=2')
 * // Map(2) { 'a' => '1', 'b' => '2' }
 * ```
 */
export function parseCookieHeader(header: string): Map<string, string> {
	const result = new Map<string, string>()
	if (header.length === 0) return result

	for (const raw of header.split(';')) {
		const entry = raw.trim()
		if (entry.length === 0) continue

		const eq = entry.indexOf('=')
		if (eq === -1) continue

		const name = decodeOrKeep(entry.slice(0, eq))
		if (!result.has(name)) result.set(name, decodeOrKeep(entry.slice(eq + 1)))
	}

	return result
}

/**
 * `decodeURIComponent` throws on invalid percent-escapes like `%ZZ` or a truncated `%C3`. \
 * Our own writes go through `encodeURIComponent` so they're always valid,
 * but document.cookie also surfaces cookies set by the server, extensions, and other scripts that may not encode at all.
 * Those are read as written, the same way a server would.
 */
function decodeOrKeep(text: string): string {
	try {
		return decodeURIComponent(text)
	}
	catch {
		return text
	}
}
