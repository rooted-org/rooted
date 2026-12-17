import { describe, test, expect, vi, beforeAll, afterAll } from 'vitest'

vi.mock('../src/dev-helper.mts', () => ({ devHelper: {} }))

beforeAll(() => {
	vi.stubGlobal('location', {
		pathname: '/current/',
		href: 'http://localhost/current/',
		origin: 'http://localhost',
	})
})

afterAll(() => {
	vi.unstubAllGlobals()
})

import { forAny } from '../src/href.mts'
import { route } from '../src/route.mts'
import { token, wildcard } from '../src/route.tokens.mts'

const resolve = () => Promise.resolve(void 0)
const DayRoute = route`/log/${token('day', Date)}/`({ resolve })
const UserRoute = route`/users/${token('name', String)}/`({ resolve })
const TagRoute = route`/tags/${wildcard()}/`({ resolve })

describe('href.for with token values that need encoding', () => {
	test('writes a Date at midnight UTC as a plain date', () => {
		// Act
		const result = forAny(DayRoute, { day: new Date('2026-12-09') })

		// Assert
		expect(result.pathOnly).toBe('/log/2026-12-09/')
	})

	test('writes a Date with a time as an ISO timestamp', () => {
		// Act
		const result = forAny(DayRoute, { day: new Date('2026-12-09T13:45:00.000Z') })

		// Assert
		expect(result.pathOnly).toBe('/log/2026-12-09T13%3A45%3A00.000Z/')
	})

	test('percent-encodes a string token, slashes included', () => {
		// Act
		const result = forAny(UserRoute, { name: 'José/admin?x' })

		// Assert
		expect(result.pathOnly).toBe('/users/Jos%C3%A9%2Fadmin%3Fx/')
	})

	test('percent-encodes each segment of a wildcard and keeps its slashes', () => {
		// Act
		const result = forAny(TagRoute, { rest: 'science fiction/café' })

		// Assert
		expect(result.pathOnly).toBe('/tags/science%20fiction/caf%C3%A9/')
	})
	test.each(['.', '..'])('throws for a token value of %s, which the URL would resolve away (#696)', (name) => {
		// Act
		const build = () => forAny(UserRoute, { name })

		// Assert
		expect(build).toThrow(/resolved away/)
	})

	test('throws for a wildcard with a .. segment, which would climb out of the route (#696)', () => {
		// Act
		const build = () => forAny(TagRoute, { rest: 'a/../../admin' })

		// Assert
		expect(build).toThrow(/resolved away/)
	})

	test('keeps a dot that is only part of a segment (#696)', () => {
		// Act
		const result = forAny(TagRoute, { rest: '.config/a..b/...' })

		// Assert
		expect(result.pathOnly).toBe('/tags/.config/a..b/.../')
	})
})

describe('matching percent-encoded paths', () => {
	test('decodes a string token', async () => {
		// Act
		const match = await UserRoute.match({ target: '/users/Jos%C3%A9%2Fadmin/' })

		// Assert
		expect(match.success && match.tokens.name).toBe('José/admin')
	})

	test('decodes every segment of a wildcard', async () => {
		// Act
		const match = await TagRoute.match({ target: '/tags/science%20fiction/caf%C3%A9/' })

		// Assert
		expect(match.success && match.tokens.rest).toBe('science fiction/café')
	})

	test('does not match a malformed escape', async () => {
		// Act
		const match = await UserRoute.match({ target: '/users/%E0%A4%A/' })

		// Assert
		expect(match.success).toBe(false)
	})

	test.each([
		new Date('2026-12-09'),
		new Date('2026-12-09T13:45:00.000Z'),
	])('reads back the Date href.for wrote for %s', async (day) => {
		// Arrange
		const target = forAny(DayRoute, { day })

		// Act
		const match = await DayRoute.match({ target })

		// Assert
		expect(match.success && match.tokens.day.getTime()).toBe(day.getTime())
	})
})
