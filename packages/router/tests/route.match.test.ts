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

import { path, url, Path, Url } from '../src/href.mts'
import { route } from '../src/route.mts'
import { token } from '../src/route.tokens.mts'

describe('RouteMatch — success shape', () => {
	test('success match has tokens and length', async () => {
		const r = route`/items/${token('id', Number)}/`({ resolve: () => Promise.resolve(void 0) })
		const match = await r.match({ target: '/items/7/' })
		expect(match.success).toBe(true)
		if (!match.success) return
		expect(match.tokens.id).toBe(7)
		expect(typeof match.length).toBe('number')
		expect(match.length).toBeGreaterThan(0)
	})

	test('length equals the number of characters consumed', async () => {
		const r = route`/hello/`({ resolve: () => Promise.resolve(void 0) })
		const match = await r.match({ target: '/hello/' })
		expect(match.success).toBe(true)
		if (!match.success) return
		expect(match.length).toBe('/hello/'.length)
	})
})

describe('RouteMatch — failure shape', () => {
	test('failure match has only success: false', async () => {
		const r = route`/hello/`({ resolve: () => Promise.resolve(void 0) })
		const match = await r.match({ target: '/other/' })
		expect(match.success).toBe(false)
		expect((match as { tokens?: unknown }).tokens).toBeUndefined()
	})
})

describe('MatchRouteOptions — target types', () => {
	const r = route`/test/`({ resolve: () => Promise.resolve(void 0) })

	test('string target', async () => {
		expect((await r.match({ target: '/test/' })).success).toBe(true)
	})

	test('Path target', async () => {
		expect((await r.match({ target: path('/test/') })).success).toBe(true)
	})

	test('Url target uses the pathname', async () => {
		expect((await r.match({ target: url('http://example.com/test/') })).success).toBe(true)
	})

	test('native URL target', async () => {
		expect((await r.match({ target: new URL('/test/', 'http://localhost') })).success).toBe(true)
	})
})

describe('MatchRouteOptions — target instances are recognised', () => {
	test('Path instance is recognised', async () => {
		const p = path('/hello/')
		expect(p).toBeInstanceOf(Path)
		const r = route`/hello/`({ resolve: () => Promise.resolve(void 0) })
		expect((await r.match({ target: p })).success).toBe(true)
	})

	test('Url instance uses its path', async () => {
		const u = url('https://example.com/hello/')
		expect(u).toBeInstanceOf(Url)
		const r = route`/hello/`({ resolve: () => Promise.resolve(void 0) })
		expect((await r.match({ target: u })).success).toBe(true)
	})
})

describe('MatchRouteOptions — checkInclusive', () => {
	test('checkInclusive defaults to true (full path must be consumed)', async () => {
		const r = route`/a/`({ resolve: () => Promise.resolve(void 0) })
		expect((await r.match({ target: '/a/extra/' })).success).toBe(false)
	})

	test('checkInclusive: false allows trailing content', async () => {
		const r = route`/a/`({ resolve: () => Promise.resolve(void 0) })
		const match = await r.match({ target: '/a/extra/', checkInclusive: false })
		expect(match.success).toBe(true)
		if (!match.success) return
		expect(match.length).toBe('/a/'.length)
	})
})

describe('RouteMatch — text outside ASCII in the pattern itself', () => {
	test('matches the percent-encoded path a browser has in location', async () => {
		// Arrange
		const page = route`/café/`({ resolve: () => Promise.resolve(void 0) })

		// Act
		const match = await page.match({ target: new URL('http://localhost/café/') })

		// Assert
		expect(match.success).toBe(true)
	})

	test('matches when the target string is written as typed', async () => {
		// Arrange
		const page = route`/über-uns/`({ resolve: () => Promise.resolve(void 0) })

		// Act
		const match = await page.match({ target: '/über-uns/' })

		// Assert
		expect(match.success).toBe(true)
	})

	test('matches a space in the pattern', async () => {
		// Arrange
		const page = route`/my page/`({ resolve: () => Promise.resolve(void 0) })

		// Act
		const match = await page.match({ target: new URL('http://localhost/my page/') })

		// Assert
		expect(match.success).toBe(true)
	})

	test('leaves characters a browser doesn\'t encode in a path alone', async () => {
		// Arrange
		const page = route`/a+b:c/`({ resolve: () => Promise.resolve(void 0) })

		// Act
		const match = await page.match({ target: new URL('http://localhost/a+b:c/') })

		// Assert
		expect(match.success).toBe(true)
	})

	test('a token after non-ASCII text still reads its own segment', async () => {
		// Arrange
		const page = route`/café/${token('id', Number)}/`({ resolve: () => Promise.resolve(void 0) })

		// Act
		const match = await page.match({ target: new URL('http://localhost/café/7/') })

		// Assert
		expect(match.success && match.tokens.id).toBe(7)
	})
})
