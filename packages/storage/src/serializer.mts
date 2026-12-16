/**
 * JSON helpers for values read out of storage.
 *
 * Any storage that isn't sandboxed to our own code is an untrusted channel.
 * Cookies can be set by the server, other scripts on the origin, or the browser itself; `localStorage` can be poked at from DevTools or other tabs.
 * When we parse a value back into an object, a payload like `{"__proto__":{"polluted":true}}` would normally land on the returned object's prototype unless we actively strip it.
 * {@link safeReviver} is what stops that from happening. It also turns the `$set` and `$map` wrappers {@link collectionReplacer} writes back into a `Set` and a `Map`.
 */

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

/**
 * A `JSON.parse` reviver that drops `__proto__`, `constructor`, and `prototype` keys at any nesting depth.
 *
 * You normally don't call this directly. {@link safeJsonParse} wires it up for you.
 * It's exported so you can pass it to `JSON.parse` yourself if you already handle the try/catch.
 *
 * @example
 * ```ts
 * const parsed = JSON.parse(raw, safeReviver)
 * ```
 */
export function safeReviver(key: string, value: unknown): unknown {
	if (UNSAFE_KEYS.has(key)) return undefined
	return reviveCollection(value)
}

/**
 * A `JSON.stringify` replacer that writes a `Set` as `{ "$set": [...values] }` and a `Map` as `{ "$map": [[key, value], ...] }`.
 *
 * JSON has neither, and on its own writes both as `{}`. The wrapper keeps them readable to other code looking at the raw value, and {@link safeReviver} turns them back. A `Map` is written as entries rather than an object, because its keys don't have to be strings.
 */
export function collectionReplacer(_key: string, value: unknown): unknown {
	if (value instanceof Set) return { $set: [...value] }
	if (value instanceof Map) return { $map: [...value] }
	return value
}

// The reverse of collectionReplacer. Only an object with that single key and an array under it counts, so `{ "$set": [], "note": "x" }` stays an object.
function reviveCollection(value: unknown): unknown {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return value
	const keys = Object.keys(value)
	if (keys.length !== 1) return value

	const wrapped = value as { $set?: unknown, $map?: unknown }
	if (Array.isArray(wrapped.$set)) return new Set(wrapped.$set)
	if (Array.isArray(wrapped.$map) && wrapped.$map.every(isEntry)) return new Map(wrapped.$map)
	return value
}

function isEntry(entry: unknown): entry is [unknown, unknown] {
	return Array.isArray(entry) && entry.length === 2
}

/**
 * Parse a JSON string using {@link safeReviver}.
 *
 * Returns `undefined` when the input is not valid JSON, so callers can fall back to the raw string.
 * Plain-string cookies written by a server rely on this (they aren't quoted, so `JSON.parse` rejects them).
 *
 * @example
 * ```ts
 * const value = safeJsonParse<{ id: number }>(raw) ?? defaultValue
 * ```
 */
export function safeJsonParse<T>(raw: string): T | undefined {
	try {
		return JSON.parse(raw, safeReviver) as T
	}
	catch {
		return undefined
	}
}

/**
 * Serialize a value for storage. `JSON.stringify`, with `Set` and `Map` written the way {@link collectionReplacer} says.
 */
export function jsonStringify(value: unknown): string {
	return JSON.stringify(value, collectionReplacer)
}

/**
 * Turn a value into the string that `get` reads back as that same value.
 *
 * Non-strings are JSON-encoded. A string is written as-is, so a cookie a server reads stays plain, unless `get` would parse it as JSON: `'0042'`, `'true'` or `'null'` get quoted, otherwise they'd come back as a number, a boolean or `null`.
 */
export function serializeValue(value: unknown): string {
	if (typeof value !== 'string') return jsonStringify(value)
	return safeJsonParse(value) === undefined ? value : jsonStringify(value)
}
