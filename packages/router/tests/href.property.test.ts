import fc from 'fast-check'
import { afterEach, describe, expect, test, vi } from 'vitest'

vi.mock('../src/dev-helper.mts', () => ({ devHelper: {} }))

import { current, forAny, join, path } from '../src/href.mts'
import { navigate } from '../src/navigation.mts'
import { route } from '../src/route.mts'
import { token, wildcard } from '../src/route.tokens.mts'

/**
 * Property tests for building hrefs and reading them back. The example tests next to this one pin down single cases,
 * these generate paths, queries and token values and check what has to hold for all of them.
 * A failure prints the seed and the smallest input that still fails.
 */

const resolve = () => Promise.resolve(void 0)
const NameRoute = route`/people/${token('name', String)}/`({ resolve })
const NumberRoute = route`/items/${token('id', Number)}/`({ resolve })
const FlagRoute = route`/flags/${token('on', Boolean)}/`({ resolve })
const DayRoute = route`/log/${token('day', Date)}/`({ resolve })
const RestRoute = route`/files/${wildcard()}/`({ resolve })

afterEach(() => {
	vi.unstubAllEnvs()
})

/** Text a person might put in a URL, including the characters that mean something there. */
const anyText = fc.string({ unit: fc.oneof(fc.constantFrom('/', '?', '#', '%', '&', '=', '+', ' ', '.', 'é', '😀'), fc.string({ minLength: 1, maxLength: 1 })), minLength: 1, maxLength: 10 })
/** A `.` or `..` segment can't be written into a path, `href.for` throws for one, so the round-trip tests leave those out. */
function isDotSegment(value: string): boolean {
	return value.split('/').some((part) => part === '.' || part === '..')
}
const text = anyText.filter((value) => !isDotSegment(value))
const segment = fc.stringMatching(/^[\w.~-]{1,8}$/).filter((part) => part !== '.' && part !== '..')
const appPath = fc.tuple(fc.array(segment, { maxLength: 3 }), fc.boolean())
	.map(([parts, trailingSlash]) => '/' + parts.join('/') + (trailingSlash && parts.length > 0 ? '/' : ''))
const queryPair = fc.tuple(fc.stringMatching(/^[a-z]{1,5}$/), text)
const hash = fc.option(segment, { nil: undefined }).map((part) => part === undefined ? '' : `#${part}`)
const base = fc.oneof(fc.constant('/'), fc.array(segment, { minLength: 1, maxLength: 2 }).map((parts) => `/${parts.join('/')}/`))

function queryString(pairs: [string, string][]): string {
	return pairs.length === 0 ? '' : '?' + new URLSearchParams(pairs).toString()
}

describe('href.for() and matching', () => {
	test('a String token reads back the value it was written with', async () => {
		await fc.assert(fc.asyncProperty(text, async (name) => {
			// Act
			const match = await NameRoute.match({ target: forAny(NameRoute, { name }) })

			// Assert
			expect(match.success && match.tokens.name).toBe(name)
		}))
	})

	test('a Number token reads back the value it was written with', async () => {
		const number = fc.oneof(fc.integer(), fc.double({ noNaN: true, noDefaultInfinity: true })).filter((value) => !Object.is(value, -0))
		await fc.assert(fc.asyncProperty(number, async (id) => {
			// Act
			const match = await NumberRoute.match({ target: forAny(NumberRoute, { id }) })

			// Assert
			expect(match.success && match.tokens.id).toBe(id)
		}))
	})

	test('a Boolean token reads back the value it was written with', async () => {
		await fc.assert(fc.asyncProperty(fc.boolean(), async (on) => {
			// Act
			const match = await FlagRoute.match({ target: forAny(FlagRoute, { on }) })

			// Assert
			expect(match.success && match.tokens.on).toBe(on)
		}))
	})

	test('a Date token reads back the moment it was written with', async () => {
		const date = fc.date({ noInvalidDate: true, min: new Date('0001-01-01T00:00:00.000Z'), max: new Date('9999-12-31T23:59:59.999Z') })
		await fc.assert(fc.asyncProperty(date, async (day) => {
			// Act
			const match = await DayRoute.match({ target: forAny(DayRoute, { day }) })

			// Assert
			expect(match.success && match.tokens.day.getTime()).toBe(day.getTime())
		}))
	})

	test('a wildcard reads back every segment it was written with', async () => {
		const segments = fc.array(text.filter((part) => !part.includes('/')), { minLength: 1, maxLength: 4 })
			.filter((parts) => !isDotSegment(parts.join('/')))
		await fc.assert(fc.asyncProperty(segments, async (parts) => {
			// Arrange
			const rest = parts.join('/')

			// Act
			const match = await RestRoute.match({ target: forAny(RestRoute, { rest }) })

			// Assert
			expect(match.success && match.tokens.rest).toBe(rest)
		}))
	})

	test('href.for() throws for a token value the URL would resolve away, instead of linking somewhere else', () => {
		const dots = fc.constantFrom('.', '..')
		const withDots = fc.tuple(fc.array(segment, { maxLength: 2 }), dots, fc.array(segment, { maxLength: 2 }))
			.map(([before, dot, after]) => [...before, dot, ...after].join('/'))
		fc.assert(fc.property(dots, withDots, (name, rest) => {
			// Act
			const buildName = () => forAny(NameRoute, { name })
			const buildRest = () => forAny(RestRoute, { rest })

			// Assert
			expect(buildName).toThrow(/resolved away/)
			expect(buildRest).toThrow(/resolved away/)
		}))
	})
})

describe('href.path() and href.join()', () => {
	test('href.path() keeps the query and hash, and never doubles a slash', () => {
		fc.assert(fc.property(fc.array(appPath, { minLength: 1, maxLength: 3 }), fc.array(queryPair, { maxLength: 3 }), hash, (paths, pairs, fragment) => {
			// Arrange
			const written = paths.join('/') + queryString(pairs) + fragment

			// Act
			const result = path(written)

			// Assert
			expect(result.pathOnly).not.toMatch(/\/\//)
			expect([...result.query]).toEqual(pairs)
			expect(result.hash).toBe(fragment)
		}))
	})

	test('href.join() keeps every query parameter in order, and the last hash', () => {
		const part = fc.tuple(appPath, fc.array(queryPair, { maxLength: 2 }), hash)
		fc.assert(fc.property(fc.array(part, { minLength: 1, maxLength: 4 }), (parts) => {
			// Arrange
			const paths = parts.map(([pathname, pairs, fragment]) => path(pathname + queryString(pairs) + fragment, false))

			// Act
			const result = join(...paths)

			// Assert
			expect(result.pathOnly).not.toMatch(/\/\//)
			expect([...result.query]).toEqual(parts.flatMap(([, pairs]) => pairs))
			expect(result.hash).toBe(parts.map(([, , fragment]) => fragment).findLast(Boolean) ?? '')
		}))
	})
})

describe('href.current()', () => {
	test('navigating to href.current() stays on the same address, whatever the app base', () => {
		fc.assert(fc.property(base, appPath, fc.array(queryPair, { maxLength: 2 }), hash, (appBase, pathname, pairs, fragment) => {
			// Arrange
			vi.stubEnv('BASE_URL', appBase)
			history.replaceState(undefined, '', appBase.slice(0, -1) + pathname + queryString(pairs) + fragment)
			const before = location.href

			// Act
			navigate.replace(current())

			// Assert
			expect(location.href).toBe(before)
		}))
	})

	test('href.current() reads the path without the app base', () => {
		fc.assert(fc.property(base, appPath, (appBase, pathname) => {
			// Arrange
			vi.stubEnv('BASE_URL', appBase)
			history.replaceState(undefined, '', appBase.slice(0, -1) + pathname)

			// Act
			const result = current()

			// Assert
			expect(result.pathOnly).toBe(pathname)
		}))
	})
})
