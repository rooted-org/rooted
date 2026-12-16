import fc from 'fast-check'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { parseCookieHeader } from '../src/web/cookies/cookie-helper.mts'
import { resolveCookiePath } from '../src/web/cookies/cookie-path.mts'
import { cookieStorage } from '../src/web/cookies/cookie-storage.mts'
import { localStorage } from '../src/web/local-storage/local-storage.mts'
import { sessionStorage } from '../src/web/local-storage/session-storage.mts'

/**
 * Property tests for what goes in and comes out of storage. The example tests next to this one pin down single cases,
 * these generate values and check the round trip holds for all of them.
 * A failure prints the seed and the smallest value that still fails.
 */

/** Keys the reader drops on purpose, so they can't come back. The guide's round-trip table should say so (#691). */
const droppedKeys = new Set(['__proto__', 'constructor', 'prototype'])

/**
 * An object with only a `$set` or `$map` key holding an array is how storage writes a `Set` or `Map`,
 * so one of those as plain data comes back as a collection. Leave them out here: they're the wrapper format, not a value to round-trip.
 */
function looksLikeWrapper(value: object): boolean {
	const keys = Object.keys(value)
	return keys.length === 1 && (keys[0] === '$set' || keys[0] === '$map')
}

function isStorable(value: unknown): boolean {
	if (Array.isArray(value)) return value.every(isStorable)
	if (typeof value !== 'object' || value === null) return true
	if (looksLikeWrapper(value)) return false
	return Object.entries(value).every(([key, item]) => !droppedKeys.has(key) && isStorable(item))
}

/** Whatever JSON can hold. Sent through JSON once first, because `fc.jsonValue()` makes `-0`, which comes back as `0`. */
const jsonValue = fc.jsonValue()
	.map((value) => JSON.parse(JSON.stringify(value)) as unknown)
	.filter(isStorable)
/** happy-dom keeps storage in a plain object, so a `__proto__` key reads back its prototype. Browsers don't. */
const key = fc.string({ minLength: 1, maxLength: 12 }).filter((name) => name !== '__proto__')
const anyString = fc.string({ unit: 'binary', maxLength: 24 })
const primitive = fc.oneof(fc.string({ maxLength: 8 }), fc.integer(), fc.boolean(), fc.constant(null))

const storages = [
	['localStorage', localStorage],
	['sessionStorage', sessionStorage],
] as const

beforeEach(() => {
	globalThis.localStorage.clear()
	globalThis.sessionStorage.clear()
})

describe.each(storages)('%s round trip', (_name, storage) => {
	test('get returns what set was given, for any value JSON can hold', () => {
		fc.assert(fc.property(key, jsonValue, (name, value) => {
			// Act
			storage.set(name, value as never)

			// Assert
			expect(storage.get(name)).toEqual(value)
		}))
	})

	test('get returns any string as the same string, even one that reads as JSON', () => {
		const lookalike = fc.oneof(anyString, jsonValue.map((value) => JSON.stringify(value)), fc.constantFrom(' 1', '1e3', '-0', '"x"', 'null '))
		fc.assert(fc.property(key, lookalike, (name, value) => {
			// Act
			storage.set(name, value)

			// Assert
			expect(storage.get(name)).toBe(value)
		}))
	})

	test('a Set or Map comes back as one, nested in other values too', () => {
		const set = fc.array(primitive, { maxLength: 5 }).map((items) => new Set(items))
		const map = fc.array(fc.tuple(primitive, jsonValue), { maxLength: 5 }).map((entries) => new Map(entries))
		const holder = fc.record({ set, map, list: fc.array(set, { maxLength: 2 }) })
		fc.assert(fc.property(key, fc.oneof(set, map, holder), (name, value) => {
			// Act
			storage.set(name, value as never)

			// Assert
			expect(storage.get(name)).toEqual(value)
		}))
	})
})

describe('reading values someone else wrote', () => {
	test('never puts anything on Object.prototype, whatever the stored JSON says', () => {
		// Written as text: an object literal with a `__proto__` key sets the prototype instead of making a key
		const payload = jsonValue.map((value) => {
			const polluted = `{"polluted":${JSON.stringify(value)}}`
			return `{"__proto__":${polluted},"nested":[{"constructor":{"prototype":${polluted}}}]}`
		})
		fc.assert(fc.property(key, payload, (name, raw) => {
			// Arrange
			globalThis.localStorage.setItem(name, raw)

			// Act
			const result = localStorage.get(name)

			// Assert
			expect(Object.getPrototypeOf(result)).toBe(Object.prototype)
			expect(Object.hasOwn(Object.prototype, 'polluted')).toBe(false)
			expect(Object.hasOwn(result as object, '__proto__')).toBe(false)
		}))
	})
})

describe('cookieStorage round trip', () => {
	/** Runs before every generated case, not once per test: a cookie jar that fills up gets slow, and an old cookie could answer for a new one. */
	function clearCookies(): void {
		for (const name of cookieStorage.names()) cookieStorage.removeItem(name)
	}

	afterEach(clearCookies)

	test('getItem returns what setItem was given, for any name and value', () => {
		fc.assert(fc.property(key, anyString, (name, value) => {
			// Act
			cookieStorage.setItem(name, value)

			// Assert
			expect(cookieStorage.getItem(name)).toBe(value)
		}).beforeEach(clearCookies))
	})

	test('get returns what set was given, for any value JSON can hold', () => {
		fc.assert(fc.property(key, jsonValue, (name, value) => {
			// Act
			cookieStorage.set(name, value as never)

			// Assert
			expect(cookieStorage.get(name)).toEqual(value)
		}).beforeEach(clearCookies))
	})
})

describe('parseCookieHeader()', () => {
	const cookie = fc.tuple(key, anyString)
	/** How the browser joins cookies in `document.cookie`, with both sides encoded the way a write encodes them. */
	function header(cookies: [string, string][]): string {
		return cookies.map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`).join('; ')
	}

	test('reads back every cookie in an encoded header', () => {
		fc.assert(fc.property(fc.uniqueArray(cookie, { selector: ([name]) => name, maxLength: 6 }), (cookies) => {
			// Act
			const result = parseCookieHeader(header(cookies))

			// Assert
			expect(result).toEqual(new Map(cookies))
		}))
	})

	// #691: the browser lists the most specific cookie first, but the last one with a name wins.
	test.skip('keeps the first of two cookies with the same name (#691)', () => {
		fc.assert(fc.property(key, anyString, anyString, (name, own, shadowing) => {
			// Act
			const result = parseCookieHeader(header([[name, own], [name, shadowing]]))

			// Assert
			expect(result.get(name)).toBe(own)
		}))
	})

	// #691: a cookie that isn't valid percent-encoding is skipped instead of coming back raw.
	test.skip('keeps a cookie that isn\'t percent-encoded as it was written (#691)', () => {
		const raw = fc.string({ unit: fc.constantFrom('a', '5', '0', '%', ' ', 'é'), minLength: 1, maxLength: 8 })
		fc.assert(fc.property(fc.stringMatching(/^[a-z]{1,8}$/), raw, (name, value) => {
			// Act
			const result = parseCookieHeader(`${name}=${value}`)

			// Assert
			expect(result.has(name)).toBe(true)
		}))
	})
})

describe('resolveCookiePath()', () => {
	afterEach(() => {
		vi.unstubAllEnvs()
	})

	const segment = fc.stringMatching(/^[\w-]{1,8}$/)
	const base = fc.oneof(fc.constant('/'), fc.array(segment, { minLength: 1, maxLength: 2 }).map((parts) => `/${parts.join('/')}/`))
	const path = fc.tuple(fc.constantFrom('', '/', './'), fc.array(segment, { maxLength: 3 }), fc.constantFrom('', '/'))
		.map(([start, parts, end]) => parts.length === 0 ? start : start + parts.join('/') + end)

	test('keeps every path inside the app, and resolving it again changes nothing', () => {
		fc.assert(fc.property(base, path, (appBase, cookiePath) => {
			// Arrange
			vi.stubEnv('BASE_URL', appBase)

			// Act
			const result = resolveCookiePath(cookiePath)

			// Assert
			const root = appBase === '/' ? '/' : appBase.slice(0, -1)
			expect(result === root || result.startsWith(root === '/' ? '/' : root + '/')).toBe(true)
			expect(resolveCookiePath(result)).toBe(result)
		}))
	})
})
